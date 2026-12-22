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
  getTranslucentMaterialProps,
} from '../../primitives3d/materials';
import { TechnicalMesh } from '../../primitives3d/TechnicalMesh';
import { SpecPin3D } from '../../primitives3d/SpecPin3D';
import { FlowArrow3D } from '../../primitives3d/FlowArrow3D';
import { PortMarker3D } from '../../primitives3d/PortMarker3D';
import { DECK_HEIGHT_M, getFlowWrapperPorts, type FlowWrapperParams } from './schema';
import { calculateFlowWrapperMetrics } from './formulas';
import { FLOW_WRAPPER_SPECS } from './specs';

export interface FlowWrapperSceneProps {
  params: FlowWrapperParams;
}

const SPEC_MAP = Object.fromEntries(FLOW_WRAPPER_SPECS.map((s) => [s.id, s]));

const U_INFEED_START = -2.02;
const U_FORMER_ENTRY = -0.44;
const U_CRIMPER = 0.72;
const U_DISCHARGE_END = 2.04;
const MAX_VISIBLE_SLOTS = 18;

export const FlowWrapperScene: React.FC<FlowWrapperSceneProps> = ({ params }) => {
  const lang = useSimulatorStore((s) => s.lang);
  const showSpecPins = useSimulatorStore((s) => s.showSpecPins);
  const showPorts = useSimulatorStore((s) => s.showPorts);
  const selectedSpecId = useSimulatorStore((s) => s.selectedSpecId);
  const setSelectedSpecId = useSimulatorStore((s) => s.setSelectedSpecId);

  const flowSign = getFlowSign(params.flowDirection);
  const explodeT = params.explode / 100;
  const guardAlpha = params.guardOpacity / 100;
  const filmAlpha = params.filmOpacity / 100;

  const derived = useMemo(() => calculateFlowWrapperMetrics(params), [params]);
  const ports = useMemo(() => getFlowWrapperPorts(params), [params]);

  // Guardrail #6: Real physical dimensions in meters with minimum visual thickness
  const prodL = Math.max(0.06, params.productLength / 1000);
  const prodW = Math.max(0.035, params.productWidth / 1000);
  const prodH = Math.max(0.014, params.productHeight / 1000);
  const pitchM = Math.max(prodL + 0.065, derived.bagPitchMm / 1000);
  const filmRollW = Math.min(0.52, Math.max(0.22, derived.filmWidthMm / 1000));

  // Animation refs (mutated directly in useFrame per Guardrail #8 — zero React state per frame)
  const filmRollRef = useRef<THREE.Group | null>(null);
  const dancerRollRefs = useRef<Array<THREE.Mesh | null>>([]);
  const finWheelLeftRefs = useRef<Array<THREE.Group | null>>([]);
  const finWheelRightRefs = useRef<Array<THREE.Group | null>>([]);
  const upperCrimperRef = useRef<THREE.Group | null>(null);
  const lowerCrimperRef = useRef<THREE.Group | null>(null);
  const infeedSprocketRefs = useRef<Array<THREE.Group | null>>([]);
  const lugRefs = useRef<Array<THREE.Group | null>>([]);
  const rawProdRefs = useRef<Array<THREE.Group | null>>([]);
  const wrappedPackRefs = useRef<Array<THREE.Group | null>>([]);

  // Reusable memoized geometries with clean disposal
  const geoms = useMemo(() => {
    const g = {
      // 1. Frame & Cabinet
      rearCabinet: new THREE.BoxGeometry(1.86, 1.24, 0.36),
      cabinetRoof: new THREE.BoxGeometry(1.9, 0.06, 0.4),
      cabinetDoor: new THREE.BoxGeometry(0.54, 0.94, 0.02),
      mainSpine: new THREE.BoxGeometry(3.86, 0.14, 0.28),
      legColumn: new THREE.CylinderGeometry(0.032, 0.032, 0.72, 16),
      footPad: new THREE.CylinderGeometry(0.065, 0.072, 0.025, 18),

      // 2. Infeed Lug Conveyor
      infeedBed: new THREE.BoxGeometry(1.56, 0.07, Math.max(0.26, prodW + 0.16)),
      infeedGuide: new THREE.BoxGeometry(1.52, 0.036, 0.014),
      chainSlot: new THREE.BoxGeometry(1.54, 0.012, 0.026),
      sprocket: new THREE.CylinderGeometry(0.048, 0.048, 0.16, 18),
      lugTooth: new THREE.BoxGeometry(0.016, prodH + 0.022, Math.max(0.05, prodW * 0.7)),

      // 3. Film Unwind & Dancer Rollers
      unwindMandrel: new THREE.CylinderGeometry(0.042, 0.042, filmRollW + 0.12, 20),
      filmRoll: new THREE.CylinderGeometry(0.165, 0.165, filmRollW, 32),
      unwindSupport: new THREE.BoxGeometry(0.07, 0.62, 0.07),
      dancerRoller: new THREE.CylinderGeometry(0.022, 0.022, filmRollW + 0.05, 16),

      // 4. Forming Box & Film Tube
      formerCollar: new THREE.BoxGeometry(0.28, prodH + 0.065, prodW + 0.085),
      formerWing: new THREE.BoxGeometry(0.24, 0.014, prodW + 0.16),
      handwheelPost: new THREE.CylinderGeometry(0.012, 0.012, 0.14, 12),
      handwheelRim: new THREE.TorusGeometry(0.042, 0.008, 10, 20),
      filmSheetSlant: new THREE.PlaneGeometry(0.46, filmRollW),
      filmTubeBody: new THREE.BoxGeometry(
        U_CRIMPER - U_FORMER_ENTRY,
        prodH + 0.016,
        prodW + 0.018,
      ),

      // 5. Fin-Seal Wheels
      finDeckBox: new THREE.BoxGeometry(0.54, 0.08, 0.28),
      finWheel: new THREE.CylinderGeometry(0.052, 0.052, 0.022, 24),
      finHub: new THREE.CylinderGeometry(0.02, 0.02, 0.03, 14),

      // 6. Rotary End-Seal Crimpers
      crimperTower: new THREE.BoxGeometry(0.22, 0.44, 0.07),
      crimperShaft: new THREE.CylinderGeometry(0.026, 0.026, Math.max(0.32, prodW + 0.2), 18),
      crimperJawBar: new THREE.BoxGeometry(0.034, 0.135, Math.max(0.24, prodW + 0.1)),
      knifeInsert: new THREE.BoxGeometry(0.008, 0.15, Math.max(0.24, prodW + 0.1)),

      // 7. Discharge Conveyor
      dischargeBed: new THREE.BoxGeometry(1.26, 0.075, Math.max(0.3, prodW + 0.18)),
      dischargeBelt: new THREE.BoxGeometry(1.28, 0.082, Math.max(0.26, prodW + 0.14)),
      dischargeRoller: new THREE.CylinderGeometry(0.042, 0.042, Math.max(0.28, prodW + 0.16), 18),

      // 8. Safety Guarding
      guardHood: new THREE.BoxGeometry(1.48, 0.46, Math.max(0.54, prodW + 0.4)),
      guardPillar: new THREE.BoxGeometry(0.032, 0.46, 0.032),

      // 9. HMI Swing Arm
      hmiBoomHoriz: new THREE.CylinderGeometry(0.022, 0.022, 0.56, 14),
      hmiBoomVert: new THREE.CylinderGeometry(0.022, 0.022, 0.24, 14),
      hmiPanel: new THREE.BoxGeometry(0.34, 0.25, 0.045),
      hmiScreen: new THREE.BoxGeometry(0.28, 0.18, 0.008),
      stackPole: new THREE.CylinderGeometry(0.012, 0.012, 0.22, 12),
      stackLamp: new THREE.CylinderGeometry(0.026, 0.026, 0.055, 16),

      // Dynamic Product & Wrapped Pillow/Gusseted Pack
      rawProduct: new THREE.BoxGeometry(prodL, prodH, prodW),
      wrappedBody: new THREE.BoxGeometry(
        prodL + 0.014,
        prodH + 0.008,
        params.sealStyle === 'gusseted' ? prodW * 0.94 : prodW + 0.01,
      ),
      endSealFin: new THREE.BoxGeometry(
        0.018,
        0.005, // Guardrail #6 visual minimum thickness for seal fin
        params.sealStyle === 'gusseted' ? prodW * 0.88 : prodW + 0.024,
      ),
    };
    return g;
  }, [prodL, prodW, prodH, filmRollW, params.sealStyle]);

  useEffect(() => {
    return () => {
      Object.values(geoms).forEach((g) => g.dispose());
    };
  }, [geoms]);

  // Deterministic pure-simTime animation loop (Guardrail #8)
  useFrame(() => {
    const tSec = simClock.time;
    const packsPerSec = derived.effectiveSpeedPpm / 60;
    const cycles = tSec * packsPerSec;
    const frac = ((cycles % 1) + 1) % 1;

    // 1:1 Phase-locked dual-jaw rotary crimpers (2 opposing jaws => pi radians per pack)
    // At frac = 0, vertical jaw bar aligns at +/-Y meeting right in the gap between products!
    const jawAngle = cycles * Math.PI * flowSign;
    if (upperCrimperRef.current) {
      upperCrimperRef.current.rotation.z = jawAngle;
    }
    if (lowerCrimperRef.current) {
      lowerCrimperRef.current.rotation.z = -jawAngle;
    }

    // Film unwind roll & dancer rollers angular velocity proportional to v_web
    const webMetersTravelled = (derived.filmWebSpeedMpm / 60) * tSec;
    if (filmRollRef.current) {
      filmRollRef.current.rotation.z = -(webMetersTravelled / 0.165) * flowSign;
    }
    for (const r of dancerRollRefs.current) {
      if (r) {
        r.rotation.z = -(webMetersTravelled / 0.022) * flowSign;
      }
    }

    // Fin-seal counter-rotating wheel pairs
    const finAngle = (webMetersTravelled / 0.052) * flowSign;
    for (const w of finWheelLeftRefs.current) {
      if (w) w.rotation.y = finAngle;
    }
    for (const w of finWheelRightRefs.current) {
      if (w) w.rotation.y = -finAngle;
    }

    // Infeed sprockets
    for (const sp of infeedSprocketRefs.current) {
      if (sp) sp.rotation.z = -(webMetersTravelled / 0.048) * flowSign;
    }

    // Position discrete packs & lugs deterministically along flow coordinate u
    // Pack k center: u = U_CRIMPER - (k - 5 + 0.5 - frac) * pitchM
    // Notice at frac = 0: k=5 is at U_CRIMPER - 0.5*pitchM, k=4 is at U_CRIMPER + 0.5*pitchM
    // -> Knife at U_CRIMPER cuts cleanly at midpoint!
    for (let i = 0; i < MAX_VISIBLE_SLOTS; i++) {
      const k = i - 6;
      const uCenter = U_CRIMPER - (k + 0.5 - frac) * pitchM;

      // Raw product visible from infeed start up to rotary crimper cut line
      const rawGroup = rawProdRefs.current[i];
      if (rawGroup) {
        const inRawRange = uCenter >= U_INFEED_START && uCenter < U_CRIMPER;
        rawGroup.visible = inRawRange;
        if (inRawRange) {
          rawGroup.position.set(
            uCenter * flowSign,
            DECK_HEIGHT_M + prodH * 0.5 + 0.004,
            0,
          );
        }
      }

      // Pusher lug trails directly behind unwrapped product on the infeed conveyor
      const lugGroup = lugRefs.current[i];
      if (lugGroup) {
        const uLug = uCenter - prodL * 0.5 - 0.012;
        const inLugRange = uLug >= U_INFEED_START && uLug <= U_FORMER_ENTRY + 0.02;
        lugGroup.visible = inLugRange;
        if (inLugRange) {
          lugGroup.position.set(
            uLug * flowSign,
            DECK_HEIGHT_M + (prodH + 0.022) * 0.5,
            0,
          );
        }
      }

      // Cut & sealed pillow/gusseted pack visible from crimper exit to discharge port
      const packGroup = wrappedPackRefs.current[i];
      if (packGroup) {
        const inDischargeRange = uCenter >= U_CRIMPER && uCenter <= U_DISCHARGE_END;
        packGroup.visible = inDischargeRange;
        if (inDischargeRange) {
          // Slight +4% separation lead downstream of crimper
          const leadOffset = (uCenter - U_CRIMPER) * 0.04;
          packGroup.position.set(
            (uCenter + leadOffset) * flowSign,
            DECK_HEIGHT_M + (prodH + 0.01) * 0.5 + 0.004,
            0,
          );
        }
      }
    }
  });

  const getOffset = (specId: string): [number, number, number] => {
    const spec = SPEC_MAP[specId];
    if (!spec) return [0, 0, 0];
    const [ox, oy, oz] = spec.getExplodeOffset(flowSign);
    // Guardrail #7: Strictly enforce y >= 0
    return [ox * explodeT, Math.max(0, oy * explodeT), oz * explodeT];
  };

  const selectHandler = (id: string) => () => {
    setSelectedSpecId(selectedSpecId === id ? null : id);
  };

  const jawCenterOffsetY = Math.max(0.082, prodH * 0.5 + 0.068);
  const packCenterY = DECK_HEIGHT_M + prodH * 0.5 + 0.005;

  return (
    <group name="FlowWrapperAssembly">
      {/* ① Sanitary Cantilever Frame & Servo Cabinet */}
      <group position={getOffset('frame-cabinet')}>
        {/* Rear Bulkhead Cabinet */}
        <TechnicalMesh
          geometry={geoms.rearCabinet}
          color={CAD_PALETTE.frameSteel}
          position={[0.16 * flowSign, 0.78, -0.3]}
          selected={selectedSpecId === 'frame-cabinet'}
          onSelect={selectHandler('frame-cabinet')}
        />
        <TechnicalMesh
          geometry={geoms.cabinetRoof}
          color={CAD_PALETTE.stainlessPolished}
          position={[0.16 * flowSign, 1.43, -0.3]}
          selected={selectedSpecId === 'frame-cabinet'}
          onSelect={selectHandler('frame-cabinet')}
        />
        {[-0.56, 0, 0.56].map((du, idx) => (
          <TechnicalMesh
            key={idx}
            geometry={geoms.cabinetDoor}
            color="#E2E8F0"
            position={[(0.16 + du) * flowSign, 0.78, -0.11]}
            selected={selectedSpecId === 'frame-cabinet'}
            onSelect={selectHandler('frame-cabinet')}
          />
        ))}

        {/* Under-deck Longitudinal Cantilever Spine */}
        <TechnicalMesh
          geometry={geoms.mainSpine}
          color={CAD_PALETTE.frameSteel}
          position={[0, 0.76, -0.04]}
          selected={selectedSpecId === 'frame-cabinet'}
          onSelect={selectHandler('frame-cabinet')}
        />

        {/* 6 Sanitary Leveling Legs sitting flush on y = 0.00m */}
        {[-1.72, -0.45, 0.95, 1.78].map((u, i) =>
          [-0.36, 0.24].map((z, j) => (
            <group key={`${i}-${j}`} position={[u * flowSign, 0, z]}>
              <TechnicalMesh
                geometry={geoms.legColumn}
                color={CAD_PALETTE.stainlessPolished}
                position={[0, 0.37, 0]}
                edgeThreshold={EDGE_THRESHOLD.CURVED}
                onSelect={selectHandler('frame-cabinet')}
              />
              <TechnicalMesh
                geometry={geoms.footPad}
                color={CAD_PALETTE.frameBaseDark}
                position={[0, 0.0125, 0]}
                edgeThreshold={EDGE_THRESHOLD.CURVED}
                onSelect={selectHandler('frame-cabinet')}
              />
            </group>
          )),
        )}

        <SpecPin3D
          spec={SPEC_MAP['frame-cabinet']}
          lang={lang}
          position={[0.16 * flowSign, 1.54, -0.3]}
          selected={selectedSpecId === 'frame-cabinet'}
          visible={showSpecPins}
          onSelect={setSelectedSpecId}
        />
      </group>

      {/* ② Infeed Lug Chain Conveyor + Synchronized Pusher Lugs & Raw Products */}
      <group position={getOffset('infeed-conveyor')}>
        <TechnicalMesh
          geometry={geoms.infeedBed}
          color={CAD_PALETTE.beltSlateBlue}
          position={[-1.26 * flowSign, DECK_HEIGHT_M - 0.036, 0]}
          selected={selectedSpecId === 'infeed-conveyor'}
          onSelect={selectHandler('infeed-conveyor')}
        />
        <TechnicalMesh
          geometry={geoms.chainSlot}
          color="#1E293B"
          position={[-1.26 * flowSign, DECK_HEIGHT_M + 0.002, 0]}
          edges={false}
        />
        {[-1, 1].map((side) => (
          <TechnicalMesh
            key={side}
            geometry={geoms.infeedGuide}
            color={CAD_PALETTE.stainlessPolished}
            position={[
              -1.26 * flowSign,
              DECK_HEIGHT_M + 0.022,
              side * (prodW * 0.5 + 0.024),
            ]}
            selected={selectedSpecId === 'infeed-conveyor'}
            onSelect={selectHandler('infeed-conveyor')}
          />
        ))}
        {[-2.02, -0.5].map((u, idx) => (
          <group
            key={idx}
            ref={(el) => {
              infeedSprocketRefs.current[idx] = el;
            }}
            position={[u * flowSign, DECK_HEIGHT_M - 0.038, 0]}
          >
            <TechnicalMesh
              geometry={geoms.sprocket}
              color={CAD_PALETTE.stainlessPolished}
              rotation={[Math.PI / 2, 0, 0]}
              edgeThreshold={EDGE_THRESHOLD.CURVED}
            />
          </group>
        ))}

        {/* Synchronized Amber Pusher Lugs */}
        {Array.from({ length: MAX_VISIBLE_SLOTS }).map((_, idx) => (
          <group
            key={`lug-${idx}`}
            ref={(el) => {
              lugRefs.current[idx] = el;
            }}
          >
            <TechnicalMesh
              geometry={geoms.lugTooth}
              color={CAD_PALETTE.lugAmber}
              selected={selectedSpecId === 'infeed-conveyor'}
              onSelect={selectHandler('infeed-conveyor')}
            />
          </group>
        ))}

        {/* Incoming Unwrapped Products */}
        {Array.from({ length: MAX_VISIBLE_SLOTS }).map((_, idx) => (
          <group
            key={`raw-${idx}`}
            ref={(el) => {
              rawProdRefs.current[idx] = el;
            }}
          >
            <TechnicalMesh
              geometry={geoms.rawProduct}
              color={CAD_PALETTE.productBiscuit}
              onSelect={selectHandler('infeed-conveyor')}
            />
          </group>
        ))}

        <FlowArrow3D
          position={[-1.45 * flowSign, DECK_HEIGHT_M + prodH + 0.12, 0]}
          flowSign={flowSign}
          color="#D97706"
        />

        <SpecPin3D
          spec={SPEC_MAP['infeed-conveyor']}
          lang={lang}
          position={[-1.35 * flowSign, DECK_HEIGHT_M + 0.24, 0.16]}
          selected={selectedSpecId === 'infeed-conveyor'}
          visible={showSpecPins}
          onSelect={setSelectedSpecId}
        />
      </group>

      {/* ③ Film Unwind Roll & Dancer Tension Rollers */}
      <group position={getOffset('film-unwind')}>
        <TechnicalMesh
          geometry={geoms.unwindSupport}
          color={CAD_PALETTE.stainlessPolished}
          position={[-0.18 * flowSign, 1.36, -0.18]}
          selected={selectedSpecId === 'film-unwind'}
          onSelect={selectHandler('film-unwind')}
        />
        <group position={[-0.18 * flowSign, 1.6, 0]} ref={filmRollRef}>
          <TechnicalMesh
            geometry={geoms.unwindMandrel}
            color={CAD_PALETTE.hmiSlate}
            rotation={[Math.PI / 2, 0, 0]}
            edgeThreshold={EDGE_THRESHOLD.CURVED}
            onSelect={selectHandler('film-unwind')}
          />
          <TechnicalMesh
            geometry={geoms.filmRoll}
            color={CAD_PALETTE.filmSky}
            rotation={[Math.PI / 2, 0, 0]}
            opacity={Math.max(0.25, Math.min(0.88, filmAlpha + 0.2))}
            renderOrder={RENDER_ORDER.PACKAGING_FILM}
            edgeThreshold={EDGE_THRESHOLD.CURVED}
            selected={selectedSpecId === 'film-unwind'}
            onSelect={selectHandler('film-unwind')}
          />
        </group>

        {/* Dancer & Idler Rollers */}
        {[
          [-0.36, 1.44],
          [-0.26, 1.28],
          [-0.38, 1.14],
        ].map(([u, y], idx) => (
          <TechnicalMesh
            key={idx}
            meshRef={(el) => {
              dancerRollRefs.current[idx] = el;
            }}
            geometry={geoms.dancerRoller}
            color={CAD_PALETTE.stainlessPolished}
            position={[u * flowSign, y, 0]}
            rotation={[Math.PI / 2, 0, 0]}
            edgeThreshold={EDGE_THRESHOLD.CURVED}
            onSelect={selectHandler('film-unwind')}
          />
        ))}

        {/* Slanted Film Web Feeding down into Forming Box */}
        {filmAlpha > 0.02 && (
          <mesh
            geometry={geoms.filmSheetSlant}
            position={[-0.32 * flowSign, 1.31, 0]}
            rotation={[Math.PI / 2, flowSign * 0.96, 0]}
            renderOrder={RENDER_ORDER.PACKAGING_FILM}
            onClick={(e) => {
              e.stopPropagation();
              setSelectedSpecId('film-unwind');
            }}
          >
            <meshStandardMaterial
              {...getTranslucentMaterialProps(CAD_PALETTE.filmSky, filmAlpha * 0.85)}
            />
          </mesh>
        )}

        <SpecPin3D
          spec={SPEC_MAP['film-unwind']}
          lang={lang}
          position={[-0.18 * flowSign, 1.84, 0]}
          selected={selectedSpecId === 'film-unwind'}
          visible={showSpecPins}
          onSelect={setSelectedSpecId}
        />
      </group>

      {/* ④ Adjustable Forming Box (Shoulder) & Continuous Film Tube */}
      <group position={getOffset('forming-box')}>
        <TechnicalMesh
          geometry={geoms.formerCollar}
          color={CAD_PALETTE.stainlessPolished}
          position={[-0.34 * flowSign, packCenterY + 0.018, 0]}
          selected={selectedSpecId === 'forming-box'}
          onSelect={selectHandler('forming-box')}
        />
        <TechnicalMesh
          geometry={geoms.formerWing}
          color={CAD_PALETTE.frameSteel}
          position={[-0.36 * flowSign, packCenterY + prodH * 0.5 + 0.055, 0]}
          rotation={[0, 0, flowSign * -0.22]}
          selected={selectedSpecId === 'forming-box'}
          onSelect={selectHandler('forming-box')}
        />
        {/* Width & Height Adjustment Handwheels */}
        <TechnicalMesh
          geometry={geoms.handwheelPost}
          color={CAD_PALETTE.hmiSlate}
          position={[-0.34 * flowSign, packCenterY + prodH * 0.5 + 0.12, 0]}
          edgeThreshold={EDGE_THRESHOLD.CURVED}
        />
        <TechnicalMesh
          geometry={geoms.handwheelRim}
          color={CAD_PALETTE.hmiSlate}
          position={[-0.34 * flowSign, packCenterY + prodH * 0.5 + 0.19, 0]}
          rotation={[Math.PI / 2, 0, 0]}
          edges={false}
        />

        {/* Continuous Translucent Film Tube Wrapping Products from Former to Rotary Crimper */}
        <TechnicalMesh
          geometry={geoms.filmTubeBody}
          color={CAD_PALETTE.filmSky}
          position={[((U_FORMER_ENTRY + U_CRIMPER) / 2) * flowSign, packCenterY, 0]}
          opacity={filmAlpha}
          renderOrder={RENDER_ORDER.PACKAGING_FILM}
          selected={selectedSpecId === 'forming-box'}
          onSelect={selectHandler('forming-box')}
        />

        <SpecPin3D
          spec={SPEC_MAP['forming-box']}
          lang={lang}
          position={[-0.34 * flowSign, packCenterY + prodH * 0.5 + 0.28, 0.14]}
          selected={selectedSpecId === 'forming-box'}
          visible={showSpecPins}
          onSelect={setSelectedSpecId}
        />
      </group>

      {/* ⑤ Fin-Seal Pull & Heated Wheel Assembly */}
      <group position={getOffset('fin-seal-wheels')}>
        <TechnicalMesh
          geometry={geoms.finDeckBox}
          color={CAD_PALETTE.frameBaseDark}
          position={[0.16 * flowSign, DECK_HEIGHT_M - 0.055, 0]}
          selected={selectedSpecId === 'fin-seal-wheels'}
          onSelect={selectHandler('fin-seal-wheels')}
        />
        {[-0.02, 0.16, 0.34].map((u, idx) => (
          <React.Fragment key={idx}>
            <group
              ref={(el) => {
                finWheelLeftRefs.current[idx] = el;
              }}
              position={[u * flowSign, DECK_HEIGHT_M - 0.008, -0.056]}
            >
              <TechnicalMesh
                geometry={geoms.finWheel}
                color={idx === 1 ? CAD_PALETTE.copperHeat : CAD_PALETTE.lugAmber}
                edgeThreshold={EDGE_THRESHOLD.CURVED}
                selected={selectedSpecId === 'fin-seal-wheels'}
                onSelect={selectHandler('fin-seal-wheels')}
              />
              <TechnicalMesh
                geometry={geoms.finHub}
                color={CAD_PALETTE.hmiSlate}
                edgeThreshold={EDGE_THRESHOLD.CURVED}
              />
            </group>
            <group
              ref={(el) => {
                finWheelRightRefs.current[idx] = el;
              }}
              position={[u * flowSign, DECK_HEIGHT_M - 0.008, 0.056]}
            >
              <TechnicalMesh
                geometry={geoms.finWheel}
                color={idx === 1 ? CAD_PALETTE.copperHeat : CAD_PALETTE.lugAmber}
                edgeThreshold={EDGE_THRESHOLD.CURVED}
                selected={selectedSpecId === 'fin-seal-wheels'}
                onSelect={selectHandler('fin-seal-wheels')}
              />
              <TechnicalMesh
                geometry={geoms.finHub}
                color={CAD_PALETTE.hmiSlate}
                edgeThreshold={EDGE_THRESHOLD.CURVED}
              />
            </group>
          </React.Fragment>
        ))}

        <SpecPin3D
          spec={SPEC_MAP['fin-seal-wheels']}
          lang={lang}
          position={[0.16 * flowSign, DECK_HEIGHT_M - 0.02, 0.22]}
          selected={selectedSpecId === 'fin-seal-wheels'}
          visible={showSpecPins}
          onSelect={setSelectedSpecId}
        />
      </group>

      {/* ⑥ Rotary End-Seal Crimpers & Flying Knife (1:1 Phase Synced) */}
      <group position={getOffset('rotary-crimpers')}>
        {[-1, 1].map((side) => (
          <TechnicalMesh
            key={side}
            geometry={geoms.crimperTower}
            color={CAD_PALETTE.stainlessPolished}
            position={[
              U_CRIMPER * flowSign,
              packCenterY + 0.02,
              side * Math.max(0.18, prodW * 0.5 + 0.11),
            ]}
            selected={selectedSpecId === 'rotary-crimpers'}
            onSelect={selectHandler('rotary-crimpers')}
          />
        ))}

        {/* Upper Dual-Jaw Rotary Crimper Shaft */}
        <group
          ref={upperCrimperRef}
          position={[U_CRIMPER * flowSign, packCenterY + jawCenterOffsetY, 0]}
        >
          <TechnicalMesh
            geometry={geoms.crimperShaft}
            color={CAD_PALETTE.stainlessPolished}
            rotation={[Math.PI / 2, 0, 0]}
            edgeThreshold={EDGE_THRESHOLD.CURVED}
            onSelect={selectHandler('rotary-crimpers')}
          />
          <TechnicalMesh
            geometry={geoms.crimperJawBar}
            color={CAD_PALETTE.crimsonSeal}
            selected={selectedSpecId === 'rotary-crimpers'}
            onSelect={selectHandler('rotary-crimpers')}
          />
          <TechnicalMesh
            geometry={geoms.knifeInsert}
            color="#0F172A"
            edges={false}
          />
        </group>

        {/* Lower Counter-Rotating Anvil Crimper Shaft */}
        <group
          ref={lowerCrimperRef}
          position={[U_CRIMPER * flowSign, packCenterY - jawCenterOffsetY, 0]}
        >
          <TechnicalMesh
            geometry={geoms.crimperShaft}
            color={CAD_PALETTE.stainlessPolished}
            rotation={[Math.PI / 2, 0, 0]}
            edgeThreshold={EDGE_THRESHOLD.CURVED}
            onSelect={selectHandler('rotary-crimpers')}
          />
          <TechnicalMesh
            geometry={geoms.crimperJawBar}
            color={CAD_PALETTE.crimsonSeal}
            selected={selectedSpecId === 'rotary-crimpers'}
            onSelect={selectHandler('rotary-crimpers')}
          />
        </group>

        <SpecPin3D
          spec={SPEC_MAP['rotary-crimpers']}
          lang={lang}
          position={[U_CRIMPER * flowSign, packCenterY + 0.3, 0.16]}
          selected={selectedSpecId === 'rotary-crimpers'}
          visible={showSpecPins}
          onSelect={setSelectedSpecId}
        />
      </group>

      {/* ⑦ Sanitary Food-Blue Discharge Conveyor + Finished Pillow/Gusseted Packs */}
      <group position={getOffset('discharge-conveyor')}>
        <TechnicalMesh
          geometry={geoms.dischargeBed}
          color={CAD_PALETTE.stainlessPolished}
          position={[1.44 * flowSign, DECK_HEIGHT_M - 0.045, 0]}
          selected={selectedSpecId === 'discharge-conveyor'}
          onSelect={selectHandler('discharge-conveyor')}
        />
        <TechnicalMesh
          geometry={geoms.dischargeBelt}
          color={CAD_PALETTE.beltFoodBlue}
          position={[1.44 * flowSign, DECK_HEIGHT_M - 0.041, 0]}
          selected={selectedSpecId === 'discharge-conveyor'}
          onSelect={selectHandler('discharge-conveyor')}
        />
        {[0.84, 2.04].map((u, idx) => (
          <TechnicalMesh
            key={idx}
            geometry={geoms.dischargeRoller}
            color={CAD_PALETTE.beltFoodBlue}
            position={[u * flowSign, DECK_HEIGHT_M - 0.041, 0]}
            rotation={[Math.PI / 2, 0, 0]}
            edgeThreshold={EDGE_THRESHOLD.CURVED}
          />
        ))}

        {/* Finished Wrapped Packs Exiting Machine */}
        {Array.from({ length: MAX_VISIBLE_SLOTS }).map((_, idx) => (
          <group
            key={`pack-${idx}`}
            ref={(el) => {
              wrappedPackRefs.current[idx] = el;
            }}
          >
            {/* Inner product visible through semi-transparent film */}
            <TechnicalMesh
              geometry={geoms.rawProduct}
              color={CAD_PALETTE.productBiscuit}
              edges={false}
            />
            {/* Sealed pillow/gusseted film pouch */}
            <TechnicalMesh
              geometry={geoms.wrappedBody}
              color={CAD_PALETTE.productPack}
              opacity={Math.max(0.32, Math.min(0.95, filmAlpha + 0.25))}
              renderOrder={RENDER_ORDER.PACKAGING_FILM}
              onSelect={selectHandler('discharge-conveyor')}
            />
            {/* Front & Rear Crimped End-Seal Fins */}
            {[-1, 1].map((endSign) => (
              <TechnicalMesh
                key={endSign}
                geometry={geoms.endSealFin}
                color={
                  params.sealStyle === 'gusseted' ? '#0284C7' : CAD_PALETTE.filmSky
                }
                position={[endSign * (prodL * 0.5 + 0.015), -prodH * 0.12, 0]}
                opacity={Math.max(0.45, Math.min(0.98, filmAlpha + 0.35))}
                renderOrder={RENDER_ORDER.PACKAGING_FILM}
              />
            ))}
          </group>
        ))}

        <FlowArrow3D
          position={[1.55 * flowSign, DECK_HEIGHT_M + prodH + 0.12, 0]}
          flowSign={flowSign}
          color="#059669"
        />

        <SpecPin3D
          spec={SPEC_MAP['discharge-conveyor']}
          lang={lang}
          position={[1.48 * flowSign, DECK_HEIGHT_M + 0.22, 0.16]}
          selected={selectedSpecId === 'discharge-conveyor'}
          visible={showSpecPins}
          onSelect={setSelectedSpecId}
        />
      </group>

      {/* ⑧ Interlocked Polycarbonate Safety Enclosure */}
      <group position={getOffset('safety-guarding')}>
        <TechnicalMesh
          geometry={geoms.guardHood}
          color={CAD_PALETTE.guardPolycarb}
          position={[0.22 * flowSign, 1.15, 0.04]}
          opacity={guardAlpha}
          renderOrder={RENDER_ORDER.SAFETY_GUARD}
          selected={selectedSpecId === 'safety-guarding'}
          onSelect={selectHandler('safety-guarding')}
        />
        {guardAlpha > 0.04 &&
          [-0.5, 0.22, 0.94].map((u, idx) => (
            <TechnicalMesh
              key={idx}
              geometry={geoms.guardPillar}
              color={CAD_PALETTE.stainlessPolished}
              position={[
                u * flowSign,
                1.15,
                Math.max(0.27, (prodW + 0.4) * 0.5) + 0.04,
              ]}
              opacity={Math.min(1, guardAlpha + 0.45)}
              renderOrder={RENDER_ORDER.SAFETY_GUARD}
              onSelect={selectHandler('safety-guarding')}
            />
          ))}

        <SpecPin3D
          spec={SPEC_MAP['safety-guarding']}
          lang={lang}
          position={[0.28 * flowSign, 1.44, 0.26]}
          selected={selectedSpecId === 'safety-guarding'}
          visible={showSpecPins}
          onSelect={setSelectedSpecId}
        />
      </group>

      {/* ⑨ Rotatable HMI Swing Arm & Stack Light Beacon */}
      <group position={getOffset('hmi-arm')}>
        <TechnicalMesh
          geometry={geoms.hmiBoomVert}
          color={CAD_PALETTE.stainlessPolished}
          position={[0.56 * flowSign, 1.56, -0.22]}
          edgeThreshold={EDGE_THRESHOLD.CURVED}
          onSelect={selectHandler('hmi-arm')}
        />
        <TechnicalMesh
          geometry={geoms.hmiBoomHoriz}
          color={CAD_PALETTE.stainlessPolished}
          position={[0.56 * flowSign, 1.67, 0.05]}
          rotation={[Math.PI / 2, 0, 0]}
          edgeThreshold={EDGE_THRESHOLD.CURVED}
          onSelect={selectHandler('hmi-arm')}
        />
        <TechnicalMesh
          geometry={geoms.hmiPanel}
          color={CAD_PALETTE.hmiSlate}
          position={[0.56 * flowSign, 1.54, 0.34]}
          rotation={[-0.18, 0, 0]}
          selected={selectedSpecId === 'hmi-arm'}
          onSelect={selectHandler('hmi-arm')}
        />
        <TechnicalMesh
          geometry={geoms.hmiScreen}
          color={CAD_PALETTE.hmiScreen}
          position={[0.56 * flowSign, 1.545, 0.366]}
          rotation={[-0.18, 0, 0]}
          edges={false}
          onSelect={selectHandler('hmi-arm')}
        />

        {/* Andon 3-Color Stack Light */}
        <TechnicalMesh
          geometry={geoms.stackPole}
          color={CAD_PALETTE.stainlessPolished}
          position={[0.88 * flowSign, 1.57, -0.26]}
          edgeThreshold={EDGE_THRESHOLD.CURVED}
        />
        <TechnicalMesh
          geometry={geoms.stackLamp}
          color={derived.warnings.length > 0 ? '#F59E0B' : '#10B981'}
          position={[0.88 * flowSign, 1.72, -0.26]}
          edgeThreshold={EDGE_THRESHOLD.CURVED}
        />

        <SpecPin3D
          spec={SPEC_MAP['hmi-arm']}
          lang={lang}
          position={[0.56 * flowSign, 1.78, 0.34]}
          selected={selectedSpecId === 'hmi-arm'}
          visible={showSpecPins}
          onSelect={setSelectedSpecId}
        />
      </group>

      {/* Standard 1u = 1m Line Coupling Ports */}
      {ports.map((port) => (
        <PortMarker3D key={port.id} port={port} lang={lang} visible={showPorts} />
      ))}
    </group>
  );
};

export default FlowWrapperScene;
