import React from 'react';
import {
  ArrowLeftRight,
  BoxSelect,
  Pause,
  Play,
  RotateCcw,
} from 'lucide-react';
import type { FlowDirection } from '../../core/types';
import { UI_STRINGS } from '../../core/i18n';
import { useSimulatorStore } from '../../core/store';

const SPEED_OPTIONS = [0.25, 0.5, 1, 2] as const;

export interface PlaybackBarProps {
  flowDirection: FlowDirection;
}

export const PlaybackBar: React.FC<PlaybackBarProps> = ({ flowDirection }) => {
  const lang = useSimulatorStore((s) => s.lang);
  const isPlaying = useSimulatorStore((s) => s.isPlaying);
  const togglePlaying = useSimulatorStore((s) => s.togglePlaying);
  const playbackSpeed = useSimulatorStore((s) => s.playbackSpeed);
  const setPlaybackSpeed = useSimulatorStore((s) => s.setPlaybackSpeed);
  const zeroPhase = useSimulatorStore((s) => s.zeroPhase);
  const setActiveFlowDirection = useSimulatorStore((s) => s.setActiveFlowDirection);
  const projection = useSimulatorStore((s) => s.projection);
  const toggleProjection = useSimulatorStore((s) => s.toggleProjection);

  const ui = UI_STRINGS[lang];

  return (
    <div
      data-testid="playback-bar"
      className="pointer-events-auto flex flex-wrap items-center gap-1.5 rounded-2xl border border-slate-300/90 bg-white/95 px-3 py-1.5 shadow-lg backdrop-blur-sm"
    >
      {/* Play / Pause */}
      <button
        type="button"
        data-testid="play-pause-btn"
        onClick={togglePlaying}
        className="flex items-center gap-1 rounded-lg bg-slate-900 px-2.5 py-1 text-xs font-semibold text-white hover:bg-slate-800 cursor-pointer"
      >
        {isPlaying ? <Pause className="h-3.5 w-3.5" /> : <Play className="h-3.5 w-3.5" />}
        <span>{isPlaying ? ui.pause : ui.play}</span>
      </button>

      {/* Zero Phase Reset */}
      <button
        type="button"
        onClick={zeroPhase}
        title={ui.resetSim}
        className="flex items-center gap-1 rounded-lg border border-slate-200 bg-slate-50 px-2 py-1 text-xs font-semibold text-slate-700 hover:border-sky-400 hover:bg-sky-50 cursor-pointer"
      >
        <RotateCcw className="h-3.5 w-3.5" />
        <span className="hidden sm:inline">{ui.resetSim}</span>
      </button>

      <div className="mx-0.5 h-4 w-px bg-slate-200" />

      {/* Speed Multiplier */}
      <div className="flex items-center gap-0.5 rounded-lg border border-slate-200 bg-slate-100 p-0.5">
        {SPEED_OPTIONS.map((spd) => (
          <button
            key={spd}
            type="button"
            data-speed-option={spd}
            onClick={() => setPlaybackSpeed(spd)}
            className={`rounded-md px-1.5 py-0.5 font-mono text-[11px] font-bold transition-colors cursor-pointer ${
              playbackSpeed === spd
                ? 'bg-sky-600 text-white'
                : 'text-slate-600 hover:bg-white'
            }`}
          >
            {spd}×
          </button>
        ))}
      </div>

      <div className="mx-0.5 h-4 w-px bg-slate-200" />

      {/* Safe L2R <-> R2L flowSign Flip (Guardrail #3: zero negative scale) */}
      <button
        type="button"
        data-testid="toggle-flow-direction"
        onClick={() =>
          setActiveFlowDirection(flowDirection === 'L2R' ? 'R2L' : 'L2R')
        }
        className="flex items-center gap-1 rounded-lg border border-sky-300 bg-sky-50 px-2.5 py-1 text-xs font-bold text-sky-800 hover:bg-sky-100 cursor-pointer"
      >
        <ArrowLeftRight className="h-3.5 w-3.5 text-sky-600" />
        <span>{flowDirection === 'L2R' ? ui.flowL2R : ui.flowR2L}</span>
      </button>

      {/* Perspective <-> Orthographic */}
      <button
        type="button"
        data-testid="playback-toggle-projection"
        onClick={toggleProjection}
        className="flex items-center gap-1 rounded-lg border border-slate-200 bg-slate-50 px-2.5 py-1 text-xs font-semibold text-slate-700 hover:border-sky-400 hover:bg-sky-50 cursor-pointer"
      >
        <BoxSelect className="h-3.5 w-3.5 text-slate-600" />
        <span>
          {projection === 'perspective' ? ui.perspective : ui.orthographic}
        </span>
      </button>
    </div>
  );
};
