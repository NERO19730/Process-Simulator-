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

export const VffsBaggerParamsSchema = z.object({
  flowDirection: z.enum(['L2R', 'R2L']).default('L2R'),
  dosingType: z.enum(['multihead', 'auger']).default('multihead'),
  bagStyle: z.enum(['pillow', 'gussetedBlock']).default('pillow'),
  solverMode: z.enum(['bySpeed', 'byShiftWeight']).default('bySpeed'),
  speedBpm: z.coerce.number().min(20).max(160).default(85),
  targetShiftKg: z.coerce.number().min(500).max(40000).default(6000),
  targetWeightG: z.coerce.number().min(20).max(2000).default(200),
  bagWidthMm: z.coerce.number().min(80).max(320).default(160),
  bagLengthMm: z.coerce.number().min(100).max(360).default(240),
  gussetDepthMm: z.coerce.number().min(0).max(80).default(40),
  efficiencyPct: z.coerce.number().min(50).max(100).default(85),
  shiftHours: z.coerce.number().min(4).max(24).default(8),
  finSealMm: z.coerce.number().min(12).max(35).default(22),
  rollLengthM: z.coerce.number().min(500).max(5000).default(2000),
  guardOpacity: z.coerce.number().min(0).max(100).default(28),
  filmOpacity: z.coerce.number().min(0).max(100).default(55),
  explode: z.coerce.number().min(0).max(100).default(0),
});

export type VffsBaggerParams = z.infer<typeof VffsBaggerParamsSchema>;

export const DEFAULT_VFFS_BAGGER_PARAMS: VffsBaggerParams = {
  flowDirection: 'L2R',
  dosingType: 'multihead',
  bagStyle: 'pillow',
  solverMode: 'bySpeed',
  speedBpm: 85,
  targetShiftKg: 6000,
  targetWeightG: 200,
  bagWidthMm: 160,
  bagLengthMm: 240,
  gussetDepthMm: 40,
  efficiencyPct: 85,
  shiftHours: 8,
  finSealMm: 22,
  rollLengthM: 2000,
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
export function sanitizeVffsBaggerParams(
  raw: Partial<Record<keyof VffsBaggerParams, unknown>>,
): VffsBaggerParams {
  const preClamped = {
    flowDirection: raw.flowDirection === 'R2L' ? 'R2L' : 'L2R',
    dosingType: raw.dosingType === 'auger' ? 'auger' : 'multihead',
    bagStyle: raw.bagStyle === 'gussetedBlock' ? 'gussetedBlock' : 'pillow',
    solverMode: raw.solverMode === 'byShiftWeight' ? 'byShiftWeight' : 'bySpeed',
    speedBpm: clampNum(raw.speedBpm, 20, 160, DEFAULT_VFFS_BAGGER_PARAMS.speedBpm),
    targetShiftKg: Math.round(
      clampNum(raw.targetShiftKg, 500, 40000, DEFAULT_VFFS_BAGGER_PARAMS.targetShiftKg),
    ),
    targetWeightG: clampNum(raw.targetWeightG, 20, 2000, DEFAULT_VFFS_BAGGER_PARAMS.targetWeightG),
    bagWidthMm: clampNum(raw.bagWidthMm, 80, 320, DEFAULT_VFFS_BAGGER_PARAMS.bagWidthMm),
    bagLengthMm: clampNum(raw.bagLengthMm, 100, 360, DEFAULT_VFFS_BAGGER_PARAMS.bagLengthMm),
    gussetDepthMm: clampNum(raw.gussetDepthMm, 0, 80, DEFAULT_VFFS_BAGGER_PARAMS.gussetDepthMm),
    efficiencyPct: clampNum(raw.efficiencyPct, 50, 100, DEFAULT_VFFS_BAGGER_PARAMS.efficiencyPct),
    shiftHours: clampNum(raw.shiftHours, 4, 24, DEFAULT_VFFS_BAGGER_PARAMS.shiftHours),
    finSealMm: clampNum(raw.finSealMm, 12, 35, DEFAULT_VFFS_BAGGER_PARAMS.finSealMm),
    rollLengthM: clampNum(raw.rollLengthM, 500, 5000, DEFAULT_VFFS_BAGGER_PARAMS.rollLengthM),
    guardOpacity: clampNum(raw.guardOpacity, 0, 100, DEFAULT_VFFS_BAGGER_PARAMS.guardOpacity),
    filmOpacity: clampNum(raw.filmOpacity, 0, 100, DEFAULT_VFFS_BAGGER_PARAMS.filmOpacity),
    explode: clampNum(raw.explode, 0, 100, DEFAULT_VFFS_BAGGER_PARAMS.explode),
  };

  const parsed = VffsBaggerParamsSchema.safeParse(preClamped);
  return parsed.success ? parsed.data : DEFAULT_VFFS_BAGGER_PARAMS;
}

export function getVffsBaggerEnvelope(params: VffsBaggerParams): BoundingEnvelope {
  // Physical assembled machine footprint (never inflated by visual explode%)
  const explodeFactor = params.explode / 100;
  const lengthM = 2.6;
  const widthM = 1.44;
  const heightM = params.dosingType === 'multihead' ? 3.25 : 2.95;
  const centerY = Number((heightM / 2).toFixed(2));

  const halfL = lengthM / 2;
  const halfW = widthM / 2;
  const halfH = heightM / 2;
  const boundingRadiusM = Math.sqrt(halfL * halfL + halfW * halfW + halfH * halfH);

  // Expanded bounding radius for camera framing when exploded
  const camHalfL = (lengthM + explodeFactor * 1.1) / 2;
  const camHalfW = (widthM + explodeFactor * 0.5) / 2;
  const camHalfH = (heightM + explodeFactor * 0.85) / 2;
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

export function getVffsBaggerClearanceZones(params: VffsBaggerParams): ClearanceZone2D[] {
  const flowSign = getFlowSign(params.flowDirection);

  return [
    {
      code: 'A1',
      specId: 'hmi-arm',
      title: { en: 'HMI, Jaw & Collar Access', zh: '触控屏、封刀与成型器维护' },
      clearanceNote: { en: 'HMI 1.48 m · ≥ 0.90 m aisle', zh: '屏高 1.48 m · 通道 ≥ 0.90 m' },
      center: [Number((0.24 * flowSign).toFixed(3)), 0.96],
      size: [1.34, 0.86],
      tone: 'operator',
      facing: 'front',
    },
    {
      code: 'A2',
      specId: 'film-unwind',
      title: { en: 'Film Splice & Reel Hoist', zh: '卷膜更换与接膜作业区' },
      clearanceNote: { en: 'Reel axis 1.18 m · Clear 0.90 m', zh: '膜轴 1.18 m · 净空 ≥ 0.90 m' },
      center: [Number((-1.02 * flowSign).toFixed(3)), 0.96],
      size: [0.88, 0.86],
      tone: 'changeover',
      facing: 'front',
    },
    {
      code: 'M1',
      specId: 'frame-cabinet',
      title: { en: 'Rear Cabinet Service', zh: '后置电控柜检修通道' },
      clearanceNote: { en: 'IEC 60204-1 · ≥ 0.95 m door clearance', zh: 'IEC 60204-1 · 开门净空 ≥ 0.95 m' },
      center: [Number((-0.55 * flowSign).toFixed(3)), -1.16],
      size: [1.3, 0.95],
      tone: 'maintenance',
      facing: 'rear',
    },
  ];
}

export function getVffsBaggerServiceEnvelope(params: VffsBaggerParams): ServiceEnvelope2D {
  const env = getVffsBaggerEnvelope(params);
  const zones = getVffsBaggerClearanceZones(params);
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

export function getVffsBaggerPorts(params: VffsBaggerParams): EquipmentPort[] {
  const flowSign = getFlowSign(params.flowDirection);
  const inletY = params.dosingType === 'multihead' ? 3.24 : 2.94;
  return [
    {
      id: 'inlet',
      type: 'inlet',
      label:
        params.dosingType === 'multihead'
          ? { en: 'Top Weigher Feed Inlet', zh: '顶部组合秤进料口' }
          : { en: 'Top Auger Hopper Inlet', zh: '顶部螺杆料斗进料口' },
      position: [Number((-0.16 * flowSign).toFixed(3)), inletY, 0],
      direction: [0, -1, 0],
      media: 'bulk_product',
      mediaLabel: { en: 'Bulk Dry / IQF Product', zh: '散装颗粒/粉体物料' },
      connectionSpec: {
        en: params.dosingType === 'multihead' ? 'Ø320 mm dispersion cone chute' : 'Ø300 mm flanged powder hopper',
        zh: params.dosingType === 'multihead' ? 'Ø320 mm 分散锥进料溜槽' : 'Ø300 mm 法兰粉体料斗接口',
      },
    },
    {
      id: 'outlet',
      type: 'outlet',
      label: { en: 'Sealed Pouch Outfeed Port', zh: '成品包装袋出料口' },
      position: [Number((1.3 * flowSign).toFixed(3)), DECK_HEIGHT_M, 0],
      direction: [flowSign, 0, 0],
      media: 'sealed_pouch',
      mediaLabel: { en: 'Sealed Vertical Pouches', zh: '立式密封成品袋' },
      connectionSpec: {
        en: '900 mm transfer deck, cleated incline exit',
        zh: '900 mm 输送基准面，爬坡带平段衔接',
      },
    },
    {
      id: 'utility-air',
      type: 'utility',
      label: { en: 'Air & Optional N₂ Manifold', zh: '气源与可选充氮接口' },
      position: [Number((-0.85 * flowSign).toFixed(3)), 1.05, -0.7],
      direction: [0, 0, -1],
      media: 'compressed_air_n2',
      mediaLabel: { en: '6 bar Clean Dry Air / MAP N₂', zh: '6 bar 洁净压缩空气 / 气调氮气' },
      connectionSpec: {
        en: '1/2" BSPF FRL + optional N₂ flush regulator',
        zh: '1/2" 内螺纹三联件 + 可选充氮减压阀',
      },
    },
  ];
}

export const VFFS_BAGGER_PRESETS: readonly EquipmentPreset<VffsBaggerParams>[] = [
  {
    id: 'snack-pillow-multihead',
    name: {
      en: 'Snack Chips Pillow (110 bpm)',
      zh: '膨化零食枕式袋 (110 袋/分)',
    },
    description: {
      en: '10-head multihead weigher, 75 g pillow bag 160×240 mm @ 85% OEE',
      zh: '10头组合秤，75 g 枕式背封袋 160×240 mm，85% OEE',
    },
    profile: 'dry-food',
    params: {
      solverMode: 'bySpeed',
      dosingType: 'multihead',
      bagStyle: 'pillow',
      speedBpm: 110,
      targetWeightG: 75,
      bagWidthMm: 160,
      bagLengthMm: 240,
      gussetDepthMm: 0,
      efficiencyPct: 85,
      guardOpacity: 28,
      filmOpacity: 55,
      explode: 0,
    },
    playbackSpeed: 1,
  },
  {
    id: 'coffee-gusseted-auger',
    name: {
      en: 'Coffee / Powder Block-Bottom (55 bpm)',
      zh: '咖啡粉/奶粉块底折边袋 (55 袋/分)',
    },
    description: {
      en: 'Servo auger doser, 500 g gusseted block bag 140×260×60 mm',
      zh: '伺服螺杆充填，500 g 四边折角自立袋 140×260×60 mm',
    },
    profile: 'dry-food',
    params: {
      solverMode: 'bySpeed',
      dosingType: 'auger',
      bagStyle: 'gussetedBlock',
      speedBpm: 55,
      targetWeightG: 500,
      bagWidthMm: 140,
      bagLengthMm: 260,
      gussetDepthMm: 60,
      efficiencyPct: 84,
      guardOpacity: 28,
      filmOpacity: 52,
      explode: 0,
    },
    playbackSpeed: 1,
  },
  {
    id: 'iqf-washdown-veggies',
    name: {
      en: 'Washdown IQF Veg / Cheese (75 bpm)',
      zh: '湿法水洗速冻蔬菜/奶酪 (75 袋/分)',
    },
    description: {
      en: 'IP66/69K multihead washdown bagger, 400 g pillow pouch 200×280 mm',
      zh: 'IP66/69K 水洗多头秤立包机，400 g 枕式袋 200×280 mm',
    },
    profile: 'wet-washdown',
    params: {
      solverMode: 'bySpeed',
      dosingType: 'multihead',
      bagStyle: 'pillow',
      speedBpm: 75,
      targetWeightG: 400,
      bagWidthMm: 200,
      bagLengthMm: 280,
      gussetDepthMm: 0,
      efficiencyPct: 82,
      guardOpacity: 30,
      filmOpacity: 50,
      explode: 0,
    },
    playbackSpeed: 1,
  },
];
