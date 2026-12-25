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

export const RotaryFillerParamsSchema = z.object({
  flowDirection: z.enum(['L2R', 'R2L']).default('L2R'),
  fillerType: z.enum(['gravity', 'volumetricPiston']).default('gravity'),
  capType: z.enum(['screwCap', 'snapCap']).default('screwCap'),
  solverMode: z.enum(['bySpeed', 'byShiftLiters']).default('bySpeed'),
  speedBph: z.coerce.number().min(2000).max(24000).default(12000),
  targetShiftLiters: z.coerce.number().min(2000).max(150000).default(38000),
  fillVolumeMl: z.coerce.number().min(150).max(2000).default(500),
  bottleDiameterMm: z.coerce.number().min(48).max(98).default(70),
  bottleHeightMm: z.coerce.number().min(120).max(320).default(220),
  viscosityCp: z.coerce.number().min(1).max(2500).default(15),
  efficiencyPct: z.coerce.number().min(50).max(100).default(88),
  shiftHours: z.coerce.number().min(4).max(24).default(8),
  valveCount: z.coerce.number().min(12).max(36).default(18),
  cipCycleMin: z.coerce.number().min(15).max(60).default(30),
  cutawayAngleDeg: z.coerce.number().min(0).max(180).default(110),
  guardOpacity: z.coerce.number().min(0).max(100).default(26),
  explode: z.coerce.number().min(0).max(100).default(0),
});

export type RotaryFillerParams = z.infer<typeof RotaryFillerParamsSchema>;

export const DEFAULT_ROTARY_FILLER_PARAMS: RotaryFillerParams = {
  flowDirection: 'L2R',
  fillerType: 'gravity',
  capType: 'screwCap',
  solverMode: 'bySpeed',
  speedBph: 12000,
  targetShiftLiters: 38000,
  fillVolumeMl: 500,
  bottleDiameterMm: 70,
  bottleHeightMm: 220,
  viscosityCp: 15,
  efficiencyPct: 88,
  shiftHours: 8,
  valveCount: 18,
  cipCycleMin: 30,
  cutawayAngleDeg: 110,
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
export function sanitizeRotaryFillerParams(
  raw: Partial<Record<keyof RotaryFillerParams, unknown>>,
): RotaryFillerParams {
  const preClamped = {
    flowDirection: raw.flowDirection === 'R2L' ? 'R2L' : 'L2R',
    fillerType: raw.fillerType === 'volumetricPiston' ? 'volumetricPiston' : 'gravity',
    capType: raw.capType === 'snapCap' ? 'snapCap' : 'screwCap',
    solverMode: raw.solverMode === 'byShiftLiters' ? 'byShiftLiters' : 'bySpeed',
    speedBph: clampNum(raw.speedBph, 2000, 24000, DEFAULT_ROTARY_FILLER_PARAMS.speedBph),
    targetShiftLiters: Math.round(
      clampNum(
        raw.targetShiftLiters,
        2000,
        150000,
        DEFAULT_ROTARY_FILLER_PARAMS.targetShiftLiters,
      ),
    ),
    fillVolumeMl: clampNum(raw.fillVolumeMl, 150, 2000, DEFAULT_ROTARY_FILLER_PARAMS.fillVolumeMl),
    bottleDiameterMm: clampNum(
      raw.bottleDiameterMm,
      48,
      98,
      DEFAULT_ROTARY_FILLER_PARAMS.bottleDiameterMm,
    ),
    bottleHeightMm: clampNum(
      raw.bottleHeightMm,
      120,
      320,
      DEFAULT_ROTARY_FILLER_PARAMS.bottleHeightMm,
    ),
    viscosityCp: clampNum(raw.viscosityCp, 1, 2500, DEFAULT_ROTARY_FILLER_PARAMS.viscosityCp),
    efficiencyPct: clampNum(raw.efficiencyPct, 50, 100, DEFAULT_ROTARY_FILLER_PARAMS.efficiencyPct),
    shiftHours: clampNum(raw.shiftHours, 4, 24, DEFAULT_ROTARY_FILLER_PARAMS.shiftHours),
    valveCount: Math.round(
      clampNum(raw.valveCount, 12, 36, DEFAULT_ROTARY_FILLER_PARAMS.valveCount),
    ),
    cipCycleMin: clampNum(raw.cipCycleMin, 15, 60, DEFAULT_ROTARY_FILLER_PARAMS.cipCycleMin),
    cutawayAngleDeg: clampNum(
      raw.cutawayAngleDeg,
      0,
      180,
      DEFAULT_ROTARY_FILLER_PARAMS.cutawayAngleDeg,
    ),
    guardOpacity: clampNum(raw.guardOpacity, 0, 100, DEFAULT_ROTARY_FILLER_PARAMS.guardOpacity),
    explode: clampNum(raw.explode, 0, 100, DEFAULT_ROTARY_FILLER_PARAMS.explode),
  };

  const parsed = RotaryFillerParamsSchema.safeParse(preClamped);
  return parsed.success ? parsed.data : DEFAULT_ROTARY_FILLER_PARAMS;
}

export function getRotaryFillerEnvelope(params: RotaryFillerParams): BoundingEnvelope {
  // Physical assembled machine footprint (never inflated by visual explode%)
  const explodeFactor = params.explode / 100;
  const lengthM = 3.8;
  const widthM = 1.76;
  const heightM = 2.48;
  const centerY = 1.24;

  const halfL = lengthM / 2;
  const halfW = widthM / 2;
  const halfH = heightM / 2;
  const boundingRadiusM = Math.sqrt(halfL * halfL + halfW * halfW + halfH * halfH);

  // Expanded bounding radius for camera framing when exploded
  const camHalfL = (lengthM + explodeFactor * 1.1) / 2;
  const camHalfW = (widthM + explodeFactor * 0.6) / 2;
  const camHalfH = (heightM + explodeFactor * 0.9) / 2;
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
    cameraCenterY: Number((centerY + explodeFactor * 0.24).toFixed(2)),
  };
}

export function getRotaryFillerClearanceZones(params: RotaryFillerParams): ClearanceZone2D[] {
  const flowSign = getFlowSign(params.flowDirection);

  return [
    {
      code: 'A1',
      specId: 'infeed-screw-star',
      title: { en: 'Infeed & Starwheel Changeover', zh: '进瓶螺杆与星轮换型区' },
      clearanceNote: { en: '0.90 m deck · ≥ 0.90 m aisle', zh: '台面 0.90 m · 通道 ≥ 0.90 m' },
      center: [Number((-0.85 * flowSign).toFixed(3)), 1.28],
      size: [1.5, 0.9],
      tone: 'changeover',
      facing: 'front',
    },
    {
      code: 'A2',
      specId: 'guarding-hmi',
      title: { en: 'HMI, Bowl & Capper Access', zh: '触控屏、料缸与旋盖维护区' },
      clearanceNote: { en: 'HMI 1.48 m · Door Swing Clear', zh: '屏高 1.48 m · 门扇净空' },
      center: [Number((0.78 * flowSign).toFixed(3)), 1.28],
      size: [1.65, 0.9],
      tone: 'operator',
      facing: 'front',
    },
    {
      code: 'M1',
      specId: 'monoblock-base',
      title: { en: 'Rear CIP & Main Drive Service', zh: '后置 CIP 阀阵与主驱动检修' },
      clearanceNote: { en: 'IEC 60204-1 · ≥ 0.95 m aisle', zh: 'IEC 60204-1 · 检修净空 ≥ 0.95 m' },
      center: [0, -1.28],
      size: [2.6, 0.95],
      tone: 'maintenance',
      facing: 'rear',
    },
  ];
}

export function getRotaryFillerServiceEnvelope(params: RotaryFillerParams): ServiceEnvelope2D {
  const env = getRotaryFillerEnvelope(params);
  const zones = getRotaryFillerClearanceZones(params);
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

export function getRotaryFillerPorts(params: RotaryFillerParams): EquipmentPort[] {
  const flowSign = getFlowSign(params.flowDirection);
  return [
    {
      id: 'inlet',
      type: 'inlet',
      label: { en: 'Empty Bottle Infeed', zh: '空瓶进瓶端口' },
      position: [Number((-1.9 * flowSign).toFixed(3)), DECK_HEIGHT_M, 0.35],
      direction: [-flowSign, 0, 0],
      media: 'empty_bottles',
      mediaLabel: { en: 'Empty PET / Glass Bottles', zh: '空 PET / 玻璃瓶流' },
      connectionSpec: { en: '900 mm slat chain, timing screw entry', zh: '900 mm 链板基准面，螺杆分瓶导入' },
    },
    {
      id: 'outlet',
      type: 'outlet',
      label: { en: 'Capped Bottle Outfeed', zh: '成品封盖出瓶口' },
      position: [Number((1.9 * flowSign).toFixed(3)), DECK_HEIGHT_M, 0.35],
      direction: [flowSign, 0, 0],
      media: 'capped_bottles',
      mediaLabel: { en: 'Filled & Capped Bottles', zh: '灌装封盖成品瓶' },
      connectionSpec: { en: '900 mm slat chain handoff', zh: '900 mm 链板输送对接' },
    },
    {
      id: 'utility-product',
      type: 'utility',
      label: { en: 'DN50 Product Feed', zh: 'DN50 料液进料口' },
      position: [Number((-0.22 * flowSign).toFixed(3)), 2.44, -0.54],
      direction: [0, 0, -1],
      media: 'sanitary_liquid_product',
      mediaLabel: { en: 'Sanitary Liquid Product', zh: '卫生级液态物料' },
      connectionSpec: { en: 'DN50 Tri-Clamp (316L, Ra ≤ 0.4 μm)', zh: 'DN50 快装卡盘 (316L, Ra ≤ 0.4 μm)' },
    },
    {
      id: 'utility-cip',
      type: 'utility',
      label: { en: 'CIP Supply / Return', zh: 'CIP 清洗供回液口' },
      position: [Number((-0.22 * flowSign).toFixed(3)), 0.56, -0.84],
      direction: [0, 0, -1],
      media: 'cip_solution',
      mediaLabel: { en: 'Closed-Loop CIP Solution', zh: '闭环 CIP 酸碱清洗液' },
      connectionSpec: { en: 'DN40 Tri-Clamp manifold + drain pan', zh: 'DN40 快装汇流排 + 自排空接液盘' },
    },
  ];
}

export const ROTARY_FILLER_PRESETS: readonly EquipmentPreset<RotaryFillerParams>[] = [
  {
    id: 'still-water-pet',
    name: {
      en: 'Still Water / RTD Beverage (18,000 bph)',
      zh: '纯净水 / 即饮饮料线 (18,000 瓶/时)',
    },
    description: {
      en: 'High-speed gravity filler + screw capper, 500 mL PET bottle @ 1 cP',
      zh: '高速重力灌装 + 伺服旋盖一体机，500 mL PET 瓶，粘度 1 cP',
    },
    profile: 'wet-washdown',
    params: {
      solverMode: 'bySpeed',
      fillerType: 'gravity',
      capType: 'screwCap',
      speedBph: 18000,
      fillVolumeMl: 500,
      bottleDiameterMm: 66,
      bottleHeightMm: 220,
      viscosityCp: 1,
      valveCount: 24,
      efficiencyPct: 88,
      cutawayAngleDeg: 110,
      guardOpacity: 24,
      explode: 0,
    },
    playbackSpeed: 1,
  },
  {
    id: 'dairy-esl-piston',
    name: {
      en: 'Sanitary ESL Dairy / Yogurt (10,000 bph)',
      zh: 'ESL 低温乳品 / 酸奶 (10,000 瓶/时)',
    },
    description: {
      en: 'Volumetric piston filler + snap capper, 750 mL @ 450 cP',
      zh: '容积柱塞灌装 + 压盖一体机，750 mL 乳品瓶，粘度 450 cP',
    },
    profile: 'wet-washdown',
    params: {
      solverMode: 'bySpeed',
      fillerType: 'volumetricPiston',
      capType: 'snapCap',
      speedBph: 10000,
      fillVolumeMl: 750,
      bottleDiameterMm: 78,
      bottleHeightMm: 235,
      viscosityCp: 450,
      valveCount: 18,
      efficiencyPct: 86,
      cutawayAngleDeg: 130,
      guardOpacity: 26,
      explode: 0,
    },
    playbackSpeed: 1,
  },
  {
    id: 'pharma-syrup-gmp',
    name: {
      en: 'cGMP Syrup / Nutraceutical (4,500 bph)',
      zh: '制药 cGMP 糖浆 / 营养液 (4,500 瓶/时)',
    },
    description: {
      en: '316L piston precision dosing + servo torque screw cap, 250 mL @ 800 cP',
      zh: '316L 精密柱塞定量 + 伺服力矩旋盖，250 mL，粘度 800 cP',
    },
    profile: 'pharma-gmp',
    params: {
      solverMode: 'bySpeed',
      fillerType: 'volumetricPiston',
      capType: 'screwCap',
      speedBph: 4500,
      fillVolumeMl: 250,
      bottleDiameterMm: 62,
      bottleHeightMm: 165,
      viscosityCp: 800,
      valveCount: 12,
      efficiencyPct: 90,
      cutawayAngleDeg: 115,
      guardOpacity: 30,
      explode: 0,
    },
    playbackSpeed: 0.75,
  },
];
