import React, { useState } from 'react';
import { ChevronDown, ChevronUp } from 'lucide-react';
import { VIEW_PRESETS, VIEW_PRESET_MAP } from '../../core/views';
import type { ViewPresetId } from '../../core/types';
import { UI_STRINGS, t } from '../../core/i18n';
import { useSimulatorStore } from '../../core/store';

/**
 * Compact HTML companion pill positioned directly beneath the WebGL 3D ViewCube3D.
 * Provides active view indicator, Persp/Ortho toggle, and 14-view quick snap popover.
 */
export const ViewCube: React.FC = () => {
  const lang = useSimulatorStore((s) => s.lang);
  const activeView = useSimulatorStore((s) => s.activeView);
  const projection = useSimulatorStore((s) => s.projection);
  const snapToView = useSimulatorStore((s) => s.snapToView);
  const toggleProjection = useSimulatorStore((s) => s.toggleProjection);
  const [matrixOpen, setMatrixOpen] = useState(false);

  const ui = UI_STRINGS[lang];
  const faces = VIEW_PRESETS.filter((v) => v.kind === 'face');
  const corners = VIEW_PRESETS.filter((v) => v.kind === 'corner');

  const handleSelect = (id: ViewPresetId) => {
    snapToView(id);
  };

  return (
    <div
      data-testid="viewcube-widget"
      className="pointer-events-auto flex flex-col items-end gap-1.5 select-none"
    >
      <div className="flex w-[128px] items-center justify-between gap-1 rounded-full border border-slate-300/80 bg-white/88 px-2 py-1 shadow-sm backdrop-blur-md">
        <button
          type="button"
          data-testid="toggle-14view-matrix"
          onClick={() => setMatrixOpen((v) => !v)}
          title={ui.viewCubeHeader}
          className="flex min-w-0 items-center gap-0.5 text-[10px] font-bold tracking-tight text-slate-700 hover:text-sky-700 cursor-pointer"
        >
          <span className="truncate">{t(VIEW_PRESET_MAP[activeView].shortLabel, lang)}</span>
          {matrixOpen ? (
            <ChevronUp className="h-3 w-3 shrink-0 text-slate-500" />
          ) : (
            <ChevronDown className="h-3 w-3 shrink-0 text-slate-500" />
          )}
        </button>

        <button
          type="button"
          data-testid="projection-pill"
          onClick={toggleProjection}
          className="shrink-0 rounded-full border border-slate-300/90 bg-slate-100 px-1.5 py-0.5 text-[9px] font-bold text-slate-700 hover:border-sky-500 hover:bg-sky-50 hover:text-sky-700 cursor-pointer"
        >
          {projection === 'perspective' ? ui.perspective : ui.orthographic}
        </button>
      </div>

      {/* Expandable 14-View Direct Snap Popover */}
      {matrixOpen && (
        <div
          data-testid="viewcube-14-panel"
          className="w-56 rounded-2xl border border-slate-200/90 bg-white/94 p-2.5 shadow-lg backdrop-blur-md"
        >
          <div className="mb-1.5 text-[10px] font-bold tracking-wider text-slate-500 uppercase">
            {ui.facesGroup} (6)
          </div>
          <div className="mb-2.5 grid grid-cols-3 gap-1">
            {faces.map((preset) => (
              <button
                key={preset.id}
                type="button"
                data-view-preset={preset.id}
                onClick={() => handleSelect(preset.id)}
                className={`rounded-lg border px-1.5 py-1 text-[10px] font-semibold transition-colors cursor-pointer ${
                  activeView === preset.id
                    ? 'border-sky-600 bg-sky-600 text-white'
                    : 'border-slate-200 bg-slate-50 text-slate-700 hover:border-sky-400 hover:bg-sky-50'
                }`}
              >
                {t(preset.shortLabel, lang)}
              </button>
            ))}
          </div>

          <div className="mb-1.5 text-[10px] font-bold tracking-wider text-slate-500 uppercase">
            {ui.cornersGroup} (8)
          </div>
          <div className="grid grid-cols-2 gap-1">
            {corners.map((preset) => (
              <button
                key={preset.id}
                type="button"
                data-view-preset={preset.id}
                onClick={() => handleSelect(preset.id)}
                className={`rounded-lg border px-1.5 py-1 text-[10px] font-semibold transition-colors cursor-pointer ${
                  activeView === preset.id
                    ? 'border-sky-600 bg-sky-600 text-white'
                    : 'border-slate-200 bg-slate-50 text-slate-700 hover:border-sky-400 hover:bg-sky-50'
                }`}
              >
                {t(preset.shortLabel, lang)}
              </button>
            ))}
          </div>
        </div>
      )}
    </div>
  );
};
