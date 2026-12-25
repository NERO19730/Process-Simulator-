import fs from 'node:fs';
import path from 'node:path';
import { describe, expect, it } from 'vitest';
import { EQUIPMENT_CATEGORY_MAP } from '../../equipment/categories';
import { EQUIPMENT_CODECS, EQUIPMENT_IDS, type EquipmentParamsMap } from '../../equipment/codecs';
import { EQUIPMENT_CATALOG, EQUIPMENT_MODULE_MAP } from '../../equipment/registry';
import type { EquipmentModuleDefinition } from '../../equipment/moduleContract';
import type { EquipmentId } from '../types';
import { parseUrlSnapshot, serializeUrlSnapshot } from '../urlState';

const REPO_ROOT = path.resolve(__dirname, '../../..');
const SRC_ROOT = path.join(REPO_ROOT, 'src');

function collectSourceFiles(dir: string): string[] {
  const results: string[] = [];
  for (const entry of fs.readdirSync(dir, { withFileTypes: true })) {
    const full = path.join(dir, entry.name);
    if (entry.isDirectory()) {
      if (entry.name !== '__tests__') {
        results.push(...collectSourceFiles(full));
      }
    } else if (entry.name.endsWith('.ts') || entry.name.endsWith('.tsx')) {
      results.push(full);
    }
  }
  return results;
}

describe('Process-Simulator v3.0 — Registry-Driven 12 Non-Negotiable Engineering Guardrails Audit', () => {
  const sourceFiles = collectSourceFiles(SRC_ROOT);
  const allModules = Object.values(EQUIPMENT_MODULE_MAP) as Array<
    EquipmentModuleDefinition<EquipmentId>
  >;

  it('Guardrail #3: prohibits negative scale mirroring across all 3D source files', () => {
    for (const file of sourceFiles) {
      const content = fs.readFileSync(file, 'utf8');
      expect(content).not.toMatch(/scale\.x\s*=\s*-/);
      expect(content).not.toMatch(/scale=\{\[\s*-/);
      expect(content).not.toMatch(/\.scale\.set\(\s*-/);
    }
  });

  it('Guardrail #4: prohibits fragile ClippingPlane and verifies shared solid LatheGeometry cutaway', () => {
    for (const file of sourceFiles) {
      const content = fs.readFileSync(file, 'utf8');
      expect(content).not.toMatch(/THREE\.Plane\s*\(/);
      expect(content).not.toMatch(/clippingPlanes/);
    }
    const cadGeomCode = fs.readFileSync(path.join(SRC_ROOT, 'primitives3d/cadGeometry.ts'), 'utf8');
    expect(cadGeomCode).toContain('LatheGeometry');
    expect(cadGeomCode).toContain('buildSolidAnnularCutaway');
    expect(cadGeomCode).toContain('buildConicalFrustumCutaway');

    const bioScene = fs.readFileSync(
      path.join(SRC_ROOT, 'equipment/biodigester/BiodigesterScene.tsx'),
      'utf8',
    );
    expect(bioScene).toContain('buildSolidAnnularCutaway');
    expect(bioScene).toContain('shellCap');
    expect(bioScene).toContain('instancedMesh');

    const vffsScene = fs.readFileSync(
      path.join(SRC_ROOT, 'equipment/vffs-bagger/VffsBaggerScene.tsx'),
      'utf8',
    );
    expect(vffsScene).toContain('buildConicalFrustumCutaway');

    const rbfScene = fs.readFileSync(
      path.join(SRC_ROOT, 'equipment/rotary-filler/RotaryFillerScene.tsx'),
      'utf8',
    );
    expect(rbfScene).toContain('buildSolidAnnularCutaway');
  });

  it('Guardrail #5: enforces depthWrite: false for translucent materials', () => {
    const materialsCode = fs.readFileSync(
      path.join(SRC_ROOT, 'primitives3d/materials.ts'),
      'utf8',
    );
    expect(materialsCode).toContain('depthWrite: false');
  });

  it('Guardrail #7: guarantees y >= 0 floor-safe explode offsets across all subassemblies of every registered machine', () => {
    const allSpecs = allModules.flatMap((m) => m.specs);
    expect(allSpecs.length).toBeGreaterThanOrEqual(25);

    for (const spec of allSpecs) {
      for (const sign of [1, -1] as const) {
        const [x, y, z] = spec.getExplodeOffset(sign);
        expect(Number.isFinite(x)).toBe(true);
        expect(Number.isFinite(y)).toBe(true);
        expect(Number.isFinite(z)).toBe(true);
        expect(y).toBeGreaterThanOrEqual(0);
      }
    }
  });

  it('Guardrail #9: prevents NaN/Infinity under adversarial solver inputs across every registered machine', () => {
    const adversarial: Record<string, unknown> = {
      speedPpm: Number.NaN,
      targetShiftPacks: Number.POSITIVE_INFINITY,
      productLength: -999,
      dailyFeedM3: Number.NaN,
      targetHrtDays: 999999,
      infeedPacksPerMin: -50,
      targetCasesPerMin: Number.NaN,
      colsC: 0,
      rowsR: -3,
      layersL: 99,
      speedBpm: Number.NaN,
      targetShiftKg: Number.POSITIVE_INFINITY,
      speedBph: Number.NaN,
      targetShiftLiters: -5000,
      fillVolumeMl: -10,
      viscosityCp: Number.POSITIVE_INFINITY,
      valveCount: 0,
      speedCpm: Number.NaN,
      targetShiftCartons: -100,
      caseRateCpm: Number.NaN,
      targetShiftPallets: 999999,
      layersCount: 99,
      caseWeightKg: -20,
      cartonOpacity: -50,
      explode: Number.NaN,
      guardOpacity: -120,
      cutawayAngleDeg: 999,
    };

    for (const mod of allModules) {
      const codec = EQUIPMENT_CODECS[mod.id];
      const safe = codec.sanitizeParams(adversarial) as EquipmentParamsMap[EquipmentId];
      expect(Number.isFinite(safe.explode)).toBe(true);
      expect(safe.explode).toBeGreaterThanOrEqual(0);
      expect(safe.explode).toBeLessThanOrEqual(100);

      const bundle = mod.computeBundle(safe, 'dry-food', 'en');
      expect(bundle.metrics.length).toBeGreaterThan(0);
      expect(Number.isFinite(bundle.envelope.lengthM)).toBe(true);
      expect(Number.isFinite(bundle.envelope.widthM)).toBe(true);
      expect(Number.isFinite(bundle.envelope.heightM)).toBe(true);
      expect(Number.isFinite(bundle.envelope.cameraBoundingRadiusM)).toBe(true);
      for (const card of bundle.metrics) {
        expect(card.metricValue).not.toContain('NaN');
        expect(card.imperialValue).not.toContain('NaN');
      }
    }
  });

  it('Guardrail #10: enforces globally single <Canvas> instance with preserveDrawingBuffer: false', () => {
    const filesWithCanvas: string[] = [];
    for (const file of sourceFiles) {
      const raw = fs.readFileSync(file, 'utf8');
      const withoutComments = raw
        .replace(/\/\*[\s\S]*?\*\//g, '')
        .replace(/\/\/.*$/gm, '');
      if (/<Canvas[\s>]/.test(withoutComments)) {
        filesWithCanvas.push(path.relative(SRC_ROOT, file));
      }
    }
    expect(filesWithCanvas).toEqual(['components/viewport/SceneViewport.tsx']);

    const viewportCode = fs.readFileSync(
      path.join(SRC_ROOT, 'components/viewport/SceneViewport.tsx'),
      'utf8',
    );
    expect(viewportCode).toContain('preserveDrawingBuffer: false');
  });

  it('Guardrail #11 & #12: verifies zero external CDN assets, lazy-loaded chunks without eager startup prewarm, _redirects, and zero Google API runtime calls', () => {
    const indexHtml = fs.readFileSync(path.join(REPO_ROOT, 'index.html'), 'utf8');
    expect(indexHtml).not.toMatch(/fonts\.googleapis\.com/);
    expect(indexHtml).not.toMatch(/(?:href|src)=["']https?:\/\//i);

    const redirects = fs.readFileSync(path.join(REPO_ROOT, 'public/_redirects'), 'utf8');
    expect(redirects.trim()).toBe('/* /index.html 200');

    const registryCode = fs.readFileSync(
      path.join(SRC_ROOT, 'equipment/registry.ts'),
      'utf8',
    );
    for (const id of EQUIPMENT_IDS) {
      expect(registryCode).toMatch(new RegExp(`import\\(['"]\\.\\/${id}\\/[^'"]+Scene['"]\\)`));
    }
    expect(registryCode).toContain('React.lazy(');
    expect(registryCode).toContain('preloadEquipmentScene');
    // Must not eagerly preload all chunks on startup
    expect(registryCode).not.toMatch(/window\.setTimeout\(/);

    for (const file of sourceFiles) {
      const content = fs.readFileSync(file, 'utf8');
      expect(content).not.toMatch(/googleapis\.com/);
      expect(content).not.toMatch(/raw\.githubusercontent\.com/);
    }
  });

  it('validates category taxonomy and catalog completeness for every registered equipment', () => {
    expect(EQUIPMENT_CATALOG.length).toBe(EQUIPMENT_IDS.length);
    for (const item of EQUIPMENT_CATALOG) {
      expect(EQUIPMENT_CATEGORY_MAP[item.categoryId]).toBeDefined();
      expect(item.code.trim().length).toBeGreaterThan(0);
      expect(item.name.en.trim().length).toBeGreaterThan(0);
      expect(item.name.zh.trim().length).toBeGreaterThan(0);
      expect(item.shortName.en.trim().length).toBeGreaterThan(0);
      expect(item.shortName.zh.trim().length).toBeGreaterThan(0);
      expect(item.tagline.en.trim().length).toBeGreaterThan(0);
      expect(item.tagline.zh.trim().length).toBeGreaterThan(0);
      expect(item.keywords.length).toBeGreaterThan(0);
    }
  });

  it('round-trips URL snapshots for every registered equipment', () => {
    for (const mod of allModules) {
      const defaults = EQUIPMENT_CODECS[mod.id].defaultParams as unknown as Record<string, unknown>;
      const query = serializeUrlSnapshot({
        equipmentId: mod.id,
        lang: 'zh',
        units: 'metric',
        projection: 'perspective',
        activeView: 'front',
        playbackSpeed: 1,
        activeParams: {
          ...defaults,
          flowDirection: 'R2L',
          explode: 50,
        },
      });
      const parsed = parseUrlSnapshot(query);
      expect(parsed.equipmentId).toBe(mod.id);
      expect(parsed.equipmentParams?.[mod.id]?.flowDirection).toBe('R2L');
      expect(parsed.equipmentParams?.[mod.id]?.explode).toBe(50);
    }

    const bioUrl = serializeUrlSnapshot({
      equipmentId: 'biodigester',
      lang: 'zh',
      units: 'metric',
      projection: 'perspective',
      activeView: 'front',
      playbackSpeed: 1,
      activeParams: {
        flowDirection: 'R2L',
        agitatorType: 'submersibleMast',
        heatingType: 'externalExchanger',
        solverMode: 'byHRT',
        dailyFeedM3: 28,
        targetHrtDays: 16,
        cutawayAngleDeg: 180,
      },
    });
    const parsedBio = parseUrlSnapshot(bioUrl);
    expect(parsedBio.biodigesterParams?.agitatorType).toBe('submersibleMast');
    expect(parsedBio.biodigesterParams?.heatingType).toBe('externalExchanger');
    expect(parsedBio.biodigesterParams?.solverMode).toBe('byHRT');
    expect(parsedBio.biodigesterParams?.cutawayAngleDeg).toBe(180);

    const cpUrl = serializeUrlSnapshot({
      equipmentId: 'case-packer',
      lang: 'en',
      units: 'imperial',
      projection: 'orthographic',
      activeView: 'iso_f_l_t',
      playbackSpeed: 0.5,
      activeParams: {
        flowDirection: 'R2L',
        loadStyle: 'sideLoad',
        sealingType: 'hotMelt',
        colsC: 4,
        rowsR: 2,
        layersL: 3,
      },
    });
    const parsedCp = parseUrlSnapshot(cpUrl);
    expect(parsedCp.casePackerParams?.loadStyle).toBe('sideLoad');
    expect(parsedCp.casePackerParams?.sealingType).toBe('hotMelt');
    expect(parsedCp.casePackerParams?.colsC).toBe(4);
    expect(parsedCp.casePackerParams?.layersL).toBe(3);

    const fwUrl = serializeUrlSnapshot({
      equipmentId: 'flow-wrapper',
      lang: 'zh',
      units: 'metric',
      projection: 'perspective',
      activeView: 'iso_f_r_t',
      playbackSpeed: 1,
      activeParams: {
        infeedType: 'smartBelt',
        sealingHeadType: 'boxMotion',
        speedPpm: 95,
      },
    });
    const parsedFw = parseUrlSnapshot(fwUrl);
    expect(parsedFw.flowWrapperParams?.infeedType).toBe('smartBelt');
    expect(parsedFw.flowWrapperParams?.sealingHeadType).toBe('boxMotion');
  });

  it('enforces link-only real-OEM references across all registered machines (2-3 curated links each, zero iframes/embeds/remote thumbnails)', () => {
    for (const mod of allModules) {
      expect(mod.vendorReferences.length, `${mod.id} ref count`).toBeGreaterThanOrEqual(2);
      expect(mod.vendorReferences.length, `${mod.id} ref count`).toBeLessThanOrEqual(3);

      for (const ref of mod.vendorReferences) {
        expect(ref.videoUrl).toMatch(/^https:\/\/www\.youtube\.com\/watch\?v=[\w-]{6,}$/);
        expect(ref.vendorWebsiteUrl).toMatch(/^https:\/\//);
        expect(ref.solutionAngle.en.trim().length).toBeGreaterThan(0);
        expect(ref.solutionAngle.zh.trim().length).toBeGreaterThan(0);
        expect(ref.workflowAlignment.en.trim().length).toBeGreaterThan(0);
        expect(ref.workflowAlignment.zh.trim().length).toBeGreaterThan(0);
        expect(ref.videoTitle.en.trim().length).toBeGreaterThan(0);
        expect(ref.videoTitle.zh.trim().length).toBeGreaterThan(0);
      }
    }

    for (const file of sourceFiles) {
      const raw = fs.readFileSync(file, 'utf8');
      const withoutComments = raw
        .replace(/\/\*[\s\S]*?\*\//g, '')
        .replace(/\/\/.*$/gm, '');
      expect(withoutComments).not.toMatch(/<iframe\b/i);
      expect(withoutComments).not.toMatch(/youtube\.com\/embed/i);
      expect(withoutComments).not.toMatch(/youtube-nocookie\.com/i);
      expect(withoutComments).not.toMatch(/i\.ytimg\.com/i);
    }
  });
});
