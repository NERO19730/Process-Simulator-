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
  EQUIPMENT_CODECS,
  createDefaultEquipmentParamsMap,
  isValidEquipmentId,
  type EquipmentParamsMap,
} from '../equipment/codecs';
import { calculateFlowWrapperMetrics } from '../equipment/flow-wrapper/formulas';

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

  equipmentParams: EquipmentParamsMap;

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

  updateEquipmentParams: <K extends EquipmentId>(
    id: K,
    patch: Partial<EquipmentParamsMap[K]>,
  ) => void;
  updateActiveEquipmentParams: (patch: Record<string, unknown>) => void;
  resetActiveEquipmentParams: () => void;
  setActiveFlowDirection: (dir: FlowDirection) => void;
  getActiveExplode: () => number;
  setActiveExplode: (pct: number) => void;
  getShareableUrl: () => string;
}

const initialUrl =
  typeof window !== 'undefined' ? parseUrlSnapshot(window.location.search) : {};

const initialEquipmentParams: EquipmentParamsMap = {
  ...createDefaultEquipmentParamsMap(),
  ...(initialUrl.equipmentParams ?? {}),
};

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

  equipmentParams: initialEquipmentParams,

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
      if (!target || !isValidEquipmentId(target.equipmentId)) return s;
      const eqId = target.equipmentId;
      const codec = EQUIPMENT_CODECS[eqId];
      const sanitized = codec.sanitizeParams(target.params);
      return {
        equipmentId: eqId,
        hygienicProfile: target.hygienicProfile,
        selectedSpecId: null,
        lineSyncNotice: null,
        viewSnapNonce: s.viewSnapNonce + 1,
        compareModalOpen: false,
        equipmentParams: {
          ...s.equipmentParams,
          [eqId]: sanitized,
        },
      };
    }),

  setCompareModalOpen: (compareModalOpen) => set({ compareModalOpen }),
  clearLineSyncNotice: () => set({ lineSyncNotice: null }),

  // Existing Wave 1-3 downstream helper kept intact for backwards test compatibility.
  // Per plan, no additional cross-equipment line-sync features are added.
  sendFlowWrapperToCasePacker: () =>
    set((s) => {
      const fw = s.equipmentParams['flow-wrapper'];
      const fwDerived = calculateFlowWrapperMetrics(fw);
      const wrappedLengthMm = Math.round(fw.productLength + 2 * (fw.endSealMm ?? 15));
      const cpCodec = EQUIPMENT_CODECS['case-packer'];
      const nextCasePacker = cpCodec.sanitizeParams({
        ...s.equipmentParams['case-packer'],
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
        equipmentParams: {
          ...s.equipmentParams,
          'case-packer': nextCasePacker,
        },
        lineSyncNotice: {
          en: `Synced from Flow Wrapper: ${nextCasePacker.infeedPacksPerMin} ppm · ${nextCasePacker.packLength}×${nextCasePacker.packWidth}×${nextCasePacker.packHeight} mm (${nextCasePacker.flowDirection === 'L2R' ? 'L→R' : 'R→L'})`,
          zh: `已从枕式包装机同步：${nextCasePacker.infeedPacksPerMin} 包/分 · ${nextCasePacker.packLength}×${nextCasePacker.packWidth}×${nextCasePacker.packHeight} mm (${nextCasePacker.flowDirection === 'L2R' ? '左→右' : '右→左'})`,
        },
      };
    }),

  updateEquipmentParams: (id, patch) =>
    set((s) => {
      const codec = EQUIPMENT_CODECS[id];
      const next = codec.sanitizeParams({
        ...(s.equipmentParams[id] as unknown as Record<string, unknown>),
        ...(patch as Record<string, unknown>),
      });
      return {
        equipmentParams: {
          ...s.equipmentParams,
          [id]: next,
        },
      };
    }),

  updateActiveEquipmentParams: (patch) =>
    set((s) => {
      const eqId = s.equipmentId;
      const codec = EQUIPMENT_CODECS[eqId];
      const next = codec.sanitizeParams({
        ...(s.equipmentParams[eqId] as unknown as Record<string, unknown>),
        ...patch,
      });
      return {
        equipmentParams: {
          ...s.equipmentParams,
          [eqId]: next,
        },
      };
    }),

  resetActiveEquipmentParams: () =>
    set((s) => {
      const eqId = s.equipmentId;
      return {
        equipmentParams: {
          ...s.equipmentParams,
          [eqId]: { ...EQUIPMENT_CODECS[eqId].defaultParams },
        },
        playbackSpeed: 1,
        serviceAccessMode: false,
      };
    }),

  setActiveFlowDirection: (dir) =>
    set((s) => {
      const eqId = s.equipmentId;
      const codec = EQUIPMENT_CODECS[eqId];
      const next = codec.sanitizeParams({
        ...(s.equipmentParams[eqId] as unknown as Record<string, unknown>),
        flowDirection: dir,
      });
      return {
        equipmentParams: {
          ...s.equipmentParams,
          [eqId]: next,
        },
      };
    }),

  getActiveExplode: () => {
    const s = get();
    return s.equipmentParams[s.equipmentId].explode;
  },

  setActiveExplode: (pct) =>
    set((s) => {
      const eqId = s.equipmentId;
      const codec = EQUIPMENT_CODECS[eqId];
      const next = codec.sanitizeParams({
        ...(s.equipmentParams[eqId] as unknown as Record<string, unknown>),
        explode: pct,
      });
      return {
        equipmentParams: {
          ...s.equipmentParams,
          [eqId]: next,
        },
      };
    }),

  getShareableUrl: () => {
    const s = get();
    const activeParams = s.equipmentParams[s.equipmentId] as unknown as Record<string, unknown>;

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
