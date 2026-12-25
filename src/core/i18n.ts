import type { BilingualText, EquipmentArchetype, Language } from './types';

export function t(text: BilingualText, lang: Language): string {
  return text[lang];
}

export interface StudioDictionary {
  appTitle: string;
  appSubtitle: string;
  shareSnapshot: string;
  shareCopied: string;
  exportFourView: string;
  exportMenu: string;
  exportingSheet: string;
  presentationMode: string;
  exitPresentation: string;
  presetsTitle: string;
  solverTitle: string;
  parametersTitle: string;
  visualizationTitle: string;
  explodeLabel: string;
  guardOpacityLabel: string;
  showSpecPins: string;
  showPorts: string;
  resetDefaults: string;
  play: string;
  pause: string;
  resetSim: string;
  speed: string;
  flowL2R: string;
  flowR2L: string;
  perspective: string;
  orthographic: string;
  specInspectorTitle: string;
  specInspectorHint: string;
  materialLabel: string;
  functionLabel: string;
  watchoutLabel: string;
  portsSectionTitle: string;
  warningsTitle: string;
  nominalOperation: string;
  viewCubeHeader: string;
  facesGroup: string;
  cornersGroup: string;
  solvedBadge: string;
  scaleBadge: string;
  close: string;
  copySpecMd: string;
  copyExcelTsv: string;
  copied: string;
  copyCard: string;
  compareSnapshots: string;
  slideWhitePng: string;
  slideTransparentPng: string;
  exportDxf: string;
  includeClearanceZones: string;
  projectMetaTitle: string;
  projectNameLabel: string;
  equipmentTagLabel: string;
  preparedByLabel: string;
  hygienicProfileTitle: string;
  basisAssumptionsTitle: string;
  romUtilitiesTitle: string;
  romBadge: string;
  sendToCasePacker: string;
  serviceEnvelopeLabel: string;
  vendorRefsButton: string;
  vendorRefsTitle: string;
  vendorRefsSubtitle: string;
  vendorRefsMatchesSetup: string;
  vendorRefsWatchYoutube: string;
  vendorRefsVendorSite: string;
  vendorRefsDisclaimer: string;
  vendorRefsSectionTitle: string;
  catalogButtonLabel: string;
  catalogTitle: string;
  catalogSubtitle: string;
  catalogSearchPlaceholder: string;
  catalogAllCategories: string;
  catalogNoMatches: string;
  catalogModelsCount: string;
  catalogComingSoon: string;
  archetypeLabels: Record<EquipmentArchetype, BilingualText>;
}

export const UI_STRINGS: Record<Language, StudioDictionary> = {
  en: {
    appTitle: 'Process-Simulator',
    appSubtitle: '3D CAD Process & Packaging Engineering Studio',
    shareSnapshot: 'Share URL',
    shareCopied: 'URL Copied',
    exportFourView: '4-View CAD Sheet (PNG)',
    exportMenu: 'Export',
    exportingSheet: 'Rendering...',
    presentationMode: 'Present',
    exitPresentation: 'Exit Present',
    presetsTitle: 'Industry Presets',
    solverTitle: 'Sizing & Reverse Solver',
    parametersTitle: 'Process & Product Parameters',
    visualizationTitle: 'Cutaway & Exploded Assembly',
    explodeLabel: 'Exploded View',
    guardOpacityLabel: 'Safety Guard Opacity',
    showSpecPins: '3D Spec Callout Pins',
    showPorts: 'Line Tie-In Ports',
    resetDefaults: 'Reset Parameters',
    play: 'Play',
    pause: 'Pause',
    resetSim: 'Zero Phase',
    speed: 'Speed',
    flowL2R: 'Flow L → R',
    flowR2L: 'Flow R → L',
    perspective: 'Persp',
    orthographic: 'Ortho',
    specInspectorTitle: 'Subassembly Engineering Spec',
    specInspectorHint: 'Click any numbered pin ①–⑨ or 3D subassembly to inspect specs & OEM watchouts.',
    materialLabel: 'Construction Material',
    functionLabel: 'Mechanical / Process Function',
    watchoutLabel: 'Engineering Watchout',
    portsSectionTitle: 'Line Tie-In Ports',
    warningsTitle: 'Engineering Advisories',
    nominalOperation: 'Within Nominal Window',
    viewCubeHeader: '14-View CAD Navigator',
    facesGroup: '6 Ortho Faces',
    cornersGroup: '8 Iso Corners',
    solvedBadge: 'Auto-Solved',
    scaleBadge: 'Scale 1:1',
    close: 'Close',
    copySpecMd: 'Copy Spec (MD)',
    copyExcelTsv: 'Copy Excel (TSV)',
    copied: 'Copied',
    copyCard: 'Copy',
    compareSnapshots: 'Compare',
    slideWhitePng: 'Slide PNG (White BG)',
    slideTransparentPng: 'Slide PNG (Transparent)',
    exportDxf: '2D Footprint (DXF 1:1)',
    includeClearanceZones: 'Include clearance zones in 4-View',
    projectMetaTitle: 'Title Block Info (Optional)',
    projectNameLabel: 'Project / Plant',
    equipmentTagLabel: 'Equipment Tag',
    preparedByLabel: 'Prepared By',
    hygienicProfileTitle: 'Hygienic Environment',
    basisAssumptionsTitle: 'Basis & Assumptions',
    romUtilitiesTitle: 'Preliminary Utilities & Load',
    romBadge: 'ROM Est.',
    sendToCasePacker: 'Send to Downstream Case Packer →',
    serviceEnvelopeLabel: 'Total Service Envelope',
    vendorRefsButton: 'OEM Refs',
    vendorRefsTitle: 'Real OEM Solution References',
    vendorRefsSubtitle: 'External links to real vendor demos for workflow & solution benchmarking.',
    vendorRefsMatchesSetup: 'Matches Setup',
    vendorRefsWatchYoutube: 'YouTube Demo',
    vendorRefsVendorSite: 'OEM Solution Page',
    vendorRefsDisclaimer: 'Reference links only for process & mechanism benchmarking — not commercial endorsement.',
    vendorRefsSectionTitle: 'Real OEM References',
    catalogButtonLabel: 'Switch equipment model',
    catalogTitle: 'Equipment Catalog',
    catalogSubtitle: 'Standalone 3D engineering simulators grouped by equipment type',
    catalogSearchPlaceholder: 'Search by name, model code, or keyword...',
    catalogAllCategories: 'All',
    catalogNoMatches: 'No matching equipment models found.',
    catalogModelsCount: 'models',
    catalogComingSoon: 'Planned',
    archetypeLabels: {
      'continuous-line': { en: 'Continuous Line', zh: '连续流式' },
      'cutaway-vessel': { en: 'Cutaway Vessel', zh: '实心剖视容器' },
      'intermittent-cell': { en: 'Intermittent Cell', zh: '间歇多轴单元' },
      hybrid: { en: 'Hybrid System', zh: '混合架构' },
    },
  },
  zh: {
    appTitle: 'Process-Simulator',
    appSubtitle: '3D 工程技术插画工艺与包装仿真工作台',
    shareSnapshot: '分享快照链接',
    shareCopied: '已复制链接',
    exportFourView: '四视图工程图 (PNG)',
    exportMenu: '导出',
    exportingSheet: '正在渲染...',
    presentationMode: '演示模式',
    exitPresentation: '退出演示',
    presetsTitle: '行业典型预设',
    solverTitle: '正/反向选型模式',
    parametersTitle: '工艺与产品几何参数',
    visualizationTitle: '透明剖视与爆炸拆解',
    explodeLabel: '爆炸拆解度',
    guardOpacityLabel: '联锁防护罩不透明度',
    showSpecPins: '3D 规格引线标号',
    showPorts: '产线对接端口',
    resetDefaults: '恢复默认参数',
    play: '运行',
    pause: '暂停',
    resetSim: '相位归零',
    speed: '倍速',
    flowL2R: '左 → 右进料',
    flowR2L: '右 → 左进料',
    perspective: '透视',
    orthographic: '正交',
    specInspectorTitle: '子装配体工程规格卡',
    specInspectorHint: '点击 3D 场景中的标号 ①–⑨ 或任意子部件，查看材质规格与选型防坑提示。',
    materialLabel: '主体材质与表面标准',
    functionLabel: '机械 / 工艺职能',
    watchoutLabel: '工程选型沟通误区',
    portsSectionTitle: '产线对接端口',
    warningsTitle: '工程边界软提示',
    nominalOperation: '处于推荐工况区间',
    viewCubeHeader: '14 视角 CAD 导航仪',
    facesGroup: '6 正交面',
    cornersGroup: '8 等轴测角',
    solvedBadge: '自动反推',
    scaleBadge: '比例 1:1',
    close: '关闭',
    copySpecMd: '复制规格 (MD)',
    copyExcelTsv: '复制表格 (TSV)',
    copied: '已复制',
    copyCard: '复制',
    compareSnapshots: '方案对比',
    slideWhitePng: '演示截图 (白底 PNG)',
    slideTransparentPng: '演示截图 (透明 PNG)',
    exportDxf: '2D 平面图块 (DXF 1:1)',
    includeClearanceZones: '四视图含检修安全通道',
    projectMetaTitle: '图框信息（可选）',
    projectNameLabel: '项目 / 车间名称',
    equipmentTagLabel: '设备位号 (Tag)',
    preparedByLabel: '编制人',
    hygienicProfileTitle: '车间卫生与防护等级',
    basisAssumptionsTitle: '计算基准与假设参数',
    romUtilitiesTitle: '估算公用工程与载荷',
    romBadge: '初估 ROM',
    sendToCasePacker: '同步参数至下游自动装箱机 →',
    serviceEnvelopeLabel: '含通道总占地包络',
    vendorRefsButton: 'OEM 参考',
    vendorRefsTitle: '真实 OEM 供应商方案参考',
    vendorRefsSubtitle: '真实设备供应商外链，辅助对照工艺流程与潜在商用方案。',
    vendorRefsMatchesSetup: '匹配当前工况',
    vendorRefsWatchYoutube: 'YouTube 演示',
    vendorRefsVendorSite: '供应商官网方案',
    vendorRefsDisclaimer: '仅供工艺原理与潜在商用方案参考，不构成特定品牌采购背书。',
    vendorRefsSectionTitle: '真实 OEM 方案参考',
    catalogButtonLabel: '切换设备模型',
    catalogTitle: '设备模型库',
    catalogSubtitle: '按设备类型分类的独立 3D 工程仿真单机',
    catalogSearchPlaceholder: '搜索中英文名称、型号或关键词…',
    catalogAllCategories: '全部',
    catalogNoMatches: '未找到匹配的设备模型。',
    catalogModelsCount: '台模型',
    catalogComingSoon: '待上线',
    archetypeLabels: {
      'continuous-line': { en: 'Continuous Line', zh: '连续流式' },
      'cutaway-vessel': { en: 'Cutaway Vessel', zh: '实心剖视容器' },
      'intermittent-cell': { en: 'Intermittent Cell', zh: '间歇多轴单元' },
      hybrid: { en: 'Hybrid System', zh: '混合架构' },
    },
  },
};
