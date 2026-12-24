import React, { useEffect, useId, useMemo, useRef } from 'react';
import { BookOpen, ExternalLink, Globe, PlaySquare, Sparkles, X } from 'lucide-react';
import type { ActiveEquipmentDescriptor } from '../viewport/SceneViewport';
import { UI_STRINGS, t } from '../../core/i18n';
import { useSimulatorStore } from '../../core/store';

export interface VendorReferencesDrawerProps {
  descriptor: ActiveEquipmentDescriptor;
}

/**
 * Right-side link-only floating drawer for real OEM solution benchmarking.
 * Strictly renders external <a> links — zero <iframe>, zero embedded players, zero remote images.
 */
export const VendorReferencesDrawer: React.FC<VendorReferencesDrawerProps> = ({
  descriptor,
}) => {
  const lang = useSimulatorStore((s) => s.lang);
  const vendorRefsOpen = useSimulatorStore((s) => s.vendorRefsOpen);
  const setVendorRefsOpen = useSimulatorStore((s) => s.setVendorRefsOpen);
  const headingId = useId();
  const closeBtnRef = useRef<HTMLButtonElement | null>(null);

  const ui = UI_STRINGS[lang];
  const activeTags = useMemo(
    () => new Set(descriptor.activeReferenceTags ?? []),
    [descriptor.activeReferenceTags],
  );

  const orderedRefs = useMemo(() => {
    return descriptor.vendorReferences
      .map((ref, originalIndex) => {
        const matchCount = (ref.matchTags ?? []).filter((tag) => activeTags.has(tag)).length;
        return { ref, originalIndex, matchCount };
      })
      .sort((a, b) => b.matchCount - a.matchCount || a.originalIndex - b.originalIndex);
  }, [descriptor.vendorReferences, activeTags]);

  useEffect(() => {
    if (!vendorRefsOpen || descriptor.vendorReferences.length === 0) return;
    closeBtnRef.current?.focus();
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.code === 'Escape') {
        e.preventDefault();
        e.stopPropagation();
        setVendorRefsOpen(false);
      }
    };
    window.addEventListener('keydown', onKeyDown, true);
    return () => window.removeEventListener('keydown', onKeyDown, true);
  }, [vendorRefsOpen, descriptor.vendorReferences.length, setVendorRefsOpen]);

  if (!vendorRefsOpen || descriptor.vendorReferences.length === 0) {
    return null;
  }

  return (
    <aside
      data-testid="vendor-refs-drawer"
      aria-labelledby={headingId}
      className="pointer-events-auto absolute right-3 bottom-[68px] z-30 flex max-h-[calc(100%-248px)] w-[328px] flex-col overflow-hidden rounded-2xl border border-slate-200/90 bg-white/95 shadow-xl backdrop-blur-md"
    >
      {/* Header */}
      <div className="flex items-start justify-between gap-2 border-b border-slate-200/80 bg-slate-50/80 px-3.5 py-2.5">
        <div className="min-w-0">
          <div className="flex items-center gap-1.5 text-[10px] font-bold tracking-wider text-sky-700 uppercase">
            <BookOpen className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
            <span>{descriptor.code} · {descriptor.vendorReferences.length} OEM</span>
          </div>
          <h2 id={headingId} className="mt-0.5 text-[13px] font-extrabold leading-snug text-slate-900">
            {ui.vendorRefsTitle}
          </h2>
          <p className="mt-0.5 text-[10.5px] leading-snug text-slate-600">
            {ui.vendorRefsSubtitle}
          </p>
        </div>
        <button
          ref={closeBtnRef}
          type="button"
          data-testid="close-vendor-refs-btn"
          onClick={() => setVendorRefsOpen(false)}
          aria-label={ui.close}
          className="shrink-0 rounded-full p-1 text-slate-400 hover:bg-slate-200/70 hover:text-slate-700 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-sky-600 cursor-pointer"
        >
          <X className="h-3.5 w-3.5" aria-hidden="true" />
        </button>
      </div>

      {/* Scrollable Link-Only OEM Reference Cards */}
      <ul
        role="list"
        className="flex-1 space-y-2.5 overflow-y-auto p-3 text-xs"
      >
        {orderedRefs.map(({ ref, matchCount }) => {
          const isMatch = matchCount > 0;
          return (
            <li key={ref.id}>
              <article
                data-vendor-ref-card={ref.id}
                className={`rounded-xl border p-2.5 transition-colors ${
                  isMatch
                    ? 'border-emerald-300/90 bg-emerald-50/35'
                    : 'border-slate-200/90 bg-white'
                }`}
              >
                {/* Card Header */}
                <header className="flex items-start justify-between gap-2">
                  <div className="min-w-0">
                    <div className="flex flex-wrap items-center gap-1.5">
                      <h3 className="text-[12.5px] font-extrabold text-slate-900">
                        {ref.vendorName}
                      </h3>
                      <span className="rounded bg-slate-200/80 px-1.5 py-0.2 font-mono text-[9.5px] font-bold text-slate-700">
                        {ref.region}
                      </span>
                    </div>
                    <div className="mt-0.5 font-mono text-[10.5px] font-semibold text-slate-600">
                      {ref.seriesName}
                    </div>
                  </div>
                  {isMatch && (
                    <span className="inline-flex shrink-0 items-center gap-0.5 rounded-full border border-emerald-300 bg-emerald-100/90 px-2 py-0.5 text-[9.5px] font-bold text-emerald-800 whitespace-nowrap">
                      <Sparkles className="h-2.5 w-2.5" aria-hidden="true" />
                      <span>{ui.vendorRefsMatchesSetup}</span>
                    </span>
                  )}
                </header>

                {/* Content */}
                <div className="mt-2 space-y-1.5">
                  <p className="inline-block rounded-md bg-sky-50 px-1.5 py-0.5 text-[10px] font-bold text-sky-800">
                    {t(ref.solutionAngle, lang)}
                  </p>
                  <p className="text-[11px] leading-relaxed text-slate-700">
                    {t(ref.workflowAlignment, lang)}
                  </p>
                  <p className="text-[10px] font-medium text-slate-500">
                    {t(ref.videoTitle, lang)}
                  </p>
                </div>

                {/* Independent External Link Actions (Zero iframes / players) */}
                <footer className="mt-2.5 grid grid-cols-2 gap-1.5">
                  <a
                    href={ref.videoUrl}
                    target="_blank"
                    rel="noopener noreferrer"
                    data-vendor-video-link={ref.id}
                    aria-label={`${ui.vendorRefsWatchYoutube} — ${ref.vendorName} ${ref.seriesName}`}
                    className="inline-flex items-center justify-center gap-1 rounded-lg bg-slate-900 px-2 py-1.5 text-[10.5px] font-semibold text-white hover:bg-sky-700 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-sky-600 transition-colors"
                  >
                    <PlaySquare className="h-3 w-3 shrink-0" aria-hidden="true" />
                    <span className="truncate">{ui.vendorRefsWatchYoutube}</span>
                    <ExternalLink className="h-2.5 w-2.5 shrink-0 opacity-80" aria-hidden="true" />
                  </a>
                  <a
                    href={ref.vendorWebsiteUrl}
                    target="_blank"
                    rel="noopener noreferrer"
                    data-vendor-site-link={ref.id}
                    aria-label={`${ui.vendorRefsVendorSite} — ${ref.vendorName} ${ref.seriesName}`}
                    className="inline-flex items-center justify-center gap-1 rounded-lg border border-slate-300 bg-white px-2 py-1.5 text-[10.5px] font-semibold text-slate-800 hover:border-sky-400 hover:bg-sky-50 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-sky-600 transition-colors"
                  >
                    <Globe className="h-3 w-3 shrink-0 text-sky-600" aria-hidden="true" />
                    <span className="truncate">{ui.vendorRefsVendorSite}</span>
                    <ExternalLink className="h-2.5 w-2.5 shrink-0 opacity-70" aria-hidden="true" />
                  </a>
                </footer>
              </article>
            </li>
          );
        })}
      </ul>

      {/* Neutrality Disclaimer Footer */}
      <div className="border-t border-slate-200/80 bg-slate-50/80 px-3.5 py-2 text-[9.5px] leading-snug text-slate-500">
        {ui.vendorRefsDisclaimer}
      </div>
    </aside>
  );
};
