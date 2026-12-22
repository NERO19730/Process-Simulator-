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
  const selectedSpecId = useSimulatorStore((s) => s.selectedSpecId);
  const setSelectedSpecId = useSimulatorStore((s) => s.setSelectedSpecId);

  const flowSign = getFlowSign(params.flowDirection);
  const explodeT = params.explode / 100;
  const guardAlpha = params.guardOpacity / 100;
  const caseAlpha = params.caseOpacity / 100;

  const derived = useMemo(() => calculateCasePackerMetrics(params), [params]);
  const ports = useMemo(() => getCasePackerPorts(params), [params]);

  // Physical unit dimensions in meters (1u = 1m) with visual min thickness (Guardrail #6)
  const packL = Math.max(0.08, params.packLength / 1000);
  const packW = Math.max(0.04, params.packWidth / 1000);
  const packH = Math.max(0.016, params.packHeight / 1000);

  const arrayL = params.colsC * (packL + 0.004);
  const arrayW = params.rowsR * (packW + 0.004);
  const arrayH = params.layersL * (packH + 0.003);

  const wallT = 0.007; // Visual corrugated board thickness
  const caseL = arrayL + 0.022;
  const caseW = arrayW + 0.022;
  const caseH = arrayH + 0.022;

  // Compute local C x R x L offsets centered around (0, 0, 0)
  const packMatrixOffsets = useMemo(() => {
    const list: Array<[number, number, number]> = [];
    const stepX = packL + 0.004;
    const stepZ = packW + 0.004;
    const stepY = packH + 0.003;
    for (let l = 0; l < params.layersL; l++) {
      for (let r = 0; r < params.rowsR; r++) {
        for (let c = 0; c < params.colsC; c++) {
          const x = (c - (params.colsC - 1) / 2) * stepX;
          const y = (l - (params.layersL - 1) / 2) * stepY;
          const z = (r - (params.rowsR - 1) / 2) * stepZ;
          list.push([x, y, z]);
        }
      }
    }
    return list;
  }, [params.colsC, params.rowsR, params.layersL, packL, packW, packH]);

  // Animated Refs (mutated purely in useFrame from simClock.time — Guardrail #8)
  const infeedStreamRefs = useRef<Array<THREE.Group | null>>([]);
  const collationSlotRefs = useRef<Array<THREE.Group | null>>([]);
  const movingPackBatchRef = useRef<THREE.Group | null>(null);
  const gantryCarriageRef = useRef<THREE.Group | null>(null);
  const gantryZHeadRef = useRef<THREE.Group | null>(null);
  const sidePusherHeadRef = useRef<THREE.Group | null>(null);
  const erectorArmRef = useRef<THREE.Group | null>(null);

  // Active RSC carton at loading station + 4 hinged flaps
  const activeCartonGroupRef = useRef<THREE.Group | null>(null);
  const cartonLoadedPacksRef = useRef<THREE.Group | null>(null);
  const flapMinorLeadRef = useRef<THREE.Group | null>(null);
  const flapMinorTrailRef = useRef<THREE.Group | null>(null);
  const flapMajorFrontRef = useRef<THREE.Group | null>(null);
  const flapMajorBackRef = useRef<THREE.Group | null>(null);

  // Discharging sealed cases
  const dischargeCaseRefs = useRef<Array<THREE.Group | null>>([]);

  const geoms = useMemo(() => {
    const minorFlapLen = Math.min(caseL * 0.45, caseW * 0.48);
    const majorFlapLen = caseW * 0.5;

    return {
      // 1. Portal Frame & Cabinet
      portalPost: new THREE.BoxGeometry(0.085, 2.02, 0.085),
      portalBeamX: new THREE.BoxGeometry(3.65, 0.095, 0.085),
      portalBeamZ: new THREE.BoxGeometry(0.085, 0.095, 1.24),
      controlCabinet: new THREE.BoxGeometry(1.18, 1.36, 0.34),
      footDisc: new THREE.CylinderGeometry(0.068, 0.075, 0.025, 16),

      // 2. Pack Infeed & Collation Station
      infeedConveyor: new THREE.BoxGeometry(1.52, 0.075, Math.max(0.32, arrayW + 0.14)),
      collationPlate: new THREE.BoxGeometry(arrayL + 0.14, 0.035, arrayW + 0.14),
      unitPack: new THREE.BoxGeometry(packL, packH, packW),

      // 3. Blank Magazine & Rotary Vacuum Erector
      magazineRack: new THREE.BoxGeometry(caseL + 0.24, 0.05, 0.52),
      blankStack: new THREE.BoxGeometry(caseL + caseW, 0.14, caseH + caseW * 0.8),
      erectorHub: new THREE.CylinderGeometry(0.035, 0.035, 0.22, 16),
      erectorArm: new THREE.BoxGeometry(0.04, 0.32, 0.04),

      // RSC Open Carton Panels (Bottom + 4 Side Walls + 4 Hinged Top/Side Flaps)
      cartonBottom: new THREE.BoxGeometry(caseL, wallT, caseW),
      cartonWallLong: new THREE.BoxGeometry(caseL, caseH, wallT),
      cartonWallShort: new THREE.BoxGeometry(wallT, caseH, caseW),
      flapMinor: new THREE.BoxGeometry(minorFlapLen, wallT, caseW - 0.004),
      flapMajor: new THREE.BoxGeometry(caseL - 0.004, wallT, majorFlapLen),

      // 4A. Top-Load Overhead Gantry & Vacuum Pick Head
      gantryRail: new THREE.BoxGeometry(1.85, 0.08, 0.1),
      gantryCarriage: new THREE.BoxGeometry(0.24, 0.14, 0.42),
      gantryMast: new THREE.BoxGeometry(0.07, 0.72, 0.07),
      vacuumPlaten: new THREE.BoxGeometry(arrayL + 0.03, 0.036, arrayW + 0.03),
      suctionCup: new THREE.CylinderGeometry(0.018, 0.026, 0.028, 12),

      // 4B. Side-Load Horizontal Servo Pusher & Funnel Horn
      pusherBase: new THREE.BoxGeometry(arrayL + 0.24, 0.08, 0.62),
      pusherPlate: new THREE.BoxGeometry(arrayL * 0.96, arrayH * 0.94, 0.025),
      pusherRod: new THREE.CylinderGeometry(0.022, 0.022, 0.56, 14),
      funnelHornRoof: new THREE.BoxGeometry(caseL + 0.03, 0.014, 0.16),

      // 5. Flap Tucker & Tape Sealer Bridge
      taperArch: new THREE.BoxGeometry(0.42, caseH + 0.28, 0.07),
      tapeHead: new THREE.BoxGeometry(0.32, 0.16, 0.12),
      tapeRoll: new THREE.CylinderGeometry(0.075, 0.075, 0.05, 20),

      // 6. Roller Case Discharge + Sealed Carton
      dischargeFrame: new THREE.BoxGeometry(1.56, 0.075, Math.max(0.44, caseW + 0.18)),
      rollerTube: new THREE.CylinderGeometry(0.024, 0.024, Math.max(0.4, caseW + 0.14), 14),
      sealedCartonBox: new THREE.BoxGeometry(caseL, caseH, caseW),
      sealingTapeStrip: new THREE.BoxGeometry(caseL + 0.01, 0.006, 0.052),

      // 7. Safety Enclosure
      safetyPanelFront: new THREE.BoxGeometry(2.72, 1.08, 0.024),
      safetyPanelTop: new THREE.BoxGeometry(2.72, 0.024, 1.18),

      // 8. HMI Pendant & Andon Tower
      hmiArmTube: new THREE.CylinderGeometry(0.022, 0.022, 0.48, 14),
      hmiBox: new THREE.BoxGeometry(0.36, 0.26, 0.045),
      hmiGlass: new THREE.BoxGeometry(0.3, 0.19, 0.008),
      andonPole: new THREE.CylinderGeometry(0.014, 0.014, 0.26, 12),
      andonLamp: new THREE.CylinderGeometry(0.028, 0.028, 0.065, 16),

      minorFlapLen,
      majorFlapLen,
    };
  }, [packL, packW, packH, arrayL, arrayW, arrayH, caseL, caseW, caseH]);

  useEffect(() => {
    return () => {
      Object.values(geoms).forEach((v) => {
        if (v instanceof THREE.BufferGeometry) {
          v.dispose();
        }
      });
    };
  }, [geoms]);

  // Station coordinates along flow axis u (world x = u * flowSign)
  const uCollation = -0.62;
  const uLoadCase = 0.18;
  const zInfeed = params.loadStyle === 'sideLoad' ? -0.22 : 0.0;
  const zCaseLine = params.loadStyle === 'sideLoad' ? 0.18 : 0.0;

  useFrame(() => {
    const tSec = simClock.time;
    const casesPerSec = derived.effectiveCasesPerMin / 60;
    const caseCycles = tSec * casesPerSec;
    const frac = ((caseCycles % 1) + 1) % 1;

    // 1. Incoming single-file pack stream on infeed belt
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

    // 2. Dynamic C x R x L Collation Pocket accumulation (0.00 -> 0.32)
    const totalSlots = packMatrixOffsets.length;
    const fillRatio = frac < 0.32 ? frac / 0.32 : frac < 0.35 ? 1 : 0;
    for (let idx = 0; idx < collationSlotRefs.current.length; idx++) {
      const slot = collationSlotRefs.current[idx];
      if (!slot) continue;
      if (idx >= totalSlots) {
        slot.visible = false;
        continue;
      }
      const threshold = (idx + 0.3) / totalSlots;
      slot.visible = fillRatio >= threshold;
    }

    // 3. Rotary Vacuum Blank Erector Arm oscillation
    if (erectorArmRef.current) {
      const swing = Math.sin(frac * Math.PI * 2) * 0.45;
      erectorArmRef.current.rotation.x = 0.35 + swing;
    }

    // 4. Loading Actuator + Moving C x R x L Pack Batch + Flap Folding Timing
    const batch = movingPackBatchRef.current;
    const loadedPacks = cartonLoadedPacksRef.current;
    const activeCarton = activeCartonGroupRef.current;

    if (params.loadStyle === 'topLoad') {
      // Top-Load 2-Axis Gantry Trajectory:
      // [0.00..0.32]: Wait/hover above collation & descend to pick
      // [0.32..0.46]: Lift + traverse horizontally to case station (uCollation -> uLoadCase)
      // [0.46..0.58]: Lower batch vertically into open RSC carton
      // [0.58..0.76]: Release & retract gantry upward + return to uCollation
      // [0.64..0.90]: RSC minor then major top flaps fold closed!
      // [0.90..1.00]: Sealed case advances onto discharge conveyor
      let gantryU = uCollation;
      let liftY = 0.38;
      let carryingBatch = false;

      if (frac < 0.24) {
        gantryU = uCollation;
        liftY = 0.36;
      } else if (frac < 0.32) {
        const s = smoothStep01((frac - 0.24) / 0.08);
        gantryU = uCollation;
        liftY = 0.36 * (1 - s) + (arrayH + 0.02) * s;
      } else if (frac < 0.48) {
        const s = smoothStep01((frac - 0.32) / 0.16);
        gantryU = uCollation + (uLoadCase - uCollation) * s;
        liftY = arrayH + 0.02 + Math.sin(s * Math.PI) * 0.34 + caseH * s * 0.35;
        carryingBatch = true;
      } else if (frac < 0.58) {
        const s = smoothStep01((frac - 0.48) / 0.1);
        gantryU = uLoadCase;
        liftY = (caseH + 0.22) * (1 - s) + (arrayH * 0.5 + 0.02) * s;
        carryingBatch = true;
      } else if (frac < 0.76) {
        const s = smoothStep01((frac - 0.58) / 0.18);
        gantryU = uLoadCase + (uCollation - uLoadCase) * s;
        liftY = (arrayH * 0.5 + 0.04) * (1 - s) + 0.36 * s + Math.sin(s * Math.PI) * 0.25;
      } else {
        gantryU = uCollation;
        liftY = 0.36;
      }

      if (gantryCarriageRef.current) {
        gantryCarriageRef.current.position.x = gantryU * flowSign;
      }
      if (gantryZHeadRef.current) {
        gantryZHeadRef.current.position.y = CASE_PACKER_DECK_M + liftY + arrayH * 0.5 + 0.025;
      }

      if (batch) {
        batch.visible = carryingBatch;
        if (carryingBatch) {
          batch.position.set(gantryU * flowSign, CASE_PACKER_DECK_M + liftY, zCaseLine);
        }
      }
    } else {
      // Side-Load Horizontal Servo Pusher Trajectory:
      // [0.32..0.42]: Batch indexes to side-load staging pocket (uLoadCase, zInfeed)
      // [0.42..0.60]: Pusher sweeps C x R x L block along +Z from zInfeed into side-open carton at zCaseLine
      // [0.60..0.78]: Pusher retracts cleanly back along -Z
      let pusherZ = zInfeed - arrayW * 0.5 - 0.08;
      let carryingBatch = false;
      let batchU = uCollation;
      let batchZ = zInfeed;

      if (frac >= 0.32 && frac < 0.42) {
        const s = smoothStep01((frac - 0.32) / 0.1);
        batchU = uCollation + (uLoadCase - uCollation) * s;
        batchZ = zInfeed;
        carryingBatch = true;
      } else if (frac >= 0.42 && frac < 0.6) {
        const s = smoothStep01((frac - 0.42) / 0.18);
        batchU = uLoadCase;
        batchZ = zInfeed + (zCaseLine - zInfeed) * s;
        pusherZ = batchZ - arrayW * 0.5 - 0.02;
        carryingBatch = true;
      } else if (frac >= 0.6 && frac < 0.78) {
        const s = smoothStep01((frac - 0.6) / 0.18);
        const endZ = zCaseLine - arrayW * 0.5 - 0.02;
        const homeZ = zInfeed - arrayW * 0.5 - 0.08;
        pusherZ = endZ + (homeZ - endZ) * s;
      }

      if (sidePusherHeadRef.current) {
        sidePusherHeadRef.current.position.set(
          uLoadCase * flowSign,
          CASE_PACKER_DECK_M + arrayH * 0.5 + 0.015,
          pusherZ,
        );
      }

      if (batch) {
        batch.visible = carryingBatch;
        if (carryingBatch) {
          batch.position.set(
            batchU * flowSign,
            CASE_PACKER_DECK_M + arrayH * 0.5 + 0.014,
            batchZ,
          );
        }
      }
    }

    // Carton internal loaded packs visibility (after drop/push completes at 0.58)
    if (loadedPacks) {
      loadedPacks.visible = frac >= 0.58;
    }

    // RSC 4-Flap Folding Sequence:
    // Before 0.62: open outward (+2.05 rad flare)
    // [0.62..0.76]: Minor flaps fold down to 0 rad
    // [0.72..0.88]: Major flaps fold down to 0 rad over minor flaps
    const minorFold = frac < 0.62 ? 0 : frac > 0.76 ? 1 : smoothStep01((frac - 0.62) / 0.14);
    const majorFold = frac < 0.72 ? 0 : frac > 0.88 ? 1 : smoothStep01((frac - 0.72) / 0.16);
    const openFlareRad = 1.95;

    if (flapMinorLeadRef.current) {
      flapMinorLeadRef.current.rotation.z = -(1 - minorFold) * openFlareRad * flowSign;
    }
    if (flapMinorTrailRef.current) {
      flapMinorTrailRef.current.rotation.z = (1 - minorFold) * openFlareRad * flowSign;
    }
    if (flapMajorFrontRef.current) {
      flapMajorFrontRef.current.rotation.x = (1 - majorFold) * openFlareRad;
    }
    if (flapMajorBackRef.current) {
      flapMajorBackRef.current.rotation.x = -(1 - majorFold) * openFlareRad;
    }

    // Active carton slides out from uLoadCase onto taper/discharge during [0.88..1.00]
    if (activeCarton) {
      const exitShift = frac > 0.88 ? smoothStep01((frac - 0.88) / 0.12) * (caseL + 0.24) : 0;
      activeCarton.position.set(
        (uLoadCase + exitShift) * flowSign,
        CASE_PACKER_DECK_M + 0.004,
        zCaseLine,
      );
    }

    // 5. Discharging sealed cases rolling toward outlet port (+2.20 * flowSign)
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
      {/* ① Heavy Tubular Portal Frame & Motion Cabinet */}
      <group position={getOffset('portal-frame')}>
        {[-1.78, 0.0, 1.78].map((u, i) =>
          [-0.58, 0.58].map((z, j) => (
            <group key={`${i}-${j}`} position={[u * flowSign, 0, z]}>
              <TechnicalMesh
                geometry={geoms.portalPost}
                color={CAD_PALETTE.frameSteel}
                position={[0, 1.02, 0]}
                selected={selectedSpecId === 'portal-frame'}
                onSelect={selectHandler('portal-frame')}
              />
              <TechnicalMesh
                geometry={geoms.footDisc}
                color={CAD_PALETTE.frameBaseDark}
                position={[0, 0.0125, 0]}
                edgeThreshold={EDGE_THRESHOLD.CURVED}
              />
            </group>
          )),
        )}
        {[-0.58, 0.58].map((z, idx) => (
          <TechnicalMesh
            key={idx}
            geometry={geoms.portalBeamX}
            color={CAD_PALETTE.frameSteel}
            position={[0, 1.98, z]}
            selected={selectedSpecId === 'portal-frame'}
            onSelect={selectHandler('portal-frame')}
          />
        ))}
        {[-1.78, 0.0, 1.78].map((u, idx) => (
          <TechnicalMesh
            key={idx}
            geometry={geoms.portalBeamZ}
            color={CAD_PALETTE.frameSteel}
            position={[u * flowSign, 1.98, 0]}
            selected={selectedSpecId === 'portal-frame'}
            onSelect={selectHandler('portal-frame')}
          />
        ))}

        {/* Rear Motion Control Cabinet */}
        <TechnicalMesh
          geometry={geoms.controlCabinet}
          color={CAD_PALETTE.frameSteel}
          position={[-0.95 * flowSign, 0.78, -0.52]}
          selected={selectedSpecId === 'portal-frame'}
          onSelect={selectHandler('portal-frame')}
        />

        <SpecPin3D
          spec={SPEC_MAP['portal-frame']}
          lang={lang}
          position={[-0.95 * flowSign, 1.56, -0.52]}
          selected={selectedSpecId === 'portal-frame'}
          visible={showSpecPins}
          onSelect={setSelectedSpecId}
        />
      </group>

      {/* ② Pack Infeed & C×R×L Dynamic Collation Pocket */}
      <group position={getOffset('collation-infeed')}>
        <TechnicalMesh
          geometry={geoms.infeedConveyor}
          color={CAD_PALETTE.beltSlateBlue}
          position={[-1.4 * flowSign, CASE_PACKER_DECK_M - 0.038, zInfeed]}
          selected={selectedSpecId === 'collation-infeed'}
          onSelect={selectHandler('collation-infeed')}
        />
        <TechnicalMesh
          geometry={geoms.collationPlate}
          color={CAD_PALETTE.stainlessPolished}
          position={[uCollation * flowSign, CASE_PACKER_DECK_M - 0.016, zInfeed]}
          selected={selectedSpecId === 'collation-infeed'}
          onSelect={selectHandler('collation-infeed')}
        />

        {/* Incoming Single-File Packs */}
        {Array.from({ length: 8 }).map((_, idx) => (
          <group
            key={`stream-${idx}`}
            ref={(el) => {
              infeedStreamRefs.current[idx] = el;
            }}
          >
            <TechnicalMesh
              geometry={geoms.unitPack}
              color={CAD_PALETTE.productPack}
              onSelect={selectHandler('collation-infeed')}
            />
          </group>
        ))}

        {/* Dynamic C x R x L Accumulating Matrix */}
        <group
          position={[
            uCollation * flowSign,
            CASE_PACKER_DECK_M + arrayH * 0.5 + 0.008,
            zInfeed,
          ]}
        >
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

        <FlowArrow3D
          position={[-1.55 * flowSign, CASE_PACKER_DECK_M + 0.16, zInfeed]}
          flowSign={flowSign}
          color="#0284C7"
        />

        <SpecPin3D
          spec={SPEC_MAP['collation-infeed']}
          lang={lang}
          position={[uCollation * flowSign, CASE_PACKER_DECK_M + arrayH + 0.22, zInfeed + 0.16]}
          selected={selectedSpecId === 'collation-infeed'}
          visible={showSpecPins}
          onSelect={setSelectedSpecId}
        />
      </group>

      {/* ③ Inclined RSC Blank Magazine, Rotary Vacuum Erector & Active Folding Carton */}
      <group position={getOffset('blank-magazine')}>
        <TechnicalMesh
          geometry={geoms.magazineRack}
          color={CAD_PALETTE.stainlessPolished}
          position={[uLoadCase * flowSign, 1.08, -0.44]}
          rotation={[0.35, 0, 0]}
          selected={selectedSpecId === 'blank-magazine'}
          onSelect={selectHandler('blank-magazine')}
        />
        <TechnicalMesh
          geometry={geoms.blankStack}
          color={CAD_PALETTE.cartonKraft}
          position={[uLoadCase * flowSign, 1.18, -0.46]}
          rotation={[0.35, 0, 0]}
          selected={selectedSpecId === 'blank-magazine'}
          onSelect={selectHandler('blank-magazine')}
        />
        <group
          ref={erectorArmRef}
          position={[uLoadCase * flowSign, 0.98, -0.22]}
        >
          <TechnicalMesh
            geometry={geoms.erectorHub}
            color={CAD_PALETTE.hmiSlate}
            rotation={[0, 0, Math.PI / 2]}
            edgeThreshold={EDGE_THRESHOLD.CURVED}
          />
          <TechnicalMesh
            geometry={geoms.erectorArm}
            color={CAD_PALETTE.copperHeat}
            position={[0, 0.14, 0]}
          />
        </group>

        {/* Active Erected RSC Carton with 4 Animated Hinged Flaps */}
        <group
          ref={activeCartonGroupRef}
          position={[uLoadCase * flowSign, CASE_PACKER_DECK_M + 0.004, zCaseLine]}
        >
          {/* Bottom Panel */}
          <TechnicalMesh
            geometry={geoms.cartonBottom}
            color={CAD_PALETTE.cartonKraft}
            position={[0, wallT * 0.5, 0]}
            opacity={caseAlpha}
            renderOrder={RENDER_ORDER.PACKAGING_CARTON}
            onSelect={selectHandler('blank-magazine')}
          />
          {/* Front & Back Long Walls */}
          {[-1, 1].map((s) => (
            <TechnicalMesh
              key={`lw-${s}`}
              geometry={geoms.cartonWallLong}
              color={CAD_PALETTE.cartonKraft}
              position={[0, caseH * 0.5, s * (caseW * 0.5 - wallT * 0.5)]}
              opacity={caseAlpha}
              renderOrder={RENDER_ORDER.PACKAGING_CARTON}
              onSelect={selectHandler('blank-magazine')}
            />
          ))}
          {/* Left & Right Short Walls */}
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

          {/* 4 Animated Hinged Top Flaps (Minor Lead/Trail + Major Front/Back) */}
          <group
            ref={flapMinorLeadRef}
            position={[(caseL * 0.5) * flowSign, caseH, 0]}
          >
            <TechnicalMesh
              geometry={geoms.flapMinor}
              color={CAD_PALETTE.cartonKraftLight}
              position={[(-geoms.minorFlapLen * 0.5) * flowSign, 0, 0]}
              opacity={caseAlpha}
              renderOrder={RENDER_ORDER.PACKAGING_CARTON}
            />
          </group>
          <group
            ref={flapMinorTrailRef}
            position={[(-caseL * 0.5) * flowSign, caseH, 0]}
          >
            <TechnicalMesh
              geometry={geoms.flapMinor}
              color={CAD_PALETTE.cartonKraftLight}
              position={[(geoms.minorFlapLen * 0.5) * flowSign, 0, 0]}
              opacity={caseAlpha}
              renderOrder={RENDER_ORDER.PACKAGING_CARTON}
            />
          </group>
          <group ref={flapMajorFrontRef} position={[0, caseH, caseW * 0.5]}>
            <TechnicalMesh
              geometry={geoms.flapMajor}
              color={CAD_PALETTE.cartonKraftLight}
              position={[0, 0.003, -geoms.majorFlapLen * 0.5]}
              opacity={caseAlpha}
              renderOrder={RENDER_ORDER.PACKAGING_CARTON}
            />
          </group>
          <group ref={flapMajorBackRef} position={[0, caseH, -caseW * 0.5]}>
            <TechnicalMesh
              geometry={geoms.flapMajor}
              color={CAD_PALETTE.cartonKraftLight}
              position={[0, 0.003, geoms.majorFlapLen * 0.5]}
              opacity={caseAlpha}
              renderOrder={RENDER_ORDER.PACKAGING_CARTON}
            />
          </group>

          {/* Loaded C x R x L Packs seated inside Active Carton */}
          <group ref={cartonLoadedPacksRef} position={[0, arrayH * 0.5 + wallT + 0.002, 0]}>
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
          position={[uLoadCase * flowSign, 1.38, -0.46]}
          selected={selectedSpecId === 'blank-magazine'}
          visible={showSpecPins}
          onSelect={setSelectedSpecId}
        />
      </group>

      {/* ④ Configurable Loading Actuator: Top-Load Vacuum Gantry OR Side-Load Servo Pusher */}
      <group position={getOffset('loading-actuator')}>
        {/* Moving C x R x L Pack Batch in Transit */}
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

        {params.loadStyle === 'topLoad' ? (
          <>
            <TechnicalMesh
              geometry={geoms.gantryRail}
              color={CAD_PALETTE.stainlessPolished}
              position={[(-0.22) * flowSign, 1.78, 0]}
              selected={selectedSpecId === 'loading-actuator'}
              onSelect={selectHandler('loading-actuator')}
            />
            <group ref={gantryCarriageRef} position={[uCollation * flowSign, 0, 0]}>
              <TechnicalMesh
                geometry={geoms.gantryCarriage}
                color={CAD_PALETTE.copperHeat}
                position={[0, 1.78, 0]}
                selected={selectedSpecId === 'loading-actuator'}
                onSelect={selectHandler('loading-actuator')}
              />
              <group
                ref={gantryZHeadRef}
                position={[0, CASE_PACKER_DECK_M + 0.45, 0]}
              >
                <TechnicalMesh
                  geometry={geoms.gantryMast}
                  color={CAD_PALETTE.stainlessPolished}
                  position={[0, 0.36, 0]}
                  onSelect={selectHandler('loading-actuator')}
                />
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
                      position={[arrayL * fx, -0.025, arrayW * fz]}
                      edgeThreshold={EDGE_THRESHOLD.CURVED}
                    />
                  )),
                )}
              </group>
            </group>
          </>
        ) : (
          <>
            {/* Side-Load Servo Pusher & Stainless Loading Horn */}
            <TechnicalMesh
              geometry={geoms.pusherBase}
              color={CAD_PALETTE.stainlessPolished}
              position={[uLoadCase * flowSign, CASE_PACKER_DECK_M - 0.04, -0.24]}
              selected={selectedSpecId === 'loading-actuator'}
              onSelect={selectHandler('loading-actuator')}
            />
            <TechnicalMesh
              geometry={geoms.funnelHornRoof}
              color={CAD_PALETTE.stainlessPolished}
              position={[
                uLoadCase * flowSign,
                CASE_PACKER_DECK_M + arrayH + 0.03,
                -0.03,
              ]}
              onSelect={selectHandler('loading-actuator')}
            />
            <group
              ref={sidePusherHeadRef}
              position={[
                uLoadCase * flowSign,
                CASE_PACKER_DECK_M + arrayH * 0.5 + 0.015,
                zInfeed - arrayW * 0.5 - 0.08,
              ]}
            >
              <TechnicalMesh
                geometry={geoms.pusherPlate}
                color={CAD_PALETTE.copperHeat}
                selected={selectedSpecId === 'loading-actuator'}
                onSelect={selectHandler('loading-actuator')}
              />
              <TechnicalMesh
                geometry={geoms.pusherRod}
                color={CAD_PALETTE.stainlessPolished}
                position={[0, 0, -0.29]}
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
            (params.loadStyle === 'topLoad' ? -0.22 : uLoadCase) * flowSign,
            params.loadStyle === 'topLoad' ? 1.88 : CASE_PACKER_DECK_M + arrayH + 0.25,
            params.loadStyle === 'topLoad' ? 0.16 : -0.34,
          ]}
          selected={selectedSpecId === 'loading-actuator'}
          visible={showSpecPins}
          onSelect={setSelectedSpecId}
        />
      </group>

      {/* ⑤ Flap Tucker, Plow Rails & Top/Bottom Tape Sealer */}
      <group position={getOffset('flap-folder-sealer')}>
        {[-1, 1].map((side) => (
          <TechnicalMesh
            key={side}
            geometry={geoms.taperArch}
            color={CAD_PALETTE.stainlessPolished}
            position={[
              0.78 * flowSign,
              CASE_PACKER_DECK_M + (caseH + 0.24) * 0.5,
              zCaseLine + side * (caseW * 0.5 + 0.08),
            ]}
            selected={selectedSpecId === 'flap-folder-sealer'}
            onSelect={selectHandler('flap-folder-sealer')}
          />
        ))}
        <TechnicalMesh
          geometry={geoms.tapeHead}
          color={CAD_PALETTE.crimsonSeal}
          position={[0.78 * flowSign, CASE_PACKER_DECK_M + caseH + 0.1, zCaseLine]}
          selected={selectedSpecId === 'flap-folder-sealer'}
          onSelect={selectHandler('flap-folder-sealer')}
        />
        <TechnicalMesh
          geometry={geoms.tapeRoll}
          color={CAD_PALETTE.productBiscuit}
          position={[0.78 * flowSign, CASE_PACKER_DECK_M + caseH + 0.24, zCaseLine]}
          rotation={[Math.PI / 2, 0, 0]}
          edgeThreshold={EDGE_THRESHOLD.CURVED}
        />

        <SpecPin3D
          spec={SPEC_MAP['flap-folder-sealer']}
          lang={lang}
          position={[0.78 * flowSign, CASE_PACKER_DECK_M + caseH + 0.36, zCaseLine + 0.1]}
          selected={selectedSpecId === 'flap-folder-sealer'}
          visible={showSpecPins}
          onSelect={setSelectedSpecId}
        />
      </group>

      {/* ⑥ Powered Stainless Roller Case Discharge + Sealed Master Cartons */}
      <group position={getOffset('case-discharge')}>
        <TechnicalMesh
          geometry={geoms.dischargeFrame}
          color={CAD_PALETTE.beltFoodBlue}
          position={[1.4 * flowSign, CASE_PACKER_DECK_M - 0.042, zCaseLine]}
          selected={selectedSpecId === 'case-discharge'}
          onSelect={selectHandler('case-discharge')}
        />
        {Array.from({ length: 12 }).map((_, idx) => {
          const u = 0.68 + idx * 0.13;
          return (
            <TechnicalMesh
              key={idx}
              geometry={geoms.rollerTube}
              color={CAD_PALETTE.stainlessPolished}
              position={[u * flowSign, CASE_PACKER_DECK_M - 0.022, zCaseLine]}
              rotation={[Math.PI / 2, 0, 0]}
              edgeThreshold={EDGE_THRESHOLD.CURVED}
            />
          );
        })}

        {/* Discharging Sealed RSC Cases (semi-transparent to reveal C x R x L matrix inside!) */}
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
            <TechnicalMesh
              geometry={geoms.sealingTapeStrip}
              color={CAD_PALETTE.productBiscuit}
              position={[0, caseH * 0.5 + 0.003, 0]}
              edges={false}
            />
          </group>
        ))}

        <FlowArrow3D
          position={[1.65 * flowSign, CASE_PACKER_DECK_M + caseH + 0.14, zCaseLine]}
          flowSign={flowSign}
          color="#059669"
        />

        <SpecPin3D
          spec={SPEC_MAP['case-discharge']}
          lang={lang}
          position={[1.55 * flowSign, CASE_PACKER_DECK_M + 0.3, zCaseLine + 0.2]}
          selected={selectedSpecId === 'case-discharge'}
          visible={showSpecPins}
          onSelect={setSelectedSpecId}
        />
      </group>

      {/* ⑦ Full-Height Interlocked Polycarbonate Safety Enclosure */}
      <group position={getOffset('safety-enclosure')}>
        <TechnicalMesh
          geometry={geoms.safetyPanelFront}
          color={CAD_PALETTE.guardPolycarb}
          position={[0, 1.38, 0.58]}
          opacity={guardAlpha}
          renderOrder={RENDER_ORDER.SAFETY_GUARD}
          selected={selectedSpecId === 'safety-enclosure'}
          onSelect={selectHandler('safety-enclosure')}
        />
        <TechnicalMesh
          geometry={geoms.safetyPanelTop}
          color={CAD_PALETTE.guardPolycarb}
          position={[0, 1.94, 0]}
          opacity={guardAlpha * 0.85}
          renderOrder={RENDER_ORDER.SAFETY_GUARD}
          onSelect={selectHandler('safety-enclosure')}
        />

        <SpecPin3D
          spec={SPEC_MAP['safety-enclosure']}
          lang={lang}
          position={[-0.15 * flowSign, 1.56, 0.6]}
          selected={selectedSpecId === 'safety-enclosure'}
          visible={showSpecPins}
          onSelect={setSelectedSpecId}
        />
      </group>

      {/* ⑧ Swivel HMI Pendant & Andon Beacon */}
      <group position={getOffset('hmi-beacon')}>
        <TechnicalMesh
          geometry={geoms.hmiArmTube}
          color={CAD_PALETTE.stainlessPolished}
          position={[-1.42 * flowSign, 1.52, 0.58]}
          edgeThreshold={EDGE_THRESHOLD.CURVED}
        />
        <TechnicalMesh
          geometry={geoms.hmiBox}
          color={CAD_PALETTE.hmiSlate}
          position={[-1.42 * flowSign, 1.36, 0.66]}
          rotation={[-0.16, 0, 0]}
          selected={selectedSpecId === 'hmi-beacon'}
          onSelect={selectHandler('hmi-beacon')}
        />
        <TechnicalMesh
          geometry={geoms.hmiGlass}
          color={CAD_PALETTE.hmiScreen}
          position={[-1.42 * flowSign, 1.365, 0.686]}
          rotation={[-0.16, 0, 0]}
          edges={false}
        />

        <TechnicalMesh
          geometry={geoms.andonPole}
          color={CAD_PALETTE.stainlessPolished}
          position={[0 * flowSign, 2.14, 0.58]}
          edgeThreshold={EDGE_THRESHOLD.CURVED}
        />
        <TechnicalMesh
          geometry={geoms.andonLamp}
          color={derived.warnings.length > 0 ? '#F59E0B' : '#10B981'}
          position={[0 * flowSign, 2.3, 0.58]}
          edgeThreshold={EDGE_THRESHOLD.CURVED}
        />

        <SpecPin3D
          spec={SPEC_MAP['hmi-beacon']}
          lang={lang}
          position={[-1.42 * flowSign, 1.62, 0.66]}
          selected={selectedSpecId === 'hmi-beacon'}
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

export default CasePackerScene;
