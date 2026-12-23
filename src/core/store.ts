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
import {
  DEFAULT_BIODIGESTER_PARAMS,
  sanitizeBiodigesterParams,
  type BiodigesterParams,
} from '../equipment/biodigester/schema';
import {
  DEFAULT_CASE_PACKER_PARAMS,
  sanitizeCasePackerParams,
  type CasePackerParams,
} from '../equipment/case-packer/schema';

export type DrawerTab = 'setup' | 'view' | 'specs';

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
  showOperatorAccess: boolean;
  serviceAccessMode: boolean;
  drawerOpen: boolean;
  activeDrawerTab: DrawerTab;
  selectedSpecId: string | null;

  flowWrapperParams: FlowWrapperParams;
  biodigesterParams: BiodigesterParams;
  casePackerParams: CasePackerParams;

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
  setShowOperatorAccess: (visible: boolean) => void;
  setServiceAccessMode: (enabled: boolean) => void;
  setDrawerOpen: (open: boolean) => void;
  toggleDrawerOpen: () => void;
  setActiveDrawerTab: (tab: DrawerTab) => void;
  setSelectedSpecId: (specId: string | null) => void;

  updateFlowWrapperParams: (patch: Partial<FlowWrapperParams>) => void;
  updateBiodigesterParams: (patch: Partial<BiodigesterParams>) => void;
  updateCasePackerParams: (patch: Partial<CasePackerParams>) => void;
  resetActiveEquipmentParams: () => void;
  setActiveFlowDirection: (dir: FlowDirection) => void;
  getActiveExplode: () => number;
  setActiveExplode: (pct: number) => void;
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
  showSpecPins: false,
  showPorts: false,
  showOperatorAccess: true,
  serviceAccessMode: false,
  drawerOpen: true,
  activeDrawerTab: 'setup',
  selectedSpecId: null,

  flowWrapperParams: initialUrl.flowWrapperParams ?? DEFAULT_FLOW_WRAPPER_PARAMS,
  biodigesterParams: initialUrl.biodigesterParams ?? DEFAULT_BIODIGESTER_PARAMS,
  casePackerParams: initialUrl.casePackerParams ?? DEFAULT_CASE_PACKER_PARAMS,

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
  setShowOperatorAccess: (showOperatorAccess) => set({ showOperatorAccess }),
  setServiceAccessMode: (serviceAccessMode) => set({ serviceAccessMode }),
  setDrawerOpen: (drawerOpen) => set({ drawerOpen }),
  toggleDrawerOpen: () => set((s) => ({ drawerOpen: !s.drawerOpen })),
  setActiveDrawerTab: (activeDrawerTab) => set({ activeDrawerTab }),
  setSelectedSpecId: (selectedSpecId) => set({ selectedSpecId }),

  updateFlowWrapperParams: (patch) =>
    set((s) => ({
      flowWrapperParams: sanitizeFlowWrapperParams({
        ...s.flowWrapperParams,
        ...patch,
      }),
    })),

  updateBiodigesterParams: (patch) =>
    set((s) => ({
      biodigesterParams: sanitizeBiodigesterParams({
        ...s.biodigesterParams,
        ...patch,
      }),
    })),

  updateCasePackerParams: (patch) =>
    set((s) => ({
      casePackerParams: sanitizeCasePackerParams({
        ...s.casePackerParams,
        ...patch,
      }),
    })),

  resetActiveEquipmentParams: () =>
    set((s) => {
      if (s.equipmentId === 'flow-wrapper') {
        return {
          flowWrapperParams: DEFAULT_FLOW_WRAPPER_PARAMS,
          playbackSpeed: 1,
          serviceAccessMode: false,
        };
      }
      if (s.equipmentId === 'biodigester') {
        return {
          biodigesterParams: DEFAULT_BIODIGESTER_PARAMS,
          playbackSpeed: 1,
          serviceAccessMode: false,
        };
      }
      return {
        casePackerParams: DEFAULT_CASE_PACKER_PARAMS,
        playbackSpeed: 1,
        serviceAccessMode: false,
      };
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
      if (s.equipmentId === 'biodigester') {
        return {
          biodigesterParams: sanitizeBiodigesterParams({
            ...s.biodigesterParams,
            flowDirection: dir,
          }),
        };
      }
      return {
        casePackerParams: sanitizeCasePackerParams({
          ...s.casePackerParams,
          flowDirection: dir,
        }),
      };
    }),

  getActiveExplode: () => {
    const s = get();
    if (s.equipmentId === 'flow-wrapper') return s.flowWrapperParams.explode;
    if (s.equipmentId === 'biodigester') return s.biodigesterParams.explode;
    return s.casePackerParams.explode;
  },

  setActiveExplode: (pct) =>
    set((s) => {
      if (s.equipmentId === 'flow-wrapper') {
        return {
          flowWrapperParams: sanitizeFlowWrapperParams({
            ...s.flowWrapperParams,
            explode: pct,
          }),
        };
      }
      if (s.equipmentId === 'biodigester') {
        return {
          biodigesterParams: sanitizeBiodigesterParams({
            ...s.biodigesterParams,
            explode: pct,
          }),
        };
      }
      return {
        casePackerParams: sanitizeCasePackerParams({
          ...s.casePackerParams,
          explode: pct,
        }),
      };
    }),

  getShareableUrl: () => {
    const s = get();
    const activeParams =
      s.equipmentId === 'flow-wrapper'
        ? (s.flowWrapperParams as unknown as Record<string, unknown>)
        : s.equipmentId === 'biodigester'
          ? (s.biodigesterParams as unknown as Record<string, unknown>)
          : (s.casePackerParams as unknown as Record<string, unknown>);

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
