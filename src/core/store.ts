import { create } from 'zustand';
import type {
  CameraProjection,
  EquipmentId,
  FlowDirection,
  Language,
  UnitSystem,
  ViewPresetId,
} from './types';
import { resetSimClock } from './simClock';
import { parseUrlSnapshot, serializeUrlSnapshot } from './urlState';
import {
  DEFAULT_FLOW_WRAPPER_PARAMS,
  sanitizeFlowWrapperParams,
  type FlowWrapperParams,
} from '../equipment/flow-wrapper/schema';

export interface SimulatorStoreState {
  equipmentId: EquipmentId;
  lang: Language;
  units: UnitSystem;
  projection: CameraProjection;
  activeView: ViewPresetId;
  viewSnapNonce: number;
  isPlaying: boolean;
  playbackSpeed: number;
  presentationMode: boolean;
  showSpecPins: boolean;
  showPorts: boolean;
  selectedSpecId: string | null;

  flowWrapperParams: FlowWrapperParams;
  extraParams: Record<string, Record<string, unknown>>;

  setEquipmentId: (id: EquipmentId) => void;
  setLang: (lang: Language) => void;
  setUnits: (units: UnitSystem) => void;
  setProjection: (projection: CameraProjection) => void;
  toggleProjection: () => void;
  snapToView: (view: ViewPresetId) => void;
  setIsPlaying: (playing: boolean) => void;
  togglePlaying: () => void;
  setPlaybackSpeed: (speed: number) => void;
  zeroPhase: () => void;
  setPresentationMode: (enabled: boolean) => void;
  setShowSpecPins: (visible: boolean) => void;
  setShowPorts: (visible: boolean) => void;
  setSelectedSpecId: (specId: string | null) => void;

  updateFlowWrapperParams: (patch: Partial<FlowWrapperParams>) => void;
  resetActiveEquipmentParams: () => void;
  setActiveFlowDirection: (dir: FlowDirection) => void;
  getShareableUrl: () => string;
}

const initialUrl =
  typeof window !== 'undefined' ? parseUrlSnapshot(window.location.search) : {};

export const useSimulatorStore = create<SimulatorStoreState>((set, get) => ({
  equipmentId: initialUrl.equipmentId ?? 'flow-wrapper',
  lang: initialUrl.lang ?? 'en',
  units: initialUrl.units ?? 'metric',
  projection: initialUrl.projection ?? 'perspective',
  activeView: initialUrl.activeView ?? 'iso_f_r_t',
  viewSnapNonce: 1,
  isPlaying: true,
  playbackSpeed: initialUrl.playbackSpeed ?? 1,
  presentationMode: false,
  showSpecPins: true,
  showPorts: true,
  selectedSpecId: null,

  flowWrapperParams: initialUrl.flowWrapperParams ?? DEFAULT_FLOW_WRAPPER_PARAMS,
  extraParams: initialUrl.extraEquipmentParams ?? {},

  setEquipmentId: (id) =>
    set((s) => ({
      equipmentId: id,
      selectedSpecId: null,
      viewSnapNonce: s.viewSnapNonce + 1,
    })),

  setLang: (lang) => set({ lang }),
  setUnits: (units) => set({ units }),
  setProjection: (projection) => set({ projection }),
  toggleProjection: () =>
    set((s) => ({
      projection: s.projection === 'perspective' ? 'orthographic' : 'perspective',
    })),

  snapToView: (view) =>
    set((s) => ({
      activeView: view,
      viewSnapNonce: s.viewSnapNonce + 1,
    })),

  setIsPlaying: (isPlaying) => set({ isPlaying }),
  togglePlaying: () => set((s) => ({ isPlaying: !s.isPlaying })),
  setPlaybackSpeed: (playbackSpeed) => set({ playbackSpeed }),
  zeroPhase: () => {
    resetSimClock(0);
  },

  setPresentationMode: (presentationMode) => set({ presentationMode }),
  setShowSpecPins: (showSpecPins) => set({ showSpecPins }),
  setShowPorts: (showPorts) => set({ showPorts }),
  setSelectedSpecId: (selectedSpecId) => set({ selectedSpecId }),

  updateFlowWrapperParams: (patch) =>
    set((s) => ({
      flowWrapperParams: sanitizeFlowWrapperParams({
        ...s.flowWrapperParams,
        ...patch,
      }),
    })),

  resetActiveEquipmentParams: () =>
    set((s) => {
      if (s.equipmentId === 'flow-wrapper') {
        return {
          flowWrapperParams: DEFAULT_FLOW_WRAPPER_PARAMS,
          playbackSpeed: 1,
        };
      }
      return {};
    }),

  setActiveFlowDirection: (dir) =>
    set((s) => {
      if (s.equipmentId === 'flow-wrapper') {
        return {
          flowWrapperParams: sanitizeFlowWrapperParams({
            ...s.flowWrapperParams,
            flowDirection: dir,
          }),
        };
      }
      return {};
    }),

  getShareableUrl: () => {
    const s = get();
    const activeParams =
      s.equipmentId === 'flow-wrapper'
        ? (s.flowWrapperParams as unknown as Record<string, unknown>)
        : (s.extraParams[s.equipmentId] ?? {});

    const query = serializeUrlSnapshot({
      equipmentId: s.equipmentId,
      lang: s.lang,
      units: s.units,
      projection: s.projection,
      activeView: s.activeView,
      playbackSpeed: s.playbackSpeed,
      activeParams,
    });

    if (typeof window === 'undefined') {
      return query;
    }
    const url = `${window.location.origin}${window.location.pathname}${query}`;
    window.history.replaceState(null, '', query);
    return url;
  },
}));
