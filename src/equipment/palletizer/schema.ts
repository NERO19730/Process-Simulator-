import { z } from 'zod';
import {
  getFlowSign,
  type BoundingEnvelope,
  type ClearanceZone2D,
  type EquipmentPort,
  type EquipmentPreset,
  type ServiceEnvelope2D,
} from '../../core/types';

export const DECK_HEIGHT_M = 0.9;
export const PALLET_CONVEYOR_Y = 0.45;

export const PalletizerParamsSchema = z.object({
  flowDirection: z.enum(['L2R', 'R2L']).default('L2R'),
  palletizerType: z.enum(['robotic4Axis', 'highLevelLayer']).default('robotic4Axis'),
  palletStandard: z.enum(['EUR', 'GMA']).default('EUR'),
  layerPattern: z.enum(['column', 'interlocked']).default('interlocked'),
  solverMode: z.enum(['byCaseRate', 'byShiftPallets']).default('byCaseRate'),
  caseRateCpm: z.coerce.number().min(4).max(45).default(16),
  targetShiftPallets: z.coerce.number().min(10).max(400).default(90),
  caseLengthMm: z.coerce.number().min(220).max(520).default(380),
  caseWidthMm: z.coerce.number().min(160).max(380).default(260),
  caseHeightMm: z.coerce.number().min(140).max(360).default(240),
  caseWeightKg: z.coerce.number().min(2).max(30).default(12),
  layersCount: z.coerce.number().min(2).max(8).default(5),
  efficiencyPct: z.coerce.number().min(50).max(100).default(88),
  shiftHours: z.coerce.number().min(4).max(24).default(8),
  maxStackHeightMm: z.coerce.number().min(1200).max(2200).default(1800),
  palletTareKg: z.coerce.number().min(18).max(32).default(25),
  guardOpacity: z.coerce.number().min(0).max(100).default(26),
  explode: z.coerce.number().min(0).max(100).default(0),
});

export type PalletizerParams = z.infer<typeof PalletizerParamsSchema>;

export const DEFAULT_PALLETIZER_PARAMS: PalletizerParams = {
  flowDirection: 'L2R',
  palletizerType: 'robotic4Axis',
  palletStandard: 'EUR',
  layerPattern: 'interlocked',
  solverMode: 'byCaseRate',
  caseRateCpm: 16,
  targetShiftPallets: 90,
  caseLengthMm: 380,
  caseWidthMm: 260,
  caseHeightMm: 240,
  caseWeightKg: 12,
  layersCount: 5,
  efficiencyPct: 88,
  shiftHours: 8,
  maxStackHeightMm: 1800,
  palletTareKg: 25,
  guardOpacity: 26,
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
export function sanitizePalletizerParams(
  raw: Partial<Record<keyof PalletizerParams, unknown>>,
): PalletizerParams {
  const preClamped = {
    flowDirection: raw.flowDirection === 'R2L' ? 'R2L' : 'L2R',
    palletizerType: raw.palletizerType === 'highLevelLayer' ? 'highLevelLayer' : 'robotic4Axis',
    palletStandard: raw.palletStandard === 'GMA' ? 'GMA' : 'EUR',
    layerPattern: raw.layerPattern === 'column' ? 'column' : 'interlocked',
    solverMode: raw.solverMode === 'byShiftPallets' ? 'byShiftPallets' : 'byCaseRate',
    caseRateCpm: clampNum(raw.caseRateCpm, 4, 45, DEFAULT_PALLETIZER_PARAMS.caseRateCpm),
    targetShiftPallets: Math.round(
      clampNum(raw.targetShiftPallets, 10, 400, DEFAULT_PALLETIZER_PARAMS.targetShiftPallets),
    ),
    caseLengthMm: clampNum(raw.caseLengthMm, 220, 520, DEFAULT_PALLETIZER_PARAMS.caseLengthMm),
    caseWidthMm: clampNum(raw.caseWidthMm, 160, 380, DEFAULT_PALLETIZER_PARAMS.caseWidthMm),
    caseHeightMm: clampNum(raw.caseHeightMm, 140, 360, DEFAULT_PALLETIZER_PARAMS.caseHeightMm),
    caseWeightKg: clampNum(raw.caseWeightKg, 2, 30, DEFAULT_PALLETIZER_PARAMS.caseWeightKg),
    layersCount: Math.round(clampNum(raw.layersCount, 2, 8, DEFAULT_PALLETIZER_PARAMS.layersCount)),
    efficiencyPct: clampNum(raw.efficiencyPct, 50, 100, DEFAULT_PALLETIZER_PARAMS.efficiencyPct),
    shiftHours: clampNum(raw.shiftHours, 4, 24, DEFAULT_PALLETIZER_PARAMS.shiftHours),
    maxStackHeightMm: clampNum(
      raw.maxStackHeightMm,
      1200,
      2200,
      DEFAULT_PALLETIZER_PARAMS.maxStackHeightMm,
    ),
    palletTareKg: clampNum(raw.palletTareKg, 18, 32, DEFAULT_PALLETIZER_PARAMS.palletTareKg),
    guardOpacity: clampNum(raw.guardOpacity, 0, 100, DEFAULT_PALLETIZER_PARAMS.guardOpacity),
    explode: clampNum(raw.explode, 0, 100, DEFAULT_PALLETIZER_PARAMS.explode),
  };

  const parsed = PalletizerParamsSchema.safeParse(preClamped);
  return parsed.success ? parsed.data : DEFAULT_PALLETIZER_PARAMS;
}

export function getPalletizerEnvelope(params: PalletizerParams): BoundingEnvelope {
  // Physical assembled machine footprint (never inflated by visual explode%)
  const explodeFactor = params.explode / 100;
  const lengthM = 4.6;
  const widthM = 3.2;
  const heightM = 3.15;
  const centerY = 1.58;

  const halfL = lengthM / 2;
  const halfW = widthM / 2;
  const halfH = heightM / 2;
  const boundingRadiusM = Math.sqrt(halfL * halfL + halfW * halfW + halfH * halfH);

  // Expanded bounding radius for camera framing when exploded
  const camHalfL = (lengthM + explodeFactor * 1.2) / 2;
  const camHalfW = (widthM + explodeFactor * 0.9) / 2;
  const camHalfH = (heightM + explodeFactor * 1.1) / 2;
  const cameraBoundingRadiusM = Math.sqrt(
    camHalfL * camHalfL + camHalfW * camHalfW + camHalfH * camHalfH,
  );

  return {
    lengthM,
    widthM,
    heightM,
    centerY,
    deckHeightM: DECK_HEIGHT_M,
    boundingRadiusM,
    cameraBoundingRadiusM,
    cameraCenterY: Number((centerY + explodeFactor * 0.25).toFixed(2)),
  };
}

export function getPalletizerClearanceZones(params: PalletizerParams): ClearanceZone2D[] {
  const flowSign = getFlowSign(params.flowDirection);

  return [
    {
      code: 'A1',
      specId: 'hmi-arm',
      title: { en: 'HMI Pedestal & Reset', zh: '触控操作柱与安全复位区' },
      clearanceNote: { en: 'Outside fence · ≥ 0.86 m aisle', zh: '围栏外侧 · 通道 ≥ 0.86 m' },
      center: [Number((-1.25 * flowSign).toFixed(3)), 1.66],
      size: [1.55, 0.86],
      tone: 'operator',
      facing: 'front',
    },
    {
      code: 'A2',
      specId: 'pallet-conveyor',
      title: { en: 'Forklift / AGV Pallet Pickup', zh: '叉车/AGV 满垛接驳通道' },
      clearanceNote: { en: '0.45 m roller deck · clear apron', zh: '辊道高 0.45 m · 叉车净空' },
      center: [Number((1.5 * flowSign).toFixed(3)), 1.66],
      size: [1.75, 0.86],
      tone: 'changeover',
      facing: 'front',
    },
    {
      code: 'M1',
      specId: 'pallet-magazine',
      title: { en: 'Empty Pallet Stack & Service', zh: '空托盘补给与控制柜检修' },
      clearanceNote: { en: 'IEC 60204-1 · ≥ 0.96 m aisle', zh: 'IEC 60204-1 · 检修净空 ≥ 0.96 m' },
      center: [Number((0.35 * flowSign).toFixed(3)), -1.78],
      size: [2.9, 0.96],
      tone: 'maintenance',
      facing: 'rear',
    },
  ];
}

export function getPalletizerServiceEnvelope(params: PalletizerParams): ServiceEnvelope2D {
  const env = getPalletizerEnvelope(params);
  const zones = getPalletizerClearanceZones(params);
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

export function getPalletizerPorts(params: PalletizerParams): EquipmentPort[] {
  const flowSign = getFlowSign(params.flowDirection);
  return [
    {
      id: 'inlet',
      type: 'inlet',
      label: { en: 'Case Infeed Conveyor', zh: '纸箱进箱辊道口' },
      position: [Number((-2.25 * flowSign).toFixed(3)), DECK_HEIGHT_M, 0.46],
      direction: [-flowSign, 0, 0],
      media: 'sealed_cases',
      mediaLabel: { en: 'Sealed Corrugated Shipping Cases', zh: '封口瓦楞纸箱流' },
      connectionSpec: { en: '900 mm transfer deck, powered roller', zh: '900 mm 基准面，动力辊道衔接' },
    },
    {
      id: 'outlet',
      type: 'outlet',
      label: { en: 'Loaded Pallet Discharge', zh: '满垛托盘输出口' },
      position: [Number((2.25 * flowSign).toFixed(3)), PALLET_CONVEYOR_Y, 0.34],
      direction: [flowSign, 0, 0],
      media: 'loaded_pallet',
      mediaLabel: { en: 'Unitized Full Pallets', zh: '码放成型满载托盘' },
      connectionSpec: { en: '450 mm heavy roller deck (forklift/AGV)', zh: '450 mm 重载托盘辊道（兼容叉车/AGV）' },
    },
    {
      id: 'utility-power',
      type: 'utility',
      label: { en: '400V Power & 6 bar Air', zh: '400V 电源与 6 bar 气源' },
      position: [Number((-0.95 * flowSign).toFixed(3)), 0.85, -1.26],
      direction: [0, 0, -1],
      media: 'power_and_air',
      mediaLabel: { en: '3-Phase 400V + Clean Dry Air', zh: '三相 400V 动力电 + 干燥压缩空气' },
      connectionSpec: { en: 'Rear cabinet bulkhead + E-stop loop', zh: '后置电控柜穿板接头与急停回路' },
    },
  ];
}

export const PALLETIZER_PRESETS: readonly EquipmentPreset<PalletizerParams>[] = [
  {
    id: 'food-cases-robotic',
    name: {
      en: 'Food RSC Robotic Cell (16 cpm)',
      zh: '食品纸箱 4 轴机器人码垛 (16 箱/分)',
    },
    description: {
      en: 'EUR 1200×800 interlocked pattern, 380×260×240 mm, 12 kg, 5 layers',
      zh: 'EUR 欧标托盘交错互锁码垛，380×260×240 mm，单箱 12 kg，5 层',
    },
    profile: 'dry-food',
    params: {
      solverMode: 'byCaseRate',
      palletizerType: 'robotic4Axis',
      palletStandard: 'EUR',
      layerPattern: 'interlocked',
      caseRateCpm: 16,
      caseLengthMm: 380,
      caseWidthMm: 260,
      caseHeightMm: 240,
      caseWeightKg: 12,
      layersCount: 5,
      efficiencyPct: 88,
      guardOpacity: 26,
      explode: 0,
    },
    playbackSpeed: 1,
  },
  {
    id: 'beverage-high-level',
    name: {
      en: 'High-Speed Beverage Layer (36 cpm)',
      zh: '高速饮料高位整层码垛 (36 箱/分)',
    },
    description: {
      en: 'GMA 1219×1016 high-level strip-apron palletizer, 360×240×260 mm, 14 kg',
      zh: 'GMA 美标托盘高位整层剥板码垛机，360×240×260 mm，单箱 14 kg',
    },
    profile: 'wet-washdown',
    params: {
      solverMode: 'byCaseRate',
      palletizerType: 'highLevelLayer',
      palletStandard: 'GMA',
      layerPattern: 'interlocked',
      caseRateCpm: 36,
      caseLengthMm: 360,
      caseWidthMm: 240,
      caseHeightMm: 260,
      caseWeightKg: 14,
      layersCount: 5,
      efficiencyPct: 88,
      guardOpacity: 24,
      explode: 0,
    },
    playbackSpeed: 1,
  },
  {
    id: 'pharma-gmp-compact',
    name: {
      en: 'cGMP Cleanroom Robotic Cell (10 cpm)',
      zh: '制药 cGMP 洁净机器人码垛 (10 箱/分)',
    },
    description: {
      en: 'EUR column-stacked pharma shippers, 320×220×200 mm, 6 kg, 6 layers',
      zh: 'EUR 立柱对齐码垛，320×220×200 mm，单箱 6 kg，6 层',
    },
    profile: 'pharma-gmp',
    params: {
      solverMode: 'byCaseRate',
      palletizerType: 'robotic4Axis',
      palletStandard: 'EUR',
      layerPattern: 'column',
      caseRateCpm: 10,
      caseLengthMm: 320,
      caseWidthMm: 220,
      caseHeightMm: 200,
      caseWeightKg: 6,
      layersCount: 6,
      efficiencyPct: 90,
      guardOpacity: 28,
      explode: 0,
    },
    playbackSpeed: 0.9,
  },
];
