import React from 'react';
import type {
  BilingualText,
  EquipmentId,
  SoftWarning,
} from '../core/types';
import { t } from '../core/i18n';
import { useSimulatorStore } from '../core/store';
import type { ActiveEquipmentDescriptor } from '../components/viewport/SceneViewport';
import {
  getFlowWrapperEnvelope,
  getFlowWrapperPorts,
} from './flow-wrapper/schema';
import { calculateFlowWrapperMetrics } from './flow-wrapper/formulas';
import { FLOW_WRAPPER_SPECS } from './flow-wrapper/specs';

// Guardrail #11: Lazy-load 3D equipment scene chunks on demand
const LazyFlowWrapperScene = React.lazy(() => import('./flow-wrapper/FlowWrapperScene'));

export interface EquipmentCatalogItem {
  id: EquipmentId;
  sliceLabel: string;
  code: string;
  name: BilingualText;
  shortName: BilingualText;
  available: boolean;
}

export const EQUIPMENT_CATALOG: readonly EquipmentCatalogItem[] = [
  {
    id: 'flow-wrapper',
    sliceLabel: 'Slice #1',
    code: 'HFFS-4200',
    name: {
      en: 'Horizontal Flow Wrapper (HFFS)',
      zh: '卧式枕式包装机 (HFFS)',
    },
    shortName: {
      en: 'Flow Wrapper',
      zh: '枕式包装机',
    },
    available: true,
  },
  {
    id: 'biodigester',
    sliceLabel: 'Slice #2',
    code: 'AD-CSTR-520',
    name: {
      en: 'Anaerobic Biodigester (CSTR)',
      zh: '生物厌氧消化罐 (CSTR)',
    },
    shortName: {
      en: 'Biodigester',
      zh: '厌氧消化罐',
    },
    available: false,
  },
  {
    id: 'case-packer',
    sliceLabel: 'Slice #3',
    code: 'ACP-TS-300',
    name: {
      en: 'Automatic Case Packer',
      zh: '全自动装箱机 (Top/Side)',
    },
    shortName: {
      en: 'Case Packer',
      zh: '自动装箱机',
    },
    available: false,
  },
];

export interface ActiveEquipmentBundle {
  descriptor: ActiveEquipmentDescriptor;
  warnings: readonly SoftWarning[];
}

export function useActiveEquipmentBundle(): ActiveEquipmentBundle {
  const lang = useSimulatorStore((s) => s.lang);
  const flowWrapperParams = useSimulatorStore((s) => s.flowWrapperParams);

  const fwMetrics = calculateFlowWrapperMetrics(flowWrapperParams);
  const fwEnvelope = getFlowWrapperEnvelope(flowWrapperParams);
  const fwPorts = getFlowWrapperPorts(flowWrapperParams);

  const catalogItem = EQUIPMENT_CATALOG[0];

  const solverSummary =
    flowWrapperParams.solverMode === 'byShiftOutput'
      ? `Reverse Solver (${fwMetrics.effectiveSpeedPpm.toFixed(0)} ppm)`
      : `Forward (${flowWrapperParams.speedPpm.toFixed(0)} ppm)`;

  return {
    descriptor: {
      code: catalogItem.code,
      title: t(catalogItem.name, lang),
      flowDirection: flowWrapperParams.flowDirection,
      solverSummary,
      envelope: fwEnvelope,
      specs: FLOW_WRAPPER_SPECS,
      metrics: fwMetrics.cards,
      ports: fwPorts,
      renderScene: () => React.createElement(LazyFlowWrapperScene, { params: flowWrapperParams }),
    },
    warnings: fwMetrics.warnings,
  };
}
