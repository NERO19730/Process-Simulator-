import React from 'react';
import { AlertCircle, ShieldCheck, Wrench, X } from 'lucide-react';
import { getFlowSign, type FlowDirection, type SubassemblySpec } from '../../core/types';
import { UI_STRINGS, t } from '../../core/i18n';
import { useSimulatorStore } from '../../core/store';

export interface SpecInspectorProps {
  specs: readonly SubassemblySpec[];
  flowDirection: FlowDirection;
}

/**
 * Contextual Floating Inspector Card (Onshape / Autodesk Viewer pattern):
 * Renders ONLY when a user clicks a 3D subassembly, numbered Pin, or item in the Specs tab.
 * When nothing is selected, the entire right side of the 3D viewport stays 100% open.
 */
export const SpecInspector: React.FC<SpecInspectorProps> = ({ specs, flowDirection }) => {
  const lang = useSimulatorStore((s) => s.lang);
  const selectedSpecId = useSimulatorStore((s) => s.selectedSpecId);
  const setSelectedSpecId = useSimulatorStore((s) => s.setSelectedSpecId);

  const activeSpec = specs.find((s) => s.id === selectedSpecId) ?? null;
  if (!activeSpec) return null;

  const ui = UI_STRINGS[lang];
  const flowSign = getFlowSign(flowDirection);

  return (
    <aside
      data-testid="active-spec-card"
      className="pointer-events-auto absolute right-3 bottom-[68px] z-30 flex max-h-[calc(100%-248px)] w-[296px] flex-col overflow-hidden rounded-2xl border border-slate-200/90 bg-white/94 shadow-xl backdrop-blur-md"
    >
      {/* Header */}
      <div className="flex items-start justify-between gap-2 border-b border-slate-200/80 bg-slate-50/70 px-3.5 py-2.5">
        <div className="min-w-0">
          <div className="flex items-center gap-1.5">
            <span
              className="inline-block h-2.5 w-2.5 shrink-0 rounded-full border border-slate-700/25"
              style={{ backgroundColor: activeSpec.colorHex }}
            />
            <span className="font-mono text-[10px] font-bold text-slate-500">
              #{activeSpec.index} · {activeSpec.code}
            </span>
          </div>
          <h3 className="mt-1 text-[13px] font-extrabold text-slate-900 leading-snug">
            {t(activeSpec.name, lang)}
          </h3>
        </div>
        <button
          type="button"
          onClick={() => setSelectedSpecId(null)}
          className="shrink-0 rounded-full p-1 text-slate-400 hover:bg-slate-200/70 hover:text-slate-700 cursor-pointer"
          title={ui.close}
        >
          <X className="h-3.5 w-3.5" />
        </button>
      </div>

      {/* Scrollable Body */}
      <div className="flex-1 space-y-2.5 overflow-y-auto p-3.5 text-xs">
        <div className="rounded-xl border border-slate-200/80 bg-slate-50/70 p-2.5">
          <div className="flex items-center gap-1 text-[10px] font-bold tracking-wider text-slate-500 uppercase">
            <ShieldCheck className="h-3.5 w-3.5 text-emerald-600" />
            <span>{ui.materialLabel}</span>
          </div>
          <p className="mt-1 text-[11px] font-medium text-slate-800 leading-relaxed">
            {t(activeSpec.materialSpec, lang)}
          </p>
        </div>

        <div className="rounded-xl border border-slate-200/80 bg-white p-2.5">
          <div className="flex items-center gap-1 text-[10px] font-bold tracking-wider text-slate-500 uppercase">
            <Wrench className="h-3.5 w-3.5 text-sky-600" />
            <span>{ui.functionLabel}</span>
          </div>
          <p className="mt-1 text-[11px] text-slate-700 leading-relaxed">
            {t(activeSpec.functionSummary, lang)}
          </p>
        </div>

        {activeSpec.keySpecs.map((ks, idx) => (
          <div
            key={idx}
            className="rounded-lg border border-slate-200/80 bg-slate-50/70 px-2.5 py-1.5"
          >
            <div className="text-[10px] font-bold text-slate-500 uppercase">
              {t(ks.label, lang)}
            </div>
            <div className="mt-0.5 text-[11px] font-semibold text-slate-900">
              {t(ks.value, lang)}
            </div>
          </div>
        ))}

        <div className="rounded-xl border border-amber-200 bg-amber-50/90 p-2.5">
          <div className="flex items-center gap-1 text-[10px] font-bold text-amber-900 uppercase">
            <AlertCircle className="h-3.5 w-3.5 shrink-0 text-amber-600" />
            <span>{ui.watchoutLabel}</span>
          </div>
          <p className="mt-1 text-[11px] text-amber-950/90 leading-relaxed">
            {t(activeSpec.commonPitfall, lang)}
          </p>
        </div>

        <div className="rounded-lg bg-slate-100 px-2 py-1 font-mono text-[10px] text-slate-500">
          Explode Δ: [
          {activeSpec
            .getExplodeOffset(flowSign)
            .map((n) => `${n >= 0 ? '+' : ''}${n.toFixed(2)}`)
            .join(', ')}
          ] m
        </div>
      </div>
    </aside>
  );
};
