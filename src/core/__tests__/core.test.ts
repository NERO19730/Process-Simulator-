import { describe, expect, it } from 'vitest';
import {
  VIEW_PRESETS,
  VIEW_PRESET_MAP,
  computeCameraPoseForView,
  computeDynamicClipPlanes,
} from '../views';
import {
  cToF,
  fToC,
  formatLengthM,
  formatLengthMm,
  formatWebSpeedMpm,
  ftToM,
  inToMm,
  mToFt,
  mmToIn,
} from '../units';
import {
  MAX_FRAME_DELTA_SEC,
  advanceSimClock,
  clampFrameDelta,
  resetSimClock,
  simClock,
} from '../simClock';
import { parseUrlSnapshot, serializeUrlSnapshot } from '../urlState';
import { DEFAULT_FLOW_WRAPPER_PARAMS } from '../../equipment/flow-wrapper/schema';

describe('ViewCube 14-View Geometry & Dynamic Clipping', () => {
  it('defines exactly 14 views: 6 orthographic faces and 8 isometric corners', () => {
    expect(VIEW_PRESETS).toHaveLength(14);
    const faces = VIEW_PRESETS.filter((v) => v.kind === 'face');
    const corners = VIEW_PRESETS.filter((v) => v.kind === 'corner');
    expect(faces).toHaveLength(6);
    expect(corners).toHaveLength(8);
  });

  it('normalizes every direction vector to unit length and prevents up-vector gimbal collinearity', () => {
    for (const preset of VIEW_PRESETS) {
      const [dx, dy, dz] = preset.direction;
      const len = Math.hypot(dx, dy, dz);
      expect(len).toBeCloseTo(1.0, 6);

      const [ux, uy, uz] = preset.up;
      const upLen = Math.hypot(ux, uy, uz);
      expect(upLen).toBeCloseTo(1.0, 6);

      // Cross product magnitude |direction x up| must be > 0.1 so lookAt never degenerates
      const cx = dy * uz - dz * uy;
      const cy = dz * ux - dx * uz;
      const cz = dx * uy - dy * ux;
      const crossMag = Math.hypot(cx, cy, cz);
      expect(crossMag).toBeGreaterThan(0.5);
    }
  });

  it('computes dynamic near/far clipping planes proportional to bounding radius (Guardrail #6)', () => {
    const clip = computeDynamicClipPlanes(2.5);
    expect(clip.near).toBeCloseTo(2.5 * 0.05, 4);
    expect(clip.far).toBeCloseTo(2.5 * 10, 2);

    const pose = computeCameraPoseForView('iso_f_r_t', [0, 0.95, 0], 2.5);
    expect(VIEW_PRESET_MAP.iso_f_r_t.kind).toBe('corner');
    expect(pose.position[0]).toBeGreaterThan(0);
    expect(pose.position[1]).toBeGreaterThan(0.95);
    expect(pose.position[2]).toBeGreaterThan(0);
  });
});

describe('Metric & Imperial Unit Conversions', () => {
  it('accurately round-trips mm <-> inches, m <-> feet, and C <-> F', () => {
    expect(mmToIn(25.4)).toBeCloseTo(1, 6);
    expect(inToMm(10)).toBeCloseTo(254, 6);
    expect(ftToM(mToFt(4.2))).toBeCloseTo(4.2, 6);
    expect(cToF(0)).toBeCloseTo(32, 6);
    expect(fToC(cToF(38))).toBeCloseTo(38, 6);
  });

  it('formats engineering dimensions cleanly in both Metric and Imperial', () => {
    expect(formatLengthMm(140, 'metric')).toBe('140 mm');
    expect(formatLengthMm(140, 'imperial')).toBe('5.51 in');
    expect(formatLengthM(4.2, 'metric')).toBe('4.20 m');
    expect(formatLengthM(4.2, 'imperial')).toBe('13.78 ft');
    expect(formatWebSpeedMpm(30, 'metric')).toBe('30.0 m/min');
    expect(formatWebSpeedMpm(30, 'imperial')).toBe('98.4 ft/min');
  });
});

describe('Deterministic simClock & Frame Clamping (Guardrail #8)', () => {
  it('clamps frame delta spikes to 0.05s maximum and ignores invalid deltas', () => {
    expect(clampFrameDelta(0.016)).toBeCloseTo(0.016, 6);
    expect(clampFrameDelta(2.5)).toBe(MAX_FRAME_DELTA_SEC);
    expect(clampFrameDelta(-1)).toBe(0);
    expect(clampFrameDelta(Number.NaN)).toBe(0);

    resetSimClock(0);
    advanceSimClock(1.2, 2, true); // clamped to 0.05 * 2 = 0.10
    expect(simClock.time).toBeCloseTo(0.1, 6);
    advanceSimClock(0.02, 1, false); // paused -> unchanged
    expect(simClock.time).toBeCloseTo(0.1, 6);
  });
});

describe('URL Parameter Snapshot Codec', () => {
  it('round-trips complete studio and equipment parameters via query string', () => {
    const query = serializeUrlSnapshot({
      equipmentId: 'flow-wrapper',
      lang: 'zh',
      units: 'imperial',
      projection: 'orthographic',
      activeView: 'iso_b_l_t',
      playbackSpeed: 0.5,
      activeParams: {
        ...DEFAULT_FLOW_WRAPPER_PARAMS,
        flowDirection: 'R2L',
        solverMode: 'byShiftOutput',
        targetShiftPacks: 86400,
        productLength: 210,
      },
    });

    const parsed = parseUrlSnapshot(query);
    expect(parsed.equipmentId).toBe('flow-wrapper');
    expect(parsed.lang).toBe('zh');
    expect(parsed.units).toBe('imperial');
    expect(parsed.projection).toBe('orthographic');
    expect(parsed.activeView).toBe('iso_b_l_t');
    expect(parsed.playbackSpeed).toBe(0.5);
    expect(parsed.flowWrapperParams?.flowDirection).toBe('R2L');
    expect(parsed.flowWrapperParams?.solverMode).toBe('byShiftOutput');
    expect(parsed.flowWrapperParams?.targetShiftPacks).toBe(86400);
    expect(parsed.flowWrapperParams?.productLength).toBe(210);
  });

  it('safely clamps out-of-range or malformed query parameters without NaN', () => {
    const corrupted =
      '?eq=flow-wrapper&lang=invalid&view=unknown&p_speedPpm=99999&p_productLength=-50&p_explode=NaN';
    const parsed = parseUrlSnapshot(corrupted);
    expect(parsed.lang).toBeUndefined();
    expect(parsed.activeView).toBeUndefined();
    expect(parsed.flowWrapperParams?.speedPpm).toBe(300);
    expect(parsed.flowWrapperParams?.productLength).toBe(60);
    expect(parsed.flowWrapperParams?.explode).toBe(0);
  });
});

import {
  buildConicalFrustumCutaway,
  buildCurvedPipeGeometry,
} from '../../primitives3d/cadGeometry';

describe('Shared 3D CAD Geometry Builders', () => {
  it('builds solid conical frustum cutaway with radial caps when open and no cap when closed', () => {
    const open = buildConicalFrustumCutaway(0.2, 0.25, 0.7, 0.76, 0, 0.9, 0.6, Math.PI * 1.4, 24);
    expect(open.bodyGeom.getAttribute('position').count).toBeGreaterThan(0);
    expect(open.capGeom).not.toBeNull();
    expect(open.capGeom?.getAttribute('position').count).toBe(12);
    expect(open.capGeom?.getAttribute('normal')).toBeDefined();
    open.bodyGeom.dispose();
    open.capGeom?.dispose();

    const closed = buildConicalFrustumCutaway(0.2, 0.25, 0.7, 0.76, 0, 0.9, 0, Math.PI * 2, 24);
    expect(closed.bodyGeom.getAttribute('position').count).toBeGreaterThan(0);
    expect(closed.capGeom).toBeNull();
    closed.bodyGeom.dispose();
  });

  it('builds smooth curved pipe geometry with valid normals', () => {
    const pipe = buildCurvedPipeGeometry(
      [
        [0, 0.9, 0],
        [0.4, 0.9, -0.2],
        [0.6, 1.3, -0.2],
      ],
      0.04,
      16,
      8,
    );
    expect(pipe.getAttribute('position').count).toBeGreaterThan(0);
    expect(pipe.getAttribute('normal').count).toBeGreaterThan(0);
    pipe.dispose();
  });
});
