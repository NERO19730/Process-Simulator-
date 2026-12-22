import { z } from 'zod';
import {
  getFlowSign,
  type BoundingEnvelope,
  type EquipmentPort,
  type EquipmentPreset,
} from '../../core/types';

export const DECK_HEIGHT_M = 0.9;

export const FlowWrapperParamsSchema = z.object({
  flowDirection: z.enum(['L2R', 'R2L']).default('L2R'),
  solverMode: z.enum(['bySpeed', 'byShiftOutput']).default('bySpeed'),
  speedPpm: z.coerce.number().min(20).max(300).default(120),
  targetShiftPacks: z.coerce.number().min(9600).max(144000).default(57600),
  productLength: z.coerce.number().min(60).max(300).default(140),
  productWidth: z.coerce.number().min(30).max(160).default(70),
  productHeight: z.coerce.number().min(10).max(80).default(35),
  sealStyle: z.enum(['pillow', 'gusseted']).default('pillow'),
  efficiencyPct: z.coerce.number().min(50).max(100).default(85),
  guardOpacity: z.coerce.number().min(0).max(100).default(28),
  filmOpacity: z.coerce.number().min(0).max(100).default(55),
  explode: z.coerce.number().min(0).max(100).default(0),
});

export type FlowWrapperParams = z.infer<typeof FlowWrapperParamsSchema>;

export const DEFAULT_FLOW_WRAPPER_PARAMS: FlowWrapperParams = {
  flowDirection: 'L2R',
  solverMode: 'bySpeed',
  speedPpm: 120,
  targetShiftPacks: 57600,
  productLength: 140,
  productWidth: 70,
  productHeight: 35,
  sealStyle: 'pillow',
  efficiencyPct: 85,
  guardOpacity: 28,
  filmOpacity: 55,
  explode: 0,
};

function clampNum(val: unknown, min: number, max: number, fallback: number): number {
  const n = typeof val === 'number' ? val : Number(val);
  if (!Number.isFinite(n)) return fallback;
  return Math.min(max, Math.max(min, n));
}

/**
 * Guardrail #9: Clamp raw inputs into valid bounds and validate via Zod so NaN or out-of-range
 * URL/input values never break solver math or 3D geometry.
 */
export function sanitizeFlowWrapperParams(
  raw: Partial<Record<keyof FlowWrapperParams, unknown>>,
): FlowWrapperParams {
  const preClamped = {
    flowDirection: raw.flowDirection === 'R2L' ? 'R2L' : 'L2R',
    solverMode: raw.solverMode === 'byShiftOutput' ? 'byShiftOutput' : 'bySpeed',
    speedPpm: clampNum(raw.speedPpm, 20, 300, DEFAULT_FLOW_WRAPPER_PARAMS.speedPpm),
    targetShiftPacks: Math.round(
      clampNum(raw.targetShiftPacks, 9600, 144000, DEFAULT_FLOW_WRAPPER_PARAMS.targetShiftPacks),
    ),
    productLength: clampNum(raw.productLength, 60, 300, DEFAULT_FLOW_WRAPPER_PARAMS.productLength),
    productWidth: clampNum(raw.productWidth, 30, 160, DEFAULT_FLOW_WRAPPER_PARAMS.productWidth),
    productHeight: clampNum(raw.productHeight, 10, 80, DEFAULT_FLOW_WRAPPER_PARAMS.productHeight),
    sealStyle: raw.sealStyle === 'gusseted' ? 'gusseted' : 'pillow',
    efficiencyPct: clampNum(raw.efficiencyPct, 50, 100, DEFAULT_FLOW_WRAPPER_PARAMS.efficiencyPct),
    guardOpacity: clampNum(raw.guardOpacity, 0, 100, DEFAULT_FLOW_WRAPPER_PARAMS.guardOpacity),
    filmOpacity: clampNum(raw.filmOpacity, 0, 100, DEFAULT_FLOW_WRAPPER_PARAMS.filmOpacity),
    explode: clampNum(raw.explode, 0, 100, DEFAULT_FLOW_WRAPPER_PARAMS.explode),
  };

  const parsed = FlowWrapperParamsSchema.safeParse(preClamped);
  return parsed.success ? parsed.data : DEFAULT_FLOW_WRAPPER_PARAMS;
}

export function getFlowWrapperEnvelope(params: FlowWrapperParams): BoundingEnvelope {
  // Base machine footprint ~ 4.20 m (L) x 1.10 m (W) x 1.90 m (H), scales slightly with product size & explode
  const lengthDelta = ((params.productLength - 140) / 1000) * 0.8;
  const explodeFactor = params.explode / 100;
  const lengthM = Number((4.2 + lengthDelta + explodeFactor * 0.9).toFixed(2));
  const widthM = Number((1.1 + explodeFactor * 0.4).toFixed(2));
  const heightM = Number((1.9 + explodeFactor * 0.62).toFixed(2));
  const halfL = lengthM / 2;
  const halfW = widthM / 2;
  const halfH = heightM / 2;
  const boundingRadiusM = Math.sqrt(halfL * halfL + halfW * halfW + halfH * halfH);

  return {
    lengthM,
    widthM,
    heightM,
    centerY: 0.95 + explodeFactor * 0.18,
    deckHeightM: DECK_HEIGHT_M,
    boundingRadiusM,
  };
}

/**
 * Standard Port Contract (1 unit = 1 meter), mirrored strictly via flowSign (+1 / -1)
 */
export function getFlowWrapperPorts(params: FlowWrapperParams): EquipmentPort[] {
  const flowSign = getFlowSign(params.flowDirection);
  return [
    {
      id: 'inlet',
      type: 'inlet',
      label: { en: 'Infeed Lug Port', zh: '推杆进料端口' },
      position: [Number((-2.1 * flowSign).toFixed(3)), DECK_HEIGHT_M, 0],
      direction: [-flowSign, 0, 0],
      media: 'unwrapped_product',
    },
    {
      id: 'outlet',
      type: 'outlet',
      label: { en: 'Pack Discharge Port', zh: '成品袋出料端口' },
      position: [Number((2.1 * flowSign).toFixed(3)), DECK_HEIGHT_M, 0],
      direction: [flowSign, 0, 0],
      media: 'wrapped_pack',
    },
  ];
}

export const FLOW_WRAPPER_PRESETS: readonly EquipmentPreset<FlowWrapperParams>[] = [
  {
    id: 'bakery-snack-bar',
    name: {
      en: 'Bakery / Snack Bar (180 ppm)',
      zh: '高产能饼干/能量棒 (180 包/分)',
    },
    description: {
      en: 'High-speed servo pillow pack line, 140×55×28 mm @ 85% OEE',
      zh: '高速伺服枕式包装工况，140×55×28 mm，85% 综合效率',
    },
    params: {
      solverMode: 'bySpeed',
      speedPpm: 180,
      productLength: 140,
      productWidth: 55,
      productHeight: 28,
      sealStyle: 'pillow',
      efficiencyPct: 85,
      guardOpacity: 28,
      filmOpacity: 55,
      explode: 0,
    },
    playbackSpeed: 1,
  },
  {
    id: 'pharma-blister',
    name: {
      en: 'Pharma Blister Overwrap (80 ppm)',
      zh: '制药泡罩二次外包 (80 包/分)',
    },
    description: {
      en: 'GMP light-barrier secondary overwrap, 115×70×22 mm @ 90% OEE',
      zh: 'GMP 避光防潮泡罩枕包，115×70×22 mm，90% 综合效率',
    },
    params: {
      solverMode: 'bySpeed',
      speedPpm: 80,
      productLength: 115,
      productWidth: 70,
      productHeight: 22,
      sealStyle: 'gusseted',
      efficiencyPct: 90,
      guardOpacity: 32,
      filmOpacity: 50,
      explode: 0,
    },
    playbackSpeed: 1,
  },
  {
    id: 'low-speed-commissioning',
    name: {
      en: 'Low-Speed Commissioning (25 ppm · 0.5×)',
      zh: '低速调试观察模式 (25 包/分 · 0.5×)',
    },
    description: {
      en: 'Slow-motion phase inspection with high guard/film transparency',
      zh: '0.5× 慢放核对推齿与横封刀 1:1 相位，防护罩 15% / 薄膜 45%',
    },
    params: {
      solverMode: 'bySpeed',
      speedPpm: 25,
      productLength: 150,
      productWidth: 75,
      productHeight: 35,
      sealStyle: 'pillow',
      efficiencyPct: 85,
      guardOpacity: 15,
      filmOpacity: 45,
      explode: 0,
    },
    playbackSpeed: 0.5,
  },
];
