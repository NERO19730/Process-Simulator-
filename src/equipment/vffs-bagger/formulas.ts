import type {
  AssumptionSummaryItem,
  MetricCardData,
  SoftWarning,
  UtilityEstimateItem,
} from '../../core/types';
import {
  formatAirFlowNlMin,
  formatElecKw,
  formatLengthMm,
  formatNumber,
  formatWebSpeedMpm,
  formatWeightKg,
  mmToIn,
} from '../../core/units';
import type { VffsBaggerParams } from './schema';

export interface VffsBaggerDerivedMetrics {
  effectiveBpm: number;
  rawSolvedBpm: number;
  isSpeedCapped: boolean;
  filmWidthMm: number;
  formingTubeDiameterMm: number;
  webSpeedMpm: number;
  massThroughputKgH: number;
  shiftOutputKg: number;
  shiftBags: number;
  filmRollsPerShift: number;
  sealDwellMs: number;
  estElectricalKw: number;
  estAirNlMin: number;
  estN2FlushNlMin: number;
  cards: MetricCardData[];
  utilities: UtilityEstimateItem[];
  assumptions: AssumptionSummaryItem[];
  warnings: SoftWarning[];
}

export function calculateVffsBaggerMetrics(params: VffsBaggerParams): VffsBaggerDerivedMetrics {
  const oee = Math.max(0.1, params.efficiencyPct / 100);
  const weightKg = Math.max(0.02, params.targetWeightG / 1000);

  const rawSolvedBpm =
    params.solverMode === 'byShiftWeight'
      ? params.targetShiftKg / (params.shiftHours * 60 * oee * weightKg)
      : params.speedBpm;

  const isSpeedCapped = params.solverMode === 'byShiftWeight' && rawSolvedBpm > 160;
  const effectiveBpm = Math.min(160, Math.max(20, rawSolvedBpm));

  const effectiveGusset = params.bagStyle === 'gussetedBlock' ? params.gussetDepthMm : 0;
  const filmWidthMm = 2 * (params.bagWidthMm + effectiveGusset) + params.finSealMm;
  const formingTubeDiameterMm = (filmWidthMm - params.finSealMm) / Math.PI;
  const webSpeedMpm = (effectiveBpm * params.bagLengthMm) / 1000;
  const massThroughputKgH = effectiveBpm * 60 * weightKg * oee;
  const shiftOutputKg = massThroughputKgH * params.shiftHours;
  const shiftBags = Math.round(effectiveBpm * 60 * params.shiftHours * oee);
  const filmRollsPerShift = (shiftBags * (params.bagLengthMm / 1000)) / Math.max(100, params.rollLengthM);

  // Typical cross-seal dwell fraction ≈ 28% of machine cycle
  const sealDwellMs = (0.28 * 60000) / effectiveBpm;

  // Indicative utility estimates
  const doserKw = params.dosingType === 'multihead' ? 1.8 : 2.4;
  const estElectricalKw = 3.2 + doserKw + effectiveBpm * 0.018;
  const estAirNlMin = 120 + effectiveBpm * 2.1 + (params.bagStyle === 'gussetedBlock' ? 35 : 0);
  const bagVolumeL = Math.max(
    0.15,
    (params.bagWidthMm * params.bagLengthMm * Math.max(30, effectiveGusset || params.bagWidthMm * 0.35)) / 1e6,
  );
  const estN2FlushNlMin = bagVolumeL * effectiveBpm * 0.45;

  const lbPerHr = massThroughputKgH * 2.20462262185;

  const cards: MetricCardData[] = [
    {
      id: 'throughput',
      label: { en: 'Bag Speed & Rate', zh: '包装速度与产能' },
      metricValue: `${effectiveBpm.toFixed(0)} bpm`,
      imperialValue: `${effectiveBpm.toFixed(0)} bpm`,
      sublabel: {
        en: `${formatNumber(massThroughputKgH, 0)} kg/h net`,
        zh: `净产能 ${formatNumber(massThroughputKgH, 0)} kg/h`,
      },
      imperialSublabel: {
        en: `${formatNumber(lbPerHr, 0)} lb/h net`,
        zh: `净产能 ${formatNumber(lbPerHr, 0)} lb/h`,
      },
      highlight: true,
    },
    {
      id: 'shift-output',
      label: { en: `${params.shiftHours}h Shift Output`, zh: `${params.shiftHours}h 班次总产量` },
      metricValue: formatWeightKg(shiftOutputKg, 'metric'),
      imperialValue: formatWeightKg(shiftOutputKg, 'imperial'),
      sublabel: {
        en: `${shiftBags.toLocaleString('en-US')} bags @ ${params.efficiencyPct}% OEE`,
        zh: `${shiftBags.toLocaleString('en-US')} 袋（OEE ${params.efficiencyPct}%）`,
      },
    },
    {
      id: 'film-geometry',
      label: { en: 'Film Width & Tube Ø', zh: '膜宽与成型筒外径' },
      metricValue: `${filmWidthMm.toFixed(0)} mm`,
      imperialValue: `${mmToIn(filmWidthMm).toFixed(2)} in`,
      sublabel: {
        en: `Tube Ø${formingTubeDiameterMm.toFixed(0)} mm`,
        zh: `成型筒 Ø${formingTubeDiameterMm.toFixed(0)} mm`,
      },
      imperialSublabel: {
        en: `Tube Ø${mmToIn(formingTubeDiameterMm).toFixed(2)} in`,
        zh: `成型筒 Ø${mmToIn(formingTubeDiameterMm).toFixed(2)} in`,
      },
    },
    {
      id: 'web-speed',
      label: { en: 'Film Web Speed', zh: '拉膜线速度与耗卷' },
      metricValue: formatWebSpeedMpm(webSpeedMpm, 'metric'),
      imperialValue: formatWebSpeedMpm(webSpeedMpm, 'imperial'),
      sublabel: {
        en: `${filmRollsPerShift.toFixed(1)} rolls/shift`,
        zh: `每班约 ${filmRollsPerShift.toFixed(1)} 卷`,
      },
    },
    {
      id: 'seal-dwell',
      label: { en: 'Cross-Seal Dwell', zh: '横封热合停留时间' },
      metricValue: `${sealDwellMs.toFixed(0)} ms`,
      imperialValue: `${sealDwellMs.toFixed(0)} ms`,
      sublabel: {
        en: params.bagStyle === 'gussetedBlock' ? 'Gusseted block-bottom' : 'Pillow lap/fin seal',
        zh: params.bagStyle === 'gussetedBlock' ? '折边块底袋型' : '枕式背封袋型',
      },
    },
  ];

  const utilities: UtilityEstimateItem[] = [
    {
      id: 'electrical',
      label: { en: 'Estimated Power Draw', zh: '估算装机运行功率' },
      metricValue: formatElecKw(estElectricalKw, 'metric'),
      imperialValue: formatElecKw(estElectricalKw, 'imperial'),
      basisNote: {
        en: `Includes ${params.dosingType === 'multihead' ? '10-head weigher' : 'servo auger'} + seal jaws`,
        zh: `含${params.dosingType === 'multihead' ? '10斗组合秤' : '伺服螺杆'}与加热封刀`,
      },
    },
    {
      id: 'air',
      label: { en: 'Compressed Air (6 bar)', zh: '压缩空气耗量 (6 bar)' },
      metricValue: formatAirFlowNlMin(estAirNlMin, 'metric'),
      imperialValue: formatAirFlowNlMin(estAirNlMin, 'imperial'),
      basisNote: { en: 'Pull belts, gusset tuckers & pneumatics', zh: '真空拉膜带、插角气缸与吹气' },
    },
    {
      id: 'n2-flush',
      label: { en: 'Optional N₂ MAP Flush', zh: '可选氮气置换耗量' },
      metricValue: formatAirFlowNlMin(estN2FlushNlMin, 'metric'),
      imperialValue: formatAirFlowNlMin(estN2FlushNlMin, 'imperial'),
      basisNote: { en: '0.45× bag headspace flush factor (indicative)', zh: '按袋腔 0.45× 置换系数估算（参考值）' },
    },
  ];

  const assumptions: AssumptionSummaryItem[] = [
    { label: { en: 'Shift Duration', zh: '单班工作时长' }, value: `${params.shiftHours} h` },
    { label: { en: 'OEE / Line Efficiency', zh: '综合设备效率 (OEE)' }, value: `${params.efficiencyPct}%` },
    {
      label: { en: 'Vertical Fin-Seal Lap', zh: '纵封背封搭接宽' },
      value: formatLengthMm(params.finSealMm, 'metric'),
    },
    { label: { en: 'Film Roll Length', zh: '单卷膜长假设' }, value: `${params.rollLengthM} m` },
    { label: { en: 'Dwell Ratio', zh: '横封停留周期占比' }, value: '28%' },
  ];

  const warnings: SoftWarning[] = [];

  if (isSpeedCapped) {
    warnings.push({
      id: 'vffs-speed-cap',
      severity: 'warning',
      title: { en: 'Target Exceeds Single-Lane Capacity', zh: '目标班产超出单机上限' },
      detail: {
        en: `Required ${rawSolvedBpm.toFixed(0)} bpm exceeds 160 bpm mechanical limit. Clamped to 160 bpm — consider twin-tube VFFS or higher target weight.`,
        zh: `反推需 ${rawSolvedBpm.toFixed(0)} 袋/分，超出 160 袋/分上限；已钳位至 160 袋/分，建议采用双管立包机或调整单袋克重。`,
      },
    });
  }

  if (sealDwellMs < 150) {
    warnings.push({
      id: 'vffs-short-dwell',
      severity: 'warning',
      title: { en: 'Short Cross-Seal Dwell Time', zh: '横封热合停留时间偏短' },
      detail: {
        en: `At ${effectiveBpm.toFixed(0)} bpm, dwell is ${sealDwellMs.toFixed(0)} ms (< 150 ms). Verify film sealant melt temperature or switch to continuous-motion rotary jaws.`,
        zh: `当前 ${effectiveBpm.toFixed(0)} 袋/分下停留仅 ${sealDwellMs.toFixed(0)} ms（< 150 ms），请复核热封膜层温度或改用连续旋转横封刀。`,
      },
    });
  }

  if (filmWidthMm > 680) {
    warnings.push({
      id: 'vffs-wide-film',
      severity: 'info',
      title: { en: 'Oversized Film Web Width', zh: '卷膜幅宽超过常规标准' },
      detail: {
        en: `Computed web width ${filmWidthMm.toFixed(0)} mm exceeds typical 650 mm unwind reel. Specify wide-web chuck frame or reduce gusset depth.`,
        zh: `计算膜宽 ${filmWidthMm.toFixed(0)} mm 超过常规 650 mm 放卷轴规格，请选用加宽膜架或减小折边深度。`,
      },
    });
  }

  return {
    effectiveBpm,
    rawSolvedBpm,
    isSpeedCapped,
    filmWidthMm,
    formingTubeDiameterMm,
    webSpeedMpm,
    massThroughputKgH,
    shiftOutputKg,
    shiftBags,
    filmRollsPerShift,
    sealDwellMs,
    estElectricalKw,
    estAirNlMin,
    estN2FlushNlMin,
    cards,
    utilities,
    assumptions,
    warnings,
  };
}
