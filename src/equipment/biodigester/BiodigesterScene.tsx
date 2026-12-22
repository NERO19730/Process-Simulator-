import React, { useEffect, useMemo, useRef } from 'react';
import * as THREE from 'three';
import { useFrame } from '@react-three/fiber';
import { getFlowSign } from '../../core/types';
import { simClock } from '../../core/simClock';
import { useSimulatorStore } from '../../core/store';
import {
  CAD_PALETTE,
  EDGE_THRESHOLD,
  RENDER_ORDER,
} from '../../primitives3d/materials';
import { TechnicalMesh } from '../../primitives3d/TechnicalMesh';
import { SpecPin3D } from '../../primitives3d/SpecPin3D';
import { FlowArrow3D } from '../../primitives3d/FlowArrow3D';
import { PortMarker3D } from '../../primitives3d/PortMarker3D';
import {
  getBiodigesterPorts,
  resolveBiodigesterGeometry,
  type BiodigesterParams,
} from './schema';
import { calculateBiodigesterMetrics } from './formulas';
import { BIODIGESTER_SPECS } from './specs';

export interface BiodigesterSceneProps {
  params: BiodigesterParams;
}

const SPEC_MAP = Object.fromEntries(BIODIGESTER_SPECS.map((s) => [s.id, s]));
const BUBBLE_COUNT = 84;
const SLAB_HEIGHT_M = 0.26;
const WALL_THICKNESS_M = 0.2;

/**
 * Guardrail #4: Builds a solid thick-walled cylindrical/annular sector using LatheGeometry
 * (phiStart, phiLength) PLUS exact solid radial cross-section Cap Meshes at both cut faces.
 * Zero ClippingPlane usage, zero hollow paper-shell artifacts.
 */
function buildSolidAnnularCutaway(
  rIn: number,
  rOut: number,
  y0: number,
  y1: number,
  phiStart: number,
  phiLength: number,
  radialSegments = 52,
): { bodyGeom: THREE.BufferGeometry; capGeom: THREE.BufferGeometry | null } {
  const profile = [
    new THREE.Vector2(rIn, y0),
    new THREE.Vector2(rOut, y0),
    new THREE.Vector2(rOut, y1),
    new THREE.Vector2(rIn, y1),
    new THREE.Vector2(rIn, y0),
  ];

  const bodyGeom = new THREE.LatheGeometry(profile, radialSegments, phiStart, phiLength);

  if (phiLength >= Math.PI * 2 - 0.005) {
    return { bodyGeom, capGeom: null };
  }

  const phiA = phiStart;
  const phiB = phiStart + phiLength;

  const pt = (r: number, y: number, phi: number): [number, number, number] => [
    r * Math.sin(phi),
    y,
    r * Math.cos(phi),
  ];

  // Face A (at phiStart): outward normal (-cos phiA, 0, +sin phiA)
  const a0 = pt(rIn, y0, phiA);
  const a1 = pt(rOut, y0, phiA);
  const a2 = pt(rOut, y1, phiA);
  const a3 = pt(rIn, y1, phiA);

  // Face B (at phiStart + phiLength): outward normal (+cos phiB, 0, -sin phiB)
  const b0 = pt(rIn, y0, phiB);
  const b1 = pt(rOut, y0, phiB);
  const b2 = pt(rOut, y1, phiB);
  const b3 = pt(rIn, y1, phiB);

  const positions = new Float32Array([
    // Quad A (two triangles)
    ...a0,
    ...a1,
    ...a2,
    ...a0,
    ...a2,
    ...a3,
    // Quad B (reversed winding for outward normal)
    ...b0,
    ...b2,
    ...b1,
    ...b0,
    ...b3,
    ...b2,
  ]);

  const capGeom = new THREE.BufferGeometry();
  capGeom.setAttribute('position', new THREE.BufferAttribute(positions, 3));
  capGeom.computeVertexNormals();

  return { bodyGeom, capGeom };
}

interface BubbleSeed {
  rNorm: number;
  theta0: number;
  speed: number;
  phase: number;
  radius: number;
}

export const BiodigesterScene: React.FC<BiodigesterSceneProps> = ({ params }) => {
  const lang = useSimulatorStore((s) => s.lang);
  const showSpecPins = useSimulatorStore((s) => s.showSpecPins);
  const showPorts = useSimulatorStore((s) => s.showPorts);
  const selectedSpecId = useSimulatorStore((s) => s.selectedSpecId);
  const setSelectedSpecId = useSimulatorStore((s) => s.setSelectedSpecId);

  const flowSign = getFlowSign(params.flowDirection);
  const explodeT = params.explode / 100;
  const domeAlpha = params.guardOpacity / 100;

  const { effectiveDiameterM, effectiveHeightM } = useMemo(
    () => resolveBiodigesterGeometry(params),
    [params],
  );
  const derived = useMemo(() => calculateBiodigesterMetrics(params), [params]);
  const ports = useMemo(() => getBiodigesterPorts(params), [params]);

  const rOut = effectiveDiameterM / 2;
  const rIn = Math.max(1.1, rOut - WALL_THICKNESS_M);
  const fillFrac = Math.max(0.65, Math.min(0.88, params.liquidFillPct / 100));
  const liqH = effectiveHeightM * fillFrac;

  const cutawayRad = (Math.min(210, Math.max(0, params.cutawayAngleDeg)) * Math.PI) / 180;
  const phiStart = cutawayRad / 2;
  const phiLength = Math.max(0.4, Math.PI * 2 - cutawayRad);

  const agitatorRef = useRef<THREE.Group | null>(null);
  const innerGasBagRef = useRef<THREE.Mesh | null>(null);
  const bubbleMeshRef = useRef<THREE.InstancedMesh | null>(null);
  const dummyObj = useMemo(() => new THREE.Object3D(), []);

  // Deterministic bubble seeds
  const bubbleSeeds = useMemo<BubbleSeed[]>(() => {
    const arr: BubbleSeed[] = [];
    for (let i = 0; i < BUBBLE_COUNT; i++) {
      const s1 = ((i * 73 + 19) % 97) / 97;
      const s2 = ((i * 41 + 7) % 89) / 89;
      const s3 = ((i * 29 + 53) % 83) / 83;
      arr.push({
        rNorm: 0.16 + 0.74 * Math.sqrt(s1),
        theta0: s2 * Math.PI * 2,
        speed: 0.24 + s3 * 0.34,
        phase: (i / BUBBLE_COUNT) % 1,
        radius: 0.028 + s2 * 0.032,
      });
    }
    return arr;
  }, []);

  const geoms = useMemo(() => {
    const gritTop = liqH * 0.14;
    const slurryTop = liqH * 0.88;
    const scumTop = liqH;
    const gasTop = effectiveHeightM - 0.04;

    const shell = buildSolidAnnularCutaway(
      rIn,
      rOut,
      0,
      effectiveHeightM,
      phiStart,
      phiLength,
      56,
    );
    const grit = buildSolidAnnularCutaway(
      0.09,
      rIn - 0.015,
      0.02,
      gritTop,
      phiStart,
      phiLength,
      44,
    );
    const slurry = buildSolidAnnularCutaway(
      0.09,
      rIn - 0.015,
      gritTop,
      slurryTop,
      phiStart,
      phiLength,
      44,
    );
    const scum = buildSolidAnnularCutaway(
      0.09,
      rIn - 0.015,
      slurryTop,
      scumTop,
      phiStart,
      phiLength,
      44,
    );
    const gasZone = buildSolidAnnularCutaway(
      0.09,
      rIn - 0.02,
      scumTop,
      Math.max(scumTop + 0.15, gasTop),
      phiStart,
      phiLength,
      40,
    );

    // Helical heating coil loops inside tank perimeter
    const coilRadius = rIn - 0.11;
    const coilCurvePoints: THREE.Vector3[] = [];
    const turns = 3.5;
    const steps = 110;
    for (let i = 0; i <= steps; i++) {
      const frac = i / steps;
      const angle = phiStart + 0.08 + frac * turns * Math.min(phiLength - 0.16, Math.PI * 1.85);
      const y = 0.45 + frac * (liqH * 0.68);
      coilCurvePoints.push(
        new THREE.Vector3(coilRadius * Math.sin(angle), y, coilRadius * Math.cos(angle)),
      );
    }
    const coilCurve = new THREE.CatmullRomCurve3(coilCurvePoints);
    const heatingCoilTube = new THREE.TubeGeometry(coilCurve, 96, 0.036, 10, false);

    const domeH = effectiveDiameterM * 0.28;

    return {
      foundationPad: new THREE.CylinderGeometry(rOut + 0.36, rOut + 0.44, SLAB_HEIGHT_M, 48),
      shellBody: shell.bodyGeom,
      shellCap: shell.capGeom,
      topCurbRing: new THREE.TorusGeometry(
        (rIn + rOut) * 0.5,
        WALL_THICKNESS_M * 0.52,
        12,
        48,
      ),

      gritBody: grit.bodyGeom,
      gritCap: grit.capGeom,
      slurryBody: slurry.bodyGeom,
      slurryCap: slurry.capGeom,
      scumBody: scum.bodyGeom,
      scumCap: scum.capGeom,
      gasBody: gasZone.bodyGeom,

      // Agitator
      driveMotor: new THREE.CylinderGeometry(0.18, 0.2, 0.52, 20),
      agitatorBridge: new THREE.BoxGeometry(effectiveDiameterM * 0.92, 0.14, 0.28),
      agitatorShaft: new THREE.CylinderGeometry(0.055, 0.055, effectiveHeightM + 0.35, 18),
      agitatorHub: new THREE.CylinderGeometry(0.12, 0.12, 0.14, 18),
      agitatorBlade: new THREE.BoxGeometry(rIn * 0.72, 0.16, 0.028),

      // Heating Coil
      heatingCoilTube,

      // Bubbles
      bubbleSphere: new THREE.SphereGeometry(1, 10, 10),

      // Feed Manifold (-flowSign)
      pumpSkid: new THREE.BoxGeometry(0.75, 0.12, 0.52),
      pumpStator: new THREE.CylinderGeometry(0.11, 0.11, 0.62, 18),
      feedHopper: new THREE.CylinderGeometry(0.24, 0.12, 0.38, 18),
      feedPipeHoriz: new THREE.CylinderGeometry(0.065, 0.065, 0.75, 16),
      feedPipeRise: new THREE.CylinderGeometry(0.065, 0.065, 1.05, 16),

      // Effluent & Gas Conditioning Skid (+flowSign)
      syphonPipeVert: new THREE.CylinderGeometry(0.075, 0.075, liqH * 0.85, 16),
      condensatePot: new THREE.CylinderGeometry(0.18, 0.18, 0.78, 20),
      gasTakeoffPipe: new THREE.CylinderGeometry(0.05, 0.05, 0.85, 14),

      // Double-Membrane Biogas Dome
      outerDome: new THREE.SphereGeometry(
        rOut,
        40,
        22,
        phiStart,
        phiLength,
        0,
        Math.PI * 0.48,
      ),
      innerGasCushion: new THREE.SphereGeometry(
        rIn * 0.96,
        36,
        18,
        0,
        Math.PI * 2,
        0,
        Math.PI * 0.45,
      ),
      prvValve: new THREE.CylinderGeometry(0.07, 0.09, 0.32, 16),
      domeScaleY: domeH / rOut,
    };
  }, [effectiveDiameterM, effectiveHeightM, rIn, rOut, liqH, phiStart, phiLength]);

  useEffect(() => {
    return () => {
      Object.values(geoms).forEach((val) => {
        if (val instanceof THREE.BufferGeometry) {
          val.dispose();
        }
      });
    };
  }, [geoms]);

  // Guardrail #8: Pure deterministic simTime animation
  useFrame(() => {
    const tSec = simClock.time;
    const omegaRadSec = (params.agitatorRpm * Math.PI * 2) / 60;

    if (agitatorRef.current) {
      agitatorRef.current.rotation.y = tSec * omegaRadSec * flowSign;
    }

    // Subtle breathing of inner biogas membrane cushion based on gas yield
    if (innerGasBagRef.current) {
      const breath = 0.82 + 0.08 * Math.sin(tSec * 1.4);
      innerGasBagRef.current.scale.set(1, geoms.domeScaleY * breath, 1);
    }

    // Rising & swirling biogas bubbles via InstancedMesh
    const inst = bubbleMeshRef.current;
    if (inst) {
      const gasRateBoost = Math.min(2.2, Math.max(0.5, derived.dailyBiogasNm3d / 1400));
      const minY = SLAB_HEIGHT_M + liqH * 0.14;
      const travelH = Math.max(0.5, liqH * 0.86);

      for (let i = 0; i < BUBBLE_COUNT; i++) {
        const b = bubbleSeeds[i];
        const progress = (b.phase + tSec * b.speed * 0.28 * gasRateBoost) % 1;
        const y = minY + progress * travelH;
        const r = b.rNorm * (rIn - 0.18);
        const swirlAngle = b.theta0 + tSec * omegaRadSec * 0.28 * flowSign + progress * 0.9;

        dummyObj.position.set(r * Math.sin(swirlAngle), y, r * Math.cos(swirlAngle));
        const grow = b.radius * (0.75 + 0.55 * progress);
        dummyObj.scale.set(grow, grow, grow);
        dummyObj.updateMatrix();
        inst.setMatrixAt(i, dummyObj.matrix);
      }
      inst.instanceMatrix.needsUpdate = true;
    }
  });

  const getOffset = (specId: string): [number, number, number] => {
    const spec = SPEC_MAP[specId];
    if (!spec) return [0, 0, 0];
    const [ox, oy, oz] = spec.getExplodeOffset(flowSign);
    return [ox * explodeT, Math.max(0, oy * explodeT), oz * explodeT];
  };

  const selectHandler = (id: string) => () => {
    setSelectedSpecId(selectedSpecId === id ? null : id);
  };

  return (
    <group name="BiodigesterAssembly">
      {/* ① Reinforced Concrete Ring Foundation */}
      <group position={getOffset('foundation-pad')}>
        <TechnicalMesh
          geometry={geoms.foundationPad}
          color={CAD_PALETTE.frameBaseDark}
          position={[0, SLAB_HEIGHT_M * 0.5, 0]}
          edgeThreshold={EDGE_THRESHOLD.CURVED}
          selected={selectedSpecId === 'foundation-pad'}
          onSelect={selectHandler('foundation-pad')}
        />
        <SpecPin3D
          spec={SPEC_MAP['foundation-pad']}
          lang={lang}
          position={[0, SLAB_HEIGHT_M + 0.08, rOut + 0.36]}
          selected={selectedSpecId === 'foundation-pad'}
          visible={showSpecPins}
          onSelect={setSelectedSpecId}
        />
      </group>

      {/* ② Double-Wall Insulated Digester Shell (LatheGeometry thetaLength + Solid Radial Cap Mesh) */}
      <group position={getOffset('insulated-shell')}>
        <group position={[0, SLAB_HEIGHT_M, 0]}>
          <TechnicalMesh
            geometry={geoms.shellBody}
            color={CAD_PALETTE.frameSteel}
            edgeThreshold={EDGE_THRESHOLD.CURVED}
            doubleSided
            selected={selectedSpecId === 'insulated-shell'}
            onSelect={selectHandler('insulated-shell')}
          />
          {geoms.shellCap && (
            <TechnicalMesh
              geometry={geoms.shellCap}
              color="#94A3B8"
              edgeThreshold={12}
              doubleSided
              selected={selectedSpecId === 'insulated-shell'}
              onSelect={selectHandler('insulated-shell')}
            />
          )}
        </group>

        <SpecPin3D
          spec={SPEC_MAP['insulated-shell']}
          lang={lang}
          position={[-rOut * 0.88, SLAB_HEIGHT_M + effectiveHeightM * 0.65, rOut * 0.45]}
          selected={selectedSpecId === 'insulated-shell'}
          visible={showSpecPins}
          onSelect={setSelectedSpecId}
        />
      </group>

      {/* ③ 4-Layer Stratified Media & InstancedMesh Rising Biogas Bubbles */}
      <group position={getOffset('stratified-media')}>
        <group position={[0, SLAB_HEIGHT_M, 0]}>
          {/* Layer 1: Bottom Mineral Grit & Settled Heavy Sludge */}
          <TechnicalMesh
            geometry={geoms.gritBody}
            color={CAD_PALETTE.gritLayer}
            edgeThreshold={EDGE_THRESHOLD.CURVED}
            doubleSided
            onSelect={selectHandler('stratified-media')}
          />
          {geoms.gritCap && (
            <TechnicalMesh
              geometry={geoms.gritCap}
              color="#334155"
              edgeThreshold={15}
              doubleSided
              onSelect={selectHandler('stratified-media')}
            />
          )}

          {/* Layer 2: Active Anaerobic Digestion Slurry */}
          <TechnicalMesh
            geometry={geoms.slurryBody}
            color={CAD_PALETTE.slurryDark}
            edgeThreshold={EDGE_THRESHOLD.CURVED}
            doubleSided
            selected={selectedSpecId === 'stratified-media'}
            onSelect={selectHandler('stratified-media')}
          />
          {geoms.slurryCap && (
            <TechnicalMesh
              geometry={geoms.slurryCap}
              color="#92400E"
              edgeThreshold={15}
              doubleSided
              selected={selectedSpecId === 'stratified-media'}
              onSelect={selectHandler('stratified-media')}
            />
          )}

          {/* Layer 3: Upper Floating Scum & Foam Blanket */}
          <TechnicalMesh
            geometry={geoms.scumBody}
            color={CAD_PALETTE.scumAmber}
            edgeThreshold={EDGE_THRESHOLD.CURVED}
            doubleSided
            onSelect={selectHandler('stratified-media')}
          />
          {geoms.scumCap && (
            <TechnicalMesh
              geometry={geoms.scumCap}
              color="#F59E0B"
              edgeThreshold={15}
              doubleSided
              onSelect={selectHandler('stratified-media')}
            />
          )}

          {/* Layer 4: Upper CH4/CO2 Biogas Headspace */}
          <TechnicalMesh
            geometry={geoms.gasBody}
            color="#38BDF8"
            opacity={0.18}
            renderOrder={RENDER_ORDER.INTERNAL_MEDIA}
            edges={false}
            doubleSided
          />
        </group>

        {/* 84 Rising Biogas Bubbles (InstancedMesh) */}
        <instancedMesh
          ref={bubbleMeshRef}
          args={[geoms.bubbleSphere, undefined, BUBBLE_COUNT]}
          renderOrder={RENDER_ORDER.PACKAGING_FILM}
        >
          <meshStandardMaterial
            color="#7DD3FC"
            emissive="#0284C7"
            emissiveIntensity={0.22}
            roughness={0.2}
            metalness={0.05}
          />
        </instancedMesh>

        <SpecPin3D
          spec={SPEC_MAP['stratified-media']}
          lang={lang}
          position={[rIn * 0.48, SLAB_HEIGHT_M + liqH * 0.52, rIn * 0.42]}
          selected={selectedSpecId === 'stratified-media'}
          visible={showSpecPins}
          onSelect={setSelectedSpecId}
        />
      </group>

      {/* ④ Central Top-Entry Dual-Stage Hydrofoil Agitator */}
      <group position={getOffset('central-agitator')}>
        <TechnicalMesh
          geometry={geoms.agitatorBridge}
          color={CAD_PALETTE.stainlessPolished}
          position={[0, SLAB_HEIGHT_M + effectiveHeightM + 0.07, 0]}
          selected={selectedSpecId === 'central-agitator'}
          onSelect={selectHandler('central-agitator')}
        />
        <TechnicalMesh
          geometry={geoms.driveMotor}
          color={CAD_PALETTE.beltFoodBlue}
          position={[0, SLAB_HEIGHT_M + effectiveHeightM + 0.4, 0]}
          edgeThreshold={EDGE_THRESHOLD.CURVED}
          selected={selectedSpecId === 'central-agitator'}
          onSelect={selectHandler('central-agitator')}
        />

        <group ref={agitatorRef} position={[0, SLAB_HEIGHT_M, 0]}>
          <TechnicalMesh
            geometry={geoms.agitatorShaft}
            color={CAD_PALETTE.stainlessPolished}
            position={[0, effectiveHeightM * 0.52, 0]}
            edgeThreshold={EDGE_THRESHOLD.CURVED}
            onSelect={selectHandler('central-agitator')}
          />

          {/* Lower Mixing Impeller + Upper Scum-Breaking Impeller */}
          {[liqH * 0.34, liqH * 0.82].map((impY, stageIdx) => (
            <group key={stageIdx} position={[0, impY, 0]} rotation={[0, stageIdx * 0.8, 0]}>
              <TechnicalMesh
                geometry={geoms.agitatorHub}
                color={CAD_PALETTE.copperHeat}
                edgeThreshold={EDGE_THRESHOLD.CURVED}
                onSelect={selectHandler('central-agitator')}
              />
              {[0, (Math.PI * 2) / 3, (Math.PI * 4) / 3].map((ang, bIdx) => (
                <group key={bIdx} rotation={[0, ang, 0]}>
                  <TechnicalMesh
                    geometry={geoms.agitatorBlade}
                    color={CAD_PALETTE.copperHeat}
                    position={[rIn * 0.38, 0, 0]}
                    rotation={[0.42, 0, 0]}
                    selected={selectedSpecId === 'central-agitator'}
                    onSelect={selectHandler('central-agitator')}
                  />
                </group>
              ))}
            </group>
          ))}
        </group>

        <SpecPin3D
          spec={SPEC_MAP['central-agitator']}
          lang={lang}
          position={[0.22, SLAB_HEIGHT_M + effectiveHeightM + 0.65, 0.2]}
          selected={selectedSpecId === 'central-agitator'}
          visible={showSpecPins}
          onSelect={setSelectedSpecId}
        />
      </group>

      {/* ⑤ Internal Perimeter Hot-Water Heating Coil */}
      <group position={getOffset('heating-coil')}>
        <group position={[0, SLAB_HEIGHT_M, 0]}>
          <TechnicalMesh
            geometry={geoms.heatingCoilTube}
            color={CAD_PALETTE.crimsonSeal}
            edges={false}
            selected={selectedSpecId === 'heating-coil'}
            onSelect={selectHandler('heating-coil')}
          />
        </group>

        <SpecPin3D
          spec={SPEC_MAP['heating-coil']}
          lang={lang}
          position={[-rIn * 0.62, SLAB_HEIGHT_M + liqH * 0.62, 0.15]}
          selected={selectedSpecId === 'heating-coil'}
          visible={showSpecPins}
          onSelect={setSelectedSpecId}
        />
      </group>

      {/* ⑥ Progressive Cavity Feed Pump & Submerged Inlet Pipe (-flowSign side) */}
      <group position={getOffset('feed-manifold')}>
        <TechnicalMesh
          geometry={geoms.pumpSkid}
          color={CAD_PALETTE.frameSteel}
          position={[-(rOut + 0.48) * flowSign, 0.06, 0]}
          selected={selectedSpecId === 'feed-manifold'}
          onSelect={selectHandler('feed-manifold')}
        />
        <TechnicalMesh
          geometry={geoms.pumpStator}
          color={CAD_PALETTE.beltFoodBlue}
          position={[-(rOut + 0.48) * flowSign, 0.34, 0]}
          rotation={[0, 0, Math.PI / 2]}
          edgeThreshold={EDGE_THRESHOLD.CURVED}
          selected={selectedSpecId === 'feed-manifold'}
          onSelect={selectHandler('feed-manifold')}
        />
        <TechnicalMesh
          geometry={geoms.feedHopper}
          color={CAD_PALETTE.stainlessPolished}
          position={[-(rOut + 0.72) * flowSign, 0.66, 0]}
          edgeThreshold={EDGE_THRESHOLD.CURVED}
          onSelect={selectHandler('feed-manifold')}
        />
        <TechnicalMesh
          geometry={geoms.feedPipeRise}
          color={CAD_PALETTE.beltFoodBlue}
          position={[-(rOut + 0.18) * flowSign, 0.86, 0]}
          edgeThreshold={EDGE_THRESHOLD.CURVED}
        />
        <TechnicalMesh
          geometry={geoms.feedPipeHoriz}
          color={CAD_PALETTE.beltFoodBlue}
          position={[-(rOut + 0.38) * flowSign, 0.9, 0]}
          rotation={[0, 0, Math.PI / 2]}
          edgeThreshold={EDGE_THRESHOLD.CURVED}
        />

        <FlowArrow3D
          position={[-(rOut + 0.55) * flowSign, 1.15, 0]}
          flowSign={flowSign}
          color="#2563EB"
        />

        <SpecPin3D
          spec={SPEC_MAP['feed-manifold']}
          lang={lang}
          position={[-(rOut + 0.5) * flowSign, 1.38, 0.18]}
          selected={selectedSpecId === 'feed-manifold'}
          visible={showSpecPins}
          onSelect={setSelectedSpecId}
        />
      </group>

      {/* ⑦ Digestate Syphon Overflow Weir & Biogas Conditioning Skid (+flowSign side) */}
      <group position={getOffset('effluent-gas-skid')}>
        <TechnicalMesh
          geometry={geoms.syphonPipeVert}
          color={CAD_PALETTE.biogasEmerald}
          position={[(rOut + 0.24) * flowSign, SLAB_HEIGHT_M + liqH * 0.44, 0]}
          edgeThreshold={EDGE_THRESHOLD.CURVED}
          selected={selectedSpecId === 'effluent-gas-skid'}
          onSelect={selectHandler('effluent-gas-skid')}
        />
        <TechnicalMesh
          geometry={geoms.condensatePot}
          color={CAD_PALETTE.stainlessPolished}
          position={[(rOut + 0.52) * flowSign, 0.45, -0.32]}
          edgeThreshold={EDGE_THRESHOLD.CURVED}
          selected={selectedSpecId === 'effluent-gas-skid'}
          onSelect={selectHandler('effluent-gas-skid')}
        />
        <TechnicalMesh
          geometry={geoms.gasTakeoffPipe}
          color="#0284C7"
          position={[(rOut + 0.36) * flowSign, SLAB_HEIGHT_M + effectiveHeightM * 0.86, -0.32]}
          rotation={[0, 0, Math.PI / 2]}
          edgeThreshold={EDGE_THRESHOLD.CURVED}
          onSelect={selectHandler('effluent-gas-skid')}
        />

        <FlowArrow3D
          position={[(rOut + 0.55) * flowSign, 1.15, 0]}
          flowSign={flowSign}
          color="#059669"
        />

        <SpecPin3D
          spec={SPEC_MAP['effluent-gas-skid']}
          lang={lang}
          position={[(rOut + 0.52) * flowSign, 1.42, -0.15]}
          selected={selectedSpecId === 'effluent-gas-skid'}
          visible={showSpecPins}
          onSelect={setSelectedSpecId}
        />
      </group>

      {/* ⑧ Double-Membrane Biogas Holder Dome & PRV Safety Relief */}
      <group position={getOffset('membrane-dome')}>
        <group position={[0, SLAB_HEIGHT_M + effectiveHeightM, 0]}>
          {/* Inner Flexible Gas Storage Membrane */}
          <mesh
            ref={innerGasBagRef}
            geometry={geoms.innerGasCushion}
            scale={[1, geoms.domeScaleY * 0.85, 1]}
            renderOrder={RENDER_ORDER.PACKAGING_FILM}
            onClick={(e) => {
              e.stopPropagation();
              setSelectedSpecId('membrane-dome');
            }}
          >
            <meshStandardMaterial
              color="#38BDF8"
              transparent
              opacity={Math.max(0.14, domeAlpha * 0.55)}
              depthWrite={false}
              roughness={0.35}
              side={THREE.DoubleSide}
            />
          </mesh>

          {/* Outer Pressurized Weather Membrane Dome */}
          <TechnicalMesh
            geometry={geoms.outerDome}
            color={CAD_PALETTE.guardPolycarb}
            scale={[1, geoms.domeScaleY, 1]}
            opacity={domeAlpha}
            renderOrder={RENDER_ORDER.SAFETY_GUARD}
            edgeThreshold={EDGE_THRESHOLD.CURVED}
            doubleSided
            selected={selectedSpecId === 'membrane-dome'}
            onSelect={selectHandler('membrane-dome')}
          />

          {/* ATEX Pressure/Vacuum Safety Relief Valve */}
          <TechnicalMesh
            geometry={geoms.prvValve}
            color={CAD_PALETTE.lugAmber}
            position={[-rOut * 0.55, rOut * geoms.domeScaleY * 0.72, -rOut * 0.45]}
            edgeThreshold={EDGE_THRESHOLD.CURVED}
            onSelect={selectHandler('membrane-dome')}
          />
        </group>

        <SpecPin3D
          spec={SPEC_MAP['membrane-dome']}
          lang={lang}
          position={[
            rOut * 0.45,
            SLAB_HEIGHT_M + effectiveHeightM + rOut * geoms.domeScaleY + 0.2,
            0,
          ]}
          selected={selectedSpecId === 'membrane-dome'}
          visible={showSpecPins}
          onSelect={setSelectedSpecId}
        />
      </group>

      {/* Standard 1u = 1m Coupling Ports */}
      {ports.map((port) => (
        <PortMarker3D key={port.id} port={port} lang={lang} visible={showPorts} />
      ))}
    </group>
  );
};

export default BiodigesterScene;
