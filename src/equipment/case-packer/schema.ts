import { z } from 'zod';
import {
  getFlowSign,
  type BoundingEnvelope,
  type EquipmentPort,
  type EquipmentPreset,
} from '../../core/types';

export const CASE_PACKER_DECK_M = 0.9;

export const CasePackerParamsSchema = z.object({
  flowDirection: z.enum(['L2R', 'R2L']).default('L2R'),
  loadStyle: z.enum(['topLoad', 'sideLoad']).default('topLoad'),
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
  guardOpacity: z.coerce.number().min(0).max(100).default(24),
  caseOpacity: z.coerce.number().min(20).max(100).default(76),
  explode: z.coerce.number().min(0).max(100).default(0),
});

export type CasePackerParams = z.infer<typeof CasePackerParamsSchema>;

export const DEFAULT_CASE_PACKER_PARAMS: CasePackerParams = {
  flowDirection: 'L2R',
  loadStyle: 'topLoad',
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
    guardOpacity: clampNum(raw.guardOpacity, 0, 100, DEFAULT_CASE_PACKER_PARAMS.guardOpacity),
    caseOpacity: clampNum(raw.caseOpacity, 20, 100, DEFAULT_CASE_PACKER_PARAMS.caseOpacity),
    explode: clampNum(raw.explode, 0, 100, DEFAULT_CASE_PACKER_PARAMS.explode),
  };

  const parsed = CasePackerParamsSchema.safeParse(preClamped);
  return parsed.success ? parsed.data : DEFAULT_CASE_PACKER_PARAMS;
}

export function getCasePackerEnvelope(params: CasePackerParams): BoundingEnvelope {
  const explodeT = params.explode / 100;
  const lengthM = Number((4.4 + explodeT * 0.96).toFixed(2));
  const widthM = Number((1.48 + explodeT * 0.72).toFixed(2));
  const baseH = params.loadStyle === 'topLoad' ? 2.18 : 1.92;
  const heightM = Number((baseH + explodeT * 0.65).toFixed(2));

  const halfL = lengthM / 2;
  const halfW = widthM / 2;
  const halfH = heightM / 2;

  return {
    lengthM,
    widthM,
    heightM,
    centerY: Number((heightM * 0.48).toFixed(2)),
    deckHeightM: CASE_PACKER_DECK_M,
    boundingRadiusM: Math.sqrt(halfL * halfL + halfW * halfW + halfH * halfH),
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
    },
    {
      id: 'outlet',
      type: 'outlet',
      label: { en: 'Sealed Case Discharge', zh: '成品纸箱出料端口' },
      position: [Number((2.2 * flowSign).toFixed(3)), CASE_PACKER_DECK_M, 0.12],
      direction: [flowSign, 0, 0],
      media: 'sealed_case',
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
    params: {
      loadStyle: 'topLoad',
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
    id: 'pharma-carton-side-load',
    name: {
      en: 'Pharma Carton Horizontal Side-Load (4×2×3)',
      zh: '制药小盒卧式侧推装箱 (4×2×3 · 24 盒/箱)',
    },
    description: {
      en: 'Gentle servo side-pusher funnel loading 24 cartons/case @ 6 cases/min',
      zh: '水平伺服推板经不锈钢导流喇叭口柔和侧推 24 盒入箱，防跌落损伤',
    },
    params: {
      loadStyle: 'sideLoad',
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
    params: {
      loadStyle: 'topLoad',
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
