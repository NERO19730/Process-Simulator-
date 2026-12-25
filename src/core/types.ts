export type Language = 'en' | 'zh';
export type UnitSystem = 'metric' | 'imperial';
export type FlowDirection = 'L2R' | 'R2L';
export type FlowSign = 1 | -1;
export type CameraProjection = 'perspective' | 'orthographic';

export type EquipmentId =
  | 'flow-wrapper'
  | 'biodigester'
  | 'case-packer'
  | 'vffs-bagger'
  | 'rotary-filler'
  | 'cartoner'
  | 'palletizer';
export type EquipmentCategoryId =
  | 'primary-packaging'
  | 'secondary-eol'
  | 'inspection-labeling'
  | 'process-thermal';
export type EquipmentArchetype =
  | 'continuous-line'
  | 'cutaway-vessel'
  | 'intermittent-cell'
  | 'hybrid';
export type HygienicEquipmentMode = 'packaging-line' | 'utility-vessel' | 'sanitary-process';
export type DxfFootprintShape = 'rect' | 'circular-tank' | 'multi-tank-skid';
export type HygienicProfile = 'dry-food' | 'wet-washdown' | 'pharma-gmp';

export type FaceViewId = 'front' | 'back' | 'left' | 'right' | 'top' | 'bottom';

export type CornerViewId =
  | 'iso_f_r_t'
  | 'iso_f_l_t'
  | 'iso_b_r_t'
  | 'iso_b_l_t'
  | 'iso_f_r_b'
  | 'iso_f_l_b'
  | 'iso_b_r_b'
  | 'iso_b_l_b';

export type ViewPresetId = FaceViewId | CornerViewId;

export interface BilingualText {
  en: string;
  zh: string;
}

export interface BaseEquipmentParams {
  flowDirection: FlowDirection;
  explode: number;
}

export interface EquipmentCategoryDefinition {
  id: EquipmentCategoryId;
  order: number;
  name: BilingualText;
  shortName: BilingualText;
  description: BilingualText;
  accentHex: string;
  badgeBgClass: string;
  badgeTextClass: string;
  dotClass: string;
}

export interface ViewSliderDescriptor {
  id: string;
  testId: string;
  label: BilingualText;
  unit: string;
  value: number;
  min: number;
  max: number;
  step?: number;
  onChange: (value: number) => void;
}

export interface EquipmentPort {
  id: string;
  type: 'inlet' | 'outlet' | 'utility';
  label: BilingualText;
  /** World coordinates in meters (1 unit = 1 meter) relative to equipment origin */
  position: [number, number, number];
  /** Outward/flow unit vector */
  direction: [number, number, number];
  media: string;
  mediaLabel?: BilingualText;
  connectionSpec?: BilingualText;
}

export interface SubassemblySpec {
  id: string;
  index: number;
  code: string;
  name: BilingualText;
  colorHex: string;
  materialSpec: BilingualText;
  functionSummary: BilingualText;
  keySpecs: Array<{
    label: BilingualText;
    value: BilingualText;
  }>;
  commonPitfall: BilingualText;
  /**
   * Computes explode offset in meters for explode=1.0 (100%).
   * Guardrail #7: y MUST always be >= 0 so parts never penetrate the floor.
   */
  getExplodeOffset: (flowSign: FlowSign) => [number, number, number];
}

export interface SoftWarning {
  id: string;
  severity: 'info' | 'warning';
  title: BilingualText;
  detail: BilingualText;
}

export interface MetricCardData {
  id: string;
  label: BilingualText;
  metricValue: string;
  imperialValue: string;
  sublabel?: BilingualText;
  imperialSublabel?: BilingualText;
  highlight?: boolean;
}

export interface BoundingEnvelope {
  /** Physical assembled machine envelope (explode = 0). Never inflated by visual explode%. */
  lengthM: number;
  widthM: number;
  heightM: number;
  centerY: number;
  deckHeightM?: number;
  boundingRadiusM: number;
  /** Expanded bounding radius used strictly for camera framing/clipping when exploded */
  cameraBoundingRadiusM: number;
  /** Optional expanded camera target elevation when exploded */
  cameraCenterY?: number;
}

export interface ClearanceZone2D {
  code: string;
  specId: string;
  title: BilingualText;
  clearanceNote: BilingualText;
  center: [number, number];
  size: [number, number];
  tone: 'operator' | 'changeover' | 'maintenance';
  facing?: 'front' | 'rear';
}

export interface ServiceEnvelope2D {
  lengthM: number;
  widthM: number;
  minX: number;
  maxX: number;
  minZ: number;
  maxZ: number;
}

export interface UtilityEstimateItem {
  id: string;
  label: BilingualText;
  metricValue: string;
  imperialValue: string;
  basisNote?: BilingualText;
}

export interface AssumptionSummaryItem {
  label: BilingualText;
  value: string;
}

export interface ProjectMeta {
  projectName: string;
  equipmentTag: string;
  preparedBy: string;
}

export interface PinnedSnapshot {
  id: string;
  label: string;
  equipmentId: EquipmentId;
  hygienicProfile: HygienicProfile;
  createdAt: string;
  params: Record<string, unknown>;
  metrics: MetricCardData[];
  utilities: UtilityEstimateItem[];
  envelopeLabelMetric: string;
  envelopeLabelImperial: string;
  warningsCount: number;
}

export interface EquipmentPreset<TParams> {
  id: string;
  name: BilingualText;
  description: BilingualText;
  profile?: HygienicProfile;
  params: Partial<TParams>;
  playbackSpeed?: number;
}

export interface VendorReference {
  id: string;
  vendorName: string;
  region: string;
  seriesName: string;
  solutionAngle: BilingualText;
  workflowAlignment: BilingualText;
  videoTitle: BilingualText;
  videoUrl: string;
  vendorWebsiteUrl: string;
  matchTags?: readonly string[];
  verifiedAt: string;
}

export function getFlowSign(direction: FlowDirection): FlowSign {
  return direction === 'L2R' ? 1 : -1;
}
