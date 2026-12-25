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

export const CartonerParamsSchema = z.object({
  flowDirection: z.enum(['L2R', 'R2L']).default('L2R'),
  motionMode: z.enum(['continuous', 'intermittent']).default('continuous'),
  closureType: z.enum(['tuckIn', 'hotMelt']).default('hotMelt'),
  includeLeaflet: z.boolean().default(false),
  solverMode: z.enum(['bySpeed', 'byShiftCartons']).default('bySpeed'),
  speedCpm: z.coerce.number().min(20).max(240).default(120),
  targetShiftCartons: z.coerce.number().min(5000).max(150000).default(48000),
  cartonLengthMm: z.coerce.number().min(60).max(240).default(140),
  cartonWidthMm: z.coerce.number().min(30).max(110).default(55),
  cartonHeightMm: z.coerce.number().min(20).max(95).default(45),
  efficiencyPct: z.coerce.number().min(50).max(100).default(86),
  shiftHours: z.coerce.number().min(4).max(24).default(8),
  magazineCapacity: z.coerce.number().min(250).max(1200).default(600),
  glueGramsPerCarton: z.coerce.number().min(0.2).max(2.0).default(0.6),
  guardOpacity: z.coerce.number().min(0).max(100).default(26),
  cartonOpacity: z.coerce.number().min(30).max(100).default(78),
  explode: z.coerce.number().min(0).max(100).default(0),
});

export type CartonerParams = z.infer<typeof CartonerParamsSchema>;

export const DEFAULT_CARTONER_PARAMS: CartonerParams = {
  flowDirection: 'L2R',
  motionMode: 'continuous',
  closureType: 'hotMelt',
  includeLeaflet: false,
  solverMode: 'bySpeed',
  speedCpm: 120,
  targetShiftCartons: 48000,
  cartonLengthMm: 140,
  cartonWidthMm: 55,
  cartonHeightMm: 45,
  efficiencyPct: 86,
  shiftHours: 8,
  magazineCapacity: 600,
  glueGramsPerCarton: 0.6,
  guardOpacity: 26,
  cartonOpacity: 78,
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
export function sanitizeCartonerParams(
  raw: Partial<Record<keyof CartonerParams, unknown>>,
): CartonerParams {
  const preClamped = {
    flowDirection: raw.flowDirection === 'R2L' ? 'R2L' : 'L2R',
    motionMode: raw.motionMode === 'intermittent' ? 'intermittent' : 'continuous',
    closureType: raw.closureType === 'tuckIn' ? 'tuckIn' : 'hotMelt',
    includeLeaflet: raw.includeLeaflet === true || raw.includeLeaflet === 'true',
    solverMode: raw.solverMode === 'byShiftCartons' ? 'byShiftCartons' : 'bySpeed',
    speedCpm: clampNum(raw.speedCpm, 20, 240, DEFAULT_CARTONER_PARAMS.speedCpm),
    targetShiftCartons: Math.round(
      clampNum(
        raw.targetShiftCartons,
        5000,
        150000,
        DEFAULT_CARTONER_PARAMS.targetShiftCartons,
      ),
    ),
    cartonLengthMm: clampNum(raw.cartonLengthMm, 60, 240, DEFAULT_CARTONER_PARAMS.cartonLengthMm),
    cartonWidthMm: clampNum(raw.cartonWidthMm, 30, 110, DEFAULT_CARTONER_PARAMS.cartonWidthMm),
    cartonHeightMm: clampNum(raw.cartonHeightMm, 20, 95, DEFAULT_CARTONER_PARAMS.cartonHeightMm),
    efficiencyPct: clampNum(raw.efficiencyPct, 50, 100, DEFAULT_CARTONER_PARAMS.efficiencyPct),
    shiftHours: clampNum(raw.shiftHours, 4, 24, DEFAULT_CARTONER_PARAMS.shiftHours),
    magazineCapacity: Math.round(
      clampNum(raw.magazineCapacity, 250, 1200, DEFAULT_CARTONER_PARAMS.magazineCapacity),
    ),
    glueGramsPerCarton: clampNum(
      raw.glueGramsPerCarton,
      0.2,
      2.0,
      DEFAULT_CARTONER_PARAMS.glueGramsPerCarton,
    ),
    guardOpacity: clampNum(raw.guardOpacity, 0, 100, DEFAULT_CARTONER_PARAMS.guardOpacity),
    cartonOpacity: clampNum(raw.cartonOpacity, 30, 100, DEFAULT_CARTONER_PARAMS.cartonOpacity),
    explode: clampNum(raw.explode, 0, 100, DEFAULT_CARTONER_PARAMS.explode),
  };

  const parsed = CartonerParamsSchema.safeParse(preClamped);
  return parsed.success ? parsed.data : DEFAULT_CARTONER_PARAMS;
}

export function getCartonerEnvelope(params: CartonerParams): BoundingEnvelope {
  // Physical assembled machine footprint (never inflated by visual explode%)
  const explodeFactor = params.explode / 100;
  const lengthM = 4.4;
  const widthM = 1.56;
  const heightM = 1.98;
  const centerY = 0.99;

  const halfL = lengthM / 2;
  const halfW = widthM / 2;
  const halfH = heightM / 2;
  const boundingRadiusM = Math.sqrt(halfL * halfL + halfW * halfW + halfH * halfH);

  // Expanded bounding radius for camera framing when exploded
  const camHalfL = (lengthM + explodeFactor * 1.1) / 2;
  const camHalfW = (widthM + explodeFactor * 0.6) / 2;
  const camHalfH = (heightM + explodeFactor * 0.75) / 2;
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
    cameraCenterY: Number((centerY + explodeFactor * 0.2).toFixed(2)),
  };
}

export function getCartonerClearanceZones(params: CartonerParams): ClearanceZone2D[] {
  const flowSign = getFlowSign(params.flowDirection);

  return [
    {
      code: 'A1',
      specId: 'carton-magazine',
      title: { en: 'Magazine Reload & Erector', zh: '彩盒坯料仓补料与开盒区' },
      clearanceNote: { en: 'Ergonomic reload · ≥ 0.88 m aisle', zh: '补料通道 ≥ 0.88 m' },
      center: [Number((-1.25 * flowSign).toFixed(3)), 1.18],
      size: [1.5, 0.88],
      tone: 'changeover',
      facing: 'front',
    },
    {
      code: 'A2',
      specId: 'hmi-arm',
      title: { en: 'HMI, Closure & Discharge QC', zh: '触控屏、封盒与出料质检' },
      clearanceNote: { en: 'HMI 1.48 m · ≥ 0.88 m aisle', zh: '屏高 1.48 m · 通道 ≥ 0.88 m' },
      center: [Number((1.05 * flowSign).toFixed(3)), 1.18],
      size: [1.8, 0.88],
      tone: 'operator',
      facing: 'front',
    },
    {
      code: 'M1',
      specId: 'frame-cabinet',
      title: { en: 'Rear Drive & Melter Service', zh: '后置传动箱与热熔胶机检修' },
      clearanceNote: { en: 'IEC 60204-1 · ≥ 0.94 m door clear', zh: 'IEC 60204-1 · 开门净空 ≥ 0.94 m' },
      center: [0, -1.24],
      size: [3.1, 0.94],
      tone: 'maintenance',
      facing: 'rear',
    },
  ];
}

export function getCartonerServiceEnvelope(params: CartonerParams): ServiceEnvelope2D {
  const env = getCartonerEnvelope(params);
  const zones = getCartonerClearanceZones(params);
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

export function getCartonerPorts(params: CartonerParams): EquipmentPort[] {
  const flowSign = getFlowSign(params.flowDirection);
  return [
    {
      id: 'inlet',
      type: 'inlet',
      label: { en: 'Product Bucket Infeed', zh: '物料料斗链进料口' },
      position: [Number((-2.2 * flowSign).toFixed(3)), DECK_HEIGHT_M, -0.18],
      direction: [-flowSign, 0, 0],
      media: 'primary_packs',
      mediaLabel: { en: 'Primary Packs / Blisters / Trays', zh: '内包袋/泡罩/托盘物料' },
      connectionSpec: { en: '900 mm deck, flighted bucket chain', zh: '900 mm 基准面，带挡板分格料链' },
    },
    {
      id: 'outlet',
      type: 'outlet',
      label: { en: 'Sealed Carton Outfeed', zh: '封盒成品彩盒出料口' },
      position: [Number((2.2 * flowSign).toFixed(3)), DECK_HEIGHT_M, 0.18],
      direction: [flowSign, 0, 0],
      media: 'sealed_cartons',
      mediaLabel: { en: 'Closed Retail Cartons', zh: '封口成品零售彩盒' },
      connectionSpec: { en: '900 mm deck, side compression belt exit', zh: '900 mm 基准面，双侧夹持出盒' },
    },
    {
      id: 'utility-air',
      type: 'utility',
      label: { en: 'Vacuum & Pneumatic Feed', zh: '真空与气动接口' },
      position: [Number((-0.8 * flowSign).toFixed(3)), 0.75, -0.76],
      direction: [0, 0, -1],
      media: 'compressed_air',
      mediaLabel: { en: '6 bar Clean Dry Air', zh: '6 bar 洁净干燥压缩空气' },
      connectionSpec: { en: '1/2" BSPF FRL + vacuum venturi manifold', zh: '1/2" 内螺纹三联件与真空发生器汇流排' },
    },
  ];
}

export const CARTONER_PRESETS: readonly EquipmentPreset<CartonerParams>[] = [
  {
    id: 'cereal-snack-hotmelt',
    name: {
      en: 'Snack / Biscuit Hot-Melt (160 cpm)',
      zh: '零食/饼干高速热熔胶装盒 (160 盒/分)',
    },
    description: {
      en: 'Continuous barrel-cam hot-melt cartoner, 155×60×48 mm @ 86% OEE',
      zh: '连续凸轮热熔胶封盒，155×60×48 mm，86% OEE',
    },
    profile: 'dry-food',
    params: {
      solverMode: 'bySpeed',
      motionMode: 'continuous',
      closureType: 'hotMelt',
      includeLeaflet: false,
      speedCpm: 160,
      cartonLengthMm: 155,
      cartonWidthMm: 60,
      cartonHeightMm: 48,
      efficiencyPct: 86,
      guardOpacity: 26,
      cartonOpacity: 78,
      explode: 0,
    },
    playbackSpeed: 1,
  },
  {
    id: 'pharma-blister-tuck',
    name: {
      en: 'cGMP Pharma Blister + Leaflet (90 cpm)',
      zh: '制药泡罩插舌装盒 + 说明书 (90 盒/分)',
    },
    description: {
      en: 'GMP balcony cartoner with tuck-in flaps and automatic leaflet feeder',
      zh: 'GMP 阳台式机架，机械插舌封盒并集成折页说明书插入机',
    },
    profile: 'pharma-gmp',
    params: {
      solverMode: 'bySpeed',
      motionMode: 'continuous',
      closureType: 'tuckIn',
      includeLeaflet: true,
      speedCpm: 90,
      cartonLengthMm: 115,
      cartonWidthMm: 45,
      cartonHeightMm: 34,
      efficiencyPct: 90,
      guardOpacity: 28,
      cartonOpacity: 75,
      explode: 0,
    },
    playbackSpeed: 0.9,
  },
  {
    id: 'frozen-tray-intermittent',
    name: {
      en: 'Washdown Frozen Ready-Meal (65 cpm)',
      zh: '湿区速冻托盘间歇装盒 (65 盒/分)',
    },
    description: {
      en: 'IP66 intermittent servo cartoner with hot-melt closure, 195×78×52 mm',
      zh: 'IP66 间歇步进伺服推料 + 热熔胶封盒，195×78×52 mm',
    },
    profile: 'wet-washdown',
    params: {
      solverMode: 'bySpeed',
      motionMode: 'intermittent',
      closureType: 'hotMelt',
      includeLeaflet: false,
      speedCpm: 65,
      cartonLengthMm: 195,
      cartonWidthMm: 78,
      cartonHeightMm: 52,
      efficiencyPct: 82,
      guardOpacity: 26,
      cartonOpacity: 78,
      explode: 0,
    },
    playbackSpeed: 0.85,
  },
];
