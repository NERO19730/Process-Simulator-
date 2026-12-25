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
import {
  DECK_HEIGHT_M,
  PALLET_CONVEYOR_Y,
  getPalletizerClearanceZones,
  getPalletizerPorts,
  type PalletizerParams,
} from './schema';
import { calculatePalletizerMetrics } from './formulas';
import { PALLETIZER_SPECS } from './specs';

export interface PalletizerSceneProps {
  params: PalletizerParams;
}

const SPEC_MAP = Object.fromEntries(PALLETIZER_SPECS.map((s) => [s.id, s]));

const U_ROB = -0.04;
const Z_ROB = -0.62;
const Y_SHOULDER = 0.92;
const L1 = 1.24;
const L2 = 1.28;
const WRIST_OFF = 0.16;
const GRIP_DROP = 0.14;

const U_PICK = -1.05;
const Z_PICK = 0.46;
const U_PAL = 0.92;
const Z_PAL = 0.34;
const PALLET_DECK_TOP_Y = PALLET_CONVEYOR_Y + 0.144;

const U_MAST = 0.06;
const Z_MAST_REAR = -0.32;
const Z_MAST_FRONT = 1.00;
const Z_ELEV = 0.40;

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

export const PalletizerScene: React.FC<PalletizerSceneProps> = ({ params }) => {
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
  const isRobotic = params.palletizerType === 'robotic4Axis';

  const derived = useMemo(() => calculatePalletizerMetrics(params), [params]);
  const ports = useMemo(() => getPalletizerPorts(params), [params]);
  const clearanceZones = useMemo(() => getPalletizerClearanceZones(params), [params]);

  const { layout } = derived;
  const palL = layout.palletLengthM;
  const palW = layout.palletWidthM;
  const caseL = params.caseLengthMm / 1000;
  const caseW = params.caseWidthMm / 1000;
  const caseH = params.caseHeightMm / 1000;

  // Build stacked pallet case slots (1 layer shown per layer up to layersCount - 1 steady + active animated layer)
  const steadyLayers = Math.max(1, params.layersCount - 1);
  const stackTopY = PALLET_DECK_TOP_Y + steadyLayers * caseH;
  const layerTableY = Math.min(2.68, Math.max(2.12, stackTopY + caseH + 0.24));
  const uElev0 = -1.20;
  const uElev1 = U_PAL - palL / 2 - 0.16;
  const elevDx = uElev1 - uElev0;
  const elevDy = layerTableY - DECK_HEIGHT_M;
  const elevLen = Math.hypot(elevDx, elevDy);
  const elevSlope = Math.atan2(elevDy, elevDx);

  // Refs for pure simClock.time kinematics
  const j1Ref = useRef<THREE.Group | null>(null);
  const j2Ref = useRef<THREE.Group | null>(null);
  const j3Ref = useRef<THREE.Group | null>(null);
  const wristRef = useRef<THREE.Group | null>(null);
  const carriedCaseRef = useRef<THREE.Group | null>(null);
  const infeedCaseRef = useRef<THREE.Group | null>(null);
  const hoistCarriageRef = useRef<THREE.Group | null>(null);
  const hoistLayerCasesRef = useRef<THREE.Group | null>(null);
  const elevCaseRefs = useRef<Array<THREE.Group | null>>([]);
  const activeTargetSlotIdxRef = useRef(0);
  const fenceDoorRef = useRef<THREE.Group | null>(null);
  const accessBlendRef = useRef(0);

  const geoms = useMemo(() => {
    // Base & cabinet
    const basePlate = new THREE.BoxGeometry(1.10, 0.04, 1.10);
    const mastBasePlate = new THREE.BoxGeometry(0.26, 0.04, 0.26);
    const pedestal = new THREE.CylinderGeometry(0.32, 0.38, 0.44, 24);
    const cabinet = new THREE.BoxGeometry(0.86, 1.48, 0.42);
    const cabinetDoor = new THREE.BoxGeometry(0.76, 1.36, 0.024);

    // Case infeed roller conveyor (y = 0.900)
    const infeedFrame = new THREE.BoxGeometry(1.44, 0.07, 0.46);
    const infeedFrameShort = new THREE.BoxGeometry(1.06, 0.07, 0.46);
    const infeedRoller = new THREE.CylinderGeometry(0.026, 0.026, 0.42, 12);
    const pickupStop = new THREE.BoxGeometry(0.032, 0.14, 0.46);

    // 4-Axis Robot arm links
    const j1Turret = new THREE.CylinderGeometry(0.24, 0.28, 0.42, 24);
    const j1Shoulder = new THREE.BoxGeometry(0.28, 0.24, 0.30);
    const lowerArm = new THREE.BoxGeometry(L1, 0.14, 0.16);
    const parallelLink = new THREE.BoxGeometry(L1, 0.045, 0.045);
    const upperArm = new THREE.BoxGeometry(L2, 0.12, 0.14);
    const jointPin = new THREE.CylinderGeometry(0.08, 0.08, 0.22, 16);
    const wristBody = new THREE.BoxGeometry(0.22, 0.10, 0.16);
    const eoatFrame = new THREE.BoxGeometry(caseL * 0.92, 0.055, caseW * 0.92);
    const eoatCup = new THREE.CylinderGeometry(0.026, 0.032, 0.05, 12);

    // High-level layer palletizer mast, hoist & elevator
    const mastRail = new THREE.BoxGeometry(0.14, 3.06, 0.14);
    const mastHeader = new THREE.BoxGeometry(0.16, 0.14, 1.48);
    const mastBeam = new THREE.BoxGeometry(1.56, 0.10, 0.10);
    const mastEndTie = new THREE.BoxGeometry(0.10, 0.10, 1.42);
    const elevTransition = new THREE.BoxGeometry(0.14, 0.045, palW + 0.04);
    const elevBed = new THREE.BoxGeometry(elevLen, 0.05, 0.44);
    const elevRail = new THREE.BoxGeometry(elevLen, 0.09, 0.024);
    const apronFrame = new THREE.BoxGeometry(palL + 0.06, 0.045, palW + 0.06);
    const apronSide = new THREE.BoxGeometry(0.045, Math.max(0.14, caseH * 0.72), palW + 0.06);
    const hoistArm = new THREE.BoxGeometry(U_PAL - U_MAST, 0.08, 0.08);
    const hoistSleeve = new THREE.BoxGeometry(0.18, 0.28, 0.18);
    const hoistCrossTie = new THREE.BoxGeometry(0.08, 0.08, 1.36);

    // Heavy pallet discharge roller conveyor (y = 0.450)
    const palConvFrame = new THREE.BoxGeometry(2.00, 0.09, palW + 0.14);
    const palRoller = new THREE.CylinderGeometry(0.042, 0.042, palW + 0.06, 14);

    // Empty pallet dispenser magazine
    const magPost = new THREE.BoxGeometry(0.065, 1.48, 0.065);
    const magCross = new THREE.BoxGeometry(palL * 0.86, 0.055, 0.055);
    const magSide = new THREE.BoxGeometry(0.055, 0.055, palW * 0.88);

    // Wood pallet & corrugated cases
    const palletTopDeck = new THREE.BoxGeometry(palL, 0.028, palW);
    const palletBotRunner = new THREE.BoxGeometry(palL, 0.026, 0.14);
    const palletBlock = new THREE.BoxGeometry(0.14, 0.09, 0.14);
    const caseBox = new THREE.BoxGeometry(caseL, caseH, caseW);
    const caseTape = new THREE.BoxGeometry(caseL + 0.004, 0.012, 0.055);

    // Perimeter fencing, light curtains & HMI pedestal
    const fencePost = new THREE.BoxGeometry(0.055, 1.72, 0.055);
    const fenceBack = new THREE.BoxGeometry(4.02, 1.56, 0.022);
    const fenceSide = new THREE.BoxGeometry(0.022, 1.56, 2.58);
    const fenceFrontPart = new THREE.BoxGeometry(2.58, 1.56, 0.022);
    const curtainBollard = new THREE.BoxGeometry(0.09, 1.48, 0.09);
    const hmiPost = new THREE.CylinderGeometry(0.042, 0.048, 1.42, 16);
    const hmiFoot = new THREE.BoxGeometry(0.28, 0.032, 0.28);

    return {
      basePlate,
      mastBasePlate,
      pedestal,
      cabinet,
      cabinetDoor,
      infeedFrame,
      infeedFrameShort,
      infeedRoller,
      pickupStop,
      j1Turret,
      j1Shoulder,
      lowerArm,
      parallelLink,
      upperArm,
      jointPin,
      wristBody,
      eoatFrame,
      eoatCup,
      mastRail,
      mastHeader,
      mastBeam,
      mastEndTie,
      elevTransition,
      elevBed,
      elevRail,
      apronFrame,
      apronSide,
      hoistArm,
      hoistSleeve,
      hoistCrossTie,
      palConvFrame,
      palRoller,
      magPost,
      magCross,
      magSide,
      palletTopDeck,
      palletBotRunner,
      palletBlock,
      caseBox,
      caseTape,
      fencePost,
      fenceBack,
      fenceSide,
      fenceFrontPart,
      curtainBollard,
      hmiPost,
      hmiFoot,
    };
  }, [palL, palW, caseL, caseW, caseH, elevLen]);

  useEffect(() => {
    return () => {
      Object.values(geoms).forEach((g) => {
        if (g) g.dispose();
      });
    };
  }, [geoms]);

  // Synchronized pure simClock.time kinematics (exact 2-link analytical IK + high-level hoist)
  useFrame((_, delta) => {
    const dt = Math.min(0.05, Math.max(0.001, delta));
    const speedFactor = Math.min(2.2, Math.max(0.55, derived.effectiveCaseRateCpm / 16));
    const cyc = simClock.time * 0.28 * speedFactor;
    const cycleIdx = Math.floor(cyc);
    const frac = ((cyc % 1) + 1) % 1;

    const slots = steadyLayers % 2 === 1 ? layout.oddSlots : layout.evenSlots;
    const slot = slots[cycleIdx % slots.length];
    activeTargetSlotIdxRef.current = cycleIdx % slots.length;

    if (isRobotic && j1Ref.current && j2Ref.current && j3Ref.current && wristRef.current) {
      const pickX = U_PICK * flowSign;
      const pickY = DECK_HEIGHT_M + caseH;
      const pickZ = Z_PICK;

      const placeX = (U_PAL + slot.localU) * flowSign;
      const placeY = PALLET_DECK_TOP_Y + steadyLayers * caseH + caseH;
      const placeZ = Z_PAL + slot.localZ;

      const peakY = Math.max(pickY, placeY) + 0.42;

      let tx = pickX;
      let ty = pickY + 0.26;
      let tz = pickZ;
      let carrying = false;

      if (frac < 0.16) {
        // Descend to pickup case
        const s = smooth01(frac / 0.16);
        tx = pickX;
        tz = pickZ;
        ty = pickY + 0.26 * (1 - s);
        carrying = false;
      } else if (frac < 0.30) {
        // Lift case vertically
        const s = smooth01((frac - 0.16) / 0.14);
        tx = pickX;
        tz = pickZ;
        ty = pickY + (peakY - pickY) * s;
        carrying = true;
      } else if (frac < 0.62) {
        // Sweep across to target slot
        const s = smooth01((frac - 0.30) / 0.32);
        tx = pickX + (placeX - pickX) * s;
        tz = pickZ + (placeZ - pickZ) * s;
        ty = peakY;
        carrying = true;
      } else if (frac < 0.76) {
        // Lower gently onto pallet slot
        const s = smooth01((frac - 0.62) / 0.14);
        tx = placeX;
        tz = placeZ;
        ty = peakY + (placeY - peakY) * s;
        carrying = true;
      } else if (frac < 0.86) {
        // Release & retract upward
        const s = smooth01((frac - 0.76) / 0.10);
        tx = placeX;
        tz = placeZ;
        ty = placeY + (peakY - placeY) * s;
        carrying = false;
      } else {
        // Return empty over pickup
        const s = smooth01((frac - 0.86) / 0.14);
        tx = placeX + (pickX - placeX) * s;
        tz = placeZ + (pickZ - placeZ) * s;
        ty = peakY + (pickY + 0.26 - peakY) * s;
        carrying = false;
      }

      // Exact analytical 4-axis 2-link planar IK (zero detached joints, both L2R & R2L)
      const robX = U_ROB * flowSign;
      const dx = tx - robX;
      const dz = tz - Z_ROB;
      const distXZ = Math.hypot(dx, dz);

      j1Ref.current.rotation.y = -Math.atan2(dz, dx);

      const rW = Math.max(0.28, distXZ - WRIST_OFF);
      const yW = ty + GRIP_DROP - Y_SHOULDER;
      const d = Math.min(L1 + L2 - 0.04, Math.max(0.18, Math.hypot(rW, yW)));
      const cosPhi = Math.max(-1, Math.min(1, (L1 * L1 + L2 * L2 - d * d) / (2 * L1 * L2)));
      const cosAlpha = Math.max(-1, Math.min(1, (L1 * L1 + d * d - L2 * L2) / (2 * L1 * d)));
      const baseAng = Math.atan2(yW, rW);
      const theta1 = baseAng + Math.acos(cosAlpha);
      const theta2 = -(Math.PI - Math.acos(cosPhi));

      j2Ref.current.rotation.z = theta1;
      j3Ref.current.rotation.z = theta2;
      wristRef.current.rotation.z = -(theta1 + theta2);

      if (carriedCaseRef.current) {
        carriedCaseRef.current.visible = carrying;
      }
      if (infeedCaseRef.current) {
        infeedCaseRef.current.visible = !carrying;
      }
    }

    // High-level layer hoist vertical strip-apron animation
    if (!isRobotic && hoistCarriageRef.current) {
      const yTop = layerTableY;
      const yBot = stackTopY + 0.025;
      let yCarriage = yTop;
      let showCases = true;
      if (frac < 0.32) {
        yCarriage = yTop;
        showCases = true;
      } else if (frac < 0.62) {
        const s = smooth01((frac - 0.32) / 0.30);
        yCarriage = yTop + (yBot - yTop) * s;
        showCases = true;
      } else if (frac < 0.90) {
        const s = smooth01((frac - 0.62) / 0.28);
        yCarriage = yBot + (yTop - yBot) * s;
        showCases = false;
      } else {
        yCarriage = yTop;
        showCases = true;
      }
      hoistCarriageRef.current.position.y = yCarriage;
      if (hoistLayerCasesRef.current) {
        hoistLayerCasesRef.current.visible = showCases;
      }
    }

    // Cases riding flush up the high-level elevator belt
    elevCaseRefs.current.forEach((g, idx) => {
      if (!g) return;
      const ef = (((cyc * 1.4 + idx / 3) % 1) + 1) % 1;
      const nOff = 0.025 + caseH / 2;
      const u = uElev0 + ef * elevDx - Math.sin(elevSlope) * nOff;
      const y = DECK_HEIGHT_M + ef * elevDy + Math.cos(elevSlope) * nOff;
      g.position.set(u * flowSign, y, Z_ELEV);
      g.rotation.z = flowSign * elevSlope;
    });

    // Smooth service access door opening
    const targetOpen = serviceAccessMode ? 1 : 0;
    accessBlendRef.current += (targetOpen - accessBlendRef.current) * Math.min(1, dt * 7);
    if (fenceDoorRef.current) {
      fenceDoorRef.current.rotation.y = accessBlendRef.current * 1.05;
    }
  });

  const select = (id: string) => () => setSelectedSpecId(id);
  const warningsCount = derived.warnings.length;

  return (
    <group>
      {/* #1 Anchor Baseplate, Robot Pedestal & Main Control Cabinet */}
      <group position={getExplodeTuple('frame-cabinet', flowSign, explodeT)}>
        {isRobotic ? (
          <>
            <TechnicalMesh
              geometry={geoms.basePlate}
              color={CAD_PALETTE.hmiSlate}
              position={[U_ROB * flowSign, 0.02, Z_ROB]}
              selected={selectedSpecId === 'frame-cabinet'}
              onSelect={select('frame-cabinet')}
              receiveShadow
            />
            <TechnicalMesh
              geometry={geoms.pedestal}
              color={CAD_PALETTE.frameBaseDark}
              position={[U_ROB * flowSign, 0.26, Z_ROB]}
              edgeThreshold={EDGE_THRESHOLD.CURVED}
              selected={selectedSpecId === 'frame-cabinet'}
              onSelect={select('frame-cabinet')}
              castShadow
            />
          </>
        ) : (
          [Z_MAST_REAR, Z_MAST_FRONT].map((mz) => (
            <TechnicalMesh
              key={mz}
              geometry={geoms.mastBasePlate}
              color={CAD_PALETTE.hmiSlate}
              position={[U_MAST * flowSign, 0.02, mz]}
              selected={selectedSpecId === 'frame-cabinet'}
              onSelect={select('frame-cabinet')}
              receiveShadow
            />
          ))
        )}
        {/* Main electrical control cabinet (-Z) */}
        <TechnicalMesh
          geometry={geoms.cabinet}
          color={CAD_PALETTE.frameSteel}
          position={[-0.95 * flowSign, 0.74, -1.04]}
          selected={selectedSpecId === 'frame-cabinet'}
          onSelect={select('frame-cabinet')}
          castShadow
        />
        <TechnicalMesh
          geometry={geoms.cabinetDoor}
          color={CAD_PALETTE.stainlessPolished}
          position={[-0.95 * flowSign, 0.74, -1.255]}
          edges={false}
        />
        <SpecPin3D
          spec={SPEC_MAP['frame-cabinet']}
          lang={lang}
          position={[-0.95 * flowSign, 1.62, -1.04]}
          selected={selectedSpecId === 'frame-cabinet'}
          visible={showSpecPins}
          onSelect={setSelectedSpecId}
        />
      </group>

      {/* #2 Case Infeed & Pickup Roller Conveyor (y = 0.900) */}
      <group position={getExplodeTuple('infeed-conveyor', flowSign, explodeT)}>
        {isRobotic ? (
          <>
            <TechnicalMesh
              geometry={geoms.infeedFrame}
              color={CAD_PALETTE.frameBaseDark}
              position={[-1.54 * flowSign, DECK_HEIGHT_M - 0.055, Z_PICK]}
              selected={selectedSpecId === 'infeed-conveyor'}
              onSelect={select('infeed-conveyor')}
            />
            {Array.from({ length: 11 }).map((_, i) => (
              <TechnicalMesh
                key={i}
                geometry={geoms.infeedRoller}
                color={CAD_PALETTE.stainlessPolished}
                position={[(-2.2 + i * 0.132) * flowSign, DECK_HEIGHT_M - 0.026, Z_PICK]}
                rotation={[Math.PI / 2, 0, 0]}
                edges={false}
              />
            ))}
            <TechnicalMesh
              geometry={geoms.pickupStop}
              color={CAD_PALETTE.lugAmber}
              position={[(-0.84) * flowSign, DECK_HEIGHT_M + 0.05, Z_PICK]}
            />
            {[-2.1, -1.02].map((lu) => (
              <React.Fragment key={lu}>
                <LevelingLegAssembly3D
                  x={lu * flowSign}
                  z={Z_PICK - 0.21}
                  topY={DECK_HEIGHT_M - 0.09}
                  specId="infeed-conveyor"
                  selected={selectedSpecId === 'infeed-conveyor'}
                  onSelect={setSelectedSpecId}
                />
                <LevelingLegAssembly3D
                  x={lu * flowSign}
                  z={Z_PICK + 0.21}
                  topY={DECK_HEIGHT_M - 0.09}
                  specId="infeed-conveyor"
                  selected={selectedSpecId === 'infeed-conveyor'}
                  onSelect={setSelectedSpecId}
                />
              </React.Fragment>
            ))}

            {/* Staged case waiting at pickup stop in robotic mode */}
            <group ref={infeedCaseRef} position={[U_PICK * flowSign, DECK_HEIGHT_M + caseH / 2, Z_PICK]}>
              <TechnicalMesh geometry={geoms.caseBox} color={CAD_PALETTE.cartonKraft} castShadow />
              <TechnicalMesh
                geometry={geoms.caseTape}
                color="#F8FAFC"
                position={[0, caseH / 2 + 0.002, 0]}
                edges={false}
              />
            </group>
          </>
        ) : (
          <>
            <TechnicalMesh
              geometry={geoms.infeedFrameShort}
              color={CAD_PALETTE.frameBaseDark}
              position={[-1.73 * flowSign, DECK_HEIGHT_M - 0.055, Z_PICK]}
              selected={selectedSpecId === 'infeed-conveyor'}
              onSelect={select('infeed-conveyor')}
            />
            {Array.from({ length: 8 }).map((_, i) => (
              <TechnicalMesh
                key={i}
                geometry={geoms.infeedRoller}
                color={CAD_PALETTE.stainlessPolished}
                position={[(-2.2 + i * 0.138) * flowSign, DECK_HEIGHT_M - 0.026, Z_PICK]}
                rotation={[Math.PI / 2, 0, 0]}
                edges={false}
              />
            ))}
            {[-2.1, -1.28].map((lu) => (
              <React.Fragment key={lu}>
                <LevelingLegAssembly3D
                  x={lu * flowSign}
                  z={Z_PICK - 0.21}
                  topY={DECK_HEIGHT_M - 0.09}
                  specId="infeed-conveyor"
                  selected={selectedSpecId === 'infeed-conveyor'}
                  onSelect={setSelectedSpecId}
                />
                <LevelingLegAssembly3D
                  x={lu * flowSign}
                  z={Z_PICK + 0.21}
                  topY={DECK_HEIGHT_M - 0.09}
                  specId="infeed-conveyor"
                  selected={selectedSpecId === 'infeed-conveyor'}
                  onSelect={setSelectedSpecId}
                />
              </React.Fragment>
            ))}
          </>
        )}
        <SpecPin3D
          spec={SPEC_MAP['infeed-conveyor']}
          lang={lang}
          position={[-1.68 * flowSign, DECK_HEIGHT_M + 0.26, Z_PICK + 0.26]}
          selected={selectedSpecId === 'infeed-conveyor'}
          visible={showSpecPins}
          onSelect={setSelectedSpecId}
        />
      </group>

      {/* #3 Palletizing Mechanism (4-Axis Articulated Robot vs High-Level Layer Column) */}
      <group position={getExplodeTuple('palletizing-mechanism', flowSign, explodeT)}>
        {isRobotic ? (
          <group key="robotic-4axis" position={[U_ROB * flowSign, 0.48, Z_ROB]} ref={j1Ref}>
            <TechnicalMesh
              geometry={geoms.j1Turret}
              color="#F59E0B"
              position={[0, 0.21, 0]}
              edgeThreshold={EDGE_THRESHOLD.CURVED}
              selected={selectedSpecId === 'palletizing-mechanism'}
              onSelect={select('palletizing-mechanism')}
              castShadow
            />
            {/* Shoulder J2 pivot at local y = Y_SHOULDER - 0.48 = 0.44 */}
            <group position={[0, Y_SHOULDER - 0.48, 0]}>
              <TechnicalMesh
                geometry={geoms.j1Shoulder}
                color="#D97706"
                selected={selectedSpecId === 'palletizing-mechanism'}
                onSelect={select('palletizing-mechanism')}
              />
              <group ref={j2Ref}>
                <TechnicalMesh
                  geometry={geoms.lowerArm}
                  color="#F59E0B"
                  position={[L1 / 2, 0, 0]}
                  selected={selectedSpecId === 'palletizing-mechanism'}
                  onSelect={select('palletizing-mechanism')}
                  castShadow
                />
                <TechnicalMesh
                  geometry={geoms.parallelLink}
                  color={CAD_PALETTE.hmiSlate}
                  position={[L1 / 2, 0.14, 0.08]}
                  edges={false}
                />
                <TechnicalMesh
                  geometry={geoms.jointPin}
                  color={CAD_PALETTE.hmiSlate}
                  rotation={[Math.PI / 2, 0, 0]}
                  edges={false}
                />
                {/* Elbow J3 pivot */}
                <group position={[L1, 0, 0]} ref={j3Ref}>
                  <TechnicalMesh
                    geometry={geoms.jointPin}
                    color={CAD_PALETTE.hmiSlate}
                    rotation={[Math.PI / 2, 0, 0]}
                    edges={false}
                  />
                  <TechnicalMesh
                    geometry={geoms.upperArm}
                    color="#F59E0B"
                    position={[L2 / 2, 0, 0]}
                    selected={selectedSpecId === 'palletizing-mechanism'}
                    onSelect={select('palletizing-mechanism')}
                    castShadow
                  />
                  {/* Self-leveling horizontal wrist J4 */}
                  <group position={[L2, 0, 0]} ref={wristRef}>
                    <TechnicalMesh
                      geometry={geoms.wristBody}
                      color={CAD_PALETTE.hmiSlate}
                      position={[WRIST_OFF / 2, 0, 0]}
                    />
                    <group position={[WRIST_OFF, -GRIP_DROP, 0]}>
                      <TechnicalMesh
                        geometry={geoms.eoatFrame}
                        color={CAD_PALETTE.stainlessPolished}
                        selected={selectedSpecId === 'eoat-head'}
                        onSelect={select('eoat-head')}
                      />
                      {[-caseL * 0.28, caseL * 0.28].map((cx) =>
                        [-caseW * 0.25, caseW * 0.25].map((cz) => (
                          <TechnicalMesh
                            key={`${cx}-${cz}`}
                            geometry={geoms.eoatCup}
                            color={CAD_PALETTE.lugAmber}
                            position={[cx, -0.04, cz]}
                            edges={false}
                          />
                        )),
                      )}
                      {/* Carried case rigidly attached under gripper */}
                      <group ref={carriedCaseRef} position={[0, -caseH / 2 - 0.055, 0]} visible={false}>
                        <TechnicalMesh geometry={geoms.caseBox} color={CAD_PALETTE.cartonKraft} castShadow />
                        <TechnicalMesh
                          geometry={geoms.caseTape}
                          color="#F8FAFC"
                          position={[0, caseH / 2 + 0.002, 0]}
                          edges={false}
                        />
                      </group>
                    </group>
                  </group>
                </group>
              </group>
            </group>
          </group>
        ) : (
          /* High-Level Twin-Rail Mast + Inclined Elevator + Vertical Strip-Apron Hoist */
          <group key="high-level-layer">
            {[Z_MAST_REAR, Z_MAST_FRONT].map((mz) => (
              <TechnicalMesh
                key={mz}
                geometry={geoms.mastRail}
                color={CAD_PALETTE.frameBaseDark}
                position={[U_MAST * flowSign, 1.57, mz]}
                selected={selectedSpecId === 'palletizing-mechanism'}
                onSelect={select('palletizing-mechanism')}
                castShadow
              />
            ))}
            <TechnicalMesh
              geometry={geoms.mastHeader}
              color={CAD_PALETTE.hmiSlate}
              position={[U_MAST * flowSign, 3.08, Z_PAL]}
            />
            {[Z_MAST_REAR, Z_MAST_FRONT].map((mz) => (
              <TechnicalMesh
                key={`beam-${mz}`}
                geometry={geoms.mastBeam}
                color={CAD_PALETTE.frameSteel}
                position={[0.84 * flowSign, 3.06, mz]}
              />
            ))}
            <TechnicalMesh
              geometry={geoms.mastEndTie}
              color={CAD_PALETTE.frameSteel}
              position={[1.57 * flowSign, 3.06, Z_PAL]}
            />
            <TechnicalMesh
              geometry={geoms.elevTransition}
              color={CAD_PALETTE.stainlessPolished}
              position={[(U_PAL - palL / 2 - 0.13) * flowSign, layerTableY - 0.0225, Z_PAL]}
              selected={selectedSpecId === 'palletizing-mechanism'}
              onSelect={select('palletizing-mechanism')}
            />
            {/* Inclined elevator conveyor rising cleanly from 0.90 m to layerTableY */}
            <group
              position={[((uElev0 + uElev1) / 2) * flowSign, (DECK_HEIGHT_M + layerTableY) / 2, Z_ELEV]}
              rotation={[0, 0, flowSign * elevSlope]}
            >
              <TechnicalMesh geometry={geoms.elevBed} color={CAD_PALETTE.beltFoodBlue} />
              {[-0.23, 0.23].map((rz) => (
                <TechnicalMesh
                  key={rz}
                  geometry={geoms.elevRail}
                  color={CAD_PALETTE.stainlessPolished}
                  position={[0, 0.03, rz]}
                />
              ))}
            </group>
            {[-0.20, 0.20].map((dz) => (
              <LevelingLegAssembly3D
                key={dz}
                x={((uElev0 + uElev1) / 2) * flowSign}
                z={Z_ELEV + dz}
                topY={(DECK_HEIGHT_M + layerTableY) / 2 - 0.03}
                specId="palletizing-mechanism"
                onSelect={setSelectedSpecId}
              />
            ))}
            {Array.from({ length: 3 }).map((_, idx) => (
              <group
                key={idx}
                ref={(el) => {
                  elevCaseRefs.current[idx] = el;
                }}
              >
                <TechnicalMesh geometry={geoms.caseBox} color={CAD_PALETTE.cartonKraft} />
              </group>
            ))}

            {/* Animated vertical strip-apron lowering a full layer seated ON TOP of apron */}
            <group ref={hoistCarriageRef} position={[U_PAL * flowSign, layerTableY, Z_PAL]}>
              <TechnicalMesh
                geometry={geoms.apronFrame}
                color="#F59E0B"
                position={[0, -0.0225, 0]}
                selected={selectedSpecId === 'eoat-head'}
                onSelect={select('eoat-head')}
              />
              {[-palL / 2 - 0.025, palL / 2 + 0.025].map((sx) => (
                <TechnicalMesh
                  key={sx}
                  geometry={geoms.apronSide}
                  color={CAD_PALETTE.hmiSlate}
                  position={[sx, caseH * 0.36, 0]}
                />
              ))}
              {[-0.66, 0.66].map((az) => (
                <React.Fragment key={az}>
                  <TechnicalMesh
                    geometry={geoms.hoistArm}
                    color={CAD_PALETTE.frameBaseDark}
                    position={[(-(U_PAL - U_MAST) / 2) * flowSign, -0.02, az]}
                  />
                  <TechnicalMesh
                    geometry={geoms.hoistSleeve}
                    color="#F59E0B"
                    position={[-(U_PAL - U_MAST) * flowSign, -0.02, az]}
                  />
                </React.Fragment>
              ))}
              <TechnicalMesh
                geometry={geoms.hoistCrossTie}
                color={CAD_PALETTE.frameBaseDark}
                position={[-(palL / 2 + 0.05) * flowSign, -0.02, 0]}
              />
              <group ref={hoistLayerCasesRef}>
                {layout.evenSlots.map((s, idx) => (
                  <TechnicalMesh
                    key={idx}
                    geometry={geoms.caseBox}
                    color={CAD_PALETTE.cartonKraftLight}
                    position={[s.localU * flowSign, caseH / 2, s.localZ]}
                    rotation={[0, s.yaw, 0]}
                  />
                ))}
              </group>
            </group>
          </group>
        )}

        <SpecPin3D
          spec={SPEC_MAP['palletizing-mechanism']}
          lang={lang}
          position={[isRobotic ? U_ROB * flowSign : U_MAST * flowSign, isRobotic ? 1.98 : 2.75, isRobotic ? -0.68 : Z_MAST_REAR - 0.08]}
          selected={selectedSpecId === 'palletizing-mechanism'}
          visible={showSpecPins}
          onSelect={setSelectedSpecId}
        />
      </group>

      {/* #4 EOAT Head Pin Anchor */}
      <group position={getExplodeTuple('eoat-head', flowSign, explodeT)}>
        <SpecPin3D
          spec={SPEC_MAP['eoat-head']}
          lang={lang}
          position={[isRobotic ? U_PAL * flowSign * 0.45 : U_PAL * flowSign, isRobotic ? 2.02 : layerTableY + 0.36, isRobotic ? Z_PAL + 0.16 : Z_PAL + palW / 2 + 0.14]}
          selected={selectedSpecId === 'eoat-head'}
          visible={showSpecPins}
          onSelect={setSelectedSpecId}
        />
      </group>

      {/* #5 Heavy-Duty Pallet Build & Discharge Roller Conveyor (y = 0.450) */}
      <group position={getExplodeTuple('pallet-conveyor', flowSign, explodeT)}>
        <TechnicalMesh
          geometry={geoms.palConvFrame}
          color={CAD_PALETTE.frameBaseDark}
          position={[1.20 * flowSign, PALLET_CONVEYOR_Y - 0.085, Z_PAL]}
          selected={selectedSpecId === 'pallet-conveyor'}
          onSelect={select('pallet-conveyor')}
        />
        {Array.from({ length: 12 }).map((_, i) => (
          <TechnicalMesh
            key={i}
            geometry={geoms.palRoller}
            color={CAD_PALETTE.stainlessPolished}
            position={[(0.26 + i * 0.168) * flowSign, PALLET_CONVEYOR_Y - 0.042, Z_PAL]}
            rotation={[Math.PI / 2, 0, 0]}
            edges={false}
          />
        ))}
        {[0.30, 1.20, 2.10].map((lu) => (
          <React.Fragment key={lu}>
            <LevelingLegAssembly3D
              x={lu * flowSign}
              z={Z_PAL - palW / 2 - 0.05}
              topY={PALLET_CONVEYOR_Y - 0.13}
              specId="pallet-conveyor"
              selected={selectedSpecId === 'pallet-conveyor'}
              onSelect={setSelectedSpecId}
            />
            <LevelingLegAssembly3D
              x={lu * flowSign}
              z={Z_PAL + palW / 2 + 0.05}
              topY={PALLET_CONVEYOR_Y - 0.13}
              specId="pallet-conveyor"
              selected={selectedSpecId === 'pallet-conveyor'}
              onSelect={setSelectedSpecId}
            />
          </React.Fragment>
        ))}
        <SpecPin3D
          spec={SPEC_MAP['pallet-conveyor']}
          lang={lang}
          position={[1.82 * flowSign, PALLET_CONVEYOR_Y + 0.22, Z_PAL + palW / 2 + 0.18]}
          selected={selectedSpecId === 'pallet-conveyor'}
          visible={showSpecPins}
          onSelect={setSelectedSpecId}
        />
      </group>

      {/* #6 Automatic Empty Pallet Stack Dispenser Magazine */}
      <group position={getExplodeTuple('pallet-magazine', flowSign, explodeT)}>
        <group position={[1.62 * flowSign, 0, -0.82]}>
          {[
            [-palL / 2 + 0.04, -palW / 2 + 0.04],
            [palL / 2 - 0.04, -palW / 2 + 0.04],
            [-palL / 2 + 0.04, palW / 2 - 0.04],
            [palL / 2 - 0.04, palW / 2 - 0.04],
          ].map(([mx, mz], i) => (
            <TechnicalMesh
              key={i}
              geometry={geoms.magPost}
              color={CAD_PALETTE.stainlessPolished}
              position={[mx, 0.74, mz]}
              selected={selectedSpecId === 'pallet-magazine'}
              onSelect={select('pallet-magazine')}
            />
          ))}
          <TechnicalMesh geometry={geoms.magCross} color={CAD_PALETTE.frameBaseDark} position={[0, 1.44, -palW / 2 + 0.04]} />
          <TechnicalMesh geometry={geoms.magSide} color={CAD_PALETTE.frameBaseDark} position={[-palL / 2 + 0.04, 1.44, 0]} />
          <TechnicalMesh geometry={geoms.magSide} color={CAD_PALETTE.frameBaseDark} position={[palL / 2 - 0.04, 1.44, 0]} />
          {/* Stack of 5 empty wood pallets */}
          {Array.from({ length: 5 }).map((_, pIdx) => (
            <group key={pIdx} position={[0, 0.014 + pIdx * 0.15, 0]}>
              <TechnicalMesh geometry={geoms.palletTopDeck} color="#D4A373" position={[0, 0.13, 0]} />
              {[-palW * 0.4, 0, palW * 0.4].map((rz) => (
                <TechnicalMesh key={rz} geometry={geoms.palletBotRunner} color="#B08968" position={[0, 0.013, rz]} edges={false} />
              ))}
            </group>
          ))}
        </group>
        <SpecPin3D
          spec={SPEC_MAP['pallet-magazine']}
          lang={lang}
          position={[1.62 * flowSign, 1.56, -0.82]}
          selected={selectedSpecId === 'pallet-magazine'}
          visible={showSpecPins}
          onSelect={setSelectedSpecId}
        />
      </group>

      {/* #7 Parametric Pallet Load & Stacked Case Grid */}
      <group position={getExplodeTuple('pallet-load', flowSign, explodeT)}>
        <group position={[U_PAL * flowSign, PALLET_CONVEYOR_Y, Z_PAL]}>
          {/* Base active wooden pallet */}
          <TechnicalMesh
            geometry={geoms.palletTopDeck}
            color="#D4A373"
            position={[0, 0.13, 0]}
            selected={selectedSpecId === 'pallet-load'}
            onSelect={select('pallet-load')}
            receiveShadow
          />
          {[-palW * 0.4, 0, palW * 0.4].map((rz) => (
            <React.Fragment key={rz}>
              <TechnicalMesh geometry={geoms.palletBotRunner} color="#B08968" position={[0, 0.013, rz]} />
              {[-palL * 0.4, 0, palL * 0.4].map((bx) => (
                <TechnicalMesh key={bx} geometry={geoms.palletBlock} color="#9C6644" position={[bx, 0.071, rz]} edges={false} />
              ))}
            </React.Fragment>
          ))}

          {/* Stacked case layers matching formulas.ts 1:1 */}
          {Array.from({ length: steadyLayers }).map((_, lIdx) => {
            const slots = lIdx % 2 === 1 ? layout.oddSlots : layout.evenSlots;
            const yCase = 0.144 + lIdx * caseH + caseH / 2;
            const tone = lIdx % 2 === 0 ? CAD_PALETTE.cartonKraft : CAD_PALETTE.cartonKraftLight;
            return slots.map((s, sIdx) => (
              <group
                key={`${lIdx}-${sIdx}`}
                position={[s.localU * flowSign, yCase, s.localZ]}
                rotation={[0, s.yaw, 0]}
              >
                <TechnicalMesh
                  geometry={geoms.caseBox}
                  color={tone}
                  selected={selectedSpecId === 'pallet-load'}
                  onSelect={select('pallet-load')}
                  castShadow
                />
                <TechnicalMesh
                  geometry={geoms.caseTape}
                  color="#F8FAFC"
                  position={[0, caseH / 2 + 0.002, 0]}
                  edges={false}
                />
              </group>
            ));
          })}
        </group>
        <SpecPin3D
          spec={SPEC_MAP['pallet-load']}
          lang={lang}
          position={[U_PAL * flowSign, PALLET_DECK_TOP_Y + steadyLayers * caseH + 0.16, Z_PAL + palW / 2 + 0.14]}
          selected={selectedSpecId === 'pallet-load'}
          visible={showSpecPins}
          onSelect={setSelectedSpecId}
        />
      </group>

      {/* #8 Perimeter Safety Fencing, Type-4 Light Curtains, Standalone HMI Pedestal & Andon */}
      <group position={getExplodeTuple('hmi-arm', flowSign, explodeT)}>
        {/* Corner fence posts grounded strictly at y = 0.000 */}
        {[
          [-1.72, -1.36],
          [2.30, -1.36],
          [-1.72, 1.22],
          [0.86, 1.22],
        ].map(([fx, fz], i) => (
          <TechnicalMesh
            key={i}
            geometry={geoms.fencePost}
            color={CAD_PALETTE.hmiSlate}
            position={[fx * flowSign, 0.86, fz]}
          />
        ))}
        <TechnicalMesh
          geometry={geoms.fenceBack}
          color={CAD_PALETTE.guardPolycarb}
          position={[0.29 * flowSign, 0.84, -1.36]}
          opacity={guardAlpha}
          renderOrder={RENDER_ORDER.SAFETY_GUARD}
          doubleSided
        />
        <TechnicalMesh
          geometry={geoms.fenceSide}
          color={CAD_PALETTE.guardPolycarb}
          position={[-1.72 * flowSign, 0.84, -0.07]}
          opacity={guardAlpha * 0.75}
          renderOrder={RENDER_ORDER.SAFETY_GUARD}
          doubleSided
        />
        <group position={[-1.72 * flowSign, 0.84, 1.22]} ref={fenceDoorRef}>
          <TechnicalMesh
            geometry={geoms.fenceFrontPart}
            color={CAD_PALETTE.guardPolycarb}
            position={[1.29 * flowSign, 0, 0]}
            opacity={guardAlpha}
            renderOrder={RENDER_ORDER.SAFETY_GUARD}
            doubleSided
            onSelect={select('hmi-arm')}
          />
        </group>

        {/* Twin Type-4 Safety Light-Curtain Bollards at outfeed opening */}
        {[Z_PAL - 0.62, Z_PAL + 0.62].map((bz) => (
          <TechnicalMesh
            key={bz}
            geometry={geoms.curtainBollard}
            color="#EAB308"
            position={[2.28 * flowSign, 0.74, bz]}
            selected={selectedSpecId === 'hmi-arm'}
            onSelect={select('hmi-arm')}
          />
        ))}

        {/* Standalone grounded HMI operator pedestal outside safety fence */}
        <group position={[-1.25 * flowSign, 0, 1.38]}>
          <TechnicalMesh geometry={geoms.hmiFoot} color={CAD_PALETTE.hmiSlate} position={[0, 0.016, 0]} />
          <TechnicalMesh
            geometry={geoms.hmiPost}
            color={CAD_PALETTE.stainlessPolished}
            position={[0, 0.71, 0]}
            edges={false}
          />
          <HmiSwingConsole3D
            position={[0, 1.42, 0.14]}
            rotationY={0}
            title="PAL-450"
            metricLine={`${derived.palletsPerHour.toFixed(1)} PAL/H`}
            accentHex="#F59E0B"
            specId="hmi-arm"
            selected={selectedSpecId === 'hmi-arm'}
            onSelect={setSelectedSpecId}
          />
        </group>

        <AndonStackLight3D
          position={[0.86 * flowSign, 1.72, 1.22]}
          warningsCount={warningsCount}
          specId="hmi-arm"
          selected={selectedSpecId === 'hmi-arm'}
          onSelect={setSelectedSpecId}
        />
        <SpecPin3D
          spec={SPEC_MAP['hmi-arm']}
          lang={lang}
          position={[-1.25 * flowSign, 1.72, 1.52]}
          selected={selectedSpecId === 'hmi-arm'}
          visible={showSpecPins}
          onSelect={setSelectedSpecId}
        />
      </group>

      {/* Process Direction Flow Arrows */}
      <FlowArrow3D
        position={[-1.96 * flowSign, DECK_HEIGHT_M + 0.30, Z_PICK]}
        flowSign={flowSign}
        color="#0284C7"
        length={0.30}
      />
      <FlowArrow3D
        position={[2.02 * flowSign, PALLET_CONVEYOR_Y + 0.34, Z_PAL]}
        flowSign={flowSign}
        color="#059669"
        length={0.34}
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
            position={[-1.25 * flowSign, 0, 1.82]}
            rotationY={Math.PI}
            serviceMode={serviceAccessMode}
            onSelect={select('hmi-arm')}
          />
        </group>
      )}
    </group>
  );
};

export default PalletizerScene;
