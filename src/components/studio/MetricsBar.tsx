import React from 'react';
import { AlertTriangle, CheckCircle2, Info } from 'lucide-react';
import type { MetricCardData, SoftWarning } from '../../core/types';
import { UI_STRINGS, t } from '../../core/i18n';
import { useSimulatorStore } from '../../core/store';

export interface MetricsBarProps {
  metrics: readonly MetricCardData[];
  warnings: readonly SoftWarning[];
}

export const MetricsBar: React.FC<MetricsBarProps> = ({ metrics, warnings }) => {
  const lang = useSimulatorStore((s) => s.lang);
  const units = useSimulatorStore((s) => s.units);
  const ui = UI_STRINGS[lang];

  return (
    <div
      data-testid="metrics-bar"
      className="z-20 flex shrink-0 flex-wrap items-center justify-between gap-2 border-b border-slate-300 bg-slate-50/95 px-3 py-1.5"
    >
      {/* Full-width 6-column KPI Grid */}
      <div className="grid flex-1 grid-cols-3 gap-1.5 lg:grid-cols-6">
        {metrics.map((card) => {
          const activeSublabel =
            units === 'imperial' && card.imperialSublabel
              ? card.imperialSublabel
              : card.sublabel;

          return (
            <div
              key={card.id}
              data-metric-card={card.id}
              className={`rounded-lg border px-2.5 py-1 transition-colors ${
                card.highlight
                  ? 'border-sky-400 bg-sky-50'
                  : 'border-slate-200 bg-white'
              }`}
            >
              <div className="truncate text-[10px] font-bold tracking-wide text-slate-500 uppercase">
                {t(card.label, lang)}
              </div>
              <div className="font-mono text-xs font-extrabold text-slate-900 sm:text-[13px]">
                {units === 'imperial' ? card.imperialValue : card.metricValue}
              </div>
              {activeSublabel && (
                <div className="truncate text-[10px] text-slate-500">
                  {t(activeSublabel, lang)}
                </div>
              )}
            </div>
          );
        })}
      </div>

      {/* Compact Soft Warning / Status Badges */}
      <div className="flex shrink-0 flex-wrap items-center gap-1.5">
        {warnings.length === 0 ? (
          <div className="inline-flex items-center gap-1 rounded-full border border-emerald-300 bg-emerald-50 px-2.5 py-1 text-[11px] font-semibold text-emerald-800 whitespace-nowrap">
            <CheckCircle2 className="h-3.5 w-3.5 text-emerald-600" />
            <span>{ui.nominalOperation}</span>
          </div>
        ) : (
          warnings.map((w) => (
            <div
              key={w.id}
              data-warning-id={w.id}
              title={t(w.detail, lang)}
              className={`inline-flex items-center gap-1 rounded-full border px-2.5 py-1 text-[11px] font-semibold whitespace-nowrap ${
                w.severity === 'warning'
                  ? 'border-amber-400 bg-amber-50 text-amber-900'
                  : 'border-sky-300 bg-sky-50 text-sky-900'
              }`}
            >
              {w.severity === 'warning' ? (
                <AlertTriangle className="h-3.5 w-3.5 shrink-0 text-amber-600" />
              ) : (
                <Info className="h-3.5 w-3.5 shrink-0 text-sky-600" />
              )}
              <span>{t(w.title, lang)}</span>
            </div>
          ))
        )}
      </div>
    </div>
  );
};
