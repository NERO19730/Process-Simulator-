import React from 'react';
import type {
  BilingualText,
  EquipmentId,
  SoftWarning,
} from '../core/types';
import { t } from '../core/i18n';
import { applyHygienicProfileToSpecs } from '../core/hygienicProfiles';
import { useSimulatorStore } from '../core/store';
import type { ActiveEquipmentDescriptor } from '../components/viewport/SceneViewport';

import {
  getFlowWrapperClearanceZones,
  getFlowWrapperEnvelope,
  getFlowWrapperPorts,
  getFlowWrapperServiceEnvelope,
} from './flow-wrapper/schema';
import { calculateFlowWrapperMetrics } from './flow-wrapper/formulas';
import { FLOW_WRAPPER_SPECS } from './flow-wrapper/specs';
import { FLOW_WRAPPER_VENDOR_REFERENCES } from './flow-wrapper/references';

import {
  getBiodigesterClearanceZones,
  getBiodigesterEnvelope,
  getBiodigesterPorts,
  getBiodigesterServiceEnvelope,
} from './biodigester/schema';
import { calculateBiodigesterMetrics } from './biodigester/formulas';
import { BIODIGESTER_SPECS } from './biodigester/specs';
import { BIODIGESTER_VENDOR_REFERENCES } from './biodigester/references';

import {
  getCasePackerClearanceZones,
  getCasePackerEnvelope,
  getCasePackerPorts,
  getCasePackerServiceEnvelope,
} from './case-packer/schema';
import { calculateCasePackerMetrics } from './case-packer/formulas';
import { CASE_PACKER_SPECS } from './case-packer/specs';
import { CASE_PACKER_VENDOR_REFERENCES } from './case-packer/references';

// Guardrail #11: Lazy-load 3D equipment scene chunks on demand, then warm remaining tiny (~4 kB)
// equipment chunks right after initial paint so equipment switching is 0ms & 100% offline-ready.
const loadFlowWrapper = () => import('./flow-wrapper/FlowWrapperScene');
const loadBiodigester = () => import('./biodigester/BiodigesterScene');
const loadCasePacker = () => import('./case-packer/CasePackerScene');

const LazyFlowWrapperScene = React.lazy(() => loadFlowWrapper());
const LazyBiodigesterScene = React.lazy(() => loadBiodigester());
const LazyCasePackerScene = React.lazy(() => loadCasePacker());

if (typeof window !== 'undefined') {
  window.setTimeout(() => {
    void loadFlowWrapper();
    void loadBiodigester();
    void loadCasePacker();
  }, 60);
}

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
    sliceLabel: '#1',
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
    sliceLabel: '#2',
    code: 'AD-CSTR-520',
    name: {
      en: 'Anaerobic Biodigester (CSTR)',
      zh: '生物厌氧消化罐 (CSTR)',
    },
    shortName: {
      en: 'Biodigester',
      zh: '厌氧消化罐',
    },
    available: true,
  },
  {
    id: 'case-packer',
    sliceLabel: '#3',
    code: 'ACP-TS-300',
    name: {
      en: 'Automatic Case Packer',
      zh: '全自动装箱机 (Top/Side)',
    },
    shortName: {
      en: 'Case Packer',
      zh: '自动装箱机',
    },
    available: true,
  },
];

export interface ActiveEquipmentBundle {
  descriptor: ActiveEquipmentDescriptor;
  warnings: readonly SoftWarning[];
}

export function useActiveEquipmentBundle(): ActiveEquipmentBundle {
  const equipmentId = useSimulatorStore((s) => s.equipmentId);
  const hygienicProfile = useSimulatorStore((s) => s.hygienicProfile);
  const lang = useSimulatorStore((s) => s.lang);
  const flowWrapperParams = useSimulatorStore((s) => s.flowWrapperParams);
  const biodigesterParams = useSimulatorStore((s) => s.biodigesterParams);
  const casePackerParams = useSimulatorStore((s) => s.casePackerParams);

  if (equipmentId === 'biodigester') {
    const bioMetrics = calculateBiodigesterMetrics(biodigesterParams);
    const bioEnvelope = getBiodigesterEnvelope(biodigesterParams);
    const bioPorts = getBiodigesterPorts(biodigesterParams);
    const bioZones = getBiodigesterClearanceZones(biodigesterParams);
    const bioServiceEnv = getBiodigesterServiceEnvelope(biodigesterParams);
    const bioSpecs = applyHygienicProfileToSpecs(BIODIGESTER_SPECS, hygienicProfile, 'biodigester');
    const item = EQUIPMENT_CATALOG[1];

    const mixTag = biodigesterParams.agitatorType === 'submersibleMast' ? 'Submersible' : 'Central';
    const heatTag = biodigesterParams.heatingType === 'externalExchanger' ? 'Ext. HX' : 'Coil';
    const solverSummary =
      biodigesterParams.solverMode === 'byHRT'
        ? `HRT Solver (${biodigesterParams.targetHrtDays}d → Ø${bioMetrics.effectiveDiameterM}m) · ${mixTag} / ${heatTag}`
        : `Vol Solver (HRT ${bioMetrics.hrtDays.toFixed(1)}d) · ${mixTag} / ${heatTag}`;

    return {
      descriptor: {
        equipmentId: 'biodigester',
        hygienicProfile,
        code: item.code,
        title: t(item.name, lang),
        flowDirection: biodigesterParams.flowDirection,
        solverSummary,
        envelope: bioEnvelope,
        serviceEnvelope: bioServiceEnv,
        clearanceZones: bioZones,
        specs: bioSpecs,
        metrics: bioMetrics.cards,
        utilities: bioMetrics.utilities,
        assumptions: bioMetrics.assumptions,
        warnings: bioMetrics.warnings,
        ports: bioPorts,
        vendorReferences: BIODIGESTER_VENDOR_REFERENCES,
        activeReferenceTags: [
          hygienicProfile,
          biodigesterParams.agitatorType,
          biodigesterParams.heatingType,
          bioMetrics.thermalRegime,
        ],
        renderScene: () => React.createElement(LazyBiodigesterScene, { params: biodigesterParams }),
      },
      warnings: bioMetrics.warnings,
    };
  }

  if (equipmentId === 'case-packer') {
    const cpMetrics = calculateCasePackerMetrics(casePackerParams);
    const cpEnvelope = getCasePackerEnvelope(casePackerParams);
    const cpPorts = getCasePackerPorts(casePackerParams);
    const cpZones = getCasePackerClearanceZones(casePackerParams);
    const cpServiceEnv = getCasePackerServiceEnvelope(casePackerParams);
    const cpSpecs = applyHygienicProfileToSpecs(CASE_PACKER_SPECS, hygienicProfile, 'case-packer');
    const item = EQUIPMENT_CATALOG[2];

    const loadModeTag = casePackerParams.loadStyle === 'topLoad' ? 'Top-Load' : 'Side-Load';
    const sealTag = casePackerParams.sealingType === 'hotMelt' ? 'Hot-Melt' : 'Tape';
    const solverSummary = `${loadModeTag} · ${sealTag} · ${casePackerParams.colsC}×${casePackerParams.rowsR}×${casePackerParams.layersL} (${cpMetrics.effectiveCasesPerMin.toFixed(1)} cpm)`;

    return {
      descriptor: {
        equipmentId: 'case-packer',
        hygienicProfile,
        code: item.code,
        title: t(item.name, lang),
        flowDirection: casePackerParams.flowDirection,
        solverSummary,
        envelope: cpEnvelope,
        serviceEnvelope: cpServiceEnv,
        clearanceZones: cpZones,
        specs: cpSpecs,
        metrics: cpMetrics.cards,
        utilities: cpMetrics.utilities,
        assumptions: cpMetrics.assumptions,
        warnings: cpMetrics.warnings,
        ports: cpPorts,
        vendorReferences: CASE_PACKER_VENDOR_REFERENCES,
        activeReferenceTags: [
          hygienicProfile,
          casePackerParams.loadStyle,
          casePackerParams.sealingType,
        ],
        renderScene: () => React.createElement(LazyCasePackerScene, { params: casePackerParams }),
      },
      warnings: cpMetrics.warnings,
    };
  }

  const fwMetrics = calculateFlowWrapperMetrics(flowWrapperParams);
  const fwEnvelope = getFlowWrapperEnvelope(flowWrapperParams);
  const fwPorts = getFlowWrapperPorts(flowWrapperParams);
  const fwZones = getFlowWrapperClearanceZones(flowWrapperParams);
  const fwServiceEnv = getFlowWrapperServiceEnvelope(flowWrapperParams);
  const fwSpecs = applyHygienicProfileToSpecs(FLOW_WRAPPER_SPECS, hygienicProfile, 'flow-wrapper');
  const item = EQUIPMENT_CATALOG[0];

  const sealHeadTag = flowWrapperParams.sealingHeadType === 'boxMotion' ? 'Box-Motion' : 'Rotary';
  const solverSummary =
    flowWrapperParams.solverMode === 'byShiftOutput'
      ? `Reverse Solver (${fwMetrics.effectiveSpeedPpm.toFixed(0)} ppm) · ${sealHeadTag}`
      : `Forward (${flowWrapperParams.speedPpm.toFixed(0)} ppm) · ${sealHeadTag}`;

  return {
    descriptor: {
      equipmentId: 'flow-wrapper',
      hygienicProfile,
      code: item.code,
      title: t(item.name, lang),
      flowDirection: flowWrapperParams.flowDirection,
      solverSummary,
      envelope: fwEnvelope,
      serviceEnvelope: fwServiceEnv,
      clearanceZones: fwZones,
      specs: fwSpecs,
      metrics: fwMetrics.cards,
      utilities: fwMetrics.utilities,
      assumptions: fwMetrics.assumptions,
      warnings: fwMetrics.warnings,
      ports: fwPorts,
      vendorReferences: FLOW_WRAPPER_VENDOR_REFERENCES,
      activeReferenceTags: [
        hygienicProfile,
        flowWrapperParams.sealingHeadType,
        flowWrapperParams.infeedType,
        flowWrapperParams.sealStyle,
      ],
      renderScene: () => React.createElement(LazyFlowWrapperScene, { params: flowWrapperParams }),
    },
    warnings: fwMetrics.warnings,
  };
}
