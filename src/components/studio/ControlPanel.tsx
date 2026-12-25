import React, { useEffect, useRef, useState } from 'react';
import {
  BookOpen,
  Check,
  Copy,
  ExternalLink,
  Eye,
  FileSpreadsheet,
  GitCommitHorizontal,
  ListChecks,
  PanelLeftClose,
  RotateCcw,
  SlidersHorizontal,
} from 'lucide-react';
import type { ActiveEquipmentDescriptor } from '../viewport/SceneViewport';
import { UI_STRINGS, t } from '../../core/i18n';
import {
  buildExcelTsvTable,
  buildMarkdownSpecSnippet,
  copyTextToClipboard,
  type SpecExportPayload,
} from '../../core/specClipboard';
import { formatCoord3M, formatLengthM } from '../../core/units';
import { useSimulatorStore, type DrawerTab } from '../../core/store';
import { getEquipmentModule } from '../../equipment/registry';
import type { EquipmentModuleDefinition } from '../../equipment/moduleContract';
import type { EquipmentId } from '../../core/types';
import type { EquipmentParamsMap } from '../../equipment/codecs';
import { SliderRow } from './StudioFormPrimitives';

export interface ControlPanelProps {
  descriptor: ActiveEquipmentDescriptor;
}

const ViewTabContent: React.FC<{ descriptor: ActiveEquipmentDescriptor }> = ({ descriptor }) => {
  const equipmentId = useSimulatorStore((s) => s.equipmentId);
  const lang = useSimulatorStore((s) => s.lang);
  const units = useSimulatorStore((s) => s.units);
  const includeClearanceInExport = useSimulatorStore((s) => s.includeClearanceInExport);
  const setIncludeClearanceInExport = useSimulatorStore((s) => s.setIncludeClearanceInExport);
  const setSelectedSpecId = useSimulatorStore((s) => s.setSelectedSpecId);
  const activeParams = useSimulatorStore((s) => s.equipmentParams[s.equipmentId]);
  const updateEquipmentParams = useSimulatorStore((s) => s.updateEquipmentParams);
  const setActiveExplode = useSimulatorStore((s) => s.setActiveExplode);

  const ui = UI_STRINGS[lang];
  const explodeVal = activeParams.explode;
  const activeModule = getEquipmentModule(equipmentId) as EquipmentModuleDefinition<EquipmentId>;

  const viewSliders = activeModule.getViewSliders(
    activeParams as EquipmentParamsMap[EquipmentId],
    (patch) => updateEquipmentParams(equipmentId, patch as Partial<EquipmentParamsMap[EquipmentId]>),
    lang,
  );

  return (
    <div className="space-y-3.5">
      {/* Clearance Audit List (single-source toggle lives in bottom PlaybackBar) */}
      <div className="space-y-2 rounded-xl border border-sky-200/90 bg-sky-50/55 p-2.5">
        <div className="flex items-center justify-between">
          <span className="text-[10px] font-bold tracking-wider text-sky-900 uppercase">
            {lang === 'zh' ? '检修与可达性审计' : 'Clearance Audit'}
          </span>
          <span className="font-mono text-[9.5px] font-bold text-sky-700">
            {formatLengthM(descriptor.serviceEnvelope.lengthM, units)}×
            {formatLengthM(descriptor.serviceEnvelope.widthM, units)}
          </span>
        </div>

        <div className="space-y-1">
          {descriptor.clearanceZones.map((zone) => {
            const badgeColor =
              zone.tone === 'maintenance'
                ? 'bg-amber-600'
                : zone.tone === 'changeover'
                  ? 'bg-teal-600'
                  : 'bg-sky-600';
            return (
              <button
                key={zone.code}
                type="button"
                onClick={() => setSelectedSpecId(zone.specId)}
                className="flex w-full items-start gap-1.5 rounded-lg border border-slate-200/80 bg-white/90 px-2 py-1.5 text-left transition-colors hover:border-sky-400 cursor-pointer"
              >
                <span
                  className={`mt-0.5 shrink-0 rounded px-1 py-0.5 font-mono text-[9px] font-extrabold text-white ${badgeColor}`}
                >
                  {zone.code}
                </span>
                <span className="min-w-0 flex-1">
                  <span className="block truncate text-[10px] font-bold text-slate-800">
                    {t(zone.title, lang)}
                  </span>
                  <span className="block truncate font-mono text-[9px] text-slate-500">
                    {t(zone.clearanceNote, lang)}
                  </span>
                </span>
              </button>
            );
          })}
        </div>

        <label className="flex items-center gap-2 pt-0.5 text-[10.5px] font-medium text-sky-950 cursor-pointer">
          <input
            type="checkbox"
            checked={includeClearanceInExport}
            onChange={(e) => setIncludeClearanceInExport(e.target.checked)}
            className="rounded accent-sky-600"
          />
          <span>{ui.includeClearanceZones}</span>
        </label>
      </div>

      {/* Exploded View */}
      <div className="space-y-2.5 rounded-xl border border-slate-200/80 bg-slate-50/60 p-2.5">
        <div className="flex items-center justify-between gap-1">
          <span className="text-[10px] font-bold tracking-wider text-slate-500 uppercase">
            {ui.explodeLabel}
          </span>
          <div className="flex gap-1">
            {[0, 50, 100].map((pct) => (
              <button
                key={pct}
                type="button"
                data-explode-quick={pct}
                onClick={() => setActiveExplode(pct)}
                className={`rounded-md px-1.5 py-0.5 font-mono text-[10px] font-bold cursor-pointer ${
                  explodeVal === pct
                    ? 'bg-sky-600 text-white'
                    : 'border border-slate-200 bg-white text-slate-600 hover:border-sky-400'
                }`}
              >
                {pct}%
              </button>
            ))}
          </div>
        </div>
        <SliderRow
          testId="slider-explode"
          label={lang === 'zh' ? '拆解程度' : 'Separation'}
          displayUnit="%"
          value={explodeVal}
          min={0}
          max={100}
          onChange={setActiveExplode}
        />
        <p className="text-[9.5px] text-slate-500">
          {lang === 'zh'
            ? '注：爆炸拆解仅用于结构检视，不会改变外廓物理尺寸。'
            : 'Visual only — does not alter reported physical machine footprint.'}
        </p>
      </div>

      {/* Registry-Driven Opacity / Cutaway Controls */}
      <div className="space-y-2.5">
        {viewSliders.map((slider) => (
          <SliderRow
            key={slider.id}
            testId={slider.testId}
            label={t(slider.label, lang)}
            displayUnit={slider.unit}
            value={slider.value}
            min={slider.min}
            max={slider.max}
            step={slider.step}
            onChange={slider.onChange}
          />
        ))}
      </div>
    </div>
  );
};

const SpecsTabContent: React.FC<{ descriptor: ActiveEquipmentDescriptor }> = ({ descriptor }) => {
  const lang = useSimulatorStore((s) => s.lang);
  const units = useSimulatorStore((s) => s.units);
  const selectedSpecId = useSimulatorStore((s) => s.selectedSpecId);
  const setSelectedSpecId = useSimulatorStore((s) => s.setSelectedSpecId);
  const setVendorRefsOpen = useSimulatorStore((s) => s.setVendorRefsOpen);
  const projectMeta = useSimulatorStore((s) => s.projectMeta);
  const getShareableUrl = useSimulatorStore((s) => s.getShareableUrl);
  const [copiedMode, setCopiedMode] = useState<'md' | 'tsv' | null>(null);
  const ui = UI_STRINGS[lang];

  const payload: SpecExportPayload = {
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
  };

  const handleCopy = async (mode: 'md' | 'tsv') => {
    const content =
      mode === 'md' ? buildMarkdownSpecSnippet(payload) : buildExcelTsvTable(payload);
    await copyTextToClipboard(content);
    setCopiedMode(mode);
    window.setTimeout(() => setCopiedMode(null), 1800);
  };

  return (
    <div className="space-y-3">
      {/* Clipboard Feeder Buttons */}
      <div className="grid grid-cols-2 gap-1.5">
        <button
          type="button"
          data-testid="specs-copy-md-btn"
          onClick={() => handleCopy('md')}
          className={`flex items-center justify-center gap-1 rounded-lg border px-2 py-1.5 text-[10px] font-bold transition-colors cursor-pointer ${
            copiedMode === 'md'
              ? 'border-emerald-400 bg-emerald-50 text-emerald-700'
              : 'border-sky-300 bg-sky-50 text-sky-900 hover:bg-sky-100'
          }`}
        >
          {copiedMode === 'md' ? <Check className="h-3 w-3" /> : <Copy className="h-3 w-3" />}
          <span>{copiedMode === 'md' ? ui.copied : ui.copySpecMd}</span>
        </button>
        <button
          type="button"
          data-testid="specs-copy-tsv-btn"
          onClick={() => handleCopy('tsv')}
          className={`flex items-center justify-center gap-1 rounded-lg border px-2 py-1.5 text-[10px] font-bold transition-colors cursor-pointer ${
            copiedMode === 'tsv'
              ? 'border-emerald-400 bg-emerald-50 text-emerald-700'
              : 'border-slate-300 bg-white text-slate-700 hover:border-emerald-400 hover:bg-emerald-50'
          }`}
        >
          {copiedMode === 'tsv' ? (
            <Check className="h-3 w-3" />
          ) : (
            <FileSpreadsheet className="h-3 w-3 text-emerald-600" />
          )}
          <span>{copiedMode === 'tsv' ? ui.copied : ui.copyExcelTsv}</span>
        </button>
      </div>

      {/* Subassembly List */}
      <div className="space-y-1">
        {descriptor.specs.map((spec) => {
          const isSelected = spec.id === selectedSpecId;
          return (
            <button
              key={spec.id}
              type="button"
              data-spec-list-item={spec.id}
              onClick={() => setSelectedSpecId(isSelected ? null : spec.id)}
              className={`flex w-full items-center gap-2 rounded-lg border px-2.5 py-1.5 text-left text-[11px] transition-colors cursor-pointer ${
                isSelected
                  ? 'border-sky-500 bg-sky-50 font-bold text-sky-950'
                  : 'border-slate-200/80 bg-white text-slate-700 hover:border-sky-300 hover:bg-slate-50'
              }`}
            >
              <span
                className="h-2.5 w-2.5 shrink-0 rounded-full border border-slate-700/25"
                style={{ backgroundColor: spec.colorHex }}
              />
              <span className="font-mono text-[10px] font-bold text-slate-400">
                {spec.index}.
              </span>
              <span className="truncate">{t(spec.name, lang)}</span>
            </button>
          );
        })}
      </div>

      {/* ROM Preliminary Utilities */}
      <div className="space-y-1.5 border-t border-slate-200 pt-2.5">
        <div className="flex items-center justify-between text-[10px] font-bold tracking-wider text-slate-500 uppercase">
          <span>{ui.romUtilitiesTitle}</span>
          <span className="rounded bg-sky-100 px-1 py-0.2 text-[9px] text-sky-700">
            {ui.romBadge}
          </span>
        </div>
        {descriptor.utilities.map((u) => (
          <div
            key={u.id}
            className="rounded-lg border border-slate-200/80 bg-slate-50/70 px-2 py-1.5 text-[10px]"
          >
            <div className="flex items-center justify-between gap-2">
              <span className="font-semibold text-slate-600">{t(u.label, lang)}</span>
              <span className="font-mono font-bold text-slate-900">
                {units === 'imperial' ? u.imperialValue : u.metricValue}
              </span>
            </div>
            {u.basisNote && (
              <div className="mt-0.5 text-[9.5px] text-slate-500">{t(u.basisNote, lang)}</div>
            )}
          </div>
        ))}
      </div>

      {/* Humanized Unit-Aware Line Tie-In Ports */}
      <div className="space-y-1.5 border-t border-slate-200 pt-2.5">
        <div className="flex items-center gap-1 text-[10px] font-bold tracking-wider text-slate-500 uppercase">
          <GitCommitHorizontal className="h-3 w-3 text-sky-600" />
          <span>{ui.portsSectionTitle}</span>
        </div>
        {descriptor.ports.map((port) => (
          <div
            key={port.id}
            data-port-card={port.id}
            className="rounded-lg border border-slate-200/80 bg-slate-50/70 px-2 py-1.5 text-[10px]"
          >
            <div className="flex items-center justify-between gap-1 font-semibold text-slate-800">
              <span>{t(port.label, lang)}</span>
              <span className="truncate font-normal text-slate-500">
                {port.mediaLabel ? t(port.mediaLabel, lang) : port.media}
              </span>
            </div>
            <div className="mt-0.5 font-mono text-slate-600">
              {formatCoord3M(port.position, units)}
            </div>
            {port.connectionSpec && (
              <div className="mt-0.5 text-[9.5px] text-slate-500">
                {t(port.connectionSpec, lang)}
              </div>
            )}
          </div>
        ))}
      </div>

      {/* Real OEM References (Link-Only Compact Summary) */}
      {descriptor.vendorReferences.length > 0 && (
        <div className="space-y-1.5 border-t border-slate-200 pt-2.5">
          <div className="flex items-center justify-between gap-1 text-[10px] font-bold tracking-wider text-slate-500 uppercase">
            <span className="flex items-center gap-1">
              <BookOpen className="h-3 w-3 text-sky-600" aria-hidden="true" />
              <span>{ui.vendorRefsSectionTitle}</span>
            </span>
            <button
              type="button"
              data-testid="specs-open-vendor-refs-btn"
              onClick={() => setVendorRefsOpen(true)}
              className="rounded px-1.5 py-0.5 text-[9.5px] font-bold text-sky-700 hover:bg-sky-50 cursor-pointer normal-case tracking-normal"
            >
              {lang === 'zh' ? '展开卡片' : 'Open Drawer'}
            </button>
          </div>
          <ul role="list" className="space-y-1">
            {descriptor.vendorReferences.map((ref) => (
              <li
                key={ref.id}
                className="rounded-lg border border-slate-200/80 bg-slate-50/70 px-2 py-1.5 text-[10px]"
              >
                <div className="flex items-center justify-between gap-1 font-semibold text-slate-800">
                  <span className="truncate">
                    {ref.vendorName} · {ref.seriesName}
                  </span>
                  <span className="shrink-0 font-mono text-[9px] text-slate-500">
                    {ref.region}
                  </span>
                </div>
                <div className="mt-1 flex items-center gap-2 text-[9.5px] font-semibold">
                  <a
                    href={ref.videoUrl}
                    target="_blank"
                    rel="noopener noreferrer"
                    aria-label={`${ui.vendorRefsWatchYoutube} — ${ref.vendorName} ${ref.seriesName}`}
                    className="inline-flex items-center gap-0.5 text-sky-700 hover:underline"
                  >
                    <span>YouTube</span>
                    <ExternalLink className="h-2.5 w-2.5" aria-hidden="true" />
                  </a>
                  <a
                    href={ref.vendorWebsiteUrl}
                    target="_blank"
                    rel="noopener noreferrer"
                    aria-label={`${ui.vendorRefsVendorSite} — ${ref.vendorName} ${ref.seriesName}`}
                    className="inline-flex items-center gap-0.5 text-slate-600 hover:text-slate-900 hover:underline"
                  >
                    <span>{lang === 'zh' ? '官网' : 'Website'}</span>
                    <ExternalLink className="h-2.5 w-2.5" aria-hidden="true" />
                  </a>
                </div>
              </li>
            ))}
          </ul>
        </div>
      )}
    </div>
  );
};

export const ControlPanel: React.FC<ControlPanelProps> = ({ descriptor }) => {
  const equipmentId = useSimulatorStore((s) => s.equipmentId);
  const lang = useSimulatorStore((s) => s.lang);
  const drawerOpen = useSimulatorStore((s) => s.drawerOpen);
  const toggleDrawerOpen = useSimulatorStore((s) => s.toggleDrawerOpen);
  const activeTab = useSimulatorStore((s) => s.activeDrawerTab);
  const setActiveTab = useSimulatorStore((s) => s.setActiveDrawerTab);
  const resetDefaults = useSimulatorStore((s) => s.resetActiveEquipmentParams);
  const ui = UI_STRINGS[lang];
  const scrollBodyRef = useRef<HTMLDivElement | null>(null);

  const activeModule = getEquipmentModule(equipmentId);
  const ActiveSetupTab = activeModule.SetupTab;

  useEffect(() => {
    if (scrollBodyRef.current) {
      scrollBodyRef.current.scrollTop = 0;
    }
  }, [activeTab, equipmentId]);

  if (!drawerOpen) {
    return (
      <button
        type="button"
        data-testid="open-control-drawer"
        onClick={toggleDrawerOpen}
        className="pointer-events-auto absolute top-[58px] left-3 z-30 flex items-center gap-1.5 rounded-full border border-slate-300/90 bg-white/90 px-3 py-1.5 text-xs font-bold text-slate-800 shadow-md backdrop-blur-md hover:border-sky-500 hover:text-sky-700 cursor-pointer"
      >
        <SlidersHorizontal className="h-3.5 w-3.5 text-sky-600" />
        <span>{lang === 'zh' ? '参数面板' : 'Configure'}</span>
      </button>
    );
  }

  const tabs: Array<{ id: DrawerTab; label: string; icon: React.ReactNode }> = [
    {
      id: 'setup',
      label: lang === 'zh' ? '工况' : 'Setup',
      icon: <SlidersHorizontal className="h-3 w-3" />,
    },
    {
      id: 'view',
      label: lang === 'zh' ? '视图' : 'View',
      icon: <Eye className="h-3 w-3" />,
    },
    {
      id: 'specs',
      label: lang === 'zh' ? '结构' : 'Specs',
      icon: <ListChecks className="h-3 w-3" />,
    },
  ];

  return (
    <aside
      data-testid="control-panel"
      className="pointer-events-auto absolute top-[58px] bottom-[68px] left-3 z-30 flex w-[288px] flex-col overflow-hidden rounded-2xl border border-slate-200/90 bg-white/90 shadow-lg backdrop-blur-md"
    >
      {/* Tab Bar + Collapse Button */}
      <div className="flex items-center justify-between gap-1 border-b border-slate-200/80 px-2 py-1.5">
        <div className="flex flex-1 items-center gap-0.5 rounded-lg bg-slate-100/90 p-0.5">
          {tabs.map((tab) => (
            <button
              key={tab.id}
              type="button"
              data-drawer-tab={tab.id}
              onClick={() => setActiveTab(tab.id)}
              className={`flex flex-1 items-center justify-center gap-1 rounded-md py-1 text-[11px] font-bold transition-all cursor-pointer ${
                activeTab === tab.id
                  ? 'bg-white text-slate-900 shadow-2xs'
                  : 'text-slate-500 hover:text-slate-800'
              }`}
            >
              {tab.icon}
              <span>{tab.label}</span>
            </button>
          ))}
        </div>
        <button
          type="button"
          data-testid="collapse-control-drawer"
          onClick={toggleDrawerOpen}
          title={lang === 'zh' ? '收起面板' : 'Collapse panel'}
          className="rounded-lg p-1 text-slate-400 hover:bg-slate-200/70 hover:text-slate-700 cursor-pointer"
        >
          <PanelLeftClose className="h-3.5 w-3.5" />
        </button>
      </div>

      {/* Scrollable Tab Body */}
      <div ref={scrollBodyRef} className="flex-1 overflow-y-auto overflow-x-hidden p-3">
        {activeTab === 'setup' && <ActiveSetupTab />}
        {activeTab === 'view' && <ViewTabContent descriptor={descriptor} />}
        {activeTab === 'specs' && <SpecsTabContent descriptor={descriptor} />}
      </div>

      {/* Footer Reset */}
      <div className="border-t border-slate-200/80 px-3 py-2">
        <button
          type="button"
          onClick={resetDefaults}
          className="flex w-full items-center justify-center gap-1 rounded-lg border border-slate-200 bg-slate-50/80 py-1 text-[11px] font-semibold text-slate-600 hover:border-slate-300 hover:bg-slate-100 cursor-pointer"
        >
          <RotateCcw className="h-3 w-3" />
          <span>{ui.resetDefaults}</span>
        </button>
      </div>
    </aside>
  );
};
