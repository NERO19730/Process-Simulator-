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
  formatWebSpeedMpm,
  formatWeightKg,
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
  /** Effective shift output in packs: R * 60 * shiftHours * eta */
  effectiveShiftPacks: number;
  /** Theoretical 100% shift output in packs: R * 60 * shiftHours */
  theoreticalShiftPacks: number;
  /** ROM utility & workload estimates */
  estElectricalKw: number;
  estAirNlMin: number;
  estDryWeightKg: number;
  shiftFilmMeters: number;
  filmRollsPerShift: number;
  rollChangeIntervalMin: number;
  utilities: UtilityEstimateItem[];
  assumptions: AssumptionSummaryItem[];
  /** Soft engineering advisories */
  warnings: SoftWarning[];
  /** Formatted KPI cards for MetricsBar & 4-View Engineering Sheet */
  cards: MetricCardData[];
}

export function calculateFlowWrapperMetrics(
  params: FlowWrapperParams,
): FlowWrapperDerivedMetrics {
  const eta = Math.max(0.5, Math.min(1.0, params.efficiencyPct / 100));
  const shiftHours = Math.max(4, Math.min(24, params.shiftHours ?? 8));
  const endSealMm = Math.max(8, Math.min(30, params.endSealMm ?? DEFAULT_END_SEAL_MM));
  const finSealMm = Math.max(12, Math.min(40, params.finSealMm ?? DEFAULT_FIN_SEAL_MM));
  const rollLengthM = Math.max(500, Math.min(5000, params.rollLengthM ?? 2000));

  let rawSolvedSpeedPpm = params.speedPpm;
  let effectiveSpeedPpm = params.speedPpm;

  if (params.solverMode === 'byShiftOutput') {
    // Q_shift = R * 60 * shiftHours * eta  =>  R = Q_shift / (60 * shiftHours * eta)
    rawSolvedSpeedPpm = params.targetShiftPacks / (60 * shiftHours * eta);
    effectiveSpeedPpm = Math.min(300, Math.max(20, rawSolvedSpeedPpm));
  }

  // Core Kinematics & Film Sizing
  const bagPitchMm =
    params.productLength + 2 * params.productHeight + 2 * endSealMm;

  const filmWebSpeedMpm = (effectiveSpeedPpm * bagPitchMm) / 1000;

  const cycleTimeSec = 60 / effectiveSpeedPpm;

  const gussetExtraMm = params.sealStyle === 'gusseted' ? 12 : 0;
  const filmWidthMm =
    2 * (params.productWidth + params.productHeight) +
    finSealMm +
    gussetExtraMm;

  const theoreticalShiftPacks = Math.round(effectiveSpeedPpm * 60 * shiftHours);
  const effectiveShiftPacks = Math.round(effectiveSpeedPpm * 60 * shiftHours * eta);

  const envelope = getFlowWrapperEnvelope(params);

  // ROM Utilities, Machine Weight & Consumables Cadence
  const estElectricalKw = Number(
    (
      3.8 +
      (effectiveSpeedPpm / 300) * 3.2 +
      (filmWidthMm / 500) * 1.0 +
      (params.sealingHeadType === 'boxMotion' ? 0.6 : 0) +
      (params.infeedType === 'smartBelt' ? 0.3 : 0)
    ).toFixed(1),
  );
  const estAirNlMin = Math.round(
    45 + (params.sealStyle === 'gusseted' ? 40 : 0) + (effectiveSpeedPpm / 300) * 35,
  );
  const estDryWeightKg = Math.round(1150 + (envelope.lengthM - 4.2) * 180);
  const shiftFilmMeters = Math.round(filmWebSpeedMpm * 60 * shiftHours * eta);
  const filmRollsPerShift = Number((shiftFilmMeters / rollLengthM).toFixed(1));
  const rollChangeIntervalMin = Math.round(rollLengthM / Math.max(1, filmWebSpeedMpm));

  const utilities: UtilityEstimateItem[] = [
    {
      id: 'electrical',
      label: { en: 'Connected Power', zh: '装机参考电功率' },
      metricValue: formatElecKw(estElectricalKw, 'metric'),
      imperialValue: formatElecKw(estElectricalKw, 'imperial'),
      basisNote: { en: '380–480V / 3Ph / 50–60Hz', zh: '380–480V / 三相 / 50–60Hz' },
    },
    {
      id: 'compressed-air',
      label: { en: 'Compressed Air (@6 bar)', zh: '压缩空气耗量 (@6 bar)' },
      metricValue: formatAirFlowNlMin(estAirNlMin, 'metric'),
      imperialValue: formatAirFlowNlMin(estAirNlMin, 'imperial'),
      basisNote: { en: 'Dry oil-free ISO 8573-1', zh: '干燥无油 ISO 8573-1' },
    },
    {
      id: 'weight',
      label: { en: 'Est. Dry Weight', zh: '估算设备空重' },
      metricValue: formatWeightKg(estDryWeightKg, 'metric'),
      imperialValue: formatWeightKg(estDryWeightKg, 'imperial'),
      basisNote: { en: 'Static floor load basis', zh: '静态楼板载荷参考' },
    },
    {
      id: 'film-rolls',
      label: { en: `Film Rolls / ${shiftHours}h Shift`, zh: `膜卷消耗 / ${shiftHours}h 班` },
      metricValue: `${filmRollsPerShift} rolls (~${rollChangeIntervalMin} min/roll)`,
      imperialValue: `${filmRollsPerShift} rolls (~${rollChangeIntervalMin} min/roll)`,
      basisNote: { en: `${formatNumber(shiftFilmMeters)} m/shift (${rollLengthM} m/roll)`, zh: `${formatNumber(shiftFilmMeters)} 米/班 (${rollLengthM} 米/卷)` },
    },
  ];

  const assumptions: AssumptionSummaryItem[] = [
    {
      label: { en: 'Infeed Architecture', zh: '进料机构' },
      value:
        params.infeedType === 'smartBelt'
          ? 'Smart Metering Belt (No-Product No-Bag)'
          : 'Lug Chain Pusher',
    },
    {
      label: { en: 'Cross-Sealing Head', zh: '横封架构' },
      value:
        params.sealingHeadType === 'boxMotion'
          ? 'Box-Motion Long-Dwell (MAP)'
          : 'Rotary Dual-Jaw Crimper',
    },
    { label: { en: 'Shift Duration', zh: '班次时长' }, value: `${shiftHours} h` },
    { label: { en: 'End-Seal Allowance', zh: '单端横封边' }, value: `${endSealMm} mm × 2` },
    { label: { en: 'Fin-Seal Lap', zh: '纵封搭接边' }, value: `${finSealMm} mm` },
    { label: { en: 'Gusset Tuck Allowance', zh: '插角袋折边余量' }, value: params.sealStyle === 'gusseted' ? '12 mm' : '0 mm' },
    { label: { en: 'Film Roll Length', zh: '单卷膜长' }, value: `${formatNumber(rollLengthM)} m` },
    { label: { en: 'Efficiency (OEE)', zh: '综合效率 (OEE)' }, value: `${params.efficiencyPct}%` },
  ];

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
        en: `Requires ${rawSolvedSpeedPpm.toFixed(0)} ppm @ ${params.efficiencyPct}% OEE (${shiftHours}h shift); clamped to 300 ppm. Consider twin-lane HFFS or box-motion long-dwell jaws.`,
        zh: `按 ${params.efficiencyPct}% OEE (${shiftHours}h 班) 反推需 ${rawSolvedSpeedPpm.toFixed(0)} 包/分，已钳制在 300 包/分；建议双通道并联或长停留往复式横封。`,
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

  if (params.sealingHeadType === 'boxMotion' && effectiveSpeedPpm > 120) {
    warnings.push({
      id: 'box-motion-speed-cap',
      severity: 'warning',
      title: {
        en: 'Box-Motion Head Approaching Long-Dwell Speed Limit (> 120 ppm)',
        zh: '往复式长停留横封超速提示 (> 120 包/分)',
      },
      detail: {
        en: 'Reciprocating Box-Motion long-dwell heads typically cap around 100–120 ppm due to inertial return stroke; switch to Rotary Dual-Jaw for higher throughput.',
        zh: '双轴往复式（Box-Motion）受限于往复回程惯量，常规稳定上限约 100–120 包/分；更高速度建议切换至旋转双刀座横封。',
      },
    });
  }

  if (params.sealingHeadType === 'rotary' && params.productHeight > 55) {
    warnings.push({
      id: 'tall-product-box-motion',
      severity: 'info',
      title: {
        en: 'Tall Product (> 55 mm) — Evaluate Box-Motion Sealing',
        zh: '高厚产品 (> 55 mm) — 建议评估往复式长停留横封',
      },
      detail: {
        en: 'Products above 55 mm reduce rotary jaw clearance and seal dwell window; Box-Motion long-dwell jaws improve hermetic seal integrity on tall or MAP packs.',
        zh: '高度超过 55 mm 会压缩旋转刀座过料净空与有效热封时间；高厚或气调（MAP）产品建议评估往复式长停留横封头。',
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
      label: { en: `${shiftHours}h Effective Output`, zh: `${shiftHours}小时有效班产` },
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
        en: `End seal 2×${endSealMm} mm`,
        zh: `含两端横封边 2×${endSealMm} mm`,
      },
      imperialSublabel: {
        en: `End seal 2×${formatLengthMm(endSealMm, 'imperial')}`,
        zh: `含两端横封边 2×${formatLengthMm(endSealMm, 'imperial')}`,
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
        en: params.sealStyle === 'gusseted' ? 'Includes gusset tuck' : `Fin seal ${finSealMm} mm`,
        zh: params.sealStyle === 'gusseted' ? '含插角折叠余量' : `含纵封搭接 ${finSealMm} mm`,
      },
      imperialSublabel: {
        en:
          params.sealStyle === 'gusseted'
            ? 'Includes gusset tuck'
            : `Fin seal ${formatLengthMm(finSealMm, 'imperial')}`,
        zh:
          params.sealStyle === 'gusseted'
            ? '含插角折叠余量'
            : `含纵封搭接 ${formatLengthMm(finSealMm, 'imperial')}`,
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
    estElectricalKw,
    estAirNlMin,
    estDryWeightKg,
    shiftFilmMeters,
    filmRollsPerShift,
    rollChangeIntervalMin,
    utilities,
    assumptions,
    warnings,
    cards,
  };
}
