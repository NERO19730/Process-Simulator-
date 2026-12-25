import type { SubassemblySpec } from '../../core/types';

export const ROTARY_FILLER_SPECS: readonly SubassemblySpec[] = [
  {
    id: 'monoblock-base',
    index: 1,
    code: 'RBF-01',
    name: {
      en: 'Sloped Sanitary Base & CIP Drain Pan',
      zh: '斜顶卫生机座与 CIP 自排空接液盘',
    },
    colorHex: '#64748B',
    materialSpec: {
      en: 'AISI 304 Continuous-Welded Monoblock Skirt + Sloped 316L Drain Table',
      zh: 'AISI 304 满焊一体式裙座 + 316L 斜面自排空台面',
    },
    functionSummary: {
      en: 'Houses the synchronized pitch-matched main gear train, rear CIP supply/return manifold, and hygienic drain pan draining away from product zones.',
      zh: '容纳高精度同步分度主齿轮箱与后置 CIP 清洗阀阵，并通过卫生斜台面将冲洗水引流排放。',
    },
    keySpecs: [
      { label: { en: 'Footprint (L×W)', zh: '占地尺寸 (长×宽)' }, value: { en: '3.80 × 1.76 m', zh: '3.80 × 1.76 m' } },
      { label: { en: 'Deck Elevation', zh: '输送基准高' }, value: { en: '900 mm standard', zh: '900 mm 标准高度' } },
      { label: { en: 'CIP Manifold', zh: 'CIP 接口' }, value: { en: 'DN40 Tri-Clamp closed loop', zh: 'DN40 快装闭环清洗汇流排' } },
    ],
    commonPitfall: {
      en: 'Flat base decks pool caustic foam and condensation around starwheel seals during washdown.',
      zh: '水平底座台面易在高压冲洗后积聚碱液与冷凝水，加速星轮轴承腐蚀。',
    },
    getExplodeOffset: () => [0, 0, 0],
  },
  {
    id: 'infeed-screw-star',
    index: 2,
    code: 'RBF-02',
    name: {
      en: 'Infeed Belt, Timing Screw & Starwheel',
      zh: '进瓶链板、分瓶螺杆与进瓶星轮',
    },
    colorHex: '#2563EB',
    materialSpec: {
      en: 'UHMW-PE Helical Timing Screw + Quick-Release Polymer Starwheel',
      zh: 'UHMW-PE 变距分瓶螺杆 + 快拆高分子星轮',
    },
    functionSummary: {
      en: 'Separates random incoming containers into exact circumferential pocket pitch before smooth tangential handover into the filling turret.',
      zh: '将连续到达的空瓶按节距精确分开，并沿外切圆轨道无冲击导入主灌装转盘。',
    },
    keySpecs: [
      { label: { en: 'Starwheel Pockets', zh: '星轮槽数' }, value: { en: '5 pockets (pitch-matched)', zh: '5 槽（严格等节距外切）' } },
      { label: { en: 'Changeover', zh: '换型方式' }, value: { en: 'Color-coded tool-less knobs', zh: '免工具颜色编码快锁' } },
      { label: { en: 'Bottle Range', zh: '适配瓶径' }, value: { en: 'Ø48 – Ø98 mm', zh: 'Ø48 – Ø98 mm' } },
    ],
    commonPitfall: {
      en: 'Mismatched screw pitch versus bottle diameter causes tipping or jammed necks at the starwheel tangent point.',
      zh: '分瓶螺杆螺距与瓶径不匹配会导致切点处挤瓶或倒瓶。',
    },
    getExplodeOffset: (flowSign) => [-0.5 * flowSign, 0.08, 0.24],
  },
  {
    id: 'filler-turret',
    index: 3,
    code: 'RBF-03',
    name: {
      en: '12-Station Rotary Filler Turret & Valves',
      zh: '12 工位回转灌装转盘与灌装阀组',
    },
    colorHex: '#0284C7',
    materialSpec: {
      en: 'AISI 316L Sanitary Filling Nozzles / Metering Piston Cylinders',
      zh: 'AISI 316L 卫生型灌装阀嘴 / 精密定量柱塞缸',
    },
    functionSummary: {
      en: 'Carries containers around a 227° continuous filling arc with either gravity level-vent valves or servo-cam volumetric pistons for viscous media.',
      zh: '携瓶体沿 227° 连续灌装圆弧运行，可根据物料粘度配置重力液位阀或容积柱塞定量阀。',
    },
    keySpecs: [
      { label: { en: 'Valve Modes', zh: '灌装原理' }, value: { en: 'Gravity / Volumetric Piston', zh: '重力液位 / 容积柱塞' } },
      { label: { en: 'Active Fill Arc', zh: '有效灌装角' }, value: { en: '227° continuous rotation', zh: '227° 连续同步灌装' } },
      { label: { en: 'Pitch Circle', zh: '分度圆直径' }, value: { en: 'Ø1,000 mm (visual model)', zh: 'Ø1,000 mm（展示分度圆）' } },
    ],
    commonPitfall: {
      en: 'Running high-viscosity dairy or syrup through gravity nozzles starves valves and creates severe under-fills.',
      zh: '高粘度乳品或糖浆误选重力阀会造成流速不足与装量偏低。',
    },
    getExplodeOffset: (flowSign) => [-0.14 * flowSign, 0.26, -0.14],
  },
  {
    id: 'product-bowl',
    index: 4,
    code: 'RBF-04',
    name: {
      en: 'Annular Product Bowl & CIP Sprayball',
      zh: '环形卫生储料缸与 CIP 喷淋球',
    },
    colorHex: '#94A3B8',
    materialSpec: {
      en: 'AISI 316L Thick-Wall Annular Vessel (Ra ≤ 0.4 μm), Domed Top Cover',
      zh: 'AISI 316L 厚壁环形卫生容器 (Ra ≤ 0.4 μm) 与穹顶上盖',
    },
    functionSummary: {
      en: 'Buffers sanitized liquid feed at constant hydrostatic head above the filling valves, equipped with level sensing and automated CIP spray cleaning.',
      zh: '在灌装阀上方保持恒定液位静压缓冲供料，并内置液位检测与自动旋转喷淋球实现在线清洗。',
    },
    keySpecs: [
      { label: { en: 'Cutaway View', zh: '剖视观察' }, value: { en: '0° – 180° solid-wall section', zh: '0° – 180° 实心壁厚半剖' } },
      { label: { en: 'Feed Port', zh: '供料规格' }, value: { en: 'DN50 Tri-Clamp tangential inlet', zh: 'DN50 快装切向进料' } },
      { label: { en: 'CIP Cleaning', zh: '清洗覆盖' }, value: { en: '360° rotary hygienic sprayball', zh: '360° 卫生旋转喷淋球' } },
    ],
    commonPitfall: {
      en: 'Allowing product level to drop near the bowl floor draws air pockets into dosing valves and triggers foam.',
      zh: '缸内液位过低会使空气吸入灌装阀内，导致计量波动与剧烈起泡。',
    },
    getExplodeOffset: (flowSign) => [-0.14 * flowSign, 0.62, -0.14],
  },
  {
    id: 'transfer-starwheel',
    index: 5,
    code: 'RBF-05',
    name: {
      en: 'Center Transfer Starwheel & Neck Guides',
      zh: '中间过渡星轮与防晃瓶颈导板',
    },
    colorHex: '#0EA5E9',
    materialSpec: {
      en: 'Food-Grade POM/UHMW-PE Pocket Wheel & Polished 304 Outer Guide',
      zh: '食品级 POM/UHMW-PE 分度星轮与抛光 304 外导弧板',
    },
    functionSummary: {
      en: 'Smoothly bridges freshly filled uncapped bottles from the filler turret into the rotary capper without sloshing or neck misalignment.',
      zh: '将刚灌装完未封盖的满瓶无晃动平稳转移至封盖转盘，防止洒液或偏心撞盖。',
    },
    keySpecs: [
      { label: { en: 'Starwheel Pockets', zh: '星轮槽数' }, value: { en: '5 pockets (zero-slip tangent)', zh: '5 槽（零滑移双切过渡）' } },
      { label: { en: 'Neck Support', zh: '瓶颈定位' }, value: { en: 'Low-friction guide rail', zh: '低摩擦外环导板支撑' } },
    ],
    commonPitfall: {
      en: 'Excessive radial clearance in the transfer arc allows liquid slosh and splashes wet film onto cap threads.',
      zh: '过渡导板间隙过大易引起液面晃动溅湿瓶口螺纹，影响封盖密封。',
    },
    getExplodeOffset: (flowSign) => [0.08 * flowSign, 0.16, 0.28],
  },
  {
    id: 'capper-turret',
    index: 6,
    code: 'RBF-06',
    name: {
      en: '6-Head Rotary Capper Turret & Chucks',
      zh: '6 头回转旋盖/压盖转盘组件',
    },
    colorHex: '#D97706',
    materialSpec: {
      en: 'Servo Magnetic-Clutch Screw Chucks / Stainless Press-On Snap Rollers',
      zh: '伺服磁力恒扭矩旋盖头 / 不锈钢压盖滚轮组件',
    },
    functionSummary: {
      en: 'Picks oriented caps from the chute and applies either controlled-torque screw caps or smooth downward snap-cap seating during rotary travel.',
      zh: '从落盖轨道拾取瓶盖，并在同步回转行程内完成恒扭矩旋紧或平稳压扣封盖。',
    },
    keySpecs: [
      { label: { en: 'Cap Modes', zh: '封盖模式' }, value: { en: 'Screw Cap / Press Snap Cap', zh: '伺服旋盖 / 压盖扣盖' } },
      { label: { en: 'Head Count', zh: '封盖头数' }, value: { en: '6 rotary cam-actuated heads', zh: '6 头凸轮升降回转封盖' } },
      { label: { en: 'Torque Control', zh: '力矩控制' }, value: { en: 'Closed-loop magnetic hysteresis', zh: '闭环磁滞恒力矩调节' } },
    ],
    commonPitfall: {
      en: 'Over-torquing screw caps cracks tamper-evident bands; under-torquing causes leaks during distribution.',
      zh: '旋盖扭矩过大会拉断防盗环，过小则在运输中发生渗漏。',
    },
    getExplodeOffset: (flowSign) => [0.28 * flowSign, 0.34, -0.1],
  },
  {
    id: 'cap-feeder-chute',
    index: 7,
    code: 'RBF-07',
    name: {
      en: 'Overhead Cap Sorter & Feed Chute',
      zh: '顶部理盖振动盘与重力下盖滑道',
    },
    colorHex: '#F59E0B',
    materialSpec: {
      en: 'AISI 304 Centrifugal/Vibratory Sorting Bowl & Slotted Stainless Chute',
      zh: 'AISI 304 离心/振动理盖盘与防卡盖不锈钢轨道',
    },
    functionSummary: {
      en: 'Orients bulk caps face-up and meters a continuous buffer column directly to the rotary capper pick-off wheel.',
      zh: '将散装瓶盖自动定向排序后形成缓冲列队，稳定送入封盖转盘取盖口。',
    },
    keySpecs: [
      { label: { en: 'Buffer Capacity', zh: '轨道缓冲量' }, value: { en: '≈ 45 – 60 caps in chute', zh: '滑道可缓存约 45 – 60 枚瓶盖' } },
      { label: { en: 'Low-Cap Sensor', zh: '缺盖监测' }, value: { en: 'Photoelectric queue interlock', zh: '光电满/缺盖联锁控制' } },
    ],
    commonPitfall: {
      en: 'High chute friction from dusty caps stalls gravity feeding and starves high-speed rotary cappers.',
      zh: '滑道表面污染或倾角过小易卡盖断流，造成空封缺盖废品。',
    },
    getExplodeOffset: (flowSign) => [0.34 * flowSign, 0.7, -0.18],
  },
  {
    id: 'outfeed-conveyor',
    index: 8,
    code: 'RBF-08',
    name: {
      en: 'Discharge Starwheel & Outfeed Belt',
      zh: '出瓶星轮与成品链板输送机',
    },
    colorHex: '#10B981',
    materialSpec: {
      en: '5-Pocket Discharge Starwheel + Low-Friction Acetal Slat-Top Chain',
      zh: '5 槽出瓶星轮 + 低摩擦 POM 平面链板带',
    },
    functionSummary: {
      en: 'Releases sealed bottles back onto the 0.90 m straight discharge slat conveyor ready for standalone inspection or labeling.',
      zh: '将封盖后的成品瓶平稳导回 0.90 m 标准直线输送带，便于后道检测或贴标工序衔接。',
    },
    keySpecs: [
      { label: { en: 'Exit Elevation', zh: '出瓶高度' }, value: { en: '900 mm standard line height', zh: '900 mm 标准产线高度' } },
      { label: { en: 'Guide Rails', zh: '护栏设计' }, value: { en: 'Adjustable tool-less side rails', zh: '免工具可调瓶径护栏' } },
    ],
    commonPitfall: {
      en: 'Dead-plate gaps at the discharge tangent catch narrow-base bottles and cause back-pressure tipping.',
      zh: '过渡死板间隙过宽易卡住小底径瓶体引发后堵倒瓶。',
    },
    getExplodeOffset: (flowSign) => [0.56 * flowSign, 0.08, 0.24],
  },
  {
    id: 'guarding-hmi',
    index: 9,
    code: 'RBF-09',
    name: {
      en: 'Hygienic Guarding, Swivel HMI & Andon',
      zh: '洁净安全防护罩、旋转 HMI 与安灯',
    },
    colorHex: '#0F172A',
    materialSpec: {
      en: 'Stainless Perimeter Enclosure with Clear Interlocked Polycarbonate Doors',
      zh: '不锈钢卫生边框 + 透明聚碳酸酯联锁安全门',
    },
    functionSummary: {
      en: 'Maintains splash containment and operator safety around rotating turrets while presenting live speed, viscosity, and CIP status on a swivel touchscreen.',
      zh: '为高速回转转盘提供安全与防溅隔离，并通过悬臂触控屏实时显示产能、灌装参数与清洗状态。',
    },
    keySpecs: [
      { label: { en: 'Door Interlocks', zh: '门锁安全等级' }, value: { en: 'PLd / Cat 3 RFID switches', zh: 'PLd / Cat 3 RFID 非接触门锁' } },
      { label: { en: 'HMI Height', zh: '屏幕高度' }, value: { en: '1.48 m angled operator view', zh: '1.48 m 舒适斜视角' } },
    ],
    commonPitfall: {
      en: 'Poor rear/side door swing angles hinder starwheel removal during multi-format bottle changeovers.',
      zh: '防护门开启角度受限将影响换型时星轮与分瓶螺杆的吊装拆换。',
    },
    getExplodeOffset: (flowSign) => [0.18 * flowSign, 0.3, 0.48],
  },
];
