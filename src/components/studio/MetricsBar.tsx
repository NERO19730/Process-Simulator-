import React, { useState } from 'react';
import { AlertTriangle, ChevronDown, ChevronUp, Info } from 'lucide-react';
import type { MetricCardData, SoftWarning } from '../../core/types';
import { t } from '../../core/i18n';
import { useSimulatorStore } from '../../core/store';

export interface MetricsBarProps {
  metrics: readonly MetricCardData[];
  warnings: readonly SoftWarning[];
}

/**
 * Focus-first floating top-left KPI pill (Onshape / Autodesk Viewer pattern):
 * Shows 3 primary KPIs inline + warning badge ONLY when advisories exist.
 * Click the chevron to inspect all 6 engineering metrics in a clean popover.
 */
export const MetricsBar: React.FC<MetricsBarProps> = ({ metrics, warnings }) => {
  const lang = useSimulatorStore((s) => s.lang);
  const units = useSimulatorStore((s) => s.units);
  const [expanded, setExpanded] = useState(false);

  const primaryMetrics = metrics.slice(0, 3);
  const hasWarnings = warnings.length > 0;

  return (
    <div data-testid="metrics-bar" className="pointer-events-auto relative flex flex-col items-start gap-1.5">
      <div className="flex flex-wrap items-center gap-1.5">
        {/* Compact 3-KPI Glass Pill */}
        <div className="flex items-center divide-x divide-slate-200/90 rounded-full border border-slate-200/90 bg-white/88 px-1 py-1 shadow-sm backdrop-blur-md">
          {primaryMetrics.map((card) => (
            <div
              key={card.id}
              data-metric-card={card.id}
              className={`flex items-baseline gap-1.5 px-2.5 whitespace-nowrap ${
                card.highlight ? 'text-sky-800' : 'text-slate-900'
              }`}
            >
              <span className="text-[10px] font-semibold text-slate-500">
                {t(card.label, lang)}
              </span>
              <span className="font-mono text-xs font-extrabold">
                {units === 'imperial' ? card.imperialValue : card.metricValue}
              </span>
            </div>
          ))}

          <button
            type="button"
            data-testid="toggle-metrics-popover"
            onClick={() => setExpanded((v) => !v)}
            title={lang === 'zh' ? '展开全部 6 项指标' : 'Show all 6 metrics'}
            className="flex items-center gap-0.5 pl-2 pr-1.5 text-[10px] font-semibold text-slate-500 hover:text-sky-700 cursor-pointer"
          >
            <span>{lang === 'zh' ? '详情' : 'More'}</span>
            {expanded ? <ChevronUp className="h-3 w-3" /> : <ChevronDown className="h-3 w-3" />}
          </button>
        </div>

        {/* Show amber/info warning chip ONLY when warnings exist (zero green noise when nominal) */}
        {hasWarnings && (
          <button
            type="button"
            onClick={() => setExpanded(true)}
            data-warning-id={warnings[0].id}
            title={t(warnings[0].detail, lang)}
            className={`inline-flex items-center gap-1 rounded-full border px-2.5 py-1 text-[11px] font-semibold shadow-sm backdrop-blur-md whitespace-nowrap cursor-pointer ${
              warnings.some((w) => w.severity === 'warning')
                ? 'border-amber-300 bg-amber-50/92 text-amber-900'
                : 'border-sky-300 bg-sky-50/92 text-sky-900'
            }`}
          >
            {warnings.some((w) => w.severity === 'warning') ? (
              <AlertTriangle className="h-3.5 w-3.5 shrink-0 text-amber-600" />
            ) : (
              <Info className="h-3.5 w-3.5 shrink-0 text-sky-600" />
            )}
            <span>
              {warnings.length > 1
                ? `${warnings.length} ${lang === 'zh' ? '项提示' : 'Advisories'}`
                : t(warnings[0].title, lang)}
            </span>
          </button>
        )}
      </div>

      {/* Expandable 6-Metric + Advisories Popover */}
      {expanded && (
        <div
          data-testid="metrics-popover"
          className="w-[460px] max-w-[calc(100vw-24px)] rounded-2xl border border-slate-200/90 bg-white/95 p-3 shadow-xl backdrop-blur-md"
        >
          <div className="grid grid-cols-2 gap-2 sm:grid-cols-3">
            {metrics.map((card) => {
              const activeSub =
                units === 'imperial' && card.imperialSublabel
                  ? card.imperialSublabel
                  : card.sublabel;
              return (
                <div
                  key={card.id}
                  className={`rounded-xl border px-2.5 py-1.5 ${
                    card.highlight ? 'border-sky-300 bg-sky-50/80' : 'border-slate-200 bg-slate-50/70'
                  }`}
                >
                  <div className="truncate text-[10px] font-bold tracking-wide text-slate-500 uppercase">
                    {t(card.label, lang)}
                  </div>
                  <div className="font-mono text-xs font-extrabold text-slate-900">
                    {units === 'imperial' ? card.imperialValue : card.metricValue}
                  </div>
                  {activeSub && (
                    <div className="truncate text-[10px] text-slate-500">
                      {t(activeSub, lang)}
                    </div>
                  )}
                </div>
              );
            })}
          </div>

          {hasWarnings && (
            <div className="mt-2.5 space-y-1.5 border-t border-slate-200 pt-2">
              {warnings.map((w) => (
                <div
                  key={w.id}
                  className={`rounded-lg border px-2.5 py-1.5 text-[11px] leading-snug ${
                    w.severity === 'warning'
                      ? 'border-amber-200 bg-amber-50 text-amber-950'
                      : 'border-sky-200 bg-sky-50 text-sky-950'
                  }`}
                >
                  <div className="font-bold">{t(w.title, lang)}</div>
                  <div className="mt-0.5 text-[10px] opacity-85">{t(w.detail, lang)}</div>
                </div>
              ))}
            </div>
          )}
        </div>
      )}
    </div>
  );
};
