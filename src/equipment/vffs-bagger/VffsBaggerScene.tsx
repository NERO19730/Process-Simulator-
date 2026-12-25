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
  buildConicalFrustumCutaway,
  buildSolidAnnularCutaway,
  createFilmRibbonGeometry,
  sampleArcPoints,
} from '../../primitives3d/cadGeometry';
import {
  DECK_HEIGHT_M,
  getVffsBaggerClearanceZones,
  getVffsBaggerPorts,
  type VffsBaggerParams,
} from './schema';
import { calculateVffsBaggerMetrics } from './formulas';
import { VFFS_BAGGER_SPECS } from './specs';

export interface VffsBaggerSceneProps {
  params: VffsBaggerParams;
}

const SPEC_MAP = Object.fromEntries(VFFS_BAGGER_SPECS.map((s) => [s.id, s]));

const U_TUBE = -0.16;
const Y_JAW = 0.78;
const Y_FRAME_BASE = 0.18;
const Y_DECK = 2.12;
const REEL_U = -0.98;
const REEL_Y = 1.18;
const REEL_R = 0.2;
const BELT_U0 = -0.22;
const BELT_Y0 = 0.34;
const BELT_U1 = 0.94;
const BELT_Y1 = DECK_HEIGHT_M;
const BELT_U_END = 1.3;
const BELT_DX = BELT_U1 - BELT_U0;
const BELT_DY = BELT_Y1 - BELT_Y0;
const BELT_LEN = Math.sqrt(BELT_DX * BELT_DX + BELT_DY * BELT_DY);
const BELT_SLOPE_RAD = Math.atan2(BELT_DY, BELT_DX);
const BELT_THICK = 0.032;
const STEADY_POUCH_COUNT = 6;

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

export const VffsBaggerScene: React.FC<VffsBaggerSceneProps> = ({ params }) => {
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
  const filmAlpha = params.filmOpacity / 100;
  const isMultihead = params.dosingType === 'multihead';
  const isBlockBottom = params.bagStyle === 'gussetedBlock';

  const derived = useMemo(() => calculateVffsBaggerMetrics(params), [params]);
  const ports = useMemo(() => getVffsBaggerPorts(params), [params]);
  const clearanceZones = useMemo(() => getVffsBaggerClearanceZones(params), [params]);

  // Derived physical 3D sizes (1 unit = 1 meter, clamped for clean visual clearance)
  const tubeR = Math.min(0.105, Math.max(0.038, params.bagWidthMm / 1000 / Math.PI));
  const filmW = Math.min(0.54, Math.max(0.22, derived.filmWidthMm / 1000));
  const bagW = Math.min(0.26, Math.max(0.085, params.bagWidthMm / 1000));
  const bagL = Math.min(0.30, Math.max(0.11, params.bagLengthMm / 1000));
  const bagThick = isBlockBottom
    ? Math.min(0.11, Math.max(0.055, Math.max(params.gussetDepthMm, 42) / 1000))
    : Math.min(0.068, Math.max(0.036, bagW * 0.28));
  const beltW = Math.min(0.36, Math.max(0.25, bagW + 0.08));

  // Animation refs (pure simClock.time inside useFrame)
  const reelRef = useRef<THREE.Group | null>(null);
  const dancerRef = useRef<THREE.Group | null>(null);
  const finBarRef = useRef<THREE.Group | null>(null);
  const jawFrontRef = useRef<THREE.Group | null>(null);
  const jawRearRef = useRef<THREE.Group | null>(null);
  const augerRef = useRef<THREE.Group | null>(null);
  const bucketGateRefs = useRef<Array<THREE.Group | null>>([]);
  const bolusRef = useRef<THREE.Group | null>(null);
  const droppingPouchRef = useRef<THREE.Group | null>(null);
  const pouchRefs = useRef<Array<THREE.Group | null>>([]);
  const cleatRefs = useRef<Array<THREE.Group | null>>([]);
  const guardDoorRef = useRef<THREE.Group | null>(null);
  const rearDoorLRef = useRef<THREE.Group | null>(null);
  const rearDoorRRef = useRef<THREE.Group | null>(null);
  const accessBlendRef = useRef(0);

  // Reusable CAD geometries (all disposed cleanly on unmount/update)
  const geoms = useMemo(() => {
    // Frame
    const framePost = new THREE.BoxGeometry(0.055, Y_DECK - Y_FRAME_BASE, 0.055);
    const frameRailLong = new THREE.BoxGeometry(0.86, 0.06, 0.055);
    const frameRailShort = new THREE.BoxGeometry(0.055, 0.06, 0.82);
    const upperDeck = new THREE.BoxGeometry(0.92, 0.07, 0.84);
    const rearRail = new THREE.BoxGeometry(0.56, 0.055, 0.05);
    const rearCross = new THREE.BoxGeometry(0.05, 0.055, 0.72);
    const cabinetBody = new THREE.BoxGeometry(0.84, 1.66, 0.30);
    const cabinetDoor = new THREE.BoxGeometry(0.39, 1.54, 0.025);
    const cabinetSlope = new THREE.BoxGeometry(0.86, 0.055, 0.33);

    // Unwind & film web
    const reelOuter = new THREE.CylinderGeometry(REEL_R, REEL_R, filmW, 32);
    const reelCore = new THREE.CylinderGeometry(0.048, 0.048, filmW + 0.06, 18);
    const reelFlange = new THREE.CylinderGeometry(REEL_R + 0.015, REEL_R + 0.015, 0.012, 32);
    const guideRoller = new THREE.CylinderGeometry(0.026, 0.026, filmW + 0.04, 16);
    const spliceBar = new THREE.BoxGeometry(0.05, 0.04, filmW + 0.08);
    const unwindArm = new THREE.BoxGeometry(0.46, 0.05, 0.045);

    const webPts: Array<[number, number]> = [
      ...sampleArcPoints(REEL_U, REEL_Y, REEL_R + 0.002, Math.PI * 0.65, Math.PI * 0.12, 8),
      ...sampleArcPoints(-0.74, 0.92, 0.028, Math.PI * 0.08, -Math.PI * 0.72, 6),
      ...sampleArcPoints(-0.66, 1.62, 0.028, Math.PI * 1.12, Math.PI * 0.42, 6),
      ...sampleArcPoints(-0.44, 1.98, 0.028, Math.PI * 0.62, Math.PI * 0.08, 6),
      [-0.25, 1.94],
      [U_TUBE - tubeR * 0.85, 1.80],
    ];
    const filmWeb = createFilmRibbonGeometry(webPts, filmW, flowSign);

    // Forming collar & hollow tube
    const tubeCut = buildSolidAnnularCutaway(
      Math.max(0.028, tubeR - 0.006),
      tubeR,
      0.96,
      2.06,
      0,
      Math.PI * 2,
      28,
    );
    const collarCone = buildConicalFrustumCutaway(
      tubeR + 0.004,
      tubeR + 0.014,
      tubeR + 0.085,
      tubeR + 0.095,
      1.70,
      1.98,
      0,
      Math.PI * 2,
      32,
    );
    const collarFlange = new THREE.CylinderGeometry(tubeR + 0.11, tubeR + 0.11, 0.025, 28);
    const filmSleeve = new THREE.CylinderGeometry(tubeR + 0.007, tubeR + 0.007, 1.02, 28, 1, true);

    // Pull belts & vertical fin-seal bar
    const beltBody = new THREE.BoxGeometry(0.055, 0.40, 0.028);
    const beltPulley = new THREE.CylinderGeometry(0.028, 0.028, 0.04, 16);
    const beltMotor = new THREE.BoxGeometry(0.11, 0.14, 0.09);
    const finBar = new THREE.BoxGeometry(0.028, 0.34, 0.048);
    const finBackPlate = new THREE.BoxGeometry(0.04, 0.36, 0.09);

    // Cross-seal jaws & knife
    const jawBody = new THREE.BoxGeometry(0.052, 0.082, Math.min(0.42, bagW + 0.16));
    const jawHeater = new THREE.BoxGeometry(0.018, 0.036, Math.min(0.38, bagW + 0.12));
    const jawRod = new THREE.CylinderGeometry(0.012, 0.012, 0.42, 12);
    const jawBlock = new THREE.BoxGeometry(0.08, 0.14, 0.055);
    const knifeBlade = new THREE.BoxGeometry(0.008, 0.022, Math.min(0.36, bagW + 0.10));

    // Multihead weigher
    const doserStanchion = new THREE.CylinderGeometry(0.022, 0.024, 0.24, 12);
    const doserRailU = new THREE.BoxGeometry(0.60, 0.032, 0.036);
    const doserRailZ = new THREE.BoxGeometry(0.036, 0.032, 0.56);
    const doserStrut = new THREE.BoxGeometry(0.24, 0.028, 0.028);
    const transitionFunnel = buildConicalFrustumCutaway(
      Math.max(0.055, tubeR + 0.004),
      Math.max(0.068, tubeR + 0.016),
      0.24,
      0.255,
      2.02,
      2.24,
      0,
      Math.PI * 2,
      32,
    );
    const collectCone = buildConicalFrustumCutaway(
      0.11,
      0.128,
      0.40,
      0.418,
      2.18,
      2.42,
      0,
      Math.PI * 2,
      36,
    );
    const mhHub = new THREE.CylinderGeometry(0.24, 0.26, 0.18, 24);
    const mhCone = new THREE.ConeGeometry(0.28, 0.24, 24);
    const mhFeederPan = new THREE.BoxGeometry(0.18, 0.028, 0.075);
    const mhHopper = new THREE.BoxGeometry(0.095, 0.14, 0.088);
    const mhBucket = new THREE.BoxGeometry(0.09, 0.15, 0.084);
    const mhGate = new THREE.BoxGeometry(0.09, 0.018, 0.084);
    const mhArm = new THREE.BoxGeometry(0.18, 0.026, 0.028);

    // Auger cutaway hopper (Guardrail #4: solid radial cross-section capGeom)
    const augerCutStart = Math.PI * 0.25;
    const augerCutLen = Math.PI * 1.5;
    const augerHopper = buildConicalFrustumCutaway(
      0.065,
      0.082,
      0.29,
      0.312,
      2.14,
      2.72,
      augerCutStart,
      augerCutLen,
      44,
    );
    const augerFill = buildConicalFrustumCutaway(
      0.032,
      0.062,
      0.032,
      0.265,
      2.16,
      2.56,
      augerCutStart + 0.03,
      augerCutLen - 0.06,
      36,
    );
    const augerShaft = new THREE.CylinderGeometry(0.018, 0.018, 0.88, 14);
    const augerMotor = new THREE.CylinderGeometry(0.085, 0.085, 0.24, 18);
    const augerLid = new THREE.CylinderGeometry(0.32, 0.32, 0.026, 32);
    const helixPts: THREE.Vector3[] = [];
    for (let i = 0; i <= 48; i++) {
      const f = i / 48;
      const a = f * Math.PI * 2 * 5.5;
      helixPts.push(new THREE.Vector3(Math.cos(a) * 0.048, -0.32 + f * 0.64, Math.sin(a) * 0.048));
    }
    const augerHelix = new THREE.TubeGeometry(new THREE.CatmullRomCurve3(helixPts), 64, 0.010, 8, false);

    // Takeaway conveyor
    const inclineBelt = new THREE.BoxGeometry(BELT_LEN, BELT_THICK, beltW);
    const inclineRail = new THREE.BoxGeometry(BELT_LEN, 0.075, 0.024);
    const flatLen = BELT_U_END - BELT_U1;
    const flatBelt = new THREE.BoxGeometry(flatLen, BELT_THICK, beltW);
    const flatRail = new THREE.BoxGeometry(flatLen, 0.075, 0.024);
    const convRoller = new THREE.CylinderGeometry(0.038, 0.038, beltW + 0.02, 16);
    const cleat = new THREE.BoxGeometry(0.014, 0.026, beltW - 0.02);

    // Product bolus & pouches
    const snackPiece = new THREE.SphereGeometry(0.016, 10, 8);
    const pouchPillow = new THREE.BoxGeometry(bagW, bagL * 0.88, bagThick);
    const pouchBlock = new THREE.BoxGeometry(bagW, bagL * 0.84, bagThick * 1.15);
    const pouchSeam = new THREE.BoxGeometry(bagW * 1.02, 0.018, 0.008);
    const pouchFlatPillow = new THREE.BoxGeometry(bagL * 0.88, bagThick, bagW);
    const pouchFlatBlock = new THREE.BoxGeometry(bagL * 0.84, bagThick * 1.15, bagW);
    const pouchFlatSeam = new THREE.BoxGeometry(0.018, 0.008, bagW * 1.02);

    // Guarding
    const frontGuard = new THREE.BoxGeometry(0.76, 1.32, 0.018);
    const sideGuard = new THREE.BoxGeometry(0.018, 1.32, 0.72);

    return {
      framePost,
      frameRailLong,
      frameRailShort,
      upperDeck,
      rearRail,
      rearCross,
      cabinetBody,
      cabinetDoor,
      cabinetSlope,
      reelOuter,
      reelCore,
      reelFlange,
      guideRoller,
      spliceBar,
      unwindArm,
      filmWeb,
      tubeBody: tubeCut.bodyGeom,
      collarBody: collarCone.bodyGeom,
      collarFlange,
      filmSleeve,
      beltBody,
      beltPulley,
      beltMotor,
      finBar,
      finBackPlate,
      jawBody,
      jawHeater,
      jawRod,
      jawBlock,
      knifeBlade,
      doserStanchion,
      doserRailU,
      doserRailZ,
      doserStrut,
      transitionFunnel: transitionFunnel.bodyGeom,
      collectCone: collectCone.bodyGeom,
      mhHub,
      mhCone,
      mhFeederPan,
      mhHopper,
      mhBucket,
      mhGate,
      mhArm,
      augerHopperBody: augerHopper.bodyGeom,
      augerHopperCap: augerHopper.capGeom,
      augerFillBody: augerFill.bodyGeom,
      augerFillCap: augerFill.capGeom,
      augerShaft,
      augerMotor,
      augerLid,
      augerHelix,
      inclineBelt,
      inclineRail,
      flatBelt,
      flatRail,
      convRoller,
      cleat,
      snackPiece,
      pouchPillow,
      pouchBlock,
      pouchSeam,
      pouchFlatPillow,
      pouchFlatBlock,
      pouchFlatSeam,
      frontGuard,
      sideGuard,
    };
  }, [filmW, tubeR, bagW, bagL, bagThick, beltW, flowSign]);

  useEffect(() => {
    return () => {
      Object.values(geoms).forEach((g) => {
        if (g) g.dispose();
      });
    };
  }, [geoms]);

  // Phase-locked animation using pure simClock.time (zero React setState)
  useFrame((_, delta) => {
    const dt = Math.min(0.05, Math.max(0.001, delta));
    const cycleRateHz = derived.effectiveBpm / 60;
    const cyclePhase = simClock.time * cycleRateHz;
    const frac = ((cyclePhase % 1) + 1) % 1;

    // 1. Film unwind rotation (top pays off toward +U)
    if (reelRef.current) {
      const omega = (derived.webSpeedMpm / 60) / REEL_R;
      reelRef.current.rotation.z = -flowSign * simClock.time * omega;
    }

    // 2. Dancer roller micro-oscillation synchronized to pull stroke
    if (dancerRef.current) {
      const pullActive = frac < 0.36 ? Math.sin((frac / 0.36) * Math.PI) : 0;
      dancerRef.current.position.y = 1.62 - pullActive * 0.032;
    }

    // 3. Vertical fin-seal bar pulsing inward during seal dwell
    if (finBarRef.current) {
      const press = frac > 0.38 && frac < 0.64 ? 1 : 0;
      finBarRef.current.position.x = (U_TUBE + tubeR + 0.024 - press * 0.008) * flowSign;
    }

    // 4. Cross-seal jaws closing symmetrically (never interpenetrating)
    let jawOpen = 0.068;
    if (frac >= 0.34 && frac < 0.44) {
      jawOpen = 0.068 * (1 - smooth01((frac - 0.34) / 0.10));
    } else if (frac >= 0.44 && frac < 0.66) {
      jawOpen = 0.0;
    } else if (frac >= 0.66 && frac < 0.78) {
      jawOpen = 0.068 * smooth01((frac - 0.66) / 0.12);
    }
    if (jawFrontRef.current) {
      jawFrontRef.current.position.x = (U_TUBE + 0.028 + jawOpen) * flowSign;
    }
    if (jawRearRef.current) {
      jawRearRef.current.position.x = (U_TUBE - 0.028 - jawOpen) * flowSign;
    }

    // 5. Dosing animation (multihead bucket gates vs auger rotation)
    if (augerRef.current) {
      augerRef.current.rotation.y = simClock.time * Math.PI * 2 * (cycleRateHz * 1.4);
    }
    const gatePulse = frac < 0.22 ? Math.sin((frac / 0.22) * Math.PI) : 0;
    bucketGateRefs.current.forEach((g, idx) => {
      if (!g) return;
      g.rotation.z = idx % 3 === 0 ? gatePulse * 0.55 : 0;
    });

    // 6. Falling dose bolus inside hollow forming tube
    if (bolusRef.current) {
      if (frac < 0.36) {
        const dropT = frac / 0.36;
        bolusRef.current.visible = true;
        bolusRef.current.position.y = 2.18 - dropT * dropT * 1.30;
      } else {
        bolusRef.current.visible = false;
      }
    }

    // 7. Dropping freshly severed pouch onto catch belt
    if (droppingPouchRef.current) {
      if (frac >= 0.66 && frac < 0.98) {
        const f = (frac - 0.66) / 0.32;
        droppingPouchRef.current.visible = true;
        const yStart = Y_JAW - bagL * 0.52;
        const yCatch = BELT_Y0 + bagThick * 0.6 + 0.04;
        droppingPouchRef.current.position.set(
          U_TUBE * flowSign,
          yStart - f * f * (yStart - yCatch),
          0,
        );
        droppingPouchRef.current.rotation.z = flowSign * f * 0.72;
      } else {
        droppingPouchRef.current.visible = false;
      }
    }

    // 8. Steady-stream sealed pouches climbing inclined belt -> flat horizontal exit (y = 0.900)
    const totalPathLen = BELT_LEN + (BELT_U_END - BELT_U1);
    pouchRefs.current.forEach((g, idx) => {
      if (!g) return;
      const pFrac = (((cyclePhase * 0.42 + idx / STEADY_POUCH_COUNT) % 1) + 1) % 1;
      const s = pFrac * totalPathLen;
      if (s < BELT_LEN) {
        const r = s / BELT_LEN;
        const u = BELT_U0 + r * BELT_DX;
        const ySurf = BELT_Y0 + r * BELT_DY;
        const normalOffset = bagThick * 0.56;
        const pu = u - Math.sin(BELT_SLOPE_RAD) * normalOffset;
        const py = ySurf + Math.cos(BELT_SLOPE_RAD) * normalOffset;
        g.position.set(pu * flowSign, py, 0);
        g.rotation.set(0, 0, flowSign * BELT_SLOPE_RAD);
      } else {
        const u = BELT_U1 + (s - BELT_LEN);
        g.position.set(u * flowSign, BELT_Y1 + bagThick * 0.56, 0);
        g.rotation.set(0, 0, 0);
      }
    });

    // 9. Moving cleats on inclined belt
    cleatRefs.current.forEach((c, idx) => {
      if (!c) return;
      const cf = (((cyclePhase * 0.42 + idx / 8) % 1) + 1) % 1;
      const u = BELT_U0 + cf * BELT_DX;
      const y = BELT_Y0 + cf * BELT_DY + 0.014;
      c.position.set(u * flowSign, y, 0);
      c.rotation.z = flowSign * BELT_SLOPE_RAD;
    });

    // 10. Smooth service-access door opening
    const targetOpen = serviceAccessMode ? 1 : 0;
    accessBlendRef.current += (targetOpen - accessBlendRef.current) * Math.min(1, dt * 7);
    const open = accessBlendRef.current;
    if (guardDoorRef.current) {
      guardDoorRef.current.rotation.y = open * 1.15;
    }
    if (rearDoorLRef.current) {
      rearDoorLRef.current.rotation.y = -open * 1.15;
    }
    if (rearDoorRRef.current) {
      rearDoorRRef.current.rotation.y = open * 1.15;
    }
  });

  const select = (id: string) => () => setSelectedSpecId(id);
  const warningsCount = derived.warnings.length;
  const pouchGeom = isBlockBottom ? geoms.pouchBlock : geoms.pouchPillow;
  const flatPouchGeom = isBlockBottom ? geoms.pouchFlatBlock : geoms.pouchFlatPillow;
  const pouchColor = isBlockBottom ? '#D97706' : '#0EA5E9';

  return (
    <group>
      {/* #1 Open Stainless Frame & Rear Electrical Cabinet */}
      <group position={getExplodeTuple('frame-cabinet', flowSign, explodeT)}>
        {/* 4 main vertical corner posts */}
        {[
          [-0.60, -0.38],
          [-0.60, 0.38],
          [0.20, -0.38],
          [0.20, 0.38],
        ].map(([pu, pz], idx) => (
          <React.Fragment key={idx}>
            <TechnicalMesh
              geometry={geoms.framePost}
              color={CAD_PALETTE.frameSteel}
              position={[pu * flowSign, (Y_DECK + Y_FRAME_BASE) / 2, pz]}
              selected={selectedSpecId === 'frame-cabinet'}
              onSelect={select('frame-cabinet')}
              castShadow
            />
            <LevelingLegAssembly3D
              x={pu * flowSign}
              z={pz}
              topY={Y_FRAME_BASE}
              specId="frame-cabinet"
              selected={selectedSpecId === 'frame-cabinet'}
              onSelect={setSelectedSpecId}
            />
          </React.Fragment>
        ))}

        {/* Side base rails (center left open for discharge belt) */}
        <TechnicalMesh
          geometry={geoms.frameRailLong}
          color={CAD_PALETTE.frameBaseDark}
          position={[-0.20 * flowSign, Y_FRAME_BASE + 0.03, -0.38]}
          selected={selectedSpecId === 'frame-cabinet'}
          onSelect={select('frame-cabinet')}
        />
        <TechnicalMesh
          geometry={geoms.frameRailLong}
          color={CAD_PALETTE.frameBaseDark}
          position={[-0.20 * flowSign, Y_FRAME_BASE + 0.03, 0.38]}
          selected={selectedSpecId === 'frame-cabinet'}
          onSelect={select('frame-cabinet')}
        />
        <TechnicalMesh
          geometry={geoms.frameRailShort}
          color={CAD_PALETTE.frameBaseDark}
          position={[-0.60 * flowSign, Y_FRAME_BASE + 0.03, 0]}
          selected={selectedSpecId === 'frame-cabinet'}
          onSelect={select('frame-cabinet')}
        />

        {/* Upper dosing platform deck */}
        <TechnicalMesh
          geometry={geoms.upperDeck}
          color={CAD_PALETTE.stainlessPolished}
          position={[-0.20 * flowSign, Y_DECK - 0.035, 0]}
          selected={selectedSpecId === 'frame-cabinet'}
          onSelect={select('frame-cabinet')}
          castShadow
        />

        {/* Rear unwind subframe + 2 grounded leveling legs */}
        <TechnicalMesh
          geometry={geoms.rearRail}
          color={CAD_PALETTE.frameBaseDark}
          position={[-0.86 * flowSign, Y_FRAME_BASE + 0.03, -0.34]}
          selected={selectedSpecId === 'frame-cabinet'}
          onSelect={select('frame-cabinet')}
        />
        <TechnicalMesh
          geometry={geoms.rearRail}
          color={CAD_PALETTE.frameBaseDark}
          position={[-0.86 * flowSign, Y_FRAME_BASE + 0.03, 0.34]}
          selected={selectedSpecId === 'frame-cabinet'}
          onSelect={select('frame-cabinet')}
        />
        <TechnicalMesh
          geometry={geoms.rearCross}
          color={CAD_PALETTE.frameBaseDark}
          position={[-1.10 * flowSign, Y_FRAME_BASE + 0.03, 0]}
          selected={selectedSpecId === 'frame-cabinet'}
          onSelect={select('frame-cabinet')}
        />
        {[-0.34, 0.34].map((rz) => (
          <LevelingLegAssembly3D
            key={rz}
            x={-1.10 * flowSign}
            z={rz}
            topY={Y_FRAME_BASE}
            specId="frame-cabinet"
            selected={selectedSpecId === 'frame-cabinet'}
            onSelect={setSelectedSpecId}
          />
        ))}

        {/* Rear stainless electrical cabinet (-Z, clear of film web path) */}
        <TechnicalMesh
          geometry={geoms.cabinetBody}
          color={CAD_PALETTE.frameSteel}
          position={[-0.62 * flowSign, Y_FRAME_BASE + 0.83, -0.54]}
          selected={selectedSpecId === 'frame-cabinet'}
          onSelect={select('frame-cabinet')}
          castShadow
        />
        <TechnicalMesh
          geometry={geoms.cabinetSlope}
          color={CAD_PALETTE.frameBaseDark}
          position={[-0.62 * flowSign, Y_FRAME_BASE + 1.68, -0.54]}
          selected={selectedSpecId === 'frame-cabinet'}
          onSelect={select('frame-cabinet')}
        />
        {/* Hinged rear doors opening toward -Z */}
        <group position={[-1.02 * flowSign, Y_FRAME_BASE + 0.83, -0.70]} ref={rearDoorLRef}>
          <TechnicalMesh
            geometry={geoms.cabinetDoor}
            color={CAD_PALETTE.stainlessPolished}
            position={[0.20 * flowSign, 0, -0.012]}
            selected={selectedSpecId === 'frame-cabinet'}
            onSelect={select('frame-cabinet')}
          />
        </group>
        <group position={[-0.22 * flowSign, Y_FRAME_BASE + 0.83, -0.70]} ref={rearDoorRRef}>
          <TechnicalMesh
            geometry={geoms.cabinetDoor}
            color={CAD_PALETTE.stainlessPolished}
            position={[-0.20 * flowSign, 0, -0.012]}
            selected={selectedSpecId === 'frame-cabinet'}
            onSelect={select('frame-cabinet')}
          />
        </group>

        <SpecPin3D
          spec={SPEC_MAP['frame-cabinet']}
          lang={lang}
          position={[-0.62 * flowSign, 1.35, -0.78]}
          selected={selectedSpecId === 'frame-cabinet'}
          visible={showSpecPins}
          onSelect={setSelectedSpecId}
        />
      </group>

      {/* #2 Overhead Dosing System (10-Head Multihead Weigher / Cutaway Servo Auger) */}
      <group position={getExplodeTuple('dosing-system', flowSign, explodeT)}>
        {/* 4 stanchions seating on upper deck */}
        {[
          [-0.28, -0.26],
          [-0.28, 0.26],
          [0.28, -0.26],
          [0.28, 0.26],
        ].map(([du, dz], idx) => (
          <TechnicalMesh
            key={idx}
            geometry={geoms.doserStanchion}
            color={CAD_PALETTE.frameBaseDark}
            position={[(U_TUBE + du) * flowSign, Y_DECK + 0.12, dz]}
            edgeThreshold={EDGE_THRESHOLD.CURVED}
            selected={selectedSpecId === 'dosing-system'}
            onSelect={select('dosing-system')}
          />
        ))}
        {/* Horizontal mounting collar tying all 4 stanchions to the overhead dosing body */}
        <TechnicalMesh
          geometry={geoms.doserRailU}
          color={CAD_PALETTE.frameBaseDark}
          position={[U_TUBE * flowSign, Y_DECK + 0.23, -0.26]}
          selected={selectedSpecId === 'dosing-system'}
          onSelect={select('dosing-system')}
        />
        <TechnicalMesh
          geometry={geoms.doserRailU}
          color={CAD_PALETTE.frameBaseDark}
          position={[U_TUBE * flowSign, Y_DECK + 0.23, 0.26]}
          selected={selectedSpecId === 'dosing-system'}
          onSelect={select('dosing-system')}
        />
        <TechnicalMesh
          geometry={geoms.doserRailZ}
          color={CAD_PALETTE.frameBaseDark}
          position={[(U_TUBE - 0.28) * flowSign, Y_DECK + 0.23, 0]}
          selected={selectedSpecId === 'dosing-system'}
          onSelect={select('dosing-system')}
        />
        <TechnicalMesh
          geometry={geoms.doserRailZ}
          color={CAD_PALETTE.frameBaseDark}
          position={[(U_TUBE + 0.28) * flowSign, Y_DECK + 0.23, 0]}
          selected={selectedSpecId === 'dosing-system'}
          onSelect={select('dosing-system')}
        />
        {[
          [-0.28, -0.26, Math.PI * 0.25],
          [0.28, -0.26, -Math.PI * 0.25],
          [-0.28, 0.26, -Math.PI * 0.25],
          [0.28, 0.26, Math.PI * 0.25],
        ].map(([du, dz, rot], idx) => (
          <TechnicalMesh
            key={`strut-${idx}`}
            geometry={geoms.doserStrut}
            color={CAD_PALETTE.stainlessPolished}
            position={[(U_TUBE + du * 0.55) * flowSign, Y_DECK + 0.23, dz * 0.55]}
            rotation={[0, flowSign * rot, 0]}
            edges={false}
          />
        ))}
        <TechnicalMesh
          geometry={geoms.transitionFunnel}
          color={CAD_PALETTE.stainlessPolished}
          position={[U_TUBE * flowSign, 0, 0]}
          edgeThreshold={EDGE_THRESHOLD.CURVED}
          doubleSided
          selected={selectedSpecId === 'dosing-system'}
          onSelect={select('dosing-system')}
        />

        {isMultihead ? (
          <group position={[U_TUBE * flowSign, 0, 0]}>
            <TechnicalMesh
              geometry={geoms.collectCone}
              color={CAD_PALETTE.frameSteel}
              edgeThreshold={EDGE_THRESHOLD.CURVED}
              doubleSided
              selected={selectedSpecId === 'dosing-system'}
              onSelect={select('dosing-system')}
            />
            <TechnicalMesh
              geometry={geoms.mhHub}
              color={CAD_PALETTE.frameBaseDark}
              position={[0, 2.86, 0]}
              edgeThreshold={EDGE_THRESHOLD.CURVED}
              selected={selectedSpecId === 'dosing-system'}
              onSelect={select('dosing-system')}
            />
            <TechnicalMesh
              geometry={geoms.mhCone}
              color={CAD_PALETTE.stainlessPolished}
              position={[0, 3.07, 0]}
              edgeThreshold={EDGE_THRESHOLD.CURVED}
              selected={selectedSpecId === 'dosing-system'}
              onSelect={select('dosing-system')}
              castShadow
            />
            {Array.from({ length: 10 }).map((_, i) => {
              const ang = (i / 10) * Math.PI * 2;
              return (
                <group key={i} rotation={[0, -ang, 0]}>
                  <TechnicalMesh
                    geometry={geoms.mhFeederPan}
                    color={CAD_PALETTE.stainlessPolished}
                    position={[0.31, 2.84, 0]}
                    selected={selectedSpecId === 'dosing-system'}
                    onSelect={select('dosing-system')}
                  />
                  <TechnicalMesh
                    geometry={geoms.mhArm}
                    color={CAD_PALETTE.hmiSlate}
                    position={[0.30, 2.68, 0]}
                    edges={false}
                  />
                  <TechnicalMesh
                    geometry={geoms.mhArm}
                    color={CAD_PALETTE.hmiSlate}
                    position={[0.30, 2.48, 0]}
                    edges={false}
                  />
                  <TechnicalMesh
                    geometry={geoms.mhHopper}
                    color={CAD_PALETTE.frameSteel}
                    position={[0.41, 2.68, 0]}
                    selected={selectedSpecId === 'dosing-system'}
                    onSelect={select('dosing-system')}
                  />
                  <TechnicalMesh
                    geometry={geoms.mhBucket}
                    color={i % 3 === 0 ? '#0284C7' : CAD_PALETTE.stainlessPolished}
                    position={[0.41, 2.48, 0]}
                    selected={selectedSpecId === 'dosing-system'}
                    onSelect={select('dosing-system')}
                  />
                  <group
                    position={[0.37, 2.40, 0]}
                    ref={(el) => {
                      bucketGateRefs.current[i] = el;
                    }}
                  >
                    <TechnicalMesh
                      geometry={geoms.mhGate}
                      color={CAD_PALETTE.hmiSlate}
                      position={[0.04, 0, 0]}
                      edges={false}
                    />
                  </group>
                </group>
              );
            })}
          </group>
        ) : (
          /* Cutaway Servo Auger Hopper (Guardrail #4: buildConicalFrustumCutaway + solid capGeom) */
          <group position={[U_TUBE * flowSign, 0, 0]}>
            <TechnicalMesh
              geometry={geoms.augerHopperBody}
              color={CAD_PALETTE.stainlessPolished}
              edgeThreshold={EDGE_THRESHOLD.CURVED}
              doubleSided
              selected={selectedSpecId === 'dosing-system'}
              onSelect={select('dosing-system')}
              castShadow
            />
            {geoms.augerHopperCap && (
              <TechnicalMesh
                geometry={geoms.augerHopperCap}
                color={CAD_PALETTE.hmiSlate}
                edgeThreshold={EDGE_THRESHOLD.BOX}
                doubleSided
                selected={selectedSpecId === 'dosing-system'}
                onSelect={select('dosing-system')}
              />
            )}
            <TechnicalMesh
              geometry={geoms.augerFillBody}
              color={CAD_PALETTE.productBiscuit}
              opacity={0.72}
              renderOrder={RENDER_ORDER.INTERNAL_MEDIA}
              edges={false}
            />
            {geoms.augerFillCap && (
              <TechnicalMesh
                geometry={geoms.augerFillCap}
                color="#EAB308"
                opacity={0.62}
                renderOrder={RENDER_ORDER.INTERNAL_MEDIA}
                edges={false}
              />
            )}
            <group ref={augerRef} position={[0, 2.38, 0]}>
              <TechnicalMesh
                geometry={geoms.augerShaft}
                color={CAD_PALETTE.hmiSlate}
                edges={false}
              />
              <TechnicalMesh
                geometry={geoms.augerHelix}
                color={CAD_PALETTE.stainlessPolished}
                edgeThreshold={EDGE_THRESHOLD.CURVED}
              />
            </group>
            <TechnicalMesh
              geometry={geoms.augerLid}
              color={CAD_PALETTE.frameBaseDark}
              position={[0, 2.73, 0]}
              edgeThreshold={EDGE_THRESHOLD.CURVED}
              selected={selectedSpecId === 'dosing-system'}
              onSelect={select('dosing-system')}
            />
            <TechnicalMesh
              geometry={geoms.augerMotor}
              color={CAD_PALETTE.hmiSlate}
              position={[0, 2.86, 0]}
              edgeThreshold={EDGE_THRESHOLD.CURVED}
              selected={selectedSpecId === 'dosing-system'}
              onSelect={select('dosing-system')}
            />
          </group>
        )}

        <SpecPin3D
          spec={SPEC_MAP['dosing-system']}
          lang={lang}
          position={[U_TUBE * flowSign, isMultihead ? 2.86 : 2.66, 0.50]}
          selected={selectedSpecId === 'dosing-system'}
          visible={showSpecPins}
          onSelect={setSelectedSpecId}
        />
      </group>

      {/* #3 Rear Film Unwind, Splice Table & Continuous Film Web */}
      <group position={getExplodeTuple('film-unwind', flowSign, explodeT)}>
        {/* Support arms into rear subframe */}
        {[-0.34, 0.34].map((az) => (
          <React.Fragment key={az}>
            <TechnicalMesh
              geometry={geoms.framePost}
              color={CAD_PALETTE.frameSteel}
              position={[-1.08 * flowSign, 0.72, az]}
              scale={[0.8, 0.56, 0.8]}
              selected={selectedSpecId === 'film-unwind'}
              onSelect={select('film-unwind')}
            />
            <TechnicalMesh
              geometry={geoms.unwindArm}
              color={CAD_PALETTE.frameBaseDark}
              position={[-0.86 * flowSign, REEL_Y, az]}
              selected={selectedSpecId === 'film-unwind'}
              onSelect={select('film-unwind')}
            />
          </React.Fragment>
        ))}

        {/* Rotating film reel */}
        <group ref={reelRef} position={[REEL_U * flowSign, REEL_Y, 0]}>
          <TechnicalMesh
            geometry={geoms.reelOuter}
            color="#BAE6FD"
            rotation={[Math.PI / 2, 0, 0]}
            edgeThreshold={EDGE_THRESHOLD.CURVED}
            selected={selectedSpecId === 'film-unwind'}
            onSelect={select('film-unwind')}
            castShadow
          />
          <TechnicalMesh
            geometry={geoms.reelCore}
            color={CAD_PALETTE.hmiSlate}
            rotation={[Math.PI / 2, 0, 0]}
            edges={false}
          />
          {[-filmW / 2 - 0.008, filmW / 2 + 0.008].map((fz) => (
            <TechnicalMesh
              key={fz}
              geometry={geoms.reelFlange}
              color={CAD_PALETTE.frameBaseDark}
              position={[0, 0, fz]}
              rotation={[Math.PI / 2, 0, 0]}
              edges={false}
            />
          ))}
        </group>

        {/* Guide & dancer rollers */}
        <TechnicalMesh
          geometry={geoms.spliceBar}
          color={CAD_PALETTE.lugAmber}
          position={[-0.76 * flowSign, 1.04, 0]}
          selected={selectedSpecId === 'film-unwind'}
          onSelect={select('film-unwind')}
        />
        <TechnicalMesh
          geometry={geoms.guideRoller}
          color={CAD_PALETTE.stainlessPolished}
          position={[-0.74 * flowSign, 0.92, 0]}
          rotation={[Math.PI / 2, 0, 0]}
          edges={false}
        />
        <group ref={dancerRef} position={[-0.66 * flowSign, 1.62, 0]}>
          <TechnicalMesh
            geometry={geoms.guideRoller}
            color="#0284C7"
            rotation={[Math.PI / 2, 0, 0]}
            edges={false}
          />
        </group>
        <TechnicalMesh
          geometry={geoms.guideRoller}
          color={CAD_PALETTE.stainlessPolished}
          position={[-0.44 * flowSign, 1.98, 0]}
          rotation={[Math.PI / 2, 0, 0]}
          edges={false}
        />

        {/* Continuous double-sided film ribbon web */}
        <TechnicalMesh
          geometry={geoms.filmWeb}
          color={CAD_PALETTE.filmSky}
          opacity={filmAlpha}
          renderOrder={RENDER_ORDER.PACKAGING_FILM}
          doubleSided
          edges={false}
        />

        <SpecPin3D
          spec={SPEC_MAP['film-unwind']}
          lang={lang}
          position={[REEL_U * flowSign, 1.50, 0.36]}
          selected={selectedSpecId === 'film-unwind'}
          visible={showSpecPins}
          onSelect={setSelectedSpecId}
        />
      </group>

      {/* #4 Forming Shoulder & Hollow Forming Tube */}
      <group position={getExplodeTuple('forming-collar', flowSign, explodeT)}>
        <TechnicalMesh
          geometry={geoms.collarBody}
          color={CAD_PALETTE.stainlessPolished}
          position={[U_TUBE * flowSign, 0, 0]}
          edgeThreshold={EDGE_THRESHOLD.CURVED}
          doubleSided
          selected={selectedSpecId === 'forming-collar'}
          onSelect={select('forming-collar')}
        />
        <TechnicalMesh
          geometry={geoms.collarFlange}
          color={CAD_PALETTE.frameBaseDark}
          position={[U_TUBE * flowSign, 1.98, 0]}
          edgeThreshold={EDGE_THRESHOLD.CURVED}
          selected={selectedSpecId === 'forming-collar'}
          onSelect={select('forming-collar')}
        />
        <TechnicalMesh
          geometry={geoms.tubeBody}
          color={CAD_PALETTE.stainlessPolished}
          position={[U_TUBE * flowSign, 0, 0]}
          edgeThreshold={EDGE_THRESHOLD.CURVED}
          doubleSided
          selected={selectedSpecId === 'forming-collar'}
          onSelect={select('forming-collar')}
        />
        <TechnicalMesh
          geometry={geoms.filmSleeve}
          color={CAD_PALETTE.filmSky}
          position={[U_TUBE * flowSign, 1.32, 0]}
          opacity={filmAlpha}
          renderOrder={RENDER_ORDER.PACKAGING_FILM}
          doubleSided
          edges={false}
        />
        <SpecPin3D
          spec={SPEC_MAP['forming-collar']}
          lang={lang}
          position={[U_TUBE * flowSign, 1.84, tubeR + 0.20]}
          selected={selectedSpecId === 'forming-collar'}
          visible={showSpecPins}
          onSelect={setSelectedSpecId}
        />
      </group>

      {/* #5 Dual Vacuum Pull Belts & Vertical Fin-Seal Bar */}
      <group position={getExplodeTuple('pull-belts-fin-seal', flowSign, explodeT)}>
        {[-1, 1].map((side) => {
          const zCart = side * (tubeR + 0.044);
          return (
            <group key={side} position={[U_TUBE * flowSign, 1.30, zCart]}>
              <TechnicalMesh
                geometry={geoms.beltBody}
                color={CAD_PALETTE.beltFoodBlue}
                selected={selectedSpecId === 'pull-belts-fin-seal'}
                onSelect={select('pull-belts-fin-seal')}
              />
              <TechnicalMesh
                geometry={geoms.beltPulley}
                color={CAD_PALETTE.hmiSlate}
                position={[0, 0.20, 0]}
                rotation={[Math.PI / 2, 0, 0]}
                edges={false}
              />
              <TechnicalMesh
                geometry={geoms.beltPulley}
                color={CAD_PALETTE.hmiSlate}
                position={[0, -0.20, 0]}
                rotation={[Math.PI / 2, 0, 0]}
                edges={false}
              />
              <TechnicalMesh
                geometry={geoms.beltMotor}
                color={CAD_PALETTE.frameBaseDark}
                position={[0, 0.06, side * 0.068]}
                selected={selectedSpecId === 'pull-belts-fin-seal'}
                onSelect={select('pull-belts-fin-seal')}
              />
            </group>
          );
        })}

        {/* Vertical heated fin-seal bar (downstream face of forming tube) */}
        <group ref={finBarRef} position={[(U_TUBE + tubeR + 0.024) * flowSign, 1.29, 0]}>
          <TechnicalMesh
            geometry={geoms.finBar}
            color={CAD_PALETTE.copperHeat}
            selected={selectedSpecId === 'pull-belts-fin-seal'}
            onSelect={select('pull-belts-fin-seal')}
          />
          <TechnicalMesh
            geometry={geoms.finBackPlate}
            color={CAD_PALETTE.hmiSlate}
            position={[0.028 * flowSign, 0, 0]}
            selected={selectedSpecId === 'pull-belts-fin-seal'}
            onSelect={select('pull-belts-fin-seal')}
          />
        </group>

        <SpecPin3D
          spec={SPEC_MAP['pull-belts-fin-seal']}
          lang={lang}
          position={[(U_TUBE + tubeR + 0.14) * flowSign, 1.32, tubeR + 0.14]}
          selected={selectedSpecId === 'pull-belts-fin-seal'}
          visible={showSpecPins}
          onSelect={setSelectedSpecId}
        />
      </group>

      {/* #6 Reciprocating Cross-Seal Jaws & Serrated Knife */}
      <group position={getExplodeTuple('cross-seal-jaws', flowSign, explodeT)}>
        {/* Side support guide rods */}
        {[-0.26, 0.26].map((gz) => (
          <TechnicalMesh
            key={gz}
            geometry={geoms.jawRod}
            color={CAD_PALETTE.stainlessPolished}
            position={[U_TUBE * flowSign, Y_JAW, gz]}
            rotation={[0, 0, Math.PI / 2]}
            edges={false}
          />
        ))}
        {/* Front jaw (+U) */}
        <group ref={jawFrontRef} position={[(U_TUBE + 0.088) * flowSign, Y_JAW, 0]}>
          <TechnicalMesh
            geometry={geoms.jawBody}
            color={CAD_PALETTE.copperHeat}
            selected={selectedSpecId === 'cross-seal-jaws'}
            onSelect={select('cross-seal-jaws')}
            castShadow
          />
          <TechnicalMesh
            geometry={geoms.jawHeater}
            color={CAD_PALETTE.crimsonSeal}
            position={[-0.026 * flowSign, 0, 0]}
            edges={false}
          />
          <TechnicalMesh
            geometry={geoms.knifeBlade}
            color="#E2E8F0"
            position={[-0.032 * flowSign, 0, 0]}
            edges={false}
          />
          <TechnicalMesh
            geometry={geoms.jawBlock}
            color={CAD_PALETTE.hmiSlate}
            position={[0.048 * flowSign, 0, 0.22]}
            edges={false}
          />
        </group>
        {/* Rear jaw (-U) */}
        <group ref={jawRearRef} position={[(U_TUBE - 0.088) * flowSign, Y_JAW, 0]}>
          <TechnicalMesh
            geometry={geoms.jawBody}
            color={CAD_PALETTE.copperHeat}
            selected={selectedSpecId === 'cross-seal-jaws'}
            onSelect={select('cross-seal-jaws')}
            castShadow
          />
          <TechnicalMesh
            geometry={geoms.jawHeater}
            color={CAD_PALETTE.crimsonSeal}
            position={[0.026 * flowSign, 0, 0]}
            edges={false}
          />
          <TechnicalMesh
            geometry={geoms.jawBlock}
            color={CAD_PALETTE.hmiSlate}
            position={[-0.048 * flowSign, 0, -0.22]}
            edges={false}
          />
        </group>

        <SpecPin3D
          spec={SPEC_MAP['cross-seal-jaws']}
          lang={lang}
          position={[(U_TUBE + 0.16) * flowSign, Y_JAW + 0.02, 0.36]}
          selected={selectedSpecId === 'cross-seal-jaws'}
          visible={showSpecPins}
          onSelect={setSelectedSpecId}
        />
      </group>

      {/* #7 Cleated Incline Takeaway Conveyor (Horizontal Exit at y = 0.900) */}
      <group position={getExplodeTuple('discharge-conveyor', flowSign, explodeT)}>
        {/* Inclined belt section */}
        <group
          position={[((BELT_U0 + BELT_U1) / 2) * flowSign, (BELT_Y0 + BELT_Y1) / 2, 0]}
          rotation={[0, 0, flowSign * BELT_SLOPE_RAD]}
        >
          <TechnicalMesh
            geometry={geoms.inclineBelt}
            color={CAD_PALETTE.beltFoodBlue}
            position={[0, -BELT_THICK / 2, 0]}
            selected={selectedSpecId === 'discharge-conveyor'}
            onSelect={select('discharge-conveyor')}
            receiveShadow
          />
          {[-beltW / 2 - 0.015, beltW / 2 + 0.015].map((rz) => (
            <TechnicalMesh
              key={rz}
              geometry={geoms.inclineRail}
              color={CAD_PALETTE.stainlessPolished}
              position={[0, -0.022, rz]}
              selected={selectedSpecId === 'discharge-conveyor'}
              onSelect={select('discharge-conveyor')}
            />
          ))}
        </group>

        {/* Horizontal exit nose strictly at y = DECK_HEIGHT_M (0.900) */}
        <TechnicalMesh
          geometry={geoms.flatBelt}
          color={CAD_PALETTE.beltFoodBlue}
          position={[((BELT_U1 + BELT_U_END) / 2) * flowSign, BELT_Y1 - BELT_THICK / 2, 0]}
          selected={selectedSpecId === 'discharge-conveyor'}
          onSelect={select('discharge-conveyor')}
        />
        {[-beltW / 2 - 0.015, beltW / 2 + 0.015].map((rz) => (
          <TechnicalMesh
            key={rz}
            geometry={geoms.flatRail}
            color={CAD_PALETTE.stainlessPolished}
            position={[((BELT_U1 + BELT_U_END) / 2) * flowSign, BELT_Y1 - 0.022, rz]}
            selected={selectedSpecId === 'discharge-conveyor'}
            onSelect={select('discharge-conveyor')}
          />
        ))}
        {/* End rollers */}
        <TechnicalMesh
          geometry={geoms.convRoller}
          color={CAD_PALETTE.hmiSlate}
          position={[BELT_U0 * flowSign, BELT_Y0 - 0.036, 0]}
          rotation={[Math.PI / 2, 0, 0]}
          edges={false}
        />
        <TechnicalMesh
          geometry={geoms.convRoller}
          color={CAD_PALETTE.hmiSlate}
          position={[BELT_U_END * flowSign, BELT_Y1 - 0.036, 0]}
          rotation={[Math.PI / 2, 0, 0]}
          edges={false}
        />

        {/* Grounded conveyor legs reaching y = 0.000 */}
        {[
          { u: 0.16, topY: 0.50 },
          { u: 1.14, topY: 0.85 },
        ].map(({ u, topY }) => (
          <React.Fragment key={u}>
            <LevelingLegAssembly3D
              x={u * flowSign}
              z={-(beltW / 2 + 0.015)}
              topY={topY}
              specId="discharge-conveyor"
              selected={selectedSpecId === 'discharge-conveyor'}
              onSelect={setSelectedSpecId}
            />
            <LevelingLegAssembly3D
              x={u * flowSign}
              z={beltW / 2 + 0.015}
              topY={topY}
              specId="discharge-conveyor"
              selected={selectedSpecId === 'discharge-conveyor'}
              onSelect={setSelectedSpecId}
            />
          </React.Fragment>
        ))}

        {/* Moving belt cleats */}
        {Array.from({ length: 8 }).map((_, idx) => (
          <group
            key={idx}
            ref={(el) => {
              cleatRefs.current[idx] = el;
            }}
          >
            <TechnicalMesh
              geometry={geoms.cleat}
              color="#93C5FD"
              edges={false}
            />
          </group>
        ))}

        <SpecPin3D
          spec={SPEC_MAP['discharge-conveyor']}
          lang={lang}
          position={[0.88 * flowSign, 1.08, beltW / 2 + 0.16]}
          selected={selectedSpecId === 'discharge-conveyor'}
          visible={showSpecPins}
          onSelect={setSelectedSpecId}
        />
      </group>

      {/* #8 Interlocked Safety Guarding, Swivel HMI & Andon Stack Light */}
      <group position={getExplodeTuple('hmi-arm', flowSign, explodeT)}>
        <group position={[-0.58 * flowSign, 1.24, 0.40]} ref={guardDoorRef}>
          <TechnicalMesh
            geometry={geoms.frontGuard}
            color={CAD_PALETTE.guardPolycarb}
            position={[0.38 * flowSign, 0, 0]}
            opacity={guardAlpha}
            renderOrder={RENDER_ORDER.SAFETY_GUARD}
            doubleSided
            onSelect={select('hmi-arm')}
          />
        </group>
        <TechnicalMesh
          geometry={geoms.sideGuard}
          color={CAD_PALETTE.guardPolycarb}
          position={[-0.60 * flowSign, 1.24, 0]}
          opacity={guardAlpha * 0.85}
          renderOrder={RENDER_ORDER.SAFETY_GUARD}
          doubleSided
        />
        <HmiSwingConsole3D
          position={[0.28 * flowSign, 1.48, 0.50]}
          rotationY={-0.18 * flowSign}
          title="VFFS-2600"
          metricLine={`${derived.effectiveBpm.toFixed(0)} BPM`}
          accentHex="#38BDF8"
          specId="hmi-arm"
          selected={selectedSpecId === 'hmi-arm'}
          onSelect={setSelectedSpecId}
        />
        <AndonStackLight3D
          position={[0.20 * flowSign, Y_DECK, -0.36]}
          warningsCount={warningsCount}
          specId="hmi-arm"
          selected={selectedSpecId === 'hmi-arm'}
          onSelect={setSelectedSpecId}
        />
        <SpecPin3D
          spec={SPEC_MAP['hmi-arm']}
          lang={lang}
          position={[0.28 * flowSign, 1.76, 0.52]}
          selected={selectedSpecId === 'hmi-arm'}
          visible={showSpecPins}
          onSelect={setSelectedSpecId}
        />
      </group>

      {/* Live Animated Material Flow (Dose Bolus + Dropping Pouch + Steady-Stream Pouches) */}
      <group ref={bolusRef} position={[U_TUBE * flowSign, 1.6, 0]} visible={false}>
        {[
          [0, 0, 0],
          [-0.018, 0.024, 0.014],
          [0.018, 0.018, -0.012],
          [0, -0.022, 0.015],
        ].map(([bx, by, bz], i) => (
          <TechnicalMesh
            key={i}
            geometry={geoms.snackPiece}
            color={CAD_PALETTE.productBiscuit}
            position={[bx, by, bz]}
            edges={false}
          />
        ))}
      </group>
      <group ref={droppingPouchRef} visible={false}>
        <TechnicalMesh geometry={pouchGeom} color={pouchColor} castShadow />
        <TechnicalMesh
          geometry={geoms.pouchSeam}
          color="#E2E8F0"
          position={[0, bagL * 0.44, 0]}
          edges={false}
        />
      </group>
      {Array.from({ length: STEADY_POUCH_COUNT }).map((_, idx) => (
        <group
          key={idx}
          ref={(el) => {
            pouchRefs.current[idx] = el;
          }}
        >
          <TechnicalMesh geometry={flatPouchGeom} color={pouchColor} castShadow />
          <TechnicalMesh
            geometry={geoms.pouchFlatSeam}
            color="#E2E8F0"
            position={[bagL * 0.44, 0, 0]}
            edges={false}
          />
          <TechnicalMesh
            geometry={geoms.pouchFlatSeam}
            color="#E2E8F0"
            position={[-bagL * 0.44, 0, 0]}
            edges={false}
          />
        </group>
      ))}

      {/* Process Direction Flow Indicator */}
      <FlowArrow3D
        position={[1.08 * flowSign, 1.14, 0]}
        flowSign={flowSign}
        color="#0284C7"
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
            position={[0.20 * flowSign, 0, 0.96]}
            rotationY={Math.PI}
            serviceMode={serviceAccessMode}
            onSelect={select('hmi-arm')}
          />
        </group>
      )}
    </group>
  );
};

export default VffsBaggerScene;
