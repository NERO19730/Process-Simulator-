import { describe, expect, it } from 'vitest';
import {
  BIODIGESTER_PRESETS,
  DEFAULT_BIODIGESTER_PARAMS,
  getBiodigesterPorts,
  sanitizeBiodigesterParams,
} from '../schema';
import { calculateBiodigesterMetrics } from '../formulas';
import { BIODIGESTER_SPECS } from '../specs';

describe('Slice #2 Anaerobic Biodigester Formulas & Guardrails', () => {
  it('computes nominal working volume, ~17.2d HRT, OLR, biogas yield, and CHP power with zero default warnings', () => {
    const res = calculateBiodigesterMetrics(DEFAULT_BIODIGESTER_PARAMS);
    expect(res.workingLiquidVolumeM3).toBeGreaterThan(160);
    expect(res.hrtDays).toBeCloseTo(res.workingLiquidVolumeM3 / 10, 4);
    expect(res.hrtDays).toBeGreaterThan(15);
    expect(res.dailyBiogasNm3d).toBeGreaterThan(300);
    expect(res.chpElectricalKw).toBeGreaterThan(28);
    expect(res.thermalRegime).toBe('mesophilic');
    expect(res.warnings).toHaveLength(0);
  });

  it('reverse-solves tank Diameter & Height from target HRT and daily feed in byHRT mode (Guardrail #9)', () => {
    const res = calculateBiodigesterMetrics({
      ...DEFAULT_BIODIGESTER_PARAMS,
      solverMode: 'byHRT',
      dailyFeedM3: 25,
      targetHrtDays: 18,
      liquidFillPct: 80,
    });
    expect(res.effectiveDiameterM).toBeGreaterThan(8.5);
    expect(res.effectiveDiameterM).toBeLessThan(15.0);
    expect(res.hrtDays).toBeCloseTo(18, 0);

    // Extreme request clamps safely at Ø15.0 m without NaN and emits multi-digester warning
    const capped = calculateBiodigesterMetrics({
      ...DEFAULT_BIODIGESTER_PARAMS,
      solverMode: 'byHRT',
      dailyFeedM3: 80,
      targetHrtDays: 45,
    });
    expect(capped.effectiveDiameterM).toBe(15.0);
    expect(capped.warnings.some((w) => w.id === 'tank-geometry-cap')).toBe(true);
  });

  it('mirrors slurry inlet, digestate outlet, and biogas takeoff ports via flowSign (Guardrail #3)', () => {
    const l2r = getBiodigesterPorts({ ...DEFAULT_BIODIGESTER_PARAMS, flowDirection: 'L2R' });
    const r2l = getBiodigesterPorts({ ...DEFAULT_BIODIGESTER_PARAMS, flowDirection: 'R2L' });
    expect(l2r[0].position[0]).toBeLessThan(0);
    expect(l2r[1].position[0]).toBeGreaterThan(0);
    expect(r2l[0].position[0]).toBeGreaterThan(0);
    expect(r2l[1].position[0]).toBeLessThan(0);
  });

  it('guarantees all 8 subassemblies have floor-safe explode offsets y >= 0 (Guardrail #7)', () => {
    expect(BIODIGESTER_SPECS).toHaveLength(8);
    for (const spec of BIODIGESTER_SPECS) {
      expect(spec.getExplodeOffset(1)[1]).toBeGreaterThanOrEqual(0);
      expect(spec.getExplodeOffset(-1)[1]).toBeGreaterThanOrEqual(0);
    }
  });

  it('validates all 3 biodigester presets cleanly', () => {
    expect(BIODIGESTER_PRESETS).toHaveLength(3);
    for (const p of BIODIGESTER_PRESETS) {
      const sanitized = sanitizeBiodigesterParams({
        ...DEFAULT_BIODIGESTER_PARAMS,
        ...p.params,
      });
      const m = calculateBiodigesterMetrics(sanitized);
      expect(Number.isFinite(m.dailyBiogasNm3d)).toBe(true);
    }
  });

  it('adjusts power density, advisories, and sanitization for agitatorType and heatingType', () => {
    const central = calculateBiodigesterMetrics(DEFAULT_BIODIGESTER_PARAMS);
    const submersible = calculateBiodigesterMetrics({
      ...DEFAULT_BIODIGESTER_PARAMS,
      agitatorType: 'submersibleMast',
    });
    expect(submersible.agitatorPowerKw).toBeGreaterThan(central.agitatorPowerKw);

    // Wide tank (D > 1.45 * H) warns on centralPaddle, clears on submersibleMast
    const wideCentral = calculateBiodigesterMetrics({
      ...DEFAULT_BIODIGESTER_PARAMS,
      tankDiameter: 10.0,
      tankHeight: 5.0,
      agitatorType: 'centralPaddle',
    });
    expect(wideCentral.warnings.some((w) => w.id === 'wide-tank-mixing')).toBe(true);
    const wideSub = calculateBiodigesterMetrics({
      ...DEFAULT_BIODIGESTER_PARAMS,
      tankDiameter: 10.0,
      tankHeight: 5.0,
      agitatorType: 'submersibleMast',
    });
    expect(wideSub.warnings.some((w) => w.id === 'wide-tank-mixing')).toBe(false);

    // High VS (> 85 kg/m³) warns on internalCoil, clears on externalExchanger
    const foulCoil = calculateBiodigesterMetrics({
      ...DEFAULT_BIODIGESTER_PARAMS,
      volatileSolidsKgM3: 95,
      heatingType: 'internalCoil',
    });
    expect(foulCoil.warnings.some((w) => w.id === 'coil-fouling-high-vs')).toBe(true);
    const cleanHx = calculateBiodigesterMetrics({
      ...DEFAULT_BIODIGESTER_PARAMS,
      volatileSolidsKgM3: 95,
      heatingType: 'externalExchanger',
    });
    expect(cleanHx.warnings.some((w) => w.id === 'coil-fouling-high-vs')).toBe(false);

    // Invalid enum values sanitize back to safe defaults
    const sanitized = sanitizeBiodigesterParams({
      agitatorType: 'invalid' as never,
      heatingType: 'invalid' as never,
    });
    expect(sanitized.agitatorType).toBe('centralPaddle');
    expect(sanitized.heatingType).toBe('internalCoil');
  });
});
