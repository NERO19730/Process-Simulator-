import { describe, expect, it } from 'vitest';
import {
  DEFAULT_VFFS_BAGGER_PARAMS,
  VFFS_BAGGER_PRESETS,
  getVffsBaggerEnvelope,
  getVffsBaggerPorts,
  sanitizeVffsBaggerParams,
} from '../schema';
import { calculateVffsBaggerMetrics } from '../formulas';
import { VFFS_BAGGER_SPECS } from '../specs';

describe('VFFS-2600 Vertical Form-Fill-Seal formulas & contracts', () => {
  it('computes forward throughput, film width, and tube diameter accurately', () => {
    const pillow = calculateVffsBaggerMetrics({
      ...DEFAULT_VFFS_BAGGER_PARAMS,
      bagStyle: 'pillow',
      speedBpm: 80,
      targetWeightG: 250,
      bagWidthMm: 160,
      bagLengthMm: 250,
      finSealMm: 20,
      efficiencyPct: 80,
      shiftHours: 8,
    });
    expect(pillow.filmWidthMm).toBe(2 * 160 + 20);
    expect(pillow.formingTubeDiameterMm).toBeCloseTo(320 / Math.PI, 4);
    expect(pillow.webSpeedMpm).toBeCloseTo(20, 4);
    expect(pillow.massThroughputKgH).toBeCloseTo(80 * 60 * 0.25 * 0.8, 4);
    expect(pillow.shiftBags).toBe(Math.round(80 * 60 * 8 * 0.8));

    const block = calculateVffsBaggerMetrics({
      ...DEFAULT_VFFS_BAGGER_PARAMS,
      bagStyle: 'gussetedBlock',
      bagWidthMm: 140,
      gussetDepthMm: 60,
      finSealMm: 22,
    });
    expect(block.filmWidthMm).toBe(2 * (140 + 60) + 22);
    expect(block.formingTubeDiameterMm).toBeCloseTo(400 / Math.PI, 4);
  });

  it('solves reverse shift mass target and flags speed-cap and short-dwell warnings', () => {
    const normal = calculateVffsBaggerMetrics({
      ...DEFAULT_VFFS_BAGGER_PARAMS,
      solverMode: 'byShiftWeight',
      targetShiftKg: 4800,
      targetWeightG: 250,
      efficiencyPct: 100,
      shiftHours: 8,
    });
    expect(normal.rawSolvedBpm).toBeCloseTo(40, 4);
    expect(normal.isSpeedCapped).toBe(false);

    const capped = calculateVffsBaggerMetrics({
      ...DEFAULT_VFFS_BAGGER_PARAMS,
      solverMode: 'byShiftWeight',
      targetShiftKg: 35000,
      targetWeightG: 100,
      efficiencyPct: 85,
      shiftHours: 8,
    });
    expect(capped.isSpeedCapped).toBe(true);
    expect(capped.effectiveBpm).toBe(160);
    expect(capped.warnings.some((w) => w.id === 'vffs-speed-cap')).toBe(true);
    expect(capped.warnings.some((w) => w.id === 'vffs-short-dwell')).toBe(true);
  });

  it('clamps adversarial inputs, validates presets, keeps explode y>=0, and mirrors ports', () => {
    const safe = sanitizeVffsBaggerParams({
      speedBpm: Number.NaN,
      bagWidthMm: -999,
      gussetDepthMm: 999,
      explode: Number.POSITIVE_INFINITY,
    });
    const m = calculateVffsBaggerMetrics(safe);
    expect(Number.isFinite(m.effectiveBpm)).toBe(true);
    expect(Number.isFinite(m.filmRollsPerShift)).toBe(true);

    for (const preset of VFFS_BAGGER_PRESETS) {
      const merged = sanitizeVffsBaggerParams({ ...DEFAULT_VFFS_BAGGER_PARAMS, ...preset.params });
      const res = calculateVffsBaggerMetrics(merged);
      expect(res.cards.length).toBeGreaterThanOrEqual(5);
      expect(res.utilities.length).toBe(3);
    }

    const e0 = getVffsBaggerEnvelope({ ...DEFAULT_VFFS_BAGGER_PARAMS, explode: 0 });
    const e100 = getVffsBaggerEnvelope({ ...DEFAULT_VFFS_BAGGER_PARAMS, explode: 100 });
    expect(e100.lengthM).toBe(e0.lengthM);
    expect(e100.cameraBoundingRadiusM).toBeGreaterThan(e0.cameraBoundingRadiusM);

    for (const spec of VFFS_BAGGER_SPECS) {
      expect(spec.getExplodeOffset(1)[1]).toBeGreaterThanOrEqual(0);
      expect(spec.getExplodeOffset(-1)[1]).toBeGreaterThanOrEqual(0);
    }

    const l2rOut = getVffsBaggerPorts({ ...DEFAULT_VFFS_BAGGER_PARAMS, flowDirection: 'L2R' }).find(
      (p) => p.id === 'outlet',
    )!;
    const r2lOut = getVffsBaggerPorts({ ...DEFAULT_VFFS_BAGGER_PARAMS, flowDirection: 'R2L' }).find(
      (p) => p.id === 'outlet',
    )!;
    expect(l2rOut.position[0]).toBeCloseTo(-r2lOut.position[0], 4);
    expect(l2rOut.position[1]).toBe(0.9);
    expect(l2rOut.direction[0]).toBe(-r2lOut.direction[0]);
  });
});
