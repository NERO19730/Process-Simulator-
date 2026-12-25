import React from 'react';
import type {
  BilingualText,
  EquipmentArchetype,
  EquipmentCategoryId,
  EquipmentId,
  SoftWarning,
} from '../core/types';
import { t } from '../core/i18n';
import { applyHygienicProfileToSpecs } from '../core/hygienicProfiles';
import { useSimulatorStore } from '../core/store';
import type { ActiveEquipmentDescriptor } from '../components/viewport/SceneViewport';
import type { EquipmentParamsMap } from './codecs';
import type { EquipmentModuleDefinition } from './moduleContract';

import {
  getFlowWrapperClearanceZones,
  getFlowWrapperEnvelope,
  getFlowWrapperPorts,
  getFlowWrapperServiceEnvelope,
} from './flow-wrapper/schema';
import { calculateFlowWrapperMetrics } from './flow-wrapper/formulas';
import { FLOW_WRAPPER_SPECS } from './flow-wrapper/specs';
import { FLOW_WRAPPER_VENDOR_REFERENCES } from './flow-wrapper/references';
import { FlowWrapperSetupTab } from './flow-wrapper/FlowWrapperSetupTab';

import {
  getBiodigesterClearanceZones,
  getBiodigesterEnvelope,
  getBiodigesterPorts,
  getBiodigesterServiceEnvelope,
} from './biodigester/schema';
import { calculateBiodigesterMetrics } from './biodigester/formulas';
import { BIODIGESTER_SPECS } from './biodigester/specs';
import { BIODIGESTER_VENDOR_REFERENCES } from './biodigester/references';
import { BiodigesterSetupTab } from './biodigester/BiodigesterSetupTab';

import {
  getCasePackerClearanceZones,
  getCasePackerEnvelope,
  getCasePackerPorts,
  getCasePackerServiceEnvelope,
} from './case-packer/schema';
import { calculateCasePackerMetrics } from './case-packer/formulas';
import { CASE_PACKER_SPECS } from './case-packer/specs';
import { CASE_PACKER_VENDOR_REFERENCES } from './case-packer/references';
import { CasePackerSetupTab } from './case-packer/CasePackerSetupTab';

// Guardrail #11: Lazy-load every 3D equipment scene chunk on demand.
// No eager startup pre-warm loop — chunks are preloaded on hover/focus inside EquipmentCatalogPopover.
const loadFlowWrapper = () => import('./flow-wrapper/FlowWrapperScene');
const loadBiodigester = () => import('./biodigester/BiodigesterScene');
const loadCasePacker = () => import('./case-packer/CasePackerScene');

const LazyFlowWrapperScene = React.lazy(() => loadFlowWrapper());
const LazyBiodigesterScene = React.lazy(() => loadBiodigester());
const LazyCasePackerScene = React.lazy(() => loadCasePacker());

const preloadedIds = new Set<EquipmentId>();

export function preloadEquipmentScene(id: EquipmentId): void {
  if (typeof window === 'undefined' || preloadedIds.has(id)) return;
  preloadedIds.add(id);
  const mod = EQUIPMENT_MODULE_MAP[id];
  if (mod) {
    void mod.preloadScene().catch(() => {
      preloadedIds.delete(id);
    });
  }
}

export const EQUIPMENT_MODULE_MAP: { [K in EquipmentId]: EquipmentModuleDefinition<K> } = {
  'flow-wrapper': {
    id: 'flow-wrapper',
    categoryId: 'primary-packaging',
    archetype: 'continuous-line',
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
    tagline: {
      en: 'Servo rotary / box-motion pillow wrapping with lug or smart belt infeed',
      zh: '推杆链/智能皮带进料，旋转/往复长停留卧式枕式封口包装',
    },
    keywords: ['hffs', 'flow wrapper', 'pillow', 'bakery', 'snack', '枕式', '枕包', '裹包', '包装机'],
    available: true,
    hygienicMode: 'packaging-line',
    dxfFootprint: 'rect',
    specs: FLOW_WRAPPER_SPECS,
    vendorReferences: FLOW_WRAPPER_VENDOR_REFERENCES,
    computeBundle: (params, hygienicProfile) => {
      const m = calculateFlowWrapperMetrics(params);
      const sealHeadTag = params.sealingHeadType === 'boxMotion' ? 'Box-Motion' : 'Rotary';
      const solverSummary =
        params.solverMode === 'byShiftOutput'
          ? `Reverse Solver (${m.effectiveSpeedPpm.toFixed(0)} ppm) · ${sealHeadTag}`
          : `Forward (${params.speedPpm.toFixed(0)} ppm) · ${sealHeadTag}`;

      return {
        solverSummary,
        envelope: getFlowWrapperEnvelope(params),
        serviceEnvelope: getFlowWrapperServiceEnvelope(params),
        clearanceZones: getFlowWrapperClearanceZones(params),
        ports: getFlowWrapperPorts(params),
        metrics: m.cards,
        utilities: m.utilities,
        assumptions: m.assumptions,
        warnings: m.warnings,
        activeReferenceTags: [
          hygienicProfile,
          params.sealingHeadType,
          params.infeedType,
          params.sealStyle,
        ],
      };
    },
    formatSnapshotLabel: (p) =>
      `HFFS · ${p.speedPpm}ppm · ${p.productLength}×${p.productWidth}×${p.productHeight}`,
    getViewSliders: (p, update) => [
      {
        id: 'guardOpacity',
        testId: 'slider-guardOpacity',
        label: { en: 'Safety Guard Opacity', zh: '联锁防护罩不透明度' },
        unit: '%',
        value: p.guardOpacity,
        min: 0,
        max: 100,
        onChange: (guardOpacity) => update({ guardOpacity }),
      },
      {
        id: 'filmOpacity',
        testId: 'slider-filmOpacity',
        label: { en: 'Film Opacity', zh: '包装膜透明度' },
        unit: '%',
        value: p.filmOpacity,
        min: 0,
        max: 100,
        onChange: (filmOpacity) => update({ filmOpacity }),
      },
    ],
    SetupTab: FlowWrapperSetupTab,
    preloadScene: loadFlowWrapper,
    renderScene: (params) => React.createElement(LazyFlowWrapperScene, { params }),
  },
  biodigester: {
    id: 'biodigester',
    categoryId: 'process-thermal',
    archetype: 'cutaway-vessel',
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
    tagline: {
      en: 'Thick-wall cutaway tank with biogas dome, agitation & HRT sizing solver',
      zh: '实心壁厚半剖厌氧反应器，含双膜气柜、搅拌/换热切换与 HRT 选型',
    },
    keywords: ['biodigester', 'cstr', 'anaerobic', 'biogas', 'tank', 'vessel', '厌氧', '消化罐', '沼气', '发酵'],
    available: true,
    hygienicMode: 'utility-vessel',
    dxfFootprint: 'circular-tank',
    specs: BIODIGESTER_SPECS,
    vendorReferences: BIODIGESTER_VENDOR_REFERENCES,
    computeBundle: (params, hygienicProfile) => {
      const m = calculateBiodigesterMetrics(params);
      const mixTag = params.agitatorType === 'submersibleMast' ? 'Submersible' : 'Central';
      const heatTag = params.heatingType === 'externalExchanger' ? 'Ext. HX' : 'Coil';
      const solverSummary =
        params.solverMode === 'byHRT'
          ? `HRT Solver (${params.targetHrtDays}d → Ø${m.effectiveDiameterM}m) · ${mixTag} / ${heatTag}`
          : `Vol Solver (HRT ${m.hrtDays.toFixed(1)}d) · ${mixTag} / ${heatTag}`;

      return {
        solverSummary,
        envelope: getBiodigesterEnvelope(params),
        serviceEnvelope: getBiodigesterServiceEnvelope(params),
        clearanceZones: getBiodigesterClearanceZones(params),
        ports: getBiodigesterPorts(params),
        metrics: m.cards,
        utilities: m.utilities,
        assumptions: m.assumptions,
        warnings: m.warnings,
        activeReferenceTags: [
          hygienicProfile,
          params.agitatorType,
          params.heatingType,
          m.thermalRegime,
        ],
      };
    },
    formatSnapshotLabel: (p) => `AD · ${p.dailyFeedM3}m³/d · ${p.operatingTempC}°C`,
    getViewSliders: (p, update) => [
      {
        id: 'cutawayAngleDeg',
        testId: 'slider-cutawayAngleDeg',
        label: { en: 'Cutaway Angle (θ)', zh: '实心半剖角 (θ)' },
        unit: '°',
        value: p.cutawayAngleDeg,
        min: 0,
        max: 210,
        step: 5,
        onChange: (cutawayAngleDeg) => update({ cutawayAngleDeg }),
      },
      {
        id: 'guardOpacity',
        testId: 'slider-guardOpacity',
        label: { en: 'Dome Opacity', zh: '双膜穹顶透明度' },
        unit: '%',
        value: p.guardOpacity,
        min: 0,
        max: 100,
        onChange: (guardOpacity) => update({ guardOpacity }),
      },
    ],
    SetupTab: BiodigesterSetupTab,
    preloadScene: loadBiodigester,
    renderScene: (params) => React.createElement(LazyBiodigesterScene, { params }),
  },
  'case-packer': {
    id: 'case-packer',
    categoryId: 'secondary-eol',
    archetype: 'intermittent-cell',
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
    tagline: {
      en: 'Top-load / side-load RSC packer with C×R×L collation & tape/glue sealing',
      zh: '顶装龙门/卧式侧推双模式，动态 C×R×L 编组与胶带/热熔胶封箱',
    },
    keywords: ['case packer', 'rsc', 'top load', 'side load', 'carton', 'end of line', '装箱', '封箱', '后段'],
    available: true,
    hygienicMode: 'packaging-line',
    dxfFootprint: 'rect',
    specs: CASE_PACKER_SPECS,
    vendorReferences: CASE_PACKER_VENDOR_REFERENCES,
    computeBundle: (params, hygienicProfile) => {
      const m = calculateCasePackerMetrics(params);
      const loadModeTag = params.loadStyle === 'topLoad' ? 'Top-Load' : 'Side-Load';
      const sealTag = params.sealingType === 'hotMelt' ? 'Hot-Melt' : 'Tape';
      const solverSummary = `${loadModeTag} · ${sealTag} · ${params.colsC}×${params.rowsR}×${params.layersL} (${m.effectiveCasesPerMin.toFixed(1)} cpm)`;

      return {
        solverSummary,
        envelope: getCasePackerEnvelope(params),
        serviceEnvelope: getCasePackerServiceEnvelope(params),
        clearanceZones: getCasePackerClearanceZones(params),
        ports: getCasePackerPorts(params),
        metrics: m.cards,
        utilities: m.utilities,
        assumptions: m.assumptions,
        warnings: m.warnings,
        activeReferenceTags: [hygienicProfile, params.loadStyle, params.sealingType],
      };
    },
    formatSnapshotLabel: (p) =>
      `CP · ${p.loadStyle === 'topLoad' ? 'Top' : 'Side'} · ${p.colsC}×${p.rowsR}×${p.layersL}`,
    getViewSliders: (p, update) => [
      {
        id: 'guardOpacity',
        testId: 'slider-guardOpacity',
        label: { en: 'Safety Guard Opacity', zh: '联锁防护罩不透明度' },
        unit: '%',
        value: p.guardOpacity,
        min: 0,
        max: 100,
        onChange: (guardOpacity) => update({ guardOpacity }),
      },
      {
        id: 'caseOpacity',
        testId: 'slider-caseOpacity',
        label: { en: 'Carton Opacity', zh: '纸箱透明度' },
        unit: '%',
        value: p.caseOpacity,
        min: 20,
        max: 100,
        onChange: (caseOpacity) => update({ caseOpacity }),
      },
    ],
    SetupTab: CasePackerSetupTab,
    preloadScene: loadCasePacker,
    renderScene: (params) => React.createElement(LazyCasePackerScene, { params }),
  },
};

export function getEquipmentModule<K extends EquipmentId>(id: K): EquipmentModuleDefinition<K> {
  return EQUIPMENT_MODULE_MAP[id];
}

export interface EquipmentCatalogItem {
  id: EquipmentId;
  categoryId: EquipmentCategoryId;
  archetype: EquipmentArchetype;
  sliceLabel: string;
  code: string;
  name: BilingualText;
  shortName: BilingualText;
  tagline: BilingualText;
  keywords: readonly string[];
  available: boolean;
}

export const EQUIPMENT_CATALOG: readonly EquipmentCatalogItem[] = (
  Object.values(EQUIPMENT_MODULE_MAP) as Array<EquipmentModuleDefinition<EquipmentId>>
).map((mod) => ({
  id: mod.id,
  categoryId: mod.categoryId,
  archetype: mod.archetype,
  sliceLabel: mod.sliceLabel,
  code: mod.code,
  name: mod.name,
  shortName: mod.shortName,
  tagline: mod.tagline,
  keywords: mod.keywords,
  available: mod.available,
}));

export interface ActiveEquipmentBundle {
  descriptor: ActiveEquipmentDescriptor;
  warnings: readonly SoftWarning[];
}

export function useActiveEquipmentBundle(): ActiveEquipmentBundle {
  const equipmentId = useSimulatorStore((s) => s.equipmentId);
  const hygienicProfile = useSimulatorStore((s) => s.hygienicProfile);
  const lang = useSimulatorStore((s) => s.lang);
  const activeParams = useSimulatorStore((s) => s.equipmentParams[s.equipmentId]);

  const mod = EQUIPMENT_MODULE_MAP[equipmentId] as EquipmentModuleDefinition<EquipmentId>;
  const computed = mod.computeBundle(
    activeParams as EquipmentParamsMap[EquipmentId],
    hygienicProfile,
    lang,
  );
  const specs = applyHygienicProfileToSpecs(mod.specs, hygienicProfile, mod.hygienicMode);

  return {
    descriptor: {
      equipmentId: mod.id,
      categoryId: mod.categoryId,
      dxfFootprint: mod.dxfFootprint,
      hygienicProfile,
      code: mod.code,
      title: t(mod.name, lang),
      flowDirection: activeParams.flowDirection,
      solverSummary: computed.solverSummary,
      envelope: computed.envelope,
      serviceEnvelope: computed.serviceEnvelope,
      clearanceZones: computed.clearanceZones,
      specs,
      metrics: computed.metrics,
      utilities: computed.utilities,
      assumptions: computed.assumptions,
      warnings: computed.warnings,
      ports: computed.ports,
      vendorReferences: mod.vendorReferences,
      activeReferenceTags: computed.activeReferenceTags,
      renderScene: () => mod.renderScene(activeParams as EquipmentParamsMap[EquipmentId]),
    },
    warnings: computed.warnings,
  };
}
