import type { SubassemblySpec } from '../../core/types';

export const PALLETIZER_SPECS: readonly SubassemblySpec[] = [
  {
    id: 'frame-cabinet',
    index: 1,
    code: 'PAL-01',
    name: {
      en: 'Anchor Baseplate, Pedestal & Control Cabinet',
      zh: '地脚锚固底板、立柱底座与主控柜',
    },
    colorHex: '#64748B',
    materialSpec: {
      en: 'Powder-Coated Heavy Structural Steel Baseplate + IP54 Control Enclosure',
      zh: '重型喷涂结构钢底板 + IP54 细胞单元主控柜',
    },
    functionSummary: {
      en: 'Transfers high dynamic braking and overturning moments directly into the plant slab while centralizing servo drives and safety PLCs.',
      zh: '将机器人高速启停或高位升降产生的倾覆力矩稳固传递至地坪，并集中布置伺服驱动与安全 PLC。',
    },
    keySpecs: [
      { label: { en: 'Cell Footprint', zh: '单元占地尺寸' }, value: { en: '4.60 × 3.20 m', zh: '4.60 × 3.20 m' } },
      { label: { en: 'Slab Anchoring', zh: '地坪锚固' }, value: { en: 'M20 epoxy anchor bolts', zh: 'M20 化学锚栓固定' } },
    ],
    commonPitfall: {
      en: 'Insufficient concrete slab thickness or missing chemical anchors causes robot base deflection and layer drift.',
      zh: '地坪厚度不足或锚固松动会导致高速码垛时底座微移与垛形偏斜。',
    },
    getExplodeOffset: () => [0, 0, -0.35],
  },
  {
    id: 'infeed-conveyor',
    index: 2,
    code: 'PAL-02',
    name: {
      en: 'Case Infeed & Pickup Roller Conveyor',
      zh: '纸箱进箱与抓取定位辊道机',
    },
    colorHex: '#2563EB',
    materialSpec: {
      en: 'Galvanized / Stainless Driven Rollers + Pneumatic Squaring Stop',
      zh: '动力积放辊筒输送线 + 气动挡停定位角铁',
    },
    functionSummary: {
      en: 'Receives sealed shipping cases at 0.90 m deck elevation and registers each case flush against the pickup stop for repeatable gripping or elevation.',
      zh: '在 0.90 m 标准基准高接收封口纸箱，并靠齐定位挡停块供机器人精确抓取或高位爬坡输入。',
    },
    keySpecs: [
      { label: { en: 'Deck Elevation', zh: '进箱基准高' }, value: { en: '900 mm standard', zh: '900 mm 标准高度' } },
      { label: { en: 'Case Weight', zh: '适配箱重' }, value: { en: '2 – 30 kg', zh: '2 – 30 kg' } },
    ],
    commonPitfall: {
      en: 'Unregistered skew at the pickup zone forces uneven gripper contact and dropped cases mid-swing.',
      zh: '抓取位缺少侧边靠齐定位会导致偏心抓空或回转途中滑箱。',
    },
    getExplodeOffset: (flowSign) => [-0.55 * flowSign, 0.1, 0.16],
  },
  {
    id: 'palletizing-mechanism',
    index: 3,
    code: 'PAL-03',
    name: {
      en: '4-Axis Robot Arm / High-Level Layer Column',
      zh: '4 轴码垛机器人 / 高位整层升降立柱',
    },
    colorHex: '#F59E0B',
    materialSpec: {
      en: 'Cast-Aluminum Parallelogram Arm / Twin-Rail Steel Hoist Mast',
      zh: '压铸平行四连杆机械臂 / 双导轨重型钢升降立柱',
    },
    functionSummary: {
      en: 'Performs either flexible 4-axis pick-and-place stacking across individual case coordinates or high-throughput vertical lowering of full assembled layers.',
      zh: '提供高柔性 4 轴单箱精准坐标码垛或面向大产能饮料线的高位整层垂直升降码放两种架构。',
    },
    keySpecs: [
      { label: { en: 'Architectures', zh: '结构模式' }, value: { en: '4-Axis Robot / High-Level Layer', zh: '4 轴机器人 / 高位整层' } },
      { label: { en: 'Max Stack Height', zh: '最高码垛高度' }, value: { en: 'Up to 2,200 mm', zh: '最高 2,200 mm' } },
    ],
    commonPitfall: {
      en: 'Running a single-case robot above ~28 cpm saturates joint thermal limits; specify twin grippers or a layer palletizer.',
      zh: '单抓机器人超过约 28 箱/分时节拍饱和，应切换双箱抓手或高位整层方案。',
    },
    getExplodeOffset: (flowSign) => [-0.1 * flowSign, 0.42, -0.26],
  },
  {
    id: 'eoat-head',
    index: 4,
    code: 'PAL-04',
    name: {
      en: 'Gripper EOAT / Layer Strip Apron',
      zh: '末端真空/夹持抓手 / 整层剥板机构',
    },
    colorHex: '#D97706',
    materialSpec: {
      en: 'Anodized Aluminum Tooling Frame + Multi-Cup Vacuum / Stripper Plates',
      zh: '轻量阳极氧化铝抓手架 + 多吸盘真空 / 整层抽屉剥板',
    },
    functionSummary: {
      en: 'Keeps cartons strictly level during acceleration and gentle vertical placement, preserving seal integrity across column or interlocked patterns.',
      zh: '在高速加减速与落放过程中保持纸箱绝对水平，兼顾立柱式与交错互锁式稳定堆叠。',
    },
    keySpecs: [
      { label: { en: 'Wrist Orientation', zh: '姿态控制' }, value: { en: 'Horizontal 0° self-leveling', zh: '水平 0° 平行四连杆自调平' } },
      { label: { en: 'Safety Catch', zh: '掉箱防护' }, value: { en: 'Vacuum switch / fork interlock', zh: '负压检测与机械托底保护' } },
    ],
    commonPitfall: {
      en: 'High-porosity recycled corrugated board reduces vacuum cup holding margin; add under-flap support hooks.',
      zh: '再生瓦楞纸透气率较高时真空吸力下降，建议加装底部机械托叉。',
    },
    getExplodeOffset: (flowSign) => [0.06 * flowSign, 0.62, 0.14],
  },
  {
    id: 'pallet-conveyor',
    index: 5,
    code: 'PAL-05',
    name: {
      en: 'Heavy-Duty Pallet Build & Discharge Roller',
      zh: '重载托盘码垛与出垛辊道线',
    },
    colorHex: '#475569',
    materialSpec: {
      en: 'Ø89 mm Heavy Steel Chain-Driven Rollers (1,500 kg/pallet rated)',
      zh: 'Ø89 mm 重载链条传动钢辊道（单托承重 1,500 kg）',
    },
    functionSummary: {
      en: 'Indexes empty pallets into the stacking station at 0.45 m elevation and conveys completed full pallets outward for forklift or AGV pickup.',
      zh: '在 0.45 m 标准低位接收空托盘，码满后平稳输送至安全光幕出口供叉车或 AGV 叉取。',
    },
    keySpecs: [
      { label: { en: 'Roller Elevation', zh: '辊道基准高' }, value: { en: '450 mm heavy deck', zh: '450 mm 重载标准面' } },
      { label: { en: 'Load Rating', zh: '额定载荷' }, value: { en: '1,500 kg per pallet', zh: '单托额定 1,500 kg' } },
    ],
    commonPitfall: {
      en: 'Broken bottom pallet deck boards catch on roller gaps during transfer unless rollers sit tightly pitched.',
      zh: '损坏木托盘底板易卡入过宽的辊筒间隙，造成托盘歪斜。',
    },
    getExplodeOffset: (flowSign) => [0.55 * flowSign, 0.06, 0.18],
  },
  {
    id: 'pallet-magazine',
    index: 6,
    code: 'PAL-06',
    name: {
      en: 'Automatic Empty Pallet Stack Magazine',
      zh: '全自动空托盘堆垛分配仓',
    },
    colorHex: '#94A3B8',
    materialSpec: {
      en: 'Welded Guide Towers + Pneumatic Fork Lift Dispenser',
      zh: '四柱钢制导向仓 + 气动插叉逐托分离机构',
    },
    functionSummary: {
      en: 'Buffers a stack of empty EUR or GMA pallets behind the build zone and releases one pallet at a time without interrupting operator walkways.',
      zh: '在单元后侧缓存空 EUR 或 GMA 托盘垛，逐托自动分离下放至辊道，减少人工搬运频率。',
    },
    keySpecs: [
      { label: { en: 'Standards', zh: '支持标准' }, value: { en: 'EUR 1200×800 / GMA 1219×1016', zh: 'EUR 欧标 / GMA 美标托盘' } },
      { label: { en: 'Buffer Stack', zh: '单仓缓存' }, value: { en: '5–15 empty pallets', zh: '5–15 个空托盘' } },
    ],
    commonPitfall: {
      en: 'Mixing warped wooden and plastic pallets inside the same dispenser jams the lifting pawls.',
      zh: '在同一托盘仓混放尺寸变形的木托盘与塑料托盘易卡死分离爪。',
    },
    getExplodeOffset: (flowSign) => [0.42 * flowSign, 0.24, -0.42],
  },
  {
    id: 'pallet-load',
    index: 7,
    code: 'PAL-07',
    name: {
      en: 'Parametric Pallet Load & Layer Pattern',
      zh: '参数化垛形排布与满载纸箱垛',
    },
    colorHex: '#D97706',
    materialSpec: {
      en: 'Standard EUR/GMA Wood Pallet + Corrugated RSC Shippers',
      zh: '标准 EUR/GMA 实木托盘 + 瓦楞 RSC 纸箱堆叠',
    },
    functionSummary: {
      en: 'Synchronizes the 3D stacked case grid directly with area utilization, stack height, and gross pallet weight calculations.',
      zh: '3D 垛形层排布与面积利用率、总高度及满垛毛重计算实时 1:1 映射。',
    },
    keySpecs: [
      { label: { en: 'Patterns', zh: '堆码模式' }, value: { en: 'Interlocked / Column stack', zh: '交错互锁 / 对齐立柱' } },
      { label: { en: 'Layer Range', zh: '层数范围' }, value: { en: '2 – 8 layers', zh: '2 – 8 层' } },
    ],
    commonPitfall: {
      en: 'Pure column stacking offers higher compression strength but risks tipping in transit without interlocked ties or stretch wrap.',
      zh: '对齐立柱码垛抗压虽高但抗侧倾差，需配合交错层或缠绕膜加固。',
    },
    getExplodeOffset: (flowSign) => [0.24 * flowSign, 0.34, 0.32],
  },
  {
    id: 'hmi-arm',
    index: 8,
    code: 'PAL-08',
    name: {
      en: 'Perimeter Safety Fencing, Light Curtains & HMI',
      zh: '安全防护围栏、光幕与独立操作柱',
    },
    colorHex: '#0F172A',
    materialSpec: {
      en: 'Modular Steel Guard Fence + Type-4 Light Curtains + IP65 HMI Pedestal',
      zh: '模块化安全围栏 + 四级安全光幕 + 独立落地 HMI 控制台',
    },
    functionSummary: {
      en: 'Establishes ISO 10218-2 robot perimeter safeguarding while placing operator HMI controls and pallet-reset buttons safely outside the motion envelope.',
      zh: '满足 ISO 10218-2 机器人围栏防护规范，将触控屏与复位按钮独立布置于安全包络之外。',
    },
    keySpecs: [
      { label: { en: 'Light Curtain', zh: '出口光幕' }, value: { en: 'Muting Type-4 dual bollards', zh: '四级双柱带屏蔽安全光幕' } },
      { label: { en: 'HMI Placement', zh: '控制台位置' }, value: { en: 'Standalone outside fence (1.42 m)', zh: '围栏外落地立柱 (高 1.42 m)' } },
    ],
    commonPitfall: {
      en: 'Incorrect muting sensor angle lets forklifts trip emergency stops repeatedly on pallet exit.',
      zh: '屏蔽光电角度偏差会导致叉车出垛时频繁误触发安全光幕急停。',
    },
    getExplodeOffset: (flowSign) => [-0.25 * flowSign, 0.28, 0.48],
  },
];
