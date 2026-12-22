import type { MetricCardData, SoftWarning } from '../../core/types';
import {
  formatEnvelopeM,
  formatLengthMm,
  formatNumber,
  formatWebSpeedMpm,
} from '../../core/units';
import { getFlowWrapperEnvelope, type FlowWrapperParams } from './schema';

export const DEFAULT_END_SEAL_MM = 15;
export const DEFAULT_FIN_SEAL_MM = 25;

export interface FlowWrapperDerivedMetrics {
  /** Effective operating speed in packs/min (either input or reverse-solved & clamped) */
  effectiveSpeedPpm: number;
  /** Unclamped raw solved speed in byShiftOutput mode (used to detect over-range advisory) */
  rawSolvedSpeedPpm: number;
  /** Bag pitch / cut-off length in mm: L_prod + 2*H_prod + 2*L_endSeal */
  bagPitchMm: number;
  /** Film web linear velocity in m/min: (R * P_cut) / 1000 */
  filmWebSpeedMpm: number;
  /** Single-pack cycle time in s/pack: 60 / R */
  cycleTimeSec: number;
  /** Minimum flat film roll width in mm: 2*(W_prod + H_prod) + W_finSeal (+ gusset allowance if gusseted) */
  filmWidthMm: number;
  /** Effective 8-hour shift output in packs: R * 60 * 8 * eta */
  effectiveShiftPacks: number;
  /** Theoretical 100% 8-hour output in packs: R * 60 * 8 */
  theoreticalShiftPacks: number;
  /** Soft engineering advisories */
  warnings: SoftWarning[];
  /** Formatted KPI cards for MetricsBar & 4-View Engineering Sheet */
  cards: MetricCardData[];
}

export function calculateFlowWrapperMetrics(
  params: FlowWrapperParams,
): FlowWrapperDerivedMetrics {
  const eta = Math.max(0.5, Math.min(1.0, params.efficiencyPct / 100));

  let rawSolvedSpeedPpm = params.speedPpm;
  let effectiveSpeedPpm = params.speedPpm;

  if (params.solverMode === 'byShiftOutput') {
    // Q_8h = R * 60 * 8 * eta  =>  R = Q_8h / (480 * eta)
    rawSolvedSpeedPpm = params.targetShiftPacks / (480 * eta);
    effectiveSpeedPpm = Math.min(300, Math.max(20, rawSolvedSpeedPpm));
  }

  // Section 3.2 Core Formulas
  const bagPitchMm =
    params.productLength + 2 * params.productHeight + 2 * DEFAULT_END_SEAL_MM;

  const filmWebSpeedMpm = (effectiveSpeedPpm * bagPitchMm) / 1000;

  const cycleTimeSec = 60 / effectiveSpeedPpm;

  const gussetExtraMm = params.sealStyle === 'gusseted' ? 12 : 0;
  const filmWidthMm =
    2 * (params.productWidth + params.productHeight) +
    DEFAULT_FIN_SEAL_MM +
    gussetExtraMm;

  const theoreticalShiftPacks = Math.round(effectiveSpeedPpm * 60 * 8);
  const effectiveShiftPacks = Math.round(effectiveSpeedPpm * 60 * 8 * eta);

  const warnings: SoftWarning[] = [];

  if (params.solverMode === 'byShiftOutput' && rawSolvedSpeedPpm > 300) {
    warnings.push({
      id: 'solver-cap-high',
      severity: 'warning',
      title: {
        en: 'Target Shift Output Exceeds Single-Lane 300 ppm Cap',
        zh: '目标班产超出单通道 300 包/分上限',
      },
      detail: {
        en: `Requires ${rawSolvedSpeedPpm.toFixed(0)} ppm @ ${params.efficiencyPct}% OEE; clamped to 300 ppm. Consider twin-lane HFFS or box-motion long-dwell jaws.`,
        zh: `按 ${params.efficiencyPct}% OEE 反推需 ${rawSolvedSpeedPpm.toFixed(0)} 包/分，已钳制在 300 包/分；建议双通道并联或长停留往复式横封。`,
      },
    });
  } else if (params.solverMode === 'byShiftOutput' && rawSolvedSpeedPpm < 20) {
    warnings.push({
      id: 'solver-cap-low',
      severity: 'info',
      title: {
        en: 'Target Output Below Minimum Continuous Web Speed',
        zh: '目标班产低于连续走膜最低速度 (20 包/分)',
      },
      detail: {
        en: `Solved ${rawSolvedSpeedPpm.toFixed(1)} ppm clamped to 20 ppm; consider intermittent batch operation.`,
        zh: `反推速度 ${rawSolvedSpeedPpm.toFixed(1)} 包/分已钳制至 20 包/分；建议间歇批次生产以防热封过烫穿膜。`,
      },
    });
  }

  if (effectiveSpeedPpm > 220) {
    warnings.push({
      id: 'high-speed-dwell',
      severity: 'warning',
      title: {
        en: 'High-Speed Dwell Window (> 220 ppm)',
        zh: '高速伺服与热封停留时间提示 (> 220 包/分)',
      },
      detail: {
        en: 'Verify dual-jaw rotary crimper or ultrasonic/cold-seal film to guarantee hermetic end seals.',
        zh: '建议配置双刀头旋转横封轴、往复式长停留横封或冷封膜工艺，确保气密热封强度。',
      },
    });
  }

  if (filmWebSpeedMpm > 65) {
    warnings.push({
      id: 'high-web-speed',
      severity: 'warning',
      title: {
        en: 'High Film Web Velocity (> 65 m/min)',
        zh: '高膜耗线速度提示 (> 65 m/min)',
      },
      detail: {
        en: 'Auto-splicing dual film unwind stand recommended to avoid frequent roll-change downtime.',
        zh: '建议选配双轴不停机自动接膜架与主动伺服放卷张力闭环控制。',
      },
    });
  }

  if (params.productLength >= 270 || params.productLength <= 70) {
    warnings.push({
      id: 'changeover-tooling',
      severity: 'info',
      title: {
        en: 'Extreme Product Length — Lug Pitch & Former Check',
        zh: '产品长度接近极值 — 成型器与推齿节距换型提示',
      },
      detail: {
        en: 'Product length near limits (60–300 mm); verify variable-pitch electronic lug or dedicated forming shoulder.',
        zh: '产品长度接近规格上下限 (60–300 mm)，需核实双伺服无推杆皮带或专用可调成型器导槽。',
      },
    });
  }

  const envelope = getFlowWrapperEnvelope(params);

  const cards: MetricCardData[] = [
    {
      id: 'operating-speed',
      label: { en: 'Line Speed', zh: '包装运行速度' },
      metricValue: `${effectiveSpeedPpm.toFixed(0)} ppm`,
      imperialValue: `${effectiveSpeedPpm.toFixed(0)} ppm`,
      sublabel: {
        en: `Cycle ${cycleTimeSec.toFixed(2)} s/pack`,
        zh: `单包节拍 ${cycleTimeSec.toFixed(2)} s/包`,
      },
      highlight: params.solverMode === 'byShiftOutput',
    },
    {
      id: 'shift-output',
      label: { en: '8h Effective Output', zh: '8小时有效班产' },
      metricValue: `${formatNumber(effectiveShiftPacks)} pks`,
      imperialValue: `${formatNumber(effectiveShiftPacks)} pks`,
      sublabel: {
        en: `@ ${params.efficiencyPct}% OEE (100%: ${formatNumber(theoreticalShiftPacks)})`,
        zh: `按 ${params.efficiencyPct}% OEE (理论 ${formatNumber(theoreticalShiftPacks)})`,
      },
      highlight: params.solverMode === 'bySpeed',
    },
    {
      id: 'bag-pitch',
      label: { en: 'Bag Pitch (Cut-off)', zh: '制袋节距 (袋长)' },
      metricValue: formatLengthMm(bagPitchMm, 'metric'),
      imperialValue: formatLengthMm(bagPitchMm, 'imperial'),
      sublabel: {
        en: `End seal 2×${DEFAULT_END_SEAL_MM} mm`,
        zh: `含两端横封边 2×${DEFAULT_END_SEAL_MM} mm`,
      },
      imperialSublabel: {
        en: `End seal 2×${formatLengthMm(DEFAULT_END_SEAL_MM, 'imperial')}`,
        zh: `含两端横封边 2×${formatLengthMm(DEFAULT_END_SEAL_MM, 'imperial')}`,
      },
    },
    {
      id: 'film-web-speed',
      label: { en: 'Film Web Speed', zh: '膜耗线速度' },
      metricValue: formatWebSpeedMpm(filmWebSpeedMpm, 'metric'),
      imperialValue: formatWebSpeedMpm(filmWebSpeedMpm, 'imperial'),
      sublabel: {
        en: 'Synced with fin-seal & unwind',
        zh: '与纵封轮/放卷轴闭环同步',
      },
    },
    {
      id: 'film-width',
      label: { en: 'Min. Film Roll Width', zh: '最小卷膜展开宽度' },
      metricValue: formatLengthMm(filmWidthMm, 'metric'),
      imperialValue: formatLengthMm(filmWidthMm, 'imperial'),
      sublabel: {
        en: params.sealStyle === 'gusseted' ? 'Includes gusset tuck' : `Fin seal ${DEFAULT_FIN_SEAL_MM} mm`,
        zh: params.sealStyle === 'gusseted' ? '含插角折叠余量' : `含纵封搭接 ${DEFAULT_FIN_SEAL_MM} mm`,
      },
      imperialSublabel: {
        en:
          params.sealStyle === 'gusseted'
            ? 'Includes gusset tuck'
            : `Fin seal ${formatLengthMm(DEFAULT_FIN_SEAL_MM, 'imperial')}`,
        zh:
          params.sealStyle === 'gusseted'
            ? '含插角折叠余量'
            : `含纵封搭接 ${formatLengthMm(DEFAULT_FIN_SEAL_MM, 'imperial')}`,
      },
    },
    {
      id: 'machine-envelope',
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
    effectiveSpeedPpm,
    rawSolvedSpeedPpm,
    bagPitchMm,
    filmWebSpeedMpm,
    cycleTimeSec,
    filmWidthMm,
    effectiveShiftPacks,
    theoreticalShiftPacks,
    warnings,
    cards,
  };
}
