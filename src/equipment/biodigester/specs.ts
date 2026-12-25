import type { SubassemblySpec } from '../../core/types';
import { CAD_PALETTE } from '../../primitives3d/materials';

/**
 * 8 Subassemblies for Slice #2 Anaerobic CSTR Biodigester
 * All explode offsets strictly satisfy y >= 0 (Guardrail #7) and mirror via flowSign (Guardrail #3).
 */
export const BIODIGESTER_SPECS: readonly SubassemblySpec[] = [
  {
    id: 'foundation-pad',
    index: 1,
    code: 'AD-01',
    name: {
      en: 'Reinforced Concrete Ring Foundation & Sump Cone',
      zh: '钢筋混凝土承重基础台与排砂底锥',
    },
    colorHex: CAD_PALETTE.frameBaseDark,
    materialSpec: {
      en: 'C35/45 Waterproof Concrete + XPS Under-Slab Thermal Barrier (100 mm)',
      zh: 'C35/45 抗渗混凝土基础 + 100 mm 挤塑板底板隔热防冷桥层',
    },
    functionSummary: {
      en: 'Supports hydrostatic digester loads while insulating the floor slab from ground heat loss and channeling heavy mineral grit to the purge drain.',
      zh: '承载满罐静液载荷并阻断土壤热传导散失，中心微倾导流沉砂至底部排渣阀。',
    },
    keySpecs: [
      {
        label: { en: 'Slab U-Value', zh: '基础传热系数' },
        value: { en: '≤ 0.30 W/(m²·K) insulated base', zh: '≤ 0.30 W/(m²·K) 防冷桥保温底板' },
      },
    ],
    commonPitfall: {
      en: 'Skipping under-slab insulation in cold climates increases winter heating demand by 25–35%.',
      zh: '高寒地区若省略底板保温层，冬季维持 38/53 °C 消化温度的蒸汽/热水能耗将激增 25%–35%。',
    },
    getExplodeOffset: () => [0, 0, 0],
  },
  {
    id: 'insulated-shell',
    index: 2,
    code: 'AD-02',
    name: {
      en: 'Double-Wall Insulated Digester Shell (Solid Cutaway)',
      zh: '双壁保温厌氧罐体（实心截面封板半剖）',
    },
    colorHex: CAD_PALETTE.frameSteel,
    materialSpec: {
      en: 'AISI 316L Wetted Gas/Liquid Zone (Headspace) + AISI 304 Lower Shell + 120 mm Mineral Wool & Corrugated Cladding',
      zh: '气液交界腐蚀区 AISI 316L 不锈钢 + 罐体 120 mm 岩棉保温与压型铝镁锰外护板',
    },
    functionSummary: {
      en: 'Gas-tight thermally insulated anaerobic reactor vessel with 120 mm mineral-wool jacketing and corrosion-resistant upper headspace ring.',
      zh: '全气密双壁保温厌氧反应容器，外覆 120 mm 岩棉隔热层，上部气相波动区强化耐腐配置。',
    },
    keySpecs: [
      {
        label: { en: 'Operating Pressure', zh: '工作微正压范围' },
        value: { en: '+1.5 to +4.5 kPa (15–45 mbar)', zh: '+1.5 至 +4.5 kPa 微正压运行' },
      },
    ],
    commonPitfall: {
      en: 'H₂S + moisture at the fluctuating liquid-gas interface corrodes 304 stainless or epoxy carbon steel — always specify 316L or glass-fused-to-steel in the upper ring.',
      zh: '气液波动区湿硫化氢 (H₂S) 腐蚀极强，顶圈罐壁严禁使用普通碳钢或 304，须指定 316L 或搪瓷拼装板。',
    },
    getExplodeOffset: () => [0, 0.35, 0],
  },
  {
    id: 'stratified-media',
    index: 3,
    code: 'AD-03',
    name: {
      en: '4-Layer Stratified Digestion Media & Biogas Bubbles',
      zh: '四层分层反应介质与螺旋上升沼气泡场',
    },
    colorHex: CAD_PALETTE.slurryDark,
    materialSpec: {
      en: '① Bottom Grit Bed · ② Active Methanogenic Slurry · ③ Scum/Foam Blanket · ④ CH₄/CO₂ Headspace',
      zh: '① 底层沉砂区 · ② 主体厌氧菌悬液 · ③ 液面浮渣泡沫层 · ④ 顶部沼气气相区',
    },
    functionSummary: {
      en: 'Visualizes vertical phase stratification and active methanogenic ebullition rising into the upper biogas collection headspace.',
      zh: '直观呈现消化罐内固液气四相分层状态及产甲烷菌群分解有机物释放微气泡的动态上升过程。',
    },
    keySpecs: [
      {
        label: { en: 'Target pH / FOS:TAC', zh: '稳态 pH / 酸碱缓冲比' },
        value: { en: 'pH 7.1–7.6 · FOS/TAC < 0.35', zh: 'pH 7.1–7.6 · 挥发酸/碱度比 FOS/TAC < 0.35' },
      },
    ],
    commonPitfall: {
      en: 'High lipid/protein food waste forms a crusted scum layer that blocks gas release if upper paddle submergence is fixed.',
      zh: '餐厨油脂与高蛋白废液极易在液面结壳封死沼气逸出，上层桨叶须具备破渣浸没深度设计。',
    },
    getExplodeOffset: () => [0, 0.15, 0],
  },
  {
    id: 'central-agitator',
    index: 4,
    code: 'AD-04',
    name: {
      en: 'Configurable Agitator (Central Paddle / Guide-Mast Submersible)',
      zh: '可切换搅拌机构（中心水翼桨叶 / 导杆潜水推进）',
    },
    colorHex: CAD_PALETTE.copperHeat,
    materialSpec: {
      en: 'AISI 316L Top-Entry Hollow Shaft + Hydrofoil Blades OR Guide-Mast Submersible Propeller w/ External Winch',
      zh: 'AISI 316L 顶入式双层宽叶水翼桨叶 或 带外部绞车导杆潜水推进搅拌机（免排罐检修）',
    },
    functionSummary: {
      en: 'Maintains thermal & substrate homogeneity: switch between vertical central paddle circulation and guide-mast horizontal swirl for wider or variable-level tanks.',
      zh: '支持顶置中心垂直循环（中小型高深罐）与导杆潜水水平环流（大直径/变液位罐）双架构切换，高效防沉防结壳。',
    },
    keySpecs: [
      {
        label: { en: 'Mixing Power Density', zh: '单位容积搅拌比功率' },
        value: { en: '6.5 W/m³ (Central) / 7.2 W/m³ (Submersible)', zh: '6.5 W/m³（中心桨）/ 7.2 W/m³（导杆潜水）' },
      },
    ],
    commonPitfall: {
      en: 'Wide tanks (D > 1.45×H) leave dead zones near the perimeter under a central paddle alone — switch to guide-mast submersible mixers with external winch retrieval.',
      zh: '大直径浅罐 (D > 1.45×H) 仅靠中心桨叶易出现边壁死区；建议切换为带外部升降导杆的潜水推进搅拌。',
    },
    getExplodeOffset: () => [0, 1.05, 0],
  },
  {
    id: 'heating-coil',
    index: 5,
    code: 'AD-05',
    name: {
      en: 'Heating Loop (Internal Wall C-Coils / External Tube-in-Tube HX)',
      zh: '伴热换热系统（内壁盘管 / 罐外套管换热器）',
    },
    colorHex: CAD_PALETTE.crimsonSeal,
    materialSpec: {
      en: 'DN65 AISI 316L Internal Perimeter Loops OR 3-Pass External Jacketed Sludge Heat Exchanger (CHP 55/45 °C)',
      zh: 'DN65 AISI 316L 内壁环向盘管 或 三程罐外套管式污泥换热器撬块（CHP 余热 55/45 °C）',
    },
    functionSummary: {
      en: 'Transfers CHP waste heat gently into the slurry to maintain ±0.5 °C mesophilic or thermophilic stability with selectable internal coil or external CIP-ready exchanger.',
      zh: '利用热电联产余热维持 ±0.5 °C 恒温消化，支持内盘管低阻力伴热与外置套管不停罐检修双模式切换。',
    },
    keySpecs: [
      {
        label: { en: 'Max Loop Wall Temp', zh: '热媒供水上限' },
        value: { en: '≤ 58 °C (prevents protein baking/fouling on pipe)', zh: '≤ 58 °C（严防局部高温导致污泥蛋白结垢丧失传热）' },
      },
    ],
    commonPitfall: {
      en: 'High-solids (>85 kg VS/m³ or >10% TS) slurries foul internal coils — switch to external tube-in-tube sludge heat exchanger for easy cleaning.',
      zh: '高固含量浆料 (VS > 85 kg/m³ 或 TS > 10%) 极易在内盘管外壁结垢，应切换为罐外套管式污泥换热器。',
    },
    getExplodeOffset: () => [0, 0.55, 0],
  },
  {
    id: 'feed-manifold',
    index: 6,
    code: 'AD-06',
    name: {
      en: 'Progressive Cavity Feed Pump, Submerged Inlet & Local PLC Panel',
      zh: '螺杆进料泵组、液封进料管与现场 PLC/沼气分析柜',
    },
    colorHex: CAD_PALETTE.beltFoodBlue,
    materialSpec: {
      en: 'Cast Iron / 316L Rotor-Stator PC Pump + Stone Trap + Local SCADA / CH₄ Gas Analyzer HMI Pedestal',
      zh: '316L 转子单螺杆容积泵 + 除石器 + 现场防爆 PLC 触控终端（实时显示产气量与甲烷占比）',
    },
    functionSummary: {
      en: 'Meters raw organic slurry below liquid level on the upstream side to prevent air ingress and short-circuiting, with operator gas monitoring at grade.',
      zh: '按配比流量将均质有机浆料注入液面以下天然液封杜绝氧气窜入，并在检修区配套现场 HMI 监测甲烷与日产气量。',
    },
    keySpecs: [
      {
        label: { en: 'Coupling Datum', zh: '进料法兰标高' },
        value: { en: '0.90 m centerline (standard plant datum)', zh: '0.90 m 标准中心标高' },
      },
    ],
    commonPitfall: {
      en: 'Always place inlet & outlet >= 150° apart circumferentially to prevent fresh feed short-circuiting directly to the effluent pipe.',
      zh: '进料口与溢流排料口在圆周方向须错开 ≥ 150° 并设导流挡板，严防新鲜物料短流直排。',
    },
    getExplodeOffset: (flowSign) => [-flowSign * 0.65, 0, 0],
  },
  {
    id: 'effluent-gas-skid',
    index: 7,
    code: 'AD-07',
    name: {
      en: 'Digestate Syphon Weir & Biogas Condensate Skid',
      zh: 'U型虹吸沼液溢流器与沼气凝水脱硫撬块',
    },
    colorHex: CAD_PALETTE.biogasEmerald,
    materialSpec: {
      en: 'AISI 316L Vented Syphon Overflow + Condensate Knock-Out Pot & Flame Arrester',
      zh: 'AISI 316L 防破封虹吸溢流立管 + 沼气气水分离罐与阻火器安全撬块',
    },
    functionSummary: {
      en: 'Maintains constant liquid level via hydraulic seal leg while drying raw biogas exiting on the downstream side.',
      zh: '通过水封压差自动恒定罐内工作液位排出熟化沼液，并对顶出湿沼气进行冷凝除水与阻火保护。',
    },
    keySpecs: [
      {
        label: { en: 'Water Seal Head', zh: '虹吸水封高度' },
        value: { en: '≥ 650 mm hydraulic seal (> 2× max dome pressure)', zh: '≥ 650 mm 有效水封柱（高于最大运行气压 2 倍以上）' },
      },
    ],
    commonPitfall: {
      en: 'Unheated outdoor syphon legs and biogas condensate traps freeze solid in winter — heat-trace all external seal pots.',
      zh: '室外溢流水封管与沼气凝水器冬季极易结冰憋压顶破膜顶，室外管段必须配电伴热保温。',
    },
    getExplodeOffset: (flowSign) => [flowSign * 0.65, 0, 0],
  },
  {
    id: 'membrane-dome',
    index: 8,
    code: 'AD-08',
    name: {
      en: 'Double-Membrane Gas Dome, Support Air Blower & PRV Relief',
      zh: '双膜柔性储气穹顶、稳压鼓风机与正负压安全阀',
    },
    colorHex: CAD_PALETTE.guardPolycarb,
    materialSpec: {
      en: 'PVDF-Coated Polyester Outer Membrane + Inner Gas Cushion + Curb-Mounted Support Air Blower & ATEX PRV',
      zh: 'PVDF 涂覆外抗风膜 + 柔性储气内膜 + 罐顶夹层恒压鼓风机与 ATEX 正负压机械呼吸阀',
    },
    functionSummary: {
      en: 'Buffers hourly biogas fluctuations for steady CHP feed while constant air-blower pressurization supports the outer dome against wind and snow loads.',
      zh: '夹层恒压风机支撑外膜抗风雪，内膜随产气量自由升降缓冲储气，超压/抽负压时机械安全阀瞬时保护。',
    },
    keySpecs: [
      {
        label: { en: 'ATEX Zone Rating', zh: '防爆分区要求' },
        value: { en: 'ATEX Zone 1 (near PRV vent) / Zone 2 perimeter', zh: '呼吸阀周边 ATEX 1 区防爆，仪器仪表须本安 Ex ia' },
      },
    ],
    commonPitfall: {
      en: 'Power outage on the outer air-support blower lets wind whip the outer membrane — specify UPS or mechanical center-post net support.',
      zh: '外膜稳压鼓风机断电会导致大风拍击撕裂膜材，须配置停电备用电源与中心防坠托网。',
    },
    getExplodeOffset: () => [0, 1.35, 0],
  },
];
