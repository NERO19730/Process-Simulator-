import React, { useEffect, useRef, useState } from 'react';
import {
  BookOpen,
  Box,
  Camera,
  Check,
  ChevronDown,
  Columns2,
  Copy,
  Download,
  FileCode2,
  FileSpreadsheet,
  Languages,
  Maximize2,
  Minimize2,
  Ruler,
  Share2,
} from 'lucide-react';
import type { ActiveEquipmentDescriptor } from '../viewport/SceneViewport';
import { UI_STRINGS, t } from '../../core/i18n';
import { useSimulatorStore } from '../../core/store';
import { viewportBridge } from '../../core/cameraBus';
import { downloadDxfFile, generateTopViewDxf } from '../../core/dxfExport';
import {
  buildExcelTsvTable,
  buildMarkdownSpecSnippet,
  copyTextToClipboard,
  type SpecExportPayload,
} from '../../core/specClipboard';
import { EQUIPMENT_CATALOG } from '../../equipment/registry';

export interface HeaderProps {
  descriptor: ActiveEquipmentDescriptor;
}

export const Header: React.FC<HeaderProps> = ({ descriptor }) => {
  const equipmentId = useSimulatorStore((s) => s.equipmentId);
  const setEquipmentId = useSimulatorStore((s) => s.setEquipmentId);
  const lang = useSimulatorStore((s) => s.lang);
  const setLang = useSimulatorStore((s) => s.setLang);
  const units = useSimulatorStore((s) => s.units);
  const setUnits = useSimulatorStore((s) => s.setUnits);
  const presentationMode = useSimulatorStore((s) => s.presentationMode);
  const setPresentationMode = useSimulatorStore((s) => s.setPresentationMode);
  const includeClearanceInExport = useSimulatorStore((s) => s.includeClearanceInExport);
  const setIncludeClearanceInExport = useSimulatorStore((s) => s.setIncludeClearanceInExport);
  const projectMeta = useSimulatorStore((s) => s.projectMeta);
  const updateProjectMeta = useSimulatorStore((s) => s.updateProjectMeta);
  const pinnedSnapshots = useSimulatorStore((s) => s.pinnedSnapshots);
  const setCompareModalOpen = useSimulatorStore((s) => s.setCompareModalOpen);
  const vendorRefsOpen = useSimulatorStore((s) => s.vendorRefsOpen);
  const toggleVendorRefsOpen = useSimulatorStore((s) => s.toggleVendorRefsOpen);
  const getShareableUrl = useSimulatorStore((s) => s.getShareableUrl);

  const [copied, setCopied] = useState(false);
  const [exportMenuOpen, setExportMenuOpen] = useState(false);
  const [exporting, setExporting] = useState(false);
  const [exportFeedback, setExportFeedback] = useState<string | null>(null);
  const [exportError, setExportError] = useState<string | null>(null);
  const menuRef = useRef<HTMLDivElement | null>(null);

  const ui = UI_STRINGS[lang];

  useEffect(() => {
    if (!exportMenuOpen) return;
    const onDocClick = (e: MouseEvent) => {
      if (menuRef.current && !menuRef.current.contains(e.target as Node)) {
        setExportMenuOpen(false);
      }
    };
    document.addEventListener('mousedown', onDocClick);
    return () => document.removeEventListener('mousedown', onDocClick);
  }, [exportMenuOpen]);

  const buildSpecPayload = (): SpecExportPayload => ({
    equipmentId: descriptor.equipmentId,
    code: descriptor.code,
    title: descriptor.title,
    hygienicProfile: descriptor.hygienicProfile,
    flowDirection: descriptor.flowDirection,
    solverSummary: descriptor.solverSummary,
    lang,
    units,
    projectMeta,
    envelope: descriptor.envelope,
    serviceEnvelope: descriptor.serviceEnvelope,
    metrics: descriptor.metrics,
    utilities: descriptor.utilities,
    warnings: descriptor.warnings,
    ports: descriptor.ports,
    specs: descriptor.specs,
    assumptions: descriptor.assumptions,
    shareUrl: getShareableUrl(),
  });

  const flashFeedback = (msg: string) => {
    setExportFeedback(msg);
    setExportError(null);
    window.setTimeout(() => setExportFeedback(null), 2000);
  };

  const handleShare = async () => {
    const url = getShareableUrl();
    await copyTextToClipboard(url);
    setCopied(true);
    window.setTimeout(() => setCopied(false), 2000);
  };

  const handleExportFourView = async () => {
    if (exporting) return;
    setExporting(true);
    setExportError(null);
    try {
      await viewportBridge.triggerFourViewExport({
        includeClearanceZones: includeClearanceInExport,
        projectMeta,
      });
      flashFeedback(lang === 'zh' ? '四视图已导出' : '4-View exported');
    } catch (err) {
      setExportError(err instanceof Error ? err.message : 'Export failed');
    } finally {
      setExporting(false);
    }
  };

  const handleSlideCapture = async (background: 'white' | 'transparent') => {
    if (exporting) return;
    setExporting(true);
    setExportError(null);
    try {
      await viewportBridge.triggerSlideCapture({
        background,
        includeOverlays: includeClearanceInExport,
      });
      flashFeedback(lang === 'zh' ? '截图已导出' : 'Slide PNG saved');
    } catch (err) {
      setExportError(err instanceof Error ? err.message : 'Slide capture failed');
    } finally {
      setExporting(false);
    }
  };

  const handleDxfExport = () => {
    const dxf = generateTopViewDxf({
      equipmentId: descriptor.equipmentId,
      code: descriptor.code,
      title: descriptor.title,
      flowDirection: descriptor.flowDirection,
      units,
      envelope: descriptor.envelope,
      serviceEnvelope: descriptor.serviceEnvelope,
      clearanceZones: descriptor.clearanceZones,
      ports: descriptor.ports,
      projectMeta,
    });
    const slug = (projectMeta.equipmentTag || descriptor.code).toLowerCase().replace(/[^a-z0-9-]+/g, '-');
    downloadDxfFile(dxf, `process-simulator-${slug}-${units}-top.dxf`);
    flashFeedback(lang === 'zh' ? 'DXF 已导出' : 'DXF downloaded');
  };

  const handleCopyMd = async () => {
    await copyTextToClipboard(buildMarkdownSpecSnippet(buildSpecPayload()));
    flashFeedback(lang === 'zh' ? 'Markdown 已复制' : 'Markdown copied');
  };

  const handleCopyTsv = async () => {
    await copyTextToClipboard(buildExcelTsvTable(buildSpecPayload()));
    flashFeedback(lang === 'zh' ? 'Excel 表格已复制' : 'TSV copied');
  };

  return (
    <header className="z-40 flex h-11 shrink-0 items-center justify-between gap-2 border-b border-slate-200/90 bg-white/92 px-3.5 backdrop-blur-md whitespace-nowrap">
      {/* Brand */}
      <div className="flex items-center gap-2 shrink-0">
        <div className="flex h-6.5 w-6.5 items-center justify-center rounded-lg bg-slate-900 text-sky-400">
          <Box className="h-3.5 w-3.5" aria-hidden="true" />
        </div>
        <span className="text-[13px] font-extrabold tracking-tight text-slate-900">
          {ui.appTitle}
        </span>
      </div>

      {/* Equipment Switcher */}
      <nav
        aria-label="Equipment Selector"
        className="flex items-center gap-0.5 rounded-full border border-slate-200 bg-slate-100/90 p-0.5"
      >
        {EQUIPMENT_CATALOG.map((item) => {
          const active = equipmentId === item.id;
          return (
            <button
              key={item.id}
              type="button"
              disabled={!item.available}
              data-equipment-tab={item.id}
              onClick={() => item.available && setEquipmentId(item.id)}
              className={`rounded-full px-3 py-1 text-xs font-semibold transition-all whitespace-nowrap ${
                active
                  ? 'bg-white text-slate-900 shadow-xs cursor-pointer'
                  : item.available
                    ? 'text-slate-600 hover:text-slate-900 cursor-pointer'
                    : 'text-slate-400 cursor-not-allowed opacity-60'
              }`}
            >
              {t(item.shortName, lang)}
            </button>
          );
        })}
      </nav>

      {/* Right Utility Bar */}
      <div className="flex items-center gap-1.5 shrink-0">
        <button
          type="button"
          data-testid="toggle-lang"
          onClick={() => setLang(lang === 'en' ? 'zh' : 'en')}
          className="flex items-center gap-1 rounded-full border border-slate-200 bg-slate-50 px-2 py-1 text-[11px] font-semibold text-slate-700 hover:border-sky-400 hover:bg-sky-50 cursor-pointer whitespace-nowrap"
          title="Switch Language (EN / 中文)"
        >
          <Languages className="h-3.5 w-3.5 text-sky-600" aria-hidden="true" />
          <span>{lang === 'en' ? 'EN/ZH' : '中文/EN'}</span>
        </button>

        <button
          type="button"
          data-testid="toggle-units"
          onClick={() => setUnits(units === 'metric' ? 'imperial' : 'metric')}
          className="flex items-center gap-1 rounded-full border border-slate-200 bg-slate-50 px-2 py-1 text-[11px] font-semibold text-slate-700 hover:border-sky-400 hover:bg-sky-50 cursor-pointer whitespace-nowrap"
          title="Toggle Metric / Imperial Units"
        >
          <Ruler className="h-3.5 w-3.5 text-sky-600" aria-hidden="true" />
          <span>{units === 'metric' ? 'mm' : 'in'}</span>
        </button>

        <button
          type="button"
          data-testid="open-compare-btn"
          onClick={() => setCompareModalOpen(true)}
          className="flex items-center gap-1 rounded-full border border-slate-200 bg-white px-2.5 py-1 text-[11px] font-semibold text-slate-700 hover:border-sky-400 hover:bg-sky-50 cursor-pointer whitespace-nowrap"
          title={ui.compareSnapshots}
        >
          <Columns2 className="h-3.5 w-3.5 text-slate-600" aria-hidden="true" />
          <span className="hidden md:inline">
            {ui.compareSnapshots}
            {pinnedSnapshots.length > 0 ? ` (${pinnedSnapshots.length})` : ''}
          </span>
        </button>

        {descriptor.vendorReferences.length > 0 && (
          <button
            type="button"
            data-testid="toggle-vendor-refs-btn"
            aria-expanded={vendorRefsOpen}
            onClick={toggleVendorRefsOpen}
            className={`flex items-center gap-1 rounded-full border px-2.5 py-1 text-[11px] font-semibold transition-colors cursor-pointer whitespace-nowrap ${
              vendorRefsOpen
                ? 'border-sky-500 bg-sky-50 text-sky-800'
                : 'border-slate-200 bg-white text-slate-700 hover:border-sky-400 hover:bg-sky-50'
            }`}
            title={ui.vendorRefsTitle}
          >
            <BookOpen className="h-3.5 w-3.5 text-sky-600" aria-hidden="true" />
            <span className="hidden md:inline">
              {ui.vendorRefsButton} ({descriptor.vendorReferences.length})
            </span>
          </button>
        )}

        <button
          type="button"
          data-testid="share-url-btn"
          onClick={handleShare}
          className={`flex items-center gap-1 rounded-full border px-2.5 py-1 text-[11px] font-semibold transition-colors cursor-pointer whitespace-nowrap ${
            copied
              ? 'border-emerald-400 bg-emerald-50 text-emerald-700'
              : 'border-slate-200 bg-white text-slate-700 hover:border-sky-400 hover:bg-sky-50'
          }`}
          title={ui.shareSnapshot}
        >
          {copied ? (
            <Check className="h-3.5 w-3.5 text-emerald-600" />
          ) : (
            <Share2 className="h-3.5 w-3.5 text-slate-600" />
          )}
          <span className="hidden lg:inline">{copied ? ui.shareCopied : lang === 'zh' ? '分享' : 'Share'}</span>
        </button>

        {/* Export Dropdown Menu */}
        <div ref={menuRef} className="relative">
          <button
            type="button"
            data-testid="open-export-menu"
            onClick={() => setExportMenuOpen((v) => !v)}
            className="flex items-center gap-1 rounded-full bg-slate-900 px-2.5 py-1 text-[11px] font-semibold text-white transition-colors hover:bg-sky-700 cursor-pointer whitespace-nowrap"
          >
            <Download className="h-3.5 w-3.5" />
            <span>{exporting ? '...' : ui.exportMenu}</span>
            <ChevronDown className="h-3 w-3 opacity-80" />
          </button>

          {exportMenuOpen && (
            <div
              data-testid="export-menu-popover"
              className="absolute right-0 mt-2 w-[300px] rounded-2xl border border-slate-200/95 bg-white/98 p-3 shadow-2xl backdrop-blur-md whitespace-normal z-50"
            >
              {/* Optional Title Block Metadata */}
              <div className="mb-2.5 space-y-1.5 border-b border-slate-200 pb-2.5">
                <div className="text-[10px] font-bold tracking-wider text-slate-500 uppercase">
                  {ui.projectMetaTitle}
                </div>
                <input
                  type="text"
                  value={projectMeta.projectName}
                  onChange={(e) => updateProjectMeta({ projectName: e.target.value })}
                  placeholder={ui.projectNameLabel}
                  className="w-full rounded-lg border border-slate-200 bg-slate-50 px-2.5 py-1 text-[11px] text-slate-900 outline-none focus:border-sky-500 focus:bg-white"
                />
                <div className="grid grid-cols-2 gap-1.5">
                  <input
                    type="text"
                    value={projectMeta.equipmentTag}
                    onChange={(e) => updateProjectMeta({ equipmentTag: e.target.value })}
                    placeholder={ui.equipmentTagLabel}
                    className="w-full rounded-lg border border-slate-200 bg-slate-50 px-2 py-1 text-[11px] text-slate-900 outline-none focus:border-sky-500 focus:bg-white"
                  />
                  <input
                    type="text"
                    value={projectMeta.preparedBy}
                    onChange={(e) => updateProjectMeta({ preparedBy: e.target.value })}
                    placeholder={ui.preparedByLabel}
                    className="w-full rounded-lg border border-slate-200 bg-slate-50 px-2 py-1 text-[11px] text-slate-900 outline-none focus:border-sky-500 focus:bg-white"
                  />
                </div>
                <label className="flex items-center gap-2 pt-0.5 text-[11px] text-slate-700 cursor-pointer">
                  <input
                    type="checkbox"
                    checked={includeClearanceInExport}
                    onChange={(e) => setIncludeClearanceInExport(e.target.checked)}
                    className="rounded accent-sky-600"
                  />
                  <span>{ui.includeClearanceZones}</span>
                </label>
              </div>

              {/* Export Actions */}
              <div className="space-y-1">
                <button
                  type="button"
                  data-testid="export-4view-btn"
                  disabled={exporting}
                  onClick={handleExportFourView}
                  className="flex w-full items-center gap-2 rounded-lg bg-slate-900 px-2.5 py-1.5 text-left text-[11px] font-semibold text-white hover:bg-sky-700 disabled:opacity-60 cursor-pointer"
                >
                  <Download className="h-3.5 w-3.5 shrink-0" />
                  <span>{ui.exportFourView}</span>
                </button>
                <button
                  type="button"
                  data-testid="export-slide-white-btn"
                  disabled={exporting}
                  onClick={() => handleSlideCapture('white')}
                  className="flex w-full items-center gap-2 rounded-lg border border-slate-200 bg-white px-2.5 py-1.5 text-left text-[11px] font-semibold text-slate-800 hover:border-sky-400 hover:bg-sky-50 disabled:opacity-60 cursor-pointer"
                >
                  <Camera className="h-3.5 w-3.5 shrink-0 text-sky-600" />
                  <span>{ui.slideWhitePng}</span>
                </button>
                <button
                  type="button"
                  data-testid="export-slide-transparent-btn"
                  disabled={exporting}
                  onClick={() => handleSlideCapture('transparent')}
                  className="flex w-full items-center gap-2 rounded-lg border border-slate-200 bg-white px-2.5 py-1.5 text-left text-[11px] font-semibold text-slate-800 hover:border-sky-400 hover:bg-sky-50 disabled:opacity-60 cursor-pointer"
                >
                  <Camera className="h-3.5 w-3.5 shrink-0 text-slate-500" />
                  <span>{ui.slideTransparentPng}</span>
                </button>
                <button
                  type="button"
                  data-testid="export-dxf-btn"
                  onClick={handleDxfExport}
                  className="flex w-full items-center gap-2 rounded-lg border border-slate-200 bg-white px-2.5 py-1.5 text-left text-[11px] font-semibold text-slate-800 hover:border-amber-400 hover:bg-amber-50 cursor-pointer"
                >
                  <FileCode2 className="h-3.5 w-3.5 shrink-0 text-amber-600" />
                  <span>{ui.exportDxf}</span>
                </button>
                <div className="my-1 border-t border-slate-200 pt-1 grid grid-cols-2 gap-1">
                  <button
                    type="button"
                    data-testid="export-copy-md-btn"
                    onClick={handleCopyMd}
                    className="flex items-center justify-center gap-1 rounded-lg border border-slate-200 bg-slate-50 px-2 py-1.5 text-[10px] font-bold text-slate-700 hover:border-sky-400 hover:bg-sky-50 cursor-pointer"
                  >
                    <Copy className="h-3 w-3 text-sky-600" />
                    <span>{lang === 'zh' ? '复制 MD' : 'Copy MD'}</span>
                  </button>
                  <button
                    type="button"
                    data-testid="export-copy-tsv-btn"
                    onClick={handleCopyTsv}
                    className="flex items-center justify-center gap-1 rounded-lg border border-slate-200 bg-slate-50 px-2 py-1.5 text-[10px] font-bold text-slate-700 hover:border-emerald-400 hover:bg-emerald-50 cursor-pointer"
                  >
                    <FileSpreadsheet className="h-3 w-3 text-emerald-600" />
                    <span>{lang === 'zh' ? '复制 TSV' : 'Copy TSV'}</span>
                  </button>
                </div>
              </div>

              {(exportFeedback || exportError) && (
                <div
                  className={`mt-2 rounded-lg px-2 py-1 text-[10px] font-bold text-center ${
                    exportError
                      ? 'bg-rose-50 text-rose-700'
                      : 'bg-emerald-50 text-emerald-700'
                  }`}
                >
                  {exportError ?? exportFeedback}
                </div>
              )}
            </div>
          )}
        </div>

        <button
          type="button"
          data-testid="toggle-presentation"
          onClick={() => setPresentationMode(!presentationMode)}
          className={`flex items-center gap-1 rounded-full border px-2 py-1 text-[11px] font-semibold transition-colors cursor-pointer whitespace-nowrap ${
            presentationMode
              ? 'border-amber-500 bg-amber-500 text-white'
              : 'border-slate-200 bg-slate-50 text-slate-700 hover:border-slate-400'
          }`}
          title={presentationMode ? ui.exitPresentation : ui.presentationMode}
        >
          {presentationMode ? (
            <Minimize2 className="h-3.5 w-3.5" />
          ) : (
            <Maximize2 className="h-3.5 w-3.5" />
          )}
          <span className="hidden lg:inline">
            {presentationMode ? (lang === 'zh' ? '退出' : 'Exit') : lang === 'zh' ? '演示' : 'Present'}
          </span>
        </button>
      </div>
    </header>
  );
};
