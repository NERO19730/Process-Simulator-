import fs from 'node:fs';
import path from 'node:path';
import { describe, expect, it } from 'vitest';
import {
  DEFAULT_FLOW_WRAPPER_PARAMS,
  getFlowWrapperClearanceZones,
  getFlowWrapperEnvelope,
  getFlowWrapperPorts,
  getFlowWrapperServiceEnvelope,
  sanitizeFlowWrapperParams,
} from '../../equipment/flow-wrapper/schema';
import { calculateFlowWrapperMetrics } from '../../equipment/flow-wrapper/formulas';
import { FLOW_WRAPPER_SPECS } from '../../equipment/flow-wrapper/specs';
import {
  DEFAULT_BIODIGESTER_PARAMS,
  getBiodigesterClearanceZones,
  getBiodigesterEnvelope,
  getBiodigesterPorts,
  getBiodigesterServiceEnvelope,
  sanitizeBiodigesterParams,
} from '../../equipment/biodigester/schema';
import { calculateBiodigesterMetrics } from '../../equipment/biodigester/formulas';
import { BIODIGESTER_SPECS } from '../../equipment/biodigester/specs';
import {
  DEFAULT_CASE_PACKER_PARAMS,
  getCasePackerClearanceZones,
  getCasePackerEnvelope,
  getCasePackerServiceEnvelope,
  sanitizeCasePackerParams,
} from '../../equipment/case-packer/schema';
import { calculateCasePackerMetrics } from '../../equipment/case-packer/formulas';
import { CASE_PACKER_SPECS } from '../../equipment/case-packer/specs';
import {
  DEFAULT_VFFS_BAGGER_PARAMS,
  getVffsBaggerEnvelope,
} from '../../equipment/vffs-bagger/schema';
import {
  DEFAULT_ROTARY_FILLER_PARAMS,
  getRotaryFillerEnvelope,
} from '../../equipment/rotary-filler/schema';
import {
  DEFAULT_CARTONER_PARAMS,
  getCartonerEnvelope,
} from '../../equipment/cartoner/schema';
import {
  DEFAULT_PALLETIZER_PARAMS,
  getPalletizerEnvelope,
} from '../../equipment/palletizer/schema';
import { applyHygienicProfileToSpecs } from '../hygienicProfiles';
import { buildExcelTsvTable, buildMarkdownSpecSnippet, buildSnapshotComparisonTsv } from '../specClipboard';
import { generateTopViewDxf } from '../dxfExport';
import { parseUrlSnapshot, serializeUrlSnapshot } from '../urlState';
import { useSimulatorStore } from '../store';

const SRC_ROOT = path.resolve(__dirname, '../..');

describe('Waves 1–3 Food Engineering Workflow Verification', () => {
  it('decouples Explode % from physical machine footprint while expanding cameraBounds', () => {
    const fw0 = getFlowWrapperEnvelope({ ...DEFAULT_FLOW_WRAPPER_PARAMS, explode: 0 });
    const fw100 = getFlowWrapperEnvelope({ ...DEFAULT_FLOW_WRAPPER_PARAMS, explode: 100 });
    expect(fw100.lengthM).toBe(fw0.lengthM);
    expect(fw100.widthM).toBe(fw0.widthM);
    expect(fw100.heightM).toBe(fw0.heightM);
    expect(fw100.cameraBoundingRadiusM).toBeGreaterThan(fw0.cameraBoundingRadiusM);

    const bio0 = getBiodigesterEnvelope({ ...DEFAULT_BIODIGESTER_PARAMS, explode: 0 });
    const bio100 = getBiodigesterEnvelope({ ...DEFAULT_BIODIGESTER_PARAMS, explode: 100 });
    expect(bio100.lengthM).toBe(bio0.lengthM);
    expect(bio100.widthM).toBe(bio0.widthM);
    expect(bio100.heightM).toBe(bio0.heightM);
    expect(bio100.cameraBoundingRadiusM).toBeGreaterThan(bio0.cameraBoundingRadiusM);

    const cp0 = getCasePackerEnvelope({ ...DEFAULT_CASE_PACKER_PARAMS, explode: 0 });
    const cp100 = getCasePackerEnvelope({ ...DEFAULT_CASE_PACKER_PARAMS, explode: 100 });
    expect(cp100.lengthM).toBe(cp0.lengthM);
    expect(cp100.widthM).toBe(cp0.widthM);
    expect(cp100.heightM).toBe(cp0.heightM);
    expect(cp100.cameraBoundingRadiusM).toBeGreaterThan(cp0.cameraBoundingRadiusM);

    const vffs0 = getVffsBaggerEnvelope({ ...DEFAULT_VFFS_BAGGER_PARAMS, explode: 0 });
    const vffs100 = getVffsBaggerEnvelope({ ...DEFAULT_VFFS_BAGGER_PARAMS, explode: 100 });
    expect(vffs100.lengthM).toBe(vffs0.lengthM);
    expect(vffs100.widthM).toBe(vffs0.widthM);
    expect(vffs100.heightM).toBe(vffs0.heightM);
    expect(vffs100.cameraBoundingRadiusM).toBeGreaterThan(vffs0.cameraBoundingRadiusM);

    const rbf0 = getRotaryFillerEnvelope({ ...DEFAULT_ROTARY_FILLER_PARAMS, explode: 0 });
    const rbf100 = getRotaryFillerEnvelope({ ...DEFAULT_ROTARY_FILLER_PARAMS, explode: 100 });
    expect(rbf100.lengthM).toBe(rbf0.lengthM);
    expect(rbf100.widthM).toBe(rbf0.widthM);
    expect(rbf100.heightM).toBe(rbf0.heightM);
    expect(rbf100.cameraBoundingRadiusM).toBeGreaterThan(rbf0.cameraBoundingRadiusM);

    const hc0 = getCartonerEnvelope({ ...DEFAULT_CARTONER_PARAMS, explode: 0 });
    const hc100 = getCartonerEnvelope({ ...DEFAULT_CARTONER_PARAMS, explode: 100 });
    expect(hc100.lengthM).toBe(hc0.lengthM);
    expect(hc100.widthM).toBe(hc0.widthM);
    expect(hc100.heightM).toBe(hc0.heightM);
    expect(hc100.cameraBoundingRadiusM).toBeGreaterThan(hc0.cameraBoundingRadiusM);

    const pal0 = getPalletizerEnvelope({ ...DEFAULT_PALLETIZER_PARAMS, explode: 0 });
    const pal100 = getPalletizerEnvelope({ ...DEFAULT_PALLETIZER_PARAMS, explode: 100 });
    expect(pal100.lengthM).toBe(pal0.lengthM);
    expect(pal100.widthM).toBe(pal0.widthM);
    expect(pal100.heightM).toBe(pal0.heightM);
    expect(pal100.cameraBoundingRadiusM).toBeGreaterThan(pal0.cameraBoundingRadiusM);
  });

  it('supports custom shiftHours & assumption overrides and clamps adversarial values (Guardrail #9)', () => {
    const fw12 = calculateFlowWrapperMetrics({
      ...DEFAULT_FLOW_WRAPPER_PARAMS,
      shiftHours: 12,
      endSealMm: 20,
      finSealMm: 30,
      rollLengthM: 1500,
    });
    expect(fw12.effectiveShiftPacks).toBe(Math.round(120 * 60 * 12 * 0.85));
    expect(fw12.bagPitchMm).toBe(140 + 2 * 35 + 2 * 20);
    expect(fw12.filmWidthMm).toBe(2 * (70 + 35) + 30);
    expect(fw12.filmRollsPerShift).toBeGreaterThan(0);
    expect(fw12.estElectricalKw).toBeGreaterThan(0);
    expect(fw12.estAirNlMin).toBeGreaterThan(0);

    const bioCustom = calculateBiodigesterMetrics({
      ...DEFAULT_BIODIGESTER_PARAMS,
      biogasYieldNm3PerKgVs: 0.72,
      ch4FractionPct: 68,
      ambientTempC: -5,
    });
    expect(bioCustom.heatingDutyKw).toBeGreaterThan(0);
    expect(bioCustom.estOperatingWeightTonnes).toBeGreaterThan(bioCustom.estEmptyWeightTonnes);
    expect(bioCustom.dailyDigestateM3d).toBeCloseTo(9.4, 1);

    // Fix stale Ø10.0x9.0 warning text check
    const cappedBio = calculateBiodigesterMetrics({
      ...DEFAULT_BIODIGESTER_PARAMS,
      solverMode: 'byHRT',
      dailyFeedM3: 80,
      targetHrtDays: 45,
    });
    const capWarn = cappedBio.warnings.find((w) => w.id === 'tank-geometry-cap');
    expect(capWarn?.detail.en).toContain('Ø15.0×12.0 m');
    expect(capWarn?.detail.zh).toContain('Ø15.0×12.0 m');

    const cpCustom = calculateCasePackerMetrics({
      ...DEFAULT_CASE_PACKER_PARAMS,
      shiftHours: 10,
      cartonClearanceMm: 12,
      magazineCapacityBlanks: 150,
    });
    expect(cpCustom.caseInnerLengthMm).toBe(3 * 145 + 12);
    expect(cpCustom.magazineRefillIntervalMin).toBeCloseTo(15, 1);
    expect(cpCustom.estAirNlMin).toBeGreaterThan(0);

    const adv = {
      shiftHours: Number.NaN,
      endSealMm: 999,
      finSealMm: -5,
      rollLengthM: Number.POSITIVE_INFINITY,
      biogasYieldNm3PerKgVs: -1,
      ch4FractionPct: 120,
      chpEfficiencyPct: 99,
      ambientTempC: -50,
      cartonClearanceMm: 100,
      magazineCapacityBlanks: 5,
    };
    const fwSafe = calculateFlowWrapperMetrics(sanitizeFlowWrapperParams(adv));
    const bioSafe = calculateBiodigesterMetrics(sanitizeBiodigesterParams(adv));
    const cpSafe = calculateCasePackerMetrics(sanitizeCasePackerParams(adv));
    expect(Number.isFinite(fwSafe.filmRollsPerShift)).toBe(true);
    expect(Number.isFinite(bioSafe.heatingDutyKw)).toBe(true);
    expect(Number.isFinite(cpSafe.magazineRefillIntervalMin)).toBe(true);
  });

  it('applies hygienic profiles immutably and preserves floor-safe explode offsets', () => {
    const baseMaterial = FLOW_WRAPPER_SPECS[0].materialSpec.en;
    const washdownFw = applyHygienicProfileToSpecs(FLOW_WRAPPER_SPECS, 'wet-washdown', 'flow-wrapper');
    expect(FLOW_WRAPPER_SPECS[0].materialSpec.en).toBe(baseMaterial);
    expect(washdownFw[0].materialSpec.en).toContain('IP66/69K');
    expect(washdownFw[0].getExplodeOffset(1)[1]).toBeGreaterThanOrEqual(0);

    const pharmaCp = applyHygienicProfileToSpecs(CASE_PACKER_SPECS, 'pharma-gmp', 'case-packer');
    expect(pharmaCp[0].materialSpec.en).toContain('316L');

    // Biodigester must not leak pharma CFR 21 Part 11 jargon even if pharma profile is selected
    const bioSpecs = applyHygienicProfileToSpecs(BIODIGESTER_SPECS, 'pharma-gmp', 'biodigester');
    expect(bioSpecs.some((s) => s.materialSpec.en.includes('CFR 21'))).toBe(false);
  });

  it('builds untruncated Markdown & TSV clipboard snippets including warnings and Imperial units', () => {
    const highParams = { ...DEFAULT_FLOW_WRAPPER_PARAMS, speedPpm: 260 };
    const derived = calculateFlowWrapperMetrics(highParams);
    expect(derived.warnings.length).toBeGreaterThan(0);

    const payload = {
      equipmentId: 'flow-wrapper' as const,
      code: 'HFFS-4200',
      title: 'Horizontal Flow Wrapper (HFFS)',
      hygienicProfile: 'wet-washdown' as const,
      flowDirection: 'L2R' as const,
      solverSummary: 'Forward (260 ppm)',
      lang: 'en' as const,
      units: 'imperial' as const,
      projectMeta: { projectName: 'Alpha Dairy', equipmentTag: 'PKG-101', preparedBy: 'J. Lee' },
      envelope: getFlowWrapperEnvelope(highParams),
      serviceEnvelope: getFlowWrapperServiceEnvelope(highParams),
      metrics: derived.cards,
      utilities: derived.utilities,
      warnings: derived.warnings,
      ports: getFlowWrapperPorts(highParams),
      specs: applyHygienicProfileToSpecs(FLOW_WRAPPER_SPECS, 'wet-washdown', 'flow-wrapper'),
      assumptions: derived.assumptions,
      shareUrl: 'https://example.com/?eq=flow-wrapper',
    };

    const md = buildMarkdownSpecSnippet(payload);
    expect(md).toContain('Alpha Dairy');
    expect(md).toContain('PKG-101');
    expect(md).toContain('Active Engineering Advisories');
    expect(md).toContain(derived.warnings[0].title.en);
    expect(md).toContain(payload.specs[0].materialSpec.en); // zero truncation
    expect(md).toContain('] ft'); // imperial port coordinates

    const tsv = buildExcelTsvTable(payload);
    expect(tsv.split('\n').length).toBeGreaterThan(20);
    expect(tsv).toContain('Advisory');
    expect(tsv).toContain('\t');

    const cmpTsv = buildSnapshotComparisonTsv(
      [
        {
          id: '1',
          label: 'SKU-A',
          equipmentId: 'flow-wrapper',
          hygienicProfile: 'dry-food',
          createdAt: '2026-12-22T00:00:00Z',
          params: {},
          metrics: derived.cards,
          utilities: derived.utilities,
          envelopeLabelMetric: '4.20×1.10×1.90 m',
          envelopeLabelImperial: '13.8×3.6×6.2 ft',
          warningsCount: derived.warnings.length,
        },
      ],
      'metric',
      'en',
    );
    expect(cmpTsv).toContain('SKU-A');
    expect(cmpTsv).toContain('4.20×1.10×1.90 m');
  });

  it('generates valid ASCII R12 2D DXF footprints in both mm and inches', () => {
    const fwDxfMm = generateTopViewDxf({
      equipmentId: 'flow-wrapper',
      code: 'HFFS-4200',
      title: 'Flow Wrapper',
      flowDirection: 'L2R',
      units: 'metric',
      envelope: getFlowWrapperEnvelope(DEFAULT_FLOW_WRAPPER_PARAMS),
      serviceEnvelope: getFlowWrapperServiceEnvelope(DEFAULT_FLOW_WRAPPER_PARAMS),
      clearanceZones: getFlowWrapperClearanceZones(DEFAULT_FLOW_WRAPPER_PARAMS),
      ports: getFlowWrapperPorts(DEFAULT_FLOW_WRAPPER_PARAMS),
      projectMeta: { projectName: 'Snack Plant', equipmentTag: 'FW-01', preparedBy: 'PE' },
    });
    expect(fwDxfMm).toContain('HEADER');
    expect(fwDxfMm).toContain('ENTITIES');
    expect(fwDxfMm).toContain('EQUIPMENT');
    expect(fwDxfMm).toContain('SERVICE_CLEARANCE');
    expect(fwDxfMm).toContain('PORTS');
    expect(fwDxfMm).toContain('EOF');
    expect(fwDxfMm).toContain('FW-01');
    expect(fwDxfMm).toContain('4200.00'); // 4.20 m = 4200 mm

    const bioDxfIn = generateTopViewDxf({
      equipmentId: 'biodigester',
      code: 'AD-CSTR-520',
      title: 'Biodigester',
      flowDirection: 'R2L',
      units: 'imperial',
      envelope: getBiodigesterEnvelope(DEFAULT_BIODIGESTER_PARAMS),
      serviceEnvelope: getBiodigesterServiceEnvelope(DEFAULT_BIODIGESTER_PARAMS),
      clearanceZones: getBiodigesterClearanceZones(DEFAULT_BIODIGESTER_PARAMS),
      ports: getBiodigesterPorts(DEFAULT_BIODIGESTER_PARAMS),
    });
    expect(bioDxfIn).toContain('CIRCLE');
    expect(bioDxfIn).toContain('$INSUNITS\n70\n1');

    const cpSvc = getCasePackerServiceEnvelope(DEFAULT_CASE_PACKER_PARAMS);
    const cpZones = getCasePackerClearanceZones(DEFAULT_CASE_PACKER_PARAMS);
    expect(cpZones).toHaveLength(3);
    expect(cpSvc.widthM).toBeGreaterThan(1.48);
  });

  it('syncs Flow Wrapper params downstream to Case Packer and round-trips hygienicProfile in URL', () => {
    const store = useSimulatorStore.getState();
    store.updateEquipmentParams('flow-wrapper', {
      speedPpm: 165,
      productLength: 140,
      productWidth: 70,
      productHeight: 34,
      endSealMm: 15,
      flowDirection: 'R2L',
      efficiencyPct: 86,
      shiftHours: 10,
    });
    store.sendFlowWrapperToCasePacker();

    const after = useSimulatorStore.getState();
    expect(after.equipmentId).toBe('case-packer');
    expect(after.equipmentParams['case-packer'].infeedPacksPerMin).toBe(165);
    expect(after.equipmentParams['case-packer'].packLength).toBe(170); // 140 + 2*15
    expect(after.equipmentParams['case-packer'].packWidth).toBe(70);
    expect(after.equipmentParams['case-packer'].packHeight).toBe(34);
    expect(after.equipmentParams['case-packer'].flowDirection).toBe('R2L');
    expect(after.equipmentParams['case-packer'].shiftHours).toBe(10);
    expect(after.lineSyncNotice).not.toBeNull();

    const query = serializeUrlSnapshot({
      equipmentId: 'case-packer',
      hygienicProfile: 'wet-washdown',
      lang: 'en',
      units: 'metric',
      projection: 'perspective',
      activeView: 'iso_f_r_t',
      playbackSpeed: 1,
      activeParams: {},
    });
    const parsed = parseUrlSnapshot(query);
    expect(parsed.hygienicProfile).toBe('wet-washdown');
  });

  it('removes developer jargon from user-facing specs, SpecInspector, and ExportSheet', () => {
    const filesToAudit = [
      'components/studio/SpecInspector.tsx',
      'components/viewport/ExportSheet.ts',
      'equipment/flow-wrapper/specs.ts',
      'equipment/biodigester/specs.ts',
      'equipment/case-packer/specs.ts',
      'equipment/vffs-bagger/specs.ts',
      'equipment/rotary-filler/specs.ts',
      'equipment/cartoner/specs.ts',
      'equipment/palletizer/specs.ts',
    ];
    for (const rel of filesToAudit) {
      const content = fs.readFileSync(path.join(SRC_ROOT, rel), 'utf8');
      expect(content).not.toContain('Explode Δ');
      expect(content).not.toContain('LatheGeometry');
      expect(content).not.toContain('Cap Meshes');
      expect(content).not.toContain('PORTS CONTRACT');
      expect(content).not.toContain('1u = 1m');
    }
  });

  it('scales targetShiftPacks for 12h shifts, enables alpha:true for transparent PNG export, and keeps base HFFS specs free of CFR 21', () => {
    const fw12h = sanitizeFlowWrapperParams({
      ...DEFAULT_FLOW_WRAPPER_PARAMS,
      solverMode: 'byShiftOutput',
      shiftHours: 12,
      efficiencyPct: 100,
      targetShiftPacks: 200000,
    });
    expect(fw12h.targetShiftPacks).toBe(200000);
    const derived = calculateFlowWrapperMetrics(fw12h);
    expect(derived.rawSolvedSpeedPpm).toBeCloseTo(200000 / (60 * 12), 3);
    expect(derived.effectiveSpeedPpm).toBeCloseTo(200000 / (60 * 12), 3);

    const viewportCode = fs.readFileSync(
      path.join(SRC_ROOT, 'components/viewport/SceneViewport.tsx'),
      'utf8',
    );
    expect(viewportCode).toContain('alpha: true');
    expect(viewportCode).toContain('preserveDrawingBuffer: false');

    const dryFwSpecs = applyHygienicProfileToSpecs(FLOW_WRAPPER_SPECS, 'dry-food', 'flow-wrapper');
    expect(
      dryFwSpecs.some((s) =>
        s.keySpecs.some((ks) => ks.value.en.includes('CFR 21')),
      ),
    ).toBe(false);
  });
});
