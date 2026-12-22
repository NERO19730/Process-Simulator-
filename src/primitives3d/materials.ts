import * as THREE from 'three';

/**
 * CAD Technical Illustration Color & Render-Order System (0 KB external textures)
 * Guardrail #5: Restrained outlines + explicit transparent renderOrder + depthWrite: false
 */
export const CAD_PALETTE = {
  canvasBg: '#F1F5F9',
  sheetBg: '#F8FAFC',
  edgeDark: '#1E293B',
  edgeSoft: '#475569',
  edgeTranslucent: '#0284C7',

  frameSteel: '#CBD5E1',
  frameBaseDark: '#64748B',
  stainlessPolished: '#94A3B8',
  hmiSlate: '#334155',
  hmiScreen: '#38BDF8',

  beltSlateBlue: '#475569',
  beltFoodBlue: '#2563EB',
  lugAmber: '#D97706',
  cartonKraft: '#D97706',
  cartonKraftLight: '#F59E0B',

  copperHeat: '#EA580C',
  crimsonSeal: '#DC2626',
  filmSky: '#38BDF8',
  guardPolycarb: '#BAE6FD',

  productBiscuit: '#FDE68A',
  productPack: '#0EA5E9',
  slurryDark: '#78350F',
  gritLayer: '#475569',
  scumAmber: '#D97706',
  biogasEmerald: '#059669',
} as const;

export const RENDER_ORDER = {
  OPAQUE: 0,
  OPAQUE_EDGES: 1,
  INTERNAL_MEDIA: 2,
  PACKAGING_CARTON: 3,
  PACKAGING_FILM: 4,
  SAFETY_GUARD: 6,
  PORT_OVERLAY: 8,
} as const;

export const EDGE_THRESHOLD = {
  BOX: 18,
  CURVED: 34, // Guardrail #5: 28°–40° for curved geometry
} as const;

export function getOpaqueMaterialProps(color: string, selected = false) {
  return {
    color: selected ? '#E0F2FE' : color,
    emissive: selected ? '#0284C7' : '#000000',
    emissiveIntensity: selected ? 0.16 : 0,
    roughness: 0.62,
    metalness: 0.14,
    polygonOffset: true,
    polygonOffsetFactor: 1,
    polygonOffsetUnits: 1,
  };
}

export function getTranslucentMaterialProps(color: string, opacity: number) {
  const clampedOpacity = Math.max(0, Math.min(1, opacity));
  return {
    color,
    transparent: true,
    opacity: clampedOpacity,
    depthWrite: false as const, // Guardrail #5 mandatory for transparent layers
    roughness: 0.25,
    metalness: 0.05,
    side: THREE.DoubleSide,
  };
}
