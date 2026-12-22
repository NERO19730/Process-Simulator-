export type Language = 'en' | 'zh';
export type UnitSystem = 'metric' | 'imperial';
export type FlowDirection = 'L2R' | 'R2L';
export type FlowSign = 1 | -1;
export type CameraProjection = 'perspective' | 'orthographic';

export type EquipmentId = 'flow-wrapper' | 'biodigester' | 'case-packer';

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

export interface EquipmentPort {
  id: string;
  type: 'inlet' | 'outlet' | 'utility';
  label: BilingualText;
  /** World coordinates in meters (1 unit = 1 meter) relative to equipment origin */
  position: [number, number, number];
  /** Outward/flow unit vector */
  direction: [number, number, number];
  media: string;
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
  lengthM: number;
  widthM: number;
  heightM: number;
  centerY: number;
  deckHeightM?: number;
  boundingRadiusM: number;
}

export interface EquipmentPreset<TParams> {
  id: string;
  name: BilingualText;
  description: BilingualText;
  params: Partial<TParams>;
  playbackSpeed?: number;
}

export function getFlowSign(direction: FlowDirection): FlowSign {
  return direction === 'L2R' ? 1 : -1;
}
