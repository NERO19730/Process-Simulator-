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
} from '../../primitives3d/OperatorAccessibility3D';
import { createHmiFaceplateTexture } from '../../primitives3d/cadGeometry';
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
const WALL_THICKNESS_M = 0.22;

/**
 * Guardrail #4: Solid thick-walled annular sector using LatheGeometry (phiStart, phiLength)
 * PLUS exact solid radial cross-section Cap Meshes at both cut faces (zero ClippingPlane).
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

  const a0 = pt(rIn, y0, phiA);
  const a1 = pt(rOut, y0, phiA);
  const a2 = pt(rOut, y1, phiA);
  const a3 = pt(rIn, y1, phiA);

  const b0 = pt(rIn, y0, phiB);
  const b1 = pt(rOut, y0, phiB);
  const b2 = pt(rOut, y1, phiB);
  const b3 = pt(rIn, y1, phiB);

  const positions = new Float32Array([
    ...a0, ...a1, ...a2,
    ...a0, ...a2, ...a3,
    ...b0, ...b2, ...b1,
    ...b0, ...b3, ...b2,
  ]);

  const capGeom = new THREE.BufferGeometry();
  capGeom.setAttribute('position', new THREE.BufferAttribute(positions, 3));
  capGeom.computeVertexNormals();

  return { bodyGeom, capGeom };
}

/**
 * Hemispherical membrane dome built with LatheGeometry so its (r*sin(phi), y, r*cos(phi))
 * azimuth matches buildSolidAnnularCutaway with zero rotation offset and seats flush at y = 0.
 */
function buildDomeLathe(
  radius: number,
  phiStart: number,
  phiLength: number,
  radialSegments = 48,
  latSegments = 18,
): THREE.LatheGeometry {
  const pts: THREE.Vector2[] = [];
  for (let i = 0; i <= latSegments; i++) {
    const theta = (Math.PI * 0.5) * (1 - i / latSegments);
    pts.push(
      new THREE.Vector2(Math.max(0.002, radius * Math.sin(theta)), radius * Math.cos(theta)),
    );
  }
  return new THREE.LatheGeometry(pts, radialSegments, phiStart, phiLength);
}

/**
 * Helper to create a structural beam connecting two 3D points (no floating stubs!).
 */
function buildStrutTransform(
  a: [number, number, number],
  b: [number, number, number],
): { position: [number, number, number]; quaternion: THREE.Quaternion; length: number } {
  const va = new THREE.Vector3(...a);
  const vb = new THREE.Vector3(...b);
  const mid = va.clone().add(vb).multiplyScalar(0.5);
  const dir = vb.clone().sub(va);
  const length = dir.length();
  const q = new THREE.Quaternion().setFromUnitVectors(
    new THREE.Vector3(0, 1, 0),
    dir.normalize(),
  );
  return { position: [mid.x, mid.y, mid.z], quaternion: q, length };
}

interface BubbleSeed {
  rNorm: number;
  phiFrac: number; // strictly inside [0.06, 0.94] of intact phiLength!
  speed: number;
  phase: number;
  radius: number;
}

export const BiodigesterScene: React.FC<BiodigesterSceneProps> = ({ params }) => {
  const lang = useSimulatorStore((s) => s.lang);
  const showSpecPins = useSimulatorStore((s) => s.showSpecPins);
  const showPorts = useSimulatorStore((s) => s.showPorts);
  const showOperatorAccess = useSimulatorStore((s) => s.showOperatorAccess);
  const serviceAccessMode = useSimulatorStore((s) => s.serviceAccessMode);
  const selectedSpecId = useSimulatorStore((s) => s.selectedSpecId);
  const setSelectedSpecId = useSimulatorStore((s) => s.setSelectedSpecId);

  const flowSign = getFlowSign(params.flowDirection);
  const explodeT = params.explode / 100;
  const domeAlpha = params.guardOpacity / 100;
  const isSubmersible = params.agitatorType === 'submersibleMast';
  const isExternalHx = params.heatingType === 'externalExchanger';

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

  // Center cutaway opening cleanly facing +Z camera (phi = 0 is +Z in LatheGeometry)
  const cutawayRad = (Math.min(210, Math.max(0, params.cutawayAngleDeg)) * Math.PI) / 180;
  const phiStart = cutawayRad / 2;
  const phiLength = Math.max(0.4, Math.PI * 2 - cutawayRad);
  const phiMid = phiStart + phiLength * 0.5;
  const isCutOpen = cutawayRad > 0.05;

  const agitatorRef = useRef<THREE.Group | null>(null);
  const submersiblePropRef = useRef<THREE.Group | null>(null);
  const innerGasBagRef = useRef<THREE.Mesh | null>(null);
  const bubbleMeshRef = useRef<THREE.InstancedMesh | null>(null);
  const dummyObj = useMemo(() => new THREE.Object3D(), []);

  // Live procedural biogas analyzer / PLC faceplate texture (0 KB external assets)
  const hmiTexture = useMemo(() => {
    if (serviceAccessMode) {
      const title = lang === 'zh' ? 'AD-CSTR-520 · 检修安全模式' : 'AD-CSTR-520 · SERVICE MODE';
      return createHmiFaceplateTexture(title, 'SAFE / VENT', '#F59E0B');
    }
    const title = `AD-CSTR-520 · CH4 ${Math.round(params.ch4FractionPct)}%`;
    const readout = `${derived.dailyBiogasNm3d.toFixed(0)} Nm³/d`;
    return createHmiFaceplateTexture(title, readout, '#10B981');
  }, [lang, params.ch4FractionPct, derived.dailyBiogasNm3d, serviceAccessMode]);

  useEffect(() => {
    return () => {
      hmiTexture.dispose();
    };
  }, [hmiTexture]);

  // Deterministic bubble seeds strictly confined inside the intact liquid wedge
  const bubbleSeeds = useMemo<BubbleSeed[]>(() => {
    const arr: BubbleSeed[] = [];
    for (let i = 0; i < BUBBLE_COUNT; i++) {
      const s1 = ((i * 73 + 19) % 97) / 97;
      const s2 = ((i * 41 + 7) % 89) / 89;
      const s3 = ((i * 29 + 53) % 83) / 83;
      arr.push({
        rNorm: 0.16 + 0.72 * Math.sqrt(s1),
        phiFrac: 0.06 + 0.88 * s2,
        speed: 0.24 + s3 * 0.34,
        phase: (i / BUBBLE_COUNT) % 1,
        radius: 0.026 + s2 * 0.028,
      });
    }
    return arr;
  }, []);

  const geoms = useMemo(() => {
    const gritTop = liqH * 0.14;
    const slurryTop = liqH * 0.88;
    const scumTop = liqH;
    const gasTop = effectiveHeightM - 0.04;

    const shell = buildSolidAnnularCutaway(rIn, rOut, 0, effectiveHeightM, phiStart, phiLength, 56);
    const curb = buildSolidAnnularCutaway(
      rIn - 0.02,
      rOut + 0.08,
      effectiveHeightM - 0.12,
      effectiveHeightM + 0.04,
      phiStart,
      phiLength,
      56,
    );
    const claddingBand = buildSolidAnnularCutaway(
      rOut + 0.002,
      rOut + 0.028,
      effectiveHeightM * 0.48,
      effectiveHeightM * 0.54,
      phiStart,
      phiLength,
      56,
    );

    const grit = buildSolidAnnularCutaway(0.09, rIn - 0.015, 0.02, gritTop, phiStart, phiLength, 44);
    const slurry = buildSolidAnnularCutaway(0.09, rIn - 0.015, gritTop, slurryTop, phiStart, phiLength, 44);
    const scum = buildSolidAnnularCutaway(0.09, rIn - 0.015, slurryTop, scumTop, phiStart, phiLength, 44);
    const gasZone = buildSolidAnnularCutaway(
      0.09,
      rIn - 0.02,
      scumTop,
      Math.max(scumTop + 0.15, gasTop),
      phiStart,
      phiLength,
      40,
    );

    // 4 Stacked Horizontal C-Shaped Wall-Mounted Heating Coils (strictly inside intact wall!)
    const coilRadius = rIn - 0.11;
    const coilMargin = isCutOpen ? 0.09 : 0.02;
    const coilArcLen = Math.max(0.4, phiLength - coilMargin * 2);
    const coilArcStart = phiStart + coilMargin;
    const coilLevels = [0.22, 0.38, 0.54, 0.7].map((f) => liqH * f);
    const cCoilGeoms = coilLevels.map((yLevel) => {
      const pts: THREE.Vector3[] = [];
      const steps = 40;
      for (let i = 0; i <= steps; i++) {
        const phi = coilArcStart + (coilArcLen * i) / steps;
        pts.push(new THREE.Vector3(coilRadius * Math.sin(phi), yLevel, coilRadius * Math.cos(phi)));
      }
      const curve = new THREE.CatmullRomCurve3(pts);
      return new THREE.TubeGeometry(curve, 44, 0.036, 10, false);
    });

    // Tapered Hydrofoil Agitator Blade (ExtrudeGeometry) — tip strictly clear of heating coils!
    const bladeLen = Math.max(0.55, rIn * 0.58);
    const bladeShape = new THREE.Shape();
    bladeShape.moveTo(0.08, -0.09);
    bladeShape.lineTo(bladeLen, -0.045);
    bladeShape.lineTo(bladeLen, 0.045);
    bladeShape.lineTo(0.08, 0.09);
    bladeShape.closePath();
    const hydrofoilBlade = new THREE.ExtrudeGeometry(bladeShape, {
      depth: 0.024,
      bevelEnabled: false,
    });
    hydrofoilBlade.translate(0, 0, -0.012);

    // Intact-Wall-Anchored Agitator Bridge Struts (anchored on solid curb ring at 22% & 78% of intact arc)
    const rAnchor = (rIn + rOut) * 0.5;
    const phiAnchorL = phiStart + phiLength * 0.22;
    const phiAnchorR = phiStart + phiLength * 0.78;
    const yCurbTop = SLAB_HEIGHT_M + effectiveHeightM + 0.04;
    const yHubPedestal = SLAB_HEIGHT_M + effectiveHeightM + 0.14;
    const strutL = buildStrutTransform(
      [rAnchor * Math.sin(phiAnchorL), yCurbTop, rAnchor * Math.cos(phiAnchorL)],
      [0, yHubPedestal, 0],
    );
    const strutR = buildStrutTransform(
      [rAnchor * Math.sin(phiAnchorR), yCurbTop, rAnchor * Math.cos(phiAnchorR)],
      [0, yHubPedestal, 0],
    );

    // Flanged 90-degree Elbow Feed Pipe (-flowSign) & Effluent Pipe (+flowSign) meeting intact rear-side wall
    const wallNozzleZ = -0.78;
    const wallNozzleX = Math.sqrt(Math.max(0.25, rOut * rOut - wallNozzleZ * wallNozzleZ));
    const feedPortX = rOut + 0.78;
    const feedCurve = new THREE.CatmullRomCurve3([
      new THREE.Vector3(-feedPortX * flowSign, 0.9, 0),
      new THREE.Vector3(-(rOut + 0.45) * flowSign, 0.9, -0.22),
      new THREE.Vector3(-(rOut + 0.24) * flowSign, 0.9, wallNozzleZ),
      new THREE.Vector3(-wallNozzleX * flowSign, 0.9, wallNozzleZ),
    ]);
    const feedElbowPipe = new THREE.TubeGeometry(feedCurve, 28, 0.062, 12, false);

    const effCurve = new THREE.CatmullRomCurve3([
      new THREE.Vector3(wallNozzleX * flowSign, 0.9, wallNozzleZ),
      new THREE.Vector3((rOut + 0.26) * flowSign, 0.9, wallNozzleZ),
      new THREE.Vector3((rOut + 0.48) * flowSign, 0.9, -0.22),
      new THREE.Vector3(feedPortX * flowSign, 0.9, 0),
    ]);
    const effluentElbowPipe = new THREE.TubeGeometry(effCurve, 28, 0.066, 12, false);

    const gasTakeoffY = SLAB_HEIGHT_M + effectiveHeightM * 0.86;
    const gasCurve = new THREE.CatmullRomCurve3([
      new THREE.Vector3(wallNozzleX * flowSign, gasTakeoffY, wallNozzleZ),
      new THREE.Vector3((rOut + 0.36) * flowSign, gasTakeoffY, wallNozzleZ),
      new THREE.Vector3((rOut + 0.56) * flowSign, gasTakeoffY - 0.16, wallNozzleZ),
      new THREE.Vector3((rOut + 0.78) * flowSign, gasTakeoffY, wallNozzleZ),
    ]);
    const gasElbowPipe = new THREE.TubeGeometry(gasCurve, 24, 0.048, 12, false);

    // Guide-Mast Submersible Agitator geometry (strictly inside intact liquid wedge!)
    const phiMast = phiStart + phiLength * 0.58;
    const rMast = Math.max(0.55, rIn - 0.3);
    const mastClampY = SLAB_HEIGHT_M + effectiveHeightM + 0.04;
    const mastMotorY = SLAB_HEIGHT_M + liqH * 0.44;
    const mastClampStrut = buildStrutTransform(
      [rAnchor * Math.sin(phiMast), mastClampY, rAnchor * Math.cos(phiMast)],
      [rMast * Math.sin(phiMast), mastClampY, rMast * Math.cos(phiMast)],
    );
    const propRadius = Math.min(0.3, Math.max(0.18, rIn * 0.21));
    const mastCableLen = Math.max(0.4, mastClampY + 0.12 - (mastMotorY + 0.12));

    // External 3-Pass Tube-in-Tube Sludge Heat Exchanger Skid (rear-upstream side, clear of feed elbow z=-0.78)
    const exchX = -(rOut + 0.66) * flowSign;
    const exchZ = -1.16;
    const hxNozzleZ = -1.04;
    const hxNozzleX = Math.sqrt(Math.max(0.25, rOut * rOut - hxNozzleZ * hxNozzleZ));
    const hxBotY = 0.32;
    const hxMidY = 0.53;
    const hxTopY = 0.74;
    const hxPipeBotCurve = new THREE.CatmullRomCurve3([
      new THREE.Vector3(exchX, hxBotY, exchZ),
      new THREE.Vector3(-(rOut + 0.32) * flowSign, hxBotY, -1.12),
      new THREE.Vector3(-hxNozzleX * flowSign, hxBotY, hxNozzleZ),
    ]);
    const hxPipeTopCurve = new THREE.CatmullRomCurve3([
      new THREE.Vector3(exchX, hxTopY, exchZ),
      new THREE.Vector3(-(rOut + 0.32) * flowSign, hxTopY, -1.12),
      new THREE.Vector3(-hxNozzleX * flowSign, hxTopY, hxNozzleZ),
    ]);
    const hxTieInBot = new THREE.TubeGeometry(hxPipeBotCurve, 20, 0.042, 10, false);
    const hxTieInTop = new THREE.TubeGeometry(hxPipeTopCurve, 20, 0.042, 10, false);

    const domeH = effectiveDiameterM * 0.28;

    return {
      foundationPad: new THREE.CylinderGeometry(rOut + 0.4, rOut + 0.48, SLAB_HEIGHT_M, 52),
      shellBody: shell.bodyGeom,
      shellCap: shell.capGeom,
      curbBody: curb.bodyGeom,
      curbCap: curb.capGeom,
      claddingBody: claddingBand.bodyGeom,
      claddingCap: claddingBand.capGeom,
      manwayRing: new THREE.CylinderGeometry(0.32, 0.32, 0.16, 22),
      ladderRail: new THREE.CylinderGeometry(0.018, 0.018, effectiveHeightM + 0.18, 10),
      ladderRung: new THREE.CylinderGeometry(0.011, 0.011, 0.42, 8),

      gritBody: grit.bodyGeom,
      gritCap: grit.capGeom,
      slurryBody: slurry.bodyGeom,
      slurryCap: slurry.capGeom,
      scumBody: scum.bodyGeom,
      scumCap: scum.capGeom,
      gasBody: gasZone.bodyGeom,

      // Agitator & Anchored Bridge
      bridgeStrutL: new THREE.BoxGeometry(0.14, strutL.length, 0.18),
      bridgeStrutR: new THREE.BoxGeometry(0.14, strutR.length, 0.18),
      bridgeAnchorPad: new THREE.BoxGeometry(0.28, 0.06, 0.28),
      hubPedestal: new THREE.CylinderGeometry(0.26, 0.3, 0.14, 22),
      driveMotor: new THREE.CylinderGeometry(0.19, 0.21, 0.52, 20),
      agitatorShaft: new THREE.CylinderGeometry(0.056, 0.056, effectiveHeightM + 0.38, 18),
      agitatorHub: new THREE.CylinderGeometry(0.13, 0.13, 0.14, 18),
      hydrofoilBlade,
      bafflePlate: new THREE.BoxGeometry(0.026, liqH * 0.78, 0.22),

      // Submersible Guide-Mast Mixer (SUMA OPTIMIX archetype)
      mastSquareBeam: new THREE.BoxGeometry(0.08, effectiveHeightM + 0.04, 0.08),
      mastFloorSocket: new THREE.BoxGeometry(0.22, 0.04, 0.22),
      mastWinchHousing: new THREE.BoxGeometry(0.28, 0.24, 0.28),
      mastClampArm: new THREE.BoxGeometry(0.08, mastClampStrut.length, 0.1),
      mastWinchDrum: new THREE.CylinderGeometry(0.055, 0.055, 0.18, 14),
      mastWinchCrank: new THREE.BoxGeometry(0.025, 0.18, 0.025),
      mastCable: new THREE.CylinderGeometry(0.008, 0.008, mastCableLen, 8),
      mastSlideBracket: new THREE.BoxGeometry(0.13, 0.18, 0.13),
      subMotorBody: new THREE.CylinderGeometry(0.11, 0.12, 0.46, 18),
      subPropShroud: new THREE.TorusGeometry(propRadius + 0.025, 0.016, 10, 24),
      subPropHub: new THREE.CylinderGeometry(0.045, 0.045, 0.09, 14),
      subPropBlade: new THREE.BoxGeometry(0.06, propRadius, 0.018),

      // C-Coils & Vertical Supply/Return Manifolds
      cCoilGeoms,
      coilManifoldVert: new THREE.CylinderGeometry(0.044, 0.044, coilLevels[3] - coilLevels[0] + 0.2, 12),

      // External 3-Pass Tube-in-Tube Heat Exchanger Skid
      hxFootDisc: new THREE.CylinderGeometry(0.068, 0.075, 0.024, 16),
      hxSupportLeg: new THREE.CylinderGeometry(0.028, 0.028, 0.78, 12),
      hxOuterTube: new THREE.CylinderGeometry(0.068, 0.068, 0.86, 18),
      hxEndFlange: new THREE.CylinderGeometry(0.09, 0.09, 0.032, 18),
      hxUBend: new THREE.BoxGeometry(0.09, 0.26, 0.14),
      hxTieInBot,
      hxTieInTop,

      // Bubbles
      bubbleSphere: new THREE.SphereGeometry(1, 10, 10),

      // Piping & Skids
      pumpSkid: new THREE.BoxGeometry(0.76, 0.12, 0.56),
      pumpStator: new THREE.CylinderGeometry(0.11, 0.11, 0.58, 18),
      feedHopper: new THREE.CylinderGeometry(0.24, 0.12, 0.38, 18),
      feedElbowPipe,
      effluentElbowPipe,
      gasElbowPipe,
      nozzleFlange: new THREE.CylinderGeometry(0.13, 0.13, 0.04, 18),
      condensatePot: new THREE.CylinderGeometry(0.2, 0.2, 0.82, 22),
      condensateBaseFlange: new THREE.CylinderGeometry(0.26, 0.26, 0.04, 22),
      condensateDropPipe: new THREE.CylinderGeometry(
        0.036,
        0.036,
        Math.max(0.4, gasTakeoffY - 0.16 - 0.82),
        12,
      ),
      syphonStandpipe: new THREE.CylinderGeometry(0.08, 0.08, liqH * 0.65, 16),

      // Local Biogas PLC / CH4 Analyzer HMI Pedestal
      hmiPedestalPost: new THREE.CylinderGeometry(0.024, 0.024, 1.24, 12),
      hmiBox: new THREE.BoxGeometry(0.36, 0.25, 0.042),
      hmiScreenPlane: new THREE.PlaneGeometry(0.31, 0.2),

      // Double-Membrane Dome, Support Air Blower & Anchored PRV
      outerDome: buildDomeLathe(rOut, phiStart, phiLength, 48, 20),
      innerGasCushion: buildDomeLathe(rIn * 0.96, phiStart, phiLength, 40, 16),
      prvRiser: new THREE.CylinderGeometry(0.055, 0.055, 0.38, 14),
      prvBody: new THREE.CylinderGeometry(0.1, 0.11, 0.26, 18),
      blowerBase: new THREE.BoxGeometry(0.32, 0.04, 0.26),
      blowerHousing: new THREE.CylinderGeometry(0.12, 0.12, 0.16, 18),
      blowerDuct: new THREE.BoxGeometry(0.22, 0.09, 0.12),

      strutL,
      strutR,
      phiMast,
      rMast,
      mastClampY,
      mastMotorY,
      mastClampStrut,
      mastCableLen,
      propRadius,
      exchX,
      exchZ,
      hxNozzleX,
      hxNozzleZ,
      hxBotY,
      hxMidY,
      hxTopY,
      coilRadius,
      coilArcStart,
      coilArcLen,
      coilLevels,
      wallNozzleX,
      wallNozzleZ,
      gasTakeoffY,
      domeScaleY: domeH / rOut,
      phiAnchorL,
      phiAnchorR,
      rAnchor,
    };
  }, [effectiveDiameterM, effectiveHeightM, rIn, rOut, liqH, phiStart, phiLength, isCutOpen, flowSign]);

  useEffect(() => {
    return () => {
      Object.values(geoms).forEach((val) => {
        if (val instanceof THREE.BufferGeometry) {
          val.dispose();
        } else if (Array.isArray(val)) {
          val.forEach((item) => {
            if (item instanceof THREE.BufferGeometry) item.dispose();
          });
        }
      });
    };
  }, [geoms]);

  // Guardrail #8: Pure deterministic simTime animation with bubbles confined inside intact wedge
  useFrame(() => {
    const tSec = simClock.time;
    const omegaRadSec = (params.agitatorRpm * Math.PI * 2) / 60;

    if (agitatorRef.current && !isSubmersible) {
      agitatorRef.current.rotation.y = tSec * omegaRadSec * flowSign;
    }

    if (submersiblePropRef.current && isSubmersible) {
      submersiblePropRef.current.rotation.z = tSec * omegaRadSec * 2.5 * flowSign;
    }

    if (innerGasBagRef.current) {
      const breath = 0.84 + 0.06 * Math.sin(tSec * 1.3);
      innerGasBagRef.current.scale.set(1, geoms.domeScaleY * breath, 1);
    }

    const inst = bubbleMeshRef.current;
    if (inst) {
      const gasRateBoost = Math.min(2.2, Math.max(0.55, derived.dailyBiogasNm3d / 550));
      const minY = SLAB_HEIGHT_M + liqH * 0.15;
      const travelH = Math.max(0.5, liqH * 0.82);

      for (let i = 0; i < BUBBLE_COUNT; i++) {
        const b = bubbleSeeds[i];
        const progress = (b.phase + tSec * b.speed * 0.25 * gasRateBoost) % 1;
        const y = minY + progress * travelH;
        const r = b.rNorm * (rIn - 0.24);
        // Gentle oscillation (plus tangential swirl in submersible mode) strictly INSIDE [0.06, 0.94]
        const swirl = isSubmersible ? Math.sin(tSec * 0.65 * flowSign + progress * 2.4) * 0.04 : 0;
        const wobble = Math.sin(tSec * 1.2 + i) * 0.03 + swirl;
        const clampedFrac = Math.min(0.94, Math.max(0.06, b.phiFrac + wobble));
        const phi = phiStart + clampedFrac * phiLength;

        dummyObj.position.set(r * Math.sin(phi), y, r * Math.cos(phi));
        const grow = b.radius * (0.72 + 0.52 * progress);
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

  const phiPrv = phiStart + phiLength * 0.72;
  const phiManway = phiStart + phiLength * 0.5;
  const phiLadder = phiStart + phiLength * 0.4;

  return (
    <group name="BiodigesterAssembly">
      {/* ① Reinforced Concrete Foundation Pad */}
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

      {/* ② Double-Wall Insulated Digester Shell + Concrete Curb + Manway & Ladder */}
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
          <TechnicalMesh
            geometry={geoms.curbBody}
            color={CAD_PALETTE.frameBaseDark}
            edgeThreshold={EDGE_THRESHOLD.CURVED}
            doubleSided
          />
          {geoms.curbCap && (
            <TechnicalMesh geometry={geoms.curbCap} color="#475569" edgeThreshold={12} doubleSided />
          )}
          <TechnicalMesh
            geometry={geoms.claddingBody}
            color="#64748B"
            edgeThreshold={EDGE_THRESHOLD.CURVED}
            doubleSided
          />

          {/* Exterior Bolted Manway Hatch on intact rear wall */}
          <group
            position={[(rOut + 0.04) * Math.sin(phiManway), 1.05, (rOut + 0.04) * Math.cos(phiManway)]}
            rotation={[0, phiManway, 0]}
          >
            <TechnicalMesh
              geometry={geoms.manwayRing}
              color={CAD_PALETTE.stainlessPolished}
              rotation={[Math.PI / 2, 0, 0]}
              edgeThreshold={EDGE_THRESHOLD.CURVED}
            />
          </group>

          {/* Exterior Vertical Access Ladder */}
          <group
            position={[(rOut + 0.14) * Math.sin(phiLadder), effectiveHeightM * 0.5, (rOut + 0.14) * Math.cos(phiLadder)]}
            rotation={[0, phiLadder, 0]}
          >
            {[-0.21, 0.21].map((dx, i) => (
              <TechnicalMesh
                key={i}
                geometry={geoms.ladderRail}
                color={CAD_PALETTE.hmiSlate}
                position={[dx, 0, 0]}
                edges={false}
              />
            ))}
            {Array.from({ length: Math.max(4, Math.floor(effectiveHeightM / 0.55)) }).map((_, i, arr) => {
              const ly = -effectiveHeightM * 0.42 + (i / Math.max(1, arr.length - 1)) * (effectiveHeightM * 0.84);
              return (
                <TechnicalMesh
                  key={i}
                  geometry={geoms.ladderRung}
                  color={CAD_PALETTE.hmiSlate}
                  position={[0, ly, 0]}
                  rotation={[0, 0, Math.PI / 2]}
                  edges={false}
                />
              );
            })}
          </group>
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

      {/* ③ 4-Layer Stratified Media & Sector-Confined Rising Biogas Bubbles */}
      <group position={getOffset('stratified-media')}>
        <group position={[0, SLAB_HEIGHT_M, 0]}>
          <TechnicalMesh
            geometry={geoms.gritBody}
            color={CAD_PALETTE.gritLayer}
            opacity={0.78}
            renderOrder={RENDER_ORDER.INTERNAL_MEDIA}
            edgeThreshold={EDGE_THRESHOLD.CURVED}
            doubleSided
            onSelect={selectHandler('stratified-media')}
          />
          {geoms.gritCap && (
            <TechnicalMesh
              geometry={geoms.gritCap}
              color="#334155"
              opacity={0.72}
              renderOrder={RENDER_ORDER.INTERNAL_MEDIA}
              edgeThreshold={15}
              doubleSided
            />
          )}

          <TechnicalMesh
            geometry={geoms.slurryBody}
            color={CAD_PALETTE.slurryDark}
            opacity={0.34}
            renderOrder={RENDER_ORDER.INTERNAL_MEDIA}
            edgeThreshold={EDGE_THRESHOLD.CURVED}
            doubleSided
            selected={selectedSpecId === 'stratified-media'}
            onSelect={selectHandler('stratified-media')}
          />
          {geoms.slurryCap && (
            <TechnicalMesh
              geometry={geoms.slurryCap}
              color="#92400E"
              opacity={0.32}
              renderOrder={RENDER_ORDER.INTERNAL_MEDIA}
              edgeThreshold={15}
              doubleSided
            />
          )}

          <TechnicalMesh
            geometry={geoms.scumBody}
            color={CAD_PALETTE.scumAmber}
            opacity={0.58}
            renderOrder={RENDER_ORDER.INTERNAL_MEDIA}
            edgeThreshold={EDGE_THRESHOLD.CURVED}
            doubleSided
          />
          {geoms.scumCap && (
            <TechnicalMesh
              geometry={geoms.scumCap}
              color="#F59E0B"
              opacity={0.55}
              renderOrder={RENDER_ORDER.INTERNAL_MEDIA}
              edgeThreshold={15}
              doubleSided
            />
          )}

          <TechnicalMesh
            geometry={geoms.gasBody}
            color="#38BDF8"
            opacity={0.14}
            renderOrder={RENDER_ORDER.INTERNAL_MEDIA}
            edges={false}
            doubleSided
          />
        </group>

        {/* 84 Sector-Confined Rising Biogas Bubbles (clearly visible inside translucent liquid!) */}
        <instancedMesh
          ref={bubbleMeshRef}
          args={[geoms.bubbleSphere, undefined, BUBBLE_COUNT]}
          renderOrder={RENDER_ORDER.OPAQUE}
        >
          <meshStandardMaterial
            color="#7DD3FC"
            emissive="#0284C7"
            emissiveIntensity={0.24}
            roughness={0.2}
            metalness={0.05}
          />
        </instancedMesh>

        <SpecPin3D
          spec={SPEC_MAP['stratified-media']}
          lang={lang}
          position={[rIn * 0.45 * Math.sin(phiMid), SLAB_HEIGHT_M + liqH * 0.52, rIn * 0.45 * Math.cos(phiMid)]}
          selected={selectedSpecId === 'stratified-media'}
          visible={showSpecPins}
          onSelect={setSelectedSpecId}
        />
      </group>

      {/* ④ Configurable Agitator: Central Hydrofoil Paddle OR Guide-Mast Submersible Mixer */}
      <group position={getOffset('central-agitator')}>
        {!isSubmersible ? (
          <>
            {/* V-shaped bridge legs anchored strictly on the intact rear curb ring (ZERO floating ends!) */}
            <mesh
              geometry={geoms.bridgeStrutL}
              position={geoms.strutL.position}
              quaternion={geoms.strutL.quaternion}
              onClick={(e) => {
                e.stopPropagation();
                setSelectedSpecId('central-agitator');
              }}
            >
              <meshStandardMaterial color={CAD_PALETTE.stainlessPolished} roughness={0.55} metalness={0.2} />
            </mesh>
            <mesh
              geometry={geoms.bridgeStrutR}
              position={geoms.strutR.position}
              quaternion={geoms.strutR.quaternion}
              onClick={(e) => {
                e.stopPropagation();
                setSelectedSpecId('central-agitator');
              }}
            >
              <meshStandardMaterial color={CAD_PALETTE.stainlessPolished} roughness={0.55} metalness={0.2} />
            </mesh>
            {[geoms.phiAnchorL, geoms.phiAnchorR].map((phi, i) => (
              <TechnicalMesh
                key={i}
                geometry={geoms.bridgeAnchorPad}
                color={CAD_PALETTE.frameBaseDark}
                position={[geoms.rAnchor * Math.sin(phi), SLAB_HEIGHT_M + effectiveHeightM + 0.05, geoms.rAnchor * Math.cos(phi)]}
              />
            ))}
            {/* Anti-vortex interior baffles on intact rear wall */}
            {[phiStart + phiLength * 0.35, phiStart + phiLength * 0.65].map((phi, i) => (
              <group
                key={i}
                position={[(rIn - 0.14) * Math.sin(phi), SLAB_HEIGHT_M + liqH * 0.45, (rIn - 0.14) * Math.cos(phi)]}
                rotation={[0, phi, 0]}
              >
                <TechnicalMesh geometry={geoms.bafflePlate} color={CAD_PALETTE.frameBaseDark} />
              </group>
            ))}

            {/* Top Gearbox Pedestal & Drive Motor */}
            <TechnicalMesh
              geometry={geoms.hubPedestal}
              color={CAD_PALETTE.frameBaseDark}
              position={[0, SLAB_HEIGHT_M + effectiveHeightM + 0.14, 0]}
              edgeThreshold={EDGE_THRESHOLD.CURVED}
            />
            <TechnicalMesh
              geometry={geoms.driveMotor}
              color={CAD_PALETTE.beltFoodBlue}
              position={[0, SLAB_HEIGHT_M + effectiveHeightM + 0.46, 0]}
              edgeThreshold={EDGE_THRESHOLD.CURVED}
              selected={selectedSpecId === 'central-agitator'}
              onSelect={selectHandler('central-agitator')}
            />

            {/* Rotating Shaft & Dual-Stage Pitched Hydrofoil Blades */}
            <group ref={agitatorRef} position={[0, SLAB_HEIGHT_M, 0]}>
              <TechnicalMesh
                geometry={geoms.agitatorShaft}
                color={CAD_PALETTE.stainlessPolished}
                position={[0, effectiveHeightM * 0.54, 0]}
                edgeThreshold={EDGE_THRESHOLD.CURVED}
                onSelect={selectHandler('central-agitator')}
              />
              {[liqH * 0.34, liqH * 0.8].map((impY, stageIdx) => (
                <group key={stageIdx} position={[0, impY, 0]} rotation={[0, stageIdx * 0.9, 0]}>
                  <TechnicalMesh
                    geometry={geoms.agitatorHub}
                    color={CAD_PALETTE.copperHeat}
                    edgeThreshold={EDGE_THRESHOLD.CURVED}
                    onSelect={selectHandler('central-agitator')}
                  />
                  {[0, (Math.PI * 2) / 3, (Math.PI * 4) / 3].map((ang, bIdx) => (
                    <group key={bIdx} rotation={[0, ang, 0]}>
                      <TechnicalMesh
                        geometry={geoms.hydrofoilBlade}
                        color={CAD_PALETTE.copperHeat}
                        rotation={[0.45, 0, 0]}
                        selected={selectedSpecId === 'central-agitator'}
                        onSelect={selectHandler('central-agitator')}
                      />
                    </group>
                  ))}
                </group>
              ))}
            </group>
          </>
        ) : (
          <>
            {/* Guide-Mast Submersible Propeller Mixer (SUMA OPTIMIX archetype, zero baffle clash) */}
            <group position={[0, SLAB_HEIGHT_M, 0]}>
              <TechnicalMesh
                geometry={geoms.mastFloorSocket}
                color={CAD_PALETTE.frameBaseDark}
                position={[geoms.rMast * Math.sin(geoms.phiMast), 0.02, geoms.rMast * Math.cos(geoms.phiMast)]}
              />
              <TechnicalMesh
                geometry={geoms.mastSquareBeam}
                color={CAD_PALETTE.stainlessPolished}
                position={[
                  geoms.rMast * Math.sin(geoms.phiMast),
                  (effectiveHeightM + 0.04) * 0.5,
                  geoms.rMast * Math.cos(geoms.phiMast),
                ]}
                rotation={[0, geoms.phiMast, 0]}
                selected={selectedSpecId === 'central-agitator'}
                onSelect={selectHandler('central-agitator')}
              />
            </group>
            {/* Curb-mounted winch housing & clamp strut connecting rAnchor to rMast */}
            <mesh
              geometry={geoms.mastClampArm}
              position={geoms.mastClampStrut.position}
              quaternion={geoms.mastClampStrut.quaternion}
            >
              <meshStandardMaterial color={CAD_PALETTE.frameBaseDark} roughness={0.55} metalness={0.2} />
            </mesh>
            <group
              position={[
                geoms.rAnchor * Math.sin(geoms.phiMast),
                geoms.mastClampY + 0.12,
                geoms.rAnchor * Math.cos(geoms.phiMast),
              ]}
              rotation={[0, geoms.phiMast, 0]}
            >
              <TechnicalMesh
                geometry={geoms.mastWinchHousing}
                color={CAD_PALETTE.frameBaseDark}
                selected={selectedSpecId === 'central-agitator'}
                onSelect={selectHandler('central-agitator')}
              />
              <TechnicalMesh
                geometry={geoms.mastWinchDrum}
                color={CAD_PALETTE.copperHeat}
                position={[0.17, 0, 0]}
                rotation={[0, 0, Math.PI / 2]}
                edgeThreshold={EDGE_THRESHOLD.CURVED}
              />
              <TechnicalMesh
                geometry={geoms.mastWinchCrank}
                color={CAD_PALETTE.hmiSlate}
                position={[0.26, 0.06, 0]}
              />
            </group>
            {/* Vertical hoisting cable */}
            <TechnicalMesh
              geometry={geoms.mastCable}
              color={CAD_PALETTE.hmiSlate}
              position={[
                geoms.rMast * Math.sin(geoms.phiMast),
                geoms.mastMotorY + 0.12 + geoms.mastCableLen * 0.5,
                geoms.rMast * Math.cos(geoms.phiMast),
              ]}
              edges={false}
            />
            {/* Submersible Torpedo Motor, Mast Slide Bracket & Tangential 3-Blade Propeller */}
            <group
              position={[
                geoms.rMast * Math.sin(geoms.phiMast),
                geoms.mastMotorY,
                geoms.rMast * Math.cos(geoms.phiMast),
              ]}
            >
              <TechnicalMesh
                geometry={geoms.mastSlideBracket}
                color={CAD_PALETTE.frameBaseDark}
                rotation={[0, geoms.phiMast, 0]}
              />
              <group rotation={[0, geoms.phiMast + Math.PI * 0.62 * flowSign, 0]}>
                <TechnicalMesh
                  geometry={geoms.subMotorBody}
                  color={CAD_PALETTE.beltFoodBlue}
                  rotation={[Math.PI / 2, 0, 0]}
                  edgeThreshold={EDGE_THRESHOLD.CURVED}
                  selected={selectedSpecId === 'central-agitator'}
                  onSelect={selectHandler('central-agitator')}
                />
                <TechnicalMesh
                  geometry={geoms.subPropShroud}
                  color={CAD_PALETTE.stainlessPolished}
                  position={[0, 0, 0.25]}
                  edges={false}
                />
                <group ref={submersiblePropRef} position={[0, 0, 0.26]}>
                  <TechnicalMesh
                    geometry={geoms.subPropHub}
                    color={CAD_PALETTE.copperHeat}
                    rotation={[Math.PI / 2, 0, 0]}
                    edgeThreshold={EDGE_THRESHOLD.CURVED}
                  />
                  {[0, (Math.PI * 2) / 3, (Math.PI * 4) / 3].map((ang, bIdx) => (
                    <group key={bIdx} rotation={[0, 0, ang]}>
                      <TechnicalMesh
                        geometry={geoms.subPropBlade}
                        color={CAD_PALETTE.copperHeat}
                        position={[0, geoms.propRadius * 0.55, 0]}
                        rotation={[0, 0.35, 0]}
                        selected={selectedSpecId === 'central-agitator'}
                        onSelect={selectHandler('central-agitator')}
                      />
                    </group>
                  ))}
                </group>
              </group>
            </group>
          </>
        )}

        <SpecPin3D
          spec={SPEC_MAP['central-agitator']}
          lang={lang}
          position={
            isSubmersible
              ? [
                  geoms.rAnchor * Math.sin(geoms.phiMast),
                  geoms.mastClampY + 0.42,
                  geoms.rAnchor * Math.cos(geoms.phiMast),
                ]
              : [0.22, SLAB_HEIGHT_M + effectiveHeightM + 0.68, 0.2]
          }
          selected={selectedSpecId === 'central-agitator'}
          visible={showSpecPins}
          onSelect={setSelectedSpecId}
        />
      </group>

      {/* ⑤ Heating Loop: Internal Wall C-Coils OR External 3-Pass Tube-in-Tube Heat Exchanger */}
      <group position={getOffset('heating-coil')}>
        {!isExternalHx ? (
          <group position={[0, SLAB_HEIGHT_M, 0]}>
            {geoms.cCoilGeoms.map((g, idx) => (
              <TechnicalMesh
                key={idx}
                geometry={g}
                color={CAD_PALETTE.crimsonSeal}
                edges={false}
                selected={selectedSpecId === 'heating-coil'}
                onSelect={selectHandler('heating-coil')}
              />
            ))}
            {/* Vertical Supply & Return Manifold Risers connecting C-loop ends */}
            {[geoms.coilArcStart, geoms.coilArcStart + geoms.coilArcLen].map((phi, i) => (
              <TechnicalMesh
                key={i}
                geometry={geoms.coilManifoldVert}
                color={CAD_PALETTE.copperHeat}
                position={[
                  geoms.coilRadius * Math.sin(phi),
                  (geoms.coilLevels[0] + geoms.coilLevels[3]) * 0.5,
                  geoms.coilRadius * Math.cos(phi),
                ]}
                edges={false}
              />
            ))}
          </group>
        ) : (
          <group>
            {/* Floor-grounded 3-Pass External Tube-in-Tube Heat Exchanger Skid */}
            {[-0.32, 0.32].map((dx, i) => (
              <group key={i} position={[geoms.exchX + dx, 0, geoms.exchZ]}>
                <TechnicalMesh
                  geometry={geoms.hxFootDisc}
                  color={CAD_PALETTE.frameBaseDark}
                  position={[0, 0.012, 0]}
                  edgeThreshold={EDGE_THRESHOLD.CURVED}
                />
                <TechnicalMesh
                  geometry={geoms.hxSupportLeg}
                  color={CAD_PALETTE.stainlessPolished}
                  position={[0, 0.414, 0]}
                  edgeThreshold={EDGE_THRESHOLD.CURVED}
                />
              </group>
            ))}
            {[geoms.hxBotY, geoms.hxMidY, geoms.hxTopY].map((ty, i) => (
              <group key={i} position={[geoms.exchX, ty, geoms.exchZ]}>
                <TechnicalMesh
                  geometry={geoms.hxOuterTube}
                  color={CAD_PALETTE.crimsonSeal}
                  rotation={[0, 0, Math.PI / 2]}
                  edgeThreshold={EDGE_THRESHOLD.CURVED}
                  selected={selectedSpecId === 'heating-coil'}
                  onSelect={selectHandler('heating-coil')}
                />
                {[-0.43, 0.43].map((ex, j) => (
                  <TechnicalMesh
                    key={j}
                    geometry={geoms.hxEndFlange}
                    color={CAD_PALETTE.stainlessPolished}
                    position={[ex, 0, 0]}
                    rotation={[0, 0, Math.PI / 2]}
                    edgeThreshold={EDGE_THRESHOLD.CURVED}
                  />
                ))}
              </group>
            ))}
            {/* Alternating End U-Bend Headers */}
            <TechnicalMesh
              geometry={geoms.hxUBend}
              color={CAD_PALETTE.copperHeat}
              position={[geoms.exchX + 0.46, (geoms.hxBotY + geoms.hxMidY) * 0.5, geoms.exchZ]}
            />
            <TechnicalMesh
              geometry={geoms.hxUBend}
              color={CAD_PALETTE.copperHeat}
              position={[geoms.exchX - 0.46, (geoms.hxMidY + geoms.hxTopY) * 0.5, geoms.exchZ]}
            />
            {/* Flanged Tie-In Pipes to Tank Rear-Side Wall (z = -1.04) */}
            <TechnicalMesh geometry={geoms.hxTieInBot} color={CAD_PALETTE.copperHeat} edges={false} />
            <TechnicalMesh geometry={geoms.hxTieInTop} color={CAD_PALETTE.crimsonSeal} edges={false} />
            {[geoms.hxBotY, geoms.hxTopY].map((ty, i) => (
              <TechnicalMesh
                key={i}
                geometry={geoms.nozzleFlange}
                color={CAD_PALETTE.stainlessPolished}
                position={[-geoms.hxNozzleX * flowSign, ty, geoms.hxNozzleZ]}
                rotation={[0, 0, Math.PI / 2]}
                edgeThreshold={EDGE_THRESHOLD.CURVED}
              />
            ))}
          </group>
        )}

        <SpecPin3D
          spec={SPEC_MAP['heating-coil']}
          lang={lang}
          position={
            isExternalHx
              ? [geoms.exchX, 1.15, geoms.exchZ]
              : [
                  geoms.coilRadius * Math.sin(phiStart + 0.35),
                  SLAB_HEIGHT_M + geoms.coilLevels[2],
                  geoms.coilRadius * Math.cos(phiStart + 0.35),
                ]
          }
          selected={selectedSpecId === 'heating-coil'}
          visible={showSpecPins}
          onSelect={setSelectedSpecId}
        />
      </group>

      {/* ⑥ Feed Pump Skid & Flanged 90° Elbow Pipe (-flowSign) */}
      <group position={getOffset('feed-manifold')}>
        <TechnicalMesh
          geometry={geoms.pumpSkid}
          color={CAD_PALETTE.frameSteel}
          position={[-(rOut + 0.56) * flowSign, 0.06, 0]}
          selected={selectedSpecId === 'feed-manifold'}
          onSelect={selectHandler('feed-manifold')}
        />
        <TechnicalMesh
          geometry={geoms.pumpStator}
          color={CAD_PALETTE.beltFoodBlue}
          position={[-(rOut + 0.54) * flowSign, 0.34, 0]}
          rotation={[0, 0, Math.PI / 2]}
          edgeThreshold={EDGE_THRESHOLD.CURVED}
          selected={selectedSpecId === 'feed-manifold'}
          onSelect={selectHandler('feed-manifold')}
        />
        <TechnicalMesh
          geometry={geoms.feedHopper}
          color={CAD_PALETTE.stainlessPolished}
          position={[-(rOut + 0.78) * flowSign, 0.66, 0]}
          edgeThreshold={EDGE_THRESHOLD.CURVED}
        />
        <TechnicalMesh geometry={geoms.feedElbowPipe} color={CAD_PALETTE.beltFoodBlue} edges={false} />
        <TechnicalMesh
          geometry={geoms.nozzleFlange}
          color={CAD_PALETTE.stainlessPolished}
          position={[-geoms.wallNozzleX * flowSign, 0.9, geoms.wallNozzleZ]}
          rotation={[0, 0, Math.PI / 2]}
          edgeThreshold={EDGE_THRESHOLD.CURVED}
        />

        {/* Local Biogas PLC / CH4 Analyzer HMI Pedestal (grounded at y=0, clear of pumpSkid z<=0.28, facing A1 operator) */}
        <group position={[-(rOut + 0.56) * flowSign, 0, 0.48]}>
          <TechnicalMesh
            geometry={geoms.hxFootDisc}
            color={CAD_PALETTE.frameBaseDark}
            position={[0, 0.012, 0]}
            edgeThreshold={EDGE_THRESHOLD.CURVED}
          />
          <TechnicalMesh
            geometry={geoms.hmiPedestalPost}
            color={CAD_PALETTE.stainlessPolished}
            position={[0, 0.644, 0]}
            edgeThreshold={EDGE_THRESHOLD.CURVED}
          />
          <group position={[0, 1.32, 0]} rotation={[-0.18, 0, 0]}>
            <TechnicalMesh
              geometry={geoms.hmiBox}
              color={CAD_PALETTE.hmiSlate}
              selected={selectedSpecId === 'feed-manifold'}
              onSelect={selectHandler('feed-manifold')}
            />
            <mesh
              geometry={geoms.hmiScreenPlane}
              position={[0, 0, 0.023]}
              onClick={(e) => {
                e.stopPropagation();
                setSelectedSpecId('feed-manifold');
              }}
            >
              <meshBasicMaterial map={hmiTexture} />
            </mesh>
          </group>
        </group>

        <FlowArrow3D position={[-(rOut + 0.58) * flowSign, 1.18, 0]} flowSign={flowSign} color="#2563EB" />

        <SpecPin3D
          spec={SPEC_MAP['feed-manifold']}
          lang={lang}
          position={[-(rOut + 0.56) * flowSign, 1.56, 0.48]}
          selected={selectedSpecId === 'feed-manifold'}
          visible={showSpecPins}
          onSelect={setSelectedSpecId}
        />
      </group>

      {/* ⑦ Effluent Syphon Weir & Biogas Condensate Skid (+flowSign) */}
      <group position={getOffset('effluent-gas-skid')}>
        <TechnicalMesh
          geometry={geoms.syphonStandpipe}
          color={CAD_PALETTE.biogasEmerald}
          position={[(rOut + 0.44) * flowSign, SLAB_HEIGHT_M + liqH * 0.25, -0.14]}
          edgeThreshold={EDGE_THRESHOLD.CURVED}
          selected={selectedSpecId === 'effluent-gas-skid'}
          onSelect={selectHandler('effluent-gas-skid')}
        />
        <TechnicalMesh geometry={geoms.effluentElbowPipe} color={CAD_PALETTE.biogasEmerald} edges={false} />
        <TechnicalMesh
          geometry={geoms.nozzleFlange}
          color={CAD_PALETTE.stainlessPolished}
          position={[geoms.wallNozzleX * flowSign, 0.9, geoms.wallNozzleZ]}
          rotation={[0, 0, Math.PI / 2]}
          edgeThreshold={EDGE_THRESHOLD.CURVED}
        />
        <TechnicalMesh
          geometry={geoms.condensatePot}
          color={CAD_PALETTE.stainlessPolished}
          position={[(rOut + 0.56) * flowSign, 0.41, geoms.wallNozzleZ]}
          edgeThreshold={EDGE_THRESHOLD.CURVED}
          selected={selectedSpecId === 'effluent-gas-skid'}
          onSelect={selectHandler('effluent-gas-skid')}
        />
        <TechnicalMesh
          geometry={geoms.condensateBaseFlange}
          color={CAD_PALETTE.frameBaseDark}
          position={[(rOut + 0.56) * flowSign, 0.02, geoms.wallNozzleZ]}
          edgeThreshold={EDGE_THRESHOLD.CURVED}
        />
        <TechnicalMesh
          geometry={geoms.condensateDropPipe}
          color="#0284C7"
          position={[
            (rOut + 0.56) * flowSign,
            (geoms.gasTakeoffY - 0.16 + 0.82) * 0.5,
            geoms.wallNozzleZ,
          ]}
          edges={false}
        />
        <TechnicalMesh geometry={geoms.gasElbowPipe} color="#0284C7" edges={false} />
        <TechnicalMesh
          geometry={geoms.nozzleFlange}
          color={CAD_PALETTE.stainlessPolished}
          position={[geoms.wallNozzleX * flowSign, geoms.gasTakeoffY, geoms.wallNozzleZ]}
          rotation={[0, 0, Math.PI / 2]}
          edgeThreshold={EDGE_THRESHOLD.CURVED}
        />

        <FlowArrow3D position={[(rOut + 0.58) * flowSign, 1.18, 0]} flowSign={flowSign} color="#059669" />

        <SpecPin3D
          spec={SPEC_MAP['effluent-gas-skid']}
          lang={lang}
          position={[(rOut + 0.56) * flowSign, 1.44, -0.15]}
          selected={selectedSpecId === 'effluent-gas-skid'}
          visible={showSpecPins}
          onSelect={setSelectedSpecId}
        />
      </group>

      {/* ⑧ Double-Membrane Biogas Dome, Support Air Blower & Curb-Anchored PRV Relief Valve */}
      <group position={getOffset('membrane-dome')}>
        <group position={[0, SLAB_HEIGHT_M + effectiveHeightM, 0]}>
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
              opacity={Math.max(0.14, domeAlpha * 0.52)}
              depthWrite={false}
              roughness={0.35}
              side={THREE.DoubleSide}
            />
          </mesh>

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

          {/* Outer-Dome Constant-Pressure Support Air Blower anchored on intact curb ring */}
          <group
            position={[
              geoms.rAnchor * Math.sin(phiStart + phiLength * 0.28),
              0.04,
              geoms.rAnchor * Math.cos(phiStart + phiLength * 0.28),
            ]}
            rotation={[0, phiStart + phiLength * 0.28, 0]}
          >
            <TechnicalMesh
              geometry={geoms.blowerBase}
              color={CAD_PALETTE.frameBaseDark}
              position={[0, 0.02, 0]}
            />
            <TechnicalMesh
              geometry={geoms.blowerHousing}
              color={CAD_PALETTE.beltFoodBlue}
              position={[0, 0.16, 0]}
              rotation={[0, 0, Math.PI / 2]}
              edgeThreshold={EDGE_THRESHOLD.CURVED}
              selected={selectedSpecId === 'membrane-dome'}
              onSelect={selectHandler('membrane-dome')}
            />
            <TechnicalMesh
              geometry={geoms.blowerDuct}
              color={CAD_PALETTE.stainlessPolished}
              position={[0, 0.14, -0.14]}
            />
          </group>

          {/* PRV Relief Valve strictly anchored on intact rear curb ring (ZERO floating!) */}
          <group
            position={[
              geoms.rAnchor * Math.sin(phiPrv),
              0.04,
              geoms.rAnchor * Math.cos(phiPrv),
            ]}
          >
            <TechnicalMesh
              geometry={geoms.prvRiser}
              color={CAD_PALETTE.stainlessPolished}
              position={[0, 0.19, 0]}
              edgeThreshold={EDGE_THRESHOLD.CURVED}
            />
            <TechnicalMesh
              geometry={geoms.prvBody}
              color={CAD_PALETTE.lugAmber}
              position={[0, 0.42, 0]}
              edgeThreshold={EDGE_THRESHOLD.CURVED}
              onSelect={selectHandler('membrane-dome')}
            />
          </group>
        </group>

        <SpecPin3D
          spec={SPEC_MAP['membrane-dome']}
          lang={lang}
          position={[
            rOut * 0.35 * Math.sin(phiMid),
            SLAB_HEIGHT_M + effectiveHeightM + rOut * geoms.domeScaleY + 0.18,
            rOut * 0.35 * Math.cos(phiMid),
          ]}
          selected={selectedSpecId === 'membrane-dome'}
          visible={showSpecPins}
          onSelect={setSelectedSpecId}
        />
      </group>

      {/* ⑨ 1.75 m Ergonomic Human Scale Reference & Plant Maintenance Accessibility Zones */}
      {showOperatorAccess && (
        <group name="BiodigesterOperatorAccessibility">
          <OperatorMannequin3D
            position={
              serviceAccessMode
                ? [(rOut + 0.62) * flowSign, 0, 0.28]
                : [-(rOut + 0.66) * flowSign, 0, 0.84]
            }
            rotationY={serviceAccessMode ? Math.atan2(-flowSign * 0.4, -1) : Math.PI}
            serviceMode={serviceAccessMode}
            onSelect={selectHandler(serviceAccessMode ? 'effluent-gas-skid' : 'feed-manifold')}
          />

          <AccessibilityZoneFloor3D
            center={[-(rOut + 0.68) * flowSign, 0.92]}
            size={[1.48, 1.05]}
            code="A1"
            title={lang === 'zh' ? '螺杆泵定子拔出检修区' : 'PUMP STATOR PULL-OUT'}
            subtitle={
              lang === 'zh' ? '轴向拔出 ≥1.20m 净空' : '≥1.20m AXIAL SERVICE'
            }
            tone="operator"
            onSelect={selectHandler('feed-manifold')}
          />

          <AccessibilityZoneFloor3D
            center={[(rOut + 0.68) * flowSign, 0.22]}
            size={[1.32, 1.08]}
            code="A2"
            title={lang === 'zh' ? '冷凝罐排污与沼气取样' : 'CONDENSATE & GAS SAMPLE'}
            subtitle={
              lang === 'zh' ? '巡检净空 ≥0.90m' : '≥0.90m DRAIN CLEARANCE'
            }
            tone="changeover"
            emphasized={serviceAccessMode}
            onSelect={selectHandler('effluent-gas-skid')}
          />

          <AccessibilityZoneFloor3D
            center={[0, -(rOut + 0.92)]}
            size={[2.2, 1.15]}
            code="M1"
            title={lang === 'zh' ? 'DN600 侧人孔与受限空间救援' : 'DN600 MANWAY & LADDER'}
            subtitle={
              lang === 'zh' ? '人孔正前 ≥1.20m 救援区' : '≥1.20m RESCUE CLEARANCE'
            }
            tone="maintenance"
            facing="rear"
            emphasized={serviceAccessMode}
            onSelect={selectHandler('insulated-shell')}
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

export default BiodigesterScene;
