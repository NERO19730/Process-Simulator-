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

import {
  getVffsBaggerClearanceZones,
  getVffsBaggerEnvelope,
  getVffsBaggerPorts,
  getVffsBaggerServiceEnvelope,
} from './vffs-bagger/schema';
import { calculateVffsBaggerMetrics } from './vffs-bagger/formulas';
import { VFFS_BAGGER_SPECS } from './vffs-bagger/specs';
import { VFFS_BAGGER_VENDOR_REFERENCES } from './vffs-bagger/references';
import { VffsBaggerSetupTab } from './vffs-bagger/VffsBaggerSetupTab';

import {
  getRotaryFillerClearanceZones,
  getRotaryFillerEnvelope,
  getRotaryFillerPorts,
  getRotaryFillerServiceEnvelope,
} from './rotary-filler/schema';
import { calculateRotaryFillerMetrics } from './rotary-filler/formulas';
import { ROTARY_FILLER_SPECS } from './rotary-filler/specs';
import { ROTARY_FILLER_VENDOR_REFERENCES } from './rotary-filler/references';
import { RotaryFillerSetupTab } from './rotary-filler/RotaryFillerSetupTab';

import {
  getCartonerClearanceZones,
  getCartonerEnvelope,
  getCartonerPorts,
  getCartonerServiceEnvelope,
} from './cartoner/schema';
import { calculateCartonerMetrics } from './cartoner/formulas';
import { CARTONER_SPECS } from './cartoner/specs';
import { CARTONER_VENDOR_REFERENCES } from './cartoner/references';
import { CartonerSetupTab } from './cartoner/CartonerSetupTab';

import {
  getPalletizerClearanceZones,
  getPalletizerEnvelope,
  getPalletizerPorts,
  getPalletizerServiceEnvelope,
} from './palletizer/schema';
import { calculatePalletizerMetrics } from './palletizer/formulas';
import { PALLETIZER_SPECS } from './palletizer/specs';
import { PALLETIZER_VENDOR_REFERENCES } from './palletizer/references';
import { PalletizerSetupTab } from './palletizer/PalletizerSetupTab';

// Guardrail #11: Lazy-load every 3D equipment scene chunk on demand.
// No eager startup pre-warm loop — chunks are preloaded on hover/focus inside EquipmentCatalogPopover.
const loadFlowWrapper = () => import('./flow-wrapper/FlowWrapperScene');
const loadBiodigester = () => import('./biodigester/BiodigesterScene');
const loadCasePacker = () => import('./case-packer/CasePackerScene');
const loadVffsBagger = () => import('./vffs-bagger/VffsBaggerScene');
const loadRotaryFiller = () => import('./rotary-filler/RotaryFillerScene');
const loadCartoner = () => import('./cartoner/CartonerScene');
const loadPalletizer = () => import('./palletizer/PalletizerScene');

const LazyFlowWrapperScene = React.lazy(() => loadFlowWrapper());
const LazyBiodigesterScene = React.lazy(() => loadBiodigester());
const LazyCasePackerScene = React.lazy(() => loadCasePacker());
const LazyVffsBaggerScene = React.lazy(() => loadVffsBagger());
const LazyRotaryFillerScene = React.lazy(() => loadRotaryFiller());
const LazyCartonerScene = React.lazy(() => loadCartoner());
const LazyPalletizerScene = React.lazy(() => loadPalletizer());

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
  'vffs-bagger': {
    id: 'vffs-bagger',
    categoryId: 'primary-packaging',
    archetype: 'hybrid',
    sliceLabel: '#4',
    code: 'VFFS-2600',
    name: {
      en: 'Vertical Form-Fill-Seal (VFFS)',
      zh: '立式制袋充填包装机 (VFFS)',
    },
    shortName: {
      en: 'VFFS Bagger',
      zh: '立式包装机',
    },
    tagline: {
      en: 'Multihead weigher / cutaway auger vertical bagger with pillow & block-bottom pouches',
      zh: '10斗组合秤/半剖伺服螺杆切换，支持枕式袋与四边折角块底袋',
    },
    keywords: ['vffs', 'vertical', 'bagger', 'multihead', 'auger', 'pouch', 'snack', 'coffee', '立包机', '立式', '组合秤', '螺杆'],
    available: true,
    hygienicMode: 'packaging-line',
    dxfFootprint: 'rect',
    specs: VFFS_BAGGER_SPECS,
    vendorReferences: VFFS_BAGGER_VENDOR_REFERENCES,
    computeBundle: (params, hygienicProfile) => {
      const m = calculateVffsBaggerMetrics(params);
      const doserTag = params.dosingType === 'auger' ? 'Auger' : 'Multihead';
      const styleTag = params.bagStyle === 'gussetedBlock' ? 'Block-Bottom' : 'Pillow';
      const solverSummary =
        params.solverMode === 'byShiftWeight'
          ? `Reverse (${m.effectiveBpm.toFixed(0)} bpm) · ${doserTag} / ${styleTag}`
          : `Forward (${params.speedBpm.toFixed(0)} bpm) · ${doserTag} / ${styleTag}`;

      return {
        solverSummary,
        envelope: getVffsBaggerEnvelope(params),
        serviceEnvelope: getVffsBaggerServiceEnvelope(params),
        clearanceZones: getVffsBaggerClearanceZones(params),
        ports: getVffsBaggerPorts(params),
        metrics: m.cards,
        utilities: m.utilities,
        assumptions: m.assumptions,
        warnings: m.warnings,
        activeReferenceTags: [
          hygienicProfile,
          params.dosingType,
          params.bagStyle,
        ],
      };
    },
    formatSnapshotLabel: (p) =>
      `VFFS · ${p.speedBpm}bpm · ${p.dosingType === 'auger' ? 'Auger' : 'MH'} · ${p.targetWeightG}g`,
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
    SetupTab: VffsBaggerSetupTab,
    preloadScene: loadVffsBagger,
    renderScene: (params) => React.createElement(LazyVffsBaggerScene, { params }),
  },
  'rotary-filler': {
    id: 'rotary-filler',
    categoryId: 'primary-packaging',
    archetype: 'hybrid',
    sliceLabel: '#5',
    code: 'RBF-1800',
    name: {
      en: 'Rotary Liquid Filler & Capper Monoblock',
      zh: '回转灌装封盖一体机',
    },
    shortName: {
      en: 'Rotary Filler',
      zh: '回转灌装机',
    },
    tagline: {
      en: 'Pitch-matched starwheel monoblock with gravity/piston valves, cutaway bowl & rotary capper',
      zh: '等节距外切星轮一体机，支持重力/柱塞灌装、实心半剖储料缸与旋/压盖',
    },
    keywords: ['rotary', 'filler', 'capper', 'monoblock', 'bottle', 'liquid', 'beverage', 'dairy', 'cip', '灌装', '旋盖', '压盖', '一体机'],
    available: true,
    hygienicMode: 'sanitary-process',
    dxfFootprint: 'rect',
    specs: ROTARY_FILLER_SPECS,
    vendorReferences: ROTARY_FILLER_VENDOR_REFERENCES,
    computeBundle: (params, hygienicProfile) => {
      const m = calculateRotaryFillerMetrics(params);
      const valveTag = params.fillerType === 'volumetricPiston' ? 'Piston' : 'Gravity';
      const capTag = params.capType === 'snapCap' ? 'Snap-Cap' : 'Screw-Cap';
      const solverSummary =
        params.solverMode === 'byShiftLiters'
          ? `Reverse (${Math.round(m.effectiveBph).toLocaleString('en-US')} bph) · ${valveTag} / ${capTag}`
          : `Forward (${params.speedBph.toLocaleString('en-US')} bph) · ${valveTag} / ${capTag}`;

      return {
        solverSummary,
        envelope: getRotaryFillerEnvelope(params),
        serviceEnvelope: getRotaryFillerServiceEnvelope(params),
        clearanceZones: getRotaryFillerClearanceZones(params),
        ports: getRotaryFillerPorts(params),
        metrics: m.cards,
        utilities: m.utilities,
        assumptions: m.assumptions,
        warnings: m.warnings,
        activeReferenceTags: [
          hygienicProfile,
          params.fillerType,
          params.capType,
        ],
      };
    },
    formatSnapshotLabel: (p) =>
      `RBF · ${p.speedBph}bph · ${p.fillVolumeMl}mL · ${p.fillerType === 'volumetricPiston' ? 'Piston' : 'Grav'}`,
    getViewSliders: (p, update) => [
      {
        id: 'cutawayAngleDeg',
        testId: 'slider-cutawayAngleDeg',
        label: { en: 'Bowl Cutaway (θ)', zh: '储料缸实心半剖角 (θ)' },
        unit: '°',
        value: p.cutawayAngleDeg,
        min: 0,
        max: 180,
        step: 5,
        onChange: (cutawayAngleDeg) => update({ cutawayAngleDeg }),
      },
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
    ],
    SetupTab: RotaryFillerSetupTab,
    preloadScene: loadRotaryFiller,
    renderScene: (params) => React.createElement(LazyRotaryFillerScene, { params }),
  },
  cartoner: {
    id: 'cartoner',
    categoryId: 'secondary-eol',
    archetype: 'continuous-line',
    sliceLabel: '#6',
    code: 'HC-240',
    name: {
      en: 'Horizontal End-Load Cartoner',
      zh: '卧式端装装盒机 (HC-240)',
    },
    shortName: {
      en: 'Cartoner',
      zh: '卧式装盒机',
    },
    tagline: {
      en: 'Rotary vacuum erector, continuous/intermittent pusher & hot-melt/tuck-in closure',
      zh: '三臂旋转真空开盒、连续/间歇推料入盒、热熔胶/插舌封盒与说明书选装',
    },
    keywords: ['cartoner', 'horizontal', 'end-load', 'tuck', 'hot melt', 'leaflet', 'blister', '装盒机', '彩盒', '插舌', '热熔胶'],
    available: true,
    hygienicMode: 'packaging-line',
    dxfFootprint: 'rect',
    specs: CARTONER_SPECS,
    vendorReferences: CARTONER_VENDOR_REFERENCES,
    computeBundle: (params, hygienicProfile) => {
      const m = calculateCartonerMetrics(params);
      const motionTag = params.motionMode === 'intermittent' ? 'Intermittent' : 'Continuous';
      const closeTag = params.closureType === 'tuckIn' ? 'Tuck-In' : 'Hot-Melt';
      const solverSummary =
        params.solverMode === 'byShiftCartons'
          ? `Reverse (${m.effectiveCpm.toFixed(0)} cpm) · ${motionTag} / ${closeTag}`
          : `Forward (${params.speedCpm.toFixed(0)} cpm) · ${motionTag} / ${closeTag}`;

      return {
        solverSummary,
        envelope: getCartonerEnvelope(params),
        serviceEnvelope: getCartonerServiceEnvelope(params),
        clearanceZones: getCartonerClearanceZones(params),
        ports: getCartonerPorts(params),
        metrics: m.cards,
        utilities: m.utilities,
        assumptions: m.assumptions,
        warnings: m.warnings,
        activeReferenceTags: [
          hygienicProfile,
          params.motionMode,
          params.closureType,
        ],
      };
    },
    formatSnapshotLabel: (p) =>
      `HC · ${p.speedCpm}cpm · ${p.closureType === 'tuckIn' ? 'Tuck' : 'Glue'}`,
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
        id: 'cartonOpacity',
        testId: 'slider-cartonOpacity',
        label: { en: 'Carton Opacity', zh: '彩盒透明度' },
        unit: '%',
        value: p.cartonOpacity,
        min: 30,
        max: 100,
        onChange: (cartonOpacity) => update({ cartonOpacity }),
      },
    ],
    SetupTab: CartonerSetupTab,
    preloadScene: loadCartoner,
    renderScene: (params) => React.createElement(LazyCartonerScene, { params }),
  },
  palletizer: {
    id: 'palletizer',
    categoryId: 'secondary-eol',
    archetype: 'intermittent-cell',
    sliceLabel: '#7',
    code: 'PAL-450',
    name: {
      en: 'Robotic / High-Level Palletizer',
      zh: '机器人 / 高位整层码垛机',
    },
    shortName: {
      en: 'Palletizer',
      zh: '码垛工作站',
    },
    tagline: {
      en: '4-axis robotic arm or high-level layer hoist with EUR/GMA packing & perimeter safety',
      zh: '4 轴码垛机器人 / 高位整层升降切换，含 EUR/GMA 垛形计算与安全围栏光幕',
    },
    keywords: ['palletizer', 'robot', '4-axis', 'eur', 'gma', 'end of line', 'high level', '码垛', '机器人', '托盘', '后段'],
    available: true,
    hygienicMode: 'packaging-line',
    dxfFootprint: 'rect',
    specs: PALLETIZER_SPECS,
    vendorReferences: PALLETIZER_VENDOR_REFERENCES,
    computeBundle: (params, hygienicProfile) => {
      const m = calculatePalletizerMetrics(params);
      const archTag = params.palletizerType === 'highLevelLayer' ? 'High-Level' : '4-Axis';
      const solverSummary =
        params.solverMode === 'byShiftPallets'
          ? `Reverse (${m.effectiveCaseRateCpm.toFixed(0)} cpm) · ${archTag} / ${params.palletStandard}`
          : `Forward (${params.caseRateCpm.toFixed(0)} cpm) · ${archTag} / ${params.palletStandard}`;

      return {
        solverSummary,
        envelope: getPalletizerEnvelope(params),
        serviceEnvelope: getPalletizerServiceEnvelope(params),
        clearanceZones: getPalletizerClearanceZones(params),
        ports: getPalletizerPorts(params),
        metrics: m.cards,
        utilities: m.utilities,
        assumptions: m.assumptions,
        warnings: m.warnings,
        activeReferenceTags: [
          hygienicProfile,
          params.palletizerType,
          params.layerPattern,
        ],
      };
    },
    formatSnapshotLabel: (p) =>
      `PAL · ${p.palletStandard} · ${p.palletizerType === 'highLevelLayer' ? 'HL' : 'Rob'} · ${p.layersCount}L`,
    getViewSliders: (p, update) => [
      {
        id: 'guardOpacity',
        testId: 'slider-guardOpacity',
        label: { en: 'Safety Fence Opacity', zh: '安全围栏透明度' },
        unit: '%',
        value: p.guardOpacity,
        min: 0,
        max: 100,
        onChange: (guardOpacity) => update({ guardOpacity }),
      },
    ],
    SetupTab: PalletizerSetupTab,
    preloadScene: loadPalletizer,
    renderScene: (params) => React.createElement(LazyPalletizerScene, { params }),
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
