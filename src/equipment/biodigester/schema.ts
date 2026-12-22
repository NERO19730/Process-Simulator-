import { z } from 'zod';
import {
  getFlowSign,
  type BoundingEnvelope,
  type EquipmentPort,
  type EquipmentPreset,
} from '../../core/types';

export const BiodigesterParamsSchema = z.object({
  flowDirection: z.enum(['L2R', 'R2L']).default('L2R'),
  solverMode: z.enum(['byVolume', 'byHRT']).default('byVolume'),
  dailyFeedM3: z.coerce.number().min(2).max(80).default(10),
  tankDiameter: z.coerce.number().min(3.2).max(15.0).default(7.2),
  tankHeight: z.coerce.number().min(3.0).max(12.0).default(6.0),
  targetHrtDays: z.coerce.number().min(10).max(45).default(20),
  liquidFillPct: z.coerce.number().min(65).max(88).default(78),
  volatileSolidsKgM3: z.coerce.number().min(20).max(120).default(65),
  operatingTempC: z.coerce.number().min(32).max(58).default(38),
  agitatorRpm: z.coerce.number().min(6).max(48).default(18),
  cutawayAngleDeg: z.coerce.number().min(0).max(210).default(135),
  guardOpacity: z.coerce.number().min(0).max(100).default(38),
  explode: z.coerce.number().min(0).max(100).default(0),
});

export type BiodigesterParams = z.infer<typeof BiodigesterParamsSchema>;

export const DEFAULT_BIODIGESTER_PARAMS: BiodigesterParams = {
  flowDirection: 'L2R',
  solverMode: 'byVolume',
  dailyFeedM3: 10,
  tankDiameter: 7.2,
  tankHeight: 6.0,
  targetHrtDays: 20,
  liquidFillPct: 78,
  volatileSolidsKgM3: 65,
  operatingTempC: 38,
  agitatorRpm: 18,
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
 * inner liquid volume V_tot = V_work / fillFraction, solved with aspect H/D_in = 0.85.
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

  const lengthM = Number((effectiveDiameterM + pipingSpan + explodeT * 1.3).toFixed(2));
  const widthM = Number((effectiveDiameterM + 0.75 + explodeT * 0.5).toFixed(2));
  const heightM = Number((padBaseH + effectiveHeightM + domeHeight + 0.55 + explodeT * 1.35).toFixed(2));

  const halfL = lengthM / 2;
  const halfW = widthM / 2;
  const halfH = heightM / 2;

  return {
    lengthM,
    widthM,
    heightM,
    centerY: Number((heightM * 0.46).toFixed(2)),
    deckHeightM: 0.9,
    boundingRadiusM: Math.sqrt(halfL * halfL + halfW * halfW + halfH * halfH),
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
    },
    {
      id: 'outlet',
      type: 'outlet',
      label: { en: 'Digestate Effluent Port', zh: '沼液溢流出料法兰' },
      position: [portX, 0.9, 0],
      direction: [flowSign, 0, 0],
      media: 'digestate',
    },
    {
      id: 'biogas_outlet',
      type: 'utility',
      label: { en: 'Raw Biogas Takeoff', zh: '沼气集气输出口' },
      position: [portX, Number((0.26 + effectiveHeightM * 0.86).toFixed(2)), -0.32],
      direction: [flowSign, 0, 0],
      media: 'biogas_ch4',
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
    params: {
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
      en: 'Reverse-solves tank geometry for 28 m³/d @ 15-day target HRT',
      zh: '按 28 m³/d 日处理量与 15 天目标 HRT 自动反推所需罐体容积与尺寸',
    },
    params: {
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
