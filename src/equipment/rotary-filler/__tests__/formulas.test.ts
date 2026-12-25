import { describe, expect, it } from 'vitest';
import {
  DEFAULT_ROTARY_FILLER_PARAMS,
  ROTARY_FILLER_PRESETS,
  getRotaryFillerEnvelope,
  getRotaryFillerPorts,
  sanitizeRotaryFillerParams,
} from '../schema';
import { calculateRotaryFillerMetrics } from '../formulas';
import { ROTARY_FILLER_SPECS } from '../specs';

describe('RBF-1800 Rotary Filler & Capper formulas & contracts', () => {
  it('computes forward flow rate, shift volume, and active valve fill time accurately', () => {
    const m = calculateRotaryFillerMetrics({
      ...DEFAULT_ROTARY_FILLER_PARAMS,
      speedBph: 12000,
      fillVolumeMl: 500,
      valveCount: 18,
      efficiencyPct: 90,
      shiftHours: 8,
    });
    expect(m.throughputBpm).toBeCloseTo(200, 4);
    expect(m.flowRateLph).toBeCloseTo(6000, 4);
    expect(m.shiftLiters).toBeCloseTo(6000 * 8 * 0.9, 4);
    expect(m.availFillTimeSec).toBeCloseTo(((18 * 3600) / 12000) * (227 / 360), 4);
  });

  it('solves reverse shift liters and triggers speed-cap, viscosity, and high-flow warnings', () => {
    const solved = calculateRotaryFillerMetrics({
      ...DEFAULT_ROTARY_FILLER_PARAMS,
      solverMode: 'byShiftLiters',
      targetShiftLiters: 40000,
      fillVolumeMl: 500,
      efficiencyPct: 100,
      shiftHours: 8,
    });
    expect(solved.rawSolvedBph).toBeCloseTo(10000, 4);
    expect(solved.isSpeedCapped).toBe(false);

    const warnCase = calculateRotaryFillerMetrics({
      ...DEFAULT_ROTARY_FILLER_PARAMS,
      solverMode: 'byShiftLiters',
      fillerType: 'gravity',
      targetShiftLiters: 140000,
      fillVolumeMl: 750,
      viscosityCp: 600,
      valveCount: 12,
      efficiencyPct: 80,
      shiftHours: 8,
    });
    expect(warnCase.isSpeedCapped).toBe(true);
    expect(warnCase.effectiveBph).toBe(24000);
    expect(warnCase.warnings.some((w) => w.id === 'rbf-speed-cap')).toBe(true);
    expect(warnCase.warnings.some((w) => w.id === 'rbf-viscosity-gravity')).toBe(true);
    expect(warnCase.warnings.some((w) => w.id === 'rbf-foaming-flow')).toBe(true);
  });

  it('clamps adversarial inputs, validates presets, keeps explode y>=0, and mirrors ports', () => {
    const safe = sanitizeRotaryFillerParams({
      speedBph: Number.NaN,
      fillVolumeMl: -50,
      valveCount: 999,
      cutawayAngleDeg: 500,
      explode: Number.POSITIVE_INFINITY,
    });
    const m = calculateRotaryFillerMetrics(safe);
    expect(Number.isFinite(m.effectiveBph)).toBe(true);
    expect(Number.isFinite(m.reqValveFlowMlS)).toBe(true);

    for (const preset of ROTARY_FILLER_PRESETS) {
      const merged = sanitizeRotaryFillerParams({ ...DEFAULT_ROTARY_FILLER_PARAMS, ...preset.params });
      const res = calculateRotaryFillerMetrics(merged);
      expect(res.cards.length).toBeGreaterThanOrEqual(5);
      expect(res.utilities.length).toBe(3);
    }

    const e0 = getRotaryFillerEnvelope({ ...DEFAULT_ROTARY_FILLER_PARAMS, explode: 0 });
    const e100 = getRotaryFillerEnvelope({ ...DEFAULT_ROTARY_FILLER_PARAMS, explode: 100 });
    expect(e100.lengthM).toBe(e0.lengthM);
    expect(e100.cameraBoundingRadiusM).toBeGreaterThan(e0.cameraBoundingRadiusM);

    for (const spec of ROTARY_FILLER_SPECS) {
      expect(spec.getExplodeOffset(1)[1]).toBeGreaterThanOrEqual(0);
      expect(spec.getExplodeOffset(-1)[1]).toBeGreaterThanOrEqual(0);
    }

    const l2rIn = getRotaryFillerPorts({ ...DEFAULT_ROTARY_FILLER_PARAMS, flowDirection: 'L2R' }).find(
      (p) => p.id === 'inlet',
    )!;
    const r2lIn = getRotaryFillerPorts({ ...DEFAULT_ROTARY_FILLER_PARAMS, flowDirection: 'R2L' }).find(
      (p) => p.id === 'inlet',
    )!;
    expect(l2rIn.position[0]).toBeCloseTo(-r2lIn.position[0], 4);
    expect(l2rIn.position[1]).toBe(0.9);
    expect(l2rIn.direction[0]).toBe(-r2lIn.direction[0]);
  });
});
