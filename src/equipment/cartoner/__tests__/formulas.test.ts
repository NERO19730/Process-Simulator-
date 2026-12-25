import { describe, expect, it } from 'vitest';
import {
  CARTONER_PRESETS,
  DEFAULT_CARTONER_PARAMS,
  getCartonerEnvelope,
  getCartonerPorts,
  sanitizeCartonerParams,
} from '../schema';
import { calculateCartonerMetrics } from '../formulas';
import { CARTONER_SPECS } from '../specs';

describe('HC-240 Horizontal End-Load Cartoner formulas & contracts', () => {
  it('computes imperial-stepped chain pitch, chain speed, and hot-melt usage accurately', () => {
    const m = calculateCartonerMetrics({
      ...DEFAULT_CARTONER_PARAMS,
      speedCpm: 120,
      cartonWidthMm: 55,
      closureType: 'hotMelt',
      glueGramsPerCarton: 0.5,
      efficiencyPct: 80,
      shiftHours: 8,
    });
    expect(m.pitchMm).toBeCloseTo(127, 2);
    expect(m.chainSpeedMpm).toBeCloseTo(15.24, 2);
    const expectedShift = Math.round(120 * 60 * 8 * 0.8);
    expect(m.shiftCartons).toBe(expectedShift);
    expect(m.hotMeltKgPerShift).toBeCloseTo((expectedShift * 0.5) / 1000, 3);

    const tuck = calculateCartonerMetrics({
      ...DEFAULT_CARTONER_PARAMS,
      closureType: 'tuckIn',
    });
    expect(tuck.hotMeltKgPerShift).toBe(0);
  });

  it('solves reverse shift cartons and raises speed-cap, intermittent-speed, and short-magazine advisories', () => {
    const solved = calculateCartonerMetrics({
      ...DEFAULT_CARTONER_PARAMS,
      solverMode: 'byShiftCartons',
      targetShiftCartons: 38400,
      efficiencyPct: 100,
      shiftHours: 8,
    });
    expect(solved.rawSolvedCpm).toBeCloseTo(80, 4);
    expect(solved.isSpeedCapped).toBe(false);

    const warn = calculateCartonerMetrics({
      ...DEFAULT_CARTONER_PARAMS,
      solverMode: 'byShiftCartons',
      motionMode: 'intermittent',
      targetShiftCartons: 145000,
      magazineCapacity: 300,
      efficiencyPct: 85,
      shiftHours: 8,
    });
    expect(warn.isSpeedCapped).toBe(true);
    expect(warn.effectiveCpm).toBe(240);
    expect(warn.warnings.some((w) => w.id === 'hc-speed-cap')).toBe(true);
    expect(warn.warnings.some((w) => w.id === 'hc-intermittent-speed')).toBe(true);
    expect(warn.warnings.some((w) => w.id === 'hc-short-magazine')).toBe(true);
  });

  it('clamps adversarial inputs, validates presets, keeps explode y>=0, and mirrors ports', () => {
    const safe = sanitizeCartonerParams({
      speedCpm: Number.NaN,
      cartonLengthMm: -10,
      magazineCapacity: 5,
      explode: Number.POSITIVE_INFINITY,
    });
    const m = calculateCartonerMetrics(safe);
    expect(Number.isFinite(m.effectiveCpm)).toBe(true);
    expect(Number.isFinite(m.magazineAutonomyMin)).toBe(true);

    for (const preset of CARTONER_PRESETS) {
      const merged = sanitizeCartonerParams({ ...DEFAULT_CARTONER_PARAMS, ...preset.params });
      const res = calculateCartonerMetrics(merged);
      expect(res.cards.length).toBeGreaterThanOrEqual(5);
    }

    const e0 = getCartonerEnvelope({ ...DEFAULT_CARTONER_PARAMS, explode: 0 });
    const e100 = getCartonerEnvelope({ ...DEFAULT_CARTONER_PARAMS, explode: 100 });
    expect(e100.lengthM).toBe(e0.lengthM);
    expect(e100.cameraBoundingRadiusM).toBeGreaterThan(e0.cameraBoundingRadiusM);

    for (const spec of CARTONER_SPECS) {
      expect(spec.getExplodeOffset(1)[1]).toBeGreaterThanOrEqual(0);
      expect(spec.getExplodeOffset(-1)[1]).toBeGreaterThanOrEqual(0);
    }

    const l2rIn = getCartonerPorts({ ...DEFAULT_CARTONER_PARAMS, flowDirection: 'L2R' }).find(
      (p) => p.id === 'inlet',
    )!;
    const r2lIn = getCartonerPorts({ ...DEFAULT_CARTONER_PARAMS, flowDirection: 'R2L' }).find(
      (p) => p.id === 'inlet',
    )!;
    expect(l2rIn.position[0]).toBeCloseTo(-r2lIn.position[0], 4);
    expect(l2rIn.position[1]).toBe(0.9);
    expect(l2rIn.direction[0]).toBe(-r2lIn.direction[0]);
  });
});
