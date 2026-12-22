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
const U_DISCHARGE_START = 0.84;
const U_DISCHARGE_END = 2.04;
const SPROCKET_R = 0.046;
const SPROCKET_Y = DECK_HEIGHT_M - SPROCKET_R - 0.002;
const FIN_WHEEL_R = 0.036;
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
  const pitchM = Math.max(prodL + 0.07, derived.bagPitchMm / 1000);
  const filmRollW = Math.min(0.46, Math.max(0.24, derived.filmWidthMm / 1000));

  const packCenterY = DECK_HEIGHT_M + prodH * 0.5 + 0.004;
  const packTopY = DECK_HEIGHT_M + prodH + 0.004;
  const jawRadius = Math.max(0.068, prodH * 0.5 + 0.044);
  const lugH = prodH + 0.02;

  // Animation refs (mutated directly in useFrame per Guardrail #8)
  const filmRollRef = useRef<THREE.Group | null>(null);
  const roller1Ref = useRef<THREE.Mesh | null>(null);
  const roller2Ref = useRef<THREE.Mesh | null>(null);
  const roller3Ref = useRef<THREE.Mesh | null>(null);
  const finWheelBackRefs = useRef<Array<THREE.Group | null>>([]);
  const finWheelFrontRefs = useRef<Array<THREE.Group | null>>([]);
  const upperCrimperRef = useRef<THREE.Group | null>(null);
  const lowerCrimperRef = useRef<THREE.Group | null>(null);
  const infeedSprocketRefs = useRef<Array<THREE.Group | null>>([]);
  const dischargeRollerRefs = useRef<Array<THREE.Group | null>>([]);
  const lugRefs = useRef<Array<THREE.Group | null>>([]);
  const rawProdRefs = useRef<Array<THREE.Group | null>>([]);
  const wrappedPackRefs = useRef<Array<THREE.Group | null>>([]);

  // Live procedural HMI screen texture
  const hmiTexture = useMemo(() => {
    const title = lang === 'zh' ? 'HFFS-4200 运行中' : 'HFFS-4200 ONLINE';
    const readout = `${derived.effectiveSpeedPpm.toFixed(0)} PPM`;
    return createHmiFaceplateTexture(title, readout, '#38BDF8');
  }, [lang, derived.effectiveSpeedPpm]);

  useEffect(() => {
    return () => {
      hmiTexture.dispose();
    };
  }, [hmiTexture]);

  // Exact geometry set built with strict zero-interference clearances
  const geoms = useMemo(() => {
    // 1. Sloped-roof rear sanitary cabinet extruded along X (length 1.92m)
    const cabProfile = new THREE.Shape();
    cabProfile.moveTo(-0.62, 0.16);
    cabProfile.lineTo(-0.22, 0.16);
    cabProfile.lineTo(-0.22, 1.36);
    cabProfile.lineTo(-0.62, 1.44); // 10 deg hygienic sloped roof draining rearward
    cabProfile.closePath();
    const cabinetBody = new THREE.ExtrudeGeometry(cabProfile, {
      depth: 1.92,
      bevelEnabled: false,
    });
    cabinetBody.center();
    cabinetBody.rotateY(Math.PI / 2);

    // 2. Continuous tangent film web ribbon from Unwind Roll -> Roller1 -> Dancer2 -> Spreader3 -> Former
    const webPathPoints: Array<[number, number]> = [
      // Unwind from TOP of roll (0.06, 1.60, r=0.155) moving upstream (-u)
      [0.06, 1.755],
      // Over Roller 1 (-0.24, 1.72, r=0.020)
      ...sampleArcPoints(-0.24, 1.72, 0.021, Math.PI * 0.5, Math.PI, 6),
      // Down to Dancer Roller 2 (-0.44, 1.42, r=0.020)
      ...sampleArcPoints(-0.44, 1.42, 0.021, Math.PI * 0.9, Math.PI * 1.45, 7),
      // Down to Spreader Roller 3 (-0.46, 1.18, r=0.020)
      ...sampleArcPoints(-0.46, 1.18, 0.021, Math.PI * 1.05, Math.PI * 1.48, 6),
      // Smoothly downstream onto forming shoulder roof
      [-0.36, packTopY + 0.024],
      [-0.22, packTopY + 0.02],
    ];
    const filmWebRibbon = createFilmRibbonGeometry(webPathPoints, filmRollW, flowSign);

    const railHalfZ = Math.max(0.065, prodW * 0.5 + 0.045);
    const deckStripW = Math.max(0.036, prodW * 0.5 + 0.02 - 0.018);

    const disLen = U_DISCHARGE_END - U_DISCHARGE_START;
    const tubeLen = U_CRIMPER - (U_FORMER_START + 0.16);
    const jawBarThick = 0.022;
    const jawArmLen = Math.max(0.03, jawRadius - 0.012);

    return {
      // 1. Frame & Cabinet
      cabinetBody,
      cabinetDoor: new THREE.BoxGeometry(0.54, 0.92, 0.018),
      doorHandle: new THREE.BoxGeometry(0.018, 0.11, 0.024),
      cantileverStrut: new THREE.BoxGeometry(0.075, 0.075, railHalfZ + 0.28),
      legTubeCab: new THREE.CylinderGeometry(0.029, 0.029, 0.136, 16),
      legTubeConv: new THREE.CylinderGeometry(0.026, 0.026, 0.77, 16),
      legSpindle: new THREE.CylinderGeometry(0.014, 0.014, 0.04, 12),
      footPad: new THREE.CylinderGeometry(0.056, 0.064, 0.022, 18),
      crossTieInfeed: new THREE.BoxGeometry(0.048, 0.048, railHalfZ * 2),

      // 2. Infeed Lug Conveyor (split deck with true central chain slot!)
      infeedRail: new THREE.BoxGeometry(1.48, 0.082, 0.024),
      infeedDeckStrip: new THREE.BoxGeometry(1.46, 0.012, deckStripW),
      infeedGuideRail: new THREE.BoxGeometry(1.44, 0.028, 0.01),
      sprocketDisc: new THREE.CylinderGeometry(SPROCKET_R, SPROCKET_R, 0.022, 20),
      sprocketShaft: new THREE.CylinderGeometry(0.014, 0.014, railHalfZ * 2 + 0.04, 12),
      lugTooth: new THREE.BoxGeometry(0.014, lugH, Math.max(0.04, prodW * 0.65)),
      lugBase: new THREE.BoxGeometry(0.032, 0.01, 0.024),

      // 3. Film Unwind & Rollers
      unwindMast: new THREE.BoxGeometry(0.08, 0.42, 0.07),
      unwindCantilever: new THREE.BoxGeometry(0.07, 0.07, 0.28),
      unwindCore: new THREE.CylinderGeometry(0.042, 0.042, filmRollW + 0.14, 20),
      unwindFlange: new THREE.CylinderGeometry(0.11, 0.11, 0.01, 24),
      filmRoll: new THREE.CylinderGeometry(0.155, 0.155, filmRollW, 36),
      guideRoller: new THREE.CylinderGeometry(0.02, 0.02, filmRollW + 0.06, 16),
      rollerBracketPlate: new THREE.BoxGeometry(0.56, 0.66, 0.018),
      rollerStandoff: new THREE.CylinderGeometry(0.014, 0.014, 0.22, 12),
      dancerArm: new THREE.BoxGeometry(0.24, 0.022, 0.022),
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
      finGearbox: new THREE.BoxGeometry(0.42, 0.09, 0.22),
      finBracketBack: new THREE.BoxGeometry(0.32, 0.06, 0.24),
      finDeckSide: new THREE.BoxGeometry(0.44, 0.012, Math.max(0.036, prodW * 0.5 + 0.02)),
      finDisc: new THREE.CylinderGeometry(FIN_WHEEL_R, FIN_WHEEL_R, 0.014, 24),
      finShaft: new THREE.CylinderGeometry(0.011, 0.011, 0.08, 12),
      finHeaterBlock: new THREE.BoxGeometry(0.058, 0.024, 0.034),

      // 6. Kissing Dual-Jaw Rotary End-Seal Crimpers
      crimperTower: new THREE.BoxGeometry(0.16, jawRadius * 2 + 0.12, 0.042),
      crimperBridge: new THREE.BoxGeometry(0.22, 0.065, Math.max(0.28, prodW + 0.26)),
      crimperShaft: new THREE.CylinderGeometry(0.02, 0.02, Math.max(0.28, prodW + 0.22), 18),
      crimperHub: new THREE.CylinderGeometry(0.028, 0.028, Math.max(0.16, prodW + 0.08), 18),
      crimperArm: new THREE.BoxGeometry(0.02, jawArmLen, Math.max(0.16, prodW + 0.06)),
      crimperHeaterTip: new THREE.BoxGeometry(jawBarThick, 0.018, Math.max(0.18, prodW + 0.08)),
      crimperKnife: new THREE.BoxGeometry(0.005, 0.008, Math.max(0.18, prodW + 0.08)),

      // 7. Discharge Conveyor
      dischargeRail: new THREE.BoxGeometry(disLen, 0.072, 0.024),
      dischargeBelt: new THREE.BoxGeometry(disLen - 0.01, 0.056, Math.max(0.18, prodW + 0.06)),
      dischargeRoller: new THREE.CylinderGeometry(0.034, 0.034, Math.max(0.2, prodW + 0.08), 18),

      // 8. Framed Gull-Wing Safety Enclosure (strictly guarding fin-seal & crimpers: -0.13..+0.85, clears dischargeBelt!)
      guardTopGlass: new THREE.BoxGeometry(0.98, 0.008, railHalfZ + 0.34),
      guardFrontGlass: new THREE.BoxGeometry(0.98, 0.48, 0.008),
      guardEndGlass: new THREE.BoxGeometry(0.008, 0.48, railHalfZ + 0.34),
      guardFrameLong: new THREE.BoxGeometry(1.0, 0.022, 0.022),
      guardFramePost: new THREE.BoxGeometry(0.022, 0.5, 0.022),
      guardHandle: new THREE.CylinderGeometry(0.008, 0.008, 0.22, 12),

      // 9. Articulated HMI Swing Arm & Andon Stack Light
      hmiPost: new THREE.CylinderGeometry(0.02, 0.02, 0.26, 14),
      hmiBoom: new THREE.CylinderGeometry(0.02, 0.02, 0.62, 14),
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
      jawArmLen,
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

  // Deterministic, physically accurate kinematics loop (Guardrail #8)
  useFrame(() => {
    const tSec = simClock.time;
    const packsPerSec = derived.effectiveSpeedPpm / 60;
    const cycles = tSec * packsPerSec;
    const frac = ((cycles % 1) + 1) % 1;
    const webMeters = (derived.filmWebSpeedMpm / 60) * tSec;

    // ⑥ Dual-jaw rotary crimpers: upper +theta, lower -theta so both tips sweep in +flowSign!
    const jawAngle = cycles * Math.PI * flowSign;
    if (upperCrimperRef.current) upperCrimperRef.current.rotation.z = jawAngle;
    if (lowerCrimperRef.current) lowerCrimperRef.current.rotation.z = -jawAngle;

    // ③ Film unwind leaves TOP moving upstream (-u) => POSITIVE rotation.z * flowSign
    if (filmRollRef.current) {
      filmRollRef.current.rotation.z = (webMeters / 0.155) * flowSign;
    }
    if (roller1Ref.current) {
      roller1Ref.current.rotation.z = (webMeters / 0.02) * flowSign;
    }
    if (roller2Ref.current) {
      roller2Ref.current.rotation.z = -(webMeters / 0.02) * flowSign;
    }
    if (roller3Ref.current) {
      roller3Ref.current.rotation.z = -(webMeters / 0.02) * flowSign;
    }

    // ⑤ Counter-rotating under-deck fin-seal wheel pairs (grip center fin forward in +flowSign)
    const finAngle = (webMeters / FIN_WHEEL_R) * flowSign;
    for (const w of finWheelBackRefs.current) {
      if (w) w.rotation.y = finAngle;
    }
    for (const w of finWheelFrontRefs.current) {
      if (w) w.rotation.y = -finAngle;
    }

    // ② Infeed sprockets & ⑦ Discharge rollers (top edge moves forward in +flowSign => negative rotation.z)
    for (const sp of infeedSprocketRefs.current) {
      if (sp) sp.rotation.z = -(webMeters / SPROCKET_R) * flowSign;
    }
    for (const dr of dischargeRollerRefs.current) {
      if (dr) dr.rotation.z = -(webMeters / 0.034) * flowSign;
    }

    // Synchronized products & diving pusher lugs
    for (let i = 0; i < MAX_VISIBLE_SLOTS; i++) {
      const k = i - 6;
      const uCenter = U_CRIMPER - (k + 0.5 - frac) * pitchM;

      // Raw product travels continuously from infeed tail through hollow former to rotary knife
      const rawGroup = rawProdRefs.current[i];
      if (rawGroup) {
        const inRawRange = uCenter >= U_INFEED_TAIL - 0.02 && uCenter < U_CRIMPER;
        rawGroup.visible = inRawRange;
        if (inRawRange) {
          rawGroup.position.set(uCenter * flowSign, packCenterY, 0);
        }
      }

      // Diving pusher lug trails product on top run, pivots & dives downward around U_INFEED_DRIVE!
      const lugGroup = lugRefs.current[i];
      if (lugGroup) {
        const uLug = uCenter - prodL * 0.5 - 0.011;
        const arcSpan = 0.095;
        const visibleLug =
          uLug >= U_INFEED_TAIL - arcSpan && uLug <= U_INFEED_DRIVE + arcSpan;
        lugGroup.visible = visibleLug;
        if (visibleLug) {
          if (uLug < U_INFEED_TAIL) {
            // Rising up around tail sprocket
            const alpha = ((U_INFEED_TAIL - uLug) / arcSpan) * (Math.PI * 0.72);
            const pu = U_INFEED_TAIL - Math.sin(alpha) * SPROCKET_R;
            const py = SPROCKET_Y + Math.cos(alpha) * SPROCKET_R;
            lugGroup.position.set(pu * flowSign, py, 0);
            lugGroup.rotation.z = alpha * flowSign;
          } else if (uLug > U_INFEED_DRIVE) {
            // Diving down beneath deck BEFORE the forming box!
            const alpha = ((uLug - U_INFEED_DRIVE) / arcSpan) * (Math.PI * 0.72);
            const pu = U_INFEED_DRIVE + Math.sin(alpha) * SPROCKET_R;
            const py = SPROCKET_Y + Math.cos(alpha) * SPROCKET_R;
            lugGroup.position.set(pu * flowSign, py, 0);
            lugGroup.rotation.z = -alpha * flowSign;
          } else {
            // Straight top pushing stroke
            lugGroup.position.set(uLug * flowSign, DECK_HEIGHT_M - 0.002, 0);
            lugGroup.rotation.z = 0;
          }
        }
      }

      // Finished pillow/gusseted pack exits crimper with +4% lead separation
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

  return (
    <group name="FlowWrapperAssembly">
      {/* ① Sanitary Cantilever Frame & Sloped-Roof Cabinet */}
      <group position={getOffset('frame-cabinet')}>
        <TechnicalMesh
          geometry={geoms.cabinetBody}
          color={CAD_PALETTE.frameSteel}
          position={[0.08 * flowSign, 0.8, -0.42]}
          selected={selectedSpecId === 'frame-cabinet'}
          onSelect={selectHandler('frame-cabinet')}
        />
        {[-0.58, 0, 0.58].map((du, idx) => (
          <group key={idx} position={[(0.08 + du) * flowSign, 0.74, -0.21]}>
            <TechnicalMesh
              geometry={geoms.cabinetDoor}
              color="#E2E8F0"
              selected={selectedSpecId === 'frame-cabinet'}
              onSelect={selectHandler('frame-cabinet')}
            />
            <TechnicalMesh
              geometry={geoms.doorHandle}
              color={CAD_PALETTE.hmiSlate}
              position={[0.2 * flowSign, 0.04, 0.016]}
              edges={false}
            />
          </group>
        ))}

        {/* Cantilever Mounting Struts (strictly clear of fin-seal gearbox) */}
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

        {/* 4 Conveyor Frame Legs (mounted outside central chain slot) */}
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
          position={[0.08 * flowSign, 1.54, -0.44]}
          selected={selectedSpecId === 'frame-cabinet'}
          visible={showSpecPins}
          onSelect={setSelectedSpecId}
        />
      </group>

      {/* ② Infeed Lug Chain Conveyor with Split Deck & Diving Pusher Lugs */}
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
            <TechnicalMesh
              geometry={geoms.infeedDeckStrip}
              color="#CBD5E1"
              position={[-1.3 * flowSign, DECK_HEIGHT_M - 0.006, side * stripCenterZ]}
              onSelect={selectHandler('infeed-conveyor')}
            />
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

        {/* Tail & Drive Sprockets inside the open chain slot */}
        {[U_INFEED_TAIL, U_INFEED_DRIVE].map((u, idx) => (
          <group
            key={idx}
            ref={(el) => {
              infeedSprocketRefs.current[idx] = el;
            }}
            position={[u * flowSign, SPROCKET_Y, 0]}
          >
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

        {/* Synchronized Diving Amber POM Pusher Lugs */}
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

      {/* ③ Cantilevered Film Unwind Roll & Continuous Tangent Web Path */}
      <group position={getOffset('film-unwind')}>
        <TechnicalMesh
          geometry={geoms.unwindMast}
          color={CAD_PALETTE.stainlessPolished}
          position={[0.06 * flowSign, 1.54, -0.22]}
          selected={selectedSpecId === 'film-unwind'}
          onSelect={selectHandler('film-unwind')}
        />
        <TechnicalMesh
          geometry={geoms.unwindCantilever}
          color={CAD_PALETTE.stainlessPolished}
          position={[0.06 * flowSign, 1.6, -0.09]}
        />

        {/* Rotating Film Roll */}
        <group position={[0.06 * flowSign, 1.6, 0]} ref={filmRollRef}>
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

        {/* Rear stainless film-thread bracket plate anchoring R1, R2, R3 to unwind mast */}
        <TechnicalMesh
          geometry={geoms.rollerBracketPlate}
          color={CAD_PALETTE.frameSteel}
          position={[-0.22 * flowSign, 1.48, -0.22]}
          selected={selectedSpecId === 'film-unwind'}
          onSelect={selectHandler('film-unwind')}
        />
        {[
          { u: -0.24, y: 1.72 },
          { u: -0.44, y: 1.42 },
          { u: -0.46, y: 1.18 },
        ].map((r, i) => (
          <TechnicalMesh
            key={`standoff-${i}`}
            geometry={geoms.rollerStandoff}
            color={CAD_PALETTE.hmiSlate}
            position={[r.u * flowSign, r.y, -0.11]}
            rotation={[Math.PI / 2, 0, 0]}
            edges={false}
          />
        ))}

        {/* Guide Roller 1, Dancer Roller 2 (+ pivot arm), Spreader Roller 3 */}
        <TechnicalMesh
          meshRef={roller1Ref}
          geometry={geoms.guideRoller}
          color={CAD_PALETTE.stainlessPolished}
          position={[-0.24 * flowSign, 1.72, 0]}
          rotation={[Math.PI / 2, 0, 0]}
          edgeThreshold={EDGE_THRESHOLD.CURVED}
        />
        <TechnicalMesh
          geometry={geoms.dancerArm}
          color={CAD_PALETTE.frameBaseDark}
          position={[-0.34 * flowSign, 1.46, -0.19]}
          rotation={[0, 0, flowSign * 0.34]}
        />
        <TechnicalMesh
          meshRef={roller2Ref}
          geometry={geoms.guideRoller}
          color={CAD_PALETTE.stainlessPolished}
          position={[-0.44 * flowSign, 1.42, 0]}
          rotation={[Math.PI / 2, 0, 0]}
          edgeThreshold={EDGE_THRESHOLD.CURVED}
        />
        <TechnicalMesh
          meshRef={roller3Ref}
          geometry={geoms.guideRoller}
          color={CAD_PALETTE.stainlessPolished}
          position={[-0.46 * flowSign, 1.18, 0]}
          rotation={[Math.PI / 2, 0, 0]}
          edgeThreshold={EDGE_THRESHOLD.CURVED}
        />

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
          position={[0.06 * flowSign, 1.84, 0]}
          selected={selectedSpecId === 'film-unwind'}
          visible={showSpecPins}
          onSelect={setSelectedSpecId}
        />
      </group>

      {/* ④ HOLLOW Adjustable Forming Box (Shoulder) & Hollow 4-Wall Film Tube */}
      <group position={getOffset('forming-box')}>
        <group position={[(U_FORMER_START + U_FORMER_END) * 0.5 * flowSign, 0, 0]}>
          {/* Top roof plate */}
          <TechnicalMesh
            geometry={geoms.formerTop}
            color={CAD_PALETTE.stainlessPolished}
            position={[0, packTopY + 0.022, 0]}
            selected={selectedSpecId === 'forming-box'}
            onSelect={selectHandler('forming-box')}
          />
          {/* Left & right open-tunnel side plates */}
          {[-1, 1].map((side) => (
            <React.Fragment key={side}>
              <TechnicalMesh
                geometry={geoms.formerSide}
                color={CAD_PALETTE.stainlessPolished}
                position={[0, DECK_HEIGHT_M + (prodH + 0.026) * 0.5 + 0.004, side * (prodW * 0.5 + 0.017)]}
                selected={selectedSpecId === 'forming-box'}
                onSelect={selectHandler('forming-box')}
              />
              {/* Flared stainless folding shoulder plow wings */}
              <TechnicalMesh
                geometry={geoms.formerWing}
                color={CAD_PALETTE.frameSteel}
                position={[-0.03 * flowSign, packTopY + 0.044, side * (prodW * 0.5 + 0.04)]}
                rotation={[side * 0.52, 0, flowSign * -0.18]}
              />
            </React.Fragment>
          ))}
          {/* Overhead adjustment yoke & handwheel strictly above roof */}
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
        {/* Hanging longitudinal fin strip feeding directly between kissing fin-seal wheel rims */}
        <TechnicalMesh
          geometry={geoms.tubeFinStrip}
          color={CAD_PALETTE.filmSky}
          position={[0.18 * flowSign, 0.878, 0]}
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

      {/* ⑤ Under-Deck Kissing Fin-Seal Wheel Assembly */}
      <group position={getOffset('fin-seal-wheels')}>
        <TechnicalMesh
          geometry={geoms.finGearbox}
          color={CAD_PALETTE.frameBaseDark}
          position={[0.16 * flowSign, 0.785, 0]}
          selected={selectedSpecId === 'fin-seal-wheels'}
          onSelect={selectHandler('fin-seal-wheels')}
        />
        <TechnicalMesh
          geometry={geoms.finBracketBack}
          color={CAD_PALETTE.stainlessPolished}
          position={[0.16 * flowSign, 0.785, -0.14]}
        />
        {/* Slotted deck rails bridging former to crimper */}
        {[-1, 1].map((side) => (
          <TechnicalMesh
            key={side}
            geometry={geoms.finDeckSide}
            color="#CBD5E1"
            position={[0.16 * flowSign, DECK_HEIGHT_M - 0.006, side * (prodW * 0.25 + 0.028)]}
          />
        ))}
        {/* 3 Counter-Rotating Pinch Pairs gripping the center fin strip */}
        {[0.0, 0.16, 0.32].map((u, idx) => {
          const discColor =
            idx === 1 ? CAD_PALETTE.copperHeat : idx === 2 ? CAD_PALETTE.lugAmber : '#64748B';
          return (
            <React.Fragment key={idx}>
              <group
                ref={(el) => {
                  finWheelBackRefs.current[idx] = el;
                }}
                position={[u * flowSign, 0.874, -0.038]}
              >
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
              </group>
              <group
                ref={(el) => {
                  finWheelFrontRefs.current[idx] = el;
                }}
                position={[u * flowSign, 0.874, 0.038]}
              >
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
              </group>
              {idx === 1 &&
                [-1, 1].map((s) => (
                  <TechnicalMesh
                    key={s}
                    geometry={geoms.finHeaterBlock}
                    color={CAD_PALETTE.copperHeat}
                    position={[u * flowSign, 0.858, s * 0.088]}
                  />
                ))}
            </React.Fragment>
          );
        })}

        <SpecPin3D
          spec={SPEC_MAP['fin-seal-wheels']}
          lang={lang}
          position={[0.16 * flowSign, 0.84, 0.22]}
          selected={selectedSpecId === 'fin-seal-wheels'}
          visible={showSpecPins}
          onSelect={setSelectedSpecId}
        />
      </group>

      {/* ⑥ Kissing Dual-Jaw Rotary End-Seal Crimpers (1:1 Phase Locked) */}
      <group position={getOffset('rotary-crimpers')}>
        <TechnicalMesh
          geometry={geoms.crimperBridge}
          color={CAD_PALETTE.stainlessPolished}
          position={[U_CRIMPER * flowSign, 0.77, 0]}
        />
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

        {/* Upper Dual-Jaw Shaft */}
        <group
          ref={upperCrimperRef}
          position={[U_CRIMPER * flowSign, packCenterY + jawRadius, 0]}
        >
          <TechnicalMesh
            geometry={geoms.crimperShaft}
            color={CAD_PALETTE.stainlessPolished}
            rotation={[Math.PI / 2, 0, 0]}
            edgeThreshold={EDGE_THRESHOLD.CURVED}
          />
          <TechnicalMesh
            geometry={geoms.crimperHub}
            color={CAD_PALETTE.hmiSlate}
            rotation={[Math.PI / 2, 0, 0]}
            edgeThreshold={EDGE_THRESHOLD.CURVED}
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
        </group>

        {/* Lower Counter-Rotating Anvil Crimper Shaft */}
        <group
          ref={lowerCrimperRef}
          position={[U_CRIMPER * flowSign, packCenterY - jawRadius, 0]}
        >
          <TechnicalMesh
            geometry={geoms.crimperShaft}
            color={CAD_PALETTE.stainlessPolished}
            rotation={[Math.PI / 2, 0, 0]}
            edgeThreshold={EDGE_THRESHOLD.CURVED}
          />
          <TechnicalMesh
            geometry={geoms.crimperHub}
            color={CAD_PALETTE.hmiSlate}
            rotation={[Math.PI / 2, 0, 0]}
            edgeThreshold={EDGE_THRESHOLD.CURVED}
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
            position={[(U_DISCHARGE_START + U_DISCHARGE_END) * 0.5 * flowSign, DECK_HEIGHT_M - 0.044, side * railZ]}
            selected={selectedSpecId === 'discharge-conveyor'}
            onSelect={selectHandler('discharge-conveyor')}
          />
        ))}
        <TechnicalMesh
          geometry={geoms.dischargeBelt}
          color={CAD_PALETTE.beltFoodBlue}
          position={[(U_DISCHARGE_START + U_DISCHARGE_END) * 0.5 * flowSign, DECK_HEIGHT_M - 0.036, 0]}
          selected={selectedSpecId === 'discharge-conveyor'}
          onSelect={selectHandler('discharge-conveyor')}
        />
        {[U_DISCHARGE_START + 0.03, U_DISCHARGE_END - 0.03].map((u, idx) => (
          <group
            key={idx}
            ref={(el) => {
              dischargeRollerRefs.current[idx] = el;
            }}
            position={[u * flowSign, DECK_HEIGHT_M - 0.036, 0]}
          >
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

      {/* ⑧ Framed Gull-Wing Safety Enclosure (strictly guarding fin-seal & crimpers: u ∈ [-0.13, +0.85], clears dischargeBelt!) */}
      <group position={getOffset('safety-guarding')}>
        {guardAlpha > 0.03 && (
          <group position={[0.36 * flowSign, 0, 0]}>
            <TechnicalMesh
              geometry={geoms.guardTopGlass}
              color={CAD_PALETTE.guardPolycarb}
              position={[0, 1.4, -0.02 + railZ * 0.25]}
              opacity={guardAlpha}
              renderOrder={RENDER_ORDER.SAFETY_GUARD}
              edges={false}
              onSelect={selectHandler('safety-guarding')}
            />
            <TechnicalMesh
              geometry={geoms.guardFrontGlass}
              color={CAD_PALETTE.guardPolycarb}
              position={[0, 1.16, railZ + 0.1]}
              opacity={guardAlpha}
              renderOrder={RENDER_ORDER.SAFETY_GUARD}
              edges={false}
              selected={selectedSpecId === 'safety-guarding'}
              onSelect={selectHandler('safety-guarding')}
            />
            {[-0.49, 0.49].map((du, idx) => (
              <TechnicalMesh
                key={idx}
                geometry={geoms.guardEndGlass}
                color={CAD_PALETTE.guardPolycarb}
                position={[du * flowSign, 1.16, -0.02 + railZ * 0.25]}
                opacity={guardAlpha * 0.8}
                renderOrder={RENDER_ORDER.SAFETY_GUARD}
                edges={false}
              />
            ))}
            {/* Crisp Aluminum Framing Rails */}
            {[1.4, 0.92].map((y, idx) => (
              <TechnicalMesh
                key={idx}
                geometry={geoms.guardFrameLong}
                color={CAD_PALETTE.stainlessPolished}
                position={[0, y, railZ + 0.1]}
                opacity={Math.min(1, guardAlpha + 0.55)}
                renderOrder={RENDER_ORDER.SAFETY_GUARD}
              />
            ))}
            {[-0.49, 0, 0.49].map((du, idx) => (
              <TechnicalMesh
                key={idx}
                geometry={geoms.guardFramePost}
                color={CAD_PALETTE.stainlessPolished}
                position={[du * flowSign, 1.16, railZ + 0.1]}
                opacity={Math.min(1, guardAlpha + 0.55)}
                renderOrder={RENDER_ORDER.SAFETY_GUARD}
              />
            ))}
            <TechnicalMesh
              geometry={geoms.guardHandle}
              color={CAD_PALETTE.hmiSlate}
              position={[0, 1.0, railZ + 0.128]}
              rotation={[0, 0, Math.PI / 2]}
              edges={false}
            />
          </group>
        )}

        <SpecPin3D
          spec={SPEC_MAP['safety-guarding']}
          lang={lang}
          position={[0.36 * flowSign, 1.44, railZ + 0.1]}
          selected={selectedSpecId === 'safety-guarding'}
          visible={showSpecPins}
          onSelect={setSelectedSpecId}
        />
      </group>

      {/* ⑨ Articulated HMI Swing Arm (shifted right to u=0.90 so crimpers stay unobstructed in ISO FRT!) & 3-Tier Andon Tower */}
      <group position={getOffset('hmi-arm')}>
        <TechnicalMesh
          geometry={geoms.hmiPost}
          color={CAD_PALETTE.stainlessPolished}
          position={[0.9 * flowSign, 1.54, -0.26]}
          edgeThreshold={EDGE_THRESHOLD.CURVED}
        />
        <TechnicalMesh
          geometry={geoms.hmiBoom}
          color={CAD_PALETTE.stainlessPolished}
          position={[0.9 * flowSign, 1.66, 0.04]}
          rotation={[Math.PI / 2, 0, 0]}
          edgeThreshold={EDGE_THRESHOLD.CURVED}
        />
        <TechnicalMesh
          geometry={geoms.hmiDrop}
          color={CAD_PALETTE.stainlessPolished}
          position={[0.9 * flowSign, 1.6, 0.34]}
          edgeThreshold={EDGE_THRESHOLD.CURVED}
        />
        <group position={[0.9 * flowSign, 1.52, 0.35]} rotation={[-0.18, 0, 0]}>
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

        {/* 3-Tier LED Andon Stack Light */}
        <TechnicalMesh
          geometry={geoms.stackPole}
          color={CAD_PALETTE.stainlessPolished}
          position={[1.0 * flowSign, 1.52, -0.44]}
          edgeThreshold={EDGE_THRESHOLD.CURVED}
        />
        {[
          { y: 1.66, color: derived.warnings.length > 0 ? '#94A3B8' : '#10B981' },
          { y: 1.705, color: derived.warnings.length > 0 ? '#F59E0B' : '#94A3B8' },
          { y: 1.75, color: '#CBD5E1' },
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
          position={[0.9 * flowSign, 1.74, 0.35]}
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
