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
  AndonStackLight3D,
  HmiSwingConsole3D,
  LevelingLegAssembly3D,
} from '../../primitives3d/MachinePrimitives3D';
import {
  AccessibilityZoneFloor3D,
  OperatorMannequin3D,
} from '../../primitives3d/OperatorAccessibility3D';
import { buildCurvedPipeGeometry } from '../../primitives3d/cadGeometry';
import {
  DECK_HEIGHT_M,
  getCartonerClearanceZones,
  getCartonerPorts,
  type CartonerParams,
} from './schema';
import { calculateCartonerMetrics } from './formulas';
import { CARTONER_SPECS } from './specs';

export interface CartonerSceneProps {
  params: CartonerParams;
}

const SPEC_MAP = Object.fromEntries(CARTONER_SPECS.map((s) => [s.id, s]));

const Z_PROD = -0.18;
const Z_CARTON = 0.18;
const U_START = -2.18;
const U_END = 2.18;
const U_PUSH_START = -0.58;
const U_PUSH_END = 0.36;
const U_ERECT = -1.02;
const U_CLOSE_START = 0.48;
const U_CLOSE_END = 1.06;
const SLOT_COUNT = 14;
const PITCH_VISUAL = (U_END - U_START) / SLOT_COUNT;

function smooth01(v: number): number {
  const c = Math.max(0, Math.min(1, v));
  return c * c * (3 - 2 * c);
}

function getExplodeTuple(
  id: string,
  flowSign: 1 | -1,
  explodeT: number,
): [number, number, number] {
  const spec = SPEC_MAP[id];
  if (!spec) return [0, 0, 0];
  const [ex, ey, ez] = spec.getExplodeOffset(flowSign);
  return [ex * explodeT, ey * explodeT, ez * explodeT];
}

export const CartonerScene: React.FC<CartonerSceneProps> = ({ params }) => {
  const lang = useSimulatorStore((s) => s.lang);
  const showSpecPins = useSimulatorStore((s) => s.showSpecPins);
  const showPorts = useSimulatorStore((s) => s.showPorts);
  const showOperatorAccess = useSimulatorStore((s) => s.showOperatorAccess);
  const serviceAccessMode = useSimulatorStore((s) => s.serviceAccessMode);
  const selectedSpecId = useSimulatorStore((s) => s.selectedSpecId);
  const setSelectedSpecId = useSimulatorStore((s) => s.setSelectedSpecId);

  const flowSign = getFlowSign(params.flowDirection);
  const explodeT = params.explode / 100;
  const guardAlpha = params.guardOpacity / 100;
  const cartonAlpha = params.cartonOpacity / 100;
  const isContinuous = params.motionMode === 'continuous';
  const isHotMelt = params.closureType === 'hotMelt';

  const derived = useMemo(() => calculateCartonerMetrics(params), [params]);
  const ports = useMemo(() => getCartonerPorts(params), [params]);
  const clearanceZones = useMemo(() => getCartonerClearanceZones(params), [params]);

  // Visual carton/product dimensions in meters (clamped for crisp visual clearances)
  const ctnLenZ = Math.min(0.24, Math.max(0.08, params.cartonLengthMm / 1000));
  const ctnWidX = Math.min(0.13, Math.max(0.045, params.cartonWidthMm / 1000));
  const ctnHgtY = Math.min(0.11, Math.max(0.032, params.cartonHeightMm / 1000));
  const prodLenZ = ctnLenZ * 0.84;
  const prodWidX = ctnWidX * 0.82;
  const prodHgtY = ctnHgtY * 0.78;
  const flapLen = Math.min(ctnHgtY * 0.9, 0.068);

  // Refs for pure simClock.time kinematics
  const erectorRef = useRef<THREE.Group | null>(null);
  const contPusherRefs = useRef<Array<THREE.Group | null>>([]);
  const contBladeRefs = useRef<Array<THREE.Group | null>>([]);
  const intPusherRef = useRef<THREE.Group | null>(null);
  const tuckWheelRefs = useRef<Array<THREE.Group | null>>([]);
  const leafletDropRef = useRef<THREE.Mesh | null>(null);
  const prodRefs = useRef<Array<THREE.Group | null>>([]);
  const cartonRefs = useRef<Array<THREE.Group | null>>([]);
  const flapFrontRefs = useRef<Array<THREE.Group | null>>([]);
  const flapRearRefs = useRef<Array<THREE.Group | null>>([]);
  const canopyRef = useRef<THREE.Group | null>(null);
  const rearDoorLRef = useRef<THREE.Group | null>(null);
  const rearDoorRRef = useRef<THREE.Group | null>(null);
  const accessBlendRef = useRef(0);

  const geoms = useMemo(() => {
    // Frame & rear balcony drive spine
    const spineBody = new THREE.BoxGeometry(3.50, 1.22, 0.40);
    const spineRoof = new THREE.BoxGeometry(3.54, 0.055, 0.44);
    const rearDoor = new THREE.BoxGeometry(0.95, 1.06, 0.025);
    const frontRail = new THREE.BoxGeometry(3.40, 0.09, 0.065);
    const crossBeam = new THREE.BoxGeometry(0.065, 0.065, 0.74);
    const trackDeck = new THREE.BoxGeometry(2.26, 0.036, 0.30);

    // Product bucket infeed chain
    const infeedBed = new THREE.BoxGeometry(2.62, 0.036, 0.24);
    const infeedRail = new THREE.BoxGeometry(2.62, 0.068, 0.02);
    const bucketDivider = new THREE.BoxGeometry(0.016, 0.048, 0.20);

    // Inclined carton magazine
    const magSide = new THREE.BoxGeometry(0.024, 0.30, 0.48);
    const magBase = new THREE.BoxGeometry(ctnWidX + 0.05, 0.024, 0.48);
    const magBlank = new THREE.BoxGeometry(ctnWidX, 0.008, ctnLenZ * 0.92);
    const magBracket = new THREE.BoxGeometry(0.08, 0.24, 0.34);

    // 3-arm rotary vacuum erector
    const erectorHub = new THREE.CylinderGeometry(0.055, 0.06, 0.14, 18);
    const erectorArm = new THREE.BoxGeometry(0.24, 0.034, 0.032);
    const vacuumCup = new THREE.CylinderGeometry(0.018, 0.024, 0.028, 12);

    // Pushers & optional leaflet inserter
    const pusherRail = new THREE.BoxGeometry(1.10, 0.055, 0.075);
    const pusherCarriage = new THREE.BoxGeometry(0.08, 0.075, 0.09);
    const pusherRod = new THREE.CylinderGeometry(0.012, 0.012, 0.38, 10);
    const pusherBlade = new THREE.BoxGeometry(prodWidX * 0.85, prodHgtY * 0.82, 0.016);
    const intHousing = new THREE.BoxGeometry(0.24, 0.16, 0.26);
    const leafletBridge = new THREE.BoxGeometry(0.08, 0.055, 0.72);
    const leafletMag = new THREE.BoxGeometry(0.16, 0.28, 0.12);
    const leafletSheet = new THREE.BoxGeometry(0.065, 0.006, 0.09);

    // Closure unit (hot-melt / tuck-in)
    const plowRail = new THREE.BoxGeometry(0.62, 0.024, 0.022);
    const melterBase = new THREE.BoxGeometry(0.38, 0.025, 0.32);
    const melterTank = new THREE.BoxGeometry(0.32, 0.36, 0.26);
    const melterLid = new THREE.BoxGeometry(0.34, 0.028, 0.28);
    const glueNozzle = new THREE.CylinderGeometry(0.016, 0.012, 0.09, 12);
    const glueHose = buildCurvedPipeGeometry(
      [
        [0.62 * flowSign, 1.56, -0.40],
        [0.70 * flowSign, 1.24, -0.22],
        [0.76 * flowSign, 1.02, Z_CARTON + ctnLenZ / 2 + 0.04],
      ],
      0.012,
      18,
      8,
    );
    const tuckWheel = new THREE.CylinderGeometry(0.072, 0.072, 0.022, 16);
    const tuckBlade = new THREE.BoxGeometry(0.16, 0.016, 0.045);

    // Side compression discharge belts
    const compBelt = new THREE.BoxGeometry(1.08, 0.082, 0.036);
    const dischargeDeck = new THREE.BoxGeometry(1.08, 0.036, 0.24);

    // Product & translucent retail carton + hinged flaps
    const productBox = new THREE.BoxGeometry(prodWidX, prodHgtY, prodLenZ);
    const cartonBody = new THREE.BoxGeometry(ctnWidX, ctnHgtY, ctnLenZ);
    const cartonStripe = new THREE.BoxGeometry(ctnWidX + 0.003, ctnHgtY * 0.28, ctnLenZ * 0.6);
    const cartonFlap = new THREE.BoxGeometry(ctnWidX * 0.96, 0.008, flapLen);

    // Canopy guard & HMI mounting post
    const canopyFront = new THREE.BoxGeometry(2.76, 0.68, 0.018);
    const canopyTop = new THREE.BoxGeometry(2.76, 0.018, 0.88);
    const canopySide = new THREE.BoxGeometry(0.018, 0.68, 0.88);
    const guardPost = new THREE.BoxGeometry(0.042, 0.72, 0.042);
    const hmiPost = new THREE.CylinderGeometry(0.026, 0.030, 0.72, 14);
    const hmiFlange = new THREE.BoxGeometry(0.09, 0.03, 0.09);

    return {
      spineBody,
      spineRoof,
      rearDoor,
      frontRail,
      crossBeam,
      trackDeck,
      infeedBed,
      infeedRail,
      bucketDivider,
      magSide,
      magBase,
      magBlank,
      magBracket,
      erectorHub,
      erectorArm,
      vacuumCup,
      pusherRail,
      pusherCarriage,
      pusherRod,
      pusherBlade,
      intHousing,
      leafletBridge,
      leafletMag,
      leafletSheet,
      plowRail,
      melterBase,
      melterTank,
      melterLid,
      glueNozzle,
      glueHose,
      tuckWheel,
      tuckBlade,
      compBelt,
      dischargeDeck,
      productBox,
      cartonBody,
      cartonStripe,
      cartonFlap,
      canopyFront,
      canopyTop,
      canopySide,
      guardPost,
      hmiPost,
      hmiFlange,
    };
  }, [ctnLenZ, ctnWidX, ctnHgtY, prodLenZ, prodWidX, prodHgtY, flapLen, flowSign]);

  useEffect(() => {
    return () => {
      Object.values(geoms).forEach((g) => {
        if (g) g.dispose();
      });
    };
  }, [geoms]);

  // Synchronized pure simClock.time kinematics
  useFrame((_, delta) => {
    const dt = Math.min(0.05, Math.max(0.001, delta));
    const visualCpm = Math.min(95, Math.max(20, derived.effectiveCpm));
    const cyclePhase = simClock.time * (visualCpm / 60);
    const cycleFrac = ((cyclePhase % 1) + 1) % 1;

    // Continuous advance vs intermittent index+dwell
    const advanceFrac = isContinuous
      ? cyclePhase
      : Math.floor(cyclePhase) + (cycleFrac < 0.48 ? smooth01(cycleFrac / 0.48) : 1);
    const phaseMod = ((advanceFrac % 1) + 1) % 1;

    // 1. 3-arm rotary vacuum erector
    if (erectorRef.current) {
      erectorRef.current.rotation.z = -flowSign * advanceFrac * ((Math.PI * 2) / 3);
    }

    // 2. Pushers (continuous barrel-cam traveling blades vs intermittent servo rod)
    if (isContinuous) {
      contPusherRefs.current.forEach((g, idx) => {
        if (!g) return;
        const pf = (((advanceFrac * 0.25 + idx / 5) % 1) + 1) % 1;
        const u = U_PUSH_START + pf * (U_PUSH_END - U_PUSH_START);
        g.position.set(u * flowSign, DECK_HEIGHT_M + ctnHgtY * 0.5, -0.44);
        const blade = contBladeRefs.current[idx];
        if (blade) {
          const stroke = pf < 0.65 ? smooth01(pf / 0.65) : 1 - smooth01((pf - 0.65) / 0.35);
          blade.position.z = 0.08 + stroke * (Z_CARTON - Z_PROD);
        }
      });
    } else if (intPusherRef.current) {
      const dwellStroke =
        cycleFrac >= 0.50 && cycleFrac < 0.74
          ? smooth01((cycleFrac - 0.50) / 0.24)
          : cycleFrac >= 0.74 && cycleFrac < 0.96
            ? 1 - smooth01((cycleFrac - 0.74) / 0.22)
            : 0;
      intPusherRef.current.position.z = 0.06 + dwellStroke * (Z_CARTON - Z_PROD);
    }

    // 3. Tuck-in rotary star wheels
    tuckWheelRefs.current.forEach((tw, i) => {
      if (!tw) return;
      tw.rotation.y = (i === 0 ? 1 : -1) * advanceFrac * Math.PI * 2;
    });

    // 4. Optional leaflet drop animation
    if (leafletDropRef.current) {
      const lf = isContinuous ? cycleFrac : Math.max(0, (cycleFrac - 0.45) / 0.4);
      leafletDropRef.current.position.y = 1.12 - smooth01(lf) * 0.16;
    }

    // 5. Products & cartons moving in 1:1 phase lock across parallel tracks
    for (let i = 0; i < SLOT_COUNT; i++) {
      const u = U_START + (i + phaseMod) * PITCH_VISUAL;
      const pGroup = prodRefs.current[i];
      const cGroup = cartonRefs.current[i];

      // Insertion progress [0..1] along U_PUSH_START..U_PUSH_END
      let insertT = 0;
      if (u >= U_PUSH_START && u <= U_PUSH_END) {
        insertT = smooth01((u - U_PUSH_START) / (U_PUSH_END - U_PUSH_START));
      } else if (u > U_PUSH_END) {
        insertT = 1;
      }

      const zProdCur = Z_PROD + insertT * (Z_CARTON - Z_PROD);
      if (pGroup) {
        pGroup.visible = u >= U_START && u <= U_END;
        pGroup.position.set(u * flowSign, DECK_HEIGHT_M + prodHgtY / 2 + 0.004, zProdCur);
      }

      if (cGroup) {
        cGroup.visible = u >= U_ERECT && u <= U_END;
        cGroup.position.set(u * flowSign, DECK_HEIGHT_M + ctnHgtY / 2 + 0.002, Z_CARTON);

        // Animated end-flaps folding shut through U_CLOSE_START..U_CLOSE_END
        const closeT =
          u < U_CLOSE_START
            ? 0
            : u > U_CLOSE_END
              ? 1
              : smooth01((u - U_CLOSE_START) / (U_CLOSE_END - U_CLOSE_START));
        const flapAngle = (1 - closeT) * 1.25; // open outward -> 0 rad closed flat
        const ff = flapFrontRefs.current[i];
        const fr = flapRearRefs.current[i];
        if (ff) ff.rotation.x = flapAngle;
        if (fr) fr.rotation.x = -flapAngle;
      }
    }

    // 6. Service access doors & gull-wing canopy
    const targetOpen = serviceAccessMode ? 1 : 0;
    accessBlendRef.current += (targetOpen - accessBlendRef.current) * Math.min(1, dt * 7);
    const open = accessBlendRef.current;
    if (canopyRef.current) canopyRef.current.rotation.x = -open * 0.92;
    if (rearDoorLRef.current) rearDoorLRef.current.rotation.y = -open * 1.1;
    if (rearDoorRRef.current) rearDoorRRef.current.rotation.y = open * 1.1;
  });

  const select = (id: string) => () => setSelectedSpecId(id);
  const warningsCount = derived.warnings.length;

  return (
    <group>
      {/* #1 Balcony Stainless Frame & Rear Drive Spine */}
      <group position={getExplodeTuple('frame-cabinet', flowSign, explodeT)}>
        <TechnicalMesh
          geometry={geoms.spineBody}
          color={CAD_PALETTE.frameSteel}
          position={[0.1 * flowSign, 0.83, -0.54]}
          selected={selectedSpecId === 'frame-cabinet'}
          onSelect={select('frame-cabinet')}
          castShadow
        />
        <TechnicalMesh
          geometry={geoms.spineRoof}
          color={CAD_PALETTE.frameBaseDark}
          position={[0.1 * flowSign, 1.46, -0.54]}
          selected={selectedSpecId === 'frame-cabinet'}
          onSelect={select('frame-cabinet')}
        />
        {/* Hinged rear doors (-Z) */}
        <group position={[-0.95 * flowSign, 0.83, -0.74]} ref={rearDoorLRef}>
          <TechnicalMesh
            geometry={geoms.rearDoor}
            color={CAD_PALETTE.stainlessPolished}
            position={[0.48 * flowSign, 0, -0.012]}
            selected={selectedSpecId === 'frame-cabinet'}
            onSelect={select('frame-cabinet')}
          />
        </group>
        <group position={[1.15 * flowSign, 0.83, -0.74]} ref={rearDoorRRef}>
          <TechnicalMesh
            geometry={geoms.rearDoor}
            color={CAD_PALETTE.stainlessPolished}
            position={[-0.48 * flowSign, 0, -0.012]}
            selected={selectedSpecId === 'frame-cabinet'}
            onSelect={select('frame-cabinet')}
          />
        </group>

        {/* Front cantilevered frame rail tied back to spine via 4 cross beams */}
        <TechnicalMesh
          geometry={geoms.frontRail}
          color={CAD_PALETTE.frameBaseDark}
          position={[0.05 * flowSign, 0.78, 0.40]}
          selected={selectedSpecId === 'frame-cabinet'}
          onSelect={select('frame-cabinet')}
        />
        {[-1.32, -0.45, 0.45, 1.38].map((bu) => (
          <TechnicalMesh
            key={bu}
            geometry={geoms.crossBeam}
            color={CAD_PALETTE.frameBaseDark}
            position={[bu * flowSign, 0.78, 0.03]}
          />
        ))}
        {/* Main carton flight track bed */}
        <TechnicalMesh
          geometry={geoms.trackDeck}
          color={CAD_PALETTE.beltSlateBlue}
          position={[0.02 * flowSign, DECK_HEIGHT_M - 0.018, Z_CARTON]}
          selected={selectedSpecId === 'frame-cabinet'}
          onSelect={select('frame-cabinet')}
          receiveShadow
        />

        {/* 6 grounded sanitary leveling feet strictly at y = 0.000 */}
        {[
          [-1.48, -0.68, 0.22],
          [0.10, -0.68, 0.22],
          [1.68, -0.68, 0.22],
          [-1.48, -0.38, 0.22],
          [-1.52, 0.40, 0.74],
          [1.48, 0.40, 0.74],
        ].map(([fu, fz, topY], idx) => (
          <LevelingLegAssembly3D
            key={idx}
            x={fu * flowSign}
            z={fz}
            topY={topY}
            specId="frame-cabinet"
            selected={selectedSpecId === 'frame-cabinet'}
            onSelect={setSelectedSpecId}
          />
        ))}

        <SpecPin3D
          spec={SPEC_MAP['frame-cabinet']}
          lang={lang}
          position={[0.10 * flowSign, 1.25, -0.78]}
          selected={selectedSpecId === 'frame-cabinet'}
          visible={showSpecPins}
          onSelect={setSelectedSpecId}
        />
      </group>

      {/* #2 Flighted Product Bucket Infeed Chain (y = 0.900) */}
      <group position={getExplodeTuple('infeed-conveyor', flowSign, explodeT)}>
        <TechnicalMesh
          geometry={geoms.infeedBed}
          color={CAD_PALETTE.beltFoodBlue}
          position={[-0.89 * flowSign, DECK_HEIGHT_M - 0.018, Z_PROD]}
          selected={selectedSpecId === 'infeed-conveyor'}
          onSelect={select('infeed-conveyor')}
          receiveShadow
        />
        {[-0.13, 0.13].map((rz) => (
          <TechnicalMesh
            key={rz}
            geometry={geoms.infeedRail}
            color={CAD_PALETTE.stainlessPolished}
            position={[-0.89 * flowSign, DECK_HEIGHT_M + 0.016, Z_PROD + rz]}
          />
        ))}
        {[-2.02, -1.62].map((lu) => (
          <React.Fragment key={lu}>
            <LevelingLegAssembly3D
              x={lu * flowSign}
              z={Z_PROD - 0.11}
              topY={DECK_HEIGHT_M - 0.036}
              specId="infeed-conveyor"
              selected={selectedSpecId === 'infeed-conveyor'}
              onSelect={setSelectedSpecId}
            />
            <LevelingLegAssembly3D
              x={lu * flowSign}
              z={Z_PROD + 0.11}
              topY={DECK_HEIGHT_M - 0.036}
              specId="infeed-conveyor"
              selected={selectedSpecId === 'infeed-conveyor'}
              onSelect={setSelectedSpecId}
            />
          </React.Fragment>
        ))}
        {Array.from({ length: 7 }).map((_, i) => (
          <TechnicalMesh
            key={i}
            geometry={geoms.bucketDivider}
            color={CAD_PALETTE.lugAmber}
            position={[(-2.05 + i * 0.36) * flowSign, DECK_HEIGHT_M + 0.024, Z_PROD]}
            edges={false}
          />
        ))}
        <SpecPin3D
          spec={SPEC_MAP['infeed-conveyor']}
          lang={lang}
          position={[-1.78 * flowSign, DECK_HEIGHT_M + 0.24, Z_PROD - 0.16]}
          selected={selectedSpecId === 'infeed-conveyor'}
          visible={showSpecPins}
          onSelect={setSelectedSpecId}
        />
      </group>

      {/* #3 Inclined Pre-Glued Carton Blank Magazine */}
      <group position={getExplodeTuple('carton-magazine', flowSign, explodeT)}>
        <TechnicalMesh
          geometry={geoms.magBracket}
          color={CAD_PALETTE.frameBaseDark}
          position={[-1.48 * flowSign, 0.90, 0.53]}
        />
        <group position={[-1.48 * flowSign, 1.04, 0.66]} rotation={[-0.22, 0, 0]}>
          <TechnicalMesh
            geometry={geoms.magBase}
            color={CAD_PALETTE.stainlessPolished}
            position={[0, -0.02, 0]}
            selected={selectedSpecId === 'carton-magazine'}
            onSelect={select('carton-magazine')}
          />
          {[-ctnWidX / 2 - 0.025, ctnWidX / 2 + 0.025].map((sx) => (
            <TechnicalMesh
              key={sx}
              geometry={geoms.magSide}
              color={CAD_PALETTE.frameSteel}
              position={[sx, 0.09, 0]}
              selected={selectedSpecId === 'carton-magazine'}
              onSelect={select('carton-magazine')}
            />
          ))}
          {/* Stack of flat carton blanks */}
          {Array.from({ length: 14 }).map((_, i) => (
            <TechnicalMesh
              key={i}
              geometry={geoms.magBlank}
              color={i % 2 === 0 ? '#E0F2FE' : '#BAE6FD'}
              position={[0, 0.005 + i * 0.012, -0.02]}
              edges={false}
            />
          ))}
        </group>
        <SpecPin3D
          spec={SPEC_MAP['carton-magazine']}
          lang={lang}
          position={[-1.48 * flowSign, 1.38, 0.72]}
          selected={selectedSpecId === 'carton-magazine'}
          visible={showSpecPins}
          onSelect={setSelectedSpecId}
        />
      </group>

      {/* #4 3-Arm Rotary Vacuum Carton Erector */}
      <group position={getExplodeTuple('rotary-erector', flowSign, explodeT)}>
        <group position={[U_ERECT * flowSign, 0.84, 0.34]} ref={erectorRef}>
          <TechnicalMesh
            geometry={geoms.erectorHub}
            color={CAD_PALETTE.hmiSlate}
            rotation={[Math.PI / 2, 0, 0]}
            edgeThreshold={EDGE_THRESHOLD.CURVED}
            selected={selectedSpecId === 'rotary-erector'}
            onSelect={select('rotary-erector')}
          />
          {[0, 1, 2].map((i) => {
            const a = (i * Math.PI * 2) / 3;
            return (
              <group key={i} rotation={[0, 0, a]}>
                <TechnicalMesh
                  geometry={geoms.erectorArm}
                  color="#38BDF8"
                  position={[0.12, 0, 0]}
                  selected={selectedSpecId === 'rotary-erector'}
                  onSelect={select('rotary-erector')}
                />
                <TechnicalMesh
                  geometry={geoms.vacuumCup}
                  color={CAD_PALETTE.lugAmber}
                  position={[0.23, 0.02, 0]}
                  edges={false}
                />
              </group>
            );
          })}
        </group>
        <SpecPin3D
          spec={SPEC_MAP['rotary-erector']}
          lang={lang}
          position={[U_ERECT * flowSign, 1.12, 0.56]}
          selected={selectedSpecId === 'rotary-erector'}
          visible={showSpecPins}
          onSelect={setSelectedSpecId}
        />
      </group>

      {/* #5 Insertion Pusher (Barrel-Cam Continuous vs Servo Intermittent) + Optional Leaflet */}
      <group position={getExplodeTuple('insertion-pusher', flowSign, explodeT)}>
        <TechnicalMesh
          geometry={geoms.pusherRail}
          color={CAD_PALETTE.frameBaseDark}
          position={[-0.11 * flowSign, DECK_HEIGHT_M + ctnHgtY * 0.5, -0.46]}
          selected={selectedSpecId === 'insertion-pusher'}
          onSelect={select('insertion-pusher')}
        />

        {isContinuous ? (
          Array.from({ length: 5 }).map((_, idx) => (
            <group
              key={idx}
              ref={(el) => {
                contPusherRefs.current[idx] = el;
              }}
            >
              <TechnicalMesh
                geometry={geoms.pusherCarriage}
                color={CAD_PALETTE.lugAmber}
                selected={selectedSpecId === 'insertion-pusher'}
                onSelect={select('insertion-pusher')}
              />
              <group
                ref={(el) => {
                  contBladeRefs.current[idx] = el;
                }}
              >
                <TechnicalMesh
                  geometry={geoms.pusherRod}
                  color={CAD_PALETTE.stainlessPolished}
                  rotation={[Math.PI / 2, 0, 0]}
                  position={[0, 0, -0.10]}
                  edges={false}
                />
                <TechnicalMesh
                  geometry={geoms.pusherBlade}
                  color="#D97706"
                  position={[0, 0, 0.09]}
                />
              </group>
            </group>
          ))
        ) : (
          <group position={[-0.18 * flowSign, DECK_HEIGHT_M + ctnHgtY * 0.5, -0.44]}>
            <TechnicalMesh
              geometry={geoms.intHousing}
              color={CAD_PALETTE.hmiSlate}
              selected={selectedSpecId === 'insertion-pusher'}
              onSelect={select('insertion-pusher')}
            />
            <group ref={intPusherRef} position={[0, 0, 0.06]}>
              <TechnicalMesh
                geometry={geoms.pusherRod}
                color={CAD_PALETTE.stainlessPolished}
                rotation={[Math.PI / 2, 0, 0]}
                position={[-0.04, 0, -0.06]}
                edges={false}
              />
              <TechnicalMesh
                geometry={geoms.pusherRod}
                color={CAD_PALETTE.stainlessPolished}
                rotation={[Math.PI / 2, 0, 0]}
                position={[0.04, 0, -0.06]}
                edges={false}
              />
              <TechnicalMesh
                geometry={geoms.pusherBlade}
                color="#D97706"
                position={[0, 0, 0.13]}
              />
            </group>
          </group>
        )}

        {/* Optional overhead folded leaflet inserter */}
        {params.includeLeaflet && (
          <group position={[-0.42 * flowSign, 0, 0]}>
            <TechnicalMesh
              geometry={geoms.leafletBridge}
              color={CAD_PALETTE.stainlessPolished}
              position={[0, 1.32, 0.0]}
            />
            <TechnicalMesh
              geometry={geoms.leafletMag}
              color="#0284C7"
              position={[0, 1.24, 0.34]}
              selected={selectedSpecId === 'insertion-pusher'}
              onSelect={select('insertion-pusher')}
            />
            <mesh ref={leafletDropRef} geometry={geoms.leafletSheet} position={[0, 1.12, 0.34]}>
              <meshStandardMaterial color="#F8FAFC" roughness={0.65} />
            </mesh>
          </group>
        )}

        <SpecPin3D
          spec={SPEC_MAP['insertion-pusher']}
          lang={lang}
          position={[-0.12 * flowSign, DECK_HEIGHT_M + 0.36, -0.44]}
          selected={selectedSpecId === 'insertion-pusher'}
          visible={showSpecPins}
          onSelect={setSelectedSpecId}
        />
      </group>

      {/* #6 End-Flap Folding Plows & Closure Unit (Hot-Melt / Tuck-In) */}
      <group position={getExplodeTuple('closure-unit', flowSign, explodeT)}>
        {[-ctnLenZ / 2 - 0.04, ctnLenZ / 2 + 0.04].map((pz) => (
          <TechnicalMesh
            key={pz}
            geometry={geoms.plowRail}
            color={CAD_PALETTE.stainlessPolished}
            position={[0.77 * flowSign, DECK_HEIGHT_M + ctnHgtY * 0.6, Z_CARTON + pz]}
            selected={selectedSpecId === 'closure-unit'}
            onSelect={select('closure-unit')}
          />
        ))}

        {isHotMelt ? (
          <group>
            <TechnicalMesh
              geometry={geoms.melterBase}
              color={CAD_PALETTE.stainlessPolished}
              position={[0.62 * flowSign, 1.498, -0.52]}
              selected={selectedSpecId === 'closure-unit'}
              onSelect={select('closure-unit')}
            />
            <TechnicalMesh
              geometry={geoms.melterTank}
              color={CAD_PALETTE.copperHeat}
              position={[0.62 * flowSign, 1.68, -0.52]}
              selected={selectedSpecId === 'closure-unit'}
              onSelect={select('closure-unit')}
              castShadow
            />
            <TechnicalMesh
              geometry={geoms.melterLid}
              color={CAD_PALETTE.hmiSlate}
              position={[0.62 * flowSign, 1.874, -0.52]}
              selected={selectedSpecId === 'closure-unit'}
              onSelect={select('closure-unit')}
            />
            <TechnicalMesh
              geometry={geoms.glueHose}
              color={CAD_PALETTE.hmiSlate}
              edgeThreshold={EDGE_THRESHOLD.CURVED}
            />
            {[-ctnLenZ / 2 - 0.05, ctnLenZ / 2 + 0.05].map((gz) => (
              <TechnicalMesh
                key={gz}
                geometry={geoms.glueNozzle}
                color={CAD_PALETTE.crimsonSeal}
                position={[0.76 * flowSign, DECK_HEIGHT_M + ctnHgtY + 0.06, Z_CARTON + gz]}
                edges={false}
              />
            ))}
          </group>
        ) : (
          <group>
            {[-ctnLenZ / 2 - 0.06, ctnLenZ / 2 + 0.06].map((tz, i) => (
              <group
                key={tz}
                position={[0.76 * flowSign, DECK_HEIGHT_M + ctnHgtY * 0.55, Z_CARTON + tz]}
                ref={(el) => {
                  tuckWheelRefs.current[i] = el;
                }}
              >
                <TechnicalMesh
                  geometry={geoms.tuckWheel}
                  color={CAD_PALETTE.lugAmber}
                  edgeThreshold={EDGE_THRESHOLD.CURVED}
                  selected={selectedSpecId === 'closure-unit'}
                  onSelect={select('closure-unit')}
                />
              </group>
            ))}
            <TechnicalMesh
              geometry={geoms.tuckBlade}
              color={CAD_PALETTE.stainlessPolished}
              position={[0.92 * flowSign, DECK_HEIGHT_M + ctnHgtY + 0.025, Z_CARTON]}
            />
          </group>
        )}

        <SpecPin3D
          spec={SPEC_MAP['closure-unit']}
          lang={lang}
          position={[0.76 * flowSign, DECK_HEIGHT_M + 0.36, Z_CARTON + 0.24]}
          selected={selectedSpecId === 'closure-unit'}
          visible={showSpecPins}
          onSelect={setSelectedSpecId}
        />
      </group>

      {/* #7 Dual Side Compression Belts & Carton Outfeed */}
      <group position={getExplodeTuple('discharge-conveyor', flowSign, explodeT)}>
        <TechnicalMesh
          geometry={geoms.dischargeDeck}
          color={CAD_PALETTE.beltSlateBlue}
          position={[1.66 * flowSign, DECK_HEIGHT_M - 0.018, Z_CARTON]}
          selected={selectedSpecId === 'discharge-conveyor'}
          onSelect={select('discharge-conveyor')}
          receiveShadow
        />
        {[-ctnLenZ / 2 - 0.025, ctnLenZ / 2 + 0.025].map((cz) => (
          <TechnicalMesh
            key={cz}
            geometry={geoms.compBelt}
            color="#10B981"
            position={[1.64 * flowSign, DECK_HEIGHT_M + ctnHgtY * 0.55, Z_CARTON + cz]}
            selected={selectedSpecId === 'discharge-conveyor'}
            onSelect={select('discharge-conveyor')}
          />
        ))}
        {[1.68, 2.04].map((lu) => (
          <React.Fragment key={lu}>
            <LevelingLegAssembly3D
              x={lu * flowSign}
              z={Z_CARTON - 0.11}
              topY={DECK_HEIGHT_M - 0.036}
              specId="discharge-conveyor"
              selected={selectedSpecId === 'discharge-conveyor'}
              onSelect={setSelectedSpecId}
            />
            <LevelingLegAssembly3D
              x={lu * flowSign}
              z={Z_CARTON + 0.11}
              topY={DECK_HEIGHT_M - 0.036}
              specId="discharge-conveyor"
              selected={selectedSpecId === 'discharge-conveyor'}
              onSelect={setSelectedSpecId}
            />
          </React.Fragment>
        ))}
        <SpecPin3D
          spec={SPEC_MAP['discharge-conveyor']}
          lang={lang}
          position={[1.82 * flowSign, DECK_HEIGHT_M + 0.24, Z_CARTON + 0.18]}
          selected={selectedSpecId === 'discharge-conveyor'}
          visible={showSpecPins}
          onSelect={setSelectedSpecId}
        />
      </group>

      {/* #8 Gull-Wing Polycarbonate Guarding, Swivel HMI & Andon */}
      <group position={getExplodeTuple('hmi-arm', flowSign, explodeT)}>
        {[-1.28, 1.48].map((gu) => (
          <TechnicalMesh
            key={gu}
            geometry={geoms.guardPost}
            color={CAD_PALETTE.stainlessPolished}
            position={[gu * flowSign, 1.18, 0.42]}
          />
        ))}
        {/* Hinged gull-wing canopy */}
        <group position={[0.10 * flowSign, 1.54, -0.36]} ref={canopyRef}>
          <TechnicalMesh
            geometry={geoms.canopyTop}
            color={CAD_PALETTE.guardPolycarb}
            position={[0, 0, 0.44]}
            opacity={guardAlpha}
            renderOrder={RENDER_ORDER.SAFETY_GUARD}
            doubleSided
          />
          <TechnicalMesh
            geometry={geoms.canopyFront}
            color={CAD_PALETTE.guardPolycarb}
            position={[0, -0.34, 0.88]}
            opacity={guardAlpha}
            renderOrder={RENDER_ORDER.SAFETY_GUARD}
            doubleSided
            onSelect={select('hmi-arm')}
          />
          {[-1.38, 1.38].map((sx) => (
            <TechnicalMesh
              key={sx}
              geometry={geoms.canopySide}
              color={CAD_PALETTE.guardPolycarb}
              position={[sx, -0.34, 0.44]}
              opacity={guardAlpha * 0.75}
              renderOrder={RENDER_ORDER.SAFETY_GUARD}
              doubleSided
            />
          ))}
        </group>

        {/* Grounded vertical HMI mounting post anchored to frontRail */}
        <TechnicalMesh
          geometry={geoms.hmiFlange}
          color={CAD_PALETTE.frameBaseDark}
          position={[1.56 * flowSign, 0.835, 0.42]}
          selected={selectedSpecId === 'hmi-arm'}
          onSelect={select('hmi-arm')}
        />
        <TechnicalMesh
          geometry={geoms.hmiPost}
          color={CAD_PALETTE.stainlessPolished}
          position={[1.56 * flowSign, 1.15, 0.42]}
          edges={false}
          selected={selectedSpecId === 'hmi-arm'}
          onSelect={select('hmi-arm')}
        />
        <HmiSwingConsole3D
          position={[1.52 * flowSign, 1.48, 0.66]}
          rotationY={-0.15 * flowSign}
          title="HC-240"
          metricLine={`${derived.effectiveCpm.toFixed(0)} CPM`}
          accentHex="#F59E0B"
          specId="hmi-arm"
          selected={selectedSpecId === 'hmi-arm'}
          onSelect={setSelectedSpecId}
        />
        <AndonStackLight3D
          position={[1.65 * flowSign, 1.49, -0.54]}
          warningsCount={warningsCount}
          specId="hmi-arm"
          selected={selectedSpecId === 'hmi-arm'}
          onSelect={setSelectedSpecId}
        />
        <SpecPin3D
          spec={SPEC_MAP['hmi-arm']}
          lang={lang}
          position={[1.52 * flowSign, 1.78, 0.66]}
          selected={selectedSpecId === 'hmi-arm'}
          visible={showSpecPins}
          onSelect={setSelectedSpecId}
        />
      </group>

      {/* Live Animated Products & Retail Cartons with Hinged End Flaps */}
      {Array.from({ length: SLOT_COUNT }).map((_, i) => (
        <React.Fragment key={i}>
          <group
            ref={(el) => {
              prodRefs.current[i] = el;
            }}
            visible={false}
          >
            <TechnicalMesh geometry={geoms.productBox} color="#FDE68A" castShadow />
          </group>
          <group
            ref={(el) => {
              cartonRefs.current[i] = el;
            }}
            visible={false}
          >
            <TechnicalMesh
              geometry={geoms.cartonBody}
              color="#E0F2FE"
              opacity={cartonAlpha}
              renderOrder={RENDER_ORDER.PACKAGING_CARTON}
              doubleSided
            />
            <TechnicalMesh
              geometry={geoms.cartonStripe}
              color="#0284C7"
              opacity={Math.min(1, cartonAlpha + 0.15)}
              renderOrder={RENDER_ORDER.PACKAGING_CARTON}
              edges={false}
            />
            {/* Front & rear hinged end flaps */}
            <group
              position={[0, 0, ctnLenZ / 2]}
              ref={(el) => {
                flapFrontRefs.current[i] = el;
              }}
            >
              <TechnicalMesh
                geometry={geoms.cartonFlap}
                color="#BAE6FD"
                position={[0, 0, flapLen / 2]}
                opacity={cartonAlpha}
                renderOrder={RENDER_ORDER.PACKAGING_CARTON}
                doubleSided
              />
            </group>
            <group
              position={[0, 0, -ctnLenZ / 2]}
              ref={(el) => {
                flapRearRefs.current[i] = el;
              }}
            >
              <TechnicalMesh
                geometry={geoms.cartonFlap}
                color="#BAE6FD"
                position={[0, 0, -flapLen / 2]}
                opacity={cartonAlpha}
                renderOrder={RENDER_ORDER.PACKAGING_CARTON}
                doubleSided
              />
            </group>
          </group>
        </React.Fragment>
      ))}

      {/* Process Direction Flow Arrows */}
      <FlowArrow3D
        position={[-1.92 * flowSign, DECK_HEIGHT_M + 0.28, Z_PROD]}
        flowSign={flowSign}
        color="#0284C7"
        length={0.30}
      />
      <FlowArrow3D
        position={[1.92 * flowSign, DECK_HEIGHT_M + 0.28, Z_CARTON]}
        flowSign={flowSign}
        color="#059669"
        length={0.30}
      />

      {/* Standard 1u = 1m Line Ports */}
      {ports.map((port) => (
        <PortMarker3D key={port.id} port={port} lang={lang} visible={showPorts} />
      ))}

      {/* Ergonomic Operator & Maintenance Clearance Zones */}
      {showOperatorAccess && (
        <group>
          {clearanceZones.map((zone) => (
            <AccessibilityZoneFloor3D
              key={zone.code}
              center={zone.center}
              size={zone.size}
              code={zone.code}
              title={lang === 'zh' ? zone.title.zh : zone.title.en}
              subtitle={lang === 'zh' ? zone.clearanceNote.zh : zone.clearanceNote.en}
              tone={zone.tone}
              facing={zone.facing}
              emphasized={serviceAccessMode}
              onSelect={select(zone.specId)}
            />
          ))}
          <OperatorMannequin3D
            position={[1.42 * flowSign, 0, 1.18]}
            rotationY={Math.PI}
            serviceMode={serviceAccessMode}
            onSelect={select('hmi-arm')}
          />
        </group>
      )}
    </group>
  );
};

export default CartonerScene;
