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
  buildCurvedPipeGeometry,
  buildDomeLathe,
  buildSolidAnnularCutaway,
} from '../../primitives3d/cadGeometry';
import {
  DECK_HEIGHT_M,
  getRotaryFillerClearanceZones,
  getRotaryFillerPorts,
  type RotaryFillerParams,
} from './schema';
import { calculateRotaryFillerMetrics } from './formulas';
import { ROTARY_FILLER_SPECS } from './specs';

export interface RotaryFillerSceneProps {
  params: RotaryFillerParams;
}

const SPEC_MAP = Object.fromEntries(ROTARY_FILLER_SPECS.map((s) => [s.id, s]));

// Exact circle-tangent pitch-matched rotary monoblock geometry (ZERO slip, ZERO drift)
const N_FILL = 12;
const N_STAR = 5;
const N_CAP = 6;

const R_FILL = 0.5;
const R_STAR = (N_STAR / N_FILL) * R_FILL; // 0.2083333 m
const R_CAP = (N_CAP / N_FILL) * R_FILL; // 0.25 m
const POCKET_PITCH = (2 * Math.PI * R_FILL) / N_FILL; // 0.2617994 m

const Z_CONV = 0.35;
const Z_STAR = Z_CONV - R_STAR; // 0.1416667 m
const U_F = -0.22;
const Z_F = -0.14;
const DU_1 = Math.sqrt((R_STAR + R_FILL) ** 2 - (Z_STAR - Z_F) ** 2);
const U_S1 = U_F - DU_1; // -0.86992 m
const U_TR = U_F + DU_1; // +0.42992 m

const Z_C = -0.05;
const DU_2 = Math.sqrt((R_STAR + R_CAP) ** 2 - (Z_STAR - Z_C) ** 2);
const U_C = U_TR + DU_2; // +0.84625 m
const U_S3 = U_C + DU_2; // +1.26258 m

const ALPHA_1 = Math.atan2(Z_F - Z_STAR, U_F - U_S1); // < 0
const ALPHA_2 = Math.atan2(Z_C - Z_STAR, U_C - U_TR); // < 0

const U_INFEED_START = -1.9;
const U_OUTFEED_END = 1.9;

const L0 = U_S1 - U_INFEED_START;
const L1 = R_STAR * (Math.PI * 0.5 - ALPHA_1);
const L2 = R_FILL * (Math.PI - 2 * ALPHA_1);
const L3 = R_STAR * (Math.PI - ALPHA_1 - ALPHA_2);
const L4 = R_CAP * (Math.PI - 2 * ALPHA_2);
const L5 = R_STAR * (Math.PI * 0.5 - ALPHA_2);
const L6 = U_OUTFEED_END - U_S3;

const S1_START = L0;
const F_START = S1_START + L1;
const TR_START = F_START + L2;
const C_START = TR_START + L3;
const S3_START = C_START + L4;
const OUTFEED_START = S3_START + L5;
const S_TOTAL = OUTFEED_START + L6;

const MAX_BOTTLES = Math.ceil(S_TOTAL / POCKET_PITCH) + 1;

interface PathSample {
  u: number;
  z: number;
  fillFrac: number;
  capApplied: boolean;
}

function sampleBottlePath(s: number): PathSample {
  if (s < S1_START) {
    return { u: U_INFEED_START + s, z: Z_CONV, fillFrac: 0, capApplied: false };
  }
  if (s < F_START) {
    const theta = Math.PI * 0.5 - (s - S1_START) / R_STAR;
    return {
      u: U_S1 + R_STAR * Math.cos(theta),
      z: Z_STAR + R_STAR * Math.sin(theta),
      fillFrac: 0,
      capApplied: false,
    };
  }
  if (s < TR_START) {
    const frac = (s - F_START) / L2;
    const theta = Math.PI + ALPHA_1 + (s - F_START) / R_FILL;
    return {
      u: U_F + R_FILL * Math.cos(theta),
      z: Z_F + R_FILL * Math.sin(theta),
      fillFrac: Math.max(0, Math.min(1, (frac - 0.08) / 0.80)),
      capApplied: false,
    };
  }
  if (s < C_START) {
    const theta = Math.PI - ALPHA_1 - (s - TR_START) / R_STAR;
    return {
      u: U_TR + R_STAR * Math.cos(theta),
      z: Z_STAR + R_STAR * Math.sin(theta),
      fillFrac: 1,
      capApplied: false,
    };
  }
  if (s < S3_START) {
    const frac = (s - C_START) / L4;
    const theta = Math.PI + ALPHA_2 + (s - C_START) / R_CAP;
    return {
      u: U_C + R_CAP * Math.cos(theta),
      z: Z_C + R_CAP * Math.sin(theta),
      fillFrac: 1,
      capApplied: frac >= 0.45,
    };
  }
  if (s < OUTFEED_START) {
    const theta = Math.PI - ALPHA_2 - (s - S3_START) / R_STAR;
    return {
      u: U_S3 + R_STAR * Math.cos(theta),
      z: Z_STAR + R_STAR * Math.sin(theta),
      fillFrac: 1,
      capApplied: true,
    };
  }
  return { u: U_S3 + (s - OUTFEED_START), z: Z_CONV, fillFrac: 1, capApplied: true };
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

function normalizeAngle0To2Pi(rad: number): number {
  const tau = Math.PI * 2;
  return ((rad % tau) + tau) % tau;
}

export const RotaryFillerScene: React.FC<RotaryFillerSceneProps> = ({ params }) => {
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
  const isPiston = params.fillerType === 'volumetricPiston';
  const isScrewCap = params.capType === 'screwCap';

  const derived = useMemo(() => calculateRotaryFillerMetrics(params), [params]);
  const ports = useMemo(() => getRotaryFillerPorts(params), [params]);
  const clearanceZones = useMemo(() => getRotaryFillerClearanceZones(params), [params]);

  // Real physical container sizing in meters
  const bottleR = Math.min(0.048, Math.max(0.024, params.bottleDiameterMm / 2000));
  const bottleH = Math.min(0.32, Math.max(0.13, params.bottleHeightMm / 1000));
  const bodyH = bottleH * 0.72;
  const neckH = bottleH * 0.28;
  const yBowlBot = Math.max(1.66, DECK_HEIGHT_M + bottleH + 0.44);
  const liquidColor = params.viscosityCp > 250 ? '#FEF3C7' : '#38BDF8';
  const capColor = isScrewCap ? '#0284C7' : '#EA580C';

  // Refs for pure simClock.time synchronized kinematics
  const screwRef = useRef<THREE.Group | null>(null);
  const s1Ref = useRef<THREE.Group | null>(null);
  const fillerRef = useRef<THREE.Group | null>(null);
  const trRef = useRef<THREE.Group | null>(null);
  const capperRef = useRef<THREE.Group | null>(null);
  const s3Ref = useRef<THREE.Group | null>(null);
  const bottleRefs = useRef<Array<THREE.Group | null>>([]);
  const bottleLiquidRefs = useRef<Array<THREE.Mesh | null>>([]);
  const bottleCapRefs = useRef<Array<THREE.Mesh | null>>([]);
  const pistonRodRefs = useRef<Array<THREE.Group | null>>([]);
  const capHeadRefs = useRef<Array<THREE.Group | null>>([]);
  const frontDoorRef = useRef<THREE.Group | null>(null);
  const accessBlendRef = useRef(0);

  // Static/cutaway geometries (disposed cleanly on unmount/update)
  const geoms = useMemo(() => {
    const cutRad = (params.cutawayAngleDeg * Math.PI) / 180;
    const phiStart = cutRad / 2;
    const phiLength = Math.max(0.4, Math.PI * 2 - cutRad);

    // Base monoblock plinths & sloped drain pan
    const baseSkirt = new THREE.BoxGeometry(2.68, 0.44, 1.38);
    const drainDeck = new THREE.BoxGeometry(2.84, 0.08, 1.52);
    const fillerPedestal = new THREE.CylinderGeometry(0.46, 0.50, 0.22, 32);
    const capperPedestal = new THREE.CylinderGeometry(0.24, 0.27, 0.22, 24);
    const starHub = new THREE.CylinderGeometry(0.08, 0.09, 0.28, 18);
    const cipManifold = new THREE.CylinderGeometry(0.032, 0.032, 1.25, 14);
    const cipPipe = buildCurvedPipeGeometry(
      [
        [U_F * flowSign, 0.56, -0.84],
        [U_F * flowSign, 0.56, -0.62],
        [U_F * flowSign, 0.90, -0.58],
        [U_F * flowSign, yBowlBot + 0.14, -0.58],
        [U_F * flowSign, yBowlBot + 0.14, Z_F - 0.34],
      ],
      0.026,
      28,
      12,
    );
    const productFeedPipe = buildCurvedPipeGeometry(
      [
        [U_F * flowSign, 2.44, -0.54],
        [U_F * flowSign, 2.44, Z_F - 0.32],
        [U_F * flowSign, yBowlBot + 0.38, Z_F - 0.32],
      ],
      0.028,
      20,
      12,
    );
    const feedCollar = new THREE.CylinderGeometry(0.048, 0.048, 0.032, 16);

    // Infeed & outfeed conveyors (strictly at y = DECK_HEIGHT_M = 0.900)
    const infeedLen = U_S1 - U_INFEED_START + 0.06;
    const outfeedLen = U_OUTFEED_END - U_S3 + 0.06;
    const infeedBelt = new THREE.BoxGeometry(infeedLen, 0.034, 0.14);
    const infeedRail = new THREE.BoxGeometry(infeedLen, 0.065, 0.016);
    const outfeedBelt = new THREE.BoxGeometry(outfeedLen, 0.034, 0.14);
    const outfeedRail = new THREE.BoxGeometry(outfeedLen, 0.065, 0.016);

    // Helical timing screw
    const screwPts: THREE.Vector3[] = [];
    for (let i = 0; i <= 40; i++) {
      const f = i / 40;
      const a = f * Math.PI * 2 * 4;
      screwPts.push(new THREE.Vector3(-0.24 + f * 0.48, Math.cos(a) * 0.042, Math.sin(a) * 0.042));
    }
    const screwCore = new THREE.CylinderGeometry(0.028, 0.028, 0.50, 14);
    const screwFlight = new THREE.TubeGeometry(new THREE.CatmullRomCurve3(screwPts), 48, 0.011, 8, false);

    // Starwheels (notched pocket disks approximated with clean rim + radial arms + pocket cradles)
    const starPlate = new THREE.CylinderGeometry(R_STAR - 0.012, R_STAR - 0.012, 0.024, 30);
    const pocketCup = new THREE.CylinderGeometry(0.036, 0.036, 0.028, 14);
    const starShaft = new THREE.CylinderGeometry(0.032, 0.032, 0.30, 14);

    // Filler turret & valves / pistons
    const fillerPlate = new THREE.CylinderGeometry(R_FILL + 0.05, R_FILL + 0.05, 0.032, 48);
    const fillerTopHub = new THREE.CylinderGeometry(0.22, 0.24, yBowlBot - 0.88, 28);
    const bottlePedestal = new THREE.CylinderGeometry(0.048, 0.052, 0.022, 16);
    const valveBody = new THREE.CylinderGeometry(0.028, 0.032, 0.16, 14);
    const valveNozzle = new THREE.CylinderGeometry(0.011, 0.014, 0.08, 10);
    const pistonBarrel = new THREE.CylinderGeometry(0.028, 0.028, 0.18, 14);
    const pistonRod = new THREE.CylinderGeometry(0.011, 0.011, 0.16, 10);
    const pistonArm = new THREE.BoxGeometry(0.085, 0.028, 0.028);

    // Solid thick-walled annular product bowl cutaway (Guardrail #4 — ZERO ClippingPlane)
    const bowlOuter = buildSolidAnnularCutaway(0.475, 0.50, 0, 0.36, phiStart, phiLength, 48);
    const bowlInner = buildSolidAnnularCutaway(0.22, 0.245, 0, 0.36, phiStart, phiLength, 36);
    const bowlFloor = buildSolidAnnularCutaway(0.22, 0.50, 0, 0.024, phiStart, phiLength, 48);
    const bowlLiquid = buildSolidAnnularCutaway(0.25, 0.47, 0.026, 0.24, phiStart, phiLength, 44);
    const bowlDome = buildDomeLathe(0.50, phiStart, phiLength, 48, 16);
    const sprayBall = new THREE.SphereGeometry(0.034, 14, 12);
    const sprayStem = new THREE.CylinderGeometry(0.012, 0.012, 0.22, 10);
    const levelProbe = new THREE.CylinderGeometry(0.010, 0.010, 0.32, 10);

    // Capper turret & sorter bowl/chute
    const capPlate = new THREE.CylinderGeometry(R_CAP + 0.04, R_CAP + 0.04, 0.032, 36);
    const capColumn = new THREE.CylinderGeometry(0.095, 0.11, 0.85, 22);
    const capHeadBody = new THREE.CylinderGeometry(0.032, 0.032, 0.20, 14);
    const capChuckScrew = new THREE.CylinderGeometry(0.026, 0.022, 0.065, 14);
    const capChuckSnap = new THREE.CylinderGeometry(0.038, 0.038, 0.042, 16);
    const sorterBowl = buildSolidAnnularCutaway(0.18, 0.24, 0, 0.22, 0, Math.PI * 2, 32);
    const sorterFloor = new THREE.CylinderGeometry(0.24, 0.24, 0.024, 32);
    const sorterChute = new THREE.BoxGeometry(0.065, 0.028, 0.56);
    const sorterPedestal = new THREE.CylinderGeometry(0.036, 0.044, 1.18, 16);
    const sorterFlange = new THREE.CylinderGeometry(0.082, 0.092, 0.028, 18);

    // Bottle meshes
    const bottleBody = new THREE.CylinderGeometry(bottleR, bottleR, bodyH, 18);
    const bottleNeck = new THREE.CylinderGeometry(bottleR * 0.38, bottleR * 0.85, neckH, 16);
    const bottleLiquid = new THREE.CylinderGeometry(bottleR * 0.88, bottleR * 0.88, bodyH * 0.92, 16);
    const bottleCap = new THREE.CylinderGeometry(bottleR * 0.42, bottleR * 0.44, 0.028, 14);

    // Enclosure guarding
    const guardFront = new THREE.BoxGeometry(2.58, 1.46, 0.018);
    const guardSide = new THREE.BoxGeometry(0.018, 1.46, 1.44);
    const guardRear = new THREE.BoxGeometry(2.58, 1.46, 0.018);
    const guardPost = new THREE.BoxGeometry(0.045, 1.54, 0.045);
    const guardRoof = new THREE.BoxGeometry(2.68, 0.045, 1.52);

    return {
      baseSkirt,
      drainDeck,
      fillerPedestal,
      capperPedestal,
      starHub,
      cipManifold,
      cipPipe,
      productFeedPipe,
      feedCollar,
      infeedBelt,
      infeedRail,
      outfeedBelt,
      outfeedRail,
      screwCore,
      screwFlight,
      starPlate,
      pocketCup,
      starShaft,
      fillerPlate,
      fillerTopHub,
      bottlePedestal,
      valveBody,
      valveNozzle,
      pistonBarrel,
      pistonRod,
      pistonArm,
      bowlOuterBody: bowlOuter.bodyGeom,
      bowlOuterCap: bowlOuter.capGeom,
      bowlInnerBody: bowlInner.bodyGeom,
      bowlInnerCap: bowlInner.capGeom,
      bowlFloorBody: bowlFloor.bodyGeom,
      bowlFloorCap: bowlFloor.capGeom,
      bowlLiquidBody: bowlLiquid.bodyGeom,
      bowlLiquidCap: bowlLiquid.capGeom,
      bowlDome,
      sprayBall,
      sprayStem,
      levelProbe,
      capPlate,
      capColumn,
      capHeadBody,
      capChuckScrew,
      capChuckSnap,
      sorterBowlBody: sorterBowl.bodyGeom,
      sorterFloor,
      sorterChute,
      sorterPedestal,
      sorterFlange,
      bottleBody,
      bottleNeck,
      bottleLiquid,
      bottleCap,
      guardFront,
      guardSide,
      guardRear,
      guardPost,
      guardRoof,
    };
  }, [params.cutawayAngleDeg, flowSign, yBowlBot, bottleR, bodyH, neckH]);

  useEffect(() => {
    return () => {
      Object.values(geoms).forEach((g) => {
        if (g) g.dispose();
      });
    };
  }, [geoms]);

  // Synchronized pure simClock.time kinematics (zero drift, zero setState)
  useFrame((_, delta) => {
    const dt = Math.min(0.05, Math.max(0.001, delta));
    // Visual speed scaled gently so human eye clearly tracks bottle transfer & valve filling
    const bottlesPerSec = Math.min(5.2, Math.max(0.9, derived.effectiveBph / 3600));
    const speedMps = bottlesPerSec * POCKET_PITCH;
    const sPhase = ((simClock.time * speedMps) % POCKET_PITCH + POCKET_PITCH) % POCKET_PITCH;

    // 1. Rotate helical infeed screw continuously
    if (screwRef.current) {
      screwRef.current.rotation.x = flowSign * simClock.time * bottlesPerSec * Math.PI * 2;
    }

    // 2. Exact pitch-locked rotation of all 5 rotary wheels
    const setWheelRot = (
      ref: React.RefObject<THREE.Group | null>,
      sStart: number,
      thetaStart: number,
      dir: 1 | -1,
      radius: number,
    ) => {
      if (!ref.current) return;
      const thetaRef = thetaStart + dir * ((sPhase - sStart) / radius);
      ref.current.rotation.y = flowSign === 1 ? -thetaRef : thetaRef - Math.PI;
    };

    setWheelRot(s1Ref, S1_START, Math.PI * 0.5, -1, R_STAR);
    setWheelRot(fillerRef, F_START, Math.PI + ALPHA_1, 1, R_FILL);
    setWheelRot(trRef, TR_START, Math.PI - ALPHA_1, -1, R_STAR);
    setWheelRot(capperRef, C_START, Math.PI + ALPHA_2, 1, R_CAP);
    setWheelRot(s3Ref, S3_START, Math.PI - ALPHA_2, -1, R_STAR);

    // 3. Animate individual metering piston rods across the 227° active filling arc
    const fThetaRef = Math.PI + ALPHA_1 + (sPhase - F_START) / R_FILL;
    const fillArcStart = normalizeAngle0To2Pi(Math.PI + ALPHA_1);
    const fillArcSpan = Math.PI - 2 * ALPHA_1;
    pistonRodRefs.current.forEach((pRef, j) => {
      if (!pRef) return;
      const worldTheta = normalizeAngle0To2Pi(fThetaRef + (j * Math.PI * 2) / N_FILL);
      const rel = normalizeAngle0To2Pi(worldTheta - fillArcStart);
      if (rel <= fillArcSpan) {
        const f = rel / fillArcSpan;
        pRef.position.y = 0.08 - Math.sin(f * Math.PI) * 0.07;
      } else {
        pRef.position.y = 0.08;
      }
    });

    // 4. Animate rotary capper heads descending over the active capping arc
    const cThetaRef = Math.PI + ALPHA_2 + (sPhase - C_START) / R_CAP;
    const capArcStart = normalizeAngle0To2Pi(Math.PI + ALPHA_2);
    const capArcSpan = Math.PI - 2 * ALPHA_2;
    capHeadRefs.current.forEach((hRef, j) => {
      if (!hRef) return;
      const worldTheta = normalizeAngle0To2Pi(cThetaRef + (j * Math.PI * 2) / N_CAP);
      const rel = normalizeAngle0To2Pi(worldTheta - capArcStart);
      if (rel <= capArcSpan) {
        const f = rel / capArcSpan;
        hRef.position.y = 0.08 - Math.sin(f * Math.PI) * 0.075;
      } else {
        hRef.position.y = 0.08;
      }
    });

    // 5. Move every bottle along the continuous 7-segment path (ZERO jump/slip)
    bottleRefs.current.forEach((bGroup, i) => {
      if (!bGroup) return;
      const s = sPhase + i * POCKET_PITCH;
      if (s > S_TOTAL) {
        bGroup.visible = false;
        return;
      }
      bGroup.visible = true;
      const sample = sampleBottlePath(s);
      bGroup.position.set(sample.u * flowSign, DECK_HEIGHT_M, sample.z);

      const liq = bottleLiquidRefs.current[i];
      if (liq) {
        if (sample.fillFrac <= 0.02) {
          liq.visible = false;
        } else {
          liq.visible = true;
          const scaleY = Math.max(0.04, sample.fillFrac);
          liq.scale.set(1, scaleY, 1);
          liq.position.y = 0.012 + (bodyH * 0.92 * scaleY) / 2;
        }
      }

      const cap = bottleCapRefs.current[i];
      if (cap) {
        cap.visible = sample.capApplied;
      }
    });

    // 6. Service access door opening
    const targetOpen = serviceAccessMode ? 1 : 0;
    accessBlendRef.current += (targetOpen - accessBlendRef.current) * Math.min(1, dt * 7);
    if (frontDoorRef.current) {
      frontDoorRef.current.rotation.y = accessBlendRef.current * 1.05;
    }
  });

  const select = (id: string) => () => setSelectedSpecId(id);
  const warningsCount = derived.warnings.length;

  return (
    <group>
      {/* #1 Sloped Sanitary Monoblock Base, CIP Drain Pan & Grounded Feet */}
      <group position={getExplodeTuple('monoblock-base', flowSign, explodeT)}>
        <TechnicalMesh
          geometry={geoms.baseSkirt}
          color={CAD_PALETTE.frameSteel}
          position={[0.14 * flowSign, 0.44, -0.02]}
          selected={selectedSpecId === 'monoblock-base'}
          onSelect={select('monoblock-base')}
          castShadow
        />
        <TechnicalMesh
          geometry={geoms.drainDeck}
          color={CAD_PALETTE.stainlessPolished}
          position={[0.14 * flowSign, 0.70, -0.02]}
          selected={selectedSpecId === 'monoblock-base'}
          onSelect={select('monoblock-base')}
          receiveShadow
        />
        <TechnicalMesh
          geometry={geoms.fillerPedestal}
          color={CAD_PALETTE.frameBaseDark}
          position={[U_F * flowSign, 0.79, Z_F]}
          edgeThreshold={EDGE_THRESHOLD.CURVED}
          selected={selectedSpecId === 'monoblock-base'}
          onSelect={select('monoblock-base')}
        />
        <TechnicalMesh
          geometry={geoms.capperPedestal}
          color={CAD_PALETTE.frameBaseDark}
          position={[U_C * flowSign, 0.79, Z_C]}
          edgeThreshold={EDGE_THRESHOLD.CURVED}
          selected={selectedSpecId === 'monoblock-base'}
          onSelect={select('monoblock-base')}
        />
        {[U_S1, U_TR, U_S3].map((su, idx) => (
          <TechnicalMesh
            key={idx}
            geometry={geoms.starHub}
            color={CAD_PALETTE.hmiSlate}
            position={[su * flowSign, 0.78, Z_STAR]}
            edgeThreshold={EDGE_THRESHOLD.CURVED}
          />
        ))}
        {/* 6 grounded sanitary leveling feet strictly at y = 0.000 */}
        {[
          [-1.08, -0.60],
          [-1.08, 0.56],
          [0.14, -0.60],
          [0.14, 0.56],
          [1.36, -0.60],
          [1.36, 0.56],
        ].map(([fu, fz], idx) => (
          <LevelingLegAssembly3D
            key={idx}
            x={fu * flowSign}
            z={fz}
            topY={0.22}
            specId="monoblock-base"
            selected={selectedSpecId === 'monoblock-base'}
            onSelect={setSelectedSpecId}
          />
        ))}
        {/* Rear CIP manifold & riser piping */}
        <TechnicalMesh
          geometry={geoms.cipManifold}
          color={CAD_PALETTE.stainlessPolished}
          position={[U_F * flowSign, 0.56, -0.78]}
          rotation={[0, 0, Math.PI / 2]}
          edgeThreshold={EDGE_THRESHOLD.CURVED}
          selected={selectedSpecId === 'monoblock-base'}
          onSelect={select('monoblock-base')}
        />
        <TechnicalMesh
          geometry={geoms.cipPipe}
          color={CAD_PALETTE.stainlessPolished}
          edgeThreshold={EDGE_THRESHOLD.CURVED}
        />
        <TechnicalMesh
          geometry={geoms.productFeedPipe}
          color="#0284C7"
          edgeThreshold={EDGE_THRESHOLD.CURVED}
        />
        <TechnicalMesh
          geometry={geoms.feedCollar}
          color={CAD_PALETTE.stainlessPolished}
          position={[U_F * flowSign, yBowlBot + 0.42, Z_F - 0.32]}
          edges={false}
        />
        <SpecPin3D
          spec={SPEC_MAP['monoblock-base']}
          lang={lang}
          position={[0.14 * flowSign, 0.44, -0.82]}
          selected={selectedSpecId === 'monoblock-base'}
          visible={showSpecPins}
          onSelect={setSelectedSpecId}
        />
      </group>

      {/* #2 Infeed Slat Belt, Helical Timing Screw & Infeed Starwheel S1 */}
      <group position={getExplodeTuple('infeed-screw-star', flowSign, explodeT)}>
        <TechnicalMesh
          geometry={geoms.infeedBelt}
          color={CAD_PALETTE.beltSlateBlue}
          position={[((U_INFEED_START + U_S1) / 2) * flowSign, DECK_HEIGHT_M - 0.017, Z_CONV]}
          selected={selectedSpecId === 'infeed-screw-star'}
          onSelect={select('infeed-screw-star')}
          receiveShadow
        />
        {[-0.08, 0.08].map((rz) => (
          <TechnicalMesh
            key={rz}
            geometry={geoms.infeedRail}
            color={CAD_PALETTE.stainlessPolished}
            position={[((U_INFEED_START + U_S1) / 2) * flowSign, DECK_HEIGHT_M + 0.025, Z_CONV + rz]}
          />
        ))}
        {/* Grounded infeed legs */}
        {[-1.76, -1.18].map((lu) => (
          <React.Fragment key={lu}>
            <LevelingLegAssembly3D
              x={lu * flowSign}
              z={Z_CONV - 0.075}
              topY={DECK_HEIGHT_M - 0.034}
              specId="infeed-screw-star"
              selected={selectedSpecId === 'infeed-screw-star'}
              onSelect={setSelectedSpecId}
            />
            <LevelingLegAssembly3D
              x={lu * flowSign}
              z={Z_CONV + 0.075}
              topY={DECK_HEIGHT_M - 0.034}
              specId="infeed-screw-star"
              selected={selectedSpecId === 'infeed-screw-star'}
              onSelect={setSelectedSpecId}
            />
          </React.Fragment>
        ))}

        {/* Rotating helical timing screw */}
        <group
          ref={screwRef}
          position={[-1.22 * flowSign, DECK_HEIGHT_M + bodyH * 0.45, Z_CONV - 0.082]}
        >
          <TechnicalMesh
            geometry={geoms.screwCore}
            color={CAD_PALETTE.hmiSlate}
            rotation={[0, 0, Math.PI / 2]}
            edges={false}
          />
          <TechnicalMesh
            geometry={geoms.screwFlight}
            color="#38BDF8"
            edgeThreshold={EDGE_THRESHOLD.CURVED}
          />
        </group>

        {/* Pitch-locked Infeed Starwheel S1 */}
        <group position={[U_S1 * flowSign, DECK_HEIGHT_M + 0.08, Z_STAR]} ref={s1Ref}>
          <TechnicalMesh
            geometry={geoms.starPlate}
            color="#38BDF8"
            edgeThreshold={EDGE_THRESHOLD.CURVED}
            selected={selectedSpecId === 'infeed-screw-star'}
            onSelect={select('infeed-screw-star')}
          />
          <TechnicalMesh
            geometry={geoms.starShaft}
            color={CAD_PALETTE.stainlessPolished}
            position={[0, -0.08, 0]}
            edges={false}
          />
          {Array.from({ length: N_STAR }).map((_, j) => {
            const b = (j * Math.PI * 2) / N_STAR;
            return (
              <TechnicalMesh
                key={j}
                geometry={geoms.pocketCup}
                color={CAD_PALETTE.hmiSlate}
                position={[R_STAR * Math.cos(b), 0, R_STAR * Math.sin(b)]}
                edges={false}
              />
            );
          })}
        </group>

        <SpecPin3D
          spec={SPEC_MAP['infeed-screw-star']}
          lang={lang}
          position={[-1.12 * flowSign, DECK_HEIGHT_M + 0.34, Z_CONV + 0.16]}
          selected={selectedSpecId === 'infeed-screw-star'}
          visible={showSpecPins}
          onSelect={setSelectedSpecId}
        />
      </group>

      {/* #3 12-Station Rotary Filler Turret & Filling Valves / Pistons */}
      <group position={getExplodeTuple('filler-turret', flowSign, explodeT)}>
        <TechnicalMesh
          geometry={geoms.fillerTopHub}
          color={CAD_PALETTE.frameBaseDark}
          position={[U_F * flowSign, (yBowlBot + 0.88) / 2, Z_F]}
          edgeThreshold={EDGE_THRESHOLD.CURVED}
          selected={selectedSpecId === 'filler-turret'}
          onSelect={select('filler-turret')}
        />
        <group position={[U_F * flowSign, DECK_HEIGHT_M - 0.016, Z_F]} ref={fillerRef}>
          <TechnicalMesh
            geometry={geoms.fillerPlate}
            color={CAD_PALETTE.stainlessPolished}
            edgeThreshold={EDGE_THRESHOLD.CURVED}
            selected={selectedSpecId === 'filler-turret'}
            onSelect={select('filler-turret')}
            receiveShadow
          />
          {Array.from({ length: N_FILL }).map((_, j) => {
            const b = (j * Math.PI * 2) / N_FILL;
            const px = R_FILL * Math.cos(b);
            const pz = R_FILL * Math.sin(b);
            return (
              <group key={j} position={[px, 0, pz]}>
                <TechnicalMesh
                  geometry={geoms.bottlePedestal}
                  color={CAD_PALETTE.hmiSlate}
                  position={[0, 0.008, 0]}
                  edges={false}
                />
                {/* Valve nozzle directly above bottle mouth */}
                <group position={[0, bottleH + 0.14, 0]}>
                  <TechnicalMesh
                    geometry={geoms.valveBody}
                    color={isPiston ? '#0284C7' : CAD_PALETTE.stainlessPolished}
                    edgeThreshold={EDGE_THRESHOLD.CURVED}
                    selected={selectedSpecId === 'filler-turret'}
                    onSelect={select('filler-turret')}
                  />
                  <TechnicalMesh
                    geometry={geoms.valveNozzle}
                    color={CAD_PALETTE.hmiSlate}
                    position={[0, -0.10, 0]}
                    edges={false}
                  />
                  {isPiston && (
                    <group>
                      <TechnicalMesh
                        geometry={geoms.pistonArm}
                        color={CAD_PALETTE.stainlessPolished}
                        position={[Math.cos(b) * 0.033, 0.10, Math.sin(b) * 0.033]}
                        rotation={[0, -b, 0]}
                        edges={false}
                      />
                      <group position={[Math.cos(b) * 0.065, 0.20, Math.sin(b) * 0.065]}>
                        <TechnicalMesh
                          geometry={geoms.pistonBarrel}
                          color={CAD_PALETTE.stainlessPolished}
                          edgeThreshold={EDGE_THRESHOLD.CURVED}
                        />
                        <group
                          ref={(el) => {
                            pistonRodRefs.current[j] = el;
                          }}
                          position={[0, 0.07, 0]}
                        >
                          <TechnicalMesh
                            geometry={geoms.pistonRod}
                            color={CAD_PALETTE.copperHeat}
                            position={[0, 0.08, 0]}
                            edges={false}
                          />
                        </group>
                      </group>
                    </group>
                  )}
                </group>
              </group>
            );
          })}
        </group>

        <SpecPin3D
          spec={SPEC_MAP['filler-turret']}
          lang={lang}
          position={[U_F * flowSign, DECK_HEIGHT_M + bottleH + 0.24, Z_F + 0.56]}
          selected={selectedSpecId === 'filler-turret'}
          visible={showSpecPins}
          onSelect={setSelectedSpecId}
        />
      </group>

      {/* #4 Solid Thick-Walled Annular Product Bowl Cutaway (Guardrail #4: ZERO ClippingPlane) */}
      <group position={getExplodeTuple('product-bowl', flowSign, explodeT)}>
        <group position={[U_F * flowSign, yBowlBot, Z_F]}>
          <TechnicalMesh
            geometry={geoms.bowlOuterBody}
            color={CAD_PALETTE.stainlessPolished}
            edgeThreshold={EDGE_THRESHOLD.CURVED}
            doubleSided
            selected={selectedSpecId === 'product-bowl'}
            onSelect={select('product-bowl')}
            castShadow
          />
          {geoms.bowlOuterCap && (
            <TechnicalMesh
              geometry={geoms.bowlOuterCap}
              color={CAD_PALETTE.hmiSlate}
              doubleSided
              selected={selectedSpecId === 'product-bowl'}
              onSelect={select('product-bowl')}
            />
          )}
          <TechnicalMesh
            geometry={geoms.bowlInnerBody}
            color={CAD_PALETTE.frameSteel}
            edgeThreshold={EDGE_THRESHOLD.CURVED}
            doubleSided
          />
          {geoms.bowlInnerCap && (
            <TechnicalMesh
              geometry={geoms.bowlInnerCap}
              color={CAD_PALETTE.hmiSlate}
              doubleSided
            />
          )}
          <TechnicalMesh
            geometry={geoms.bowlFloorBody}
            color={CAD_PALETTE.frameBaseDark}
            doubleSided
          />
          {geoms.bowlFloorCap && (
            <TechnicalMesh
              geometry={geoms.bowlFloorCap}
              color={CAD_PALETTE.hmiSlate}
              doubleSided
            />
          )}
          {/* Translucent sanitary liquid volume */}
          <TechnicalMesh
            geometry={geoms.bowlLiquidBody}
            color={liquidColor}
            opacity={0.55}
            renderOrder={RENDER_ORDER.INTERNAL_MEDIA}
            edges={false}
          />
          {geoms.bowlLiquidCap && (
            <TechnicalMesh
              geometry={geoms.bowlLiquidCap}
              color={liquidColor}
              opacity={0.62}
              renderOrder={RENDER_ORDER.INTERNAL_MEDIA}
              edges={false}
            />
          )}
          {/* Domed top cover flush at y = 0.36 */}
          <TechnicalMesh
            geometry={geoms.bowlDome}
            color={CAD_PALETTE.frameSteel}
            position={[0, 0.36, 0]}
            scale={[1, 0.34, 1]}
            edgeThreshold={EDGE_THRESHOLD.CURVED}
            doubleSided
            selected={selectedSpecId === 'product-bowl'}
            onSelect={select('product-bowl')}
          />
          {/* CIP sprayball & level probe anchored inside rear intact sector (z < 0) */}
          <TechnicalMesh
            geometry={geoms.sprayStem}
            color={CAD_PALETTE.stainlessPolished}
            position={[0, 0.32, -0.35]}
            edges={false}
          />
          <TechnicalMesh
            geometry={geoms.sprayBall}
            color="#0284C7"
            position={[0, 0.21, -0.35]}
            edges={false}
          />
          <TechnicalMesh
            geometry={geoms.levelProbe}
            color={CAD_PALETTE.copperHeat}
            position={[0.28, 0.20, -0.22]}
            edges={false}
          />
        </group>
        <SpecPin3D
          spec={SPEC_MAP['product-bowl']}
          lang={lang}
          position={[U_F * flowSign, yBowlBot + 0.44, Z_F + 0.50]}
          selected={selectedSpecId === 'product-bowl'}
          visible={showSpecPins}
          onSelect={setSelectedSpecId}
        />
      </group>

      {/* #5 Center Transfer Starwheel Tr */}
      <group position={getExplodeTuple('transfer-starwheel', flowSign, explodeT)}>
        <group position={[U_TR * flowSign, DECK_HEIGHT_M + 0.08, Z_STAR]} ref={trRef}>
          <TechnicalMesh
            geometry={geoms.starPlate}
            color="#0EA5E9"
            edgeThreshold={EDGE_THRESHOLD.CURVED}
            selected={selectedSpecId === 'transfer-starwheel'}
            onSelect={select('transfer-starwheel')}
          />
          <TechnicalMesh
            geometry={geoms.starShaft}
            color={CAD_PALETTE.stainlessPolished}
            position={[0, -0.08, 0]}
            edges={false}
          />
          {Array.from({ length: N_STAR }).map((_, j) => {
            const b = (j * Math.PI * 2) / N_STAR;
            return (
              <TechnicalMesh
                key={j}
                geometry={geoms.pocketCup}
                color={CAD_PALETTE.hmiSlate}
                position={[R_STAR * Math.cos(b), 0, R_STAR * Math.sin(b)]}
                edges={false}
              />
            );
          })}
        </group>
        <SpecPin3D
          spec={SPEC_MAP['transfer-starwheel']}
          lang={lang}
          position={[U_TR * flowSign, DECK_HEIGHT_M + 0.28, Z_STAR + 0.24]}
          selected={selectedSpecId === 'transfer-starwheel'}
          visible={showSpecPins}
          onSelect={setSelectedSpecId}
        />
      </group>

      {/* #6 6-Head Rotary Capper Turret */}
      <group position={getExplodeTuple('capper-turret', flowSign, explodeT)}>
        <TechnicalMesh
          geometry={geoms.capColumn}
          color={CAD_PALETTE.frameBaseDark}
          position={[U_C * flowSign, DECK_HEIGHT_M + 0.30, Z_C]}
          edgeThreshold={EDGE_THRESHOLD.CURVED}
          selected={selectedSpecId === 'capper-turret'}
          onSelect={select('capper-turret')}
        />
        <group position={[U_C * flowSign, DECK_HEIGHT_M - 0.016, Z_C]} ref={capperRef}>
          <TechnicalMesh
            geometry={geoms.capPlate}
            color={CAD_PALETTE.stainlessPolished}
            edgeThreshold={EDGE_THRESHOLD.CURVED}
            selected={selectedSpecId === 'capper-turret'}
            onSelect={select('capper-turret')}
          />
          {Array.from({ length: N_CAP }).map((_, j) => {
            const b = (j * Math.PI * 2) / N_CAP;
            return (
              <group key={j} position={[R_CAP * Math.cos(b), bottleH + 0.16, R_CAP * Math.sin(b)]}>
                <group
                  ref={(el) => {
                    capHeadRefs.current[j] = el;
                  }}
                  position={[0, 0.08, 0]}
                >
                  <TechnicalMesh
                    geometry={geoms.capHeadBody}
                    color={CAD_PALETTE.frameSteel}
                    edgeThreshold={EDGE_THRESHOLD.CURVED}
                    selected={selectedSpecId === 'capper-turret'}
                    onSelect={select('capper-turret')}
                  />
                  <TechnicalMesh
                    geometry={isScrewCap ? geoms.capChuckScrew : geoms.capChuckSnap}
                    color={capColor}
                    position={[0, -0.12, 0]}
                    edgeThreshold={EDGE_THRESHOLD.CURVED}
                  />
                </group>
              </group>
            );
          })}
        </group>
        <SpecPin3D
          spec={SPEC_MAP['capper-turret']}
          lang={lang}
          position={[U_C * flowSign, DECK_HEIGHT_M + bottleH + 0.34, Z_C + 0.32]}
          selected={selectedSpecId === 'capper-turret'}
          visible={showSpecPins}
          onSelect={setSelectedSpecId}
        />
      </group>

      {/* #7 Overhead Cap Sorting Bowl & Gravity Feed Chute */}
      <group position={getExplodeTuple('cap-feeder-chute', flowSign, explodeT)}>
        {/* Grounded stainless support pedestal seated onto drainDeck (y = 0.74) */}
        <TechnicalMesh
          geometry={geoms.sorterPedestal}
          color={CAD_PALETTE.stainlessPolished}
          position={[U_C * flowSign, 1.33, -0.46]}
          edgeThreshold={EDGE_THRESHOLD.CURVED}
          selected={selectedSpecId === 'cap-feeder-chute'}
          onSelect={select('cap-feeder-chute')}
        />
        <TechnicalMesh
          geometry={geoms.sorterFlange}
          color={CAD_PALETTE.frameBaseDark}
          position={[U_C * flowSign, 0.754, -0.46]}
          edges={false}
        />
        <group position={[U_C * flowSign, 1.92, -0.46]}>
          <TechnicalMesh
            geometry={geoms.sorterBowlBody}
            color={CAD_PALETTE.lugAmber}
            edgeThreshold={EDGE_THRESHOLD.CURVED}
            doubleSided
            selected={selectedSpecId === 'cap-feeder-chute'}
            onSelect={select('cap-feeder-chute')}
            castShadow
          />
          <TechnicalMesh
            geometry={geoms.sorterFloor}
            color={CAD_PALETTE.frameBaseDark}
            position={[0, 0.012, 0]}
            edgeThreshold={EDGE_THRESHOLD.CURVED}
          />
          <TechnicalMesh
            geometry={geoms.sorterChute}
            color={CAD_PALETTE.stainlessPolished}
            position={[0, -0.22, 0.24]}
            rotation={[0.68, 0, 0]}
            selected={selectedSpecId === 'cap-feeder-chute'}
            onSelect={select('cap-feeder-chute')}
          />
        </group>
        <SpecPin3D
          spec={SPEC_MAP['cap-feeder-chute']}
          lang={lang}
          position={[U_C * flowSign, 2.22, -0.46]}
          selected={selectedSpecId === 'cap-feeder-chute'}
          visible={showSpecPins}
          onSelect={setSelectedSpecId}
        />
      </group>

      {/* #8 Discharge Starwheel S3 & Outfeed Slat Belt */}
      <group position={getExplodeTuple('outfeed-conveyor', flowSign, explodeT)}>
        <group position={[U_S3 * flowSign, DECK_HEIGHT_M + 0.08, Z_STAR]} ref={s3Ref}>
          <TechnicalMesh
            geometry={geoms.starPlate}
            color="#10B981"
            edgeThreshold={EDGE_THRESHOLD.CURVED}
            selected={selectedSpecId === 'outfeed-conveyor'}
            onSelect={select('outfeed-conveyor')}
          />
          <TechnicalMesh
            geometry={geoms.starShaft}
            color={CAD_PALETTE.stainlessPolished}
            position={[0, -0.08, 0]}
            edges={false}
          />
          {Array.from({ length: N_STAR }).map((_, j) => {
            const b = (j * Math.PI * 2) / N_STAR;
            return (
              <TechnicalMesh
                key={j}
                geometry={geoms.pocketCup}
                color={CAD_PALETTE.hmiSlate}
                position={[R_STAR * Math.cos(b), 0, R_STAR * Math.sin(b)]}
                edges={false}
              />
            );
          })}
        </group>
        <TechnicalMesh
          geometry={geoms.outfeedBelt}
          color={CAD_PALETTE.beltSlateBlue}
          position={[((U_S3 + U_OUTFEED_END) / 2) * flowSign, DECK_HEIGHT_M - 0.017, Z_CONV]}
          selected={selectedSpecId === 'outfeed-conveyor'}
          onSelect={select('outfeed-conveyor')}
          receiveShadow
        />
        {[-0.08, 0.08].map((rz) => (
          <TechnicalMesh
            key={rz}
            geometry={geoms.outfeedRail}
            color={CAD_PALETTE.stainlessPolished}
            position={[((U_S3 + U_OUTFEED_END) / 2) * flowSign, DECK_HEIGHT_M + 0.025, Z_CONV + rz]}
          />
        ))}
        {/* Grounded outfeed legs */}
        {[1.52, 1.80].map((lu) => (
          <React.Fragment key={lu}>
            <LevelingLegAssembly3D
              x={lu * flowSign}
              z={Z_CONV - 0.075}
              topY={DECK_HEIGHT_M - 0.034}
              specId="outfeed-conveyor"
              selected={selectedSpecId === 'outfeed-conveyor'}
              onSelect={setSelectedSpecId}
            />
            <LevelingLegAssembly3D
              x={lu * flowSign}
              z={Z_CONV + 0.075}
              topY={DECK_HEIGHT_M - 0.034}
              specId="outfeed-conveyor"
              selected={selectedSpecId === 'outfeed-conveyor'}
              onSelect={setSelectedSpecId}
            />
          </React.Fragment>
        ))}
        <SpecPin3D
          spec={SPEC_MAP['outfeed-conveyor']}
          lang={lang}
          position={[1.56 * flowSign, DECK_HEIGHT_M + 0.34, Z_CONV + 0.16]}
          selected={selectedSpecId === 'outfeed-conveyor'}
          visible={showSpecPins}
          onSelect={setSelectedSpecId}
        />
      </group>

      {/* #9 Interlocked Hygienic Guarding, Swivel HMI & Andon Stack Light */}
      <group position={getExplodeTuple('guarding-hmi', flowSign, explodeT)}>
        {/* Corner posts */}
        {[
          [-1.14, -0.74],
          [-1.14, 0.70],
          [1.42, -0.74],
          [1.42, 0.70],
        ].map(([gu, gz], idx) => (
          <TechnicalMesh
            key={idx}
            geometry={geoms.guardPost}
            color={CAD_PALETTE.stainlessPolished}
            position={[gu * flowSign, 1.50, gz]}
            selected={selectedSpecId === 'guarding-hmi'}
            onSelect={select('guarding-hmi')}
          />
        ))}
        <TechnicalMesh
          geometry={geoms.guardRoof}
          color={CAD_PALETTE.frameSteel}
          position={[0.14 * flowSign, 2.28, -0.02]}
          opacity={Math.max(0.15, guardAlpha)}
          renderOrder={RENDER_ORDER.SAFETY_GUARD}
          doubleSided
        />
        <group position={[-1.14 * flowSign, 1.48, 0.70]} ref={frontDoorRef}>
          <TechnicalMesh
            geometry={geoms.guardFront}
            color={CAD_PALETTE.guardPolycarb}
            position={[1.28 * flowSign, 0, 0]}
            opacity={guardAlpha}
            renderOrder={RENDER_ORDER.SAFETY_GUARD}
            doubleSided
            onSelect={select('guarding-hmi')}
          />
        </group>
        <TechnicalMesh
          geometry={geoms.guardRear}
          color={CAD_PALETTE.guardPolycarb}
          position={[0.14 * flowSign, 1.48, -0.74]}
          opacity={guardAlpha}
          renderOrder={RENDER_ORDER.SAFETY_GUARD}
          doubleSided
        />
        <TechnicalMesh
          geometry={geoms.guardSide}
          color={CAD_PALETTE.guardPolycarb}
          position={[-1.14 * flowSign, 1.48, -0.02]}
          opacity={guardAlpha * 0.7}
          renderOrder={RENDER_ORDER.SAFETY_GUARD}
          doubleSided
        />
        <TechnicalMesh
          geometry={geoms.guardSide}
          color={CAD_PALETTE.guardPolycarb}
          position={[1.42 * flowSign, 1.48, -0.02]}
          opacity={guardAlpha * 0.7}
          renderOrder={RENDER_ORDER.SAFETY_GUARD}
          doubleSided
        />
        <HmiSwingConsole3D
          position={[1.48 * flowSign, 1.48, 0.78]}
          rotationY={-0.22 * flowSign}
          title="RBF-1800"
          metricLine={`${Math.round(derived.effectiveBph).toLocaleString('en-US')} BPH`}
          accentHex="#38BDF8"
          specId="guarding-hmi"
          selected={selectedSpecId === 'guarding-hmi'}
          onSelect={setSelectedSpecId}
        />
        <AndonStackLight3D
          position={[1.36 * flowSign, 2.30, -0.58]}
          warningsCount={warningsCount}
          specId="guarding-hmi"
          selected={selectedSpecId === 'guarding-hmi'}
          onSelect={setSelectedSpecId}
        />
        <SpecPin3D
          spec={SPEC_MAP['guarding-hmi']}
          lang={lang}
          position={[1.48 * flowSign, 1.78, 0.80]}
          selected={selectedSpecId === 'guarding-hmi'}
          visible={showSpecPins}
          onSelect={setSelectedSpecId}
        />
      </group>

      {/* Live Animated Bottle Stream (exact pitch-locked 7-segment path) */}
      {Array.from({ length: MAX_BOTTLES }).map((_, i) => (
        <group
          key={i}
          ref={(el) => {
            bottleRefs.current[i] = el;
          }}
          visible={false}
        >
          {/* Translucent clear bottle shell */}
          <TechnicalMesh
            geometry={geoms.bottleBody}
            color="#E0F2FE"
            position={[0, bodyH / 2, 0]}
            opacity={0.42}
            renderOrder={RENDER_ORDER.PACKAGING_FILM}
            edges={false}
          />
          <TechnicalMesh
            geometry={geoms.bottleNeck}
            color="#E0F2FE"
            position={[0, bodyH + neckH / 2, 0]}
            opacity={0.48}
            renderOrder={RENDER_ORDER.PACKAGING_FILM}
            edges={false}
          />
          {/* Rising liquid column inside bottle */}
          <mesh
            ref={(el) => {
              bottleLiquidRefs.current[i] = el;
            }}
            geometry={geoms.bottleLiquid}
            position={[0, 0.05, 0]}
            renderOrder={RENDER_ORDER.INTERNAL_MEDIA}
            visible={false}
          >
            <meshStandardMaterial color={liquidColor} roughness={0.28} metalness={0.05} />
          </mesh>
          {/* Applied screw/snap cap after capping station */}
          <mesh
            ref={(el) => {
              bottleCapRefs.current[i] = el;
            }}
            geometry={geoms.bottleCap}
            position={[0, bottleH + 0.008, 0]}
            renderOrder={RENDER_ORDER.OPAQUE}
            visible={false}
          >
            <meshStandardMaterial color={capColor} roughness={0.45} metalness={0.1} />
          </mesh>
        </group>
      ))}

      {/* Process Direction Flow Arrows */}
      <FlowArrow3D
        position={[-1.56 * flowSign, DECK_HEIGHT_M + 0.36, Z_CONV]}
        flowSign={flowSign}
        color="#0284C7"
        length={0.30}
      />
      <FlowArrow3D
        position={[1.62 * flowSign, DECK_HEIGHT_M + 0.36, Z_CONV]}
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
            position={[0.78 * flowSign, 0, 1.28]}
            rotationY={Math.PI}
            serviceMode={serviceAccessMode}
            onSelect={select('guarding-hmi')}
          />
        </group>
      )}
    </group>
  );
};

export default RotaryFillerScene;
