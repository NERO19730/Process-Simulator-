import { create } from 'zustand';
import type {
  BilingualText,
  CameraProjection,
  EquipmentId,
  FlowDirection,
  HygienicProfile,
  Language,
  PinnedSnapshot,
  ProjectMeta,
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
import { calculateFlowWrapperMetrics } from '../equipment/flow-wrapper/formulas';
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

const PROJECT_META_KEY = 'process-simulator:projectMeta';
const SNAPSHOTS_KEY = 'process-simulator:snapshots';
const MAX_SNAPSHOTS = 4;

const DEFAULT_PROJECT_META: ProjectMeta = {
  projectName: '',
  equipmentTag: '',
  preparedBy: '',
};

function readStorage<T>(key: string, fallback: T): T {
  if (typeof window === 'undefined') return fallback;
  try {
    const raw = window.localStorage.getItem(key);
    if (!raw) return fallback;
    return JSON.parse(raw) as T;
  } catch {
    return fallback;
  }
}

function writeStorage<T>(key: string, value: T): void {
  if (typeof window === 'undefined') return;
  try {
    window.localStorage.setItem(key, JSON.stringify(value));
  } catch {
    // Ignore storage quota or sandbox restrictions
  }
}

export interface SimulatorStoreState {
  equipmentId: EquipmentId;
  hygienicProfile: HygienicProfile;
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
  includeClearanceInExport: boolean;
  drawerOpen: boolean;
  activeDrawerTab: DrawerTab;
  selectedSpecId: string | null;
  vendorRefsOpen: boolean;
  projectMeta: ProjectMeta;
  pinnedSnapshots: PinnedSnapshot[];
  compareModalOpen: boolean;
  lineSyncNotice: BilingualText | null;

  flowWrapperParams: FlowWrapperParams;
  biodigesterParams: BiodigesterParams;
  casePackerParams: CasePackerParams;

  setEquipmentId: (id: EquipmentId) => void;
  setHygienicProfile: (profile: HygienicProfile) => void;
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
  setIncludeClearanceInExport: (include: boolean) => void;
  setDrawerOpen: (open: boolean) => void;
  toggleDrawerOpen: () => void;
  setActiveDrawerTab: (tab: DrawerTab) => void;
  setSelectedSpecId: (specId: string | null) => void;
  setVendorRefsOpen: (open: boolean) => void;
  toggleVendorRefsOpen: () => void;
  updateProjectMeta: (patch: Partial<ProjectMeta>) => void;
  pinCurrentSnapshot: (snapshot: PinnedSnapshot) => void;
  removePinnedSnapshot: (id: string) => void;
  loadPinnedSnapshot: (id: string) => void;
  setCompareModalOpen: (open: boolean) => void;
  clearLineSyncNotice: () => void;
  sendFlowWrapperToCasePacker: () => void;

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
  hygienicProfile: initialUrl.hygienicProfile ?? 'dry-food',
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
  includeClearanceInExport: true,
  drawerOpen: true,
  activeDrawerTab: 'setup',
  selectedSpecId: null,
  vendorRefsOpen: false,
  projectMeta: {
    ...DEFAULT_PROJECT_META,
    ...readStorage<Partial<ProjectMeta>>(PROJECT_META_KEY, DEFAULT_PROJECT_META),
  },
  pinnedSnapshots: readStorage<PinnedSnapshot[]>(SNAPSHOTS_KEY, []).slice(0, MAX_SNAPSHOTS),
  compareModalOpen: false,
  lineSyncNotice: null,

  flowWrapperParams: initialUrl.flowWrapperParams ?? DEFAULT_FLOW_WRAPPER_PARAMS,
  biodigesterParams: initialUrl.biodigesterParams ?? DEFAULT_BIODIGESTER_PARAMS,
  casePackerParams: initialUrl.casePackerParams ?? DEFAULT_CASE_PACKER_PARAMS,

  setEquipmentId: (id) =>
    set((s) => ({
      equipmentId: id,
      selectedSpecId: null,
      vendorRefsOpen: false,
      lineSyncNotice: null,
      viewSnapNonce: s.viewSnapNonce + 1,
    })),

  setHygienicProfile: (hygienicProfile) => set({ hygienicProfile }),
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
  setIncludeClearanceInExport: (includeClearanceInExport) => set({ includeClearanceInExport }),
  setDrawerOpen: (drawerOpen) => set({ drawerOpen }),
  toggleDrawerOpen: () => set((s) => ({ drawerOpen: !s.drawerOpen })),
  setActiveDrawerTab: (activeDrawerTab) => set({ activeDrawerTab }),
  setSelectedSpecId: (selectedSpecId) =>
    set((s) => ({
      selectedSpecId,
      vendorRefsOpen: selectedSpecId !== null ? false : s.vendorRefsOpen,
    })),
  setVendorRefsOpen: (open) =>
    set((s) => ({
      vendorRefsOpen: open,
      selectedSpecId: open ? null : s.selectedSpecId,
    })),
  toggleVendorRefsOpen: () =>
    set((s) => {
      const next = !s.vendorRefsOpen;
      return {
        vendorRefsOpen: next,
        selectedSpecId: next ? null : s.selectedSpecId,
      };
    }),

  updateProjectMeta: (patch) =>
    set((s) => {
      const next = { ...s.projectMeta, ...patch };
      writeStorage(PROJECT_META_KEY, next);
      return { projectMeta: next };
    }),

  pinCurrentSnapshot: (snapshot) =>
    set((s) => {
      const next = [snapshot, ...s.pinnedSnapshots].slice(0, MAX_SNAPSHOTS);
      writeStorage(SNAPSHOTS_KEY, next);
      return { pinnedSnapshots: next };
    }),

  removePinnedSnapshot: (id) =>
    set((s) => {
      const next = s.pinnedSnapshots.filter((item) => item.id !== id);
      writeStorage(SNAPSHOTS_KEY, next);
      return { pinnedSnapshots: next };
    }),

  loadPinnedSnapshot: (id) =>
    set((s) => {
      const target = s.pinnedSnapshots.find((item) => item.id === id);
      if (!target) return s;
      const basePatch = {
        equipmentId: target.equipmentId,
        hygienicProfile: target.hygienicProfile,
        selectedSpecId: null,
        lineSyncNotice: null,
        viewSnapNonce: s.viewSnapNonce + 1,
        compareModalOpen: false,
      };
      if (target.equipmentId === 'flow-wrapper') {
        return {
          ...basePatch,
          flowWrapperParams: sanitizeFlowWrapperParams(
            target.params as Partial<Record<keyof FlowWrapperParams, unknown>>,
          ),
        };
      }
      if (target.equipmentId === 'biodigester') {
        return {
          ...basePatch,
          biodigesterParams: sanitizeBiodigesterParams(
            target.params as Partial<Record<keyof BiodigesterParams, unknown>>,
          ),
        };
      }
      return {
        ...basePatch,
        casePackerParams: sanitizeCasePackerParams(
          target.params as Partial<Record<keyof CasePackerParams, unknown>>,
        ),
      };
    }),

  setCompareModalOpen: (compareModalOpen) => set({ compareModalOpen }),
  clearLineSyncNotice: () => set({ lineSyncNotice: null }),

  sendFlowWrapperToCasePacker: () =>
    set((s) => {
      const fw = s.flowWrapperParams;
      const fwDerived = calculateFlowWrapperMetrics(fw);
      const wrappedLengthMm = Math.round(fw.productLength + 2 * (fw.endSealMm ?? 15));
      const nextCasePacker = sanitizeCasePackerParams({
        ...s.casePackerParams,
        solverMode: 'byPackInfeed',
        flowDirection: fw.flowDirection,
        infeedPacksPerMin: Math.round(fwDerived.effectiveSpeedPpm),
        packLength: wrappedLengthMm,
        packWidth: Math.round(fw.productWidth),
        packHeight: Math.round(fw.productHeight),
        efficiencyPct: fw.efficiencyPct,
        shiftHours: fw.shiftHours,
      });

      return {
        equipmentId: 'case-packer',
        selectedSpecId: null,
        activeDrawerTab: 'setup',
        viewSnapNonce: s.viewSnapNonce + 1,
        casePackerParams: nextCasePacker,
        lineSyncNotice: {
          en: `Synced from Flow Wrapper: ${nextCasePacker.infeedPacksPerMin} ppm · ${nextCasePacker.packLength}×${nextCasePacker.packWidth}×${nextCasePacker.packHeight} mm (${nextCasePacker.flowDirection === 'L2R' ? 'L→R' : 'R→L'})`,
          zh: `已从枕式包装机同步：${nextCasePacker.infeedPacksPerMin} 包/分 · ${nextCasePacker.packLength}×${nextCasePacker.packWidth}×${nextCasePacker.packHeight} mm (${nextCasePacker.flowDirection === 'L2R' ? '左→右' : '右→左'})`,
        },
      };
    }),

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
      hygienicProfile: s.hygienicProfile,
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
