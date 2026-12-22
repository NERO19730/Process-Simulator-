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
      en: 'Gas-tight anaerobic reactor vessel rendered via parametric LatheGeometry thetaLength + solid radial Cap Meshes to reveal true wall thickness without hollow paper artifacts.',
      zh: '全气密厌氧反应容器；采用参数化 thetaLength 与实心径向壁厚封板 (Cap Mesh) 呈现真实保温壁厚结构。',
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
      en: 'Top-Entry Dual-Stage Hydrofoil Paddle Agitator',
      zh: '顶入式双层宽叶低剪切水翼搅拌器',
    },
    colorHex: CAD_PALETTE.copperHeat,
    materialSpec: {
      en: 'AISI 316L Hollow Shaft + Dual-Stage Pitched Hydrofoil Blades + Hydraulic Water-Trap Seal',
      zh: 'AISI 316L 厚壁空心主轴 + 双层大倾角推进/破渣桨叶 + 液封水封防漏气轴承座',
    },
    functionSummary: {
      en: 'Maintains thermal & substrate homogeneity and sweeps surface scum downward without shearing syntrophic methanogenic granules.',
      zh: '低速高扭矩柔和循环全罐泥水并打散表层浮渣，避免高剪切破坏产甲烷共养菌团。',
    },
    keySpecs: [
      {
        label: { en: 'Mixing Power Density', zh: '单位容积搅拌比功率' },
        value: { en: '5–8 W/m³ VFD intermittent/continuous', zh: '5–8 W/m³ 变频连续/间歇可调运行' },
      },
    ],
    commonPitfall: {
      en: 'Submersible motor mixers require lowering liquid level or crane wet-winch extraction for seal maintenance; top-entry drives keep gearbox & motor outside the gas zone.',
      zh: '潜水搅拌机检修机封时往往需降液位或复杂湿式起吊；中小型罐优选顶置/侧置外置减速机结构。',
    },
    getExplodeOffset: () => [0, 1.05, 0],
  },
  {
    id: 'heating-coil',
    index: 5,
    code: 'AD-05',
    name: {
      en: 'Internal Perimeter Hot-Water Heating Coil',
      zh: '内壁环向热水伴热盘管换热器',
    },
    colorHex: CAD_PALETTE.crimsonSeal,
    materialSpec: {
      en: 'DN65 AISI 316L Helical Pipe Loops Mounted on Stand-Off Brackets (CHP Jacket Water 55/45 °C)',
      zh: 'DN65 AISI 316L 离壁支撑螺旋换热盘管（利用热电联产余热 55/45 °C 低温差循环）',
    },
    functionSummary: {
      en: 'Transfers CHP waste heat gently into the agitated slurry ring to maintain ±0.5 °C mesophilic or thermophilic stability.',
      zh: '均匀利用沼气发电机缸套水余热维持全罐 ±0.5 °C 恒温消化，低温差防管壁污泥结焦。',
    },
    keySpecs: [
      {
        label: { en: 'Max Loop Wall Temp', zh: '热媒供水上限' },
        value: { en: '≤ 58 °C (prevents protein baking/fouling on pipe)', zh: '≤ 58 °C（严防局部高温导致污泥蛋白结垢丧失传热）' },
      },
    ],
    commonPitfall: {
      en: 'High-solids (>10% TS) slurries foul internal coils — switch to external tube-in-tube sludge heat exchanger above 10% TS.',
      zh: '进料含固率 TS > 10% 时内盘管易挂泥降低传热系数，高固工况应改用罐外套管式污泥换热器。',
    },
    getExplodeOffset: () => [0, 0.55, 0],
  },
  {
    id: 'feed-manifold',
    index: 6,
    code: 'AD-06',
    name: {
      en: 'Progressive Cavity Feed Pump & Submerged Inlet Pipe',
      zh: '螺杆进料泵组与液封潜没进料管',
    },
    colorHex: CAD_PALETTE.beltFoodBlue,
    materialSpec: {
      en: 'Cast Iron / 316L Rotor-Stator PC Pump + Pneumatic Knife Gate Valve + Stone Trap',
      zh: '316L 转子单螺杆容积泵 + 重物除石器 + 气动刀闸阀与液下斜切进料管',
    },
    functionSummary: {
      en: 'Meters raw organic slurry below liquid level on the upstream side (-flowSign) to prevent air ingress and short-circuiting.',
      zh: '按配比流量将均质有机浆料注入液面以下主循环区，天然液封杜绝氧气窜入气相空间。',
    },
    keySpecs: [
      {
        label: { en: 'Coupling Datum', zh: '进料法兰标高' },
        value: { en: '0.90 m centerline (1u = 1m standard)', zh: '0.90 m 标准中心标高' },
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
      en: 'Maintains constant liquid level via hydraulic seal leg while drying raw biogas Exiting on the downstream side (+flowSign).',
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
      en: 'Double-Membrane Biogas Holder Dome & PRV Relief',
      zh: '双膜柔性储气穹顶与正负压安全呼吸阀',
    },
    colorHex: CAD_PALETTE.guardPolycarb,
    materialSpec: {
      en: 'UV/CH₄-Resistant PVDF-Coated Polyester Outer Weather Membrane + Inner Flexible Gas Cushion + ATEX PRV',
      zh: 'PVDF 双面涂覆高强聚酯外抗风膜 + 内置柔性沼气储气内膜 + ATEX 正负压机械呼吸安全阀',
    },
    functionSummary: {
      en: 'Buffers hourly biogas production fluctuations for steady CHP engine feed while resisting wind/snow loads via constant air-blower pressurization.',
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
