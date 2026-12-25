import type { SubassemblySpec } from '../../core/types';
import { CAD_PALETTE } from '../../primitives3d/materials';

/**
 * 8 Subassemblies for Slice #3 Automatic Top-Load / Side-Load Case Packer
 * All explode offsets strictly satisfy y >= 0 (Guardrail #7) and mirror via flowSign (Guardrail #3).
 */
export const CASE_PACKER_SPECS: readonly SubassemblySpec[] = [
  {
    id: 'portal-frame',
    index: 1,
    code: 'CP-01',
    name: {
      en: 'Heavy Tubular Portal Frame & Motion Cabinet',
      zh: '重载门架式方管机架与运动控制柜',
    },
    colorHex: CAD_PALETTE.frameSteel,
    materialSpec: {
      en: 'AISI 304 Welded Square Tube Frame (100×100×4 mm) + IP54 Servo Cabinet',
      zh: 'AISI 304 满焊不锈钢重载门式框架 (100×100×4 mm) + IP54 多轴运动控制电柜',
    },
    functionSummary: {
      en: 'Provides rigid vibration-free portal support for high-G overhead gantry or horizontal side-pusher deceleration while maintaining the 0.90 m line elevation.',
      zh: '承受高速抓放龙门或侧推滑台高加速度冲击反力，确保长周期真空吸盘与开箱工位零偏移。',
    },
    keySpecs: [
      {
        label: { en: 'Standard Line Height', zh: '进出箱标高' },
        value: { en: '900 mm ± 40 mm leveling pads', zh: '900 mm ± 40 mm 标准包装产线标高' },
      },
    ],
    commonPitfall: {
      en: 'Lightweight bolted aluminum extrusion frames loosen under 2G pick-and-place cycles — insist on welded tubular steel portals above 12 cases/min.',
      zh: '12 箱/分以上高频抓放工况严禁使用轻型铝型材拼接机架，必须采用焊接刚性门架防共振松动。',
    },
    getExplodeOffset: () => [0, 0, 0],
  },
  {
    id: 'collation-infeed',
    index: 2,
    code: 'CP-02',
    name: {
      en: 'Smart Belt Infeed & C×R×L Dynamic Collation Pocket',
      zh: '伺服差速理料带与 C×R×L 动态编组工位',
    },
    colorHex: CAD_PALETTE.productPack,
    materialSpec: {
      en: 'Modular Low-Friction Acetal Belting + Servo Lane Divider / Layer Stacker',
      zh: '模块化低摩擦聚甲醛平顶链带 + 伺服分道摆臂与多层堆叠升降台',
    },
    functionSummary: {
      en: 'Accumulates single-file incoming packs from upstream HFFS into a tight C×R×L 3D matrix without crushing flexible pillow bags.',
      zh: '将上游单列输入的枕式包装袋自动分道、止挡与叠层，整列为严整的 C×R×L 三维待装阵列。',
    },
    keySpecs: [
      {
        label: { en: 'Matrix Range', zh: '阵列自由度' },
        value: { en: '1–5 Cols × 1–4 Rows × 1–4 Layers recipe-driven', zh: '1–5 列 × 1–4 排 × 1–4 层 HMI 配方直调' },
      },
    ],
    commonPitfall: {
      en: 'Air-filled pillow bags compress variably when pushed end-to-end — add top conditioning press roller before collation.',
      zh: '充气膨化枕式袋在挤推编组时弹性变形大，进理料区前须加装顶部匀压整形带排匀袋型。',
    },
    getExplodeOffset: (flowSign) => [-flowSign * 0.48, 0, 0],
  },
  {
    id: 'blank-magazine',
    index: 3,
    code: 'CP-03',
    name: {
      en: 'Inclined RSC Carton Magazine & Dual-Cup Vacuum Erector',
      zh: '倾斜式瓦楞纸板库与双吸盘旋转开箱臂',
    },
    colorHex: CAD_PALETTE.cartonKraft,
    materialSpec: {
      en: 'Powered Belt Blank Feeder + T-Bar Dual-Cup Venturi Vacuum Opener (Positive Opposing Suction)',
      zh: '动力托带式纸坯料库 + T 型双吸盘真空破拱开箱臂（兼容再生高翘曲瓦楞板）',
    },
    functionSummary: {
      en: 'Picks flat die-cut RSC blanks with a dual-cup vacuum arm, squares the four walls positively, and tucks bottom flaps ready for top or side loading.',
      zh: '双吸盘开箱臂从倾斜料库逐张吸取扁平 RSC 纸箱坯，强制拉方成型并预折封底（或侧卧定位待推料）。',
    },
    keySpecs: [
      {
        label: { en: 'Magazine Capacity', zh: '纸坯存储容量' },
        value: { en: '150–220 B/C-flute blanks (walk-in reload while running)', zh: '150–220 张 B/C 楞纸坯（支持不停机随时补料）' },
      },
    ],
    commonPitfall: {
      en: 'High-recycled-content cartons warp in humid plants and jam single-side vacuum erectors — specify opposing dual-frame positive opening.',
      zh: '高比例再生纸箱在潮湿车间易受潮翘曲粘连，单侧吸盘极易开箱失败，必须选用双侧对吸强制开箱。',
    },
    getExplodeOffset: () => [0, 0.28, -0.44],
  },
  {
    id: 'loading-actuator',
    index: 4,
    code: 'CP-04',
    name: {
      en: 'Configurable Loader (Top-Load Gantry / Side-Load Pusher)',
      zh: '可切换装箱执行机构（顶装真空龙门 / 侧推伺服滑台）',
    },
    colorHex: CAD_PALETTE.copperHeat,
    materialSpec: {
      en: 'Carbon-Fiber / Anodized Tooling Plate + Multi-Zone Bellows Suction Cups or Servo Pusher Horn',
      zh: '轻量化阳极氧化铝吸盘阵板（顶装）或镜面不锈钢导流喇叭口配伺服推板（侧装）',
    },
    functionSummary: {
      en: 'Switches architecture between Top-Load (vertical pick-and-drop for flexible bags/trays) and Side-Load (horizontal gentle push for rigid cartons).',
      zh: '顶装模式通过双轴插补吸取整层/整摞软袋垂直落箱；侧装模式经喇叭口水平将规则硬盒推入侧卧纸箱。',
    },
    keySpecs: [
      {
        label: { en: 'Motion Profile', zh: '轨迹平滑算法' },
        value: { en: '5th-order polynomial S-curve cam (jerk-limited)', zh: '五次多项式无冲击 S 曲线电子凸轮轨迹' },
      },
    ],
    commonPitfall: {
      en: 'Porous kraft pouches or heavy jars leak vacuum during fast gantry swings — switch to mechanical gripper fingers or bottom shuttle plate.',
      zh: '透气纸袋或重瓶在高速横移时易漏真空脱落，选型须做真品抽真空拉脱试验或改用机械托底夹具。',
    },
    getExplodeOffset: () => [0, 0.52, 0.14],
  },
  {
    id: 'flap-folder-sealer',
    index: 5,
    code: 'CP-05',
    name: {
      en: 'Flap Kicker, Side Traction Belts & Tape / Hot-Melt Sealer',
      zh: '折盖打钩、夹持驱动带与胶带/热熔胶封箱系统',
    },
    colorHex: CAD_PALETTE.crimsonSeal,
    materialSpec: {
      en: 'Twin Side-Drive Belts + Animated Kicker Arm + Plow Rails + OPP Tape Head OR Nordson Hot-Melt Melter & Nozzles',
      zh: '双侧夹箱牵引带 + 同步短翼打盖臂 + 长翼折盖导杆 + 50/75 mm 胶带头 或 Nordson 热熔胶机与双喷嘴压合机构',
    },
    functionSummary: {
      en: 'Positive side-drive belts square the case while the kicker arm & plow bars fold minor/major flaps before sealing with OPP tape or heated EVA glue.',
      zh: '双侧皮带稳固夹持纸箱推进，打盖臂与螺旋导杆依次折合短/长摇盖，切换压敏胶带封口或热熔胶喷涂压合。',
    },
    keySpecs: [
      {
        label: { en: 'Sealing Options', zh: '封合方式' },
        value: { en: 'OPP Tape OR Hot-Melt EVA Adhesive (+1.4 kW melter)', zh: 'OPP 压敏胶带 或 热熔胶喷胶压合（含 +1.4 kW 熔胶机）' },
      },
    ],
    commonPitfall: {
      en: 'Under-filled cases or cold/wet frozen-food rooms weaken OPP tape adhesion — switch to hot-melt EVA glue for reliable fiber-tear seals.',
      zh: '冷链潮湿环境或软袋不满箱顶空工况下 OPP 胶带易脱胶塌盖，推荐切换热熔胶实现强撕裂封合。',
    },
    getExplodeOffset: (flowSign) => [flowSign * 0.22, 0.34, 0],
  },
  {
    id: 'case-discharge',
    index: 6,
    code: 'CP-06',
    name: {
      en: 'Powered Stainless Roller Case Discharge Conveyor',
      zh: '不锈钢动力滚筒成品箱出料输送线',
    },
    colorHex: CAD_PALETTE.beltFoodBlue,
    materialSpec: {
      en: 'Ø50 mm AISI 304 Poly-V Driven Rollers + Full-Case Photoelectric Accumulation Sensor',
      zh: 'Ø50 mm AISI 304 多楔带驱动滚筒 + 满箱光电积放传感器',
    },
    functionSummary: {
      en: 'Conveys sealed master cartons smoothly at 0.90 m elevation toward downstream case checkweigher, ink-jet coder, and palletizer.',
      zh: '将封合完毕的成品外箱平稳输出至下游整箱检重秤、喷码贴标机及码垛工位。',
    },
    keySpecs: [
      {
        label: { en: 'Port Media', zh: '标准输出介质' },
        value: { en: 'Sealed Master Carton @ 900 mm discharge elevation', zh: '已封口成品外箱（900 mm 标准输送标高）' },
      },
    ],
    commonPitfall: {
      en: 'Small footprint cases (<180 mm length) pitch between wide-spaced rollers — verify roller pitch <= 1/3 of minimum case length.',
      zh: '短尺寸小外箱通过大间距滚筒会颠簸卡滞，务必保证滚筒中心距 ≤ 最小箱长的 1/3（至少 3 根滚筒同时托底）。',
    },
    getExplodeOffset: (flowSign) => [flowSign * 0.5, 0, 0],
  },
  {
    id: 'safety-enclosure',
    index: 7,
    code: 'CP-07',
    name: {
      en: 'Full-Height Interlocked Polycarbonate Safety Doors',
      zh: '全高联锁透明聚碳酸酯防护门围栏',
    },
    colorHex: CAD_PALETTE.guardPolycarb,
    materialSpec: {
      en: '6 mm Framed Lexan Doors + Trapped-Key / Solenoid Guard Locking (ISO 14119)',
      zh: '6 mm 铝合金/不锈钢包边透明防撞门 + 带电磁锁紧的安全门开关（停稳前防误开）',
    },
    functionSummary: {
      en: 'Prevents operator entry during gantry coast-down while offering full visibility of blank magazine level and flap folding.',
      zh: '配备电磁保持联锁，确保龙门轴完全制动停稳后方可解锁开门，兼顾全向调机视野。',
    },
    keySpecs: [
      {
        label: { en: 'Guard Locking', zh: '安全锁定机制' },
        value: { en: 'Solenoid locked until all servo axes = 0 rpm (PLd/PLe)', zh: '伺服轴零速确认解锁 (PLd / PLe 安全等级)' },
      },
    ],
    commonPitfall: {
      en: 'Sliding doors save 700 mm of aisle width compared to hinged doors in tight end-of-line packaging halls.',
      zh: '线尾空间紧凑时应指明采用左右推拉平移防护门，比外开合页门节省约 700 mm 叉车通道宽度。',
    },
    getExplodeOffset: () => [0, 0.62, 0],
  },
  {
    id: 'hmi-beacon',
    index: 8,
    code: 'CP-08',
    name: {
      en: 'Swivel HMI Pendant & Low-Blank Andon Beacon',
      zh: '悬臂操作终端与缺纸箱/缺胶带声光预警塔',
    },
    colorHex: CAD_PALETTE.hmiSlate,
    materialSpec: {
      en: '15" Widescreen PackML Touch Panel + 4-Tier LED Stack Light & Buzzer',
      zh: '15 英寸宽屏工业触控屏 + 四色声光状态灯（含纸板库低料位黄色闪烁预警）',
    },
    functionSummary: {
      en: 'Displays 3D C×R×L pack pattern preview, servo home recovery wizard, and early low-carton / low-tape refill alerts.',
      zh: '图形化配置 C×R×L 码箱排列，并在纸坯余量不足 3 分钟或胶带即将用尽时提前声光预警。',
    },
    keySpecs: [
      {
        label: { en: 'Auto Recovery', zh: '一键清场复位' },
        value: { en: 'Guided safe home sequence without manual pushing', zh: '向导式伺服安全回零，无需人工推拉卡箱机构' },
      },
    ],
    commonPitfall: {
      en: 'Without a 3-minute early low-magazine amber warning, operators only notice empty blanks after upstream HFFS backs up and stops.',
      zh: '务必标配纸库低料位预警光电；若等到彻底断纸停机，会导致上游枕式包装机积包全线急停。',
    },
    getExplodeOffset: () => [0, 0.25, 0.36],
  },
];
