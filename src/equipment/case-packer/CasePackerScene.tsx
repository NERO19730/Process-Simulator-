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
  AccessibilityZoneFloor3D,
  OperatorMannequin3D,
  type OperatorPoseHandles,
} from '../../primitives3d/OperatorAccessibility3D';
import { createHmiFaceplateTexture } from '../../primitives3d/cadGeometry';
import {
  CASE_PACKER_DECK_M,
  getCasePackerPorts,
  type CasePackerParams,
} from './schema';
import { calculateCasePackerMetrics } from './formulas';
import { CASE_PACKER_SPECS } from './specs';

export interface CasePackerSceneProps {
  params: CasePackerParams;
}

const SPEC_MAP = Object.fromEntries(CASE_PACKER_SPECS.map((s) => [s.id, s]));

function smoothStep01(t: number): number {
  const c = Math.max(0, Math.min(1, t));
  return c * c * (3 - 2 * c);
}

export const CasePackerScene: React.FC<CasePackerSceneProps> = ({ params }) => {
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
  const caseAlpha = params.caseOpacity / 100;
  const isSideLoad = params.loadStyle === 'sideLoad';
  const isHotMelt = params.sealingType === 'hotMelt';

  const derived = useMemo(() => calculateCasePackerMetrics(params), [params]);
  const ports = useMemo(() => getCasePackerPorts(params), [params]);

  const frontGuardDoorRef = useRef<THREE.Group | null>(null);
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

  // Live procedural HMI texture
  const hmiTexture = useMemo(() => {
    if (serviceAccessMode) {
      const title = lang === 'zh' ? 'ACP-TS-300 · 检修开门' : 'ACP-TS-300 · STO ACCESS';
      return createHmiFaceplateTexture(title, 'SAFE STOP', '#F59E0B');
    }
    const modeTag = isSideLoad ? 'SIDE-LOAD' : 'TOP-LOAD';
    const sealTag = isHotMelt ? 'GLUE' : 'TAPE';
    const title = `ACP-TS-300 · ${modeTag} · ${sealTag}`;
    const readout = `${derived.effectiveCasesPerMin.toFixed(1)} CPM`;
    return createHmiFaceplateTexture(title, readout, '#F59E0B');
  }, [lang, isSideLoad, isHotMelt, derived.effectiveCasesPerMin, serviceAccessMode]);

  useEffect(() => {
    return () => {
      hmiTexture.dispose();
    };
  }, [hmiTexture]);

  // Physical dimensions in meters (1u = 1m) with minimum visual thickness
  const packL = Math.max(0.08, params.packLength / 1000);
  const packW = Math.max(0.04, params.packWidth / 1000);
  const packH = Math.max(0.016, params.packHeight / 1000);

  const arrayL = params.colsC * (packL + 0.004);
  const arrayW = params.rowsR * (packW + 0.004);
  const arrayH = params.layersL * (packH + 0.003);

  const wallT = 0.007;
  const caseL = arrayL + 0.024;
  const caseW = arrayW + 0.024;
  const caseH = arrayH + 0.024;

  // Station coordinates along flow axis u and lateral axis z
  const uCollation = -0.62;
  const uLoadCase = 0.18;
  const zInfeed = isSideLoad ? -0.26 : 0.0;
  const zCaseLine = isSideLoad ? 0.24 : 0.0;
  const magZ = isSideLoad ? 0.78 : -0.78;

  // Local C x R x L pack offsets centered at (0, 0, 0)
  const packMatrixOffsets = useMemo(() => {
    const list: Array<[number, number, number]> = [];
    const stepX = packL + 0.004;
    const stepZ = packW + 0.004;
    const stepY = packH + 0.003;
    for (let l = 0; l < params.layersL; l++) {
      for (let r = 0; r < params.rowsR; r++) {
        for (let c = 0; c < params.colsC; c++) {
          list.push([
            (c - (params.colsC - 1) / 2) * stepX,
            (l - (params.layersL - 1) / 2) * stepY,
            (r - (params.rowsR - 1) / 2) * stepZ,
          ]);
        }
      }
    }
    return list;
  }, [params.colsC, params.rowsR, params.layersL, packL, packW, packH]);

  // Animation refs (mutated purely in useFrame per Guardrail #8)
  const infeedStreamRefs = useRef<Array<THREE.Group | null>>([]);
  const collationSlotRefs = useRef<Array<THREE.Group | null>>([]);
  const movingPackBatchRef = useRef<THREE.Group | null>(null);
  const gantryCarriageRef = useRef<THREE.Group | null>(null);
  const gantryZHeadRef = useRef<THREE.Group | null>(null);
  const gantryRodRef = useRef<THREE.Mesh | null>(null);
  const sidePusherHeadRef = useRef<THREE.Group | null>(null);
  const erectorArmRef = useRef<THREE.Group | null>(null);
  const kickerArmRef = useRef<THREE.Group | null>(null);

  const activeCartonGroupRef = useRef<THREE.Group | null>(null);
  const cartonLoadedPacksRef = useRef<THREE.Group | null>(null);

  // Top-Load flaps (4 top flaps)
  const topFlapMinorLeadRef = useRef<THREE.Group | null>(null);
  const topFlapMinorTrailRef = useRef<THREE.Group | null>(null);
  const topFlapMajorFrontRef = useRef<THREE.Group | null>(null);
  const topFlapMajorBackRef = useRef<THREE.Group | null>(null);

  // Side-Load flaps (4 side flaps around the -Z open mouth!)
  const sideFlapMinorLeadRef = useRef<THREE.Group | null>(null);
  const sideFlapMinorTrailRef = useRef<THREE.Group | null>(null);
  const sideFlapMajorTopRef = useRef<THREE.Group | null>(null);
  const sideFlapMajorBotRef = useRef<THREE.Group | null>(null);

  const dischargeCaseRefs = useRef<Array<THREE.Group | null>>([]);

  const geoms = useMemo(() => {
    const topMinorLen = Math.min(caseL * 0.46, caseW * 0.48);
    const topMajorLen = caseW * 0.5;
    const sideMinorLen = Math.min(caseL * 0.46, caseH * 0.48);
    const sideMajorLen = caseH * 0.5;

    const funnelLenZ = Math.max(0.08, (zCaseLine - caseW * 0.5) - (zInfeed + arrayW * 0.5) + 0.04);

    // Insulated heated hose from floor-mounted Nordson melter unit (u=1.18, z=-0.92) to applicator manifold
    const hotMeltHoseCurve = new THREE.CatmullRomCurve3([
      new THREE.Vector3(1.18 * flowSign, 0.745, -0.92),
      new THREE.Vector3(1.18 * flowSign, CASE_PACKER_DECK_M + caseH + 0.34, -0.72),
      new THREE.Vector3(0.92 * flowSign, CASE_PACKER_DECK_M + caseH + 0.28, -0.32 + zCaseLine * 0.5),
      new THREE.Vector3(0.92 * flowSign, CASE_PACKER_DECK_M + caseH + 0.15, zCaseLine),
    ]);
    const hotMeltHose = new THREE.TubeGeometry(hotMeltHoseCurve, 28, 0.018, 10, false);

    return {
      // 1. Welded Portal Frame & External Rear Cabinet (z = -0.84, ZERO post clash!)
      portalPost: new THREE.BoxGeometry(0.085, 2.04, 0.085),
      portalBeamX: new THREE.BoxGeometry(3.65, 0.09, 0.085),
      portalBeamZ: new THREE.BoxGeometry(0.085, 0.09, 1.32),
      controlCabinet: new THREE.BoxGeometry(1.16, 1.34, 0.34),
      cabinetPlinth: new THREE.BoxGeometry(1.1, 0.11, 0.28),
      footDisc: new THREE.CylinderGeometry(0.068, 0.075, 0.024, 16),
      convLeg: new THREE.CylinderGeometry(0.026, 0.026, CASE_PACKER_DECK_M - 0.088, 14),

      // 2. Pack Infeed & Collation Station
      infeedConveyor: new THREE.BoxGeometry(1.52, 0.072, Math.max(0.28, arrayW + 0.12)),
      collationPlate: new THREE.BoxGeometry(arrayL + 0.12, 0.032, arrayW + 0.12),
      unitPack: new THREE.BoxGeometry(packL, packH, packW),

      // 3. Blank Magazine & Articulated Dual-Cup Vacuum Erector
      magazineRack: new THREE.BoxGeometry(caseL + 0.24, 0.045, 0.46),
      magazineLeg: new THREE.CylinderGeometry(0.026, 0.026, 1.02, 14),
      magazineCrossBar: new THREE.BoxGeometry(Math.max(0.32, caseL * 0.72), 0.036, 0.036),
      blankStack: new THREE.BoxGeometry(caseL + caseW * 0.85, 0.14, Math.max(0.26, caseH + 0.12)),
      erectorHub: new THREE.CylinderGeometry(0.032, 0.032, 0.2, 16),
      erectorArm: new THREE.BoxGeometry(0.036, 0.3, 0.036),
      erectorTBar: new THREE.BoxGeometry(0.22, 0.03, 0.03),

      // RSC Panels
      cartonBottom: new THREE.BoxGeometry(caseL, wallT, caseW),
      cartonWallLong: new THREE.BoxGeometry(caseL, caseH, wallT),
      cartonWallShort: new THREE.BoxGeometry(wallT, caseH, caseW),
      topFlapMinor: new THREE.BoxGeometry(topMinorLen, wallT, caseW - 0.004),
      topFlapMajor: new THREE.BoxGeometry(caseL - 0.004, wallT, topMajorLen),
      sideFlapMinor: new THREE.BoxGeometry(sideMinorLen, caseH - 0.004, wallT),
      sideFlapMajor: new THREE.BoxGeometry(caseL - 0.004, sideMajorLen, wallT),

      // 4A. Top-Load Gantry with Telescoping Vertical Z-Slide (never pokes above beam!)
      gantryRail: new THREE.BoxGeometry(1.86, 0.075, 0.095),
      gantryHanger: new THREE.BoxGeometry(0.065, 0.18, 0.085),
      gantryCrossBeam: new THREE.BoxGeometry(0.065, 0.065, 1.24),
      gantryCarriage: new THREE.BoxGeometry(0.24, 0.11, 0.38),
      gantrySleeve: new THREE.BoxGeometry(0.09, 0.42, 0.09),
      gantryChromeRod: new THREE.CylinderGeometry(0.024, 0.024, 1.0, 16),
      vacuumPlaten: new THREE.BoxGeometry(arrayL + 0.03, 0.034, arrayW + 0.03),
      suctionCup: new THREE.CylinderGeometry(0.016, 0.024, 0.026, 12),

      // 4B. Side-Load Horizontal Servo Pusher & 4-Sided Guiding Funnel Horn
      pusherRailBase: new THREE.BoxGeometry(arrayL + 0.26, 0.065, 0.62),
      pusherGuideRod: new THREE.CylinderGeometry(0.016, 0.016, 0.56, 12),
      pusherPlate: new THREE.BoxGeometry(Math.max(0.14, arrayL * 0.96), Math.max(0.06, arrayH * 0.92), 0.024),
      pusherPushRod: new THREE.CylinderGeometry(0.02, 0.02, 0.46, 14),
      funnelTopBot: new THREE.BoxGeometry(caseL + 0.02, 0.01, funnelLenZ),
      funnelSide: new THREE.BoxGeometry(0.01, caseH + 0.01, funnelLenZ),

      // 5. Taper Arch, Crossbridge, Side Traction Belts, Plow Bars, Kicker Arm & Tape/Hot-Melt Sealer
      taperArch: new THREE.BoxGeometry(0.38, caseH + 0.3, 0.065),
      archCrossbridge: new THREE.BoxGeometry(0.38, 0.055, caseW + 0.24),
      sideBeltBody: new THREE.BoxGeometry(0.56, 0.095, 0.036),
      sideBeltRoller: new THREE.CylinderGeometry(0.026, 0.026, 0.098, 12),
      plowGuideBar: new THREE.CylinderGeometry(0.011, 0.011, 0.36, 10),
      plowBracket: new THREE.BoxGeometry(0.04, 0.028, 0.065),
      kickerArmBar: new THREE.BoxGeometry(0.028, 0.18, 0.028),
      kickerTipRoller: new THREE.BoxGeometry(0.024, 0.024, 0.11),
      tapeHead: new THREE.BoxGeometry(0.32, 0.14, 0.12),
      tapeRoll: new THREE.CylinderGeometry(0.075, 0.075, 0.048, 20),
      glueManifold: new THREE.BoxGeometry(0.24, 0.09, 0.14),
      glueRiser: new THREE.BoxGeometry(0.08, 0.11, 0.08),
      glueNozzleTip: new THREE.CylinderGeometry(0.014, 0.008, 0.05, 10),
      compHoldDownBar: new THREE.BoxGeometry(0.3, 0.036, Math.max(0.14, caseW * 0.72)),
      compRiser: new THREE.BoxGeometry(0.055, 0.22, 0.055),
      melterPlinth: new THREE.BoxGeometry(0.44, 0.1, 0.36),
      melterCabinet: new THREE.BoxGeometry(0.4, 0.62, 0.32),
      melterLid: new THREE.BoxGeometry(0.3, 0.05, 0.24),
      hotMeltHose,

      // 6. Discharge Roller Conveyor
      dischargeFrame: new THREE.BoxGeometry(1.56, 0.072, Math.max(0.42, caseW + 0.16)),
      rollerTube: new THREE.CylinderGeometry(0.023, 0.023, Math.max(0.38, caseW + 0.12), 14),
      sealedCartonBox: new THREE.BoxGeometry(caseL, caseH, caseW),
      sealingTapeStrip: new THREE.BoxGeometry(caseL + 0.01, 0.006, 0.052),
      glueSeamStrip: new THREE.BoxGeometry(caseL + 0.008, 0.005, 0.008),

      // 7. Framed Safety Doors (flush to outer portal face z = ±0.64)
      safetyPanelFront: new THREE.BoxGeometry(3.48, 1.06, 0.012),
      safetyPanelTop: new THREE.BoxGeometry(3.48, 0.012, 1.24),

      // 8. HMI Pendant & Andon Tower
      hmiArmTube: new THREE.CylinderGeometry(0.02, 0.02, 0.46, 14),
      hmiBox: new THREE.BoxGeometry(0.36, 0.25, 0.042),
      hmiScreenPlane: new THREE.PlaneGeometry(0.31, 0.2),
      andonPole: new THREE.CylinderGeometry(0.012, 0.012, 0.26, 12),
      andonSeg: new THREE.CylinderGeometry(0.026, 0.026, 0.046, 16),

      topMinorLen,
      topMajorLen,
      sideMinorLen,
      sideMajorLen,
    };
  }, [packL, packW, packH, arrayL, arrayW, arrayH, caseL, caseW, caseH, zInfeed, zCaseLine, flowSign]);

  useEffect(() => {
    return () => {
      Object.values(geoms).forEach((v) => {
        if (v instanceof THREE.BufferGeometry) {
          v.dispose();
        }
      });
    };
  }, [geoms]);

  useFrame((_, delta) => {
    const dt = Math.min(delta, 0.05);
    const targetOpen = serviceAccessMode ? 1 : 0;
    accessOpenBlendRef.current += (targetOpen - accessOpenBlendRef.current) * Math.min(1, dt * 7);
    const openT = accessOpenBlendRef.current;

    const tSec = serviceAccessMode ? 0.52 / Math.max(0.05, derived.effectiveCasesPerMin / 60) : simClock.time;
    const casesPerSec = derived.effectiveCasesPerMin / 60;
    const caseCycles = tSec * casesPerSec;
    const frac = ((caseCycles % 1) + 1) % 1;

    // 1. Incoming single-file packs
    const packCycles = tSec * (derived.effectivePacksPerMin / 60);
    const packFrac = ((packCycles % 1) + 1) % 1;
    const streamPitch = packL + 0.06;
    for (let i = 0; i < 8; i++) {
      const grp = infeedStreamRefs.current[i];
      if (!grp) continue;
      const u = uCollation - arrayL * 0.5 - 0.16 - (i - packFrac) * streamPitch;
      const vis = u >= -2.14 && u <= uCollation - arrayL * 0.5 - 0.04;
      grp.visible = vis;
      if (vis) {
        grp.position.set(u * flowSign, CASE_PACKER_DECK_M + packH * 0.5 + 0.004, zInfeed);
      }
    }

    // 2. Dynamic C x R x L collation accumulation
    const totalSlots = packMatrixOffsets.length;
    const fillRatio = frac < 0.32 ? frac / 0.32 : frac < 0.35 ? 1 : 0;
    for (let idx = 0; idx < collationSlotRefs.current.length; idx++) {
      const slot = collationSlotRefs.current[idx];
      if (!slot) continue;
      if (idx >= totalSlots) {
        slot.visible = false;
        continue;
      }
      slot.visible = fillRatio >= (idx + 0.3) / totalSlots;
    }

    // 3. Vacuum erector arm gentle stroke
    if (erectorArmRef.current) {
      const dir = isSideLoad ? -1 : 1;
      erectorArmRef.current.rotation.x = dir * (0.28 + Math.sin(frac * Math.PI * 2) * 0.35);
    }

    // 3b. Minor-flap kicker arm synchronized with minor-flap folding phase [0.62, 0.76]
    if (kickerArmRef.current) {
      const kickPulse =
        frac >= 0.62 && frac <= 0.76 ? Math.sin(((frac - 0.62) / 0.14) * Math.PI) : 0;
      kickerArmRef.current.rotation.z = kickPulse * 0.65 * flowSign;
    }

    const batch = movingPackBatchRef.current;
    const loadedPacks = cartonLoadedPacksRef.current;
    const activeCarton = activeCartonGroupRef.current;

    if (!isSideLoad) {
      // TOP-LOAD 2-Axis Gantry with Telescoping Z-Rod (clears open top flaps!)
      const hoverY = Math.min(0.68, Math.max(0.42, caseH + 0.28));
      const railY = 1.88;
      let gantryU = uCollation;
      let batchCenterY = CASE_PACKER_DECK_M + hoverY;
      let carryingBatch = false;

      if (frac < 0.24) {
        gantryU = uCollation;
        batchCenterY = CASE_PACKER_DECK_M + hoverY;
      } else if (frac < 0.32) {
        const s = smoothStep01((frac - 0.24) / 0.08);
        gantryU = uCollation;
        batchCenterY = CASE_PACKER_DECK_M + hoverY * (1 - s) + (arrayH * 0.5 + 0.02) * s;
      } else if (frac < 0.48) {
        const s = smoothStep01((frac - 0.32) / 0.16);
        gantryU = uCollation + (uLoadCase - uCollation) * s;
        batchCenterY = CASE_PACKER_DECK_M + (arrayH * 0.5 + 0.02) * (1 - s) + hoverY * s;
        carryingBatch = true;
      } else if (frac < 0.58) {
        const s = smoothStep01((frac - 0.48) / 0.1);
        gantryU = uLoadCase;
        batchCenterY = CASE_PACKER_DECK_M + hoverY * (1 - s) + (arrayH * 0.5 + wallT + 0.008) * s;
        carryingBatch = true;
      } else if (frac < 0.76) {
        const s = smoothStep01((frac - 0.58) / 0.18);
        gantryU = uLoadCase + (uCollation - uLoadCase) * s;
        batchCenterY = CASE_PACKER_DECK_M + (arrayH * 0.5 + wallT + 0.04) * (1 - s) + hoverY * s;
      } else {
        gantryU = uCollation;
        batchCenterY = CASE_PACKER_DECK_M + hoverY;
      }

      const platenY = batchCenterY + arrayH * 0.5 + 0.022;
      if (gantryCarriageRef.current) gantryCarriageRef.current.position.x = gantryU * flowSign;
      if (gantryZHeadRef.current) gantryZHeadRef.current.position.y = platenY;
      if (gantryRodRef.current) {
        const rodLen = Math.max(0.08, railY - 0.05 - platenY);
        gantryRodRef.current.position.y = (railY - 0.05 + platenY) * 0.5;
        gantryRodRef.current.scale.set(1, rodLen, 1);
      }

      if (batch) {
        batch.visible = carryingBatch;
        if (carryingBatch) batch.position.set(gantryU * flowSign, batchCenterY, zCaseLine);
      }
      if (loadedPacks) loadedPacks.visible = frac >= 0.58;

      // Top-Load 4 Top Flaps Fold Sequence
      const minorFold = frac < 0.62 ? 0 : frac > 0.75 ? 1 : smoothStep01((frac - 0.62) / 0.13);
      const majorFold = frac < 0.73 ? 0 : frac > 0.87 ? 1 : smoothStep01((frac - 0.73) / 0.14);
      const flare = 1.9;
      if (topFlapMinorLeadRef.current) topFlapMinorLeadRef.current.rotation.z = -(1 - minorFold) * flare * flowSign;
      if (topFlapMinorTrailRef.current) topFlapMinorTrailRef.current.rotation.z = (1 - minorFold) * flare * flowSign;
      if (topFlapMajorFrontRef.current) topFlapMajorFrontRef.current.rotation.x = (1 - majorFold) * flare;
      if (topFlapMajorBackRef.current) topFlapMajorBackRef.current.rotation.x = -(1 - majorFold) * flare;
    } else {
      // SIDE-LOAD Horizontal Servo Pusher through 4-Sided Funnel Horn into OPEN -Z Mouth!
      const pusherHomeZ = zInfeed - arrayW * 0.5 - 0.06;
      const pusherEndZ = zCaseLine - arrayW * 0.5 - 0.015;
      let pusherZ = pusherHomeZ;
      let batchU = uCollation;
      let batchZ = zInfeed;
      let carryingBatch = false;

      if (frac >= 0.32 && frac < 0.42) {
        const s = smoothStep01((frac - 0.32) / 0.1);
        batchU = uCollation + (uLoadCase - uCollation) * s;
        batchZ = zInfeed;
        carryingBatch = true;
      } else if (frac >= 0.42 && frac < 0.62) {
        const s = smoothStep01((frac - 0.42) / 0.2);
        batchU = uLoadCase;
        batchZ = zInfeed + (zCaseLine - zInfeed) * s;
        pusherZ = batchZ - arrayW * 0.5 - 0.015;
        carryingBatch = true;
      } else if (frac >= 0.62 && frac < 0.78) {
        const s = smoothStep01((frac - 0.62) / 0.16);
        pusherZ = pusherEndZ + (pusherHomeZ - pusherEndZ) * s;
      }

      if (sidePusherHeadRef.current) {
        sidePusherHeadRef.current.position.set(
          uLoadCase * flowSign,
          CASE_PACKER_DECK_M + arrayH * 0.5 + wallT + 0.008,
          pusherZ,
        );
      }
      if (batch) {
        batch.visible = carryingBatch;
        if (carryingBatch) {
          batch.position.set(
            batchU * flowSign,
            CASE_PACKER_DECK_M + arrayH * 0.5 + wallT + 0.008,
            batchZ,
          );
        }
      }
      if (loadedPacks) loadedPacks.visible = frac >= 0.62;

      // Side-Load 4 Side Flaps around -Z Open Mouth fold shut sequentially after pusher retracts!
      const minorFold = frac < 0.65 ? 0 : frac > 0.76 ? 1 : smoothStep01((frac - 0.65) / 0.11);
      const majorFold = frac < 0.74 ? 0 : frac > 0.87 ? 1 : smoothStep01((frac - 0.74) / 0.13);
      const flare = 1.65;
      if (sideFlapMinorLeadRef.current) sideFlapMinorLeadRef.current.rotation.y = (1 - minorFold) * flare * flowSign;
      if (sideFlapMinorTrailRef.current) sideFlapMinorTrailRef.current.rotation.y = -(1 - minorFold) * flare * flowSign;
      if (sideFlapMajorTopRef.current) sideFlapMajorTopRef.current.rotation.x = -(1 - majorFold) * flare;
      if (sideFlapMajorBotRef.current) sideFlapMajorBotRef.current.rotation.x = (1 - majorFold) * flare;
    }

    // Active carton slides out along discharge rollers
    if (activeCarton) {
      const exitShift = frac > 0.88 ? smoothStep01((frac - 0.88) / 0.12) * (caseL + 0.24) : 0;
      activeCarton.position.set((uLoadCase + exitShift) * flowSign, CASE_PACKER_DECK_M + 0.004, zCaseLine);
    }

    // Discharging sealed cases
    const casePitch = Math.max(0.46, caseL + 0.24);
    for (let i = 0; i < 4; i++) {
      const dCase = dischargeCaseRefs.current[i];
      if (!dCase) continue;
      const u = uLoadCase + (i + 1 + frac) * casePitch;
      const vis = u >= uLoadCase + casePitch * 0.92 && u <= 2.12;
      dCase.visible = vis;
      if (vis) {
        dCase.position.set(u * flowSign, CASE_PACKER_DECK_M + caseH * 0.5 + 0.006, zCaseLine);
      }
    }

    // Counterbalanced vertical safety guard door lifts open (+0.62 m) in serviceAccessMode
    if (frontGuardDoorRef.current) {
      frontGuardDoorRef.current.position.y = openT * 0.62;
    }

    // Operator interaction between HMI Pendant (u = -1.52) and Carton Blank Magazine / Loading Bay
    if (showOperatorAccess && opRootRef.current) {
      const liveTime = simClock.time;
      if (serviceAccessMode) {
        opRootRef.current.position.set(0.18 * flowSign, 0, isSideLoad ? 1.32 : 1.08);
        opRootRef.current.rotation.y = Math.PI;
        if (opTorsoRef.current) opTorsoRef.current.rotation.x = 0.1;
        if (opArmLRef.current) opArmLRef.current.rotation.set(-0.68, 0, -0.08);
        if (opForearmLRef.current) opForearmLRef.current.rotation.set(-0.56, 0, 0);
        if (opArmRRef.current) opArmRRef.current.rotation.set(-0.68, 0, 0.08);
        if (opForearmRRef.current) opForearmRRef.current.rotation.set(-0.56, 0, 0);
        if (opLegLRef.current) opLegLRef.current.rotation.x = 0;
        if (opLegRRef.current) opLegRRef.current.rotation.x = 0;
      } else {
        const period = 16;
        const p = ((liveTime % period) + period) % period / period;
        const uA = -1.52;
        const uB = isSideLoad ? uLoadCase : 0.85;
        const zA = 1.18;
        const zB = isSideLoad ? 1.32 : 1.12;

        let uOp = uA;
        let zOp = zA;
        let rotY = Math.PI;
        let walking = false;

        if (p < 0.35) {
          uOp = uA;
          zOp = zA;
        } else if (p < 0.5) {
          const s = smoothStep01((p - 0.35) / 0.15);
          uOp = uA + (uB - uA) * s;
          zOp = zA + (zB - zA) * s;
          rotY = Math.atan2((uB - uA) * flowSign, zB - zA - 0.15);
          walking = true;
        } else if (p < 0.85) {
          uOp = uB;
          zOp = zB;
        } else {
          const s = smoothStep01((p - 0.85) / 0.15);
          uOp = uB + (uA - uB) * s;
          zOp = zB + (zA - zB) * s;
          rotY = Math.atan2((uA - uB) * flowSign, zA - zB - 0.15);
          walking = true;
        }

        opRootRef.current.position.set(uOp * flowSign, 0, zOp);
        opRootRef.current.rotation.y = rotY;

        if (walking) {
          const stride = Math.sin(liveTime * 6.2) * 0.34;
          if (opTorsoRef.current) opTorsoRef.current.rotation.x = 0.04;
          if (opLegLRef.current) opLegLRef.current.rotation.x = stride;
          if (opLegRRef.current) opLegRRef.current.rotation.x = -stride;
          if (opArmLRef.current) opArmLRef.current.rotation.set(-stride * 0.6, 0, 0);
          if (opForearmLRef.current) opForearmLRef.current.rotation.set(-0.22, 0, 0);
          if (opArmRRef.current) opArmRRef.current.rotation.set(stride * 0.6, 0, 0);
          if (opForearmRRef.current) opForearmRRef.current.rotation.set(-0.22, 0, 0);
        } else if (p < 0.35) {
          // HMI check
          if (opTorsoRef.current) opTorsoRef.current.rotation.x = 0.02;
          if (opLegLRef.current) opLegLRef.current.rotation.x = 0;
          if (opLegRRef.current) opLegRRef.current.rotation.x = 0;
          if (opArmRRef.current) opArmRRef.current.rotation.set(-0.88, 0, 0.05);
          if (opForearmRRef.current) opForearmRRef.current.rotation.set(-0.46, 0, 0);
          if (opArmLRef.current) opArmLRef.current.rotation.set(-0.2, 0, -0.05);
          if (opForearmLRef.current) opForearmLRef.current.rotation.set(-0.32, 0, 0);
        } else {
          // Loading carton blanks into 1.06 m inclined magazine / checking taper
          const loadMotion = Math.sin(liveTime * 2.5) * 0.08;
          if (opTorsoRef.current) opTorsoRef.current.rotation.x = 0.09;
          if (opLegLRef.current) opLegLRef.current.rotation.x = 0;
          if (opLegRRef.current) opLegRRef.current.rotation.x = 0;
          if (opArmLRef.current) opArmLRef.current.rotation.set(-0.62 + loadMotion, 0, -0.06);
          if (opForearmLRef.current) opForearmLRef.current.rotation.set(-0.56, 0, 0);
          if (opArmRRef.current) opArmRRef.current.rotation.set(-0.62 + loadMotion, 0, 0.06);
          if (opForearmRRef.current) opForearmRRef.current.rotation.set(-0.56, 0, 0);
        }
      }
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
    <group name="CasePackerAssembly">
      {/* ① Welded Portal Frame & External Motion Control Cabinet */}
      <group position={getOffset('portal-frame')}>
        {/* Rear frame keeps 3 posts; front (+Z) keeps 2 end posts for unobstructed loading bay & zero magazine clash */}
        {[-1.78, 0.0, 1.78].map((u, i) => (
          <group key={`rear-${i}`} position={[u * flowSign, 0, -0.62]}>
            <TechnicalMesh
              geometry={geoms.portalPost}
              color={CAD_PALETTE.frameSteel}
              position={[0, 1.044, 0]}
              selected={selectedSpecId === 'portal-frame'}
              onSelect={selectHandler('portal-frame')}
            />
            <TechnicalMesh
              geometry={geoms.footDisc}
              color={CAD_PALETTE.frameBaseDark}
              position={[0, 0.012, 0]}
              edgeThreshold={EDGE_THRESHOLD.CURVED}
            />
          </group>
        ))}
        {[-1.78, 1.78].map((u, i) => (
          <group key={`front-${i}`} position={[u * flowSign, 0, 0.62]}>
            <TechnicalMesh
              geometry={geoms.portalPost}
              color={CAD_PALETTE.frameSteel}
              position={[0, 1.044, 0]}
              selected={selectedSpecId === 'portal-frame'}
              onSelect={selectHandler('portal-frame')}
            />
            <TechnicalMesh
              geometry={geoms.footDisc}
              color={CAD_PALETTE.frameBaseDark}
              position={[0, 0.012, 0]}
              edgeThreshold={EDGE_THRESHOLD.CURVED}
            />
          </group>
        ))}
        {[-0.62, 0.62].map((z, idx) => (
          <TechnicalMesh
            key={idx}
            geometry={geoms.portalBeamX}
            color={CAD_PALETTE.frameSteel}
            position={[0, 2.06, z]}
            selected={selectedSpecId === 'portal-frame'}
            onSelect={selectHandler('portal-frame')}
          />
        ))}
        {[-1.78, 0.0, 1.78].map((u, idx) => (
          <TechnicalMesh
            key={idx}
            geometry={geoms.portalBeamZ}
            color={CAD_PALETTE.frameSteel}
            position={[u * flowSign, 2.06, 0]}
          />
        ))}

        {/* External Rear Cabinet seated on plinth reaching y = 0 (zero intersection with portal posts!) */}
        <TechnicalMesh
          geometry={geoms.controlCabinet}
          color={CAD_PALETTE.frameSteel}
          position={[-1.25 * flowSign, 0.78, -0.84]}
          selected={selectedSpecId === 'portal-frame'}
          onSelect={selectHandler('portal-frame')}
        />
        <TechnicalMesh
          geometry={geoms.cabinetPlinth}
          color={CAD_PALETTE.frameBaseDark}
          position={[-1.25 * flowSign, 0.055, -0.84]}
        />

        <SpecPin3D
          spec={SPEC_MAP['portal-frame']}
          lang={lang}
          position={[-1.25 * flowSign, 1.56, -0.84]}
          selected={selectedSpecId === 'portal-frame'}
          visible={showSpecPins}
          onSelect={setSelectedSpecId}
        />
      </group>

      {/* ② Smart Belt Infeed & C×R×L Collation Pocket */}
      <group position={getOffset('collation-infeed')}>
        <TechnicalMesh
          geometry={geoms.infeedConveyor}
          color={CAD_PALETTE.beltSlateBlue}
          position={[-1.4 * flowSign, CASE_PACKER_DECK_M - 0.036, zInfeed]}
          selected={selectedSpecId === 'collation-infeed'}
          onSelect={selectHandler('collation-infeed')}
        />
        {[-1.96, -1.04].map((u, i) =>
          [-1, 1].map((side, j) => (
            <group
              key={`in-leg-${i}-${j}`}
              position={[u * flowSign, 0, zInfeed + side * Math.max(0.11, arrayW * 0.5 + 0.03)]}
            >
              <TechnicalMesh
                geometry={geoms.convLeg}
                color={CAD_PALETTE.stainlessPolished}
                position={[0, (CASE_PACKER_DECK_M - 0.088) * 0.5 + 0.024, 0]}
                edgeThreshold={EDGE_THRESHOLD.CURVED}
              />
              <TechnicalMesh
                geometry={geoms.footDisc}
                color={CAD_PALETTE.frameBaseDark}
                position={[0, 0.012, 0]}
                edgeThreshold={EDGE_THRESHOLD.CURVED}
              />
            </group>
          )),
        )}
        <TechnicalMesh
          geometry={geoms.collationPlate}
          color={CAD_PALETTE.stainlessPolished}
          position={[uCollation * flowSign, CASE_PACKER_DECK_M - 0.015, zInfeed]}
          selected={selectedSpecId === 'collation-infeed'}
          onSelect={selectHandler('collation-infeed')}
        />

        {Array.from({ length: 8 }).map((_, idx) => (
          <group
            key={`stream-${idx}`}
            ref={(el) => {
              infeedStreamRefs.current[idx] = el;
            }}
          >
            <TechnicalMesh geometry={geoms.unitPack} color={CAD_PALETTE.productPack} />
          </group>
        ))}

        <group position={[uCollation * flowSign, CASE_PACKER_DECK_M + arrayH * 0.5 + 0.008, zInfeed]}>
          {packMatrixOffsets.map((pos, idx) => (
            <group
              key={`slot-${idx}`}
              ref={(el) => {
                collationSlotRefs.current[idx] = el;
              }}
              position={[pos[0] * flowSign, pos[1], pos[2]]}
            >
              <TechnicalMesh
                geometry={geoms.unitPack}
                color={CAD_PALETTE.productPack}
                onSelect={selectHandler('collation-infeed')}
              />
            </group>
          ))}
        </group>

        <FlowArrow3D position={[-1.55 * flowSign, CASE_PACKER_DECK_M + 0.16, zInfeed]} flowSign={flowSign} color="#0284C7" />

        <SpecPin3D
          spec={SPEC_MAP['collation-infeed']}
          lang={lang}
          position={[uCollation * flowSign, CASE_PACKER_DECK_M + arrayH + 0.22, zInfeed + 0.16]}
          selected={selectedSpecId === 'collation-infeed'}
          visible={showSpecPins}
          onSelect={setSelectedSpecId}
        />
      </group>

      {/* ③ Blank Magazine, Articulated Erector & Active RSC Carton (True Top-Open vs Side-Open!) */}
      <group position={getOffset('blank-magazine')}>
        <TechnicalMesh
          geometry={geoms.magazineRack}
          color={CAD_PALETTE.stainlessPolished}
          position={[uLoadCase * flowSign, 1.06, magZ]}
          rotation={[isSideLoad ? -0.32 : 0.32, 0, 0]}
          selected={selectedSpecId === 'blank-magazine'}
          onSelect={selectHandler('blank-magazine')}
        />
        {/* Dual tubular support legs + leveling feet reaching y = 0.000 under tilted magazine rack */}
        {[-1, 1].map((side) => (
          <group
            key={`mag-leg-${side}`}
            position={[(uLoadCase + side * Math.max(0.16, caseL * 0.36)) * flowSign, 0, magZ]}
          >
            <TechnicalMesh
              geometry={geoms.magazineLeg}
              color={CAD_PALETTE.stainlessPolished}
              position={[0, 0.534, 0]}
              edgeThreshold={EDGE_THRESHOLD.CURVED}
            />
            <TechnicalMesh
              geometry={geoms.footDisc}
              color={CAD_PALETTE.frameBaseDark}
              position={[0, 0.012, 0]}
              edgeThreshold={EDGE_THRESHOLD.CURVED}
            />
          </group>
        ))}
        <TechnicalMesh
          geometry={geoms.magazineCrossBar}
          color={CAD_PALETTE.stainlessPolished}
          position={[uLoadCase * flowSign, 0.34, magZ]}
        />
        <TechnicalMesh
          geometry={geoms.blankStack}
          color={CAD_PALETTE.cartonKraft}
          position={[uLoadCase * flowSign, 1.15, magZ]}
          rotation={[isSideLoad ? -0.32 : 0.32, 0, 0]}
        />
        <group ref={erectorArmRef} position={[uLoadCase * flowSign, 0.96, isSideLoad ? 0.56 : -0.46]}>
          <TechnicalMesh
            geometry={geoms.erectorHub}
            color={CAD_PALETTE.hmiSlate}
            rotation={[0, 0, Math.PI / 2]}
            edgeThreshold={EDGE_THRESHOLD.CURVED}
          />
          <TechnicalMesh geometry={geoms.erectorArm} color={CAD_PALETTE.copperHeat} position={[0, 0.14, 0]} />
          <TechnicalMesh geometry={geoms.erectorTBar} color={CAD_PALETTE.stainlessPolished} position={[0, 0.29, 0]} />
          {[-0.08, 0.08].map((dx, i) => (
            <TechnicalMesh
              key={i}
              geometry={geoms.suctionCup}
              color={CAD_PALETTE.hmiSlate}
              position={[dx, 0.29, isSideLoad ? 0.024 : -0.024]}
              rotation={[isSideLoad ? Math.PI / 2 : -Math.PI / 2, 0, 0]}
              edgeThreshold={EDGE_THRESHOLD.CURVED}
            />
          ))}
        </group>

        {/* Active RSC Carton */}
        <group
          ref={activeCartonGroupRef}
          position={[uLoadCase * flowSign, CASE_PACKER_DECK_M + 0.004, zCaseLine]}
        >
          {/* Common Bottom, Left, Right walls */}
          <TechnicalMesh
            geometry={geoms.cartonBottom}
            color={CAD_PALETTE.cartonKraft}
            position={[0, wallT * 0.5, 0]}
            opacity={caseAlpha}
            renderOrder={RENDER_ORDER.PACKAGING_CARTON}
            onSelect={selectHandler('blank-magazine')}
          />
          {[-1, 1].map((s) => (
            <TechnicalMesh
              key={`sw-${s}`}
              geometry={geoms.cartonWallShort}
              color={CAD_PALETTE.cartonKraft}
              position={[s * (caseL * 0.5 - wallT * 0.5), caseH * 0.5, 0]}
              opacity={caseAlpha}
              renderOrder={RENDER_ORDER.PACKAGING_CARTON}
              onSelect={selectHandler('blank-magazine')}
            />
          ))}

          {!isSideLoad ? (
            <>
              {/* TOP-LOAD: solid front/back walls + 4 top flaps around +Y mouth */}
              {[-1, 1].map((s) => (
                <TechnicalMesh
                  key={`lw-${s}`}
                  geometry={geoms.cartonWallLong}
                  color={CAD_PALETTE.cartonKraft}
                  position={[0, caseH * 0.5, s * (caseW * 0.5 - wallT * 0.5)]}
                  opacity={caseAlpha}
                  renderOrder={RENDER_ORDER.PACKAGING_CARTON}
                />
              ))}
              <group ref={topFlapMinorLeadRef} position={[caseL * 0.5 * flowSign, caseH, 0]}>
                <TechnicalMesh
                  geometry={geoms.topFlapMinor}
                  color={CAD_PALETTE.cartonKraftLight}
                  position={[-geoms.topMinorLen * 0.5 * flowSign, 0, 0]}
                  opacity={caseAlpha}
                  renderOrder={RENDER_ORDER.PACKAGING_CARTON}
                />
              </group>
              <group ref={topFlapMinorTrailRef} position={[-caseL * 0.5 * flowSign, caseH, 0]}>
                <TechnicalMesh
                  geometry={geoms.topFlapMinor}
                  color={CAD_PALETTE.cartonKraftLight}
                  position={[geoms.topMinorLen * 0.5 * flowSign, 0, 0]}
                  opacity={caseAlpha}
                  renderOrder={RENDER_ORDER.PACKAGING_CARTON}
                />
              </group>
              <group ref={topFlapMajorFrontRef} position={[0, caseH, caseW * 0.5]}>
                <TechnicalMesh
                  geometry={geoms.topFlapMajor}
                  color={CAD_PALETTE.cartonKraftLight}
                  position={[0, 0.003, -geoms.topMajorLen * 0.5]}
                  opacity={caseAlpha}
                  renderOrder={RENDER_ORDER.PACKAGING_CARTON}
                />
              </group>
              <group ref={topFlapMajorBackRef} position={[0, caseH, -caseW * 0.5]}>
                <TechnicalMesh
                  geometry={geoms.topFlapMajor}
                  color={CAD_PALETTE.cartonKraftLight}
                  position={[0, 0.003, geoms.topMajorLen * 0.5]}
                  opacity={caseAlpha}
                  renderOrder={RENDER_ORDER.PACKAGING_CARTON}
                />
              </group>
            </>
          ) : (
            <>
              {/* SIDE-LOAD: solid TOP + solid +Z back wall, WIDE OPEN -Z mouth facing pusher + 4 hinged side flaps! */}
              <TechnicalMesh
                geometry={geoms.cartonBottom}
                color={CAD_PALETTE.cartonKraft}
                position={[0, caseH - wallT * 0.5, 0]}
                opacity={caseAlpha}
                renderOrder={RENDER_ORDER.PACKAGING_CARTON}
              />
              <TechnicalMesh
                geometry={geoms.cartonWallLong}
                color={CAD_PALETTE.cartonKraft}
                position={[0, caseH * 0.5, caseW * 0.5 - wallT * 0.5]}
                opacity={caseAlpha}
                renderOrder={RENDER_ORDER.PACKAGING_CARTON}
              />
              {/* 4 Flaps hinged around -Z mouth edges */}
              <group ref={sideFlapMinorLeadRef} position={[caseL * 0.5 * flowSign, caseH * 0.5, -caseW * 0.5]}>
                <TechnicalMesh
                  geometry={geoms.sideFlapMinor}
                  color={CAD_PALETTE.cartonKraftLight}
                  position={[-geoms.sideMinorLen * 0.5 * flowSign, 0, 0]}
                  opacity={caseAlpha}
                  renderOrder={RENDER_ORDER.PACKAGING_CARTON}
                />
              </group>
              <group ref={sideFlapMinorTrailRef} position={[-caseL * 0.5 * flowSign, caseH * 0.5, -caseW * 0.5]}>
                <TechnicalMesh
                  geometry={geoms.sideFlapMinor}
                  color={CAD_PALETTE.cartonKraftLight}
                  position={[geoms.sideMinorLen * 0.5 * flowSign, 0, 0]}
                  opacity={caseAlpha}
                  renderOrder={RENDER_ORDER.PACKAGING_CARTON}
                />
              </group>
              <group ref={sideFlapMajorTopRef} position={[0, caseH, -caseW * 0.5]}>
                <TechnicalMesh
                  geometry={geoms.sideFlapMajor}
                  color={CAD_PALETTE.cartonKraftLight}
                  position={[0, -geoms.sideMajorLen * 0.5, -0.002]}
                  opacity={caseAlpha}
                  renderOrder={RENDER_ORDER.PACKAGING_CARTON}
                />
              </group>
              <group ref={sideFlapMajorBotRef} position={[0, 0, -caseW * 0.5]}>
                <TechnicalMesh
                  geometry={geoms.sideFlapMajor}
                  color={CAD_PALETTE.cartonKraftLight}
                  position={[0, geoms.sideMajorLen * 0.5, -0.002]}
                  opacity={caseAlpha}
                  renderOrder={RENDER_ORDER.PACKAGING_CARTON}
                />
              </group>
            </>
          )}

          <group ref={cartonLoadedPacksRef} position={[0, arrayH * 0.5 + wallT + 0.004, 0]}>
            {packMatrixOffsets.map((pos, idx) => (
              <TechnicalMesh
                key={`in-carton-${idx}`}
                geometry={geoms.unitPack}
                color={CAD_PALETTE.productPack}
                position={[pos[0] * flowSign, pos[1], pos[2]]}
              />
            ))}
          </group>
        </group>

        <SpecPin3D
          spec={SPEC_MAP['blank-magazine']}
          lang={lang}
          position={[uLoadCase * flowSign, 1.35, magZ]}
          selected={selectedSpecId === 'blank-magazine'}
          visible={showSpecPins}
          onSelect={setSelectedSpecId}
        />
      </group>

      {/* ④ Configurable Loader: Telescoping Top-Load Gantry OR Side-Load Funnel Pusher */}
      <group position={getOffset('loading-actuator')}>
        <group ref={movingPackBatchRef}>
          {packMatrixOffsets.map((pos, idx) => (
            <TechnicalMesh
              key={`transit-${idx}`}
              geometry={geoms.unitPack}
              color={CAD_PALETTE.productPack}
              position={[pos[0] * flowSign, pos[1], pos[2]]}
              onSelect={selectHandler('loading-actuator')}
            />
          ))}
        </group>

        {!isSideLoad ? (
          <>
            <TechnicalMesh
              geometry={geoms.gantryRail}
              color={CAD_PALETTE.stainlessPolished}
              position={[-0.22 * flowSign, 1.88, 0]}
              selected={selectedSpecId === 'loading-actuator'}
              onSelect={selectHandler('loading-actuator')}
            />
            {[-1.06, 0.62].map((u, idx) => (
              <React.Fragment key={`gantry-mount-${idx}`}>
                <TechnicalMesh
                  geometry={geoms.gantryHanger}
                  color={CAD_PALETTE.frameBaseDark}
                  position={[u * flowSign, 1.97, 0]}
                />
                <TechnicalMesh
                  geometry={geoms.gantryCrossBeam}
                  color={CAD_PALETTE.frameSteel}
                  position={[u * flowSign, 2.06, 0]}
                />
              </React.Fragment>
            ))}
            <group ref={gantryCarriageRef} position={[uCollation * flowSign, 0, 0]}>
              <TechnicalMesh
                geometry={geoms.gantryCarriage}
                color={CAD_PALETTE.copperHeat}
                position={[0, 1.88, 0]}
                selected={selectedSpecId === 'loading-actuator'}
                onSelect={selectHandler('loading-actuator')}
              />
              {/* Stationary upper sleeve inside carriage (never pokes above portal beam!) */}
              <TechnicalMesh
                geometry={geoms.gantrySleeve}
                color={CAD_PALETTE.hmiSlate}
                position={[0, 1.67, 0]}
              />
              {/* Telescoping Chrome Rod scaled cleanly from carriage to platen */}
              <mesh
                ref={gantryRodRef}
                geometry={geoms.gantryChromeRod}
                position={[0, 1.6, 0]}
              >
                <meshStandardMaterial color="#94A3B8" roughness={0.35} metalness={0.5} />
              </mesh>
              <group ref={gantryZHeadRef} position={[0, CASE_PACKER_DECK_M + 0.5, 0]}>
                <TechnicalMesh
                  geometry={geoms.vacuumPlaten}
                  color={CAD_PALETTE.copperHeat}
                  selected={selectedSpecId === 'loading-actuator'}
                  onSelect={selectHandler('loading-actuator')}
                />
                {[-0.32, 0.32].map((fx, i) =>
                  [-0.3, 0.3].map((fz, j) => (
                    <TechnicalMesh
                      key={`${i}-${j}`}
                      geometry={geoms.suctionCup}
                      color={CAD_PALETTE.hmiSlate}
                      position={[arrayL * fx, -0.024, arrayW * fz]}
                      edgeThreshold={EDGE_THRESHOLD.CURVED}
                    />
                  )),
                )}
              </group>
            </group>
          </>
        ) : (
          <>
            {/* Side-Load Horizontal Pusher & 4-Sided Guiding Funnel Horn */}
            <TechnicalMesh
              geometry={geoms.pusherRailBase}
              color={CAD_PALETTE.stainlessPolished}
              position={[uLoadCase * flowSign, CASE_PACKER_DECK_M - 0.036, -0.52]}
              selected={selectedSpecId === 'loading-actuator'}
              onSelect={selectHandler('loading-actuator')}
            />
            {[-arrayL * 0.36, arrayL * 0.36].map((dx, i) => (
              <TechnicalMesh
                key={i}
                geometry={geoms.pusherGuideRod}
                color={CAD_PALETTE.stainlessPolished}
                position={[(uLoadCase + dx) * flowSign, CASE_PACKER_DECK_M + 0.015, -0.58]}
                rotation={[Math.PI / 2, 0, 0]}
                edgeThreshold={EDGE_THRESHOLD.CURVED}
              />
            ))}

            {/* 4-Sided Stainless Guiding Funnel Horn leading directly into OPEN -Z carton mouth */}
            <group position={[uLoadCase * flowSign, CASE_PACKER_DECK_M + wallT, (zInfeed + arrayW * 0.5 + zCaseLine - caseW * 0.5) * 0.5]}>
              <TechnicalMesh geometry={geoms.funnelTopBot} color={CAD_PALETTE.stainlessPolished} position={[0, caseH, 0]} />
              <TechnicalMesh geometry={geoms.funnelTopBot} color={CAD_PALETTE.stainlessPolished} position={[0, 0, 0]} />
              {[-1, 1].map((s) => (
                <TechnicalMesh
                  key={s}
                  geometry={geoms.funnelSide}
                  color={CAD_PALETTE.stainlessPolished}
                  position={[s * (caseL * 0.5), caseH * 0.5, 0]}
                />
              ))}
            </group>

            <group
              ref={sidePusherHeadRef}
              position={[uLoadCase * flowSign, CASE_PACKER_DECK_M + arrayH * 0.5 + wallT + 0.008, zInfeed - arrayW * 0.5 - 0.06]}
            >
              <TechnicalMesh
                geometry={geoms.pusherPlate}
                color={CAD_PALETTE.copperHeat}
                selected={selectedSpecId === 'loading-actuator'}
                onSelect={selectHandler('loading-actuator')}
              />
              <TechnicalMesh
                geometry={geoms.pusherPushRod}
                color={CAD_PALETTE.stainlessPolished}
                position={[0, 0, -0.24]}
                rotation={[Math.PI / 2, 0, 0]}
                edgeThreshold={EDGE_THRESHOLD.CURVED}
              />
            </group>
          </>
        )}

        <SpecPin3D
          spec={SPEC_MAP['loading-actuator']}
          lang={lang}
          position={[
            (isSideLoad ? uLoadCase : -0.22) * flowSign,
            isSideLoad ? CASE_PACKER_DECK_M + arrayH + 0.25 : 1.98,
            isSideLoad ? -0.34 : 0.16,
          ]}
          selected={selectedSpecId === 'loading-actuator'}
          visible={showSpecPins}
          onSelect={setSelectedSpecId}
        />
      </group>

      {/* ⑤ Arch Crossbridge, Side Traction Belts, Plow Rails, Kicker Arm & Tape / Hot-Melt Sealer */}
      <group position={getOffset('flap-folder-sealer')}>
        {[-1, 1].map((side) => (
          <group key={side}>
            <TechnicalMesh
              geometry={geoms.taperArch}
              color={CAD_PALETTE.stainlessPolished}
              position={[0.98 * flowSign, CASE_PACKER_DECK_M + (caseH + 0.26) * 0.5, zCaseLine + side * (caseW * 0.5 + 0.09)]}
              selected={selectedSpecId === 'flap-folder-sealer'}
              onSelect={selectHandler('flap-folder-sealer')}
            />
            {/* Twin Side-Drive Case Traction Belts + Mounting Bracket + End Rollers */}
            <TechnicalMesh
              geometry={geoms.sideBeltBody}
              color={CAD_PALETTE.beltSlateBlue}
              position={[
                0.98 * flowSign,
                CASE_PACKER_DECK_M + Math.min(0.14, caseH * 0.42),
                zCaseLine + side * (caseW * 0.5 + 0.032),
              ]}
              selected={selectedSpecId === 'flap-folder-sealer'}
              onSelect={selectHandler('flap-folder-sealer')}
            />
            <TechnicalMesh
              geometry={geoms.plowBracket}
              color={CAD_PALETTE.frameBaseDark}
              position={[
                0.98 * flowSign,
                CASE_PACKER_DECK_M + Math.min(0.14, caseH * 0.42),
                zCaseLine + side * (caseW * 0.5 + 0.062),
              ]}
            />
            {[-0.28, 0.28].map((du, rIdx) => (
              <TechnicalMesh
                key={rIdx}
                geometry={geoms.sideBeltRoller}
                color={CAD_PALETTE.stainlessPolished}
                position={[
                  (0.98 + du) * flowSign,
                  CASE_PACKER_DECK_M + Math.min(0.14, caseH * 0.42),
                  zCaseLine + side * (caseW * 0.5 + 0.032),
                ]}
                edgeThreshold={EDGE_THRESHOLD.CURVED}
              />
            ))}
            {/* Stainless Major-Flap Plow Guide Bar + Anchor Bracket to Pillar */}
            <TechnicalMesh
              geometry={geoms.plowGuideBar}
              color={CAD_PALETTE.stainlessPolished}
              position={[0.8 * flowSign, CASE_PACKER_DECK_M + caseH + 0.025, zCaseLine + side * (caseW * 0.5 + 0.045)]}
              rotation={[0, 0, Math.PI / 2]}
              edges={false}
            />
            <TechnicalMesh
              geometry={geoms.plowBracket}
              color={CAD_PALETTE.frameBaseDark}
              position={[0.86 * flowSign, CASE_PACKER_DECK_M + caseH + 0.025, zCaseLine + side * (caseW * 0.5 + 0.065)]}
            />
          </group>
        ))}

        {/* Rigid Top Arch Crossbridge Beam connecting both pillars */}
        <TechnicalMesh
          geometry={geoms.archCrossbridge}
          color={CAD_PALETTE.stainlessPolished}
          position={[0.98 * flowSign, CASE_PACKER_DECK_M + caseH + 0.28, zCaseLine]}
          selected={selectedSpecId === 'flap-folder-sealer'}
          onSelect={selectHandler('flap-folder-sealer')}
        />

        {/* Animated Minor-Flap Kicker Arm anchored on upstream face of crossbridge */}
        <group
          ref={kickerArmRef}
          position={[0.78 * flowSign, CASE_PACKER_DECK_M + caseH + 0.26, zCaseLine]}
        >
          <TechnicalMesh
            geometry={geoms.kickerArmBar}
            color={CAD_PALETTE.copperHeat}
            position={[0, -0.09, 0]}
          />
          <TechnicalMesh
            geometry={geoms.kickerTipRoller}
            color={CAD_PALETTE.hmiSlate}
            position={[0, -0.18, 0]}
          />
        </group>

        {!isHotMelt ? (
          <>
            <TechnicalMesh
              geometry={geoms.glueRiser}
              color={CAD_PALETTE.frameBaseDark}
              position={[0.98 * flowSign, CASE_PACKER_DECK_M + caseH + 0.21, zCaseLine]}
            />
            <TechnicalMesh
              geometry={geoms.tapeHead}
              color={CAD_PALETTE.crimsonSeal}
              position={[0.98 * flowSign, CASE_PACKER_DECK_M + caseH + 0.12, zCaseLine]}
              selected={selectedSpecId === 'flap-folder-sealer'}
              onSelect={selectHandler('flap-folder-sealer')}
            />
            <TechnicalMesh
              geometry={geoms.tapeRoll}
              color={CAD_PALETTE.productBiscuit}
              position={[0.98 * flowSign, CASE_PACKER_DECK_M + caseH + 0.23, zCaseLine + 0.085]}
              rotation={[Math.PI / 2, 0, 0]}
              edgeThreshold={EDGE_THRESHOLD.CURVED}
            />
          </>
        ) : (
          <>
            {/* Heated Hot-Melt Applicator Manifold + Twin Brass Nozzles */}
            <TechnicalMesh
              geometry={geoms.glueRiser}
              color={CAD_PALETTE.frameBaseDark}
              position={[0.92 * flowSign, CASE_PACKER_DECK_M + caseH + 0.2, zCaseLine]}
            />
            <group position={[0.92 * flowSign, CASE_PACKER_DECK_M + caseH + 0.12, zCaseLine]}>
              <TechnicalMesh
                geometry={geoms.glueManifold}
                color={CAD_PALETTE.crimsonSeal}
                selected={selectedSpecId === 'flap-folder-sealer'}
                onSelect={selectHandler('flap-folder-sealer')}
              />
              {[-0.036, 0.036].map((dz, nIdx) => (
                <TechnicalMesh
                  key={nIdx}
                  geometry={geoms.glueNozzleTip}
                  color={CAD_PALETTE.lugAmber}
                  position={[0, -0.06, dz]}
                  edgeThreshold={EDGE_THRESHOLD.CURVED}
                />
              ))}
            </group>
            {/* Top Flap Compression Hold-Down Bar */}
            <TechnicalMesh
              geometry={geoms.compRiser}
              color={CAD_PALETTE.frameBaseDark}
              position={[1.1 * flowSign, CASE_PACKER_DECK_M + caseH + 0.145, zCaseLine]}
            />
            <TechnicalMesh
              geometry={geoms.compHoldDownBar}
              color={CAD_PALETTE.copperHeat}
              position={[1.1 * flowSign, CASE_PACKER_DECK_M + caseH + 0.035, zCaseLine]}
              selected={selectedSpecId === 'flap-folder-sealer'}
              onSelect={selectHandler('flap-folder-sealer')}
            />
            {/* Floor-Grounded Nordson-Style Hot-Melt Melter Unit + Heated Supply Hose */}
            <group position={[1.18 * flowSign, 0, -0.92]}>
              <TechnicalMesh
                geometry={geoms.melterPlinth}
                color={CAD_PALETTE.frameBaseDark}
                position={[0, 0.05, 0]}
              />
              <TechnicalMesh
                geometry={geoms.melterCabinet}
                color={CAD_PALETTE.hmiSlate}
                position={[0, 0.41, 0]}
                selected={selectedSpecId === 'flap-folder-sealer'}
                onSelect={selectHandler('flap-folder-sealer')}
              />
              <TechnicalMesh
                geometry={geoms.melterLid}
                color={CAD_PALETTE.lugAmber}
                position={[0, 0.745, 0]}
              />
            </group>
            <TechnicalMesh geometry={geoms.hotMeltHose} color={CAD_PALETTE.crimsonSeal} edges={false} />
          </>
        )}

        <SpecPin3D
          spec={SPEC_MAP['flap-folder-sealer']}
          lang={lang}
          position={[0.98 * flowSign, CASE_PACKER_DECK_M + caseH + 0.4, zCaseLine + 0.1]}
          selected={selectedSpecId === 'flap-folder-sealer'}
          visible={showSpecPins}
          onSelect={setSelectedSpecId}
        />
      </group>

      {/* ⑥ Stainless Roller Case Discharge + Sealed Cartons */}
      <group position={getOffset('case-discharge')}>
        <TechnicalMesh
          geometry={geoms.dischargeFrame}
          color={CAD_PALETTE.beltFoodBlue}
          position={[1.4 * flowSign, CASE_PACKER_DECK_M - 0.042, zCaseLine]}
          selected={selectedSpecId === 'case-discharge'}
          onSelect={selectHandler('case-discharge')}
        />
        {[0.88, 1.98].map((u, i) =>
          [-1, 1].map((side, j) => (
            <group
              key={`out-leg-${i}-${j}`}
              position={[u * flowSign, 0, zCaseLine + side * Math.max(0.16, caseW * 0.5 + 0.03)]}
            >
              <TechnicalMesh
                geometry={geoms.convLeg}
                color={CAD_PALETTE.stainlessPolished}
                position={[0, (CASE_PACKER_DECK_M - 0.088) * 0.5 + 0.024, 0]}
                edgeThreshold={EDGE_THRESHOLD.CURVED}
              />
              <TechnicalMesh
                geometry={geoms.footDisc}
                color={CAD_PALETTE.frameBaseDark}
                position={[0, 0.012, 0]}
                edgeThreshold={EDGE_THRESHOLD.CURVED}
              />
            </group>
          )),
        )}
        {Array.from({ length: 12 }).map((_, idx) => (
          <TechnicalMesh
            key={idx}
            geometry={geoms.rollerTube}
            color={CAD_PALETTE.stainlessPolished}
            position={[(0.68 + idx * 0.13) * flowSign, CASE_PACKER_DECK_M - 0.022, zCaseLine]}
            rotation={[Math.PI / 2, 0, 0]}
            edgeThreshold={EDGE_THRESHOLD.CURVED}
          />
        ))}

        {Array.from({ length: 4 }).map((_, cIdx) => (
          <group
            key={`out-case-${cIdx}`}
            ref={(el) => {
              dischargeCaseRefs.current[cIdx] = el;
            }}
          >
            {packMatrixOffsets.map((pos, pIdx) => (
              <TechnicalMesh
                key={pIdx}
                geometry={geoms.unitPack}
                color={CAD_PALETTE.productPack}
                position={[pos[0] * flowSign, pos[1], pos[2]]}
                edges={false}
              />
            ))}
            <TechnicalMesh
              geometry={geoms.sealedCartonBox}
              color={CAD_PALETTE.cartonKraft}
              opacity={caseAlpha}
              renderOrder={RENDER_ORDER.PACKAGING_CARTON}
              onSelect={selectHandler('case-discharge')}
            />
            {!isHotMelt ? (
              <TechnicalMesh
                geometry={geoms.sealingTapeStrip}
                color={CAD_PALETTE.productBiscuit}
                position={[0, caseH * 0.5 + 0.003, 0]}
                edges={false}
              />
            ) : (
              <TechnicalMesh
                geometry={geoms.glueSeamStrip}
                color="#92400E"
                position={[0, caseH * 0.5 + 0.0025, 0]}
                edges={false}
              />
            )}
          </group>
        ))}

        <FlowArrow3D position={[1.65 * flowSign, CASE_PACKER_DECK_M + caseH + 0.14, zCaseLine]} flowSign={flowSign} color="#059669" />

        <SpecPin3D
          spec={SPEC_MAP['case-discharge']}
          lang={lang}
          position={[1.55 * flowSign, CASE_PACKER_DECK_M + 0.3, zCaseLine + 0.2]}
          selected={selectedSpecId === 'case-discharge'}
          visible={showSpecPins}
          onSelect={setSelectedSpecId}
        />
      </group>

      {/* ⑦ Framed Polycarbonate Safety Enclosure (vertical counterbalanced guard lifts in Service Mode!) */}
      <group position={getOffset('safety-enclosure')}>
        {guardAlpha > 0.03 && (
          <>
            <group ref={frontGuardDoorRef}>
              <TechnicalMesh
                geometry={geoms.safetyPanelFront}
                color={CAD_PALETTE.guardPolycarb}
                position={[0, 1.46, 0.64]}
                opacity={guardAlpha}
                renderOrder={RENDER_ORDER.SAFETY_GUARD}
                edges={false}
                selected={selectedSpecId === 'safety-enclosure'}
                onSelect={selectHandler('safety-enclosure')}
              />
            </group>
            <TechnicalMesh
              geometry={geoms.safetyPanelTop}
              color={CAD_PALETTE.guardPolycarb}
              position={[0, 2.02, 0]}
              opacity={guardAlpha * 0.75}
              renderOrder={RENDER_ORDER.SAFETY_GUARD}
              edges={false}
            />
          </>
        )}

        <SpecPin3D
          spec={SPEC_MAP['safety-enclosure']}
          lang={lang}
          position={[0, 1.56, 0.65]}
          selected={selectedSpecId === 'safety-enclosure'}
          visible={showSpecPins}
          onSelect={setSelectedSpecId}
        />
      </group>

      {/* ⑧ Swivel HMI Pendant (outside front-left post) & 3-Tier Andon Beacon */}
      <group position={getOffset('hmi-beacon')}>
        <TechnicalMesh
          geometry={geoms.hmiArmTube}
          color={CAD_PALETTE.stainlessPolished}
          position={[-1.56 * flowSign, 1.52, 0.68]}
          edgeThreshold={EDGE_THRESHOLD.CURVED}
        />
        <group position={[-1.56 * flowSign, 1.36, 0.78]} rotation={[-0.16, 0, 0]}>
          <TechnicalMesh
            geometry={geoms.hmiBox}
            color={CAD_PALETTE.hmiSlate}
            selected={selectedSpecId === 'hmi-beacon'}
            onSelect={selectHandler('hmi-beacon')}
          />
          <mesh
            geometry={geoms.hmiScreenPlane}
            position={[0, 0, 0.023]}
            onClick={(e) => {
              e.stopPropagation();
              setSelectedSpecId('hmi-beacon');
            }}
          >
            <meshBasicMaterial map={hmiTexture} />
          </mesh>
        </group>

        <TechnicalMesh
          geometry={geoms.andonPole}
          color={CAD_PALETTE.stainlessPolished}
          position={[0, 2.22, 0.62]}
          edgeThreshold={EDGE_THRESHOLD.CURVED}
        />
        {[
          {
            y: 2.35,
            color: serviceAccessMode || derived.warnings.length > 0 ? '#94A3B8' : '#10B981',
          },
          {
            y: 2.4,
            color: serviceAccessMode || derived.warnings.length > 0 ? '#F59E0B' : '#94A3B8',
          },
          { y: 2.45, color: '#CBD5E1' },
        ].map((seg, i) => (
          <TechnicalMesh
            key={i}
            geometry={geoms.andonSeg}
            color={seg.color}
            position={[0, seg.y, 0.62]}
            edgeThreshold={EDGE_THRESHOLD.CURVED}
          />
        ))}

        <SpecPin3D
          spec={SPEC_MAP['hmi-beacon']}
          lang={lang}
          position={[-1.56 * flowSign, 1.62, 0.78]}
          selected={selectedSpecId === 'hmi-beacon'}
          visible={showSpecPins}
          onSelect={setSelectedSpecId}
        />
      </group>

      {/* ⑨ Ergonomic Operator Mannequin (1.75 m) & Floor-Projected Accessibility Envelopes */}
      {showOperatorAccess && (
        <group name="CasePackerOperatorAccessibility">
          <OperatorMannequin3D
            handles={operatorHandles}
            position={[-1.52 * flowSign, 0, 1.18]}
            serviceMode={serviceAccessMode}
            onSelect={selectHandler(serviceAccessMode ? 'safety-enclosure' : 'blank-magazine')}
          />

          <AccessibilityZoneFloor3D
            center={[uLoadCase * flowSign, isSideLoad ? 1.38 : -1.38]}
            size={[1.36, 0.86]}
            code="A1"
            title={lang === 'zh' ? '倾斜纸板仓人工补箱' : 'BLANK MAGAZINE REFILL'}
            subtitle={
              lang === 'zh' ? '补箱高 1.06m · 通道 ≥0.95m' : '1.06m LOAD · ≥0.95m AISLE'
            }
            tone="changeover"
            facing={isSideLoad ? 'front' : 'rear'}
            emphasized={serviceAccessMode}
            onSelect={selectHandler('blank-magazine')}
          />

          <AccessibilityZoneFloor3D
            center={[-1.08 * flowSign, 1.18]}
            size={[1.56, 0.86]}
            code="A2"
            title={lang === 'zh' ? '旋转HMI与前护罩清障' : 'HMI & GUARD ACCESS'}
            subtitle={
              lang === 'zh' ? '屏高 1.36m · 升降联锁门' : 'HMI 1.36m · LIFT GUARD'
            }
            tone="operator"
            onSelect={selectHandler('hmi-beacon')}
          />

          <AccessibilityZoneFloor3D
            center={[-1.25 * flowSign, -1.54]}
            size={[1.48, 1.0]}
            code="M1"
            title={lang === 'zh' ? '后置运动控制柜检修' : 'REAR CABINET SERVICE'}
            subtitle={
              lang === 'zh' ? '净空 ≥1.00m (IEC 60204)' : '≥1.00m IEC 60204-1'
            }
            tone="maintenance"
            facing="rear"
            emphasized={serviceAccessMode}
            onSelect={selectHandler('portal-frame')}
          />
        </group>
      )}

      {/* Standard 1u = 1m Coupling Ports */}
      {ports.map((port) => (
        <PortMarker3D key={port.id} port={port} lang={lang} visible={showPorts} />
      ))}
    </group>
  );
};

export default CasePackerScene;
