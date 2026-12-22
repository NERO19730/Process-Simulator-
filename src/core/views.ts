import type { BilingualText, ViewPresetId } from './types';

export interface ViewPreset {
  id: ViewPresetId;
  kind: 'face' | 'corner';
  label: BilingualText;
  shortLabel: BilingualText;
  /** Normalized direction vector from target to camera */
  direction: [number, number, number];
  /** Explicit camera up vector (avoids gimbal lock on Top/Bottom views) */
  up: [number, number, number];
}

const INV_SQRT3 = 1 / Math.sqrt(3);

export const VIEW_PRESETS: readonly ViewPreset[] = [
  // 6 Orthographic Faces
  {
    id: 'front',
    kind: 'face',
    label: { en: 'Front View', zh: '正视图 (Front)' },
    shortLabel: { en: 'FRONT', zh: '前' },
    direction: [0, 0, 1],
    up: [0, 1, 0],
  },
  {
    id: 'back',
    kind: 'face',
    label: { en: 'Back View', zh: '后视图 (Back)' },
    shortLabel: { en: 'BACK', zh: '后' },
    direction: [0, 0, -1],
    up: [0, 1, 0],
  },
  {
    id: 'right',
    kind: 'face',
    label: { en: 'Right View', zh: '右视图 (Right)' },
    shortLabel: { en: 'RIGHT', zh: '右' },
    direction: [1, 0, 0],
    up: [0, 1, 0],
  },
  {
    id: 'left',
    kind: 'face',
    label: { en: 'Left View', zh: '左视图 (Left)' },
    shortLabel: { en: 'LEFT', zh: '左' },
    direction: [-1, 0, 0],
    up: [0, 1, 0],
  },
  {
    id: 'top',
    kind: 'face',
    label: { en: 'Top Plan View', zh: '俯视图 (Top)' },
    shortLabel: { en: 'TOP', zh: '顶' },
    direction: [0, 1, 0],
    up: [0, 0, -1],
  },
  {
    id: 'bottom',
    kind: 'face',
    label: { en: 'Bottom View', zh: '仰视图 (Bottom)' },
    shortLabel: { en: 'BOTTOM', zh: '底' },
    direction: [0, -1, 0],
    up: [0, 0, 1],
  },

  // 8 Isometric Corners
  {
    id: 'iso_f_r_t',
    kind: 'corner',
    label: { en: 'Iso Front-Right-Top', zh: '等轴测 前-右-上' },
    shortLabel: { en: 'ISO FRT', zh: '前右上' },
    direction: [INV_SQRT3, INV_SQRT3, INV_SQRT3],
    up: [0, 1, 0],
  },
  {
    id: 'iso_f_l_t',
    kind: 'corner',
    label: { en: 'Iso Front-Left-Top', zh: '等轴测 前-左-上' },
    shortLabel: { en: 'ISO FLT', zh: '前左上' },
    direction: [-INV_SQRT3, INV_SQRT3, INV_SQRT3],
    up: [0, 1, 0],
  },
  {
    id: 'iso_b_r_t',
    kind: 'corner',
    label: { en: 'Iso Back-Right-Top', zh: '等轴测 后-右-上' },
    shortLabel: { en: 'ISO BRT', zh: '后右上' },
    direction: [INV_SQRT3, INV_SQRT3, -INV_SQRT3],
    up: [0, 1, 0],
  },
  {
    id: 'iso_b_l_t',
    kind: 'corner',
    label: { en: 'Iso Back-Left-Top', zh: '等轴测 后-左-上' },
    shortLabel: { en: 'ISO BLT', zh: '后左上' },
    direction: [-INV_SQRT3, INV_SQRT3, -INV_SQRT3],
    up: [0, 1, 0],
  },
  {
    id: 'iso_f_r_b',
    kind: 'corner',
    label: { en: 'Iso Front-Right-Bottom', zh: '等轴测 前-右-下' },
    shortLabel: { en: 'ISO FRB', zh: '前右下' },
    direction: [INV_SQRT3, -INV_SQRT3, INV_SQRT3],
    up: [0, 1, 0],
  },
  {
    id: 'iso_f_l_b',
    kind: 'corner',
    label: { en: 'Iso Front-Left-Bottom', zh: '等轴测 前-左-下' },
    shortLabel: { en: 'ISO FLB', zh: '前左下' },
    direction: [-INV_SQRT3, -INV_SQRT3, INV_SQRT3],
    up: [0, 1, 0],
  },
  {
    id: 'iso_b_r_b',
    kind: 'corner',
    label: { en: 'Iso Back-Right-Bottom', zh: '等轴测 后-右-下' },
    shortLabel: { en: 'ISO BRB', zh: '后右下' },
    direction: [INV_SQRT3, -INV_SQRT3, -INV_SQRT3],
    up: [0, 1, 0],
  },
  {
    id: 'iso_b_l_b',
    kind: 'corner',
    label: { en: 'Iso Back-Left-Bottom', zh: '等轴测 后-左-下' },
    shortLabel: { en: 'ISO BLB', zh: '后左下' },
    direction: [-INV_SQRT3, -INV_SQRT3, -INV_SQRT3],
    up: [0, 1, 0],
  },
] as const;

export const VIEW_PRESET_MAP: Record<ViewPresetId, ViewPreset> = VIEW_PRESETS.reduce(
  (acc, preset) => {
    acc[preset.id] = preset;
    return acc;
  },
  {} as Record<ViewPresetId, ViewPreset>,
);

export interface CameraPose {
  position: [number, number, number];
  target: [number, number, number];
  up: [number, number, number];
  distance: number;
}

export function computeCameraPoseForView(
  viewId: ViewPresetId,
  target: [number, number, number],
  boundingRadiusM: number,
): CameraPose {
  const preset = VIEW_PRESET_MAP[viewId];
  const distance = Math.max(2.6, boundingRadiusM * 2.65);
  return {
    position: [
      target[0] + preset.direction[0] * distance,
      target[1] + preset.direction[1] * distance,
      target[2] + preset.direction[2] * distance,
    ],
    target,
    up: preset.up,
    distance,
  };
}

/**
 * Guardrail #6: Dynamic camera near/far clipping planes derived from bounding radius
 * near = radius * 0.05, far = radius * 10
 */
export function computeDynamicClipPlanes(boundingRadiusM: number): { near: number; far: number } {
  const safeRadius = Math.max(0.8, boundingRadiusM);
  return {
    near: Number((safeRadius * 0.05).toFixed(4)),
    far: Number((safeRadius * 10).toFixed(2)),
  };
}
