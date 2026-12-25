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
  formatWeightKg,
} from '../../core/units';
import type { PalletizerParams } from './schema';

export interface PalletSlot {
  localU: number;
  localZ: number;
  yaw: number;
}

export interface PalletLayerLayout {
  palletLengthM: number;
  palletWidthM: number;
  cols: number;
  rows: number;
  rotated: boolean;
  casesPerLayer: number;
  evenSlots: PalletSlot[];
  oddSlots: PalletSlot[];
}

export interface PalletizerDerivedMetrics {
  layout: PalletLayerLayout;
  casesPerLayer: number;
  totalCasesPerPallet: number;
  areaUtilizationPct: number;
  palletHeightMm: number;
  grossPalletWeightKg: number;
  effectiveCaseRateCpm: number;
  rawSolvedCpm: number;
  isSpeedCapped: boolean;
  palletsPerHour: number;
  shiftPallets: number;
  palletCycleMin: number;
  estElectricalKw: number;
  estAirNlMin: number;
  cards: MetricCardData[];
  utilities: UtilityEstimateItem[];
  assumptions: AssumptionSummaryItem[];
  warnings: SoftWarning[];
}

export function computePalletLayerLayout(params: PalletizerParams): PalletLayerLayout {
  const palLMm = params.palletStandard === 'GMA' ? 1219 : 1200;
  const palWMm = params.palletStandard === 'GMA' ? 1016 : 800;
  const gapMm = 12;

  const cL = Math.max(120, params.caseLengthMm);
  const cW = Math.max(100, params.caseWidthMm);

  const cols0 = Math.max(1, Math.floor((palLMm + gapMm) / (cL + gapMm)));
  const rows0 = Math.max(1, Math.floor((palWMm + gapMm) / (cW + gapMm)));
  const count0 = cols0 * rows0;

  const cols90 = Math.max(1, Math.floor((palLMm + gapMm) / (cW + gapMm)));
  const rows90 = Math.max(1, Math.floor((palWMm + gapMm) / (cL + gapMm)));
  const count90 = cols90 * rows90;

  const rotated = count90 > count0;
  const cols = rotated ? cols90 : cols0;
  const rows = rotated ? rows90 : rows0;
  const effU = (rotated ? cW : cL) / 1000;
  const effZ = (rotated ? cL : cW) / 1000;
  const gapM = gapMm / 1000;
  const yaw = rotated ? Math.PI / 2 : 0;

  const spanU = cols * effU + (cols - 1) * gapM;
  const spanZ = rows * effZ + (rows - 1) * gapM;
  const palLM = palLMm / 1000;
  const palWM = palWMm / 1000;

  // Compute shift margin for interlocked cross-tie visual offset while keeping cases within pallet
  const slackU = Math.max(0, (palLM - spanU) * 0.45);
  const slackZ = Math.max(0, (palWM - spanZ) * 0.45);

  const buildSlots = (offsetU: number, offsetZ: number): PalletSlot[] => {
    const out: PalletSlot[] = [];
    for (let r = 0; r < rows; r++) {
      for (let c = 0; c < cols; c++) {
        out.push({
          localU: -spanU / 2 + effU / 2 + c * (effU + gapM) + offsetU,
          localZ: -spanZ / 2 + effZ / 2 + r * (effZ + gapM) + offsetZ,
          yaw,
        });
      }
    }
    return out;
  };

  const evenSlots =
    params.layerPattern === 'interlocked'
      ? buildSlots(-slackU, -slackZ)
      : buildSlots(0, 0);
  const oddSlots =
    params.layerPattern === 'interlocked'
      ? buildSlots(slackU, slackZ).reverse()
      : buildSlots(0, 0);

  return {
    palletLengthM: palLM,
    palletWidthM: palWM,
    cols,
    rows,
    rotated,
    casesPerLayer: cols * rows,
    evenSlots,
    oddSlots,
  };
}

export function calculatePalletizerMetrics(params: PalletizerParams): PalletizerDerivedMetrics {
  const oee = Math.max(0.1, params.efficiencyPct / 100);
  const layout = computePalletLayerLayout(params);
  const casesPerLayer = layout.casesPerLayer;
  const totalCasesPerPallet = casesPerLayer * params.layersCount;

  const palletAreaM2 = layout.palletLengthM * layout.palletWidthM;
  const caseAreaM2 = (params.caseLengthMm / 1000) * (params.caseWidthMm / 1000);
  const areaUtilizationPct = Math.min(100, ((casesPerLayer * caseAreaM2) / palletAreaM2) * 100);

  const palletHeightMm = 144 + params.layersCount * params.caseHeightMm;
  const grossPalletWeightKg = params.palletTareKg + totalCasesPerPallet * params.caseWeightKg;

  const rawSolvedCpm =
    params.solverMode === 'byShiftPallets'
      ? (params.targetShiftPallets * totalCasesPerPallet) / (params.shiftHours * 60 * oee)
      : params.caseRateCpm;

  const isSpeedCapped = params.solverMode === 'byShiftPallets' && rawSolvedCpm > 45;
  const effectiveCaseRateCpm = Math.min(45, Math.max(4, rawSolvedCpm));

  const palletsPerHour = (effectiveCaseRateCpm * 60 * oee) / Math.max(1, totalCasesPerPallet);
  const shiftPallets = Math.round(palletsPerHour * params.shiftHours);
  const palletCycleMin = 60 / Math.max(0.1, palletsPerHour);

  const estElectricalKw =
    (params.palletizerType === 'highLevelLayer' ? 14.5 : 8.2) +
    effectiveCaseRateCpm * 0.14;
  const estAirNlMin =
    (params.palletizerType === 'highLevelLayer' ? 190 : 240) +
    effectiveCaseRateCpm * 4.5;

  const cards: MetricCardData[] = [
    {
      id: 'cell-rate',
      label: { en: 'Palletizing Rate', zh: '码垛整机产能' },
      metricValue: `${palletsPerHour.toFixed(1)} pal/h`,
      imperialValue: `${palletsPerHour.toFixed(1)} pal/h`,
      sublabel: {
        en: `${effectiveCaseRateCpm.toFixed(0)} cases/min`,
        zh: `${effectiveCaseRateCpm.toFixed(0)} 箱/分`,
      },
      highlight: true,
    },
    {
      id: 'shift-pallets',
      label: { en: `${params.shiftHours}h Shift Pallets`, zh: `${params.shiftHours}h 班次总托数` },
      metricValue: `${shiftPallets} pal`,
      imperialValue: `${shiftPallets} pal`,
      sublabel: {
        en: `${(shiftPallets * totalCasesPerPallet).toLocaleString('en-US')} cases`,
        zh: `约 ${(shiftPallets * totalCasesPerPallet).toLocaleString('en-US')} 箱`,
      },
    },
    {
      id: 'layer-pattern',
      label: { en: 'Layer & Pallet Count', zh: '单层排布与总箱数' },
      metricValue: `${casesPerLayer} × ${params.layersCount} = ${totalCasesPerPallet}`,
      imperialValue: `${casesPerLayer} × ${params.layersCount} = ${totalCasesPerPallet}`,
      sublabel: {
        en: `${areaUtilizationPct.toFixed(0)}% ${params.palletStandard} area`,
        zh: `${params.palletStandard} 面积利用率 ${areaUtilizationPct.toFixed(0)}%`,
      },
    },
    {
      id: 'stack-height',
      label: { en: 'Loaded Stack Height', zh: '满垛总高度（含托盘）' },
      metricValue: formatLengthMm(palletHeightMm, 'metric'),
      imperialValue: formatLengthMm(palletHeightMm, 'imperial'),
      sublabel: {
        en: `Max ${params.maxStackHeightMm} mm`,
        zh: `限高 ${params.maxStackHeightMm} mm`,
      },
    },
    {
      id: 'gross-weight',
      label: { en: 'Gross Pallet Weight', zh: '满垛毛重' },
      metricValue: formatWeightKg(grossPalletWeightKg, 'metric'),
      imperialValue: formatWeightKg(grossPalletWeightKg, 'imperial'),
      sublabel: {
        en: `Incl. ${params.palletTareKg} kg tare`,
        zh: `含空托盘皮重 ${params.palletTareKg} kg`,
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
        en: params.palletizerType === 'highLevelLayer' ? 'Elevator, layer table & mast hoist' : '4-axis servo robot & conveyors',
        zh: params.palletizerType === 'highLevelLayer' ? '含爬坡提升机、整层平台与升降立柱' : '含 4 轴伺服机器人与辊道输送',
      },
    },
    {
      id: 'air',
      label: { en: 'Compressed Air (6 bar)', zh: '压缩空气耗量 (6 bar)' },
      metricValue: formatAirFlowNlMin(estAirNlMin, 'metric'),
      imperialValue: formatAirFlowNlMin(estAirNlMin, 'imperial'),
      basisNote: {
        en: 'Vacuum/clamp gripper, stops & dispenser',
        zh: '夹具/真空发生器、挡停缸与托盘分配器',
      },
    },
  ];

  const assumptions: AssumptionSummaryItem[] = [
    { label: { en: 'Shift Duration', zh: '单班工作时长' }, value: `${params.shiftHours} h` },
    { label: { en: 'OEE / Line Efficiency', zh: '综合设备效率 (OEE)' }, value: `${params.efficiencyPct}%` },
    {
      label: { en: 'Pallet Footprint', zh: '托盘基准规格' },
      value: params.palletStandard === 'GMA' ? 'GMA 1219×1016 mm' : 'EUR 1200×800 mm',
    },
    { label: { en: 'Max Stack Height Limit', zh: '仓库限高标准' }, value: `${params.maxStackHeightMm} mm` },
    { label: { en: 'Empty Pallet Tare', zh: '空托盘自重' }, value: `${params.palletTareKg} kg` },
  ];

  const warnings: SoftWarning[] = [];

  if (isSpeedCapped) {
    warnings.push({
      id: 'pal-speed-cap',
      severity: 'warning',
      title: { en: 'Target Exceeds Cell Capacity', zh: '目标班产超出码垛单元上限' },
      detail: {
        en: `Required ${Math.round(rawSolvedCpm)} cpm exceeds 45 cpm rating. Clamped to 45 cpm.`,
        zh: `反推需 ${Math.round(rawSolvedCpm)} 箱/分，超出 45 箱/分单机上限，已钳位至 45 箱/分。`,
      },
    });
  }

  if (params.palletizerType === 'robotic4Axis' && effectiveCaseRateCpm > 28) {
    warnings.push({
      id: 'pal-robot-rate',
      severity: 'warning',
      title: { en: 'High Rate for Single-Case Robot', zh: '单抓机器人节拍偏紧' },
      detail: {
        en: `At ${effectiveCaseRateCpm.toFixed(0)} cpm (> 28 cpm), a single-case pick cycle saturates robot duty. Switch to High-Level Layer or twin-case gripper.`,
        zh: `当前 ${effectiveCaseRateCpm.toFixed(0)} 箱/分（> 28 箱/分）单抓节拍接近饱和，建议改用「高位整层码垛机」或双箱夹具。`,
      },
    });
  }

  if (palletHeightMm > params.maxStackHeightMm) {
    warnings.push({
      id: 'pal-height-limit',
      severity: 'warning',
      title: { en: 'Loaded Height Exceeds Limit', zh: '满垛总高超出设定限高' },
      detail: {
        en: `Stack height ${palletHeightMm} mm exceeds ${params.maxStackHeightMm} mm warehouse rack/truck clearance.`,
        zh: `当前满垛高 ${palletHeightMm} mm 超出 ${params.maxStackHeightMm} mm 货架/货柜限高，请减少层数。`,
      },
    });
  }

  if (grossPalletWeightKg > 1200) {
    warnings.push({
      id: 'pal-weight-limit',
      severity: 'info',
      title: { en: 'Heavy Pallet Load (> 1,200 kg)', zh: '满垛毛重偏高（> 1,200 kg）' },
      detail: {
        en: `Gross weight ${Math.round(grossPalletWeightKg)} kg requires heavy-duty pallet rating and verified roller conveyor torque.`,
        zh: `满垛总重 ${Math.round(grossPalletWeightKg)} kg，请确认托盘动态承载能力与重载辊道电机扭矩。`,
      },
    });
  }

  return {
    layout,
    casesPerLayer,
    totalCasesPerPallet,
    areaUtilizationPct,
    palletHeightMm,
    grossPalletWeightKg,
    effectiveCaseRateCpm,
    rawSolvedCpm,
    isSpeedCapped,
    palletsPerHour,
    shiftPallets,
    palletCycleMin,
    estElectricalKw,
    estAirNlMin,
    cards,
    utilities,
    assumptions,
    warnings,
  };
}
