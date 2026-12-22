import React from 'react';
import {
  AlertCircle,
  Cpu,
  GitCommitHorizontal,
  ShieldCheck,
  Wrench,
  X,
} from 'lucide-react';
import {
  getFlowSign,
  type EquipmentPort,
  type FlowDirection,
  type SubassemblySpec,
} from '../../core/types';
import { UI_STRINGS, t } from '../../core/i18n';
import { useSimulatorStore } from '../../core/store';

export interface SpecInspectorProps {
  specs: readonly SubassemblySpec[];
  ports: readonly EquipmentPort[];
  flowDirection: FlowDirection;
}

export const SpecInspector: React.FC<SpecInspectorProps> = ({
  specs,
  ports,
  flowDirection,
}) => {
  const lang = useSimulatorStore((s) => s.lang);
  const selectedSpecId = useSimulatorStore((s) => s.selectedSpecId);
  const setSelectedSpecId = useSimulatorStore((s) => s.setSelectedSpecId);

  const ui = UI_STRINGS[lang];
  const flowSign = getFlowSign(flowDirection);
  const activeSpec = specs.find((s) => s.id === selectedSpecId) ?? null;

  return (
    <aside
      data-testid="spec-inspector"
      className="z-10 flex h-full w-80 shrink-0 flex-col border-l border-slate-300 bg-white/95 backdrop-blur-xs"
    >
      <div className="border-b border-slate-200 px-3.5 py-2.5">
        <div className="flex items-center justify-between">
          <span className="flex items-center gap-1.5 text-xs font-extrabold tracking-wide text-slate-800 uppercase">
            <Cpu className="h-3.5 w-3.5 text-sky-600" />
            {ui.specInspectorTitle}
          </span>
          {activeSpec && (
            <button
              type="button"
              onClick={() => setSelectedSpecId(null)}
              className="rounded p-0.5 text-slate-400 hover:bg-slate-100 hover:text-slate-700 cursor-pointer"
              title={ui.close}
            >
              <X className="h-4 w-4" />
            </button>
          )}
        </div>
      </div>

      <div className="flex-1 space-y-3.5 overflow-y-auto p-3.5">
        {/* Selected Subassembly Detailed Engineering Card */}
        {activeSpec ? (
          <div data-testid="active-spec-card" className="space-y-3">
            <div className="rounded-xl border border-sky-200 bg-sky-50/70 p-3">
              <div className="flex items-center justify-between gap-2">
                <span className="rounded bg-slate-900 px-1.5 py-0.5 font-mono text-[10px] font-bold text-sky-300">
                  #{activeSpec.index} · {activeSpec.code}
                </span>
                <span
                  className="inline-block h-3.5 w-3.5 rounded-full border border-slate-700/30"
                  style={{ backgroundColor: activeSpec.colorHex }}
                />
              </div>
              <h3 className="mt-1.5 text-sm font-extrabold text-slate-900 leading-snug">
                {t(activeSpec.name, lang)}
              </h3>
            </div>

            <div className="rounded-lg border border-slate-200 bg-slate-50/70 p-2.5">
              <div className="flex items-center gap-1 text-[10px] font-bold tracking-wider text-slate-500 uppercase">
                <ShieldCheck className="h-3.5 w-3.5 text-emerald-600" />
                <span>{ui.materialLabel}</span>
              </div>
              <p className="mt-1 text-xs font-medium text-slate-800 leading-relaxed">
                {t(activeSpec.materialSpec, lang)}
              </p>
            </div>

            <div className="rounded-lg border border-slate-200 bg-white p-2.5">
              <div className="flex items-center gap-1 text-[10px] font-bold tracking-wider text-slate-500 uppercase">
                <Wrench className="h-3.5 w-3.5 text-sky-600" />
                <span>{ui.functionLabel}</span>
              </div>
              <p className="mt-1 text-xs text-slate-700 leading-relaxed">
                {t(activeSpec.functionSummary, lang)}
              </p>
            </div>

            <div className="space-y-1.5">
              {activeSpec.keySpecs.map((ks, idx) => (
                <div
                  key={idx}
                  className="rounded-lg border border-slate-200 bg-slate-50 px-2.5 py-1.5"
                >
                  <div className="text-[10px] font-bold text-slate-500 uppercase">
                    {t(ks.label, lang)}
                  </div>
                  <div className="mt-0.5 text-xs font-semibold text-slate-900">
                    {t(ks.value, lang)}
                  </div>
                </div>
              ))}
            </div>

            {/* OEM Engineering Watchout / Pitfall */}
            <div className="rounded-xl border border-amber-300 bg-amber-50/90 p-2.5">
              <div className="flex items-center gap-1.5 text-[11px] font-bold text-amber-900">
                <AlertCircle className="h-3.5 w-3.5 shrink-0 text-amber-600" />
                <span>{ui.watchoutLabel}</span>
              </div>
              <p className="mt-1 text-xs text-amber-950/90 leading-relaxed">
                {t(activeSpec.commonPitfall, lang)}
              </p>
            </div>

            <div className="rounded-md bg-slate-100 px-2.5 py-1.5 font-mono text-[10px] text-slate-600">
              Explode Δ (100%): [
              {activeSpec
                .getExplodeOffset(flowSign)
                .map((n) => `${n >= 0 ? '+' : ''}${n.toFixed(2)}`)
                .join(', ')}
              ] m (y ≥ 0)
            </div>
          </div>
        ) : (
          <p className="rounded-lg border border-dashed border-slate-300 bg-slate-50 p-2.5 text-xs text-slate-600 leading-relaxed">
            {ui.specInspectorHint}
          </p>
        )}

        {/* Quick Subassembly Directory (①–⑨) */}
        <div className="space-y-1">
          <div className="text-[10px] font-bold tracking-wider text-slate-400 uppercase">
            {lang === 'zh' ? '全部子装配体列表' : 'Subassembly Index'} ({specs.length})
          </div>
          {specs.map((spec) => {
            const isSelected = spec.id === selectedSpecId;
            return (
              <button
                key={spec.id}
                type="button"
                data-spec-list-item={spec.id}
                onClick={() =>
                  setSelectedSpecId(isSelected ? null : spec.id)
                }
                className={`flex w-full items-center gap-2 rounded-lg border px-2.5 py-1.5 text-left text-xs transition-colors cursor-pointer ${
                  isSelected
                    ? 'border-sky-500 bg-sky-50 font-bold text-sky-950'
                    : 'border-slate-200/80 bg-white text-slate-700 hover:border-sky-300 hover:bg-slate-50'
                }`}
              >
                <span
                  className="h-2.5 w-2.5 shrink-0 rounded-full border border-slate-700/25"
                  style={{ backgroundColor: spec.colorHex }}
                />
                <span className="font-mono text-[11px] font-bold text-slate-500">
                  {spec.index}.
                </span>
                <span className="truncate">{t(spec.name, lang)}</span>
              </button>
            );
          })}
        </div>

        {/* Standard Line Coupling Ports Contract (1u = 1m) */}
        <div className="rounded-xl border border-slate-200 bg-slate-50/80 p-2.5 space-y-1.5">
          <div className="flex items-center gap-1.5 text-[10px] font-bold tracking-wider text-slate-600 uppercase">
            <GitCommitHorizontal className="h-3.5 w-3.5 text-sky-600" />
            <span>{ui.portsSectionTitle}</span>
          </div>
          {ports.map((port) => (
            <div
              key={port.id}
              data-port-card={port.id}
              className="rounded-md border border-slate-200 bg-white px-2 py-1.5 text-[11px]"
            >
              <div className="flex items-center justify-between font-semibold text-slate-800">
                <span>{t(port.label, lang)}</span>
                <span className="rounded bg-slate-100 px-1 font-mono text-[10px] text-slate-600">
                  {port.media}
                </span>
              </div>
              <div className="mt-0.5 font-mono text-[10px] text-slate-500">
                pos [{port.position.map((v) => v.toFixed(2)).join(', ')}] m · dir [
                {port.direction.join(', ')}]
              </div>
            </div>
          ))}
        </div>
      </div>
    </aside>
  );
};
