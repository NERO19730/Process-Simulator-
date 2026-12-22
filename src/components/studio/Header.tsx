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
    window.setTimeout(() => setCopied(false), 2200);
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
    <header className="z-30 flex h-12 shrink-0 items-center justify-between gap-2 border-b border-slate-300 bg-white px-3 whitespace-nowrap">
      {/* Brand & Scale Datum */}
      <div className="flex items-center gap-2 shrink-0">
        <div className="flex h-7 w-7 items-center justify-center rounded-lg bg-slate-900 text-sky-400">
          <Box className="h-4 w-4" />
        </div>
        <span className="text-sm font-extrabold tracking-tight text-slate-900">
          {ui.appTitle}
        </span>
        <span className="hidden rounded bg-slate-100 px-1.5 py-0.5 font-mono text-[10px] font-semibold text-slate-600 xl:inline-block">
          {ui.scaleBadge}
        </span>
      </div>

      {/* Equipment Slice Switcher */}
      <nav
        aria-label="Equipment Selector"
        className="flex items-center gap-1 rounded-lg border border-slate-200 bg-slate-100/90 p-0.5"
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
              className={`flex items-center gap-1.5 rounded-md px-2.5 py-1 text-xs font-semibold transition-all whitespace-nowrap ${
                active
                  ? 'bg-slate-900 text-white shadow-2xs cursor-pointer'
                  : item.available
                    ? 'text-slate-700 hover:bg-white hover:text-slate-900 cursor-pointer'
                    : 'text-slate-400 cursor-not-allowed opacity-60'
              }`}
            >
              <span
                className={`rounded px-1 py-0.2 text-[9px] font-mono ${
                  active ? 'bg-sky-500/25 text-sky-300' : 'bg-slate-200 text-slate-600'
                }`}
              >
                {item.sliceLabel}
              </span>
              <span>{t(item.shortName, lang)}</span>
            </button>
          );
        })}
      </nav>

      {/* Right Utility & Action Controls */}
      <div className="flex items-center gap-1.5 shrink-0">
        <button
          type="button"
          data-testid="toggle-lang"
          onClick={() => setLang(lang === 'en' ? 'zh' : 'en')}
          className="flex items-center gap-1 rounded-md border border-slate-300 bg-slate-50 px-2 py-1 text-xs font-semibold text-slate-700 hover:border-sky-500 hover:bg-sky-50 cursor-pointer whitespace-nowrap"
          title="Switch Language (EN / 中文)"
        >
          <Languages className="h-3.5 w-3.5 text-sky-600" />
          <span>{lang === 'en' ? 'EN / 中文' : '中文 / EN'}</span>
        </button>

        <button
          type="button"
          data-testid="toggle-units"
          onClick={() => setUnits(units === 'metric' ? 'imperial' : 'metric')}
          className="flex items-center gap-1 rounded-md border border-slate-300 bg-slate-50 px-2 py-1 text-xs font-semibold text-slate-700 hover:border-sky-500 hover:bg-sky-50 cursor-pointer whitespace-nowrap"
          title="Toggle Metric / Imperial Units"
        >
          <Ruler className="h-3.5 w-3.5 text-sky-600" />
          <span>{units === 'metric' ? 'Metric (mm)' : 'Imperial (in)'}</span>
        </button>

        <button
          type="button"
          data-testid="share-url-btn"
          onClick={handleShare}
          className={`flex items-center gap-1 rounded-md border px-2 py-1 text-xs font-semibold transition-colors cursor-pointer whitespace-nowrap ${
            copied
              ? 'border-emerald-500 bg-emerald-50 text-emerald-700'
              : 'border-slate-300 bg-white text-slate-700 hover:border-sky-500 hover:bg-sky-50'
          }`}
        >
          {copied ? (
            <Check className="h-3.5 w-3.5 text-emerald-600" />
          ) : (
            <Share2 className="h-3.5 w-3.5 text-slate-600" />
          )}
          <span className="hidden md:inline">
            {copied ? ui.shareCopied : ui.shareSnapshot}
          </span>
        </button>

        <button
          type="button"
          data-testid="export-4view-btn"
          disabled={exporting}
          onClick={handleExport}
          className="flex items-center gap-1 rounded-md bg-sky-600 px-2.5 py-1 text-xs font-semibold text-white shadow-2xs transition-colors hover:bg-sky-700 disabled:opacity-60 cursor-pointer whitespace-nowrap"
          title={exportError ?? ui.exportFourView}
        >
          <Download className="h-3.5 w-3.5" />
          <span>{exporting ? ui.exportingSheet : ui.exportFourView}</span>
        </button>

        <button
          type="button"
          data-testid="toggle-presentation"
          onClick={() => setPresentationMode(!presentationMode)}
          className={`flex items-center gap-1 rounded-md border px-2 py-1 text-xs font-semibold transition-colors cursor-pointer whitespace-nowrap ${
            presentationMode
              ? 'border-amber-500 bg-amber-500 text-white'
              : 'border-slate-300 bg-slate-50 text-slate-700 hover:border-slate-400'
          }`}
          title={presentationMode ? ui.exitPresentation : ui.presentationMode}
        >
          {presentationMode ? (
            <Minimize2 className="h-3.5 w-3.5" />
          ) : (
            <Maximize2 className="h-3.5 w-3.5" />
          )}
          <span className="hidden lg:inline">
            {presentationMode ? ui.exitPresentation : ui.presentationMode}
          </span>
        </button>
      </div>
    </header>
  );
};
