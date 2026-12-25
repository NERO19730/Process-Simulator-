import type { SubassemblySpec } from '../../core/types';

export const VFFS_BAGGER_SPECS: readonly SubassemblySpec[] = [
  {
    id: 'frame-cabinet',
    index: 1,
    code: 'VFFS-01',
    name: {
      en: 'Open Stainless Frame & Electrical Cabinet',
      zh: '开放式不锈钢机架与后置电控柜',
    },
    colorHex: '#64748B',
    materialSpec: {
      en: 'AISI 304 Brushed Box-Tube Frame + IP54/IP65 Rear Control Enclosure',
      zh: 'AISI 304 拉丝方管焊接机架 + IP54/IP65 后置密封电控柜',
    },
    functionSummary: {
      en: 'Supports the overhead dosing system, vertical forming assembly, and rear unwind reel while separating electrical drives behind the hygienic process zone.',
      zh: '承载顶部计量头、立式成型组件与后置放卷机构，并将伺服驱动与电气柜隔离在卫生包装区后侧。',
    },
    keySpecs: [
      { label: { en: 'Footprint (L×W)', zh: '占地尺寸 (长×宽)' }, value: { en: '2.60 × 1.44 m', zh: '2.60 × 1.44 m' } },
      { label: { en: 'Leveling Feet', zh: '调平地脚' }, value: { en: '6× hygienic M20 swivel pads', zh: '6× 卫生级 M20 万向调平脚' } },
      { label: { en: 'Cabinet Clearance', zh: '电控柜检修净空' }, value: { en: '≥ 0.95 m (IEC 60204-1)', zh: '≥ 0.95 m (IEC 60204-1)' } },
    ],
    commonPitfall: {
      en: 'Under-sizing the structural frame for overhead multihead weigher dynamic loads causes vibration noise on load cells.',
      zh: '机架刚性不足会将封刀冲击振动传递至上方多头组合秤传感器，导致称重波动。',
    },
    getExplodeOffset: () => [0, 0, -0.35],
  },
  {
    id: 'dosing-system',
    index: 2,
    code: 'VFFS-02',
    name: {
      en: 'Overhead Dosing Head (Multihead / Auger)',
      zh: '顶部计量充填系统（组合秤/螺杆）',
    },
    colorHex: '#0284C7',
    materialSpec: {
      en: 'AISI 304/316L Dimpled Product-Contact Hoppers & Sanitary Transition Chute',
      zh: 'AISI 304/316L 压花防粘接触料斗与卫生过渡锥筒',
    },
    functionSummary: {
      en: 'Delivers exact discrete doses directly into the hollow forming tube via either a 10-head combinatorial weigher or a servo-driven volumetric auger.',
      zh: '通过 10 斗多头组合秤或伺服螺杆定量机构，将精确剂量的物料垂直投入成型筒中。',
    },
    keySpecs: [
      { label: { en: 'Dosing Options', zh: '计量方式' }, value: { en: '10-Head Weigher / Servo Auger', zh: '10斗多头组合秤 / 伺服螺杆' } },
      { label: { en: 'Weight Range', zh: '单袋克重范围' }, value: { en: '20 – 2,000 g', zh: '20 – 2,000 g' } },
      { label: { en: 'Discharge Sync', zh: '下料相位同步' }, value: { en: 'Phase-locked to cross-seal open', zh: '与横封开刀相位闭环同步' } },
    ],
    commonPitfall: {
      en: 'Excessive product drop height traps air or fractures fragile snacks; keep the collection cone aligned coaxially with the forming tube.',
      zh: '落料高度过大易碎料或夹气，集料锥必须与成型筒保持严格同轴。',
    },
    getExplodeOffset: () => [0, 0.52, 0],
  },
  {
    id: 'film-unwind',
    index: 3,
    code: 'VFFS-03',
    name: {
      en: 'Rear Film Unwind, Splice Table & Dancers',
      zh: '后置放卷轴、接膜台与张力摆辊',
    },
    colorHex: '#38BDF8',
    materialSpec: {
      en: 'Air-Expanding Core Chuck (Ø76 mm), Hard-Anodized Guide Rollers',
      zh: 'Ø76 mm 气胀放卷轴与硬质阳极氧化导膜辊',
    },
    functionSummary: {
      en: 'Maintains uniform web tension and tracking alignment from the master film reel into the forming shoulder, with a clamp bar for fast reel splices.',
      zh: '保持主卷膜进入折膜成型肩过程中的恒定张力与纠偏精度，并配备接膜夹条以缩短换卷停机时间。',
    },
    keySpecs: [
      { label: { en: 'Max Roll Diameter', zh: '最大卷膜外径' }, value: { en: 'Ø400 mm (standard)', zh: 'Ø400 mm（标准）' } },
      { label: { en: 'Core Diameter', zh: '纸芯内径' }, value: { en: '76 mm (3 in) air shaft', zh: '76 mm (3 英寸) 气胀轴' } },
      { label: { en: 'Tracking Control', zh: '纠偏方式' }, value: { en: 'Motorized edge-shift + print eye', zh: '电动平移纠偏 + 光电色标跟踪' } },
    ],
    commonPitfall: {
      en: 'Incorrect threading order around the dancer roller introduces web wander and wrinkled vertical fin seals.',
      zh: '穿膜路径错误或张力摆辊卡滞会导致跑偏及纵封折皱。',
    },
    getExplodeOffset: (flowSign) => [-0.48 * flowSign, 0.14, 0],
  },
  {
    id: 'forming-collar',
    index: 4,
    code: 'VFFS-04',
    name: {
      en: 'Quick-Change Forming Shoulder & Tube',
      zh: '快拆折膜成型肩与空心成型筒',
    },
    colorHex: '#94A3B8',
    materialSpec: {
      en: 'PTFE-Coated or Mirror-Finished AISI 304 Forming Collar & Thin-Wall Tube',
      zh: 'PTFE 涂层或镜面抛光 AISI 304 成型肩与薄壁成型筒',
    },
    functionSummary: {
      en: 'Folds flat rollstock film seamlessly into a cylindrical sleeve around the central hollow product drop tube without tearing or creasing.',
      zh: '将平面卷膜平滑翻折成圆筒状膜套贴合于中空落料管外壁，确保无撕裂、无折痕成型。',
    },
    keySpecs: [
      { label: { en: 'Changeover', zh: '换型方式' }, value: { en: 'Tool-less clamp lever (< 3 min)', zh: '免工具快锁把手 (< 3 分钟)' } },
      { label: { en: 'Collar Angle', zh: '折肩倾角' }, value: { en: '28° – 35° low-friction geometry', zh: '28° – 35° 低摩擦过渡曲面' } },
      { label: { en: 'Bag Width Range', zh: '适配袋宽' }, value: { en: '80 – 320 mm flat width', zh: '80 – 320 mm 折平袋宽' } },
    ],
    commonPitfall: {
      en: 'Pairing a wide film roll with an undersized forming tube causes excessive overlap and jammed fin-seal edges.',
      zh: '膜宽与成型筒外径不匹配会导致背封搭接过宽或拉膜阻力剧增。',
    },
    getExplodeOffset: () => [0, 0.28, 0.24],
  },
  {
    id: 'pull-belts-fin-seal',
    index: 5,
    code: 'VFFS-05',
    name: {
      en: 'Dual Pull Belts & Vertical Fin-Seal Bar',
      zh: '双侧真空拉膜带与立式纵封加热条',
    },
    colorHex: '#EA580C',
    materialSpec: {
      en: 'High-Friction Perforated PU Belts & Heated Brass/Copper Sealing Bar',
      zh: '高摩擦打孔聚氨酯真空拉膜带与紫铜/黄铜加热纵封条',
    },
    functionSummary: {
      en: 'Advances film vertically in precise bag-length increments while pressing and heat-sealing the continuous longitudinal back seam.',
      zh: '按设定袋长精确向下牵引膜筒，并同步加压热合纵向背封接缝。',
    },
    keySpecs: [
      { label: { en: 'Drive Architecture', zh: '驱动架构' }, value: { en: 'Twin servo belts (vacuum-assist)', zh: '双伺服真空辅助拉膜带' } },
      { label: { en: 'Fin-Seal Temp', zh: '纵封温控' }, value: { en: 'PID 80 – 220 °C closed-loop', zh: 'PID 80 – 220 °C 闭环控温' } },
      { label: { en: 'Length Accuracy', zh: '袋长精度' }, value: { en: '±0.5 mm (print-mark mode)', zh: '±0.5 mm（色标定长模式）' } },
    ],
    commonPitfall: {
      en: 'Uneven belt pressure twists the film tube sideways, shifting the fin seam off-center.',
      zh: '左右拉膜带压力不均会导致膜筒扭转，背封线歪斜。',
    },
    getExplodeOffset: (flowSign) => [0.18 * flowSign, 0.12, 0.3],
  },
  {
    id: 'cross-seal-jaws',
    index: 6,
    code: 'VFFS-06',
    name: {
      en: 'Servo Cross-Seal Jaws & Cut-Off Knife',
      zh: '伺服横封刀座与锯齿切刀组件',
    },
    colorHex: '#DC2626',
    materialSpec: {
      en: 'Hardened Tool-Steel Serrated Knife + Dual Cartridge-Heated Jaws',
      zh: '淬火工具钢锯齿切刀 + 双加热棒温控横封钳口',
    },
    functionSummary: {
      en: 'Closes symmetrically to seal the top of the filled pouch and the bottom of the next pouch while severing the finished pack cleanly.',
      zh: '对称合模同时完成当前袋顶封与下一袋底封，并由内藏式切刀完成精确切断。',
    },
    keySpecs: [
      { label: { en: 'Max Cycle Rate', zh: '最高动作频率' }, value: { en: '160 cuts/min (intermittent)', zh: '160 次/分（间歇式）' } },
      { label: { en: 'Optional Gusset', zh: '折边选装' }, value: { en: 'Pneumatic side-gusset tuckers', zh: '气动插角折边压板' } },
      { label: { en: 'Knife Safety', zh: '切刀安全' }, value: { en: 'Recessed air-actuated blade', zh: '隐藏式气动防伤切刀' } },
    ],
    commonPitfall: {
      en: 'Closing cross-seal jaws while granular product is still falling causes seal contamination and leaking pouches.',
      zh: '物料尚未完全落袋即闭合横封刀会造成夹料封口不严和漏气。',
    },
    getExplodeOffset: (flowSign) => [0.24 * flowSign, 0.04, 0.34],
  },
  {
    id: 'discharge-conveyor',
    index: 7,
    code: 'VFFS-07',
    name: {
      en: 'Cleated Incline Takeaway Conveyor',
      zh: '带挡板爬坡成品袋出料输送机',
    },
    colorHex: '#2563EB',
    materialSpec: {
      en: 'FDA Blue Modular/Cleated PU Belt on AISI 304 Side-Frames',
      zh: 'FDA 蓝色食品级挡板 PU 带 + AISI 304 不锈钢侧板',
    },
    functionSummary: {
      en: 'Catches freshly severed pouches beneath the cross-seal jaws and elevates them cleanly to the standard 0.90 m horizontal discharge deck.',
      zh: '在横封刀正下方承接落袋，并以平滑爬坡段提升至 0.90 m 标准水平输送面输出。',
    },
    keySpecs: [
      { label: { en: 'Incline Angle', zh: '爬坡倾角' }, value: { en: '25.8° with horizontal exit nose', zh: '25.8° 含水平出料平段' } },
      { label: { en: 'Exit Elevation', zh: '出料基准高' }, value: { en: '900 mm standard line height', zh: '900 mm 标准产线对接高度' } },
      { label: { en: 'Sanitation', zh: '快拆清洁' }, value: { en: 'Tool-less belt slackening lever', zh: '免工具快松皮带张紧机构' } },
    ],
    commonPitfall: {
      en: 'Positioning the takeaway catch belt too far below the jaws flips upright block-bottom pouches onto their sides.',
      zh: '出料带接料点过高或过低均会导致块底自立袋倾倒错位。',
    },
    getExplodeOffset: (flowSign) => [0.48 * flowSign, 0.06, 0],
  },
  {
    id: 'hmi-arm',
    index: 8,
    code: 'VFFS-08',
    name: {
      en: 'Safety Guarding, Swivel HMI & Andon',
      zh: '联锁防护罩、旋转 HMI 与安灯柱',
    },
    colorHex: '#0F172A',
    materialSpec: {
      en: 'Clear Polycarbonate Interlocked Doors + IP65 Stainless Swivel Console',
      zh: '透明聚碳酸酯安全联锁门 + IP65 不锈钢悬臂触控屏',
    },
    functionSummary: {
      en: 'Protects operators from heated jaws and reciprocating mechanisms while keeping recipe, temperature, and live KPI readouts ergonomically visible.',
      zh: '隔离高温横封刀与往复运动机构，同时在操作面提供配方切换、温控与实时产能监控。',
    },
    keySpecs: [
      { label: { en: 'Safety Rating', zh: '安全联锁等级' }, value: { en: 'PLd / Cat 3 magnetic interlocks', zh: 'PLd / Cat 3 磁性安全门锁' } },
      { label: { en: 'HMI Elevation', zh: '操作屏中心高' }, value: { en: '1.48 m ergonomic sightline', zh: '1.48 m 人体工学视线高度' } },
      { label: { en: 'Status Beacon', zh: '状态指示' }, value: { en: '3-tier green/amber/red stack light', zh: '绿/黄/红三色安灯塔' } },
    ],
    commonPitfall: {
      en: 'Mounting the HMI arm too close to the film door blocks roll-hoist swing during frequent SKU changeovers.',
      zh: 'HMI 悬臂安装过近会干涉频繁换卷时的膜卷吊装通道。',
    },
    getExplodeOffset: (flowSign) => [0.28 * flowSign, 0.22, 0.44],
  },
];
