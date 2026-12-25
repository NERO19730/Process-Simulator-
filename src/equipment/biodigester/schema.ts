import { z } from 'zod';
import {
  getFlowSign,
  type BoundingEnvelope,
  type ClearanceZone2D,
  type EquipmentPort,
  type EquipmentPreset,
  type ServiceEnvelope2D,
} from '../../core/types';

export const BiodigesterParamsSchema = z.object({
  flowDirection: z.enum(['L2R', 'R2L']).default('L2R'),
  agitatorType: z.enum(['centralPaddle', 'submersibleMast']).default('centralPaddle'),
  heatingType: z.enum(['internalCoil', 'externalExchanger']).default('internalCoil'),
  solverMode: z.enum(['byVolume', 'byHRT']).default('byVolume'),
  dailyFeedM3: z.coerce.number().min(2).max(80).default(10),
  tankDiameter: z.coerce.number().min(3.2).max(15.0).default(7.2),
  tankHeight: z.coerce.number().min(3.0).max(12.0).default(6.0),
  targetHrtDays: z.coerce.number().min(10).max(45).default(20),
  liquidFillPct: z.coerce.number().min(65).max(88).default(78),
  volatileSolidsKgM3: z.coerce.number().min(20).max(120).default(65),
  operatingTempC: z.coerce.number().min(32).max(58).default(38),
  agitatorRpm: z.coerce.number().min(6).max(48).default(18),
  biogasYieldNm3PerKgVs: z.coerce.number().min(0.25).max(0.95).default(0.58),
  ch4FractionPct: z.coerce.number().min(45).max(75).default(62),
  chpEfficiencyPct: z.coerce.number().min(28).max(46).default(39),
  ambientTempC: z.coerce.number().min(-15).max(35).default(12),
  cutawayAngleDeg: z.coerce.number().min(0).max(210).default(135),
  guardOpacity: z.coerce.number().min(0).max(100).default(38),
  explode: z.coerce.number().min(0).max(100).default(0),
});

export type BiodigesterParams = z.infer<typeof BiodigesterParamsSchema>;

export const DEFAULT_BIODIGESTER_PARAMS: BiodigesterParams = {
  flowDirection: 'L2R',
  agitatorType: 'centralPaddle',
  heatingType: 'internalCoil',
  solverMode: 'byVolume',
  dailyFeedM3: 10,
  tankDiameter: 7.2,
  tankHeight: 6.0,
  targetHrtDays: 20,
  liquidFillPct: 78,
  volatileSolidsKgM3: 65,
  operatingTempC: 38,
  agitatorRpm: 18,
  biogasYieldNm3PerKgVs: 0.58,
  ch4FractionPct: 62,
  chpEfficiencyPct: 39,
  ambientTempC: 12,
  cutawayAngleDeg: 135,
  guardOpacity: 38,
  explode: 0,
};

function clampNum(val: unknown, min: number, max: number, fallback: number): number {
  const n = typeof val === 'number' ? val : Number(val);
  if (!Number.isFinite(n)) return fallback;
  return Math.min(max, Math.max(min, n));
}

export function sanitizeBiodigesterParams(
  raw: Partial<Record<keyof BiodigesterParams, unknown>>,
): BiodigesterParams {
  const preClamped = {
    flowDirection: raw.flowDirection === 'R2L' ? 'R2L' : 'L2R',
    agitatorType: raw.agitatorType === 'submersibleMast' ? 'submersibleMast' : 'centralPaddle',
    heatingType: raw.heatingType === 'externalExchanger' ? 'externalExchanger' : 'internalCoil',
    solverMode: raw.solverMode === 'byHRT' ? 'byHRT' : 'byVolume',
    dailyFeedM3: clampNum(raw.dailyFeedM3, 2, 80, DEFAULT_BIODIGESTER_PARAMS.dailyFeedM3),
    tankDiameter: Number(
      clampNum(raw.tankDiameter, 3.2, 15.0, DEFAULT_BIODIGESTER_PARAMS.tankDiameter).toFixed(2),
    ),
    tankHeight: Number(
      clampNum(raw.tankHeight, 3.0, 12.0, DEFAULT_BIODIGESTER_PARAMS.tankHeight).toFixed(2),
    ),
    targetHrtDays: clampNum(raw.targetHrtDays, 10, 45, DEFAULT_BIODIGESTER_PARAMS.targetHrtDays),
    liquidFillPct: clampNum(raw.liquidFillPct, 65, 88, DEFAULT_BIODIGESTER_PARAMS.liquidFillPct),
    volatileSolidsKgM3: clampNum(
      raw.volatileSolidsKgM3,
      20,
      120,
      DEFAULT_BIODIGESTER_PARAMS.volatileSolidsKgM3,
    ),
    operatingTempC: clampNum(
      raw.operatingTempC,
      32,
      58,
      DEFAULT_BIODIGESTER_PARAMS.operatingTempC,
    ),
    agitatorRpm: clampNum(raw.agitatorRpm, 6, 48, DEFAULT_BIODIGESTER_PARAMS.agitatorRpm),
    biogasYieldNm3PerKgVs: clampNum(
      raw.biogasYieldNm3PerKgVs,
      0.25,
      0.95,
      DEFAULT_BIODIGESTER_PARAMS.biogasYieldNm3PerKgVs,
    ),
    ch4FractionPct: clampNum(
      raw.ch4FractionPct,
      45,
      75,
      DEFAULT_BIODIGESTER_PARAMS.ch4FractionPct,
    ),
    chpEfficiencyPct: clampNum(
      raw.chpEfficiencyPct,
      28,
      46,
      DEFAULT_BIODIGESTER_PARAMS.chpEfficiencyPct,
    ),
    ambientTempC: clampNum(
      raw.ambientTempC,
      -15,
      35,
      DEFAULT_BIODIGESTER_PARAMS.ambientTempC,
    ),
    cutawayAngleDeg: clampNum(
      raw.cutawayAngleDeg,
      0,
      210,
      DEFAULT_BIODIGESTER_PARAMS.cutawayAngleDeg,
    ),
    guardOpacity: clampNum(raw.guardOpacity, 0, 100, DEFAULT_BIODIGESTER_PARAMS.guardOpacity),
    explode: clampNum(raw.explode, 0, 100, DEFAULT_BIODIGESTER_PARAMS.explode),
  };

  const parsed = BiodigesterParamsSchema.safeParse(preClamped);
  return parsed.success ? parsed.data : DEFAULT_BIODIGESTER_PARAMS;
}

/**
 * Resolves effective tank Diameter & Height in meters (1u = 1m).
 * In byHRT reverse-solver mode, required working volume V_work = Q_feed * HRT_target,
 * inner liquid volume V_tot = V_work / fillFraction, solved with aspect H/D_in = 0.84.
 */
export function resolveBiodigesterGeometry(params: BiodigesterParams): {
  effectiveDiameterM: number;
  effectiveHeightM: number;
  rawRequiredTotalVolM3: number;
  clampedByGeometry: boolean;
} {
  const fillFrac = Math.max(0.65, Math.min(0.88, params.liquidFillPct / 100));

  if (params.solverMode === 'byVolume') {
    const rIn = Math.max(1.2, params.tankDiameter / 2 - 0.18);
    const totalVol = Math.PI * rIn * rIn * params.tankHeight;
    return {
      effectiveDiameterM: params.tankDiameter,
      effectiveHeightM: params.tankHeight,
      rawRequiredTotalVolM3: totalVol,
      clampedByGeometry: false,
    };
  }

  const requiredWorkingVol = params.dailyFeedM3 * params.targetHrtDays;
  const rawRequiredTotalVolM3 = requiredWorkingVol / fillFrac;
  const aspect = 0.84;
  const rawInnerD = Math.cbrt((4 * rawRequiredTotalVolM3) / (Math.PI * aspect));
  const rawOuterD = rawInnerD + 0.36;
  const clampedD = Math.min(15.0, Math.max(3.2, rawOuterD));
  const clampedH = Math.min(12.0, Math.max(3.0, (clampedD - 0.36) * aspect));

  const clampedByGeometry = Math.abs(rawOuterD - clampedD) > 0.08;
  return {
    effectiveDiameterM: Number(clampedD.toFixed(2)),
    effectiveHeightM: Number(clampedH.toFixed(2)),
    rawRequiredTotalVolM3,
    clampedByGeometry,
  };
}

export function getBiodigesterEnvelope(params: BiodigesterParams): BoundingEnvelope {
  const { effectiveDiameterM, effectiveHeightM } = resolveBiodigesterGeometry(params);
  const explodeT = params.explode / 100;
  const domeHeight = effectiveDiameterM * 0.28;
  const padBaseH = 0.26;
  const pipingSpan = 1.65;

  // Physical assembled skid envelope (never inflated by visual explode%)
  const lengthM = Number((effectiveDiameterM + pipingSpan).toFixed(2));
  const widthM = Number((effectiveDiameterM + 0.75).toFixed(2));
  const heightM = Number((padBaseH + effectiveHeightM + domeHeight + 0.55).toFixed(2));

  const halfL = lengthM / 2;
  const halfW = widthM / 2;
  const halfH = heightM / 2;

  const camHalfL = (lengthM + explodeT * 1.3) / 2;
  const camHalfW = (widthM + explodeT * 0.5) / 2;
  const camHalfH = (heightM + explodeT * 1.35) / 2;

  return {
    lengthM,
    widthM,
    heightM,
    centerY: Number((heightM * 0.46).toFixed(2)),
    deckHeightM: 0.9,
    boundingRadiusM: Math.sqrt(halfL * halfL + halfW * halfW + halfH * halfH),
    cameraBoundingRadiusM: Math.sqrt(
      camHalfL * camHalfL + camHalfW * camHalfW + camHalfH * camHalfH,
    ),
    cameraCenterY: Number(((heightM + explodeT * 1.35) * 0.46).toFixed(2)),
  };
}

export function getBiodigesterClearanceZones(params: BiodigesterParams): ClearanceZone2D[] {
  const flowSign = getFlowSign(params.flowDirection);
  const { effectiveDiameterM } = resolveBiodigesterGeometry(params);
  const rOut = effectiveDiameterM / 2;

  return [
    {
      code: 'A1',
      specId: 'feed-manifold',
      title: { en: 'Pump Stator Pull-Out', zh: '螺杆泵定子拔出检修区' },
      clearanceNote: { en: '≥ 1.20 m axial service', zh: '轴向拔出 ≥ 1.20 m 净空' },
      center: [Number((-(rOut + 0.68) * flowSign).toFixed(3)), 0.92],
      size: [1.48, 1.05],
      tone: 'operator',
      facing: 'front',
    },
    {
      code: 'A2',
      specId: 'effluent-gas-skid',
      title: { en: 'Condensate & Gas Sample', zh: '冷凝罐排污与沼气取样' },
      clearanceNote: { en: '≥ 0.90 m drain clearance', zh: '巡检净空 ≥ 0.90 m' },
      center: [Number(((rOut + 0.68) * flowSign).toFixed(3)), 0.22],
      size: [1.32, 1.08],
      tone: 'changeover',
      facing: 'front',
    },
    {
      code: 'M1',
      specId: 'insulated-shell',
      title: { en: 'DN600 Manway & Ladder', zh: 'DN600 侧人孔与受限空间救援' },
      clearanceNote: { en: '≥ 1.20 m rescue clearance', zh: '人孔正前 ≥ 1.20 m 救援区' },
      center: [0, Number((-(rOut + 0.92)).toFixed(3))],
      size: [2.2, 1.15],
      tone: 'maintenance',
      facing: 'rear',
    },
  ];
}

export function getBiodigesterServiceEnvelope(params: BiodigesterParams): ServiceEnvelope2D {
  const env = getBiodigesterEnvelope(params);
  const zones = getBiodigesterClearanceZones(params);
  let minX = -env.lengthM / 2;
  let maxX = env.lengthM / 2;
  let minZ = -env.widthM / 2;
  let maxZ = env.widthM / 2;

  for (const z of zones) {
    minX = Math.min(minX, z.center[0] - z.size[0] / 2);
    maxX = Math.max(maxX, z.center[0] + z.size[0] / 2);
    minZ = Math.min(minZ, z.center[1] - z.size[1] / 2);
    maxZ = Math.max(maxZ, z.center[1] + z.size[1] / 2);
  }

  return {
    minX: Number(minX.toFixed(2)),
    maxX: Number(maxX.toFixed(2)),
    minZ: Number(minZ.toFixed(2)),
    maxZ: Number(maxZ.toFixed(2)),
    lengthM: Number((maxX - minX).toFixed(2)),
    widthM: Number((maxZ - minZ).toFixed(2)),
  };
}

export function getBiodigesterPorts(params: BiodigesterParams): EquipmentPort[] {
  const flowSign = getFlowSign(params.flowDirection);
  const { effectiveDiameterM, effectiveHeightM } = resolveBiodigesterGeometry(params);
  const rOut = effectiveDiameterM / 2;
  const portX = Number(((rOut + 0.78) * flowSign).toFixed(2));

  return [
    {
      id: 'inlet',
      type: 'inlet',
      label: { en: 'Substrate Feed Inlet', zh: '有机浆料进料法兰' },
      position: [-portX, 0.9, 0],
      direction: [-flowSign, 0, 0],
      media: 'raw_slurry',
      mediaLabel: { en: 'Raw Organic Slurry', zh: '有机废液/浆料进料' },
      connectionSpec: { en: 'DN100 PN10 flanged submerged feed', zh: 'DN100 PN10 法兰潜没进料管' },
    },
    {
      id: 'outlet',
      type: 'outlet',
      label: { en: 'Digestate Effluent Port', zh: '沼液溢流出料法兰' },
      position: [portX, 0.9, 0],
      direction: [flowSign, 0, 0],
      media: 'digestate',
      mediaLabel: { en: 'Stabilized Digestate Overflow', zh: '熟化沼液溢流出料' },
      connectionSpec: { en: 'DN125 PN10 syphon overflow leg', zh: 'DN125 PN10 虹吸水封溢流管' },
    },
    {
      id: 'biogas_outlet',
      type: 'utility',
      label: { en: 'Raw Biogas Takeoff', zh: '沼气集气输出口' },
      position: [portX, Number((0.26 + effectiveHeightM * 0.86).toFixed(2)), -0.32],
      direction: [flowSign, 0, 0],
      media: 'biogas_ch4',
      mediaLabel: { en: 'Wet Biogas (CH₄/CO₂)', zh: '湿沼气集气出口 (CH₄/CO₂)' },
      connectionSpec: { en: 'DN80 316L flanged w/ flame arrester', zh: 'DN80 316L 法兰配阻火器' },
    },
  ];
}

export const BIODIGESTER_PRESETS: readonly EquipmentPreset<BiodigesterParams>[] = [
  {
    id: 'food-waste-mesophilic',
    name: {
      en: 'Food & Beverage Waste Mesophilic (38 °C)',
      zh: '食品饮料有机浆料中温厌氧 (38 °C)',
    },
    description: {
      en: '10 m³/d high-VS slurry, Ø7.2×6.0 m CSTR, ~17.2 d HRT steady state',
      zh: '10 m³/d 高挥发固含量浆料，Ø7.2×6.0 m 消化罐，中温稳态产气工况',
    },
    profile: 'dry-food',
    params: {
      agitatorType: 'centralPaddle',
      heatingType: 'internalCoil',
      solverMode: 'byVolume',
      dailyFeedM3: 10,
      tankDiameter: 7.2,
      tankHeight: 6.0,
      liquidFillPct: 78,
      volatileSolidsKgM3: 65,
      operatingTempC: 38,
      agitatorRpm: 18,
      cutawayAngleDeg: 135,
      guardOpacity: 38,
      explode: 0,
    },
    playbackSpeed: 1,
  },
  {
    id: 'thermophilic-high-load',
    name: {
      en: 'Thermophilic High-Rate Reverse Sizing (53 °C)',
      zh: '高温快速消化反向选型 (53 °C · 15d HRT)',
    },
    description: {
      en: 'Reverse-solves tank geometry for 28 m³/d @ 15-day target HRT with submersible mast & external HX',
      zh: '按 28 m³/d 日处理量与 15 天目标 HRT 自动反推罐体，配导杆潜水搅拌与罐外换热器',
    },
    params: {
      agitatorType: 'submersibleMast',
      heatingType: 'externalExchanger',
      solverMode: 'byHRT',
      dailyFeedM3: 28,
      targetHrtDays: 15,
      liquidFillPct: 80,
      volatileSolidsKgM3: 76,
      operatingTempC: 53,
      agitatorRpm: 26,
      cutawayAngleDeg: 150,
      guardOpacity: 34,
      explode: 0,
    },
    playbackSpeed: 1,
  },
  {
    id: 'brewery-effluent-inspect',
    name: {
      en: 'Full Half-Section Cutaway Inspection (180°)',
      zh: '180° 标准半剖内部结构检视',
    },
    description: {
      en: '180° solid wall cutaway showcasing 4 media layers, heating coil & bubbles',
      zh: '180° 实心壁厚封板半剖，清晰展示 4 层介质、盘管与沼气泡流场',
    },
    params: {
      agitatorType: 'centralPaddle',
      heatingType: 'internalCoil',
      solverMode: 'byVolume',
      dailyFeedM3: 6,
      tankDiameter: 6.0,
      tankHeight: 5.2,
      liquidFillPct: 76,
      volatileSolidsKgM3: 52,
      operatingTempC: 37,
      agitatorRpm: 12,
      cutawayAngleDeg: 180,
      guardOpacity: 25,
      explode: 0,
    },
    playbackSpeed: 0.5,
  },
];
