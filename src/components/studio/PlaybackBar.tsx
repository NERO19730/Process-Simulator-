import React, { useEffect } from 'react';
import {
  ArrowLeftRight,
  BookOpen,
  DoorOpen,
  GitCommitHorizontal,
  Layers,
  MapPin,
  Minimize2,
  Pause,
  Play,
  RotateCcw,
  UserCheck,
} from 'lucide-react';
import type { FlowDirection } from '../../core/types';
import { UI_STRINGS } from '../../core/i18n';
import { useSimulatorStore } from '../../core/store';

const SPEED_OPTIONS = [0.5, 1, 2] as const;

export interface PlaybackBarProps {
  flowDirection: FlowDirection;
  vendorRefsCount?: number;
}

export const PlaybackBar: React.FC<PlaybackBarProps> = ({
  flowDirection,
  vendorRefsCount = 0,
}) => {
  const lang = useSimulatorStore((s) => s.lang);
  const isPlaying = useSimulatorStore((s) => s.isPlaying);
  const togglePlaying = useSimulatorStore((s) => s.togglePlaying);
  const playbackSpeed = useSimulatorStore((s) => s.playbackSpeed);
  const setPlaybackSpeed = useSimulatorStore((s) => s.setPlaybackSpeed);
  const zeroPhase = useSimulatorStore((s) => s.zeroPhase);
  const setActiveFlowDirection = useSimulatorStore((s) => s.setActiveFlowDirection);
  const presentationMode = useSimulatorStore((s) => s.presentationMode);
  const setPresentationMode = useSimulatorStore((s) => s.setPresentationMode);
  const showSpecPins = useSimulatorStore((s) => s.showSpecPins);
  const setShowSpecPins = useSimulatorStore((s) => s.setShowSpecPins);
  const showPorts = useSimulatorStore((s) => s.showPorts);
  const setShowPorts = useSimulatorStore((s) => s.setShowPorts);
  const showOperatorAccess = useSimulatorStore((s) => s.showOperatorAccess);
  const setShowOperatorAccess = useSimulatorStore((s) => s.setShowOperatorAccess);
  const serviceAccessMode = useSimulatorStore((s) => s.serviceAccessMode);
  const setServiceAccessMode = useSimulatorStore((s) => s.setServiceAccessMode);
  const vendorRefsOpen = useSimulatorStore((s) => s.vendorRefsOpen);
  const setVendorRefsOpen = useSimulatorStore((s) => s.setVendorRefsOpen);
  const toggleVendorRefsOpen = useSimulatorStore((s) => s.toggleVendorRefsOpen);
  const getActiveExplode = useSimulatorStore((s) => s.getActiveExplode);
  const setActiveExplode = useSimulatorStore((s) => s.setActiveExplode);
  const activeExplode = useSimulatorStore((s) => {
    if (s.equipmentId === 'flow-wrapper') return s.flowWrapperParams.explode;
    if (s.equipmentId === 'biodigester') return s.biodigesterParams.explode;
    return s.casePackerParams.explode;
  });

  // Keyboard shortcuts: Space toggles Play/Pause, Escape closes OEM drawer first, then exits Presentation Mode
  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      const tag = (e.target as HTMLElement | null)?.tagName;
      if (tag === 'INPUT' || tag === 'TEXTAREA' || tag === 'SELECT') return;
      if (e.code === 'Space') {
        e.preventDefault();
        togglePlaying();
      } else if (e.code === 'Escape') {
        if (vendorRefsOpen) {
          setVendorRefsOpen(false);
        } else if (presentationMode) {
          setPresentationMode(false);
        }
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [togglePlaying, vendorRefsOpen, setVendorRefsOpen, presentationMode, setPresentationMode]);

  const ui = UI_STRINGS[lang];
  const isExploded = activeExplode > 0;

  // Slim presenter dock when in Presentation Mode
  if (presentationMode) {
    return (
      <div
        data-testid="playback-bar"
        className="pointer-events-auto flex items-center gap-1.5 rounded-full border border-slate-300/80 bg-white/92 px-3 py-1.5 shadow-lg backdrop-blur-md"
      >
        <button
          type="button"
          data-testid="play-pause-btn"
          onClick={togglePlaying}
          className="flex items-center gap-1 rounded-full bg-slate-900 px-3 py-1 text-[11px] font-semibold text-white hover:bg-slate-800 cursor-pointer"
        >
          {isPlaying ? <Pause className="h-3 w-3" /> : <Play className="h-3 w-3" />}
          <span>{isPlaying ? ui.pause : ui.play}</span>
        </button>

        <button
          type="button"
          data-testid="dock-toggle-access"
          onClick={() => setShowOperatorAccess(!showOperatorAccess)}
          className={`flex items-center gap-1 rounded-full border px-2.5 py-1 text-[11px] font-semibold cursor-pointer ${
            showOperatorAccess
              ? 'border-sky-500 bg-sky-50 text-sky-800'
              : 'border-slate-200 bg-white text-slate-600'
          }`}
        >
          <UserCheck className="h-3 w-3" />
          <span>{lang === 'zh' ? '人机' : 'Access'}</span>
        </button>

        <button
          type="button"
          data-testid="dock-toggle-service-doors"
          onClick={() => {
            const next = !serviceAccessMode;
            setServiceAccessMode(next);
            if (next && !showOperatorAccess) setShowOperatorAccess(true);
          }}
          className={`flex items-center gap-1 rounded-full border px-2.5 py-1 text-[11px] font-semibold cursor-pointer ${
            serviceAccessMode
              ? 'border-amber-500 bg-amber-50 text-amber-800'
              : 'border-slate-200 bg-white text-slate-600'
          }`}
        >
          <DoorOpen className="h-3 w-3" />
          <span>{lang === 'zh' ? '检修门' : 'Doors'}</span>
        </button>

        <button
          type="button"
          data-testid="dock-toggle-explode"
          onClick={() => setActiveExplode(getActiveExplode() > 0 ? 0 : 100)}
          className={`flex items-center gap-1 rounded-full border px-2.5 py-1 text-[11px] font-semibold cursor-pointer ${
            isExploded
              ? 'border-amber-500 bg-amber-50 text-amber-800'
              : 'border-slate-200 bg-white text-slate-600'
          }`}
        >
          <Layers className="h-3 w-3" />
          <span>{isExploded ? `${activeExplode}%` : lang === 'zh' ? '爆炸' : 'Explode'}</span>
        </button>

        {vendorRefsCount > 0 && (
          <button
            type="button"
            data-testid="dock-toggle-vendor-refs"
            aria-expanded={vendorRefsOpen}
            onClick={toggleVendorRefsOpen}
            className={`flex items-center gap-1 rounded-full border px-2.5 py-1 text-[11px] font-semibold cursor-pointer ${
              vendorRefsOpen
                ? 'border-sky-500 bg-sky-50 text-sky-800'
                : 'border-slate-200 bg-white text-slate-600 hover:border-sky-400 hover:text-sky-700'
            }`}
          >
            <BookOpen className="h-3 w-3" aria-hidden="true" />
            <span>
              {ui.vendorRefsButton} ({vendorRefsCount})
            </span>
          </button>
        )}

        <div className="mx-0.5 h-4 w-px bg-slate-200" />

        <button
          type="button"
          onClick={() => setPresentationMode(false)}
          className="flex items-center gap-1 rounded-full bg-amber-500 px-2.5 py-1 text-[11px] font-semibold text-white hover:bg-amber-600 cursor-pointer"
        >
          <Minimize2 className="h-3 w-3" />
          <span>{ui.exitPresentation}</span>
        </button>
      </div>
    );
  }

  return (
    <div
      data-testid="playback-bar"
      className="pointer-events-auto flex flex-wrap items-center justify-center gap-1 rounded-full border border-slate-300/80 bg-white/90 px-2.5 py-1.5 shadow-lg backdrop-blur-md"
    >
      {/* Play / Pause */}
      <button
        type="button"
        data-testid="play-pause-btn"
        onClick={togglePlaying}
        className="flex items-center gap-1 rounded-full bg-slate-900 px-2.5 py-1 text-[11px] font-semibold text-white hover:bg-slate-800 cursor-pointer"
      >
        {isPlaying ? <Pause className="h-3 w-3" /> : <Play className="h-3 w-3" />}
        <span>{isPlaying ? ui.pause : ui.play}</span>
      </button>

      {/* Zero Phase */}
      <button
        type="button"
        onClick={zeroPhase}
        title={ui.resetSim}
        className="flex items-center justify-center rounded-full border border-slate-200 bg-slate-50 p-1.5 text-slate-700 hover:border-sky-400 hover:bg-sky-50 cursor-pointer"
      >
        <RotateCcw className="h-3 w-3" />
      </button>

      {/* Speed Pills */}
      <div className="flex items-center gap-0.5 rounded-full border border-slate-200 bg-slate-100 p-0.5">
        {SPEED_OPTIONS.map((spd) => (
          <button
            key={spd}
            type="button"
            data-speed-option={spd}
            onClick={() => setPlaybackSpeed(spd)}
            className={`rounded-full px-1.5 py-0.5 font-mono text-[10px] font-bold transition-colors cursor-pointer ${
              playbackSpeed === spd ? 'bg-white text-sky-700 shadow-2xs' : 'text-slate-600 hover:text-slate-900'
            }`}
          >
            {spd}×
          </button>
        ))}
      </div>

      <div className="mx-0.5 h-4 w-px bg-slate-200" />

      {/* Flow Direction L2R <-> R2L */}
      <button
        type="button"
        data-testid="toggle-flow-direction"
        onClick={() => setActiveFlowDirection(flowDirection === 'L2R' ? 'R2L' : 'L2R')}
        className="flex items-center gap-1 rounded-full border border-slate-200 bg-slate-50 px-2 py-1 text-[11px] font-semibold text-slate-700 hover:border-sky-400 hover:bg-sky-50 hover:text-sky-800 cursor-pointer"
      >
        <ArrowLeftRight className="h-3 w-3 text-sky-600" />
        <span>{flowDirection === 'L2R' ? 'L → R' : 'R → L'}</span>
      </button>

      <div className="mx-0.5 h-4 w-px bg-slate-200" />

      {/* Single-source-of-truth Overlay & Access Toggles (deduplicated from ControlPanel View tab) */}
      <button
        type="button"
        data-testid="dock-toggle-access"
        onClick={() => setShowOperatorAccess(!showOperatorAccess)}
        title={lang === 'zh' ? '显示操作员与人机可达分区' : 'Toggle Operator & Accessibility Zones'}
        className={`flex items-center gap-1 rounded-full border px-2 py-1 text-[11px] font-semibold transition-colors cursor-pointer ${
          showOperatorAccess
            ? 'border-sky-500 bg-sky-50 text-sky-800'
            : 'border-slate-200 bg-white text-slate-600 hover:border-slate-300'
        }`}
      >
        <UserCheck className="h-3 w-3" />
        <span>{lang === 'zh' ? '人机' : 'Access'}</span>
      </button>

      <button
        type="button"
        data-testid="dock-toggle-service-doors"
        onClick={() => {
          const next = !serviceAccessMode;
          setServiceAccessMode(next);
          if (next && !showOperatorAccess) {
            setShowOperatorAccess(true);
          }
        }}
        title={
          lang === 'zh'
            ? '打开安全防护罩与后置电控门核查检修可达空间'
            : 'Open safety hood & rear cabinet doors for maintenance clearance audit'
        }
        className={`flex items-center gap-1 rounded-full border px-2 py-1 text-[11px] font-semibold transition-colors cursor-pointer ${
          serviceAccessMode
            ? 'border-amber-500 bg-amber-50 text-amber-800'
            : 'border-slate-200 bg-white text-slate-600 hover:border-slate-300'
        }`}
      >
        <DoorOpen className="h-3 w-3" />
        <span>{lang === 'zh' ? '检修门' : 'Doors'}</span>
      </button>

      <button
        type="button"
        data-testid="dock-toggle-pins"
        onClick={() => setShowSpecPins(!showSpecPins)}
        title={ui.showSpecPins}
        className={`flex items-center gap-1 rounded-full border px-2 py-1 text-[11px] font-semibold transition-colors cursor-pointer ${
          showSpecPins
            ? 'border-sky-500 bg-sky-50 text-sky-800'
            : 'border-slate-200 bg-white text-slate-600 hover:border-slate-300'
        }`}
      >
        <MapPin className="h-3 w-3" />
        <span>{lang === 'zh' ? '标号' : 'Pins'}</span>
      </button>

      <button
        type="button"
        data-testid="dock-toggle-ports"
        onClick={() => setShowPorts(!showPorts)}
        title={ui.showPorts}
        className={`flex items-center gap-1 rounded-full border px-2 py-1 text-[11px] font-semibold transition-colors cursor-pointer ${
          showPorts
            ? 'border-emerald-500 bg-emerald-50 text-emerald-800'
            : 'border-slate-200 bg-white text-slate-600 hover:border-slate-300'
        }`}
      >
        <GitCommitHorizontal className="h-3 w-3" />
        <span>{lang === 'zh' ? '接口' : 'Ports'}</span>
      </button>

      <button
        type="button"
        data-testid="dock-toggle-explode"
        onClick={() => setActiveExplode(getActiveExplode() > 0 ? 0 : 100)}
        title={ui.explodeLabel}
        className={`flex items-center gap-1 rounded-full border px-2 py-1 text-[11px] font-semibold transition-colors cursor-pointer ${
          isExploded
            ? 'border-amber-500 bg-amber-50 text-amber-800'
            : 'border-slate-200 bg-white text-slate-600 hover:border-slate-300'
        }`}
      >
        <Layers className="h-3 w-3" />
        <span>{isExploded ? `${activeExplode}%` : lang === 'zh' ? '爆炸' : 'Explode'}</span>
      </button>
    </div>
  );
};
