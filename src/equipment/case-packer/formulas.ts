import type {
  AssumptionSummaryItem,
  MetricCardData,
  SoftWarning,
  UtilityEstimateItem,
} from '../../core/types';
import {
  formatAirFlowNlMin,
  formatElecKw,
  formatEnvelopeM,
  formatLengthMm,
  formatNumber,
  formatWeightKg,
} from '../../core/units';
import { getCasePackerEnvelope, type CasePackerParams } from './schema';

export const CARTON_CLEARANCE_MM = 8;
export const CORRUGATED_WALL_MM = 4;

export interface CasePackerDerivedMetrics {
  packsPerCase: number;
  effectivePacksPerMin: number;
  effectiveCasesPerMin: number;
  rawSolvedPacksPerMin: number;
  cycleTimeSec: number;
  caseInnerLengthMm: number;
  caseInnerWidthMm: number;
  caseInnerHeightMm: number;
  effectiveShiftCases: number;
  effectiveShiftPacks: number;
  estElectricalKw: number;
  estAirNlMin: number;
  estDryWeightKg: number;
  magazineRefillIntervalMin: number;
  magazineRefillsPerShift: number;
  utilities: UtilityEstimateItem[];
  assumptions: AssumptionSummaryItem[];
  warnings: SoftWarning[];
  cards: MetricCardData[];
}

export function calculateCasePackerMetrics(
  params: CasePackerParams,
): CasePackerDerivedMetrics {
  const packsPerCase = Math.max(1, params.colsC * params.rowsR * params.layersL);
  const eta = Math.max(0.5, Math.min(1.0, params.efficiencyPct / 100));
  const shiftHours = Math.max(4, Math.min(24, params.shiftHours ?? 8));
  const clearanceMm = Math.max(2, Math.min(20, params.cartonClearanceMm ?? CARTON_CLEARANCE_MM));
  const magazineCapacity = Math.max(80, Math.min(400, params.magazineCapacityBlanks ?? 180));

  let rawSolvedPacksPerMin = params.infeedPacksPerMin;
  let effectivePacksPerMin = params.infeedPacksPerMin;
  let effectiveCasesPerMin: number;

  if (params.solverMode === 'byCaseRate') {
    rawSolvedPacksPerMin = params.targetCasesPerMin * packsPerCase;
    effectivePacksPerMin = Math.min(360, Math.max(20, rawSolvedPacksPerMin));
    effectiveCasesPerMin = effectivePacksPerMin / packsPerCase;
  } else {
    effectivePacksPerMin = params.infeedPacksPerMin;
    effectiveCasesPerMin = effectivePacksPerMin / packsPerCase;
  }

  const cycleTimeSec = 60 / Math.max(0.5, effectiveCasesPerMin);

  const caseInnerLengthMm = params.colsC * params.packLength + clearanceMm;
  const caseInnerWidthMm = params.rowsR * params.packWidth + clearanceMm;
  const caseInnerHeightMm = params.layersL * params.packHeight + clearanceMm;

  const effectiveShiftCases = Math.round(effectiveCasesPerMin * 60 * shiftHours * eta);
  const effectiveShiftPacks = effectiveShiftCases * packsPerCase;

  // ROM Utilities, Machine Weight & Magazine Refill Cadence
  const isHotMelt = params.sealingType === 'hotMelt';
  const estElectricalKw = Number(
    (
      (params.loadStyle === 'topLoad' ? 6.2 : 5.4) +
      (isHotMelt ? 1.4 : 0) +
      (effectiveCasesPerMin / 25) * 2.8
    ).toFixed(1),
  );
  const estAirNlMin = Math.round(
    (params.loadStyle === 'topLoad' ? 260 : 140) +
      effectiveCasesPerMin * (params.loadStyle === 'topLoad' ? 14 : 7),
  );
  const estDryWeightKg = params.loadStyle === 'topLoad' ? 2450 : 2100;
  const magazineRefillIntervalMin = Number(
    (magazineCapacity / Math.max(0.5, effectiveCasesPerMin)).toFixed(1),
  );
  const magazineRefillsPerShift = Math.ceil(effectiveShiftCases / magazineCapacity);

  const utilities: UtilityEstimateItem[] = [
    {
      id: 'electrical',
      label: { en: 'Connected Power', zh: '装机参考电功率' },
      metricValue: formatElecKw(estElectricalKw, 'metric'),
      imperialValue: formatElecKw(estElectricalKw, 'imperial'),
      basisNote: {
        en: isHotMelt ? '380–480V / 3Ph (incl. +1.4 kW melter)' : '380–480V / 3Ph / 50–60Hz',
        zh: isHotMelt ? '380–480V / 三相（含 +1.4 kW 热熔胶机）' : '380–480V / 三相 / 50–60Hz',
      },
    },
    {
      id: 'compressed-air',
      label: { en: 'Compressed Air (@6 bar)', zh: '压缩空气耗量 (@6 bar)' },
      metricValue: formatAirFlowNlMin(estAirNlMin, 'metric'),
      imperialValue: formatAirFlowNlMin(estAirNlMin, 'imperial'),
      basisNote: {
        en: params.loadStyle === 'topLoad' ? 'Includes vacuum gantry cups' : 'Carton erector + pusher',
        zh: params.loadStyle === 'topLoad' ? '含顶装真空吸盘发生器耗气' : '含对吸开箱与气动定位',
      },
    },
    {
      id: 'weight',
      label: { en: 'Est. Dry Weight', zh: '估算设备空重' },
      metricValue: formatWeightKg(estDryWeightKg, 'metric'),
      imperialValue: formatWeightKg(estDryWeightKg, 'imperial'),
      basisNote: { en: 'Welded tubular steel portal', zh: '满焊重载门式机架基准' },
    },
    {
      id: 'magazine-refill',
      label: { en: `Blank Refill / ${shiftHours}h Shift`, zh: `补纸频次 / ${shiftHours}h 班` },
      metricValue: `~${magazineRefillIntervalMin} min (${magazineRefillsPerShift}×/shift)`,
      imperialValue: `~${magazineRefillIntervalMin} min (${magazineRefillsPerShift}×/shift)`,
      basisNote: { en: `${magazineCapacity} blanks/magazine`, zh: `纸坯库容量 ${magazineCapacity} 张` },
    },
  ];

  const assumptions: AssumptionSummaryItem[] = [
    {
      label: { en: 'Case Sealing Method', zh: '封箱封合方式' },
      value: isHotMelt ? 'Hot-Melt EVA Glue (Nordson)' : 'OPP Pressure-Sensitive Tape',
    },
    { label: { en: 'Shift Duration', zh: '班次时长' }, value: `${shiftHours} h` },
    { label: { en: 'Carton Inner Clearance', zh: '入箱单向预留间隙' }, value: `${clearanceMm} mm` },
    { label: { en: 'Magazine Capacity', zh: '纸板库容量' }, value: `${magazineCapacity} blanks` },
    { label: { en: 'Efficiency (OEE)', zh: '综合效率 (OEE)' }, value: `${params.efficiencyPct}%` },
    { label: { en: 'Corrugated Wall (Est.)', zh: '瓦楞纸板单壁厚' }, value: `${CORRUGATED_WALL_MM} mm (B/C-flute)` },
  ];

  const warnings: SoftWarning[] = [];

  if (params.solverMode === 'byCaseRate' && rawSolvedPacksPerMin > 360) {
    warnings.push({
      id: 'infeed-cap-exceeded',
      severity: 'warning',
      title: {
        en: 'Required Infeed Exceeds 360 ppm Single-Lane Collation Limit',
        zh: '反推所需进料速度超出单通道理料上限 (360 包/分)',
      },
      detail: {
        en: `Target ${params.targetCasesPerMin} cpm × ${packsPerCase} packs/case requires ${rawSolvedPacksPerMin} ppm; clamped to 360 ppm. Use dual-lane divider infeed.`,
        zh: `${params.targetCasesPerMin} 箱/分 × ${packsPerCase} 包/箱需上游提供 ${rawSolvedPacksPerMin} 包/分，已钳制在 360 包/分；建议配双道分流理料线。`,
      },
    });
  }

  const singleHeadLimitCpm = params.loadStyle === 'topLoad' ? 18 : 22;
  if (effectiveCasesPerMin > singleHeadLimitCpm) {
    warnings.push({
      id: 'gantry-cycle-high',
      severity: 'warning',
      title: {
        en:
          params.loadStyle === 'topLoad'
            ? 'High Gantry Pick Rate (> 18 cases/min)'
            : 'High Side-Loader Cycle Rate (> 22 cases/min)',
        zh:
          params.loadStyle === 'topLoad'
            ? '顶装龙门往复频次偏高 (> 18 箱/分)'
            : '侧推装箱节拍偏高 (> 22 箱/分)',
      },
      detail: {
        en: 'Consider twin-case simultaneous pick head or continuous-motion wrap-around case packer.',
        zh: '单抓头加减速惯量接近极限，建议改用“一抓两箱”双工位夹具或连续式裹包装箱机。',
      },
    });
  }

  if (caseInnerLengthMm > 620 || caseInnerWidthMm > 460 || caseInnerHeightMm > 420) {
    warnings.push({
      id: 'oversize-rsc-case',
      severity: 'info',
      title: {
        en: 'Large RSC Master Carton — Verify Magazine & Sealer Span',
        zh: '外箱尺寸偏大 — 需核对纸板库与封箱机头跨距',
      },
      detail: {
        en: isHotMelt
          ? `Internal carton ${caseInnerLengthMm}×${caseInnerWidthMm}×${caseInnerHeightMm} mm exceeds standard 600×400 mm Euro-pallet module; confirm hot-melt compression bar length.`
          : `Internal carton ${caseInnerLengthMm}×${caseInnerWidthMm}×${caseInnerHeightMm} mm exceeds standard 600×400 mm Euro-pallet module; consider wide frame & switching to hot-melt glue.`,
        zh: isHotMelt
          ? `纸箱内径 ${caseInnerLengthMm}×${caseInnerWidthMm}×${caseInnerHeightMm} mm 超出 600×400 mm 标准托盘模数，请核对热熔胶压合保压长度。`
          : `纸箱内径 ${caseInnerLengthMm}×${caseInnerWidthMm}×${caseInnerHeightMm} mm 超出 600×400 mm 标准托盘模数，需选宽体机架并建议切换热熔胶封箱。`,
      },
    });
  }

  const envelope = getCasePackerEnvelope(params);

  const cards: MetricCardData[] = [
    {
      id: 'case-rate',
      label: { en: 'Case Output Rate', zh: '出箱运行速度' },
      metricValue: `${effectiveCasesPerMin.toFixed(1)} cpm`,
      imperialValue: `${effectiveCasesPerMin.toFixed(1)} cpm`,
      sublabel: {
        en: `Cycle ${cycleTimeSec.toFixed(2)} s/case (${params.loadStyle === 'topLoad' ? 'Top-Load' : 'Side-Load'})`,
        zh: `周期 ${cycleTimeSec.toFixed(2)} s/箱 (${params.loadStyle === 'topLoad' ? '顶装龙门' : '卧式侧推'})`,
      },
      highlight: params.solverMode === 'byPackInfeed',
    },
    {
      id: 'pack-infeed',
      label: { en: 'Pack Infeed Rate', zh: '单包进料速度' },
      metricValue: `${effectivePacksPerMin.toFixed(0)} ppm`,
      imperialValue: `${effectivePacksPerMin.toFixed(0)} ppm`,
      sublabel: {
        en: `Array ${params.colsC}×${params.rowsR}×${params.layersL} = ${packsPerCase} pks/case`,
        zh: `阵列 ${params.colsC}×${params.rowsR}×${params.layersL} = ${packsPerCase} 包/箱`,
      },
      highlight: params.solverMode === 'byCaseRate',
    },
    {
      id: 'shift-cases',
      label: { en: `${shiftHours}h Effective Shift`, zh: `${shiftHours}小时有效出箱量` },
      metricValue: `${formatNumber(effectiveShiftCases)} cases`,
      imperialValue: `${formatNumber(effectiveShiftCases)} cases`,
      sublabel: {
        en: `${formatNumber(effectiveShiftPacks)} packs @ ${params.efficiencyPct}% OEE`,
        zh: `折合 ${formatNumber(effectiveShiftPacks)} 包 @ ${params.efficiencyPct}% OEE`,
      },
    },
    {
      id: 'rsc-dimensions',
      label: { en: 'RSC Case Inner Dim.', zh: '瓦楞纸箱内尺寸' },
      metricValue: `${caseInnerLengthMm}×${caseInnerWidthMm}×${caseInnerHeightMm} mm`,
      imperialValue: `${(caseInnerLengthMm / 25.4).toFixed(1)}×${(caseInnerWidthMm / 25.4).toFixed(1)}×${(caseInnerHeightMm / 25.4).toFixed(1)} in`,
      sublabel: {
        en: `Clearance +${clearanceMm} mm`,
        zh: `含入箱间隙 +${clearanceMm} mm`,
      },
      imperialSublabel: {
        en: `Clearance +${formatLengthMm(clearanceMm, 'imperial')}`,
        zh: `含入箱间隙 +${formatLengthMm(clearanceMm, 'imperial')}`,
      },
    },
    {
      id: 'collation-pitch',
      label: { en: 'Unit Pack Size', zh: '单包输入尺寸' },
      metricValue: `${params.packLength}×${params.packWidth}×${params.packHeight} mm`,
      imperialValue: `${(params.packLength / 25.4).toFixed(1)}×${(params.packWidth / 25.4).toFixed(1)}×${(params.packHeight / 25.4).toFixed(1)} in`,
      sublabel: {
        en: 'Couples directly to HFFS outlet',
        zh: '可直接对接上游枕式机出料口',
      },
    },
    {
      id: 'packer-envelope',
      label: { en: 'Footprint (L×W×H)', zh: '整机外廓尺寸' },
      metricValue: formatEnvelopeM(envelope.lengthM, envelope.widthM, envelope.heightM, 'metric'),
      imperialValue: formatEnvelopeM(
        envelope.lengthM,
        envelope.widthM,
        envelope.heightM,
        'imperial',
      ),
      sublabel: {
        en: 'Deck height 0.90 m',
        zh: '输送基准面高 0.90 m',
      },
      imperialSublabel: {
        en: 'Deck height 2.95 ft',
        zh: '输送基准面高 2.95 ft',
      },
    },
  ];

  return {
    packsPerCase,
    effectivePacksPerMin,
    effectiveCasesPerMin,
    rawSolvedPacksPerMin,
    cycleTimeSec,
    caseInnerLengthMm,
    caseInnerWidthMm,
    caseInnerHeightMm,
    effectiveShiftCases,
    effectiveShiftPacks,
    estElectricalKw,
    estAirNlMin,
    estDryWeightKg,
    magazineRefillIntervalMin,
    magazineRefillsPerShift,
    utilities,
    assumptions,
    warnings,
    cards,
  };
}
