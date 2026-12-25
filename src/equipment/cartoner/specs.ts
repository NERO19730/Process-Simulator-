import type { SubassemblySpec } from '../../core/types';

export const CARTONER_SPECS: readonly SubassemblySpec[] = [
  {
    id: 'frame-cabinet',
    index: 1,
    code: 'HC-01',
    name: {
      en: 'Balcony Stainless Frame & Drive Spine',
      zh: '阳台式不锈钢机架与后置传动脊梁',
    },
    colorHex: '#64748B',
    materialSpec: {
      en: 'AISI 304 Welded Balcony Frame + IP54/65 Rear Electrical & Servo Cabinet',
      zh: 'AISI 304 阳台式焊接机架 + IP54/65 后置伺服电控柜',
    },
    functionSummary: {
      en: 'Separates the clean product-handling corridor in front from motors, camboxes, and wiring sealed behind the rear vertical bulkhead.',
      zh: '采用前区洁净包装通道与后区动力电气完全隔离的阳台式布局，便于清场检查与安全检修。',
    },
    keySpecs: [
      { label: { en: 'Footprint (L×W)', zh: '占地尺寸 (长×宽)' }, value: { en: '4.40 × 1.56 m', zh: '4.40 × 1.56 m' } },
      { label: { en: 'Deck Elevation', zh: '输送基准高' }, value: { en: '900 mm standard', zh: '900 mm 标准高度' } },
      { label: { en: 'Service Access', zh: '后门检修净空' }, value: { en: '≥ 0.94 m (IEC 60204-1)', zh: '≥ 0.94 m (IEC 60204-1)' } },
    ],
    commonPitfall: {
      en: 'Cramped rear aisles prevent timely servo belt inspection and hot-melt filter replacement.',
      zh: '后置检修通道过窄会影响同步带检查与热熔胶过滤网更换。',
    },
    getExplodeOffset: () => [0, 0, -0.38],
  },
  {
    id: 'infeed-conveyor',
    index: 2,
    code: 'HC-02',
    name: {
      en: 'Flighted Product Bucket Infeed Chain',
      zh: '分格料斗式物料进料链条',
    },
    colorHex: '#2563EB',
    materialSpec: {
      en: 'Quick-Change Delrin/POM Buckets on Stainless Roller Chain',
      zh: '免工具快换 POM 分格料斗 + 不锈钢滚子链',
    },
    functionSummary: {
      en: 'Indexes incoming wrapped packs, blisters, or trays in exact phase with the parallel carton carrier flights ahead of the loading zone.',
      zh: '将上游来料按节距整齐分格输送，并与前侧彩盒主链严格同步进入推料装载工位。',
    },
    keySpecs: [
      { label: { en: 'Pitch Sync', zh: '节距同步' }, value: { en: '1:1 electronic cam ratio', zh: '1:1 电子凸轮相位锁定' } },
      { label: { en: 'Product Presence', zh: '缺料联锁' }, value: { en: 'No-product / no-carton sensor', zh: '无料不开盒光电联锁' } },
    ],
    commonPitfall: {
      en: 'Incorrect bucket clearance drags fragile pouches backward during cross-insertion stroke.',
      zh: '料斗间隙过紧或毛刺会在侧推入盒时刮擦或拖偏内包装袋。',
    },
    getExplodeOffset: (flowSign) => [-0.45 * flowSign, 0.08, -0.18],
  },
  {
    id: 'carton-magazine',
    index: 3,
    code: 'HC-03',
    name: {
      en: 'Inclined Pre-Glued Carton Magazine',
      zh: '倾斜式预糊彩盒坯料仓',
    },
    colorHex: '#0EA5E9',
    materialSpec: {
      en: 'Hard-Anodized Guide Rails + Stainless Rear Pusher Weight',
      zh: '硬质氧化调宽导轨 + 不锈钢配重推进板',
    },
    functionSummary: {
      en: 'Stores flat die-cut, pre-glued carton blanks at an ergonomic reload angle with low-level warning sensors for continuous feeding.',
      zh: '以人体工学倾角储存预糊扁平彩盒坯料，配缺盒预警传感器支持不停机连续补料。',
    },
    keySpecs: [
      { label: { en: 'Capacity', zh: '标准容盒量' }, value: { en: '250 – 1,200 blanks', zh: '250 – 1,200 枚坯料' } },
      { label: { en: 'Changeover', zh: '规格调宽' }, value: { en: 'Crank-screw scales + pins', zh: '丝杠刻度表 + 定位销' } },
    ],
    commonPitfall: {
      en: 'Warped or overly tight carton bundles stall the leading pick face and trigger misfed erector cycles.',
      zh: '彩盒受潮翘曲或压板过紧会导致取盒吸盘滑脱及开盒失败。',
    },
    getExplodeOffset: (flowSign) => [-0.36 * flowSign, 0.22, 0.36],
  },
  {
    id: 'rotary-erector',
    index: 4,
    code: 'HC-04',
    name: {
      en: '3-Arm Rotary Vacuum Carton Erector',
      zh: '三臂旋转真空开盒转盘',
    },
    colorHex: '#38BDF8',
    materialSpec: {
      en: 'Servo-Indexed Aluminum Turret + Dual Silicone Vacuum Cups per Arm',
      zh: '伺服分度轻质转盘 + 双联食品级硅胶吸盘',
    },
    functionSummary: {
      en: 'Extracts individual flat blanks from the magazine, pre-breaks creases against a fixed blade, and drops square open cartons cleanly between carrier lugs.',
      zh: '从料仓连续吸附坯料，经折痕预破机构撑开成方正中空盒体后精确投入主输送夹持链槽中。',
    },
    keySpecs: [
      { label: { en: 'Arm Count', zh: '开盒臂数' }, value: { en: '3-head planetary rotary', zh: '3 臂行星旋转吸盒' } },
      { label: { en: 'Opening Assist', zh: '预开辅助' }, value: { en: 'Static breaker bar + venturi', zh: '固定破折刀 + 真空发生器' } },
    ],
    commonPitfall: {
      en: 'Insufficient pre-break stiffness on recycled board causes diamond-skewed cartons that jam the pusher head.',
      zh: '环保再生纸板挺度偏差未调好预折时，易呈菱形偏斜引发卡料。',
    },
    getExplodeOffset: (flowSign) => [-0.24 * flowSign, 0.14, 0.28],
  },
  {
    id: 'insertion-pusher',
    index: 5,
    code: 'HC-05',
    name: {
      en: 'Barrel-Cam / Servo Insertion Pusher',
      zh: '桶形凸轮/伺服侧向推料入盒机构',
    },
    colorHex: '#D97706',
    materialSpec: {
      en: 'Hardened Guide Shafts + Quick-Release POM Pusher Heads',
      zh: '淬火导向轴 + 快拆高分子推料头',
    },
    functionSummary: {
      en: 'Slides primary products smoothly across the loading bridge into moving or indexed open cartons, with optional overhead leaflet insertion.',
      zh: '通过连续跟踪或间歇往复推杆，将物料平稳推入敞口彩盒内，并可选配同步折页说明书插入模块。',
    },
    keySpecs: [
      { label: { en: 'Motion Modes', zh: '推料模式' }, value: { en: 'Continuous Cam / Intermittent', zh: '连续凸轮跟踪 / 间歇伺服' } },
      { label: { en: 'Overload Guard', zh: '过载保护' }, value: { en: 'Torque-limiting jam clutch', zh: '机械/伺服堵料过载离合' } },
    ],
    commonPitfall: {
      en: 'Excess pusher velocity tips tall narrow products sideways before entering the carton funnel.',
      zh: '推料速度过快会导致窄高物料在入盒导槽内倾倒卡滞。',
    },
    getExplodeOffset: () => [0, 0.26, -0.28],
  },
  {
    id: 'closure-unit',
    index: 6,
    code: 'HC-06',
    name: {
      en: 'Flap Folding Plows & Closure Unit',
      zh: '端盖折页导板与封盒执行单元',
    },
    colorHex: '#EA580C',
    materialSpec: {
      en: 'Polished Stainless Plows + Hot-Melt Applicator or Tuck-In Star Wheels',
      zh: '抛光不锈钢折翼犁板 + 热熔胶喷枪 / 机械插舌轮组',
    },
    functionSummary: {
      en: 'Folds dust and end flaps progressively and seals both carton ends using either precision hot-melt glue beads or glue-free tuck-in locking.',
      zh: '沿运行方向依次折弯防尘翼与大小盖，并选用精密热熔胶喷涂或免胶机械插舌方式完成双端封盒。',
    },
    keySpecs: [
      { label: { en: 'Closure Options', zh: '封盒架构' }, value: { en: 'Hot-Melt / Tuck-In Flaps', zh: '热熔胶封盒 / 机械插舌' } },
      { label: { en: 'Glue Control', zh: '喷胶精度' }, value: { en: 'PID bead timing (0.2–2.0 g)', zh: 'PID 定量断胶 (0.2–2.0 g)' } },
    ],
    commonPitfall: {
      en: 'Misaligned dust-flap tuck timing tears carton ears at high continuous line speeds.',
      zh: '高速连续运行下防尘翼折角时序偏差易造成盒盖撕裂或鼓包。',
    },
    getExplodeOffset: (flowSign) => [0.22 * flowSign, 0.3, 0.18],
  },
  {
    id: 'discharge-conveyor',
    index: 7,
    code: 'HC-07',
    name: {
      en: 'Side Compression Belts & Carton Outfeed',
      zh: '双侧夹持保压带与成品出盒输送',
    },
    colorHex: '#10B981',
    materialSpec: {
      en: 'Spring-Loaded PU Compression Belts + Check-Reject Gate Ready',
      zh: '弹簧恒压 PU 侧夹带 + 预留剔废口接口',
    },
    functionSummary: {
      en: 'Maintains gentle lateral pressure during hot-melt curing or tuck stabilization before releasing finished cartons at the 0.90 m deck height.',
      zh: '在热熔胶固化或插舌定型期间提供平稳侧向夹持力，最终按 0.90 m 标准基准面平整输出。',
    },
    keySpecs: [
      { label: { en: 'Exit Elevation', zh: '出盒高度' }, value: { en: '900 mm standard', zh: '900 mm 标准产线高度' } },
      { label: { en: 'Compression', zh: '保压长度' }, value: { en: '1.08 m dual-belt zone', zh: '1.08 m 双侧保压定型区' } },
    ],
    commonPitfall: {
      en: 'Insufficient compression time on glossy coated board causes popped flaps immediately after discharge.',
      zh: '覆膜彩盒保压时间不足会导致出盒后热熔胶弹开。',
    },
    getExplodeOffset: (flowSign) => [0.5 * flowSign, 0.08, 0.16],
  },
  {
    id: 'hmi-arm',
    index: 8,
    code: 'HC-08',
    name: {
      en: 'Gull-Wing Guarding, HMI & Andon',
      zh: '上翻安全防护罩、旋转 HMI 与安灯',
    },
    colorHex: '#0F172A',
    materialSpec: {
      en: 'Gas-Strut Polycarbonate Canopy + IP65 Stainless Swivel Console',
      zh: '气弹簧透明聚碳酸酯上翻门 + IP65 不锈钢悬臂屏',
    },
    functionSummary: {
      en: 'Provides unobstructed line visibility across the erector, pusher, and closure zone with quick upward access for clearing jams or format changeovers.',
      zh: '保持开盒、推料、封盒全流程高透视度，支持一键上翻快速清障与规格切换。',
    },
    keySpecs: [
      { label: { en: 'Interlocks', zh: '安全联锁' }, value: { en: 'PLd / Cat 3 RFID switches', zh: 'PLd / Cat 3 非接触安全锁' } },
      { label: { en: 'HMI Height', zh: '操作高度' }, value: { en: '1.48 m ergonomic view', zh: '1.48 m 人体工学视线高' } },
    ],
    commonPitfall: {
      en: 'Low door opening stops hinder overhead leaflet magazine access and operator ergonomic reach.',
      zh: '防护罩上翻开启高度不足会干涉说明书加纸与清机作业。',
    },
    getExplodeOffset: (flowSign) => [0.24 * flowSign, 0.38, 0.44],
  },
];
