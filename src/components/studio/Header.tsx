import React, { useState } from 'react';
import {
  Box,
  Check,
  Download,
  Languages,
  Maximize2,
  Minimize2,
  Ruler,
  Share2,
} from 'lucide-react';
import { UI_STRINGS, t } from '../../core/i18n';
import { useSimulatorStore } from '../../core/store';
import { viewportBridge } from '../../core/cameraBus';
import { EQUIPMENT_CATALOG } from '../../equipment/registry';

export const Header: React.FC = () => {
  const equipmentId = useSimulatorStore((s) => s.equipmentId);
  const setEquipmentId = useSimulatorStore((s) => s.setEquipmentId);
  const lang = useSimulatorStore((s) => s.lang);
  const setLang = useSimulatorStore((s) => s.setLang);
  const units = useSimulatorStore((s) => s.units);
  const setUnits = useSimulatorStore((s) => s.setUnits);
  const presentationMode = useSimulatorStore((s) => s.presentationMode);
  const setPresentationMode = useSimulatorStore((s) => s.setPresentationMode);
  const getShareableUrl = useSimulatorStore((s) => s.getShareableUrl);

  const [copied, setCopied] = useState(false);
  const [exporting, setExporting] = useState(false);
  const [exportError, setExportError] = useState<string | null>(null);

  const ui = UI_STRINGS[lang];

  const handleShare = async () => {
    const url = getShareableUrl();
    try {
      await navigator.clipboard.writeText(url);
    } catch {
      // URL is already synced via history.replaceState
    }
    setCopied(true);
    window.setTimeout(() => setCopied(false), 2000);
  };

  const handleExport = async () => {
    if (exporting) return;
    setExporting(true);
    setExportError(null);
    try {
      await viewportBridge.triggerFourViewExport();
    } catch (err) {
      setExportError(err instanceof Error ? err.message : 'Export failed');
    } finally {
      setExporting(false);
    }
  };

  return (
    <header className="z-30 flex h-11 shrink-0 items-center justify-between gap-3 border-b border-slate-200/90 bg-white/92 px-3.5 backdrop-blur-md whitespace-nowrap">
      {/* Brand */}
      <div className="flex items-center gap-2 shrink-0">
        <div className="flex h-6.5 w-6.5 items-center justify-center rounded-lg bg-slate-900 text-sky-400">
          <Box className="h-3.5 w-3.5" />
        </div>
        <span className="text-[13px] font-extrabold tracking-tight text-slate-900">
          {ui.appTitle}
        </span>
      </div>

      {/* Clean Segmented Equipment Switcher (no noisy slice prefix chips) */}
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

      {/* Right Compact Utility Bar */}
      <div className="flex items-center gap-1.5 shrink-0">
        <button
          type="button"
          data-testid="toggle-lang"
          onClick={() => setLang(lang === 'en' ? 'zh' : 'en')}
          className="flex items-center gap-1 rounded-full border border-slate-200 bg-slate-50 px-2 py-1 text-[11px] font-semibold text-slate-700 hover:border-sky-400 hover:bg-sky-50 cursor-pointer whitespace-nowrap"
          title="Switch Language (EN / 中文)"
        >
          <Languages className="h-3.5 w-3.5 text-sky-600" />
          <span>{lang === 'en' ? 'EN/ZH' : '中文/EN'}</span>
        </button>

        <button
          type="button"
          data-testid="toggle-units"
          onClick={() => setUnits(units === 'metric' ? 'imperial' : 'metric')}
          className="flex items-center gap-1 rounded-full border border-slate-200 bg-slate-50 px-2 py-1 text-[11px] font-semibold text-slate-700 hover:border-sky-400 hover:bg-sky-50 cursor-pointer whitespace-nowrap"
          title="Toggle Metric / Imperial Units"
        >
          <Ruler className="h-3.5 w-3.5 text-sky-600" />
          <span>{units === 'metric' ? 'mm' : 'in'}</span>
        </button>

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
          <span className="hidden md:inline">{copied ? ui.shareCopied : lang === 'zh' ? '分享' : 'Share'}</span>
        </button>

        <button
          type="button"
          data-testid="export-4view-btn"
          disabled={exporting}
          onClick={handleExport}
          className="flex items-center gap-1 rounded-full bg-slate-900 px-2.5 py-1 text-[11px] font-semibold text-white transition-colors hover:bg-sky-700 disabled:opacity-60 cursor-pointer whitespace-nowrap"
          title={exportError ?? ui.exportFourView}
        >
          <Download className="h-3.5 w-3.5" />
          <span>{exporting ? '...' : lang === 'zh' ? '四视图' : '4-View'}</span>
        </button>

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
