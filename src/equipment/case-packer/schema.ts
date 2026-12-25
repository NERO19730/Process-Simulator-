import { z } from 'zod';
import {
  getFlowSign,
  type BoundingEnvelope,
  type ClearanceZone2D,
  type EquipmentPort,
  type EquipmentPreset,
  type ServiceEnvelope2D,
} from '../../core/types';

export const CASE_PACKER_DECK_M = 0.9;

export const CasePackerParamsSchema = z.object({
  flowDirection: z.enum(['L2R', 'R2L']).default('L2R'),
  loadStyle: z.enum(['topLoad', 'sideLoad']).default('topLoad'),
  sealingType: z.enum(['tape', 'hotMelt']).default('tape'),
  solverMode: z.enum(['byPackInfeed', 'byCaseRate']).default('byPackInfeed'),
  infeedPacksPerMin: z.coerce.number().min(20).max(360).default(120),
  targetCasesPerMin: z.coerce.number().min(2).max(30).default(10),
  packLength: z.coerce.number().min(80).max(260).default(145),
  packWidth: z.coerce.number().min(40).max(160).default(72),
  packHeight: z.coerce.number().min(15).max(100).default(36),
  colsC: z.coerce.number().int().min(1).max(5).default(3),
  rowsR: z.coerce.number().int().min(1).max(4).default(2),
  layersL: z.coerce.number().int().min(1).max(4).default(2),
  efficiencyPct: z.coerce.number().min(50).max(100).default(88),
  shiftHours: z.coerce.number().min(4).max(24).default(8),
  cartonClearanceMm: z.coerce.number().min(2).max(20).default(8),
  magazineCapacityBlanks: z.coerce.number().min(80).max(400).default(180),
  guardOpacity: z.coerce.number().min(0).max(100).default(24),
  caseOpacity: z.coerce.number().min(20).max(100).default(76),
  explode: z.coerce.number().min(0).max(100).default(0),
});

export type CasePackerParams = z.infer<typeof CasePackerParamsSchema>;

export const DEFAULT_CASE_PACKER_PARAMS: CasePackerParams = {
  flowDirection: 'L2R',
  loadStyle: 'topLoad',
  sealingType: 'tape',
  solverMode: 'byPackInfeed',
  infeedPacksPerMin: 120,
  targetCasesPerMin: 10,
  packLength: 145,
  packWidth: 72,
  packHeight: 36,
  colsC: 3,
  rowsR: 2,
  layersL: 2,
  efficiencyPct: 88,
  shiftHours: 8,
  cartonClearanceMm: 8,
  magazineCapacityBlanks: 180,
  guardOpacity: 24,
  caseOpacity: 76,
  explode: 0,
};

function clampNum(val: unknown, min: number, max: number, fallback: number): number {
  const n = typeof val === 'number' ? val : Number(val);
  if (!Number.isFinite(n)) return fallback;
  return Math.min(max, Math.max(min, n));
}

export function sanitizeCasePackerParams(
  raw: Partial<Record<keyof CasePackerParams, unknown>>,
): CasePackerParams {
  const preClamped = {
    flowDirection: raw.flowDirection === 'R2L' ? 'R2L' : 'L2R',
    loadStyle: raw.loadStyle === 'sideLoad' ? 'sideLoad' : 'topLoad',
    sealingType: raw.sealingType === 'hotMelt' ? 'hotMelt' : 'tape',
    solverMode: raw.solverMode === 'byCaseRate' ? 'byCaseRate' : 'byPackInfeed',
    infeedPacksPerMin: clampNum(
      raw.infeedPacksPerMin,
      20,
      360,
      DEFAULT_CASE_PACKER_PARAMS.infeedPacksPerMin,
    ),
    targetCasesPerMin: clampNum(
      raw.targetCasesPerMin,
      2,
      30,
      DEFAULT_CASE_PACKER_PARAMS.targetCasesPerMin,
    ),
    packLength: clampNum(raw.packLength, 80, 260, DEFAULT_CASE_PACKER_PARAMS.packLength),
    packWidth: clampNum(raw.packWidth, 40, 160, DEFAULT_CASE_PACKER_PARAMS.packWidth),
    packHeight: clampNum(raw.packHeight, 15, 100, DEFAULT_CASE_PACKER_PARAMS.packHeight),
    colsC: Math.round(clampNum(raw.colsC, 1, 5, DEFAULT_CASE_PACKER_PARAMS.colsC)),
    rowsR: Math.round(clampNum(raw.rowsR, 1, 4, DEFAULT_CASE_PACKER_PARAMS.rowsR)),
    layersL: Math.round(clampNum(raw.layersL, 1, 4, DEFAULT_CASE_PACKER_PARAMS.layersL)),
    efficiencyPct: clampNum(raw.efficiencyPct, 50, 100, DEFAULT_CASE_PACKER_PARAMS.efficiencyPct),
    shiftHours: clampNum(raw.shiftHours, 4, 24, DEFAULT_CASE_PACKER_PARAMS.shiftHours),
    cartonClearanceMm: clampNum(
      raw.cartonClearanceMm,
      2,
      20,
      DEFAULT_CASE_PACKER_PARAMS.cartonClearanceMm,
    ),
    magazineCapacityBlanks: Math.round(
      clampNum(
        raw.magazineCapacityBlanks,
        80,
        400,
        DEFAULT_CASE_PACKER_PARAMS.magazineCapacityBlanks,
      ),
    ),
    guardOpacity: clampNum(raw.guardOpacity, 0, 100, DEFAULT_CASE_PACKER_PARAMS.guardOpacity),
    caseOpacity: clampNum(raw.caseOpacity, 20, 100, DEFAULT_CASE_PACKER_PARAMS.caseOpacity),
    explode: clampNum(raw.explode, 0, 100, DEFAULT_CASE_PACKER_PARAMS.explode),
  };

  const parsed = CasePackerParamsSchema.safeParse(preClamped);
  return parsed.success ? parsed.data : DEFAULT_CASE_PACKER_PARAMS;
}

export function getCasePackerEnvelope(params: CasePackerParams): BoundingEnvelope {
  const explodeT = params.explode / 100;
  // Physical assembled machine envelope (never inflated by visual explode%)
  const lengthM = 4.4;
  const widthM = 1.48;
  const baseH = params.loadStyle === 'topLoad' ? 2.18 : 1.92;
  const heightM = baseH;

  const halfL = lengthM / 2;
  const halfW = widthM / 2;
  const halfH = heightM / 2;

  const camHalfL = (lengthM + explodeT * 0.96) / 2;
  const camHalfW = (widthM + explodeT * 0.72) / 2;
  const camHalfH = (heightM + explodeT * 0.65) / 2;

  return {
    lengthM,
    widthM,
    heightM,
    centerY: Number((heightM * 0.48).toFixed(2)),
    deckHeightM: CASE_PACKER_DECK_M,
    boundingRadiusM: Math.sqrt(halfL * halfL + halfW * halfW + halfH * halfH),
    cameraBoundingRadiusM: Math.sqrt(
      camHalfL * camHalfL + camHalfW * camHalfW + camHalfH * camHalfH,
    ),
    cameraCenterY: Number(((heightM + explodeT * 0.65) * 0.48).toFixed(2)),
  };
}

export function getCasePackerClearanceZones(params: CasePackerParams): ClearanceZone2D[] {
  const flowSign = getFlowSign(params.flowDirection);
  const isSideLoad = params.loadStyle === 'sideLoad';
  const uLoadCase = 0.18;

  return [
    {
      code: 'A1',
      specId: 'blank-magazine',
      title: { en: 'Blank Magazine Refill', zh: '倾斜纸板仓人工补箱' },
      clearanceNote: { en: '1.06 m load · ≥ 0.95 m aisle', zh: '补箱高 1.06 m · 通道 ≥ 0.95 m' },
      center: [Number((uLoadCase * flowSign).toFixed(3)), isSideLoad ? 1.38 : -1.38],
      size: [1.36, 0.86],
      tone: 'changeover',
      facing: isSideLoad ? 'front' : 'rear',
    },
    {
      code: 'A2',
      specId: 'hmi-beacon',
      title: { en: 'HMI & Guard Access', zh: '旋转HMI与前护罩清障' },
      clearanceNote: { en: 'HMI 1.36 m · Lift Guard', zh: '屏高 1.36 m · 升降联锁门' },
      center: [Number((-1.08 * flowSign).toFixed(3)), 1.18],
      size: [1.56, 0.86],
      tone: 'operator',
      facing: 'front',
    },
    {
      code: 'M1',
      specId: 'portal-frame',
      title: { en: 'Rear Cabinet Service', zh: '后置运动控制柜检修' },
      clearanceNote: { en: '≥ 1.00 m IEC 60204-1', zh: '净空 ≥ 1.00 m (IEC 60204-1)' },
      center: [Number((-1.25 * flowSign).toFixed(3)), -1.54],
      size: [1.48, 1.0],
      tone: 'maintenance',
      facing: 'rear',
    },
  ];
}

export function getCasePackerServiceEnvelope(params: CasePackerParams): ServiceEnvelope2D {
  const env = getCasePackerEnvelope(params);
  const zones = getCasePackerClearanceZones(params);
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

export function getCasePackerPorts(params: CasePackerParams): EquipmentPort[] {
  const flowSign = getFlowSign(params.flowDirection);
  return [
    {
      id: 'inlet',
      type: 'inlet',
      label: { en: 'Pack Collation Inlet', zh: '单包理料进料端口' },
      position: [Number((-2.2 * flowSign).toFixed(3)), CASE_PACKER_DECK_M, -0.14],
      direction: [-flowSign, 0, 0],
      media: 'wrapped_pack',
      mediaLabel: { en: 'Primary Wrapped Packs / Cartons', zh: '上游密封包装袋 / 小盒' },
      connectionSpec: { en: '900 mm transfer height (-140 mm lane offset)', zh: '900 mm 输送标高（中心偏置 -140 mm）' },
    },
    {
      id: 'outlet',
      type: 'outlet',
      label: { en: 'Sealed Case Discharge', zh: '成品纸箱出料端口' },
      position: [Number((2.2 * flowSign).toFixed(3)), CASE_PACKER_DECK_M, 0.12],
      direction: [flowSign, 0, 0],
      media: 'sealed_case',
      mediaLabel: { en: 'Taped / Glued Master Cartons', zh: '已封口成品瓦楞外箱' },
      connectionSpec: { en: '900 mm powered roller (+120 mm lane offset)', zh: '900 mm 动力滚筒（中心偏置 +120 mm）' },
    },
  ];
}

export const CASE_PACKER_PRESETS: readonly EquipmentPreset<CasePackerParams>[] = [
  {
    id: 'snack-top-load-3x2x2',
    name: {
      en: 'Snack Pillow Pack Top-Load (3×2×2 · 180 ppm)',
      zh: '零食枕式袋顶装抓取模式 (3×2×2 · 180 包/分)',
    },
    description: {
      en: '2-axis vacuum gantry loading 12 packs/case @ 15 cases/min downstream of HFFS',
      zh: '完美承接上游 180 ppm 枕式包装机，双轴真空龙门 12 包/箱顶装入箱 (15 箱/分)',
    },
    profile: 'dry-food',
    params: {
      loadStyle: 'topLoad',
      sealingType: 'tape',
      solverMode: 'byPackInfeed',
      infeedPacksPerMin: 180,
      packLength: 145,
      packWidth: 65,
      packHeight: 32,
      colsC: 3,
      rowsR: 2,
      layersL: 2,
      efficiencyPct: 88,
      guardOpacity: 24,
      caseOpacity: 76,
      explode: 0,
    },
    playbackSpeed: 1,
  },
  {
    id: 'wet-zone-frozen-pouch',
    name: {
      en: 'Washdown Frozen Food Top-Load (2×2×3)',
      zh: '湿冷区速冻食品顶装模式 (2×2×3 · 12 袋/箱)',
    },
    description: {
      en: 'IP66 washdown gantry packer with hot-melt glue for chilled/frozen pouches, 12 pouches/case @ 10 cpm',
      zh: '适用于冷链/速冻湿区，IP66 不锈钢机架与热熔胶防潮封箱，120 包/分 → 10 箱/分',
    },
    profile: 'wet-washdown',
    params: {
      loadStyle: 'topLoad',
      sealingType: 'hotMelt',
      solverMode: 'byPackInfeed',
      infeedPacksPerMin: 120,
      packLength: 160,
      packWidth: 95,
      packHeight: 38,
      colsC: 2,
      rowsR: 2,
      layersL: 3,
      efficiencyPct: 85,
      guardOpacity: 24,
      caseOpacity: 72,
      explode: 0,
    },
    playbackSpeed: 1,
  },
  {
    id: 'pharma-carton-side-load',
    name: {
      en: 'Pharma Carton Horizontal Side-Load (4×2×3)',
      zh: '制药小盒卧式侧推装箱 (4×2×3 · 24 盒/箱)',
    },
    description: {
      en: 'Gentle servo side-pusher funnel with hot-melt glue closure loading 24 cartons/case @ 6 cases/min',
      zh: '水平伺服推板经不锈钢导流喇叭口柔和侧推 24 盒入箱，配热熔胶封合防跌落损伤',
    },
    profile: 'pharma-gmp',
    params: {
      loadStyle: 'sideLoad',
      sealingType: 'hotMelt',
      solverMode: 'byPackInfeed',
      infeedPacksPerMin: 144,
      packLength: 115,
      packWidth: 70,
      packHeight: 26,
      colsC: 4,
      rowsR: 2,
      layersL: 3,
      efficiencyPct: 92,
      guardOpacity: 22,
      caseOpacity: 74,
      explode: 0,
    },
    playbackSpeed: 1,
  },
  {
    id: 'flap-timing-slow-inspect',
    name: {
      en: 'Flap Folding & Gantry Cam Slow Audit (0.5×)',
      zh: '开箱折盖与抓取凸轮慢放检视 (0.5×)',
    },
    description: {
      en: 'Slow-motion audit of RSC minor/major flap tuck sequence & case sealing',
      zh: '0.5× 慢速核查 RSC 纸箱前后短翼与左右长翼折盖合拢及胶带封箱相位',
    },
    profile: 'dry-food',
    params: {
      loadStyle: 'topLoad',
      sealingType: 'tape',
      solverMode: 'byCaseRate',
      targetCasesPerMin: 6,
      packLength: 160,
      packWidth: 80,
      packHeight: 42,
      colsC: 2,
      rowsR: 2,
      layersL: 2,
      efficiencyPct: 90,
      guardOpacity: 15,
      caseOpacity: 68,
      explode: 0,
    },
    playbackSpeed: 0.5,
  },
];
