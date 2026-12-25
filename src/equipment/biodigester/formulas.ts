import type {
  AssumptionSummaryItem,
  MetricCardData,
  SoftWarning,
  UtilityEstimateItem,
} from '../../core/types';
import {
  formatElecKw,
  formatEnvelopeM,
  formatGasFlowNm3d,
  formatLengthM,
  formatTempC,
  formatThermalKw,
  formatVolumeM3,
  formatWeightTonnes,
} from '../../core/units';
import {
  getBiodigesterEnvelope,
  resolveBiodigesterGeometry,
  type BiodigesterParams,
} from './schema';

export const SPECIFIC_BIOGAS_YIELD_NM3_PER_KG_VS = 0.58;
export const CH4_FRACTION = 0.62;

export interface BiodigesterDerivedMetrics {
  effectiveDiameterM: number;
  effectiveHeightM: number;
  totalTankVolumeM3: number;
  workingLiquidVolumeM3: number;
  headspaceGasVolumeM3: number;
  hrtDays: number;
  organicLoadingRateKgVsM3d: number;
  dailyBiogasNm3d: number;
  chpElectricalKw: number;
  agitatorPowerKw: number;
  heatingDutyKw: number;
  estEmptyWeightTonnes: number;
  estOperatingWeightTonnes: number;
  dailyDigestateM3d: number;
  thermalRegime: 'mesophilic' | 'transition' | 'thermophilic';
  utilities: UtilityEstimateItem[];
  assumptions: AssumptionSummaryItem[];
  warnings: SoftWarning[];
  cards: MetricCardData[];
}

export function calculateBiodigesterMetrics(
  params: BiodigesterParams,
): BiodigesterDerivedMetrics {
  const biogasYield = Math.max(
    0.25,
    Math.min(0.95, params.biogasYieldNm3PerKgVs ?? SPECIFIC_BIOGAS_YIELD_NM3_PER_KG_VS),
  );
  const ch4Frac = Math.max(0.45, Math.min(0.75, (params.ch4FractionPct ?? CH4_FRACTION * 100) / 100));
  const chpEff = Math.max(0.28, Math.min(0.46, (params.chpEfficiencyPct ?? 39) / 100));
  const ambientTempC = Math.max(-15, Math.min(35, params.ambientTempC ?? 12));

  const geom = resolveBiodigesterGeometry(params);
  const rInner = Math.max(1.2, geom.effectiveDiameterM / 2 - 0.18);
  const totalTankVolumeM3 = Math.PI * rInner * rInner * geom.effectiveHeightM;

  const fillFrac = Math.max(0.65, Math.min(0.88, params.liquidFillPct / 100));
  const workingLiquidVolumeM3 = totalTankVolumeM3 * fillFrac;

  // Dome adds extra flexible gas buffer volume
  const domeBufferM3 =
    (2 / 3) * Math.PI * Math.pow(rInner, 2) * (geom.effectiveDiameterM * 0.24);
  const headspaceGasVolumeM3 =
    totalTankVolumeM3 * (1 - fillFrac) + domeBufferM3;

  const hrtDays = workingLiquidVolumeM3 / Math.max(1, params.dailyFeedM3);

  const dailyVsKg = params.dailyFeedM3 * params.volatileSolidsKgM3;
  const organicLoadingRateKgVsM3d = dailyVsKg / Math.max(1, workingLiquidVolumeM3);

  // Kinetic conversion efficiency factor depending on HRT and temperature regime
  const hrtConversionFactor = Math.min(0.95, 1 - Math.exp(-hrtDays / 9.5));
  let thermalRegime: 'mesophilic' | 'transition' | 'thermophilic' = 'mesophilic';
  let tempFactor = 1.0;
  if (params.operatingTempC >= 49) {
    thermalRegime = 'thermophilic';
    tempFactor = 1.12;
  } else if (params.operatingTempC > 42 && params.operatingTempC < 49) {
    thermalRegime = 'transition';
    tempFactor = 0.78; // unstable transition zone between mesophilic and thermophilic consortia
  }

  const dailyBiogasNm3d =
    dailyVsKg *
    biogasYield *
    hrtConversionFactor *
    tempFactor;

  // Lower heating value of CH4 ~ 9.97 kWh/Nm3
  const chpElectricalKw =
    (dailyBiogasNm3d * ch4Frac * 9.97 * chpEff) / 24;

  // ROM Utilities, Civil Weights & Digestate Balance
  const isSubmersible = params.agitatorType === 'submersibleMast';
  const isExternalHx = params.heatingType === 'externalExchanger';
  const mixingPowerDensityWm3 = isSubmersible ? 7.2 : 6.5;
  const agitatorPowerKw = Number(((workingLiquidVolumeM3 * mixingPowerDensityWm3) / 1000).toFixed(1));
  const surfaceAreaM2 =
    Math.PI * geom.effectiveDiameterM * geom.effectiveHeightM +
    2 * Math.PI * Math.pow(geom.effectiveDiameterM / 2, 2);
  const deltaT = Math.max(0, params.operatingTempC - ambientTempC);
  const slurryHeatKw = (params.dailyFeedM3 * 1000 * 4.18 * deltaT) / 86400;
  const lossHeatKw = (0.35 * surfaceAreaM2 * deltaT) / 1000;
  const heatingDutyKw = Number((slurryHeatKw + lossHeatKw).toFixed(1));
  const estEmptyWeightTonnes = Number((surfaceAreaM2 * 0.095 + 4.5).toFixed(1));
  const estOperatingWeightTonnes = Number(
    (estEmptyWeightTonnes + workingLiquidVolumeM3 * 1.03).toFixed(0),
  );
  const dailyDigestateM3d = Number((params.dailyFeedM3 * 0.94).toFixed(1));

  const utilities: UtilityEstimateItem[] = [
    {
      id: 'heating-duty',
      label: { en: 'Thermal Heating Duty', zh: '保温与进料加热负荷' },
      metricValue: formatThermalKw(heatingDutyKw, 'metric'),
      imperialValue: formatThermalKw(heatingDutyKw, 'imperial'),
      basisNote: { en: `ΔT ${deltaT.toFixed(0)} K vs ${ambientTempC} °C ambient`, zh: `温差 ${deltaT.toFixed(0)} K（环境 ${ambientTempC} °C）` },
    },
    {
      id: 'agitator-power',
      label: { en: 'Agitator Power (Est.)', zh: '搅拌驱动估算功率' },
      metricValue: formatElecKw(agitatorPowerKw, 'metric'),
      imperialValue: formatElecKw(agitatorPowerKw, 'imperial'),
      basisNote: {
        en: isSubmersible
          ? '7.2 W/m³ guide-mast submersible propeller'
          : '6.5 W/m³ top-entry central hydrofoil',
        zh: isSubmersible
          ? '按 7.2 W/m³ 导杆潜水推进搅拌估算'
          : '按 6.5 W/m³ 顶入式中心水翼桨叶估算',
      },
    },
    {
      id: 'wet-weight',
      label: { en: 'Empty / Operating Weight', zh: '空罐 / 满液运行重量' },
      metricValue: `${formatWeightTonnes(estEmptyWeightTonnes, 'metric', 1)} / ${formatWeightTonnes(estOperatingWeightTonnes, 'metric', 0)}`,
      imperialValue: `${formatWeightTonnes(estEmptyWeightTonnes, 'imperial', 1)} / ${formatWeightTonnes(estOperatingWeightTonnes, 'imperial', 0)}`,
      basisNote: { en: 'Hydrostatic civil foundation basis', zh: '土建地基载荷初估基准' },
    },
    {
      id: 'digestate',
      label: { en: 'Digestate Haul-Off', zh: '日产熟化沼液外排量' },
      metricValue: `${formatVolumeM3(dailyDigestateM3d, 'metric')}/d`,
      imperialValue: `${formatVolumeM3(dailyDigestateM3d, 'imperial')}/d`,
      basisNote: { en: 'Approx. 94% of raw liquid feed', zh: '约为日进料体积的 94%' },
    },
  ];

  const assumptions: AssumptionSummaryItem[] = [
    {
      label: { en: 'Agitation Architecture', zh: '搅拌结构形式' },
      value: isSubmersible ? 'Guide-Mast Submersible' : 'Central Hydrofoil Paddle',
    },
    {
      label: { en: 'Heating Loop', zh: '加热换热形式' },
      value: isExternalHx ? 'External Tube-in-Tube Exchanger' : 'Internal Wall C-Coils',
    },
    { label: { en: 'Specific Biogas Yield', zh: '比产气率' }, value: `${biogasYield.toFixed(2)} Nm³/kg VS` },
    { label: { en: 'Methane (CH₄) Fraction', zh: '甲烷含量' }, value: `${Math.round(ch4Frac * 100)}%` },
    { label: { en: 'CHP Electrical Efficiency', zh: 'CHP 发电效率' }, value: `${Math.round(chpEff * 100)}%` },
    { label: { en: 'Design Ambient Temp.', zh: '室外设计环境温度' }, value: `${ambientTempC} °C` },
    { label: { en: 'Tank Wall U-Value', zh: '保温罐壁传热系数' }, value: '0.35 W/(m²·K)' },
    { label: { en: 'Slurry Density', zh: '发酵液密度' }, value: '1,030 kg/m³' },
  ];

  const warnings: SoftWarning[] = [];

  if (geom.clampedByGeometry) {
    warnings.push({
      id: 'tank-geometry-cap',
      severity: 'warning',
      title: {
        en: 'Single-Tank Geometry Clamped — Multi-Digester Train Advised',
        zh: '反推罐体超出单罐模块上限 — 建议双罐并联厌氧序列',
      },
      detail: {
        en: `Required gross volume ${geom.rawRequiredTotalVolM3.toFixed(0)} m³ exceeds single-skid Ø15.0×12.0 m envelope; split feed across 2 parallel CSTRs.`,
        zh: `反推所需总容积 ${geom.rawRequiredTotalVolM3.toFixed(0)} m³ 超出单罐模块上限 (Ø15.0×12.0 m)，建议采用 2 台并联 CSTR 消化罐。`,
      },
    });
  }

  if (hrtDays < 14) {
    warnings.push({
      id: 'short-hrt-washout',
      severity: 'warning',
      title: {
        en: 'Short HRT (< 14 d) — Methanogen Washout Risk',
        zh: '水力停留时间偏短 (< 14 天) — 产甲烷菌流失风险',
      },
      detail: {
        en: 'Single-pass CSTR below 14 days risks volatile fatty acid (VFA) accumulation unless digestate sludge recycle is added.',
        zh: '单级完全混合 CSTR 低于 14 天易引起挥发性脂肪酸 (VFA) 积累酸化，需配置污泥回流或增大有效容积。',
      },
    });
  }

  if (organicLoadingRateKgVsM3d > 4.5) {
    warnings.push({
      id: 'high-olr-foaming',
      severity: 'warning',
      title: {
        en: 'High Organic Loading Rate (> 4.5 kg VS/m³·d)',
        zh: '高有机负荷率提示 (> 4.5 kg VS/m³·d) — 泡沫层膨胀注意',
      },
      detail: {
        en: 'Elevated OLR increases scum/foam blanket thickness; ensure continuous slow paddle mixing & anti-foam dosing nozzle.',
        zh: '高有机负荷易导致液面浮渣泡沫层增厚堵塞气路，需提高顶置破渣桨转速并预留消泡剂喷淋口。',
      },
    });
  }

  if (thermalRegime === 'transition') {
    warnings.push({
      id: 'temp-transition-zone',
      severity: 'info',
      title: {
        en: 'Instability Zone (42–49 °C Transition Temperature)',
        zh: '温度处于中/高温菌过渡不稳定区 (42–49 °C)',
      },
      detail: {
        en: 'Operate cleanly in Mesophilic (35–40 °C) or Thermophilic (50–55 °C) band for stable methanogenic consortia.',
        zh: '建议稳定控制在经典中温区 (35–40 °C) 或高温区 (50–55 °C)，避开菌群交替活性低谷。',
      },
    });
  }

  if (!isSubmersible && geom.effectiveDiameterM > geom.effectiveHeightM * 1.45) {
    warnings.push({
      id: 'wide-tank-mixing',
      severity: 'info',
      title: {
        en: 'Wide Tank Aspect (D > 1.45×H) — Submersible Mast Recommended',
        zh: '罐体径深比偏大 (D > 1.45×H) — 建议切换导杆潜水搅拌',
      },
      detail: {
        en: 'Central axial paddles lose wall velocity in wide, shallow tanks; guide-mast submersible mixers create stronger horizontal bulk swirl.',
        zh: '大直径浅罐中顶入式中心桨叶近壁流速衰减快；可切换为导杆潜水推进搅拌形成水平环流以减少死区。',
      },
    });
  }

  if (!isExternalHx && params.volatileSolidsKgM3 > 85) {
    warnings.push({
      id: 'coil-fouling-high-vs',
      severity: 'warning',
      title: {
        en: 'High Solids (VS > 85 kg/m³) — Internal Coil Fouling Risk',
        zh: '高固含量提示 (VS > 85 kg/m³) — 内壁盘管结垢风险',
      },
      detail: {
        en: 'Dense organic slurries bake onto hot internal wall loops; switch to External Tube-in-Tube Heat Exchanger for easier CIP/cleaning.',
        zh: '高固含量浆料易在内盘管外壁结垢失热，建议切换为「外置套管换热器」便于在线冲洗与不停罐检修。',
      },
    });
  }

  const envelope = getBiodigesterEnvelope(params);

  const cards: MetricCardData[] = [
    {
      id: 'working-volume',
      label: { en: 'Working Liquid Vol.', zh: '有效液相工作容积' },
      metricValue: formatVolumeM3(workingLiquidVolumeM3, 'metric'),
      imperialValue: formatVolumeM3(workingLiquidVolumeM3, 'imperial'),
      sublabel: {
        en: `Tank Ø${formatLengthM(geom.effectiveDiameterM, 'metric', 1)} × ${formatLengthM(geom.effectiveHeightM, 'metric', 1)}`,
        zh: `罐径 Ø${formatLengthM(geom.effectiveDiameterM, 'metric', 1)} × 高 ${formatLengthM(geom.effectiveHeightM, 'metric', 1)}`,
      },
      imperialSublabel: {
        en: `Tank Ø${formatLengthM(geom.effectiveDiameterM, 'imperial', 1)} × ${formatLengthM(geom.effectiveHeightM, 'imperial', 1)}`,
        zh: `罐径 Ø${formatLengthM(geom.effectiveDiameterM, 'imperial', 1)} × 高 ${formatLengthM(geom.effectiveHeightM, 'imperial', 1)}`,
      },
      highlight: params.solverMode === 'byHRT',
    },
    {
      id: 'hrt-days',
      label: { en: 'Hydraulic Retention (HRT)', zh: '水力停留时间 (HRT)' },
      metricValue: `${hrtDays.toFixed(1)} d`,
      imperialValue: `${hrtDays.toFixed(1)} d`,
      sublabel: {
        en: `Feed ${formatVolumeM3(params.dailyFeedM3, 'metric')}/d`,
        zh: `日进料 ${formatVolumeM3(params.dailyFeedM3, 'metric')}/d`,
      },
      imperialSublabel: {
        en: `Feed ${formatVolumeM3(params.dailyFeedM3, 'imperial')}/d`,
        zh: `日进料 ${formatVolumeM3(params.dailyFeedM3, 'imperial')}/d`,
      },
      highlight: params.solverMode === 'byVolume',
    },
    {
      id: 'organic-loading',
      label: { en: 'Organic Loading (OLR)', zh: '容积有机负荷 (OLR)' },
      metricValue: `${organicLoadingRateKgVsM3d.toFixed(2)} kgVS/m³d`,
      imperialValue: `${(organicLoadingRateKgVsM3d * 0.06243).toFixed(3)} lb/ft³d`,
      sublabel: {
        en: `Substrate VS ${params.volatileSolidsKgM3} kg/m³`,
        zh: `进料挥发固含量 ${params.volatileSolidsKgM3} kg/m³`,
      },
    },
    {
      id: 'biogas-yield',
      label: { en: 'Daily Biogas Output', zh: '日产沼气总量' },
      metricValue: formatGasFlowNm3d(dailyBiogasNm3d, 'metric'),
      imperialValue: formatGasFlowNm3d(dailyBiogasNm3d, 'imperial'),
      sublabel: {
        en: `~${Math.round(ch4Frac * 100)}% CH₄ · ${formatTempC(params.operatingTempC, 'metric')}`,
        zh: `约 ${Math.round(ch4Frac * 100)}% CH₄ · ${formatTempC(params.operatingTempC, 'metric')}`,
      },
      imperialSublabel: {
        en: `~${Math.round(ch4Frac * 100)}% CH₄ · ${formatTempC(params.operatingTempC, 'imperial')}`,
        zh: `约 ${Math.round(ch4Frac * 100)}% CH₄ · ${formatTempC(params.operatingTempC, 'imperial')}`,
      },
    },
    {
      id: 'chp-power',
      label: { en: 'Est. CHP Elec. Output', zh: '热电联产发电功率' },
      metricValue: `${chpElectricalKw.toFixed(1)} kWe`,
      imperialValue: `${(chpElectricalKw * 1.341).toFixed(1)} hp(e)`,
      sublabel: {
        en: `Gas buffer ${formatVolumeM3(headspaceGasVolumeM3, 'metric')}`,
        zh: `气柜缓冲容积 ${formatVolumeM3(headspaceGasVolumeM3, 'metric')}`,
      },
      imperialSublabel: {
        en: `Gas buffer ${formatVolumeM3(headspaceGasVolumeM3, 'imperial')}`,
        zh: `气柜缓冲容积 ${formatVolumeM3(headspaceGasVolumeM3, 'imperial')}`,
      },
    },
    {
      id: 'skid-envelope',
      label: { en: 'Overall Envelope', zh: '总成外廓包络' },
      metricValue: formatEnvelopeM(envelope.lengthM, envelope.widthM, envelope.heightM, 'metric'),
      imperialValue: formatEnvelopeM(
        envelope.lengthM,
        envelope.widthM,
        envelope.heightM,
        'imperial',
      ),
      sublabel: {
        en: `Cutaway ${params.cutawayAngleDeg}° solid wall`,
        zh: `实心剖视角度 ${params.cutawayAngleDeg}°`,
      },
    },
  ];

  return {
    effectiveDiameterM: geom.effectiveDiameterM,
    effectiveHeightM: geom.effectiveHeightM,
    totalTankVolumeM3,
    workingLiquidVolumeM3,
    headspaceGasVolumeM3,
    hrtDays,
    organicLoadingRateKgVsM3d,
    dailyBiogasNm3d,
    chpElectricalKw,
    agitatorPowerKw,
    heatingDutyKw,
    estEmptyWeightTonnes,
    estOperatingWeightTonnes,
    dailyDigestateM3d,
    thermalRegime,
    utilities,
    assumptions,
    warnings,
    cards,
  };
}
