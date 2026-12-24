import type { SubassemblySpec } from '../../core/types';
import { CAD_PALETTE } from '../../primitives3d/materials';

/**
 * 9 Subassemblies for Slice #1 Horizontal Flow Wrapper (HFFS)
 * Matches Section 3.3 of Process-Simulator_Plan_v3.0.md:
 * - Functional colors match exact CAD Technical Illustration palette
 * - Every explode offset strictly satisfies y >= 0 (Guardrail #7)
 * - Infeed/Discharge explode vectors scale with flowSign (+1 / -1) (Guardrail #3)
 */
export const FLOW_WRAPPER_SPECS: readonly SubassemblySpec[] = [
  {
    id: 'frame-cabinet',
    index: 1,
    code: 'SUB-01',
    name: {
      en: 'Sanitary Cantilever Frame & Servo Cabinet',
      zh: '悬臂式卫生机架与多轴伺服电控柜',
    },
    colorHex: CAD_PALETTE.frameSteel,
    materialSpec: {
      en: 'AISI 304 Brushed Stainless Steel (Ra ≤ 0.8 μm), IP65 Sloped Top',
      zh: 'AISI 304 拉丝不锈钢箱体 (Ra ≤ 0.8 μm)，IP65 防积水斜顶设计',
    },
    functionSummary: {
      en: 'Isolates drive trains and multi-axis motion controller behind washdown bulkheads while supporting the 0.90 m sanitary product deck.',
      zh: '前悬臂工艺区与后置传动/伺服控制室物理隔离，保证 0.90 m 基准输送面碎屑直落易清扫。',
    },
    keySpecs: [
      {
        label: { en: 'Deck Elevation', zh: '输送带顶面标高' },
        value: { en: '900 mm ± 35 mm leveling feet', zh: '900 mm ± 35 mm 卫生可调地脚' },
      },
      {
        label: { en: 'Servo Axes', zh: '独立伺服轴数' },
        value: { en: '4-Axis Electronic Cam (Infeed / Unwind / Fin / Rotary Jaw)', zh: '4 轴电子凸轮同步（进料/放卷/纵封/横封）' },
      },
      {
        label: { en: 'Rear Service Aisle', zh: '后侧检修通道要求' },
        value: {
          en: '≥ 1000 mm clear behind 540 mm hinged doors (IEC 60204-1)',
          zh: '540 mm 对开门后预留 ≥ 1000 mm 电气检修净空 (IEC 60204-1)',
        },
      },
    ],
    commonPitfall: {
      en: 'Never push the rear servo cabinet flush against a wall — 540 mm door swing + 1.0 m IEC 60204-1 live-troubleshooting aisle is mandatory.',
      zh: '切勿将后置电控箱紧贴车间墙壁布置——必须预留 540 mm 开门半径与 ≥ 1.0 m 带电检修安全退步通道。',
    },
    getExplodeOffset: () => [0, 0, 0],
  },
  {
    id: 'infeed-conveyor',
    index: 2,
    code: 'SUB-02',
    name: {
      en: 'Lug Chain / Smart Belt Metering Infeed',
      zh: '推杆链条 / 智能皮带同步进料输送线',
    },
    colorHex: CAD_PALETTE.lugAmber,
    materialSpec: {
      en: 'FDA Acetal (POM) Quick-Release Lugs or 2-Stage Washdown Blue PU Smart Belt + Optical Photo-Eye Arch',
      zh: 'FDA 食品级聚甲醛 (POM) 快拆推指，或两段式可水洗蓝色 PU 智能理料带 + 光电检测龙门',
    },
    functionSummary: {
      en: 'Spaces incoming unwrapped products via either positive chain-lug phasing or servo-metered dual-stage smart belts with optical "No-Product, No-Bag" registration.',
      zh: '支持硬推杆链条定位进料或两段式伺服智能皮带柔性理料，配合光电眼实现精准「无物料不切袋」同步相位锁定。',
    },
    keySpecs: [
      {
        label: { en: 'Phase Sync', zh: '相位精度' },
        value: { en: '±0.5 mm optical/electronic registration ("No-Product, No-Bag")', zh: '±0.5 mm 光电/电子相位同步（支持「无物料不切袋」防空包）' },
      },
      {
        label: { en: 'Ergonomic Loading', zh: '人机放料与清扫可达性' },
        value: {
          en: '900 mm deck height, ≤ 450 mm reach, removable washdown belt option',
          zh: '900 mm 站姿最佳放料高度，≤ 450 mm 前伸半径，可选快拆水洗进料带',
        },
      },
    ],
    commonPitfall: {
      en: 'Sticky or fragile bakery items can scuff against fixed chain lugs — switch to Smart Belt mode for wet-washdown or variable-length products.',
      zh: '易碎酥饼、粘性糖棒或生鲜托盘若受硬推指冲击易破损，湿区与多规格混线建议切换至两段式智能皮带模式。',
    },
    getExplodeOffset: (flowSign) => [-flowSign * 0.45, 0, 0],
  },
  {
    id: 'film-unwind',
    index: 3,
    code: 'SUB-03',
    name: {
      en: 'Ergonomic Film Unwind, Dancer & Eye-Mark Sensor',
      zh: '人机胸高放卷、张力摆臂与色标光电台',
    },
    colorHex: CAD_PALETTE.filmSky,
    materialSpec: {
      en: 'Pneumatic Core Chuck (Ø76 mm @ 1.44 m) + Active Dancer Arm + Angled Splicing Table + Print Registration Photocell',
      zh: '1.44 m 胸高 Ø76 mm 气胀膜轴 + 主动张力摆臂 + 倾斜压膜接膜台 + 色标光电跟踪头',
    },
    functionSummary: {
      en: 'Places cantilevered roll loading and film splicing within comfortable standing reach while maintaining closed-loop web tension via a live dancer arm and print eye-mark registration photocell.',
      zh: '将悬臂上卷高度控制在 1.44 m 人机舒适区并配接膜压条，通过动态张力摆臂闭环稳张力与色标光电实时纠偏确保图文对位准确。',
    },
    keySpecs: [
      {
        label: { en: 'Mandrel Ergonomics', zh: '上膜人机高度与拔卷净空' },
        value: {
          en: '1440 mm spindle height (roll hoist advised > 18 kg), +480 mm front pull-out',
          zh: '1440 mm 膜轴标高（单卷 > 18 kg 建议配移动上膜车），正前方 ≥ 480 mm 拔卷净空',
        },
      },
      {
        label: { en: 'Registration & Film', zh: '色标追踪与适用包材' },
        value: { en: 'Eye-mark photocell for BOPP / PET-PE / Barrier MAP / Paper-PE (18–65 μm)', zh: '色标光电追踪，适配 BOPP / 阻隔气调膜 / 冷封膜 / 纸塑复合膜 (18–65 μm)' },
      },
    ],
    commonPitfall: {
      en: 'Avoid >1.55 m overhead film spindles for 20+ kg rolls (ISO 11228-1 lift risk) and confirm print-out vs print-in winding plus eye-mark contrast before ordering film.',
      zh: '20 kg 以上母卷严禁布置在 >1.55 m 过肩高度（违反 ISO 11228 规范），订膜前须确认外印/内印绕向及色标光标对比度。',
    },
    getExplodeOffset: () => [0, 0.42, 0],
  },
  {
    id: 'forming-box',
    index: 4,
    code: 'SUB-04',
    name: {
      en: 'Adjustable Forming Box (Shoulder)',
      zh: '三维可调薄膜成型器（折膜肩）',
    },
    colorHex: CAD_PALETTE.stainlessPolished,
    materialSpec: {
      en: 'AISI 316L Micro-Bead Blasted Folding Collar (Low-Friction Surface)',
      zh: 'AISI 316L 微珠喷砂低摩擦折膜领口 + 手轮数字位置指示器 (Siko)',
    },
    functionSummary: {
      en: 'Folds flat film web smoothly into a continuous overlapping pillow tube around incoming products without creasing or film drag.',
      zh: '将平展包材沿三维渐开曲面无皱折卷为连续筒状，使底部左右膜边精准对齐进入纵封轮。',
    },
    keySpecs: [
      {
        label: { en: 'Adjustment Type', zh: '调节结构' },
        value: { en: 'Width & height handwheels with digital counters', zh: '宽度/高度独立丝杆手轮配数显位置计' },
      },
      {
        label: { en: 'Changeover Time', zh: '规格换型耗时' },
        value: { en: '< 3 min recipe adjustment (fixed or adjustable shoulder)', zh: '< 3 分钟数字化复位（极端跨度推荐专款成型器）' },
      },
    ],
    commonPitfall: {
      en: 'Universal adjustable formers compromise bag tightness at extreme aspect ratios; high-speed >200 ppm lines perform best with dedicated fixed shoulders.',
      zh: '万能可调成型器在大跨度尺寸下易起皱松垮；200 包/分以上单品专线强烈建议配专用定尺寸成型器。',
    },
    getExplodeOffset: () => [0, 0.28, 0.28],
  },
  {
    id: 'fin-seal-wheels',
    index: 5,
    code: 'SUB-05',
    name: {
      en: 'Fin-Seal Pull & Heated Wheel Assembly',
      zh: '纵封牵引与中封热合滚轮组',
    },
    colorHex: CAD_PALETTE.copperHeat,
    materialSpec: {
      en: 'Hardened Tool Steel Serrated Heating Rollers + Pneumatic Retract',
      zh: '硬化工具钢网纹热封轮 + 停机气动自动脱开防烫膜机构',
    },
    functionSummary: {
      en: 'Counter-rotating pull wheels draw the film tube forward, heat-seal the longitudinal fin seam, and fold the fin flat.',
      zh: '第一对牵引轮稳定拉膜，第二对恒温加热轮完成底部纵向鳍式热封，第三对折边轮将纵封边压平。',
    },
    keySpecs: [
      {
        label: { en: 'PID Temp Range', zh: 'PID 温控范围' },
        value: { en: 'Ambient – 230 °C (±1.0 °C SSR PID)', zh: '常温 – 230 °C（±1.0 °C 固态继电器 PID 闭环）' },
      },
      {
        label: { en: 'Stop Protection', zh: '急停防烫保护' },
        value: { en: 'Auto pneumatic wheel separation on line stop', zh: '停机瞬间气缸自动弹开热封轮，杜绝烫断膜带' },
      },
    ],
    commonPitfall: {
      en: 'Chocolate-coated products melt near radiant bottom heaters — request chilled water deck plate & cold-seal pressure rollers.',
      zh: '巧克力涂层等热敏产品紧贴底部纵封区易融化，选型时须加装水冷隔热底板或改用冷封胶膜工艺。',
    },
    getExplodeOffset: () => [0, 0, 0.38],
  },
  {
    id: 'rotary-crimpers',
    index: 6,
    code: 'SUB-06',
    name: {
      en: 'Rotary End-Seal / Box-Motion Long-Dwell Head',
      zh: '旋转横封钳 / 往复式长停留气调横封头',
    },
    colorHex: CAD_PALETTE.crimsonSeal,
    materialSpec: {
      en: 'High-Thermal-Conductivity Alloy Jaws + Tungsten-Carbide Knife; Manual Inching Handwheel (Rotary) or Dual-Axis Linear Guide Carriage (Box-Motion)',
      zh: '高导热特种合金横封刀座 + 钨钢飞刀；旋转模式配手动盘车手轮，往复模式配双轴直线导轨滑架',
    },
    functionSummary: {
      en: 'Switches between high-speed Rotary Dual-Jaw crimping (with manual maintenance handwheel) and 2-Axis Box-Motion long-dwell linear tracking for hermetic MAP and tall fresh/pharma packs.',
      zh: '支持高速旋转双刀座横封（带停机手动盘车手轮）与双轴往复式（Box-Motion）长停留同步追踪横封两种架构，满足高速零食与生鲜气调/高厚产品气密封口。',
    },
    keySpecs: [
      {
        label: { en: 'Sealing Modes', zh: '横封机构模式' },
        value: { en: 'Rotary Jaws (≤300 ppm) or Box-Motion Long-Dwell MAP (≤120 ppm)', zh: '旋转横封 (≤300 包/分) 或 往复长停留气调横封 (≤120 包/分)' },
      },
      {
        label: { en: 'Anti-Jam & Service', zh: '防切料与检修盘车' },
        value: { en: 'Servo torque limit + manual cutting-head handwheel (Rotary)', zh: '伺服防切料超扭退回 + 旋转刀轴手动维护盘车手轮' },
      },
    ],
    commonPitfall: {
      en: 'Tall (>55 mm) or hermetic MAP packs reduce rotary dwell time — switch to Box-Motion long-dwell jaws, noting its practical speed ceiling around 100–120 ppm.',
      zh: '高厚 (>55 mm) 或阻隔气调 (MAP) 产品在旋转刀下停留时间不足，建议切换至往复式长停留横封（同时留意约 100–120 包/分常规速度上限）。',
    },
    getExplodeOffset: () => [0, 0.22, 0.2],
  },
  {
    id: 'discharge-conveyor',
    index: 7,
    code: 'SUB-07',
    name: {
      en: 'Sanitary Belt Discharge Conveyor',
      zh: '食品级蓝色PU成品出料皮带机',
    },
    colorHex: CAD_PALETTE.beltFoodBlue,
    materialSpec: {
      en: 'FDA Blue Polyurethane (PU) Endless Belt + Quick-Slack Tension Release',
      zh: 'FDA 蓝色抗菌聚氨酯 (PU) 无缝环形带（视觉高对比易检出破损异物）+ 免工具松带清洗机构',
    },
    functionSummary: {
      en: 'Transfers finished pillow/gusseted packs smoothly at +5% slight lead speed to prevent jam-ups at the crimper exit and hands off to downstream checkweigher/case packer.',
      zh: '以略高于膜速 (+5%) 的分离线速度平稳导出成品包装袋，按 0.90 m 标准标高无缝衔接检重秤或装箱机。',
    },
    keySpecs: [
      {
        label: { en: 'Line Coupling', zh: '下游对接标高' },
        value: { en: '900 mm standard port height (direct downstream transfer)', zh: '900 mm 国际通用物流标高，直接衔接下游装箱工位' },
      },
    ],
    commonPitfall: {
      en: 'Leave 600–900 mm downstream space if integrating metal detector / checkweigher reject air-blast.',
      zh: '若出口紧接金检重检一体机，务必在布局图预留至少 600–900 mm 剔除吹气工位间距。',
    },
    getExplodeOffset: (flowSign) => [flowSign * 0.45, 0, 0],
  },
  {
    id: 'safety-guarding',
    index: 8,
    code: 'SUB-08',
    name: {
      en: 'Interlocked Polycarbonate Safety Enclosure',
      zh: '安全联锁透明聚碳酸酯防护罩',
    },
    colorHex: CAD_PALETTE.guardPolycarb,
    materialSpec: {
      en: '8 mm Impact-Resistant Lexan Polycarbonate + ISO 13849-1 PLe RFID Interlocks',
      zh: '8 mm 抗冲击聚碳酸酯透明护罩 + 气弹簧上翻支撑与非接触式 RFID 安全门锁 (PLe 级)',
    },
    functionSummary: {
      en: 'Encloses heated fin wheels and rotary crimper knives while providing unobstructed 360° visual monitoring of film tracking.',
      zh: '全封闭隔离高温纵横封与高速旋转飞刀危险区，开门即触发安全扭矩关断 (STO)，兼顾全视角走膜观察。',
    },
    keySpecs: [
      {
        label: { en: 'Safety Rating', zh: '安全回路等级' },
        value: { en: 'EN ISO 13849-1 Category 4 / PLe with STO', zh: '符合 EN ISO 13849-1 Cat.4 / PLe 双通道安全停机标准' },
      },
    ],
    commonPitfall: {
      en: 'Check ceiling & aisle clearance for gull-wing upward-opening doors in narrow packaging rooms.',
      zh: '上翻鸥翼式防护罩完全打开时最高点约 2.15 m，洁净室吊顶较低或上方有风管时需核对净空。',
    },
    getExplodeOffset: () => [0, 0.62, 0],
  },
  {
    id: 'hmi-arm',
    index: 9,
    code: 'SUB-09',
    name: {
      en: 'Rotatable HMI Swing Arm & Recipe Terminal',
      zh: '旋转悬臂触控屏 (HMI) 与配方终端',
    },
    colorHex: CAD_PALETTE.hmiSlate,
    materialSpec: {
      en: '12" IP65 Capacitive Glass Touchscreen on 270° Stainless Swivel Arm',
      zh: '12 英寸 IP65 防护钢化玻璃触控屏 + 270° 不锈钢旋转悬臂与三色状态灯',
    },
    functionSummary: {
      en: 'Provides 100+ SKU recipe recall, electronic cam phase trim, temperature PID faceplates, and live OEE shift diagnostics from either side of the line.',
      zh: '支持 100+ 产品电子凸轮与温控配方一键切换，可从操作侧或进料侧旋转就近调机。',
    },
    keySpecs: [
      {
        label: { en: 'Connectivity', zh: '工业互联协议' },
        value: { en: 'OPC-UA / PackML state model (SCADA & MES ready)', zh: '标准 PackML 状态机与 OPC-UA 产线互联接口' },
      },
    ],
    commonPitfall: {
      en: 'When ordering R2L mirrored layouts, confirm HMI swing arm pivot side matches operator aisle.',
      zh: '切换左进右出 (L2R) 与右进左出 (R2L) 车间布局时，需同步确认操作通道侧与悬臂安装支点。',
    },
    getExplodeOffset: () => [0, 0.25, -0.35],
  },
];
