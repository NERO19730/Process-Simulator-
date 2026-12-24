---
name: equipment-3d-modeling
description: >-
  Use this skill whenever creating, scaling, or refining a procedural 3D industrial
  equipment model in Process-Simulator (e.g., adding a new machine slice, fixing 3D
  geometry interference, building cutaway vessels, or wiring equipment into the studio).
---

# Process-Simulator 3D Equipment Modeling Workflow

Always read [3D_MODEL_GENERATION_PLAYBOOK.md](../../../docs/3D_MODEL_GENERATION_PLAYBOOK.md) in full before writing any new 3D equipment geometry, schema, or kinematics.

## Execution Procedure

0. **Real-OEM Research & Workflow Alignment (Link-Only)**
   - Search and verify **2–3 real OEM YouTube demo URLs + official OEM product/solution pages** representing distinct technical approaches or application modes.
   - Review titles, descriptions, transcripts/snippets, and OEM spec sheets to verify station sequence, mechanism kinematics, changeover controls, and operator ergonomics; align the 3D scene and interactive modes with real vendor workflows.
   - Store references in `src/equipment/<slug>/references.ts` as **link-only** `VendorReference[]` records (external `<a>` links only — zero `<iframe>`, zero embedded players, zero remote thumbnails).

1. **Classify the Equipment Archetype**
   - Pick the matching reference template from Section 4 of the playbook:
     - **Continuous Line Machine**: `src/equipment/flow-wrapper/FlowWrapperScene.tsx`
     - **Cutaway Process Vessel**: `src/equipment/biodigester/BiodigesterScene.tsx`
     - **Intermittent Multi-Axis Cell**: `src/equipment/case-packer/CasePackerScene.tsx`

2. **Draft the 4-Part Spatial & Clearance Budget Before Coding**
   - Define abstract longitudinal stations `u` (`x = u * flowSign`, NEVER negative scale).
   - Verify vertical stack from floor `y = 0.000` through `DECK_HEIGHT_M = 0.900` to top clearance.
   - Verify lateral `z` channels (`-Z` rear drive/cabinet, `+Z` unobstructed operator sightline).
   - Verify phase-locked kinematics (`frac ∈ [0, 1)`) and right-hand-rule rotation signs.

3. **Enforce the 7 Zero-Interference Laws (Playbook Section 3)**
   - **Ground & Structural Continuity**: Every leg/plinth reaches `y = 0.000`; every cantilever/roller/strut attaches to a real intact member (use `buildStrutTransform` for angled beams).
   - **Hollow Working Channels**: Split decks for chain lugs, 4-wall hollow formers/funnels/cartons, and parametric clearances derived from product/tank dimensions.
   - **True Kinematics**: Sign-verified rotations, diving lug returns around sprockets, telescoping gantry rods (never poking above beams), and mode-matched carton openings.
   - **Continuous Webs & Piping**: Use `sampleArcPoints` + `createFilmRibbonGeometry` for film/web strips and `CatmullRomCurve3` + `TubeGeometry` + flanges for piping.
   - **Solid Cutaways**: Use `LatheGeometry` + radial Cap Meshes (ZERO `ClippingPlane`), `LatheGeometry`-based domes, and intact-sector confinement (`[phiStart + margin, phiStart + phiLength - margin]`) for C-coils, mounts, nozzles, and `InstancedMesh` particles.
   - **CAD Technical Illustration Visuals**: Exclusively use `<TechnicalMesh>`, `CAD_PALETTE`, `EDGE_THRESHOLD` (`BOX=18`, `CURVED=34`), `RENDER_ORDER`, `depthWrite: false` for translucents, and `createHmiFaceplateTexture` (0 KB external assets).
   - **Floor-Safe Explode & Child Pins**: `y >= 0` explode offsets, `<SpecPin3D>` mounted inside each subassembly group, and explode-aware `get<Name>Envelope`.

4. **Implement the 6-File Vertical Slice & 7 Integration Touchpoints**
   - Create `src/equipment/<slug>/{schema.ts, formulas.ts, specs.ts, references.ts, <Name>Scene.tsx, __tests__/formulas.test.ts}`.
   - Dispose all memoized `THREE.BufferGeometry` and `CanvasTexture` instances in `useEffect` cleanup.
   - Wire all 7 touchpoints listed in Playbook Section 7.3 (`types.ts`, `urlState.ts`, `store.ts`, `registry.ts`, `ControlPanel.tsx`, `PlaybackBar.tsx`, `guardrails.test.ts`).

5. **Pass the Automated & 8-Point Multi-View QA Gate (Playbook Section 9)**
   - Run `npm run typecheck`, `npm test`, and `npm run build` (confirm link-only OEM refs & zero `<iframe>` embeds).
   - Visually inspect `ISO FRT`, orthographic `FRONT`/`LEFT`/`RIGHT`/`TOP`, `R2L` mirror, `Explode 100%`, min/max extreme parameters & alternate modes, `0.5×` slow-motion kinematics, 4-View CAD Sheet PNG export, and the `OEM Refs` drawer in both normal and Presentation Mode before finishing.
