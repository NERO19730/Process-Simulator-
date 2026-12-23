import type {
  AssumptionSummaryItem,
  BoundingEnvelope,
  EquipmentId,
  EquipmentPort,
  FlowDirection,
  HygienicProfile,
  Language,
  MetricCardData,
  PinnedSnapshot,
  ProjectMeta,
  ServiceEnvelope2D,
  SoftWarning,
  SubassemblySpec,
  UnitSystem,
  UtilityEstimateItem,
} from './types';
import { HYGIENIC_PROFILES } from './hygienicProfiles';
import { formatCoord3M, formatEnvelopeM, formatLengthM } from './units';
import { t } from './i18n';

export interface SpecExportPayload {
  equipmentId: EquipmentId;
  code: string;
  title: string;
  hygienicProfile: HygienicProfile;
  flowDirection: FlowDirection;
  solverSummary: string;
  lang: Language;
  units: UnitSystem;
  projectMeta: ProjectMeta;
  envelope: BoundingEnvelope;
  serviceEnvelope: ServiceEnvelope2D;
  metrics: readonly MetricCardData[];
  utilities: readonly UtilityEstimateItem[];
  warnings: readonly SoftWarning[];
  ports: readonly EquipmentPort[];
  specs: readonly SubassemblySpec[];
  assumptions: readonly AssumptionSummaryItem[];
  shareUrl: string;
}

/**
 * Generates a structured Markdown specification snippet for pasting into any custom
 * Word/Confluence/Notion URS draft or RFQ email. Never truncates material specs or warnings.
 */
export function buildMarkdownSpecSnippet(payload: SpecExportPayload): string {
  const {
    code,
    title,
    hygienicProfile,
    flowDirection,
    solverSummary,
    lang,
    units,
    projectMeta,
    envelope,
    serviceEnvelope,
    metrics,
    utilities,
    warnings,
    ports,
    specs,
    assumptions,
    shareUrl,
  } = payload;

  const isZh = lang === 'zh';
  const prof = HYGIENIC_PROFILES[hygienicProfile];
  const lines: string[] = [];

  lines.push(`# ${title} (${code})`);
  if (projectMeta.projectName || projectMeta.equipmentTag || projectMeta.preparedBy) {
    lines.push('');
    if (projectMeta.projectName) {
      lines.push(`- **${isZh ? '项目/车间' : 'Project / Plant'}:** ${projectMeta.projectName}`);
    }
    if (projectMeta.equipmentTag) {
      lines.push(`- **${isZh ? '设备位号' : 'Equipment Tag'}:** ${projectMeta.equipmentTag}`);
    }
    if (projectMeta.preparedBy) {
      lines.push(`- **${isZh ? '编制人' : 'Prepared By'}:** ${projectMeta.preparedBy}`);
    }
  }
  lines.push(`- **${isZh ? '卫生/防护等级' : 'Hygienic Environment'}:** ${t(prof.label, lang)}`);
  lines.push(`- **${isZh ? '物流方向' : 'Flow Direction'}:** ${flowDirection === 'L2R' ? 'L → R' : 'R → L'} · ${solverSummary}`);
  lines.push(`- **${isZh ? '物理外廓 (L×W×H)' : 'Physical Footprint (L×W×H)'}:** ${formatEnvelopeM(envelope.lengthM, envelope.widthM, envelope.heightM, units)}`);
  lines.push(
    `- **${isZh ? '含通道总占地 (L×W)' : 'Total Service Envelope (L×W)'}:** ${formatLengthM(serviceEnvelope.lengthM, units)} × ${formatLengthM(serviceEnvelope.widthM, units)}`,
  );

  lines.push('');
  lines.push(`## ${isZh ? '1. 关键工艺指标 (Design Basis & KPIs)' : '1. Design Basis & Key Metrics'}`);
  lines.push(`| ${isZh ? '参数' : 'Metric'} | ${isZh ? '数值' : 'Value'} | ${isZh ? '说明' : 'Notes'} |`);
  lines.push('| :--- | :--- | :--- |');
  for (const m of metrics) {
    const val = units === 'imperial' ? m.imperialValue : m.metricValue;
    const sub = units === 'imperial' && m.imperialSublabel ? m.imperialSublabel : m.sublabel;
    lines.push(`| ${t(m.label, lang)} | ${val} | ${sub ? t(sub, lang) : ''} |`);
  }

  lines.push('');
  lines.push(`## ${isZh ? '2. 公用工程与载荷估算 (ROM Preliminary)' : '2. Preliminary Utilities & Load (ROM Est.)'}`);
  lines.push(`| ${isZh ? '项目' : 'Utility / Load'} | ${isZh ? '估算值' : 'Estimate'} | ${isZh ? '基准说明' : 'Basis'} |`);
  lines.push('| :--- | :--- | :--- |');
  for (const u of utilities) {
    const val = units === 'imperial' ? u.imperialValue : u.metricValue;
    lines.push(`| ${t(u.label, lang)} | ${val} | ${u.basisNote ? t(u.basisNote, lang) : ''} |`);
  }

  if (warnings.length > 0) {
    lines.push('');
    lines.push(`## ${isZh ? '3. 工程边界提示 (Active Advisories)' : '3. Active Engineering Advisories'}`);
    for (const w of warnings) {
      lines.push(`- **[${w.severity.toUpperCase()}] ${t(w.title, lang)}:** ${t(w.detail, lang)}`);
    }
  }

  lines.push('');
  lines.push(`## ${warnings.length > 0 ? '4' : '3'}. ${isZh ? '产线对接端口 (Line Tie-In Ports)' : 'Line Tie-In Ports'}`);
  lines.push(`| ${isZh ? '端口' : 'Port'} | ${isZh ? '介质' : 'Media'} | ${isZh ? '坐标' : 'Position'} | ${isZh ? '接口说明' : 'Connection Spec'} |`);
  lines.push('| :--- | :--- | :--- | :--- |');
  for (const p of ports) {
    const media = p.mediaLabel ? t(p.mediaLabel, lang) : p.media;
    const specNote = p.connectionSpec ? t(p.connectionSpec, lang) : '';
    lines.push(`| ${t(p.label, lang)} | ${media} | ${formatCoord3M(p.position, units)} | ${specNote} |`);
  }

  lines.push('');
  lines.push(`## ${warnings.length > 0 ? '5' : '4'}. ${isZh ? '子装配体材质与防坑条款 (Subassembly Specs)' : 'Subassembly Materials & Engineering Watchouts'}`);
  for (const s of specs) {
    lines.push(`### ${s.index}. ${t(s.name, lang)} (${s.code})`);
    lines.push(`- **${isZh ? '材质' : 'Material'}:** ${t(s.materialSpec, lang)}`);
    lines.push(`- **${isZh ? '功能' : 'Function'}:** ${t(s.functionSummary, lang)}`);
    for (const ks of s.keySpecs) {
      lines.push(`- **${t(ks.label, lang)}:** ${t(ks.value, lang)}`);
    }
    lines.push(`- **${isZh ? '选型防坑' : 'URS Watchout'}:** ${t(s.commonPitfall, lang)}`);
    lines.push('');
  }

  lines.push(`## ${warnings.length > 0 ? '6' : '5'}. ${isZh ? '计算基准假设 (Calculation Assumptions)' : 'Calculation Assumptions'}`);
  for (const a of assumptions) {
    lines.push(`- **${t(a.label, lang)}:** ${a.value}`);
  }

  if (shareUrl) {
    lines.push('');
    lines.push(`> ${isZh ? '配置快照链接' : 'Interactive Configuration Snapshot'}: ${shareUrl}`);
  }

  return lines.join('\n');
}

/**
 * Generates a tab-separated value (TSV) table ready for direct paste into Excel or Google Sheets.
 */
export function buildExcelTsvTable(payload: SpecExportPayload): string {
  const { lang, units, metrics, utilities, warnings, ports, specs, assumptions, envelope, serviceEnvelope, projectMeta, title, code, hygienicProfile } = payload;
  const rows: string[][] = [['Section', 'Item', 'Value', 'Notes']];
  const prof = HYGIENIC_PROFILES[hygienicProfile];

  rows.push(['Header', 'Equipment', `${title} (${code})`, '']);
  if (projectMeta.projectName) rows.push(['Header', 'Project / Plant', projectMeta.projectName, '']);
  if (projectMeta.equipmentTag) rows.push(['Header', 'Equipment Tag', projectMeta.equipmentTag, '']);
  if (projectMeta.preparedBy) rows.push(['Header', 'Prepared By', projectMeta.preparedBy, '']);
  rows.push(['Header', 'Hygienic Environment', t(prof.label, lang), prof.ipRating]);
  rows.push([
    'Envelope',
    'Physical Machine (L×W×H)',
    formatEnvelopeM(envelope.lengthM, envelope.widthM, envelope.heightM, units),
    'Excludes explode offset',
  ]);
  rows.push([
    'Envelope',
    'Total Service Envelope (L×W)',
    `${formatLengthM(serviceEnvelope.lengthM, units)} × ${formatLengthM(serviceEnvelope.widthM, units)}`,
    'Includes operator & maintenance aisles',
  ]);

  for (const m of metrics) {
    const val = units === 'imperial' ? m.imperialValue : m.metricValue;
    const sub = units === 'imperial' && m.imperialSublabel ? m.imperialSublabel : m.sublabel;
    rows.push(['KPI', t(m.label, lang), val, sub ? t(sub, lang) : '']);
  }

  for (const u of utilities) {
    const val = units === 'imperial' ? u.imperialValue : u.metricValue;
    rows.push(['Utility (ROM)', t(u.label, lang), val, u.basisNote ? t(u.basisNote, lang) : '']);
  }

  for (const w of warnings) {
    rows.push([`Advisory (${w.severity})`, t(w.title, lang), t(w.detail, lang), '']);
  }

  for (const p of ports) {
    rows.push([
      'Port Tie-In',
      t(p.label, lang),
      formatCoord3M(p.position, units),
      `${p.mediaLabel ? t(p.mediaLabel, lang) : p.media}${p.connectionSpec ? ` — ${t(p.connectionSpec, lang)}` : ''}`,
    ]);
  }

  for (const s of specs) {
    rows.push([
      `Subassembly #${s.index}`,
      t(s.name, lang),
      t(s.materialSpec, lang),
      `Watchout: ${t(s.commonPitfall, lang)}`,
    ]);
  }

  for (const a of assumptions) {
    rows.push(['Assumption', t(a.label, lang), a.value, '']);
  }

  return rows
    .map((cols) => cols.map((c) => c.replace(/\r?\n|\t/g, ' ')).join('\t'))
    .join('\n');
}

export function buildSingleSubassemblySnippet(spec: SubassemblySpec, lang: Language): string {
  const isZh = lang === 'zh';
  const lines = [
    `### ${spec.index}. ${t(spec.name, lang)} (${spec.code})`,
    `- **${isZh ? '材质规格' : 'Material'}:** ${t(spec.materialSpec, lang)}`,
    `- **${isZh ? '工艺/机械功能' : 'Function'}:** ${t(spec.functionSummary, lang)}`,
    ...spec.keySpecs.map((ks) => `- **${t(ks.label, lang)}:** ${t(ks.value, lang)}`),
    `- **${isZh ? '选型防坑条款' : 'Engineering Watchout'}:** ${t(spec.commonPitfall, lang)}`,
  ];
  return lines.join('\n');
}

export function buildSnapshotComparisonTsv(
  snapshots: readonly PinnedSnapshot[],
  units: UnitSystem,
  lang: Language,
): string {
  if (snapshots.length === 0) return '';
  const header = ['Parameter', ...snapshots.map((s) => s.label)];
  const rows: string[][] = [header];

  rows.push(['Equipment', ...snapshots.map((s) => s.equipmentId)]);
  rows.push(['Hygienic Profile', ...snapshots.map((s) => t(HYGIENIC_PROFILES[s.hygienicProfile].shortLabel, lang))]);
  rows.push([
    'Physical Footprint',
    ...snapshots.map((s) => (units === 'imperial' ? s.envelopeLabelImperial : s.envelopeLabelMetric)),
  ]);
  rows.push(['Advisories Count', ...snapshots.map((s) => String(s.warningsCount))]);

  const metricIds = Array.from(new Set(snapshots.flatMap((s) => s.metrics.map((m) => m.id))));
  for (const id of metricIds) {
    const sample = snapshots.flatMap((s) => s.metrics).find((m) => m.id === id);
    if (!sample) continue;
    rows.push([
      t(sample.label, lang),
      ...snapshots.map((s) => {
        const hit = s.metrics.find((m) => m.id === id);
        if (!hit) return '—';
        return units === 'imperial' ? hit.imperialValue : hit.metricValue;
      }),
    ]);
  }

  const utilIds = Array.from(new Set(snapshots.flatMap((s) => s.utilities.map((u) => u.id))));
  for (const id of utilIds) {
    const sample = snapshots.flatMap((s) => s.utilities).find((u) => u.id === id);
    if (!sample) continue;
    rows.push([
      `ROM: ${t(sample.label, lang)}`,
      ...snapshots.map((s) => {
        const hit = s.utilities.find((u) => u.id === id);
        if (!hit) return '—';
        return units === 'imperial' ? hit.imperialValue : hit.metricValue;
      }),
    ]);
  }

  return rows
    .map((cols) => cols.map((c) => c.replace(/\r?\n|\t/g, ' ')).join('\t'))
    .join('\n');
}

export async function copyTextToClipboard(text: string): Promise<boolean> {
  if (typeof navigator !== 'undefined' && navigator.clipboard?.writeText) {
    try {
      await navigator.clipboard.writeText(text);
      return true;
    } catch {
      // Fallback below
    }
  }
  if (typeof document !== 'undefined') {
    const ta = document.createElement('textarea');
    ta.value = text;
    ta.style.position = 'fixed';
    ta.style.left = '-9999px';
    document.body.appendChild(ta);
    ta.focus();
    ta.select();
    try {
      const ok = document.execCommand('copy');
      document.body.removeChild(ta);
      return ok;
    } catch {
      document.body.removeChild(ta);
      return false;
    }
  }
  return false;
}
