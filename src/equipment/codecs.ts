import type { EquipmentId } from '../core/types';
import {
  DEFAULT_FLOW_WRAPPER_PARAMS,
  sanitizeFlowWrapperParams,
  type FlowWrapperParams,
} from './flow-wrapper/schema';
import {
  DEFAULT_BIODIGESTER_PARAMS,
  sanitizeBiodigesterParams,
  type BiodigesterParams,
} from './biodigester/schema';
import {
  DEFAULT_CASE_PACKER_PARAMS,
  sanitizeCasePackerParams,
  type CasePackerParams,
} from './case-packer/schema';

/**
 * Pure TypeScript equipment parameter codecs (zero React / store / registry imports)
 * so urlState.ts and store.ts can stay strictly DAG-ordered with zero circular dependencies.
 */
export interface EquipmentParamsMap {
  'flow-wrapper': FlowWrapperParams;
  biodigester: BiodigesterParams;
  'case-packer': CasePackerParams;
}

export interface EquipmentParamCodec<K extends EquipmentId> {
  defaultParams: EquipmentParamsMap[K];
  sanitizeParams: (raw: Record<string, unknown>) => EquipmentParamsMap[K];
}

export const EQUIPMENT_IDS: readonly EquipmentId[] = [
  'flow-wrapper',
  'biodigester',
  'case-packer',
];

export const EQUIPMENT_CODECS: { [K in EquipmentId]: EquipmentParamCodec<K> } = {
  'flow-wrapper': {
    defaultParams: DEFAULT_FLOW_WRAPPER_PARAMS,
    sanitizeParams: (raw) =>
      sanitizeFlowWrapperParams(raw as Partial<Record<keyof FlowWrapperParams, unknown>>),
  },
  biodigester: {
    defaultParams: DEFAULT_BIODIGESTER_PARAMS,
    sanitizeParams: (raw) =>
      sanitizeBiodigesterParams(raw as Partial<Record<keyof BiodigesterParams, unknown>>),
  },
  'case-packer': {
    defaultParams: DEFAULT_CASE_PACKER_PARAMS,
    sanitizeParams: (raw) =>
      sanitizeCasePackerParams(raw as Partial<Record<keyof CasePackerParams, unknown>>),
  },
};

export function createDefaultEquipmentParamsMap(): EquipmentParamsMap {
  return {
    'flow-wrapper': { ...DEFAULT_FLOW_WRAPPER_PARAMS },
    biodigester: { ...DEFAULT_BIODIGESTER_PARAMS },
    'case-packer': { ...DEFAULT_CASE_PACKER_PARAMS },
  };
}

export function isValidEquipmentId(val: unknown): val is EquipmentId {
  return typeof val === 'string' && (EQUIPMENT_IDS as readonly string[]).includes(val);
}
