import { describe, expect, it } from 'vitest';
import {
  CASE_PACKER_PRESETS,
  DEFAULT_CASE_PACKER_PARAMS,
  getCasePackerPorts,
  sanitizeCasePackerParams,
} from '../schema';
import { calculateCasePackerMetrics } from '../formulas';
import { CASE_PACKER_SPECS } from '../specs';

describe('Slice #3 Automatic Case Packer Formulas & Guardrails', () => {
  it('computes C×R×L pack count, case rate, RSC inner dimensions, and shift output in forward mode', () => {
    const res = calculateCasePackerMetrics(DEFAULT_CASE_PACKER_PARAMS);
    // 3 * 2 * 2 = 12 packs/case
    expect(res.packsPerCase).toBe(12);
    // 120 ppm / 12 = 10.0 cases/min
    expect(res.effectiveCasesPerMin).toBeCloseTo(10, 5);
    expect(res.cycleTimeSec).toBeCloseTo(6, 5);
    // 3*145 + 8 = 443 mm
    expect(res.caseInnerLengthMm).toBe(443);
    // 10 * 60 * 8 * 0.88 = 4,224 cases
    expect(res.effectiveShiftCases).toBe(4224);
    expect(res.effectiveShiftPacks).toBe(4224 * 12);
  });

  it('reverse-solves required pack infeed rate from target cases/min and clamps safely at 360 ppm (Guardrail #9)', () => {
    const solved = calculateCasePackerMetrics({
      ...DEFAULT_CASE_PACKER_PARAMS,
      solverMode: 'byCaseRate',
      targetCasesPerMin: 15,
      colsC: 3,
      rowsR: 2,
      layersL: 2, // 12 packs/case -> 180 ppm
    });
    expect(solved.effectivePacksPerMin).toBe(180);
    expect(solved.effectiveCasesPerMin).toBeCloseTo(15, 5);

    const capped = calculateCasePackerMetrics({
      ...DEFAULT_CASE_PACKER_PARAMS,
      solverMode: 'byCaseRate',
      targetCasesPerMin: 28,
      colsC: 4,
      rowsR: 3,
      layersL: 2, // 24 packs/case -> 672 ppm -> clamped to 360 ppm
    });
    expect(capped.rawSolvedPacksPerMin).toBe(672);
    expect(capped.effectivePacksPerMin).toBe(360);
    expect(capped.warnings.some((w) => w.id === 'infeed-cap-exceeded')).toBe(true);
  });

  it('mirrors pack inlet and sealed case outlet ports via flowSign at 0.90 m deck height (Guardrail #3)', () => {
    const l2r = getCasePackerPorts({ ...DEFAULT_CASE_PACKER_PARAMS, flowDirection: 'L2R' });
    const r2l = getCasePackerPorts({ ...DEFAULT_CASE_PACKER_PARAMS, flowDirection: 'R2L' });
    expect(l2r[0].position[0]).toBe(-2.2);
    expect(l2r[1].position[0]).toBe(2.2);
    expect(r2l[0].position[0]).toBe(2.2);
    expect(r2l[1].position[0]).toBe(-2.2);
    expect(l2r[0].position[1]).toBe(0.9);
    expect(l2r[1].position[1]).toBe(0.9);
  });

  it('guarantees all 8 subassemblies have floor-safe explode vectors y >= 0 (Guardrail #7)', () => {
    expect(CASE_PACKER_SPECS).toHaveLength(8);
    for (const spec of CASE_PACKER_SPECS) {
      expect(spec.getExplodeOffset(1)[1]).toBeGreaterThanOrEqual(0);
      expect(spec.getExplodeOffset(-1)[1]).toBeGreaterThanOrEqual(0);
    }
  });

  it('validates both Top-Load and Side-Load presets cleanly', () => {
    expect(CASE_PACKER_PRESETS.length).toBeGreaterThanOrEqual(3);
    for (const preset of CASE_PACKER_PRESETS) {
      const merged = sanitizeCasePackerParams({
        ...DEFAULT_CASE_PACKER_PARAMS,
        ...preset.params,
      });
      const res = calculateCasePackerMetrics(merged);
      expect(Number.isFinite(res.effectiveCasesPerMin)).toBe(true);
    }
  });

  it('adds +1.4 kW melter load, updates assumptions, and sanitizes invalid sealingType', () => {
    const tape = calculateCasePackerMetrics({ ...DEFAULT_CASE_PACKER_PARAMS, sealingType: 'tape' });
    const hotMelt = calculateCasePackerMetrics({ ...DEFAULT_CASE_PACKER_PARAMS, sealingType: 'hotMelt' });
    expect(hotMelt.estElectricalKw).toBeCloseTo(tape.estElectricalKw + 1.4, 2);
    expect(
      hotMelt.assumptions.some((a) => a.value.includes('Hot-Melt EVA Glue')),
    ).toBe(true);
    expect(
      tape.assumptions.some((a) => a.value.includes('OPP Pressure-Sensitive Tape')),
    ).toBe(true);

    const sanitized = sanitizeCasePackerParams({ sealingType: 'invalid' as never });
    expect(sanitized.sealingType).toBe('tape');
  });
});
