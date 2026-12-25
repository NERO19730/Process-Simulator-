import { VIEW_PRESET_MAP } from './views';
import type {
  CameraProjection,
  EquipmentId,
  HygienicProfile,
  Language,
  UnitSystem,
  ViewPresetId,
} from './types';
import {
  EQUIPMENT_CODECS,
  isValidEquipmentId,
  type EquipmentParamsMap,
} from '../equipment/codecs';
import type { FlowWrapperParams } from '../equipment/flow-wrapper/schema';
import type { BiodigesterParams } from '../equipment/biodigester/schema';
import type { CasePackerParams } from '../equipment/case-packer/schema';

export interface UrlSnapshotState {
  equipmentId: EquipmentId;
  hygienicProfile: HygienicProfile;
  lang: Language;
  units: UnitSystem;
  projection: CameraProjection;
  activeView: ViewPresetId;
  playbackSpeed: number;
  equipmentParams?: Partial<EquipmentParamsMap>;
  /** Backwards-compatible aliases populated for existing tests & callers */
  flowWrapperParams?: FlowWrapperParams;
  biodigesterParams?: BiodigesterParams;
  casePackerParams?: CasePackerParams;
}

const VALID_HYGIENIC_PROFILES: readonly HygienicProfile[] = [
  'dry-food',
  'wet-washdown',
  'pharma-gmp',
];

const VALID_SPEEDS = [0.25, 0.5, 1, 2];

export function serializeUrlSnapshot(state: {
  equipmentId: EquipmentId;
  hygienicProfile?: HygienicProfile;
  lang: Language;
  units: UnitSystem;
  projection: CameraProjection;
  activeView: ViewPresetId;
  playbackSpeed: number;
  activeParams: Record<string, unknown>;
}): string {
  const params = new URLSearchParams();
  params.set('eq', state.equipmentId);
  if (state.hygienicProfile) {
    params.set('prof', state.hygienicProfile);
  }
  params.set('lang', state.lang);
  params.set('units', state.units);
  params.set('proj', state.projection);
  params.set('view', state.activeView);
  params.set('spd', String(state.playbackSpeed));

  for (const [key, value] of Object.entries(state.activeParams)) {
    if (value !== undefined && value !== null) {
      params.set(`p_${key}`, String(value));
    }
  }

  return `?${params.toString()}`;
}

export function parseUrlSnapshot(search: string): Partial<UrlSnapshotState> {
  if (!search || search === '?') {
    return {};
  }

  const sp = new URLSearchParams(search.startsWith('?') ? search : `?${search}`);
  const result: Partial<UrlSnapshotState> = {};

  const eq = sp.get('eq');
  if (isValidEquipmentId(eq)) {
    result.equipmentId = eq;
  }

  const prof = sp.get('prof') as HygienicProfile | null;
  if (prof && VALID_HYGIENIC_PROFILES.includes(prof)) {
    result.hygienicProfile = prof;
  }

  const lang = sp.get('lang');
  if (lang === 'en' || lang === 'zh') {
    result.lang = lang;
  }

  const units = sp.get('units');
  if (units === 'metric' || units === 'imperial') {
    result.units = units;
  }

  const proj = sp.get('proj');
  if (proj === 'perspective' || proj === 'orthographic') {
    result.projection = proj;
  }

  const view = sp.get('view') as ViewPresetId | null;
  if (view && view in VIEW_PRESET_MAP) {
    result.activeView = view;
  }

  const spdRaw = Number(sp.get('spd'));
  if (VALID_SPEEDS.includes(spdRaw)) {
    result.playbackSpeed = spdRaw;
  }

  const rawEquipmentParams: Record<string, unknown> = {};
  for (const [key, value] of sp.entries()) {
    if (key.startsWith('p_')) {
      const paramKey = key.slice(2);
      const asNum = Number(value);
      rawEquipmentParams[paramKey] =
        value.trim() !== '' && Number.isFinite(asNum) ? asNum : value;
    }
  }

  const targetEq: EquipmentId = result.equipmentId ?? 'flow-wrapper';
  if (Object.keys(rawEquipmentParams).length > 0) {
    const codec = EQUIPMENT_CODECS[targetEq];
    const sanitized = codec.sanitizeParams({
      ...(codec.defaultParams as unknown as Record<string, unknown>),
      ...rawEquipmentParams,
    });
    result.equipmentParams = { [targetEq]: sanitized } as Partial<EquipmentParamsMap>;

    if (targetEq === 'flow-wrapper') {
      result.flowWrapperParams = sanitized as FlowWrapperParams;
    } else if (targetEq === 'biodigester') {
      result.biodigesterParams = sanitized as BiodigesterParams;
    } else if (targetEq === 'case-packer') {
      result.casePackerParams = sanitized as CasePackerParams;
    }
  }

  return result;
}
