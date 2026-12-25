import type React from 'react';
import type {
  AssumptionSummaryItem,
  BilingualText,
  BoundingEnvelope,
  ClearanceZone2D,
  DxfFootprintShape,
  EquipmentArchetype,
  EquipmentCategoryId,
  EquipmentId,
  EquipmentPort,
  HygienicEquipmentMode,
  HygienicProfile,
  Language,
  MetricCardData,
  ServiceEnvelope2D,
  SoftWarning,
  SubassemblySpec,
  UtilityEstimateItem,
  VendorReference,
  ViewSliderDescriptor,
} from '../core/types';
import type { EquipmentParamsMap } from './codecs';

export interface ComputedEquipmentBundle {
  solverSummary: string;
  envelope: BoundingEnvelope;
  serviceEnvelope: ServiceEnvelope2D;
  clearanceZones: readonly ClearanceZone2D[];
  ports: readonly EquipmentPort[];
  metrics: readonly MetricCardData[];
  utilities: readonly UtilityEstimateItem[];
  assumptions: readonly AssumptionSummaryItem[];
  warnings: readonly SoftWarning[];
  activeReferenceTags: readonly string[];
}

export interface EquipmentModuleDefinition<K extends EquipmentId> {
  id: K;
  categoryId: EquipmentCategoryId;
  archetype: EquipmentArchetype;
  sliceLabel: string;
  code: string;
  name: BilingualText;
  shortName: BilingualText;
  tagline: BilingualText;
  keywords: readonly string[];
  available: boolean;
  hygienicMode: HygienicEquipmentMode;
  dxfFootprint: DxfFootprintShape;
  specs: readonly SubassemblySpec[];
  vendorReferences: readonly VendorReference[];
  computeBundle: (
    params: EquipmentParamsMap[K],
    hygienicProfile: HygienicProfile,
    lang: Language,
  ) => ComputedEquipmentBundle;
  formatSnapshotLabel: (params: EquipmentParamsMap[K]) => string;
  getViewSliders: (
    params: EquipmentParamsMap[K],
    update: (patch: Partial<EquipmentParamsMap[K]>) => void,
    lang: Language,
  ) => ViewSliderDescriptor[];
  SetupTab: React.ComponentType;
  preloadScene: () => Promise<unknown>;
  renderScene: (params: EquipmentParamsMap[K]) => React.ReactNode;
}
