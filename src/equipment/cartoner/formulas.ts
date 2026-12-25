import type {
  AssumptionSummaryItem,
  MetricCardData,
  SoftWarning,
  UtilityEstimateItem,
} from '../../core/types';
import {
  LB_PER_KG,
  formatAirFlowNlMin,
  formatElecKw,
  formatWebSpeedMpm,
  mmToIn,
} from '../../core/units';
import type { CartonerParams } from './schema';

export interface CartonerDerivedMetrics {
  effectiveCpm: number;
  rawSolvedCpm: number;
  isSpeedCapped: boolean;
  pitchMm: number;
  chainSpeedMpm: number;
  shiftCartons: number;
  magazineAutonomyMin: number;
  hotMeltKgPerShift: number;
  estElectricalKw: number;
  estAirNlMin: number;
  cards: MetricCardData[];
  utilities: UtilityEstimateItem[];
  assumptions: AssumptionSummaryItem[];
  warnings: SoftWarning[];
}

export function calculateCartonerMetrics(params: CartonerParams): CartonerDerivedMetrics {
  const oee = Math.max(0.1, params.efficiencyPct / 100);
  const rawSolvedCpm =
    params.solverMode === 'byShiftCartons'
      ? params.targetShiftCartons / (params.shiftHours * 60 * oee)
      : params.speedCpm;

  const isSpeedCapped = params.solverMode === 'byShiftCartons' && rawSolvedCpm > 240;
  const effectiveCpm = Math.min(240, Math.max(20, rawSolvedCpm));

  // Standard imperial-stepped lug chain pitch (minimum 5 in = 127 mm)
  const pitchMm = Math.max(127, Math.ceil((params.cartonWidthMm + 45) / 25.4) * 25.4);
  const chainSpeedMpm = (effectiveCpm * pitchMm) / 1000;
  const shiftCartons = Math.round(effectiveCpm * 60 * params.shiftHours * oee);
  const magazineAutonomyMin = params.magazineCapacity / effectiveCpm;
  const hotMeltKgPerShift =
    params.closureType === 'hotMelt'
      ? (shiftCartons * params.glueGramsPerCarton) / 1000
      : 0;

  const estElectricalKw =
    (params.closureType === 'hotMelt' ? 5.8 : 3.6) +
    (params.includeLeaflet ? 0.6 : 0) +
    effectiveCpm * 0.015;
  const estAirNlMin = 135 + effectiveCpm * 1.45 + (params.includeLeaflet ? 28 : 0);

  const cards: MetricCardData[] = [
    {
      id: 'carton-speed',
      label: { en: 'Cartoning Speed', zh: '装盒运行速度' },
      metricValue: `${effectiveCpm.toFixed(0)} cpm`,
      imperialValue: `${effectiveCpm.toFixed(0)} cpm`,
      sublabel: {
        en: `${formatWebSpeedMpm(chainSpeedMpm, 'metric')} chain`,
        zh: `链速 ${formatWebSpeedMpm(chainSpeedMpm, 'metric')}`,
      },
      imperialSublabel: {
        en: `${formatWebSpeedMpm(chainSpeedMpm, 'imperial')} chain`,
        zh: `链速 ${formatWebSpeedMpm(chainSpeedMpm, 'imperial')}`,
      },
      highlight: true,
    },
    {
      id: 'shift-cartons',
      label: { en: `${params.shiftHours}h Shift Output`, zh: `${params.shiftHours}h 班次总产量` },
      metricValue: `${shiftCartons.toLocaleString('en-US')} ctn`,
      imperialValue: `${shiftCartons.toLocaleString('en-US')} ctn`,
      sublabel: {
        en: `@ ${params.efficiencyPct}% OEE`,
        zh: `综合效率 ${params.efficiencyPct}%`,
      },
    },
    {
      id: 'pitch-format',
      label: { en: 'Chain Pitch & Format', zh: '链节距与彩盒规格' },
      metricValue: `${pitchMm.toFixed(0)} mm`,
      imperialValue: `${mmToIn(pitchMm).toFixed(1)} in`,
      sublabel: {
        en: `${params.cartonLengthMm}×${params.cartonWidthMm}×${params.cartonHeightMm} mm`,
        zh: `${params.cartonLengthMm}×${params.cartonWidthMm}×${params.cartonHeightMm} mm`,
      },
      imperialSublabel: {
        en: `${mmToIn(params.cartonLengthMm).toFixed(1)}×${mmToIn(params.cartonWidthMm).toFixed(1)}×${mmToIn(params.cartonHeightMm).toFixed(1)} in`,
        zh: `${mmToIn(params.cartonLengthMm).toFixed(1)}×${mmToIn(params.cartonWidthMm).toFixed(1)}×${mmToIn(params.cartonHeightMm).toFixed(1)} in`,
      },
    },
    {
      id: 'mag-autonomy',
      label: { en: 'Magazine Autonomy', zh: '料仓单次续航时间' },
      metricValue: `${magazineAutonomyMin.toFixed(1)} min`,
      imperialValue: `${magazineAutonomyMin.toFixed(1)} min`,
      sublabel: {
        en: `${params.magazineCapacity} blanks capacity`,
        zh: `料仓容量 ${params.magazineCapacity} 枚`,
      },
    },
    {
      id: 'closure-media',
      label: {
        en: params.closureType === 'hotMelt' ? 'Hot-Melt Usage/Shift' : 'Closure Method',
        zh: params.closureType === 'hotMelt' ? '每班热熔胶耗量' : '封盒方式',
      },
      metricValue:
        params.closureType === 'hotMelt'
          ? `${hotMeltKgPerShift.toFixed(1)} kg`
          : 'Tuck-In',
      imperialValue:
        params.closureType === 'hotMelt'
          ? `${(hotMeltKgPerShift * LB_PER_KG).toFixed(1)} lb`
          : 'Tuck-In',
      sublabel: {
        en:
          params.closureType === 'hotMelt'
            ? `${params.glueGramsPerCarton.toFixed(1)} g/carton`
            : 'Glue-free mechanical tabs',
        zh:
          params.closureType === 'hotMelt'
            ? `单盒 ${params.glueGramsPerCarton.toFixed(1)} g`
            : '免胶机械插舌锁扣',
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
        en: params.closureType === 'hotMelt' ? 'Includes hot-melt tank & servo drives' : 'Servo drives & vacuum blower',
        zh: params.closureType === 'hotMelt' ? '含热熔胶保温机与伺服驱动' : '含主伺服驱动与真空系统',
      },
    },
    {
      id: 'air',
      label: { en: 'Compressed Air (6 bar)', zh: '压缩空气耗量 (6 bar)' },
      metricValue: formatAirFlowNlMin(estAirNlMin, 'metric'),
      imperialValue: formatAirFlowNlMin(estAirNlMin, 'imperial'),
      basisNote: {
        en: 'Rotary vacuum cups & pneumatic tuck/reject',
        zh: '旋转开盒真空吸盘与气动剔废',
      },
    },
  ];

  const assumptions: AssumptionSummaryItem[] = [
    { label: { en: 'Shift Duration', zh: '单班工作时长' }, value: `${params.shiftHours} h` },
    { label: { en: 'OEE / Line Efficiency', zh: '综合设备效率 (OEE)' }, value: `${params.efficiencyPct}%` },
    {
      label: { en: 'Motion Architecture', zh: '推料运行方式' },
      value: params.motionMode === 'continuous' ? 'Continuous Cam' : 'Intermittent Servo',
    },
    { label: { en: 'Magazine Blank Stack', zh: '料仓单次装量' }, value: `${params.magazineCapacity} pcs` },
    {
      label: { en: 'Leaflet Inserter', zh: '说明书插入单元' },
      value: params.includeLeaflet ? 'Equipped' : 'Not equipped',
    },
  ];

  const warnings: SoftWarning[] = [];

  if (isSpeedCapped) {
    warnings.push({
      id: 'hc-speed-cap',
      severity: 'warning',
      title: { en: 'Target Exceeds Cartoner Capacity', zh: '目标班产超出装盒机上限' },
      detail: {
        en: `Required ${Math.round(rawSolvedCpm)} cpm exceeds 240 cpm rated speed. Clamped to 240 cpm.`,
        zh: `反推需 ${Math.round(rawSolvedCpm)} 盒/分，超出 240 盒/分额定上限，已钳位至 240 盒/分。`,
      },
    });
  }

  if (params.motionMode === 'intermittent' && effectiveCpm > 100) {
    warnings.push({
      id: 'hc-intermittent-speed',
      severity: 'warning',
      title: { en: 'High Rate for Intermittent Motion', zh: '间歇式装盒速度偏高' },
      detail: {
        en: `At ${effectiveCpm.toFixed(0)} cpm (> 100 cpm), stop-start inertia limits accuracy. Switch to Continuous barrel-cam motion.`,
        zh: `当前 ${effectiveCpm.toFixed(0)} 盒/分（> 100 盒/分）间歇启停惯性较大，建议切换至「连续凸轮推料」。`,
      },
    });
  }

  if (magazineAutonomyMin < 4) {
    warnings.push({
      id: 'hc-short-magazine',
      severity: 'info',
      title: { en: 'Frequent Magazine Refills', zh: '彩盒坯料仓补料频率偏高' },
      detail: {
        en: `Autonomy is ${magazineAutonomyMin.toFixed(1)} min (< 4 min). Consider an extended blank magazine for ergonomic operation.`,
        zh: `单次补料续航仅 ${magazineAutonomyMin.toFixed(1)} 分钟（< 4 分钟），建议选配加长型料仓降低人工频次。`,
      },
    });
  }

  return {
    effectiveCpm,
    rawSolvedCpm,
    isSpeedCapped,
    pitchMm,
    chainSpeedMpm,
    shiftCartons,
    magazineAutonomyMin,
    hotMeltKgPerShift,
    estElectricalKw,
    estAirNlMin,
    cards,
    utilities,
    assumptions,
    warnings,
  };
}
