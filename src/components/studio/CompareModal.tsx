import React, { useEffect, useMemo, useState } from 'react';
import { Check, Copy, Pin, Trash2, Upload, X } from 'lucide-react';
import type { PinnedSnapshot } from '../../core/types';
import type { ActiveEquipmentDescriptor } from '../viewport/SceneViewport';
import { UI_STRINGS, t } from '../../core/i18n';
import { HYGIENIC_PROFILES } from '../../core/hygienicProfiles';
import { formatEnvelopeM } from '../../core/units';
import { buildSnapshotComparisonTsv, copyTextToClipboard } from '../../core/specClipboard';
import { useSimulatorStore } from '../../core/store';
import { getEquipmentModule } from '../../equipment/registry';
import { EQUIPMENT_CATEGORY_MAP } from '../../equipment/categories';
import type { EquipmentModuleDefinition } from '../../equipment/moduleContract';
import type { EquipmentId } from '../../core/types';
import type { EquipmentParamsMap } from '../../equipment/codecs';

export interface CompareModalProps {
  descriptor: ActiveEquipmentDescriptor;
}

export const CompareModal: React.FC<CompareModalProps> = ({ descriptor }) => {
  const open = useSimulatorStore((s) => s.compareModalOpen);
  const setOpen = useSimulatorStore((s) => s.setCompareModalOpen);
  const lang = useSimulatorStore((s) => s.lang);
  const units = useSimulatorStore((s) => s.units);
  const equipmentId = useSimulatorStore((s) => s.equipmentId);
  const hygienicProfile = useSimulatorStore((s) => s.hygienicProfile);
  const activeParams = useSimulatorStore((s) => s.equipmentParams[s.equipmentId]);
  const pinnedSnapshots = useSimulatorStore((s) => s.pinnedSnapshots);
  const pinCurrentSnapshot = useSimulatorStore((s) => s.pinCurrentSnapshot);
  const removePinnedSnapshot = useSimulatorStore((s) => s.removePinnedSnapshot);
  const loadPinnedSnapshot = useSimulatorStore((s) => s.loadPinnedSnapshot);

  const [labelInput, setLabelInput] = useState('');
  const [showAllEquipment, setShowAllEquipment] = useState(false);
  const [copied, setCopied] = useState(false);

  const ui = UI_STRINGS[lang];

  useEffect(() => {
    if (!open) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.code === 'Escape') {
        e.preventDefault();
        e.stopPropagation();
        setOpen(false);
      }
    };
    window.addEventListener('keydown', onKeyDown, true);
    return () => window.removeEventListener('keydown', onKeyDown, true);
  }, [open, setOpen]);

  const suggestedLabel = useMemo(() => {
    const mod = getEquipmentModule(equipmentId) as EquipmentModuleDefinition<EquipmentId>;
    return mod.formatSnapshotLabel(activeParams as EquipmentParamsMap[EquipmentId]);
  }, [equipmentId, activeParams]);

  if (!open) return null;

  const visibleSnapshots = showAllEquipment
    ? pinnedSnapshots
    : pinnedSnapshots.filter((s) => s.equipmentId === equipmentId);

  const handlePin = () => {
    const snap: PinnedSnapshot = {
      id: `${Date.now()}-${Math.random().toString(36).slice(2, 7)}`,
      label: labelInput.trim() || suggestedLabel,
      equipmentId,
      hygienicProfile,
      createdAt: new Date().toISOString(),
      params: { ...activeParams } as unknown as Record<string, unknown>,
      metrics: descriptor.metrics.map((m) => ({ ...m })),
      utilities: descriptor.utilities.map((u) => ({ ...u })),
      envelopeLabelMetric: formatEnvelopeM(
        descriptor.envelope.lengthM,
        descriptor.envelope.widthM,
        descriptor.envelope.heightM,
        'metric',
      ),
      envelopeLabelImperial: formatEnvelopeM(
        descriptor.envelope.lengthM,
        descriptor.envelope.widthM,
        descriptor.envelope.heightM,
        'imperial',
      ),
      warningsCount: descriptor.warnings.length,
    };
    pinCurrentSnapshot(snap);
    setLabelInput('');
  };

  const handleCopyTsv = async () => {
    const tsv = buildSnapshotComparisonTsv(visibleSnapshots, units, lang);
    if (!tsv) return;
    await copyTextToClipboard(tsv);
    setCopied(true);
    window.setTimeout(() => setCopied(false), 1800);
  };

  const metricIds = Array.from(
    new Set(visibleSnapshots.flatMap((s) => s.metrics.map((m) => m.id))),
  );
  const utilityIds = Array.from(
    new Set(visibleSnapshots.flatMap((s) => s.utilities.map((u) => u.id))),
  );

  return (
    <div
      data-testid="compare-modal-backdrop"
      className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/45 p-4 backdrop-blur-xs"
      onClick={() => setOpen(false)}
    >
      <div
        data-testid="compare-modal"
        role="dialog"
        aria-modal="true"
        aria-label={lang === 'zh' ? '方案快照对比' : 'Scenario Snapshot Compare'}
        className="flex max-h-[85vh] w-full max-w-4xl flex-col overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-2xl"
        onClick={(e) => e.stopPropagation()}
      >
        {/* Header */}
        <div className="flex items-center justify-between border-b border-slate-200 bg-slate-50 px-5 py-3.5">
          <div>
            <h2 className="text-sm font-extrabold text-slate-900">
              {lang === 'zh'
                ? '方案快照对比 (多 SKU / A-B 选型)'
                : 'Scenario Snapshot Compare (Multi-SKU / Option A vs B)'}
            </h2>
            <p className="text-[11px] text-slate-500">
              {lang === 'zh'
                ? '最多保存 4 组配置至本地浏览器，支持一键切换或复制 Excel 对比表。'
                : 'Pin up to 4 configurations locally to compare Min/Max SKUs or Top-Load vs Side-Load.'}
            </p>
          </div>
          <button
            type="button"
            onClick={() => setOpen(false)}
            className="rounded-full p-1.5 text-slate-500 hover:bg-slate-200 cursor-pointer"
            title={ui.close}
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        {/* Pin Bar */}
        <div className="flex flex-wrap items-center gap-2 border-b border-slate-200 bg-white px-5 py-3">
          <input
            type="text"
            value={labelInput}
            onChange={(e) => setLabelInput(e.target.value)}
            placeholder={suggestedLabel}
            className="min-w-[200px] flex-1 rounded-lg border border-slate-300 bg-slate-50 px-3 py-1.5 text-xs text-slate-900 outline-none focus:border-sky-500 focus:bg-white"
          />
          <button
            type="button"
            data-testid="pin-snapshot-btn"
            onClick={handlePin}
            className="flex items-center gap-1.5 rounded-lg bg-sky-600 px-3 py-1.5 text-xs font-bold text-white hover:bg-sky-700 cursor-pointer"
          >
            <Pin className="h-3.5 w-3.5" />
            <span>{lang === 'zh' ? '固定当前配置' : 'Pin Current Config'}</span>
          </button>
          <button
            type="button"
            disabled={visibleSnapshots.length === 0}
            onClick={handleCopyTsv}
            className={`flex items-center gap-1.5 rounded-lg border px-3 py-1.5 text-xs font-semibold cursor-pointer disabled:opacity-50 ${
              copied
                ? 'border-emerald-400 bg-emerald-50 text-emerald-700'
                : 'border-slate-300 bg-white text-slate-700 hover:border-sky-400'
            }`}
          >
            {copied ? <Check className="h-3.5 w-3.5" /> : <Copy className="h-3.5 w-3.5" />}
            <span>{copied ? ui.copied : ui.copyExcelTsv}</span>
          </button>
          <label className="ml-auto flex items-center gap-1.5 text-[11px] font-medium text-slate-600 cursor-pointer">
            <input
              type="checkbox"
              checked={showAllEquipment}
              onChange={(e) => setShowAllEquipment(e.target.checked)}
              className="rounded accent-sky-600"
            />
            <span>{lang === 'zh' ? '显示全部设备' : 'All Equipment'}</span>
          </label>
        </div>

        {/* Comparison Grid */}
        <div className="flex-1 overflow-auto p-5">
          {visibleSnapshots.length === 0 ? (
            <div className="rounded-xl border border-dashed border-slate-300 bg-slate-50 px-6 py-10 text-center text-xs text-slate-500">
              {lang === 'zh'
                ? '当前设备暂无固定快照。点击上方“固定当前配置”，然后调整尺寸或架构再次固定即可并排对比。'
                : 'No pinned snapshots for this equipment yet. Click "Pin Current Config", adjust SKU or architecture, and pin again to compare side by side.'}
            </div>
          ) : (
            <table className="w-full border-collapse text-xs">
              <thead>
                <tr className="border-b border-slate-200">
                  <th className="w-48 px-3 py-2 text-left font-bold text-slate-500 uppercase text-[10px]">
                    {lang === 'zh' ? '对比项' : 'Parameter'}
                  </th>
                  {visibleSnapshots.map((snap) => (
                    <th key={snap.id} className="min-w-[165px] px-3 py-2 text-left align-top">
                      <div className="font-extrabold text-slate-900">{snap.label}</div>
                      <div className="mt-0.5 text-[10px] font-medium text-slate-500">
                        {(() => {
                          const snapMod = getEquipmentModule(snap.equipmentId);
                          const snapCat = snapMod ? EQUIPMENT_CATEGORY_MAP[snapMod.categoryId] : null;
                          const nameText = snapMod ? t(snapMod.shortName, lang) : snap.equipmentId;
                          const catText = snapCat ? `${t(snapCat.shortName, lang)} · ` : '';
                          return `${catText}${nameText}`;
                        })()}{' '}
                        · {t(HYGIENIC_PROFILES[snap.hygienicProfile].shortLabel, lang)}
                      </div>
                      <div className="mt-2 flex items-center gap-1">
                        <button
                          type="button"
                          onClick={() => loadPinnedSnapshot(snap.id)}
                          className="flex items-center gap-1 rounded border border-sky-300 bg-sky-50 px-2 py-0.5 text-[10px] font-bold text-sky-700 hover:bg-sky-100 cursor-pointer"
                        >
                          <Upload className="h-2.5 w-2.5" />
                          <span>{lang === 'zh' ? '载入' : 'Load'}</span>
                        </button>
                        <button
                          type="button"
                          onClick={() => removePinnedSnapshot(snap.id)}
                          className="flex items-center gap-1 rounded border border-slate-200 bg-white px-2 py-0.5 text-[10px] font-semibold text-slate-500 hover:border-rose-300 hover:text-rose-600 cursor-pointer"
                          title={lang === 'zh' ? '删除' : 'Remove'}
                        >
                          <Trash2 className="h-2.5 w-2.5" />
                        </button>
                      </div>
                    </th>
                  ))}
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                <tr>
                  <td className="px-3 py-2 font-semibold text-slate-600">
                    {lang === 'zh' ? '物理外廓 (L×W×H)' : 'Physical Footprint'}
                  </td>
                  {visibleSnapshots.map((snap) => (
                    <td key={snap.id} className="px-3 py-2 font-mono font-bold text-slate-900">
                      {units === 'imperial' ? snap.envelopeLabelImperial : snap.envelopeLabelMetric}
                    </td>
                  ))}
                </tr>
                <tr>
                  <td className="px-3 py-2 font-semibold text-slate-600">
                    {lang === 'zh' ? '工程边界提示' : 'Advisories'}
                  </td>
                  {visibleSnapshots.map((snap) => (
                    <td key={snap.id} className="px-3 py-2 font-mono font-bold">
                      <span
                        className={`rounded-full px-2 py-0.5 text-[10px] ${
                          snap.warningsCount > 0
                            ? 'bg-amber-100 text-amber-800'
                            : 'bg-emerald-100 text-emerald-800'
                        }`}
                      >
                        {snap.warningsCount}
                      </span>
                    </td>
                  ))}
                </tr>
                {metricIds.map((id) => {
                  const sample = visibleSnapshots
                    .flatMap((s) => s.metrics)
                    .find((m) => m.id === id);
                  if (!sample) return null;
                  return (
                    <tr key={id}>
                      <td className="px-3 py-2 font-semibold text-slate-600">
                        {t(sample.label, lang)}
                      </td>
                      {visibleSnapshots.map((snap) => {
                        const hit = snap.metrics.find((m) => m.id === id);
                        return (
                          <td key={snap.id} className="px-3 py-2 font-mono text-slate-900">
                            {hit ? (units === 'imperial' ? hit.imperialValue : hit.metricValue) : '—'}
                          </td>
                        );
                      })}
                    </tr>
                  );
                })}
                {utilityIds.map((id) => {
                  const sample = visibleSnapshots
                    .flatMap((s) => s.utilities)
                    .find((u) => u.id === id);
                  if (!sample) return null;
                  return (
                    <tr key={`util-${id}`} className="bg-slate-50/60">
                      <td className="px-3 py-2 font-semibold text-sky-900">
                        <span className="mr-1 rounded bg-sky-100 px-1 py-0.5 text-[9px] font-bold text-sky-700">
                          ROM
                        </span>
                        {t(sample.label, lang)}
                      </td>
                      {visibleSnapshots.map((snap) => {
                        const hit = snap.utilities.find((u) => u.id === id);
                        return (
                          <td key={snap.id} className="px-3 py-2 font-mono text-slate-800">
                            {hit ? (units === 'imperial' ? hit.imperialValue : hit.metricValue) : '—'}
                          </td>
                        );
                      })}
                    </tr>
                  );
                })}
              </tbody>
            </table>
          )}
        </div>
      </div>
    </div>
  );
};
