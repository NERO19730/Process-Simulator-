import type { MetricCardData, SoftWarning } from '../../core/types';
import {
  formatEnvelopeM,
  formatLengthMm,
  formatNumber,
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
  warnings: SoftWarning[];
  cards: MetricCardData[];
}

export function calculateCasePackerMetrics(
  params: CasePackerParams,
): CasePackerDerivedMetrics {
  const packsPerCase = Math.max(1, params.colsC * params.rowsR * params.layersL);
  const eta = Math.max(0.5, Math.min(1.0, params.efficiencyPct / 100));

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

  const caseInnerLengthMm = params.colsC * params.packLength + CARTON_CLEARANCE_MM;
  const caseInnerWidthMm = params.rowsR * params.packWidth + CARTON_CLEARANCE_MM;
  const caseInnerHeightMm = params.layersL * params.packHeight + CARTON_CLEARANCE_MM;

  const effectiveShiftCases = Math.round(effectiveCasesPerMin * 60 * 8 * eta);
  const effectiveShiftPacks = effectiveShiftCases * packsPerCase;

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
        en: 'Large RSC Master Carton — Verify Magazine & Tape Head Span',
        zh: '外箱尺寸偏大 — 需核对纸板库与封箱机头跨距',
      },
      detail: {
        en: `Internal carton ${caseInnerLengthMm}×${caseInnerWidthMm}×${caseInnerHeightMm} mm exceeds standard 600×400 mm Euro-pallet module.`,
        zh: `纸箱内径 ${caseInnerLengthMm}×${caseInnerWidthMm}×${caseInnerHeightMm} mm 超出 600×400 mm 标准托盘模数，需选宽体机架与热熔胶封箱。`,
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
      label: { en: '8h Effective Shift', zh: '8小时有效出箱量' },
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
        en: `Clearance +${CARTON_CLEARANCE_MM} mm`,
        zh: `含入箱间隙 +${CARTON_CLEARANCE_MM} mm`,
      },
      imperialSublabel: {
        en: `Clearance +${formatLengthMm(CARTON_CLEARANCE_MM, 'imperial')}`,
        zh: `含入箱间隙 +${formatLengthMm(CARTON_CLEARANCE_MM, 'imperial')}`,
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
    warnings,
    cards,
  };
}
