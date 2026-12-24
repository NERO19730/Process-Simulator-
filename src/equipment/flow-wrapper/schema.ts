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

export const FlowWrapperParamsSchema = z.object({
  flowDirection: z.enum(['L2R', 'R2L']).default('L2R'),
  infeedType: z.enum(['lugChain', 'smartBelt']).default('lugChain'),
  sealingHeadType: z.enum(['rotary', 'boxMotion']).default('rotary'),
  solverMode: z.enum(['bySpeed', 'byShiftOutput']).default('bySpeed'),
  speedPpm: z.coerce.number().min(20).max(300).default(120),
  targetShiftPacks: z.coerce.number().min(9600).max(432000).default(57600),
  productLength: z.coerce.number().min(60).max(300).default(140),
  productWidth: z.coerce.number().min(30).max(160).default(70),
  productHeight: z.coerce.number().min(10).max(80).default(35),
  sealStyle: z.enum(['pillow', 'gusseted']).default('pillow'),
  efficiencyPct: z.coerce.number().min(50).max(100).default(85),
  shiftHours: z.coerce.number().min(4).max(24).default(8),
  endSealMm: z.coerce.number().min(8).max(30).default(15),
  finSealMm: z.coerce.number().min(12).max(40).default(25),
  rollLengthM: z.coerce.number().min(500).max(5000).default(2000),
  guardOpacity: z.coerce.number().min(0).max(100).default(28),
  filmOpacity: z.coerce.number().min(0).max(100).default(55),
  explode: z.coerce.number().min(0).max(100).default(0),
});

export type FlowWrapperParams = z.infer<typeof FlowWrapperParamsSchema>;

export const DEFAULT_FLOW_WRAPPER_PARAMS: FlowWrapperParams = {
  flowDirection: 'L2R',
  infeedType: 'lugChain',
  sealingHeadType: 'rotary',
  solverMode: 'bySpeed',
  speedPpm: 120,
  targetShiftPacks: 57600,
  productLength: 140,
  productWidth: 70,
  productHeight: 35,
  sealStyle: 'pillow',
  efficiencyPct: 85,
  shiftHours: 8,
  endSealMm: 15,
  finSealMm: 25,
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
export function sanitizeFlowWrapperParams(
  raw: Partial<Record<keyof FlowWrapperParams, unknown>>,
): FlowWrapperParams {
  const preClamped = {
    flowDirection: raw.flowDirection === 'R2L' ? 'R2L' : 'L2R',
    infeedType: raw.infeedType === 'smartBelt' ? 'smartBelt' : 'lugChain',
    sealingHeadType: raw.sealingHeadType === 'boxMotion' ? 'boxMotion' : 'rotary',
    solverMode: raw.solverMode === 'byShiftOutput' ? 'byShiftOutput' : 'bySpeed',
    speedPpm: clampNum(raw.speedPpm, 20, 300, DEFAULT_FLOW_WRAPPER_PARAMS.speedPpm),
    targetShiftPacks: Math.round(
      clampNum(raw.targetShiftPacks, 9600, 432000, DEFAULT_FLOW_WRAPPER_PARAMS.targetShiftPacks),
    ),
    productLength: clampNum(raw.productLength, 60, 300, DEFAULT_FLOW_WRAPPER_PARAMS.productLength),
    productWidth: clampNum(raw.productWidth, 30, 160, DEFAULT_FLOW_WRAPPER_PARAMS.productWidth),
    productHeight: clampNum(raw.productHeight, 10, 80, DEFAULT_FLOW_WRAPPER_PARAMS.productHeight),
    sealStyle: raw.sealStyle === 'gusseted' ? 'gusseted' : 'pillow',
    efficiencyPct: clampNum(raw.efficiencyPct, 50, 100, DEFAULT_FLOW_WRAPPER_PARAMS.efficiencyPct),
    shiftHours: clampNum(raw.shiftHours, 4, 24, DEFAULT_FLOW_WRAPPER_PARAMS.shiftHours),
    endSealMm: clampNum(raw.endSealMm, 8, 30, DEFAULT_FLOW_WRAPPER_PARAMS.endSealMm),
    finSealMm: clampNum(raw.finSealMm, 12, 40, DEFAULT_FLOW_WRAPPER_PARAMS.finSealMm),
    rollLengthM: clampNum(raw.rollLengthM, 500, 5000, DEFAULT_FLOW_WRAPPER_PARAMS.rollLengthM),
    guardOpacity: clampNum(raw.guardOpacity, 0, 100, DEFAULT_FLOW_WRAPPER_PARAMS.guardOpacity),
    filmOpacity: clampNum(raw.filmOpacity, 0, 100, DEFAULT_FLOW_WRAPPER_PARAMS.filmOpacity),
    explode: clampNum(raw.explode, 0, 100, DEFAULT_FLOW_WRAPPER_PARAMS.explode),
  };

  const parsed = FlowWrapperParamsSchema.safeParse(preClamped);
  return parsed.success ? parsed.data : DEFAULT_FLOW_WRAPPER_PARAMS;
}

export function getFlowWrapperEnvelope(params: FlowWrapperParams): BoundingEnvelope {
  // Physical assembled machine footprint (never inflated by visual explode%)
  const lengthDelta = ((params.productLength - 140) / 1000) * 0.8;
  const explodeFactor = params.explode / 100;
  const lengthM = Number((4.2 + lengthDelta).toFixed(2));
  const widthM = 1.1;
  const heightM = 1.9;
  const halfL = lengthM / 2;
  const halfW = widthM / 2;
  const halfH = heightM / 2;
  const boundingRadiusM = Math.sqrt(halfL * halfL + halfW * halfW + halfH * halfH);

  // Camera bounds expand smoothly when exploded so parts stay framed
  const camHalfL = (lengthM + explodeFactor * 0.9) / 2;
  const camHalfW = (widthM + explodeFactor * 0.4) / 2;
  const camHalfH = (heightM + explodeFactor * 0.62) / 2;
  const cameraBoundingRadiusM = Math.sqrt(
    camHalfL * camHalfL + camHalfW * camHalfW + camHalfH * camHalfH,
  );

  return {
    lengthM,
    widthM,
    heightM,
    centerY: 0.95,
    deckHeightM: DECK_HEIGHT_M,
    boundingRadiusM,
    cameraBoundingRadiusM,
    cameraCenterY: Number((0.95 + explodeFactor * 0.18).toFixed(2)),
  };
}

/**
 * Floor-projected operator, changeover, and IEC 60204-1 maintenance clearance zones.
 * Coordinates mirror FlowWrapperScene.tsx exactly.
 */
export function getFlowWrapperClearanceZones(params: FlowWrapperParams): ClearanceZone2D[] {
  const flowSign = getFlowSign(params.flowDirection);
  const prodW = Math.max(0.035, params.productWidth / 1000);
  const railHalfZ = Math.max(0.065, prodW * 0.5 + 0.045);

  return [
    {
      code: 'A1',
      specId: 'infeed-conveyor',
      title: { en: 'Infeed & Lug Access', zh: '进料放料与推指快拆' },
      clearanceNote: { en: '0.90 m deck · ≥ 0.90 m aisle', zh: '台面 0.90 m · 通道 ≥ 0.90 m' },
      center: [Number((-1.3 * flowSign).toFixed(3)), Number((railHalfZ + 0.56).toFixed(3))],
      size: [1.36, 0.86],
      tone: 'operator',
      facing: 'front',
    },
    {
      code: 'A2',
      specId: 'safety-guarding',
      title: { en: 'Film Splice & Hood Clear', zh: '换卷接膜与护罩清障' },
      clearanceNote: { en: 'Chuck 1.44 m · Open H 1.92 m', zh: '膜轴 1.44 m · 开盖高 1.92 m' },
      center: [Number((0.1 * flowSign).toFixed(3)), Number((railHalfZ + 0.58).toFixed(3))],
      size: [1.36, 0.9],
      tone: 'changeover',
      facing: 'front',
    },
    {
      code: 'A3',
      specId: 'hmi-arm',
      title: { en: '270° HMI & Pack QC', zh: '旋转HMI与出料质检' },
      clearanceNote: { en: 'HMI 1.47 m · Belt Release', zh: '屏高 1.47 m · 免工具松带' },
      center: [Number((1.44 * flowSign).toFixed(3)), Number((railHalfZ + 0.56).toFixed(3))],
      size: [1.24, 0.86],
      tone: 'operator',
      facing: 'front',
    },
    {
      code: 'M1',
      specId: 'frame-cabinet',
      title: { en: 'Rear Cabinet Service', zh: '后置电控柜开门检修' },
      clearanceNote: { en: 'Door 0.54 m · ≥ 1.00 m IEC 60204-1', zh: '门幅 0.54 m · ≥ 1.00 m IEC 60204-1' },
      center: [Number((0.08 * flowSign).toFixed(3)), -1.14],
      size: [2.12, 1.0],
      tone: 'maintenance',
      facing: 'rear',
    },
  ];
}

export function getFlowWrapperServiceEnvelope(params: FlowWrapperParams): ServiceEnvelope2D {
  const env = getFlowWrapperEnvelope(params);
  const zones = getFlowWrapperClearanceZones(params);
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

/**
 * Standard Port Contract (1 unit = 1 meter), mirrored strictly via flowSign (+1 / -1)
 */
export function getFlowWrapperPorts(params: FlowWrapperParams): EquipmentPort[] {
  const flowSign = getFlowSign(params.flowDirection);
  const isSmartBelt = params.infeedType === 'smartBelt';
  return [
    {
      id: 'inlet',
      type: 'inlet',
      label: isSmartBelt
        ? { en: 'Smart Belt Infeed Port', zh: '智能皮带进料端口' }
        : { en: 'Infeed Lug Port', zh: '推杆进料端口' },
      position: [Number((-2.1 * flowSign).toFixed(3)), DECK_HEIGHT_M, 0],
      direction: [-flowSign, 0, 0],
      media: 'unwrapped_product',
      mediaLabel: { en: 'Unwrapped Product Stream', zh: '裸品进料流' },
      connectionSpec: isSmartBelt
        ? {
            en: '900 mm transfer deck, 2-stage washdown metering belt',
            zh: '900 mm 输送基准面，两段式可水洗伺服理料带对接',
          }
        : {
            en: '900 mm transfer deck, inline lug pitch',
            zh: '900 mm 输送基准面，推指节距对接',
          },
    },
    {
      id: 'outlet',
      type: 'outlet',
      label: { en: 'Pack Discharge Port', zh: '成品袋出料端口' },
      position: [Number((2.1 * flowSign).toFixed(3)), DECK_HEIGHT_M, 0],
      direction: [flowSign, 0, 0],
      media: 'wrapped_pack',
      mediaLabel: { en: 'Hermetically Wrapped Packs', zh: '密封成品包装袋' },
      connectionSpec: { en: '900 mm belt handoff (+5% pull lead)', zh: '900 mm 皮带衔接（+5% 略超速导出）' },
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
    profile: 'dry-food',
    params: {
      solverMode: 'bySpeed',
      infeedType: 'lugChain',
      sealingHeadType: 'rotary',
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
    id: 'wet-washdown-cheese-tray',
    name: {
      en: 'Wet Washdown Cheese / Ready-Meal (95 ppm)',
      zh: '湿法水洗奶酪/鲜食托盘 (95 包/分)',
    },
    description: {
      en: 'IP66/69K washdown HFFS with Smart Belt + Box-Motion MAP jaws, 165×95×40 mm gusseted @ 82% OEE',
      zh: 'IP66/69K 湿法水洗枕包机（智能皮带 + 往复式气调长停留横封），165×95×40 mm 插角袋',
    },
    profile: 'wet-washdown',
    params: {
      solverMode: 'bySpeed',
      infeedType: 'smartBelt',
      sealingHeadType: 'boxMotion',
      speedPpm: 95,
      productLength: 165,
      productWidth: 95,
      productHeight: 40,
      sealStyle: 'gusseted',
      efficiencyPct: 82,
      guardOpacity: 30,
      filmOpacity: 50,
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
      en: 'GMP light-barrier secondary overwrap with Box-Motion hermetic seal, 115×70×22 mm @ 90% OEE',
      zh: 'GMP 避光防潮泡罩枕包（往复式气密横封），115×70×22 mm，90% 综合效率',
    },
    profile: 'pharma-gmp',
    params: {
      solverMode: 'bySpeed',
      infeedType: 'lugChain',
      sealingHeadType: 'boxMotion',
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
    profile: 'dry-food',
    params: {
      solverMode: 'bySpeed',
      infeedType: 'lugChain',
      sealingHeadType: 'rotary',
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
