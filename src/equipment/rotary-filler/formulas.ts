import type {
  AssumptionSummaryItem,
  MetricCardData,
  SoftWarning,
  UtilityEstimateItem,
} from '../../core/types';
import {
  GAL_PER_M3,
  formatAirFlowNlMin,
  formatElecKw,
  formatNumber,
} from '../../core/units';
import type { RotaryFillerParams } from './schema';

export interface RotaryFillerDerivedMetrics {
  effectiveBph: number;
  rawSolvedBph: number;
  isSpeedCapped: boolean;
  throughputBpm: number;
  flowRateLph: number;
  shiftLiters: number;
  shiftBottles: number;
  availFillTimeSec: number;
  reqValveFlowMlS: number;
  estElectricalKw: number;
  estAirNlMin: number;
  estCipWaterLPerCycle: number;
  cards: MetricCardData[];
  utilities: UtilityEstimateItem[];
  assumptions: AssumptionSummaryItem[];
  warnings: SoftWarning[];
}

export function calculateRotaryFillerMetrics(params: RotaryFillerParams): RotaryFillerDerivedMetrics {
  const oee = Math.max(0.1, params.efficiencyPct / 100);
  const volL = Math.max(0.05, params.fillVolumeMl / 1000);

  const rawSolvedBph =
    params.solverMode === 'byShiftLiters'
      ? params.targetShiftLiters / (params.shiftHours * oee * volL)
      : params.speedBph;

  const isSpeedCapped = params.solverMode === 'byShiftLiters' && rawSolvedBph > 24000;
  const effectiveBph = Math.min(24000, Math.max(2000, rawSolvedBph));

  const throughputBpm = effectiveBph / 60;
  const flowRateLph = effectiveBph * volL;
  const shiftLiters = flowRateLph * params.shiftHours * oee;
  const shiftBottles = Math.round(effectiveBph * params.shiftHours * oee);

  // Active filling arc spans ≈ 227° of the 360° main turret circumference
  const availFillTimeSec = ((params.valveCount * 3600) / effectiveBph) * (227 / 360);
  const reqValveFlowMlS = params.fillVolumeMl / Math.max(0.2, availFillTimeSec);

  const estElectricalKw =
    (params.fillerType === 'volumetricPiston' ? 7.2 : 5.4) +
    (effectiveBph / 1000) * 0.28;
  const estAirNlMin = 160 + (effectiveBph / 1000) * 14 + (params.capType === 'screwCap' ? 40 : 25);
  const estCipWaterLPerCycle = 240 + params.valveCount * 11 + params.cipCycleMin * 7.5;

  const flowGpm = ((flowRateLph / 1000) * GAL_PER_M3) / 60;
  const shiftGal = (shiftLiters / 1000) * GAL_PER_M3;
  const cipGal = (estCipWaterLPerCycle / 1000) * GAL_PER_M3;

  const cards: MetricCardData[] = [
    {
      id: 'line-speed',
      label: { en: 'Monoblock Speed', zh: '一体机运行产能' },
      metricValue: `${Math.round(effectiveBph).toLocaleString('en-US')} bph`,
      imperialValue: `${Math.round(effectiveBph).toLocaleString('en-US')} bph`,
      sublabel: {
        en: `${throughputBpm.toFixed(0)} bpm`,
        zh: `${throughputBpm.toFixed(0)} 瓶/分`,
      },
      highlight: true,
    },
    {
      id: 'shift-volume',
      label: { en: `${params.shiftHours}h Shift Volume`, zh: `${params.shiftHours}h 班次灌装总量` },
      metricValue: `${Math.round(shiftLiters).toLocaleString('en-US')} L`,
      imperialValue: `${Math.round(shiftGal).toLocaleString('en-US')} gal`,
      sublabel: {
        en: `${shiftBottles.toLocaleString('en-US')} bottles @ ${params.efficiencyPct}% OEE`,
        zh: `${shiftBottles.toLocaleString('en-US')} 瓶（OEE ${params.efficiencyPct}%）`,
      },
    },
    {
      id: 'flow-rate',
      label: { en: 'Product Flow Rate', zh: '料液瞬时流量' },
      metricValue: `${formatNumber(flowRateLph, 0)} L/h`,
      imperialValue: `${formatNumber(flowGpm, 1)} gpm`,
      sublabel: {
        en: `${params.fillVolumeMl.toFixed(0)} mL/bottle · ${params.viscosityCp} cP`,
        zh: `单瓶 ${params.fillVolumeMl.toFixed(0)} mL · ${params.viscosityCp} cP`,
      },
    },
    {
      id: 'valve-fill',
      label: { en: 'Fill Time / Valve Rate', zh: '单阀灌装时间与流速' },
      metricValue: `${availFillTimeSec.toFixed(2)} s`,
      imperialValue: `${availFillTimeSec.toFixed(2)} s`,
      sublabel: {
        en: `${reqValveFlowMlS.toFixed(0)} mL/s (${params.valveCount} valves)`,
        zh: `${reqValveFlowMlS.toFixed(0)} mL/s（${params.valveCount} 阀配置）`,
      },
    },
    {
      id: 'cip-cycle',
      label: { en: 'CIP Rinse Volume', zh: '单次 CIP 清洗耗水' },
      metricValue: `${Math.round(estCipWaterLPerCycle)} L`,
      imperialValue: `${Math.round(cipGal)} gal`,
      sublabel: {
        en: `${params.cipCycleMin} min closed-loop cycle`,
        zh: `${params.cipCycleMin} 分钟闭环清洗周期`,
      },
    },
  ];

  const utilities: UtilityEstimateItem[] = [
    {
      id: 'electrical',
      label: { en: 'Estimated Power Draw', zh: '估算运行功率' },
      metricValue: formatElecKw(estElectricalKw, 'metric'),
      imperialValue: formatElecKw(estElectricalKw, 'imperial'),
      basisNote: {
        en: `Includes main drive, ${params.fillerType === 'volumetricPiston' ? 'piston cam' : 'product pump'} & capper`,
        zh: `含主回转驱动、${params.fillerType === 'volumetricPiston' ? '柱塞计量' : '供料泵'}与旋/压盖头`,
      },
    },
    {
      id: 'air',
      label: { en: 'Compressed Air (6 bar)', zh: '压缩空气耗量 (6 bar)' },
      metricValue: formatAirFlowNlMin(estAirNlMin, 'metric'),
      imperialValue: formatAirFlowNlMin(estAirNlMin, 'imperial'),
      basisNote: { en: 'Valve actuators, bottle lift & cap sorter', zh: '灌装阀执行器、升降机构与理盖吹气' },
    },
    {
      id: 'cip-water',
      label: { en: 'CIP Water / Cycle', zh: 'CIP 清洗水耗/次' },
      metricValue: `${Math.round(estCipWaterLPerCycle)} L/cyc`,
      imperialValue: `${Math.round(cipGal)} gal/cyc`,
      basisNote: { en: 'Sprayball + manifold flush estimate', zh: '喷淋球与阀阵冲洗估算值' },
    },
  ];

  const assumptions: AssumptionSummaryItem[] = [
    { label: { en: 'Shift Duration', zh: '单班工作时长' }, value: `${params.shiftHours} h` },
    { label: { en: 'OEE / Line Efficiency', zh: '综合设备效率 (OEE)' }, value: `${params.efficiencyPct}%` },
    { label: { en: 'Active Filling Arc', zh: '有效灌装圆弧角' }, value: '227°' },
    { label: { en: 'Process Valve Count', zh: '工艺灌装阀数' }, value: `${params.valveCount}` },
    { label: { en: 'CIP Cycle Duration', zh: 'CIP 清洗周期' }, value: `${params.cipCycleMin} min` },
  ];

  const warnings: SoftWarning[] = [];

  if (isSpeedCapped) {
    warnings.push({
      id: 'rbf-speed-cap',
      severity: 'warning',
      title: { en: 'Target Exceeds Monoblock Rating', zh: '目标班产超出单机上限' },
      detail: {
        en: `Required ${Math.round(rawSolvedBph).toLocaleString('en-US')} bph exceeds 24,000 bph frame limit. Clamped to 24,000 bph.`,
        zh: `反推需 ${Math.round(rawSolvedBph).toLocaleString('en-US')} 瓶/时，超出 24,000 瓶/时额定上限，已钳位至 24,000 瓶/时。`,
      },
    });
  }

  if (params.viscosityCp > 300 && params.fillerType === 'gravity') {
    warnings.push({
      id: 'rbf-viscosity-gravity',
      severity: 'warning',
      title: { en: 'High Viscosity for Gravity Filling', zh: '高粘度物料不宜采用重力阀' },
      detail: {
        en: `At ${params.viscosityCp} cP (> 300 cP), gravity nozzles starve and lose accuracy. Switch to Volumetric Piston dosing.`,
        zh: `当前粘度 ${params.viscosityCp} cP（> 300 cP）采用重力阀易流速不足导致液位偏差，建议切换至「容积柱塞阀」。`,
      },
    });
  }

  if (reqValveFlowMlS > 320) {
    warnings.push({
      id: 'rbf-foaming-flow',
      severity: 'info',
      title: { en: 'High Per-Valve Flow Velocity', zh: '单阀流速偏高（防起泡提示）' },
      detail: {
        en: `Required ${reqValveFlowMlS.toFixed(0)} mL/s (> 320 mL/s) may induce foaming or splash. Add valves or lower line speed.`,
        zh: `所需单阀流速 ${reqValveFlowMlS.toFixed(0)} mL/s（> 320 mL/s）易引起飞溅或起泡，建议增加阀数或适当降速。`,
      },
    });
  }

  return {
    effectiveBph,
    rawSolvedBph,
    isSpeedCapped,
    throughputBpm,
    flowRateLph,
    shiftLiters,
    shiftBottles,
    availFillTimeSec,
    reqValveFlowMlS,
    estElectricalKw,
    estAirNlMin,
    estCipWaterLPerCycle,
    cards,
    utilities,
    assumptions,
    warnings,
  };
}
