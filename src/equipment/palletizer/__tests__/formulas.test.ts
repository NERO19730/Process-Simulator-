import { describe, expect, it } from 'vitest';
import {
  DEFAULT_PALLETIZER_PARAMS,
  PALLETIZER_PRESETS,
  getPalletizerEnvelope,
  getPalletizerPorts,
  sanitizePalletizerParams,
} from '../schema';
import { calculatePalletizerMetrics, computePalletLayerLayout } from '../formulas';
import { PALLETIZER_SPECS } from '../specs';

describe('PAL-450 Palletizer formulas, layer packing & contracts', () => {
  it('computes optimal EUR vs GMA layer layouts and interlocked offsets', () => {
    const eur = computePalletLayerLayout({
      ...DEFAULT_PALLETIZER_PARAMS,
      palletStandard: 'EUR',
      layerPattern: 'interlocked',
      caseLengthMm: 380,
      caseWidthMm: 260,
    });
    expect(eur.casesPerLayer).toBeGreaterThanOrEqual(8);
    expect(eur.evenSlots).toHaveLength(eur.casesPerLayer);
    expect(eur.oddSlots).toHaveLength(eur.casesPerLayer);

    const gma = computePalletLayerLayout({
      ...DEFAULT_PALLETIZER_PARAMS,
      palletStandard: 'GMA',
      layerPattern: 'column',
      caseLengthMm: 380,
      caseWidthMm: 260,
    });
    expect(gma.casesPerLayer).toBeGreaterThan(eur.casesPerLayer);
  });

  it('solves reverse shift pallets and triggers rate, height, and weight warnings', () => {
    const m = calculatePalletizerMetrics({
      ...DEFAULT_PALLETIZER_PARAMS,
      caseRateCpm: 20,
      layersCount: 5,
      efficiencyPct: 100,
      shiftHours: 8,
    });
    expect(m.totalCasesPerPallet).toBe(m.casesPerLayer * 5);
    expect(m.palletsPerHour).toBeCloseTo((20 * 60) / m.totalCasesPerPallet, 4);

    const warn = calculatePalletizerMetrics({
      ...DEFAULT_PALLETIZER_PARAMS,
      solverMode: 'byShiftPallets',
      palletizerType: 'robotic4Axis',
      targetShiftPallets: 400,
      caseHeightMm: 320,
      caseWeightKg: 28,
      layersCount: 6,
      maxStackHeightMm: 1600,
      efficiencyPct: 85,
      shiftHours: 8,
    });
    expect(warn.isSpeedCapped).toBe(true);
    expect(warn.warnings.some((w) => w.id === 'pal-speed-cap')).toBe(true);
    expect(warn.warnings.some((w) => w.id === 'pal-robot-rate')).toBe(true);
    expect(warn.warnings.some((w) => w.id === 'pal-height-limit')).toBe(true);
    expect(warn.warnings.some((w) => w.id === 'pal-weight-limit')).toBe(true);
  });

  it('clamps adversarial inputs, validates presets, keeps explode y>=0, and mirrors ports', () => {
    const safe = sanitizePalletizerParams({
      caseRateCpm: Number.NaN,
      layersCount: 99,
      caseWeightKg: -5,
      explode: Number.POSITIVE_INFINITY,
    });
    const m = calculatePalletizerMetrics(safe);
    expect(Number.isFinite(m.palletsPerHour)).toBe(true);
    expect(Number.isFinite(m.grossPalletWeightKg)).toBe(true);

    for (const preset of PALLETIZER_PRESETS) {
      const merged = sanitizePalletizerParams({ ...DEFAULT_PALLETIZER_PARAMS, ...preset.params });
      const res = calculatePalletizerMetrics(merged);
      expect(res.cards.length).toBeGreaterThanOrEqual(5);
    }

    const e0 = getPalletizerEnvelope({ ...DEFAULT_PALLETIZER_PARAMS, explode: 0 });
    const e100 = getPalletizerEnvelope({ ...DEFAULT_PALLETIZER_PARAMS, explode: 100 });
    expect(e100.lengthM).toBe(e0.lengthM);
    expect(e100.cameraBoundingRadiusM).toBeGreaterThan(e0.cameraBoundingRadiusM);

    for (const spec of PALLETIZER_SPECS) {
      expect(spec.getExplodeOffset(1)[1]).toBeGreaterThanOrEqual(0);
      expect(spec.getExplodeOffset(-1)[1]).toBeGreaterThanOrEqual(0);
    }

    const l2rOut = getPalletizerPorts({ ...DEFAULT_PALLETIZER_PARAMS, flowDirection: 'L2R' }).find(
      (p) => p.id === 'outlet',
    )!;
    const r2lOut = getPalletizerPorts({ ...DEFAULT_PALLETIZER_PARAMS, flowDirection: 'R2L' }).find(
      (p) => p.id === 'outlet',
    )!;
    expect(l2rOut.position[0]).toBeCloseTo(-r2lOut.position[0], 4);
    expect(l2rOut.position[1]).toBe(0.45);
    expect(l2rOut.direction[0]).toBe(-r2lOut.direction[0]);
  });
});
