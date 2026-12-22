import type { BilingualText, Language } from './types';

export function t(text: BilingualText, lang: Language): string {
  return text[lang];
}

export interface StudioDictionary {
  appTitle: string;
  appSubtitle: string;
  shareSnapshot: string;
  shareCopied: string;
  exportFourView: string;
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
}

export const UI_STRINGS: Record<Language, StudioDictionary> = {
  en: {
    appTitle: 'Process-Simulator',
    appSubtitle: '3D CAD Process & Packaging Engineering Studio',
    shareSnapshot: 'Share URL',
    shareCopied: 'Snapshot URL Copied',
    exportFourView: 'Export 4-View Sheet',
    exportingSheet: 'Rendering 4-View...',
    presentationMode: 'Present',
    exitPresentation: 'Exit Present',
    presetsTitle: 'Industry Presets',
    solverTitle: 'Sizing & Reverse Solver',
    parametersTitle: 'Process & Product Parameters',
    visualizationTitle: 'Cutaway & Exploded Assembly',
    explodeLabel: 'Exploded View',
    guardOpacityLabel: 'Safety Guard Opacity',
    showSpecPins: '3D Spec Callout Pins',
    showPorts: 'Standard Line Ports (1u=1m)',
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
    portsSectionTitle: 'Line Coupling Ports (1u = 1m)',
    warningsTitle: 'Engineering Advisories',
    nominalOperation: 'Within Nominal Window',
    viewCubeHeader: '14-View CAD Navigator',
    facesGroup: '6 Ortho Faces',
    cornersGroup: '8 Iso Corners',
    solvedBadge: 'Auto-Solved',
    scaleBadge: 'Scale 1u = 1.00 m',
    close: 'Close',
  },
  zh: {
    appTitle: 'Process-Simulator',
    appSubtitle: '3D 工程技术插画工艺与包装仿真工作台',
    shareSnapshot: '分享快照链接',
    shareCopied: '已复制参数快照链接',
    exportFourView: '导出四视图工程图',
    exportingSheet: '正在合成四视图...',
    presentationMode: '演示模式',
    exitPresentation: '退出演示',
    presetsTitle: '行业典型预设',
    solverTitle: '正/反向选型模式 (Solver)',
    parametersTitle: '工艺与产品几何参数',
    visualizationTitle: '透明剖视与爆炸拆解',
    explodeLabel: '爆炸拆解度 (Explode)',
    guardOpacityLabel: '联锁防护罩不透明度',
    showSpecPins: '3D 规格引线标号',
    showPorts: '标准产线接口 (1u=1m)',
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
    portsSectionTitle: '标准产线对接端口 (1u = 1m)',
    warningsTitle: '工程边界软提示',
    nominalOperation: '处于推荐工况区间',
    viewCubeHeader: '14 视角 CAD 导航仪',
    facesGroup: '6 正交面',
    cornersGroup: '8 等轴测角',
    solvedBadge: '自动反推',
    scaleBadge: '比例 1u = 1.00 m',
    close: '关闭',
  },
};
