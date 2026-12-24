import { describe, expect, it } from 'vitest';
import {
  DEFAULT_FLOW_WRAPPER_PARAMS,
  FLOW_WRAPPER_PRESETS,
  getFlowWrapperPorts,
  sanitizeFlowWrapperParams,
} from '../schema';
import { calculateFlowWrapperMetrics } from '../formulas';
import { FLOW_WRAPPER_SPECS } from '../specs';

describe('Horizontal Flow Wrapper (HFFS) Formulas & Guardrails', () => {
  it('computes exact Section 3.2 default metrics in forward bySpeed mode', () => {
    const res = calculateFlowWrapperMetrics(DEFAULT_FLOW_WRAPPER_PARAMS);
    // P_cut = 140 + 2*35 + 2*15 = 240 mm
    expect(res.bagPitchMm).toBe(240);
    // v_web = (120 * 240) / 1000 = 28.8 m/min
    expect(res.filmWebSpeedMpm).toBeCloseTo(28.8, 5);
    // t_cycle = 60 / 120 = 0.50 s/pack
    expect(res.cycleTimeSec).toBeCloseTo(0.5, 5);
    // W_film = 2*(70 + 35) + 25 = 235 mm
    expect(res.filmWidthMm).toBe(235);
    // Q_8h = 120 * 60 * 8 * 0.85 = 48,960 packs
    expect(res.theoreticalShiftPacks).toBe(57600);
    expect(res.effectiveShiftPacks).toBe(48960);
    expect(res.warnings).toHaveLength(0);
  });

  it('accurately reverse-solves required speed in byShiftOutput mode and clamps safely (Guardrail #9)', () => {
    const solved = calculateFlowWrapperMetrics({
      ...DEFAULT_FLOW_WRAPPER_PARAMS,
      solverMode: 'byShiftOutput',
      targetShiftPacks: 57600,
      efficiencyPct: 100,
    });
    expect(solved.effectiveSpeedPpm).toBeCloseTo(120, 4);

    // Over-capacity request triggers soft warning and clamps at 300 ppm without NaN
    const capped = calculateFlowWrapperMetrics({
      ...DEFAULT_FLOW_WRAPPER_PARAMS,
      solverMode: 'byShiftOutput',
      targetShiftPacks: 144000,
      efficiencyPct: 60, // requires 500 ppm -> clamped to 300
    });
    expect(capped.rawSolvedSpeedPpm).toBeCloseTo(500, 3);
    expect(capped.effectiveSpeedPpm).toBe(300);
    expect(capped.warnings.some((w) => w.id === 'solver-cap-high')).toBe(true);
    expect(capped.warnings.some((w) => w.id === 'high-speed-dwell')).toBe(true);
  });

  it('mirrors inlet/outlet ports strictly via flowSign (+1 / -1) at 0.90 m deck height (Guardrail #3)', () => {
    const portsL2R = getFlowWrapperPorts({
      ...DEFAULT_FLOW_WRAPPER_PARAMS,
      flowDirection: 'L2R',
    });
    const portsR2L = getFlowWrapperPorts({
      ...DEFAULT_FLOW_WRAPPER_PARAMS,
      flowDirection: 'R2L',
    });

    expect(portsL2R[0].position).toEqual([-2.1, 0.9, 0]);
    expect(portsL2R[0].direction).toEqual([-1, 0, 0]);
    expect(portsL2R[1].position).toEqual([2.1, 0.9, 0]);
    expect(portsL2R[1].direction).toEqual([1, 0, 0]);

    expect(portsR2L[0].position).toEqual([2.1, 0.9, 0]);
    expect(portsR2L[0].direction).toEqual([1, 0, 0]);
    expect(portsR2L[1].position).toEqual([-2.1, 0.9, 0]);
    expect(portsR2L[1].direction).toEqual([-1, 0, 0]);
  });

  it('guarantees all 9 subassemblies have floor-safe explode vectors y >= 0 for both L2R and R2L (Guardrail #7)', () => {
    expect(FLOW_WRAPPER_SPECS).toHaveLength(9);
    for (const spec of FLOW_WRAPPER_SPECS) {
      const [, yL2R] = spec.getExplodeOffset(1);
      const [, yR2L] = spec.getExplodeOffset(-1);
      expect(yL2R).toBeGreaterThanOrEqual(0);
      expect(yR2L).toBeGreaterThanOrEqual(0);
    }
  });

  it('validates all industry presets cleanly', () => {
    expect(FLOW_WRAPPER_PRESETS.length).toBeGreaterThanOrEqual(3);
    for (const preset of FLOW_WRAPPER_PRESETS) {
      const merged = sanitizeFlowWrapperParams({
        ...DEFAULT_FLOW_WRAPPER_PARAMS,
        ...preset.params,
      });
      const metrics = calculateFlowWrapperMetrics(merged);
      expect(Number.isFinite(metrics.filmWebSpeedMpm)).toBe(true);
      expect(metrics.effectiveShiftPacks).toBeGreaterThan(0);
    }
  });

  it('triggers Box-Motion speed cap warning, tall-product rotary advisory, and power delta', () => {
    const base = calculateFlowWrapperMetrics(DEFAULT_FLOW_WRAPPER_PARAMS);
    const boxFast = calculateFlowWrapperMetrics({
      ...DEFAULT_FLOW_WRAPPER_PARAMS,
      infeedType: 'smartBelt',
      sealingHeadType: 'boxMotion',
      speedPpm: 160,
    });
    expect(boxFast.warnings.some((w) => w.id === 'box-motion-speed-cap')).toBe(true);
    const baseKw = Number.parseFloat(base.utilities[0].metricValue);
    const boxFastKw = Number.parseFloat(boxFast.utilities[0].metricValue);
    expect(boxFastKw).toBeGreaterThan(baseKw);

    const tallRotary = calculateFlowWrapperMetrics({
      ...DEFAULT_FLOW_WRAPPER_PARAMS,
      sealingHeadType: 'rotary',
      productHeight: 65,
    });
    expect(tallRotary.warnings.some((w) => w.id === 'tall-product-box-motion')).toBe(true);
  });

  it('sanitizes invalid infeedType and sealingHeadType safely back to defaults', () => {
    const cleaned = sanitizeFlowWrapperParams({
      infeedType: 'teleportBelt' as never,
      sealingHeadType: 'laserWeld' as never,
    });
    expect(cleaned.infeedType).toBe('lugChain');
    expect(cleaned.sealingHeadType).toBe('rotary');
  });
});
