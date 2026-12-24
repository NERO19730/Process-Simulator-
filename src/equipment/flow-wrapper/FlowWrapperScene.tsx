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
import {
  AccessibilityZoneFloor3D,
  OperatorMannequin3D,
  type OperatorPoseHandles,
} from '../../primitives3d/OperatorAccessibility3D';
import {
  createFilmRibbonGeometry,
  createHmiFaceplateTexture,
  sampleArcPoints,
} from '../../primitives3d/cadGeometry';
import { DECK_HEIGHT_M, getFlowWrapperPorts, type FlowWrapperParams } from './schema';
import { calculateFlowWrapperMetrics } from './formulas';
import { FLOW_WRAPPER_SPECS } from './specs';

export interface FlowWrapperSceneProps {
  params: FlowWrapperParams;
}

const SPEC_MAP = Object.fromEntries(FLOW_WRAPPER_SPECS.map((s) => [s.id, s]));

const U_INFEED_TAIL = -2.0;
const U_INFEED_DRIVE = -0.6;
const U_FORMER_START = -0.46;
const U_FORMER_END = -0.18;
const U_CRIMPER = 0.72;
const U_DISCHARGE_START = 0.85;
const U_DISCHARGE_END = 2.04;
const SPROCKET_R = 0.046;
const SPROCKET_Y = DECK_HEIGHT_M - SPROCKET_R - 0.002;
const FIN_WHEEL_R = 0.036;
const MAX_VISIBLE_SLOTS = 18;

function smooth01(t: number): number {
  const c = Math.max(0, Math.min(1, t));
  return c * c * (3 - 2 * c);
}

export const FlowWrapperScene: React.FC<FlowWrapperSceneProps> = ({ params }) => {
  const lang = useSimulatorStore((s) => s.lang);
  const showSpecPins = useSimulatorStore((s) => s.showSpecPins);
  const showPorts = useSimulatorStore((s) => s.showPorts);
  const showOperatorAccess = useSimulatorStore((s) => s.showOperatorAccess);
  const serviceAccessMode = useSimulatorStore((s) => s.serviceAccessMode);
  const selectedSpecId = useSimulatorStore((s) => s.selectedSpecId);
  const setSelectedSpecId = useSimulatorStore((s) => s.setSelectedSpecId);

  const flowSign = getFlowSign(params.flowDirection);
  const isSmartBelt = params.infeedType === 'smartBelt';
  const isBoxMotion = params.sealingHeadType === 'boxMotion';
  const explodeT = params.explode / 100;
  const guardAlpha = params.guardOpacity / 100;
  const filmAlpha = params.filmOpacity / 100;

  const derived = useMemo(() => calculateFlowWrapperMetrics(params), [params]);
  const ports = useMemo(() => getFlowWrapperPorts(params), [params]);

  // Guardrail #6: Real physical dimensions in meters with minimum visual thickness
  const prodL = Math.max(0.06, params.productLength / 1000);
  const prodW = Math.max(0.035, params.productWidth / 1000);
  const prodH = Math.max(0.014, params.productHeight / 1000);
  const pitchM = Math.max(prodL + 0.07, derived.bagPitchMm / 1000);
  const filmRollW = Math.min(0.46, Math.max(0.24, derived.filmWidthMm / 1000));

  const packCenterY = DECK_HEIGHT_M + prodH * 0.5 + 0.004;
  const packTopY = DECK_HEIGHT_M + prodH + 0.004;
  const jawRadius = Math.max(0.068, prodH * 0.5 + 0.044);
  const lugH = prodH + 0.02;

  // Functional process & accessibility animation refs (zero spinning cylindrical shafts!)
  const upperCrimperRef = useRef<THREE.Group | null>(null);
  const lowerCrimperRef = useRef<THREE.Group | null>(null);
  const boxCarriageRef = useRef<THREE.Group | null>(null);
  const boxUpperJawRef = useRef<THREE.Group | null>(null);
  const boxLowerJawRef = useRef<THREE.Group | null>(null);
  const dancerArmRef = useRef<THREE.Group | null>(null);
  const finBackBankRef = useRef<THREE.Group | null>(null);
  const finFrontBankRef = useRef<THREE.Group | null>(null);
  const lugRefs = useRef<Array<THREE.Group | null>>([]);
  const rawProdRefs = useRef<Array<THREE.Group | null>>([]);
  const wrappedPackRefs = useRef<Array<THREE.Group | null>>([]);

  // Accessibility & operator interaction refs
  const gullWingHoodRef = useRef<THREE.Group | null>(null);
  const rearDoorRefs = useRef<Array<THREE.Group | null>>([]);
  const hmiSwivelRef = useRef<THREE.Group | null>(null);
  const accessOpenBlendRef = useRef(0);

  const opRootRef = useRef<THREE.Group | null>(null);
  const opHeadRef = useRef<THREE.Group | null>(null);
  const opTorsoRef = useRef<THREE.Group | null>(null);
  const opArmLRef = useRef<THREE.Group | null>(null);
  const opForearmLRef = useRef<THREE.Group | null>(null);
  const opArmRRef = useRef<THREE.Group | null>(null);
  const opForearmRRef = useRef<THREE.Group | null>(null);
  const opLegLRef = useRef<THREE.Group | null>(null);
  const opLegRRef = useRef<THREE.Group | null>(null);

  const operatorHandles = useMemo<OperatorPoseHandles>(
    () => ({
      root: opRootRef,
      head: opHeadRef,
      torso: opTorsoRef,
      armL: opArmLRef,
      forearmL: opForearmLRef,
      armR: opArmRRef,
      forearmR: opForearmRRef,
      legL: opLegLRef,
      legR: opLegRRef,
    }),
    [],
  );

  // Live procedural HMI screen texture
  const hmiTexture = useMemo(() => {
    if (serviceAccessMode) {
      const title = lang === 'zh' ? 'STO 安全联锁 · 检修开门' : 'STO INTERLOCK · ACCESS';
      return createHmiFaceplateTexture(title, 'SAFE STOP', '#F59E0B');
    }
    const title = lang === 'zh' ? 'HFFS-4200 运行中' : 'HFFS-4200 ONLINE';
    const readout = `${derived.effectiveSpeedPpm.toFixed(0)} PPM`;
    return createHmiFaceplateTexture(title, readout, '#38BDF8');
  }, [lang, derived.effectiveSpeedPpm, serviceAccessMode]);

  useEffect(() => {
    return () => {
      hmiTexture.dispose();
    };
  }, [hmiTexture]);

  // Exact geometry set built with strict zero-interference & ergonomic clearances
  const geoms = useMemo(() => {
    // 1. Sloped-roof rear sanitary cabinet extruded along X (length 1.92m)
    const cabProfile = new THREE.Shape();
    cabProfile.moveTo(-0.62, 0.16);
    cabProfile.lineTo(-0.22, 0.16);
    cabProfile.lineTo(-0.22, 1.34);
    cabProfile.lineTo(-0.62, 1.42); // 10 deg hygienic sloped roof draining rearward
    cabProfile.closePath();
    const cabinetBody = new THREE.ExtrudeGeometry(cabProfile, {
      depth: 1.92,
      bevelEnabled: false,
    });
    cabinetBody.center();
    cabinetBody.rotateY(Math.PI / 2);

    // 2. Ergonomic chest-height unwind spindle (-0.14, 1.44, r=0.14) -> R1 -> Splicing Table -> Dancer R2 -> R3 -> Former
    const webPathPoints: Array<[number, number]> = [
      [-0.14, 1.58],
      ...sampleArcPoints(-0.31, 1.51, 0.021, Math.PI * 0.5, Math.PI * 0.96, 6),
      // Across angled stainless film splicing table
      [-0.38, 1.36],
      ...sampleArcPoints(-0.45, 1.23, 0.021, Math.PI * 0.92, Math.PI * 1.42, 6),
      ...sampleArcPoints(-0.46, 1.07, 0.021, Math.PI * 1.05, Math.PI * 1.48, 6),
      [-0.36, packTopY + 0.024],
      [-0.22, packTopY + 0.02],
    ];
    const filmWebRibbon = createFilmRibbonGeometry(webPathPoints, filmRollW, flowSign);

    const railHalfZ = Math.max(0.065, prodW * 0.5 + 0.045);
    const deckStripW = Math.max(0.036, prodW * 0.5 + 0.02 - 0.018);
    const smartBeltW = Math.min(railHalfZ * 2 - 0.028, Math.max(0.08, prodW + 0.036));
    const archTopY = packTopY + 0.115;
    const archPostH = archTopY - 0.897;

    const disLen = U_DISCHARGE_END - U_DISCHARGE_START;
    const tubeLen = U_CRIMPER - (U_FORMER_START + 0.16);
    const jawBarThick = 0.022;
    const jawArmLen = Math.max(0.03, jawRadius - 0.012);

    // Box-Motion linear guide & carriage coordinates (anchored solidly on crimperBridge y=0.77)
    const boxRodZ = prodW * 0.5 + 0.082;
    const boxLowerRodY = 0.815;
    const boxUpperRodY = packTopY + 0.105;
    const boxTopY = packTopY + 0.14;
    const boxEndPostH = boxTopY - 0.77;
    const boxColH = boxUpperRodY - boxLowerRodY + 0.034;

    // Gull-wing guard spans u in [+0.04, +0.84] (width 0.80m, centered at u = 0.44m)
    // Completely clears film roll (u <= 0.00) on left and HMI/discharge (u >= 0.85) on right!
    const guardW = 0.8;
    const guardDepth = railHalfZ + 0.24;

    return {
      // 1. Frame & Cabinet (with 3 hinged REAR service doors on z = -0.625)
      cabinetBody,
      frontWashdownBulkhead: new THREE.BoxGeometry(1.84, 0.88, 0.014),
      cabinetDoor: new THREE.BoxGeometry(0.54, 0.92, 0.02),
      doorHandle: new THREE.BoxGeometry(0.018, 0.11, 0.026),
      cantileverStrut: new THREE.BoxGeometry(0.075, 0.075, railHalfZ + 0.28),
      legTubeCab: new THREE.CylinderGeometry(0.029, 0.029, 0.136, 16),
      legTubeConv: new THREE.CylinderGeometry(0.026, 0.026, 0.77, 16),
      legSpindle: new THREE.CylinderGeometry(0.014, 0.014, 0.04, 12),
      footPad: new THREE.CylinderGeometry(0.056, 0.064, 0.022, 18),
      crossTieInfeed: new THREE.BoxGeometry(0.048, 0.048, railHalfZ * 2),

      // 2. Infeed Lug Conveyor (split deck with true central chain slot) & Smart Belt Option
      infeedRail: new THREE.BoxGeometry(1.48, 0.082, 0.024),
      infeedDeckStrip: new THREE.BoxGeometry(1.46, 0.012, deckStripW),
      infeedGuideRail: new THREE.BoxGeometry(1.44, 0.028, 0.01),
      sprocketDisc: new THREE.CylinderGeometry(SPROCKET_R, SPROCKET_R, 0.022, 20),
      sprocketShaft: new THREE.CylinderGeometry(0.014, 0.014, railHalfZ * 2 + 0.04, 12),
      lugTooth: new THREE.BoxGeometry(0.014, lugH, Math.max(0.04, prodW * 0.65)),
      lugBase: new THREE.BoxGeometry(0.032, 0.01, 0.024),
      smartBeltStage1: new THREE.BoxGeometry(0.65, 0.056, smartBeltW),
      smartBeltStage2: new THREE.BoxGeometry(0.70, 0.056, smartBeltW),
      smartBeltRoller: new THREE.CylinderGeometry(0.028, 0.028, smartBeltW + 0.012, 16),
      photoEyeArchPost: new THREE.BoxGeometry(0.022, archPostH, 0.022),
      photoEyeArchCrossbar: new THREE.BoxGeometry(0.024, 0.022, railHalfZ * 2 + 0.024),
      photoEyeHousing: new THREE.BoxGeometry(0.044, 0.028, 0.036),
      photoEyeLed: new THREE.SphereGeometry(0.006, 10, 8),

      // 3. Ergonomic Chest-Height Film Unwind (1.44 m), Splicing Table, Eye-Mark Sensor & Guide Rollers
      unwindMast: new THREE.BoxGeometry(0.075, 0.34, 0.07),
      unwindCantilever: new THREE.BoxGeometry(0.068, 0.068, 0.28),
      unwindCore: new THREE.CylinderGeometry(0.042, 0.042, filmRollW + 0.14, 20),
      unwindFlange: new THREE.CylinderGeometry(0.105, 0.105, 0.01, 24),
      filmRoll: new THREE.CylinderGeometry(0.14, 0.14, filmRollW, 36),
      guideRoller: new THREE.CylinderGeometry(0.02, 0.02, filmRollW + 0.06, 16),
      rollerBracketPlate: new THREE.BoxGeometry(0.46, 0.6, 0.018),
      rollerStandoff: new THREE.CylinderGeometry(0.014, 0.014, 0.22, 12),
      splicingTable: new THREE.BoxGeometry(0.11, 0.012, filmRollW + 0.05),
      splicingClamp: new THREE.BoxGeometry(0.022, 0.016, filmRollW + 0.04),
      dancerArm: new THREE.BoxGeometry(0.2, 0.02, 0.02),
      eyeMarkArm: new THREE.CylinderGeometry(0.009, 0.009, 0.21, 10),
      eyeMarkHousing: new THREE.BoxGeometry(0.038, 0.028, 0.042),
      eyeMarkLed: new THREE.SphereGeometry(0.0055, 10, 8),
      filmWebRibbon,

      // 4. HOLLOW Forming Box & 4-Wall Hollow Film Tube
      formerTop: new THREE.BoxGeometry(0.28, 0.005, prodW + 0.038),
      formerSide: new THREE.BoxGeometry(0.28, prodH + 0.026, 0.005),
      formerWing: new THREE.BoxGeometry(0.22, 0.005, 0.065),
      formerYoke: new THREE.BoxGeometry(0.04, 0.024, prodW + 0.09),
      handwheelScrew: new THREE.CylinderGeometry(0.009, 0.009, 0.12, 12),
      handwheelRim: new THREE.TorusGeometry(0.036, 0.007, 10, 20),

      tubeTopBottom: new THREE.BoxGeometry(tubeLen, 0.003, prodW + 0.016),
      tubeSide: new THREE.BoxGeometry(tubeLen, prodH + 0.012, 0.003),
      tubeFinStrip: new THREE.BoxGeometry(0.68, 0.038, 0.003),

      // 5. Under-Deck Fin-Seal Wheels
      finGearbox: new THREE.BoxGeometry(0.4, 0.09, 0.22),
      finBracketBack: new THREE.BoxGeometry(0.32, 0.06, 0.24),
      finDeckSide: new THREE.BoxGeometry(0.44, 0.012, Math.max(0.036, prodW * 0.5 + 0.02)),
      finDisc: new THREE.CylinderGeometry(FIN_WHEEL_R, FIN_WHEEL_R, 0.014, 24),
      finShaft: new THREE.CylinderGeometry(0.011, 0.011, 0.08, 12),
      finHeaterBlock: new THREE.BoxGeometry(0.058, 0.024, 0.034),

      // 6. Kissing Dual-Jaw Rotary Crimpers (+ Manual Handwheel) & Box-Motion Linear Carriage Head
      crimperTower: new THREE.BoxGeometry(0.16, jawRadius * 2 + 0.12, 0.042),
      crimperBridge: new THREE.BoxGeometry(0.22, 0.065, Math.max(0.3, prodW + 0.28)),
      crimperShaft: new THREE.CylinderGeometry(0.02, 0.02, Math.max(0.3, prodW + 0.264), 18),
      crimperHub: new THREE.CylinderGeometry(0.028, 0.028, Math.max(0.16, prodW + 0.08), 18),
      crimperArm: new THREE.BoxGeometry(0.02, jawArmLen, Math.max(0.16, prodW + 0.06)),
      crimperHeaterTip: new THREE.BoxGeometry(jawBarThick, 0.018, Math.max(0.18, prodW + 0.08)),
      crimperKnife: new THREE.BoxGeometry(0.005, 0.008, Math.max(0.18, prodW + 0.08)),
      inchingWheelRim: new THREE.TorusGeometry(0.042, 0.006, 10, 24),
      inchingWheelSpoke: new THREE.BoxGeometry(0.08, 0.008, 0.008),
      inchingWheelHub: new THREE.CylinderGeometry(0.014, 0.014, 0.018, 14),
      boxEndPost: new THREE.BoxGeometry(0.02, boxEndPostH, 0.048),
      boxGuideRod: new THREE.CylinderGeometry(0.01, 0.01, 0.204, 14),
      boxBearingBlock: new THREE.BoxGeometry(0.044, 0.034, 0.036),
      boxVerticalColumn: new THREE.BoxGeometry(0.026, boxColH, 0.026),
      boxJawBeam: new THREE.BoxGeometry(0.024, 0.02, Math.max(0.18, prodW + 0.08)),
      boxCarrierBar: new THREE.BoxGeometry(0.03, 0.026, boxRodZ * 2),
      boxCutoffKnife: new THREE.BoxGeometry(0.005, 0.01, Math.max(0.18, prodW + 0.08)),

      // 7. Discharge Conveyor
      dischargeRail: new THREE.BoxGeometry(disLen, 0.072, 0.024),
      dischargeBelt: new THREE.BoxGeometry(disLen - 0.01, 0.056, Math.max(0.18, prodW + 0.06)),
      dischargeRoller: new THREE.CylinderGeometry(0.034, 0.034, Math.max(0.2, prodW + 0.08), 18),

      // 8. Hinged Gull-Wing Safety Enclosure (u in [+0.04, +0.84], pivots open around rear top hinge)
      guardHingeBar: new THREE.BoxGeometry(guardW + 0.02, 0.028, 0.028),
      guardGasStrut: new THREE.CylinderGeometry(0.008, 0.008, 0.34, 10),
      guardTopGlass: new THREE.BoxGeometry(guardW, 0.008, guardDepth),
      guardFrontGlass: new THREE.BoxGeometry(guardW, 0.45, 0.008),
      guardEndGlass: new THREE.BoxGeometry(0.008, 0.45, guardDepth),
      guardFrameLong: new THREE.BoxGeometry(guardW + 0.02, 0.022, 0.022),
      guardFramePost: new THREE.BoxGeometry(0.022, 0.47, 0.022),
      guardHandle: new THREE.CylinderGeometry(0.008, 0.008, 0.22, 12),

      // 9. 270° Articulated HMI Swing Arm & Andon Stack Light
      hmiPost: new THREE.CylinderGeometry(0.022, 0.022, 0.26, 14),
      hmiBoom: new THREE.CylinderGeometry(0.019, 0.019, 0.6, 14),
      hmiDrop: new THREE.CylinderGeometry(0.018, 0.018, 0.14, 14),
      hmiHousing: new THREE.BoxGeometry(0.32, 0.22, 0.038),
      hmiScreenPlane: new THREE.PlaneGeometry(0.28, 0.18),
      stackPole: new THREE.CylinderGeometry(0.01, 0.01, 0.24, 12),
      stackSegment: new THREE.CylinderGeometry(0.024, 0.024, 0.042, 16),

      // Dynamic Product & Finished Pillow/Gusseted Pack
      rawProduct: new THREE.BoxGeometry(prodL, prodH, prodW),
      wrappedBody: new THREE.BoxGeometry(
        prodL + 0.012,
        prodH + 0.008,
        params.sealStyle === 'gusseted' ? prodW * 0.94 : prodW + 0.01,
      ),
      endSealFin: new THREE.BoxGeometry(
        0.02,
        0.005,
        params.sealStyle === 'gusseted' ? prodW * 0.86 : prodW + 0.024,
      ),

      railHalfZ,
      deckStripW,
      smartBeltW,
      archTopY,
      archPostH,
      jawArmLen,
      boxRodZ,
      boxLowerRodY,
      boxUpperRodY,
      boxTopY,
      boxEndPostH,
      guardW,
      guardDepth,
    };
  }, [prodL, prodW, prodH, filmRollW, flowSign, packTopY, jawRadius, lugH, params.sealStyle]);

  useEffect(() => {
    return () => {
      Object.values(geoms).forEach((v) => {
        if (v instanceof THREE.BufferGeometry) {
          v.dispose();
        }
      });
    };
  }, [geoms]);

  // Deterministic kinematics loop (Guardrail #8): ZERO shaft/roller spin; full operator & access kinematics
  useFrame((_, delta) => {
    const dt = Math.min(delta, 0.05);
    const targetOpen = serviceAccessMode ? 1 : 0;
    accessOpenBlendRef.current += (targetOpen - accessOpenBlendRef.current) * Math.min(1, dt * 7);
    const openT = accessOpenBlendRef.current;

    const tSec = simClock.time;
    // When safety hood is open (STO interlocked), line pauses safely at open-jaw maintenance clearance
    const effectiveLineTime = serviceAccessMode ? 0.25 / Math.max(0.1, derived.effectiveSpeedPpm / 60) : tSec;
    const packsPerSec = derived.effectiveSpeedPpm / 60;
    const cycles = effectiveLineTime * packsPerSec;
    const frac = ((cycles % 1) + 1) % 1;

    // ③ Dancer arm live micro-oscillation balancing unwinding web tension (relaxes in STO service mode)
    if (dancerArmRef.current) {
      dancerArmRef.current.rotation.z =
        flowSign * (Math.sin(cycles * Math.PI * 2) * 0.06 * (1 - openT) - 0.14 * openT);
    }

    // ⑥ Dual-jaw rotary crimpers: cylindrical shaft stays static; dual jaws sweep +flowSign in 1:1 phase lock
    // In STO service mode, jaws smoothly park horizontally (90 deg open) for jam-clearing access!
    const runJawAngle = cycles * Math.PI * flowSign;
    const parkedJawAngle = Math.PI * 0.5 * flowSign;
    const jawAngle = runJawAngle * (1 - openT) + parkedJawAngle * openT;
    if (upperCrimperRef.current) upperCrimperRef.current.rotation.z = jawAngle;
    if (lowerCrimperRef.current) lowerCrimperRef.current.rotation.z = -jawAngle;

    // ⑥ Box-Motion 2-axis long-dwell reciprocating sealing head (exact 1:1 zero-slip linear lock during dwell)
    if (isBoxMotion && boxCarriageRef.current && boxUpperJawRef.current && boxLowerJawRef.current) {
      const halfStroke = Math.min(0.06, 0.13 * pitchM);
      const dwellHalfFrac = halfStroke / pitchM;
      const dwellEnd = dwellHalfFrac * 2;
      const openEnd = dwellEnd + 0.14;
      const returnEnd = 0.94;
      const openLiftY = prodH * 0.5 + 0.028;
      const bmFrac = (((frac + dwellHalfFrac) % 1) + 1) % 1;

      let uJaw = 0;
      let yOpen = 0;
      if (bmFrac < dwellEnd) {
        uJaw = -halfStroke + (bmFrac / dwellEnd) * (2 * halfStroke);
        yOpen = 0;
      } else if (bmFrac < openEnd) {
        const s = smooth01((bmFrac - dwellEnd) / 0.14);
        uJaw = halfStroke;
        yOpen = s * openLiftY;
      } else if (bmFrac < returnEnd) {
        const s = smooth01((bmFrac - openEnd) / (returnEnd - openEnd));
        uJaw = halfStroke * (1 - 2 * s);
        yOpen = openLiftY;
      } else {
        const s = smooth01((bmFrac - returnEnd) / (1 - returnEnd));
        uJaw = -halfStroke;
        yOpen = openLiftY * (1 - s);
      }

      const finalU = uJaw * (1 - openT);
      const finalOpen = yOpen * (1 - openT) + openLiftY * openT;
      boxCarriageRef.current.position.x = (U_CRIMPER + finalU) * flowSign;
      boxUpperJawRef.current.position.y = packCenterY + 0.01 + finalOpen;
      boxLowerJawRef.current.position.y = packCenterY - 0.01 - finalOpen;
    }

    // ⑤ Pneumatic fin-seal wheel separation on stop/service (prevents film burn & allows threading)
    if (finBackBankRef.current) finBackBankRef.current.position.z = -openT * 0.018;
    if (finFrontBankRef.current) finFrontBankRef.current.position.z = openT * 0.018;

    // ⑧ Gull-wing polycarbonate safety hood opens upward (+62 deg) around rear top hinge
    if (gullWingHoodRef.current) {
      gullWingHoodRef.current.rotation.x = -1.08 * openT;
    }

    // ① 3 Rear IP65 servo/electrical cabinet doors swing open 92 deg into -Z maintenance aisle
    rearDoorRefs.current.forEach((door, idx) => {
      if (!door) return;
      const hingeSign = idx === 2 ? -1 : 1;
      door.rotation.y = hingeSign * flowSign * openT * 1.58;
    });

    // Synchronized products & diving pusher lugs
    for (let i = 0; i < MAX_VISIBLE_SLOTS; i++) {
      const k = i - 6;
      const uCenter = U_CRIMPER - (k + 0.5 - frac) * pitchM;

      const rawGroup = rawProdRefs.current[i];
      if (rawGroup) {
        const inRawRange = uCenter >= U_INFEED_TAIL - 0.02 && uCenter < U_CRIMPER;
        rawGroup.visible = inRawRange;
        if (inRawRange) {
          rawGroup.position.set(uCenter * flowSign, packCenterY, 0);
        }
      }

      const lugGroup = lugRefs.current[i];
      if (lugGroup) {
        if (isSmartBelt) {
          lugGroup.visible = false;
        } else {
          const uLug = uCenter - prodL * 0.5 - 0.011;
          const arcSpan = 0.095;
          const visibleLug =
            uLug >= U_INFEED_TAIL - arcSpan && uLug <= U_INFEED_DRIVE + arcSpan;
          lugGroup.visible = visibleLug;
          if (visibleLug) {
            if (uLug < U_INFEED_TAIL) {
              const alpha = ((U_INFEED_TAIL - uLug) / arcSpan) * (Math.PI * 0.72);
              const pu = U_INFEED_TAIL - Math.sin(alpha) * SPROCKET_R;
              const py = SPROCKET_Y + Math.cos(alpha) * SPROCKET_R;
              lugGroup.position.set(pu * flowSign, py, 0);
              lugGroup.rotation.z = alpha * flowSign;
            } else if (uLug > U_INFEED_DRIVE) {
              const alpha = ((uLug - U_INFEED_DRIVE) / arcSpan) * (Math.PI * 0.72);
              const pu = U_INFEED_DRIVE + Math.sin(alpha) * SPROCKET_R;
              const py = SPROCKET_Y + Math.cos(alpha) * SPROCKET_R;
              lugGroup.position.set(pu * flowSign, py, 0);
              lugGroup.rotation.z = -alpha * flowSign;
            } else {
              lugGroup.position.set(uLug * flowSign, DECK_HEIGHT_M - 0.002, 0);
              lugGroup.rotation.z = 0;
            }
          }
        }
      }

      const packGroup = wrappedPackRefs.current[i];
      if (packGroup) {
        const inDischarge = uCenter >= U_CRIMPER && uCenter <= U_DISCHARGE_END;
        packGroup.visible = inDischarge;
        if (inDischarge) {
          const leadOffset = (uCenter - U_CRIMPER) * 0.04;
          packGroup.position.set((uCenter + leadOffset) * flowSign, packCenterY, 0);
        }
      }
    }

    // ⑨ HMI Swivel & Ergonomic Operator Interaction Choreography
    const aisleZ = geoms.railHalfZ + 0.48;
    let hmiSwivelTarget = openT * 0.58 * flowSign;

    if (showOperatorAccess && opRootRef.current) {
      if (serviceAccessMode) {
        // Service / Changeover Pose: Operator at open gull-wing hood & film splicing station (u = 0.08)
        const opX = 0.1 * flowSign;
        opRootRef.current.position.set(opX, 0, aisleZ - 0.04);
        opRootRef.current.rotation.y = Math.PI; // Facing -Z into open forming/sealing bay

        if (opTorsoRef.current) opTorsoRef.current.rotation.x = 0.12;
        if (opHeadRef.current) {
          opHeadRef.current.rotation.x = 0.08;
          opHeadRef.current.rotation.y = Math.sin(tSec * 1.1) * 0.16;
        }
        // Reaching toward splicing table / forming box handwheels & open fin-seal deck
        const trimWave = Math.sin(tSec * 2.2) * 0.06;
        if (opArmLRef.current) opArmLRef.current.rotation.set(-0.78 + trimWave, 0, -0.1);
        if (opForearmLRef.current) opForearmLRef.current.rotation.set(-0.52, 0, 0);
        if (opArmRRef.current) opArmRRef.current.rotation.set(-0.68 - trimWave, 0, 0.1);
        if (opForearmRRef.current) opForearmRRef.current.rotation.set(-0.56, 0, 0);
        if (opLegLRef.current) opLegLRef.current.rotation.x = 0;
        if (opLegRRef.current) opLegRRef.current.rotation.x = 0;
      } else {
        // Production Run Cycle (20s loop):
        // 0.00..0.30: Infeed Loading & Lug Alignment (u = -1.28)
        // 0.30..0.46: Walk to HMI & Sealing Window (u = -1.28 -> +0.76)
        // 0.46..0.72: HMI Recipe/Phase Check + Swivel Interaction (u = +0.76)
        // 0.72..0.86: Discharge Pack Seal QC Check (u = +1.22)
        // 0.86..1.00: Walk back to Infeed Station (u = +1.22 -> -1.28)
        const period = 20;
        const p = ((tSec % period) + period) % period / period;

        let uOp = -1.28;
        let zOp = aisleZ;
        let facingAngle = Math.PI;
        let walkAmp = 0;
        let pose: 'infeed' | 'walk' | 'hmi' | 'qc' = 'infeed';

        if (p < 0.3) {
          uOp = -1.28;
          pose = 'infeed';
        } else if (p < 0.46) {
          const s = smooth01((p - 0.3) / 0.16);
          uOp = -1.28 + (0.76 - -1.28) * s;
          zOp = aisleZ + 0.08;
          facingAngle = Math.atan2(flowSign, -0.18);
          walkAmp = Math.sin(s * Math.PI);
          pose = 'walk';
        } else if (p < 0.72) {
          uOp = 0.76;
          pose = 'hmi';
          const hmiS = Math.sin(smooth01(Math.min(1, (p - 0.46) / 0.08)) * Math.PI * 0.5);
          hmiSwivelTarget = -0.26 * flowSign * hmiS;
        } else if (p < 0.86) {
          const s = smooth01(Math.min(1, (p - 0.72) / 0.05));
          uOp = 0.76 + (1.22 - 0.76) * s;
          pose = 'qc';
        } else {
          const s = smooth01((p - 0.86) / 0.14);
          uOp = 1.22 + (-1.28 - 1.22) * s;
          zOp = aisleZ + 0.08;
          facingAngle = Math.atan2(-flowSign, -0.18);
          walkAmp = Math.sin(s * Math.PI);
          pose = 'walk';
        }

        opRootRef.current.position.set(uOp * flowSign, 0, zOp);
        opRootRef.current.rotation.y = facingAngle;

        if (pose === 'walk') {
          const stride = Math.sin(tSec * 6.5) * 0.38 * walkAmp;
          if (opTorsoRef.current) opTorsoRef.current.rotation.x = 0.04;
          if (opHeadRef.current) opHeadRef.current.rotation.set(0, 0, 0);
          if (opLegLRef.current) opLegLRef.current.rotation.x = stride;
          if (opLegRRef.current) opLegRRef.current.rotation.x = -stride;
          if (opArmLRef.current) opArmLRef.current.rotation.set(-stride * 0.65, 0, 0);
          if (opForearmLRef.current) opForearmLRef.current.rotation.set(-0.22, 0, 0);
          if (opArmRRef.current) opArmRRef.current.rotation.set(stride * 0.65, 0, 0);
          if (opForearmRRef.current) opForearmRRef.current.rotation.set(-0.22, 0, 0);
        } else if (pose === 'infeed') {
          // Tending 0.90 m infeed lug deck
          const reachCycle = Math.sin(tSec * 2.8);
          if (opTorsoRef.current) opTorsoRef.current.rotation.x = 0.1;
          if (opHeadRef.current) {
            opHeadRef.current.rotation.x = 0.22;
            opHeadRef.current.rotation.y = reachCycle * 0.1;
          }
          if (opLegLRef.current) opLegLRef.current.rotation.x = 0;
          if (opLegRRef.current) opLegRRef.current.rotation.x = 0;
          if (opArmLRef.current) opArmLRef.current.rotation.set(-0.52 + reachCycle * 0.08, 0, -0.06);
          if (opForearmLRef.current) opForearmLRef.current.rotation.set(-0.62, 0, 0);
          if (opArmRRef.current) opArmRRef.current.rotation.set(-0.52 - reachCycle * 0.08, 0, 0.06);
          if (opForearmRRef.current) opForearmRRef.current.rotation.set(-0.62, 0, 0);
        } else if (pose === 'hmi') {
          // Touching 1.45 m swivel HMI touchscreen & glancing at crimpers
          const tap = Math.sin(tSec * 3.2) * 0.05;
          if (opTorsoRef.current) opTorsoRef.current.rotation.x = 0.02;
          if (opHeadRef.current) {
            opHeadRef.current.rotation.x = -0.06;
            opHeadRef.current.rotation.y = Math.sin(tSec * 1.4) * 0.18;
          }
          if (opLegLRef.current) opLegLRef.current.rotation.x = 0;
          if (opLegRRef.current) opLegRRef.current.rotation.x = 0;
          // Right hand raised to touchscreen (-X local when facing -Z)
          if (opArmRRef.current) opArmRRef.current.rotation.set(-0.96 + tap, 0, 0.05);
          if (opForearmRRef.current) opForearmRRef.current.rotation.set(-0.48 - tap, 0, 0);
          if (opArmLRef.current) opArmLRef.current.rotation.set(-0.22, 0, -0.05);
          if (opForearmLRef.current) opForearmLRef.current.rotation.set(-0.35, 0, 0);
        } else {
          // Discharge 0.90 m seal QC inspection
          const check = Math.sin(tSec * 2.4) * 0.07;
          if (opTorsoRef.current) opTorsoRef.current.rotation.x = 0.11;
          if (opHeadRef.current) {
            opHeadRef.current.rotation.x = 0.24;
            opHeadRef.current.rotation.y = 0;
          }
          if (opLegLRef.current) opLegLRef.current.rotation.x = 0;
          if (opLegRRef.current) opLegRRef.current.rotation.x = 0;
          if (opArmRRef.current) opArmRRef.current.rotation.set(-0.58 + check, 0, 0.06);
          if (opForearmRRef.current) opForearmRRef.current.rotation.set(-0.66, 0, 0);
          if (opArmLRef.current) opArmLRef.current.rotation.set(-0.44, 0, -0.06);
          if (opForearmLRef.current) opForearmLRef.current.rotation.set(-0.54, 0, 0);
        }
      }
    }

    if (hmiSwivelRef.current) {
      hmiSwivelRef.current.rotation.y +=
        (hmiSwivelTarget - hmiSwivelRef.current.rotation.y) * Math.min(1, dt * 6);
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

  const railZ = geoms.railHalfZ;
  const stripCenterZ = 0.018 + geoms.deckStripW * 0.5;
  const tubeCenterU = (U_FORMER_START + 0.16 + U_CRIMPER) / 2;

  const hingeY = 1.38;
  const hingeZ = -0.1;
  const guardFrontZ = railZ + 0.1;
  const guardLocalFrontZ = guardFrontZ - hingeZ;
  const guardLocalCenterZ = guardLocalFrontZ - geoms.guardDepth * 0.5;

  return (
    <group name="FlowWrapperAssembly">
      {/* ① Sanitary Cantilever Frame, Sealed Front Bulkhead & 3 Hinged Rear Service Doors */}
      <group position={getOffset('frame-cabinet')}>
        <TechnicalMesh
          geometry={geoms.cabinetBody}
          color={CAD_PALETTE.frameSteel}
          position={[0.08 * flowSign, 0.79, -0.42]}
          selected={selectedSpecId === 'frame-cabinet'}
          onSelect={selectHandler('frame-cabinet')}
        />
        {/* Sealed IP65 front washdown bulkhead facing product zone */}
        <TechnicalMesh
          geometry={geoms.frontWashdownBulkhead}
          color="#E2E8F0"
          position={[0.08 * flowSign, 0.75, -0.215]}
          selected={selectedSpecId === 'frame-cabinet'}
          onSelect={selectHandler('frame-cabinet')}
        />

        {/* 3 Hinged Rear Servo/Electrical Service Doors on z = -0.625 (swing into -Z maintenance aisle!) */}
        {[-0.58, 0, 0.58].map((du, idx) => {
          const hingeEdgeSign = idx === 2 ? 1 : -1;
          const hingeU = 0.08 + du + hingeEdgeSign * 0.27;
          const panelOffsetU = -hingeEdgeSign * 0.27;
          return (
            <group
              key={idx}
              ref={(el) => {
                rearDoorRefs.current[idx] = el;
              }}
              position={[hingeU * flowSign, 0.74, -0.625]}
            >
              <TechnicalMesh
                geometry={geoms.cabinetDoor}
                color="#E2E8F0"
                position={[panelOffsetU * flowSign, 0, -0.008]}
                selected={selectedSpecId === 'frame-cabinet'}
                onSelect={selectHandler('frame-cabinet')}
              />
              <TechnicalMesh
                geometry={geoms.doorHandle}
                color={CAD_PALETTE.hmiSlate}
                position={[(panelOffsetU - hingeEdgeSign * 0.2) * flowSign, 0.04, -0.024]}
                edges={false}
              />
            </group>
          );
        })}

        {/* Cantilever Mounting Struts */}
        {[-0.86, 0.94].map((u, idx) => (
          <TechnicalMesh
            key={idx}
            geometry={geoms.cantileverStrut}
            color={CAD_PALETTE.stainlessPolished}
            position={[u * flowSign, 0.78, -0.14]}
          />
        ))}

        {/* 4 Rear Cabinet Leveling Legs */}
        {[-0.76, 0.92].map((u, i) =>
          [-0.54, -0.3].map((z, j) => (
            <group key={`cab-leg-${i}-${j}`} position={[u * flowSign, 0, z]}>
              <TechnicalMesh
                geometry={geoms.legTubeCab}
                color={CAD_PALETTE.stainlessPolished}
                position={[0, 0.092, 0]}
                edgeThreshold={EDGE_THRESHOLD.CURVED}
              />
              <TechnicalMesh
                geometry={geoms.footPad}
                color={CAD_PALETTE.frameBaseDark}
                position={[0, 0.011, 0]}
                edgeThreshold={EDGE_THRESHOLD.CURVED}
              />
            </group>
          )),
        )}

        {/* 4 Conveyor Frame Legs */}
        {[-1.86, -0.92, 1.04, 1.9].map((u, i) => (
          <group key={`conv-leg-pair-${i}`} position={[u * flowSign, 0, 0]}>
            {[-1, 1].map((side) => (
              <group key={side} position={[0, 0, side * railZ]}>
                <TechnicalMesh
                  geometry={geoms.legTubeConv}
                  color={CAD_PALETTE.stainlessPolished}
                  position={[0, 0.427, 0]}
                  edgeThreshold={EDGE_THRESHOLD.CURVED}
                  onSelect={selectHandler('frame-cabinet')}
                />
                <TechnicalMesh
                  geometry={geoms.legSpindle}
                  color={CAD_PALETTE.frameBaseDark}
                  position={[0, 0.032, 0]}
                  edges={false}
                />
                <TechnicalMesh
                  geometry={geoms.footPad}
                  color={CAD_PALETTE.frameBaseDark}
                  position={[0, 0.011, 0]}
                  edgeThreshold={EDGE_THRESHOLD.CURVED}
                />
              </group>
            ))}
            <TechnicalMesh
              geometry={geoms.crossTieInfeed}
              color={CAD_PALETTE.stainlessPolished}
              position={[0, 0.3, 0]}
            />
          </group>
        ))}

        <SpecPin3D
          spec={SPEC_MAP['frame-cabinet']}
          lang={lang}
          position={[0.08 * flowSign, 1.52, -0.44]}
          selected={selectedSpecId === 'frame-cabinet'}
          visible={showSpecPins}
          onSelect={setSelectedSpecId}
        />
      </group>

      {/* ② Infeed Lug Chain or 2-Stage Washdown Smart Belt Conveyor */}
      <group position={getOffset('infeed-conveyor')}>
        {[-1, 1].map((side) => (
          <React.Fragment key={side}>
            <TechnicalMesh
              geometry={geoms.infeedRail}
              color={CAD_PALETTE.beltSlateBlue}
              position={[-1.3 * flowSign, DECK_HEIGHT_M - 0.044, side * railZ]}
              selected={selectedSpecId === 'infeed-conveyor'}
              onSelect={selectHandler('infeed-conveyor')}
            />
            {!isSmartBelt && (
              <TechnicalMesh
                geometry={geoms.infeedDeckStrip}
                color="#CBD5E1"
                position={[-1.3 * flowSign, DECK_HEIGHT_M - 0.006, side * stripCenterZ]}
                onSelect={selectHandler('infeed-conveyor')}
              />
            )}
            <TechnicalMesh
              geometry={geoms.infeedGuideRail}
              color={CAD_PALETTE.stainlessPolished}
              position={[
                -1.3 * flowSign,
                DECK_HEIGHT_M + Math.max(0.02, prodH * 0.55),
                side * (prodW * 0.5 + 0.016),
              ]}
            />
          </React.Fragment>
        ))}

        {isSmartBelt ? (
          <>
            {/* 2-Stage Food-Blue Washdown Smart Metering Belts */}
            <TechnicalMesh
              geometry={geoms.smartBeltStage1}
              color={CAD_PALETTE.beltFoodBlue}
              position={[-1.685 * flowSign, DECK_HEIGHT_M - 0.03, 0]}
              selected={selectedSpecId === 'infeed-conveyor'}
              onSelect={selectHandler('infeed-conveyor')}
            />
            <TechnicalMesh
              geometry={geoms.smartBeltStage2}
              color={CAD_PALETTE.beltFoodBlue}
              position={[-0.94 * flowSign, DECK_HEIGHT_M - 0.03, 0]}
              selected={selectedSpecId === 'infeed-conveyor'}
              onSelect={selectHandler('infeed-conveyor')}
            />
            {[-2.01, -1.36, -1.29, -0.59].map((u, idx) => (
              <TechnicalMesh
                key={`sb-roller-${idx}`}
                geometry={geoms.smartBeltRoller}
                color={CAD_PALETTE.beltFoodBlue}
                position={[u * flowSign, DECK_HEIGHT_M - 0.03, 0]}
                rotation={[Math.PI / 2, 0, 0]}
                edgeThreshold={EDGE_THRESHOLD.CURVED}
              />
            ))}

            {/* Optical "No-Product, No-Bag" Photo-Eye Arch (anchored flush on infeedRail top y=0.897) */}
            {[-1, 1].map((side) => (
              <TechnicalMesh
                key={`pe-post-${side}`}
                geometry={geoms.photoEyeArchPost}
                color={CAD_PALETTE.stainlessPolished}
                position={[-0.74 * flowSign, 0.897 + geoms.archPostH * 0.5, side * railZ]}
                selected={selectedSpecId === 'infeed-conveyor'}
                onSelect={selectHandler('infeed-conveyor')}
              />
            ))}
            <TechnicalMesh
              geometry={geoms.photoEyeArchCrossbar}
              color={CAD_PALETTE.stainlessPolished}
              position={[-0.74 * flowSign, geoms.archTopY, 0]}
            />
            <TechnicalMesh
              geometry={geoms.photoEyeHousing}
              color={CAD_PALETTE.hmiSlate}
              position={[-0.74 * flowSign, geoms.archTopY - 0.018, 0]}
              onSelect={selectHandler('infeed-conveyor')}
            />
            <TechnicalMesh
              geometry={geoms.photoEyeLed}
              color={serviceAccessMode ? '#F59E0B' : '#10B981'}
              position={[-0.74 * flowSign, geoms.archTopY - 0.018, 0.02]}
              edges={false}
            />
          </>
        ) : (
          <>
            {/* Static Tail & Drive Sprockets inside the open chain slot (no unnecessary shaft spin) */}
            {[U_INFEED_TAIL, U_INFEED_DRIVE].map((u, idx) => (
              <group key={idx} position={[u * flowSign, SPROCKET_Y, 0]}>
                <TechnicalMesh
                  geometry={geoms.sprocketDisc}
                  color={CAD_PALETTE.hmiSlate}
                  rotation={[Math.PI / 2, 0, 0]}
                  edgeThreshold={EDGE_THRESHOLD.CURVED}
                />
                <TechnicalMesh
                  geometry={geoms.sprocketShaft}
                  color={CAD_PALETTE.stainlessPolished}
                  rotation={[Math.PI / 2, 0, 0]}
                  edges={false}
                />
              </group>
            ))}
          </>
        )}

        {/* Synchronized Diving Amber POM Pusher Lugs (hidden via useFrame in smartBelt mode) */}
        {Array.from({ length: MAX_VISIBLE_SLOTS }).map((_, idx) => (
          <group
            key={`lug-${idx}`}
            ref={(el) => {
              lugRefs.current[idx] = el;
            }}
          >
            <TechnicalMesh
              geometry={geoms.lugBase}
              color={CAD_PALETTE.hmiSlate}
              position={[0, 0.005, 0]}
              edges={false}
            />
            <TechnicalMesh
              geometry={geoms.lugTooth}
              color={CAD_PALETTE.lugAmber}
              position={[0, lugH * 0.5 + 0.004, 0]}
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
          position={[-1.45 * flowSign, DECK_HEIGHT_M + prodH + 0.14, 0]}
          flowSign={flowSign}
          color="#D97706"
        />

        <SpecPin3D
          spec={SPEC_MAP['infeed-conveyor']}
          lang={lang}
          position={[-1.35 * flowSign, DECK_HEIGHT_M + 0.24, railZ]}
          selected={selectedSpecId === 'infeed-conveyor'}
          visible={showSpecPins}
          onSelect={setSelectedSpecId}
        />
      </group>

      {/* ③ Ergonomic Chest-Height Film Unwind (1.44 m), Splicing Table, Eye-Mark Sensor & Fixed Guide Rollers */}
      <group position={getOffset('film-unwind')}>
        <TechnicalMesh
          geometry={geoms.unwindMast}
          color={CAD_PALETTE.stainlessPolished}
          position={[-0.14 * flowSign, 1.4, -0.22]}
          selected={selectedSpecId === 'film-unwind'}
          onSelect={selectHandler('film-unwind')}
        />
        <TechnicalMesh
          geometry={geoms.unwindCantilever}
          color={CAD_PALETTE.stainlessPolished}
          position={[-0.14 * flowSign, 1.44, -0.09]}
        />

        {/* Cantilevered Film Roll (static clean CAD cylinder — zero distracting facet spin) */}
        <group position={[-0.14 * flowSign, 1.44, 0]}>
          <TechnicalMesh
            geometry={geoms.unwindCore}
            color={CAD_PALETTE.hmiSlate}
            rotation={[Math.PI / 2, 0, 0]}
            edgeThreshold={EDGE_THRESHOLD.CURVED}
            onSelect={selectHandler('film-unwind')}
          />
          {[-1, 1].map((side) => (
            <TechnicalMesh
              key={side}
              geometry={geoms.unwindFlange}
              color={CAD_PALETTE.frameBaseDark}
              position={[0, 0, side * (filmRollW * 0.5 + 0.006)]}
              rotation={[Math.PI / 2, 0, 0]}
              edgeThreshold={EDGE_THRESHOLD.CURVED}
            />
          ))}
          <TechnicalMesh
            geometry={geoms.filmRoll}
            color={CAD_PALETTE.filmSky}
            rotation={[Math.PI / 2, 0, 0]}
            opacity={Math.max(0.28, Math.min(0.86, filmAlpha + 0.2))}
            renderOrder={RENDER_ORDER.PACKAGING_FILM}
            edgeThreshold={EDGE_THRESHOLD.CURVED}
            selected={selectedSpecId === 'film-unwind'}
            onSelect={selectHandler('film-unwind')}
          />
        </group>

        {/* Rear stainless film-thread bracket plate anchoring R1, Splicing Table, R2, R3, Dancer & Photocell */}
        <TechnicalMesh
          geometry={geoms.rollerBracketPlate}
          color={CAD_PALETTE.frameSteel}
          position={[-0.31 * flowSign, 1.29, -0.22]}
          selected={selectedSpecId === 'film-unwind'}
          onSelect={selectHandler('film-unwind')}
        />
        {[
          { u: -0.31, y: 1.51 },
          { u: -0.45, y: 1.23 },
          { u: -0.46, y: 1.07 },
        ].map((r, i) => (
          <React.Fragment key={`guide-roller-${i}`}>
            <TechnicalMesh
              geometry={geoms.rollerStandoff}
              color={CAD_PALETTE.hmiSlate}
              position={[r.u * flowSign, r.y, -0.11]}
              rotation={[Math.PI / 2, 0, 0]}
              edges={false}
            />
            <TechnicalMesh
              geometry={geoms.guideRoller}
              color={CAD_PALETTE.stainlessPolished}
              position={[r.u * flowSign, r.y, 0]}
              rotation={[Math.PI / 2, 0, 0]}
              edgeThreshold={EDGE_THRESHOLD.CURVED}
              onSelect={selectHandler('film-unwind')}
            />
          </React.Fragment>
        ))}

        {/* Angled Ergonomic Stainless Film Splicing Table & Quick-Clamp Bar (y = 1.35 m) */}
        <group
          position={[-0.38 * flowSign, 1.35, 0]}
          rotation={[0, 0, flowSign * 0.62]}
        >
          <TechnicalMesh
            geometry={geoms.splicingTable}
            color={CAD_PALETTE.stainlessPolished}
            selected={selectedSpecId === 'film-unwind'}
            onSelect={selectHandler('film-unwind')}
          />
          <TechnicalMesh
            geometry={geoms.splicingClamp}
            color={CAD_PALETTE.lugAmber}
            position={[0, 0.013, 0]}
            onSelect={selectHandler('film-unwind')}
          />
        </group>

        {/* Print Registration Eye-Mark Photocell (cantilevered off rear bracket plate, clears film web) */}
        <TechnicalMesh
          geometry={geoms.eyeMarkArm}
          color={CAD_PALETTE.stainlessPolished}
          position={[-0.36 * flowSign, packTopY + 0.105, -0.105]}
          rotation={[Math.PI / 2, 0, 0]}
          edges={false}
        />
        <TechnicalMesh
          geometry={geoms.eyeMarkHousing}
          color={CAD_PALETTE.hmiSlate}
          position={[-0.36 * flowSign, packTopY + 0.09, 0]}
          selected={selectedSpecId === 'film-unwind'}
          onSelect={selectHandler('film-unwind')}
        />
        <TechnicalMesh
          geometry={geoms.eyeMarkLed}
          color={serviceAccessMode ? '#F59E0B' : '#10B981'}
          position={[-0.36 * flowSign, packTopY + 0.09, 0.023]}
          edges={false}
        />

        {/* Animated Dancer Tension Arm pivoted near bracket plate */}
        <group ref={dancerArmRef} position={[-0.31 * flowSign, 1.32, -0.19]}>
          <TechnicalMesh
            geometry={geoms.dancerArm}
            color={CAD_PALETTE.frameBaseDark}
            position={[-0.08 * flowSign, -0.04, 0]}
            rotation={[0, 0, flowSign * 0.36]}
          />
        </group>

        {/* Continuous Tangent Translucent Film Web Ribbon */}
        {filmAlpha > 0.02 && (
          <mesh
            geometry={geoms.filmWebRibbon}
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
          position={[-0.14 * flowSign, 1.66, 0]}
          selected={selectedSpecId === 'film-unwind'}
          visible={showSpecPins}
          onSelect={setSelectedSpecId}
        />
      </group>

      {/* ④ HOLLOW Adjustable Forming Box (Shoulder) & Hollow 4-Wall Film Tube */}
      <group position={getOffset('forming-box')}>
        <group position={[(U_FORMER_START + U_FORMER_END) * 0.5 * flowSign, 0, 0]}>
          <TechnicalMesh
            geometry={geoms.formerTop}
            color={CAD_PALETTE.stainlessPolished}
            position={[0, packTopY + 0.022, 0]}
            selected={selectedSpecId === 'forming-box'}
            onSelect={selectHandler('forming-box')}
          />
          {[-1, 1].map((side) => (
            <React.Fragment key={side}>
              <TechnicalMesh
                geometry={geoms.formerSide}
                color={CAD_PALETTE.stainlessPolished}
                position={[
                  0,
                  DECK_HEIGHT_M + (prodH + 0.026) * 0.5 + 0.004,
                  side * (prodW * 0.5 + 0.017),
                ]}
                selected={selectedSpecId === 'forming-box'}
                onSelect={selectHandler('forming-box')}
              />
              <TechnicalMesh
                geometry={geoms.formerWing}
                color={CAD_PALETTE.frameSteel}
                position={[-0.03 * flowSign, packTopY + 0.044, side * (prodW * 0.5 + 0.04)]}
                rotation={[side * 0.52, 0, flowSign * -0.18]}
              />
            </React.Fragment>
          ))}
          <TechnicalMesh
            geometry={geoms.formerYoke}
            color={CAD_PALETTE.frameBaseDark}
            position={[0.02 * flowSign, packTopY + 0.046, 0]}
          />
          <TechnicalMesh
            geometry={geoms.handwheelScrew}
            color={CAD_PALETTE.hmiSlate}
            position={[0.02 * flowSign, packTopY + 0.11, 0]}
            edgeThreshold={EDGE_THRESHOLD.CURVED}
          />
          <TechnicalMesh
            geometry={geoms.handwheelRim}
            color={CAD_PALETTE.hmiSlate}
            position={[0.02 * flowSign, packTopY + 0.17, 0]}
            rotation={[Math.PI / 2, 0, 0]}
            edges={false}
          />
        </group>

        {/* Continuous HOLLOW 4-Wall Translucent Film Tube + Bottom Fin Strip */}
        {filmAlpha > 0.02 && (
          <group position={[tubeCenterU * flowSign, 0, 0]}>
            <TechnicalMesh
              geometry={geoms.tubeTopBottom}
              color={CAD_PALETTE.filmSky}
              position={[0, packTopY + 0.012, 0]}
              opacity={filmAlpha}
              renderOrder={RENDER_ORDER.PACKAGING_FILM}
              edges={false}
            />
            <TechnicalMesh
              geometry={geoms.tubeTopBottom}
              color={CAD_PALETTE.filmSky}
              position={[0, DECK_HEIGHT_M + 0.001, 0]}
              opacity={filmAlpha * 0.75}
              renderOrder={RENDER_ORDER.PACKAGING_FILM}
              edges={false}
            />
            {[-1, 1].map((side) => (
              <TechnicalMesh
                key={side}
                geometry={geoms.tubeSide}
                color={CAD_PALETTE.filmSky}
                position={[0, packCenterY, side * (prodW * 0.5 + 0.01)]}
                opacity={filmAlpha}
                renderOrder={RENDER_ORDER.PACKAGING_FILM}
                edges={false}
              />
            ))}
          </group>
        )}
        <TechnicalMesh
          geometry={geoms.tubeFinStrip}
          color={CAD_PALETTE.filmSky}
          position={[0.2 * flowSign, 0.878, 0]}
          opacity={Math.max(0.35, filmAlpha)}
          renderOrder={RENDER_ORDER.PACKAGING_FILM}
          edges={false}
        />

        <SpecPin3D
          spec={SPEC_MAP['forming-box']}
          lang={lang}
          position={[-0.32 * flowSign, packTopY + 0.25, 0.14]}
          selected={selectedSpecId === 'forming-box'}
          visible={showSpecPins}
          onSelect={setSelectedSpecId}
        />
      </group>

      {/* ⑤ Under-Deck Fin-Seal Wheel Assembly (pneumatically retracts apart in Service Mode!) */}
      <group position={getOffset('fin-seal-wheels')}>
        <TechnicalMesh
          geometry={geoms.finGearbox}
          color={CAD_PALETTE.frameBaseDark}
          position={[0.24 * flowSign, 0.785, 0]}
          selected={selectedSpecId === 'fin-seal-wheels'}
          onSelect={selectHandler('fin-seal-wheels')}
        />
        <TechnicalMesh
          geometry={geoms.finBracketBack}
          color={CAD_PALETTE.stainlessPolished}
          position={[0.24 * flowSign, 0.785, -0.14]}
        />
        {[-1, 1].map((side) => (
          <TechnicalMesh
            key={side}
            geometry={geoms.finDeckSide}
            color="#CBD5E1"
            position={[0.24 * flowSign, DECK_HEIGHT_M - 0.006, side * (prodW * 0.25 + 0.028)]}
          />
        ))}

        {/* Rear fin-seal wheel bank */}
        <group ref={finBackBankRef}>
          {[0.1, 0.24, 0.38].map((u, idx) => {
            const discColor =
              idx === 1 ? CAD_PALETTE.copperHeat : idx === 2 ? CAD_PALETTE.lugAmber : '#64748B';
            return (
              <group key={`back-${idx}`} position={[u * flowSign, 0.874, -0.038]}>
                <TechnicalMesh
                  geometry={geoms.finDisc}
                  color={discColor}
                  edgeThreshold={EDGE_THRESHOLD.CURVED}
                  selected={selectedSpecId === 'fin-seal-wheels'}
                  onSelect={selectHandler('fin-seal-wheels')}
                />
                <TechnicalMesh
                  geometry={geoms.finShaft}
                  color={CAD_PALETTE.hmiSlate}
                  position={[0, -0.038, 0]}
                  edges={false}
                />
                {idx === 1 && (
                  <TechnicalMesh
                    geometry={geoms.finHeaterBlock}
                    color={CAD_PALETTE.copperHeat}
                    position={[0, -0.016, -0.05]}
                  />
                )}
              </group>
            );
          })}
        </group>

        {/* Front fin-seal wheel bank */}
        <group ref={finFrontBankRef}>
          {[0.1, 0.24, 0.38].map((u, idx) => {
            const discColor =
              idx === 1 ? CAD_PALETTE.copperHeat : idx === 2 ? CAD_PALETTE.lugAmber : '#64748B';
            return (
              <group key={`front-${idx}`} position={[u * flowSign, 0.874, 0.038]}>
                <TechnicalMesh
                  geometry={geoms.finDisc}
                  color={discColor}
                  edgeThreshold={EDGE_THRESHOLD.CURVED}
                  selected={selectedSpecId === 'fin-seal-wheels'}
                  onSelect={selectHandler('fin-seal-wheels')}
                />
                <TechnicalMesh
                  geometry={geoms.finShaft}
                  color={CAD_PALETTE.hmiSlate}
                  position={[0, -0.038, 0]}
                  edges={false}
                />
                {idx === 1 && (
                  <TechnicalMesh
                    geometry={geoms.finHeaterBlock}
                    color={CAD_PALETTE.copperHeat}
                    position={[0, -0.016, 0.05]}
                  />
                )}
              </group>
            );
          })}
        </group>

        <SpecPin3D
          spec={SPEC_MAP['fin-seal-wheels']}
          lang={lang}
          position={[0.24 * flowSign, 0.84, 0.22]}
          selected={selectedSpecId === 'fin-seal-wheels'}
          visible={showSpecPins}
          onSelect={setSelectedSpecId}
        />
      </group>

      {/* ⑥ Rotary Dual-Jaw End-Seal Crimpers (+ Manual Handwheel) or Box-Motion Long-Dwell Head */}
      <group position={getOffset('rotary-crimpers')}>
        <TechnicalMesh
          geometry={geoms.crimperBridge}
          color={CAD_PALETTE.stainlessPolished}
          position={[U_CRIMPER * flowSign, 0.77, 0]}
        />

        {isBoxMotion ? (
          <>
            {/* Stationary Box-Motion End Posts anchored flush on crimperBridge (y=0.77) */}
            {[-0.102, 0.102].map((du) =>
              [-1, 1].map((side) => (
                <TechnicalMesh
                  key={`bm-post-${du}-${side}`}
                  geometry={geoms.boxEndPost}
                  color={CAD_PALETTE.stainlessPolished}
                  position={[
                    (U_CRIMPER + du) * flowSign,
                    0.77 + geoms.boxEndPostH * 0.5,
                    side * geoms.boxRodZ,
                  ]}
                  selected={selectedSpecId === 'rotary-crimpers'}
                  onSelect={selectHandler('rotary-crimpers')}
                />
              )),
            )}

            {/* 4 Horizontal Linear Stainless Guide Rods spanning between end posts */}
            {[geoms.boxLowerRodY, geoms.boxUpperRodY].map((ry) =>
              [-1, 1].map((side) => (
                <TechnicalMesh
                  key={`bm-rod-${ry}-${side}`}
                  geometry={geoms.boxGuideRod}
                  color={CAD_PALETTE.stainlessPolished}
                  position={[U_CRIMPER * flowSign, ry, side * geoms.boxRodZ]}
                  rotation={[0, 0, Math.PI / 2]}
                  edgeThreshold={EDGE_THRESHOLD.CURVED}
                />
              )),
            )}

            {/* Reciprocating 2-Axis Carriage riding along linear guide rods */}
            <group ref={boxCarriageRef} position={[U_CRIMPER * flowSign, 0, 0]}>
              {[-1, 1].map((side) => (
                <React.Fragment key={`bm-col-${side}`}>
                  <TechnicalMesh
                    geometry={geoms.boxVerticalColumn}
                    color={CAD_PALETTE.hmiSlate}
                    position={[
                      0,
                      (geoms.boxLowerRodY + geoms.boxUpperRodY) * 0.5,
                      side * geoms.boxRodZ,
                    ]}
                    selected={selectedSpecId === 'rotary-crimpers'}
                    onSelect={selectHandler('rotary-crimpers')}
                  />
                  {[geoms.boxLowerRodY, geoms.boxUpperRodY].map((ry) => (
                    <TechnicalMesh
                      key={`bm-blk-${side}-${ry}`}
                      geometry={geoms.boxBearingBlock}
                      color={CAD_PALETTE.frameBaseDark}
                      position={[0, ry, side * geoms.boxRodZ]}
                    />
                  ))}
                </React.Fragment>
              ))}

              {/* Upper Sealing Jaw Beam + Cutoff Knife */}
              <group ref={boxUpperJawRef} position={[0, packCenterY + 0.04, 0]}>
                <TechnicalMesh
                  geometry={geoms.boxCarrierBar}
                  color={CAD_PALETTE.stainlessPolished}
                  position={[0, 0.014, 0]}
                />
                <TechnicalMesh
                  geometry={geoms.boxJawBeam}
                  color={CAD_PALETTE.crimsonSeal}
                  selected={selectedSpecId === 'rotary-crimpers'}
                  onSelect={selectHandler('rotary-crimpers')}
                />
                <TechnicalMesh
                  geometry={geoms.boxCutoffKnife}
                  color="#0F172A"
                  position={[0, -0.011, 0]}
                  edges={false}
                />
              </group>

              {/* Lower Anvil Jaw Beam */}
              <group ref={boxLowerJawRef} position={[0, packCenterY - 0.04, 0]}>
                <TechnicalMesh
                  geometry={geoms.boxCarrierBar}
                  color={CAD_PALETTE.stainlessPolished}
                  position={[0, -0.014, 0]}
                />
                <TechnicalMesh
                  geometry={geoms.boxJawBeam}
                  color={CAD_PALETTE.crimsonSeal}
                  selected={selectedSpecId === 'rotary-crimpers'}
                  onSelect={selectHandler('rotary-crimpers')}
                />
              </group>
            </group>
          </>
        ) : (
          <>
            {[-1, 1].map((side) => (
              <TechnicalMesh
                key={side}
                geometry={geoms.crimperTower}
                color={CAD_PALETTE.stainlessPolished}
                position={[U_CRIMPER * flowSign, packCenterY, side * (prodW * 0.5 + 0.095)]}
                selected={selectedSpecId === 'rotary-crimpers'}
                onSelect={selectHandler('rotary-crimpers')}
              />
            ))}

            {/* Static Upper & Lower Shafts (no distracting cylinder spin) */}
            {[packCenterY + jawRadius, packCenterY - jawRadius].map((sy, idx) => (
              <TechnicalMesh
                key={`shaft-${idx}`}
                geometry={geoms.crimperShaft}
                color={CAD_PALETTE.stainlessPolished}
                position={[U_CRIMPER * flowSign, sy, 0]}
                rotation={[Math.PI / 2, 0, 0]}
                edgeThreshold={EDGE_THRESHOLD.CURVED}
              />
            ))}

            {/* Upper Dual-Jaw Head + Operator-Side Manual Maintenance Inching Handwheel */}
            <group
              ref={upperCrimperRef}
              position={[U_CRIMPER * flowSign, packCenterY + jawRadius, 0]}
            >
              <TechnicalMesh
                geometry={geoms.crimperHub}
                color={CAD_PALETTE.hmiSlate}
                rotation={[Math.PI / 2, 0, 0]}
                edges={false}
              />
              {[-1, 1].map((armDir) => (
                <group key={armDir}>
                  <TechnicalMesh
                    geometry={geoms.crimperArm}
                    color={CAD_PALETTE.frameBaseDark}
                    position={[0, armDir * geoms.jawArmLen * 0.5, 0]}
                  />
                  <TechnicalMesh
                    geometry={geoms.crimperHeaterTip}
                    color={CAD_PALETTE.crimsonSeal}
                    position={[0, armDir * (jawRadius - 0.009), 0]}
                    selected={selectedSpecId === 'rotary-crimpers'}
                    onSelect={selectHandler('rotary-crimpers')}
                  />
                  <TechnicalMesh
                    geometry={geoms.crimperKnife}
                    color="#0F172A"
                    position={[0, armDir * (jawRadius - 0.001), 0]}
                    edges={false}
                  />
                </group>
              ))}

              {/* Manual Maintenance Inching Handwheel (inside front polycarbonate guard) */}
              <group position={[0, 0, prodW * 0.5 + 0.128]}>
                <TechnicalMesh
                  geometry={geoms.inchingWheelHub}
                  color={CAD_PALETTE.hmiSlate}
                  rotation={[Math.PI / 2, 0, 0]}
                  edges={false}
                />
                <TechnicalMesh
                  geometry={geoms.inchingWheelRim}
                  color={CAD_PALETTE.stainlessPolished}
                  edges={false}
                />
                <TechnicalMesh
                  geometry={geoms.inchingWheelSpoke}
                  color={CAD_PALETTE.hmiSlate}
                  edges={false}
                />
                <TechnicalMesh
                  geometry={geoms.inchingWheelSpoke}
                  color={CAD_PALETTE.hmiSlate}
                  rotation={[0, 0, Math.PI / 2]}
                  edges={false}
                />
              </group>
            </group>

            {/* Lower Counter-Rotating Anvil Crimper Head */}
            <group
              ref={lowerCrimperRef}
              position={[U_CRIMPER * flowSign, packCenterY - jawRadius, 0]}
            >
              <TechnicalMesh
                geometry={geoms.crimperHub}
                color={CAD_PALETTE.hmiSlate}
                rotation={[Math.PI / 2, 0, 0]}
                edges={false}
              />
              {[-1, 1].map((armDir) => (
                <group key={armDir}>
                  <TechnicalMesh
                    geometry={geoms.crimperArm}
                    color={CAD_PALETTE.frameBaseDark}
                    position={[0, armDir * geoms.jawArmLen * 0.5, 0]}
                  />
                  <TechnicalMesh
                    geometry={geoms.crimperHeaterTip}
                    color={CAD_PALETTE.crimsonSeal}
                    position={[0, armDir * (jawRadius - 0.009), 0]}
                    selected={selectedSpecId === 'rotary-crimpers'}
                    onSelect={selectHandler('rotary-crimpers')}
                  />
                </group>
              ))}
            </group>
          </>
        )}

        <SpecPin3D
          spec={SPEC_MAP['rotary-crimpers']}
          lang={lang}
          position={[U_CRIMPER * flowSign, packCenterY + jawRadius + 0.14, 0.16]}
          selected={selectedSpecId === 'rotary-crimpers'}
          visible={showSpecPins}
          onSelect={setSelectedSpecId}
        />
      </group>

      {/* ⑦ Food-Blue Discharge Conveyor + Finished Pillow/Gusseted Packs */}
      <group position={getOffset('discharge-conveyor')}>
        {[-1, 1].map((side) => (
          <TechnicalMesh
            key={side}
            geometry={geoms.dischargeRail}
            color={CAD_PALETTE.stainlessPolished}
            position={[
              (U_DISCHARGE_START + U_DISCHARGE_END) * 0.5 * flowSign,
              DECK_HEIGHT_M - 0.044,
              side * railZ,
            ]}
            selected={selectedSpecId === 'discharge-conveyor'}
            onSelect={selectHandler('discharge-conveyor')}
          />
        ))}
        <TechnicalMesh
          geometry={geoms.dischargeBelt}
          color={CAD_PALETTE.beltFoodBlue}
          position={[
            (U_DISCHARGE_START + U_DISCHARGE_END) * 0.5 * flowSign,
            DECK_HEIGHT_M - 0.036,
            0,
          ]}
          selected={selectedSpecId === 'discharge-conveyor'}
          onSelect={selectHandler('discharge-conveyor')}
        />
        {[U_DISCHARGE_START + 0.03, U_DISCHARGE_END - 0.03].map((u, idx) => (
          <group key={idx} position={[u * flowSign, DECK_HEIGHT_M - 0.036, 0]}>
            <TechnicalMesh
              geometry={geoms.dischargeRoller}
              color={CAD_PALETTE.beltFoodBlue}
              rotation={[Math.PI / 2, 0, 0]}
              edgeThreshold={EDGE_THRESHOLD.CURVED}
            />
          </group>
        ))}

        {/* Finished Wrapped Packs Exiting Machine */}
        {Array.from({ length: MAX_VISIBLE_SLOTS }).map((_, idx) => (
          <group
            key={`pack-${idx}`}
            ref={(el) => {
              wrappedPackRefs.current[idx] = el;
            }}
          >
            <TechnicalMesh
              geometry={geoms.rawProduct}
              color={CAD_PALETTE.productBiscuit}
              edges={false}
            />
            <TechnicalMesh
              geometry={geoms.wrappedBody}
              color={CAD_PALETTE.productPack}
              opacity={Math.max(0.32, Math.min(0.95, filmAlpha + 0.25))}
              renderOrder={RENDER_ORDER.PACKAGING_FILM}
              onSelect={selectHandler('discharge-conveyor')}
            />
            {[-1, 1].map((endSign) => (
              <TechnicalMesh
                key={endSign}
                geometry={geoms.endSealFin}
                color={params.sealStyle === 'gusseted' ? '#0284C7' : CAD_PALETTE.filmSky}
                position={[endSign * (prodL * 0.5 + 0.015), -prodH * 0.1, 0]}
                opacity={Math.max(0.45, Math.min(0.98, filmAlpha + 0.35))}
                renderOrder={RENDER_ORDER.PACKAGING_FILM}
              />
            ))}
          </group>
        ))}

        <FlowArrow3D
          position={[1.55 * flowSign, DECK_HEIGHT_M + prodH + 0.14, 0]}
          flowSign={flowSign}
          color="#059669"
        />

        <SpecPin3D
          spec={SPEC_MAP['discharge-conveyor']}
          lang={lang}
          position={[1.48 * flowSign, DECK_HEIGHT_M + 0.22, railZ]}
          selected={selectedSpecId === 'discharge-conveyor'}
          visible={showSpecPins}
          onSelect={setSelectedSpecId}
        />
      </group>

      {/* ⑧ Hinged Gull-Wing Interlocked Safety Hood (u ∈ [+0.04, +0.84], swings open on gas struts!) */}
      <group position={getOffset('safety-guarding')}>
        {guardAlpha > 0.03 && (
          <group position={[0.44 * flowSign, 0, 0]}>
            {/* Stationary rear hinge bar */}
            <TechnicalMesh
              geometry={geoms.guardHingeBar}
              color={CAD_PALETTE.frameBaseDark}
              position={[0, hingeY, hingeZ]}
            />
            {/* Dual gas-spring struts visible inside rear frame */}
            {[-0.36, 0.36].map((du, idx) => (
              <TechnicalMesh
                key={`strut-${idx}`}
                geometry={geoms.guardGasStrut}
                color={CAD_PALETTE.hmiSlate}
                position={[du * flowSign, 1.2, hingeZ + 0.04]}
                rotation={[0.24, 0, 0]}
                edges={false}
              />
            ))}

            {/* Pivoting Gull-Wing Canopy & Front Door */}
            <group ref={gullWingHoodRef} position={[0, hingeY, hingeZ]}>
              <TechnicalMesh
                geometry={geoms.guardTopGlass}
                color={CAD_PALETTE.guardPolycarb}
                position={[0, 0, guardLocalCenterZ]}
                opacity={guardAlpha}
                renderOrder={RENDER_ORDER.SAFETY_GUARD}
                edges={false}
                onSelect={selectHandler('safety-guarding')}
              />
              <TechnicalMesh
                geometry={geoms.guardFrontGlass}
                color={CAD_PALETTE.guardPolycarb}
                position={[0, -0.225, guardLocalFrontZ]}
                opacity={guardAlpha}
                renderOrder={RENDER_ORDER.SAFETY_GUARD}
                edges={false}
                selected={selectedSpecId === 'safety-guarding'}
                onSelect={selectHandler('safety-guarding')}
              />
              {[-0.4, 0.4].map((du, idx) => (
                <TechnicalMesh
                  key={idx}
                  geometry={geoms.guardEndGlass}
                  color={CAD_PALETTE.guardPolycarb}
                  position={[du * flowSign, -0.225, guardLocalCenterZ]}
                  opacity={guardAlpha * 0.8}
                  renderOrder={RENDER_ORDER.SAFETY_GUARD}
                  edges={false}
                />
              ))}
              {[0, -0.45].map((dy, idx) => (
                <TechnicalMesh
                  key={idx}
                  geometry={geoms.guardFrameLong}
                  color={CAD_PALETTE.stainlessPolished}
                  position={[0, dy, guardLocalFrontZ]}
                  opacity={Math.min(1, guardAlpha + 0.55)}
                  renderOrder={RENDER_ORDER.SAFETY_GUARD}
                />
              ))}
              {[-0.4, 0, 0.4].map((du, idx) => (
                <TechnicalMesh
                  key={idx}
                  geometry={geoms.guardFramePost}
                  color={CAD_PALETTE.stainlessPolished}
                  position={[du * flowSign, -0.225, guardLocalFrontZ]}
                  opacity={Math.min(1, guardAlpha + 0.55)}
                  renderOrder={RENDER_ORDER.SAFETY_GUARD}
                />
              ))}
              <TechnicalMesh
                geometry={geoms.guardHandle}
                color={CAD_PALETTE.hmiSlate}
                position={[0, -0.38, guardLocalFrontZ + 0.026]}
                rotation={[0, 0, Math.PI / 2]}
                edges={false}
              />
            </group>
          </group>
        )}

        <SpecPin3D
          spec={SPEC_MAP['safety-guarding']}
          lang={lang}
          position={[0.44 * flowSign, 1.44, guardFrontZ]}
          selected={selectedSpecId === 'safety-guarding'}
          visible={showSpecPins}
          onSelect={setSelectedSpecId}
        />
      </group>

      {/* ⑨ 270° Swivel HMI Swing Arm & 3-Tier Andon Stack Light */}
      <group position={getOffset('hmi-arm')}>
        <TechnicalMesh
          geometry={geoms.hmiPost}
          color={CAD_PALETTE.stainlessPolished}
          position={[0.92 * flowSign, 1.5, -0.26]}
          edgeThreshold={EDGE_THRESHOLD.CURVED}
        />
        {/* Articulated swivel pivot around vertical post */}
        <group ref={hmiSwivelRef} position={[0.92 * flowSign, 1.62, -0.26]}>
          <TechnicalMesh
            geometry={geoms.hmiBoom}
            color={CAD_PALETTE.stainlessPolished}
            position={[0, 0, 0.29]}
            rotation={[Math.PI / 2, 0, 0]}
            edgeThreshold={EDGE_THRESHOLD.CURVED}
          />
          <TechnicalMesh
            geometry={geoms.hmiDrop}
            color={CAD_PALETTE.stainlessPolished}
            position={[0, -0.06, 0.58]}
            edgeThreshold={EDGE_THRESHOLD.CURVED}
          />
          <group position={[0, -0.15, 0.59]} rotation={[-0.18, 0, 0]}>
            <TechnicalMesh
              geometry={geoms.hmiHousing}
              color={CAD_PALETTE.hmiSlate}
              selected={selectedSpecId === 'hmi-arm'}
              onSelect={selectHandler('hmi-arm')}
            />
            <mesh
              geometry={geoms.hmiScreenPlane}
              position={[0, 0, 0.021]}
              onClick={(e) => {
                e.stopPropagation();
                setSelectedSpecId('hmi-arm');
              }}
            >
              <meshBasicMaterial map={hmiTexture} />
            </mesh>
          </group>
        </group>

        {/* 3-Tier LED Andon Stack Light */}
        <TechnicalMesh
          geometry={geoms.stackPole}
          color={CAD_PALETTE.stainlessPolished}
          position={[1.0 * flowSign, 1.5, -0.44]}
          edgeThreshold={EDGE_THRESHOLD.CURVED}
        />
        {[
          {
            y: 1.64,
            color: serviceAccessMode || derived.warnings.length > 0 ? '#94A3B8' : '#10B981',
          },
          {
            y: 1.685,
            color: serviceAccessMode || derived.warnings.length > 0 ? '#F59E0B' : '#94A3B8',
          },
          { y: 1.73, color: '#CBD5E1' },
        ].map((seg, i) => (
          <TechnicalMesh
            key={i}
            geometry={geoms.stackSegment}
            color={seg.color}
            position={[1.0 * flowSign, seg.y, -0.44]}
            edgeThreshold={EDGE_THRESHOLD.CURVED}
          />
        ))}

        <SpecPin3D
          spec={SPEC_MAP['hmi-arm']}
          lang={lang}
          position={[0.92 * flowSign, 1.72, 0.34]}
          selected={selectedSpecId === 'hmi-arm'}
          visible={showSpecPins}
          onSelect={setSelectedSpecId}
        />
      </group>

      {/* ⑩ Ergonomic Operator Mannequin (1.75 m) & Floor-Projected Accessibility Envelopes */}
      {showOperatorAccess && (
        <group name="FlowWrapperOperatorAccessibility">
          <OperatorMannequin3D
            handles={operatorHandles}
            position={[-1.28 * flowSign, 0, railZ + 0.48]}
            serviceMode={serviceAccessMode}
            onSelect={selectHandler(serviceAccessMode ? 'safety-guarding' : 'infeed-conveyor')}
          />

          {/* A1: Front-Left Infeed Manual Loading & Lug Quick-Release Zone */}
          <AccessibilityZoneFloor3D
            center={[-1.3 * flowSign, railZ + 0.56]}
            size={[1.36, 0.86]}
            code="A1"
            title={lang === 'zh' ? '进料放料与推指快拆' : 'INFEED & LUG ACCESS'}
            subtitle={
              lang === 'zh' ? '台面 0.90m · 通道 ≥0.90m' : '0.90m DECK · ≥0.90m AISLE'
            }
            tone="operator"
            onSelect={selectHandler('infeed-conveyor')}
          />

          {/* A2: Center Film Mandrel/Splicing & Gull-Wing Guard Changeover/Jam-Clear Zone */}
          <AccessibilityZoneFloor3D
            center={[0.1 * flowSign, railZ + 0.58]}
            size={[1.36, 0.9]}
            code="A2"
            title={lang === 'zh' ? '换卷接膜与护罩清障' : 'FILM SPLICE & HOOD CLEAR'}
            subtitle={
              lang === 'zh'
                ? '膜轴 1.44m · 开盖高 1.92m'
                : 'CHUCK 1.44m · OPEN H 1.92m'
            }
            tone="changeover"
            emphasized={serviceAccessMode}
            onSelect={selectHandler('safety-guarding')}
          />

          {/* A3: Front-Right 270° Swivel HMI & Discharge Belt QC / Quick-Slack Zone */}
          <AccessibilityZoneFloor3D
            center={[1.44 * flowSign, railZ + 0.56]}
            size={[1.24, 0.86]}
            code="A3"
            title={lang === 'zh' ? '旋转HMI与出料质检' : '270° HMI & PACK QC'}
            subtitle={
              lang === 'zh' ? '屏高 1.47m · 免工具松带' : 'HMI 1.47m · BELT RELEASE'
            }
            tone="operator"
            onSelect={selectHandler('hmi-arm')}
          />

          {/* M1: Rear Servo/Electrical Cabinet Door-Swing Keep-Out Zone (IEC 60204-1 >= 1.00 m) */}
          <AccessibilityZoneFloor3D
            center={[0.08 * flowSign, -1.14]}
            size={[2.12, 1.0]}
            code="M1"
            title={lang === 'zh' ? '后置电控柜开门检修禁区' : 'REAR CABINET SERVICE'}
            subtitle={
              lang === 'zh'
                ? '门幅 0.54m · 净空 ≥1.00m (IEC 60204)'
                : 'DOOR 0.54m · ≥1.00m IEC 60204'
            }
            tone="maintenance"
            facing="rear"
            emphasized={serviceAccessMode}
            onSelect={selectHandler('frame-cabinet')}
          />
        </group>
      )}

      {/* Standard 1u = 1m Line Coupling Ports */}
      {ports.map((port) => (
        <PortMarker3D key={port.id} port={port} lang={lang} visible={showPorts} />
      ))}
    </group>
  );
};

export default FlowWrapperScene;
