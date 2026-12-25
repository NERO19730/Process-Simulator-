# Process-Simulator

Interactive 3D CAD **Technical Illustration** simulator for **food, pharmaceutical, and bioprocess/packaging equipment**, highlighted with bilingual engineering specifications, unidirectional reverse-sizing solvers, 14-view interactive ViewCube navigation, and 1-click 4-View CAD Engineering Sheet PNG export.

> **Status**: **MVP Complete (`v3.0`)** — All 3 Equipment Vertical Slices (`Horizontal Flow Wrapper`, `Anaerobic Biodigester`, `Automatic Case Packer`), 14-view ViewCube, 4-View CAD Sheet Exporter, Vitest Guardrail Audit Suite (44 tests), link-only real-OEM references across all 3 slices, and GitHub Actions CI + Cloudflare Pages auto-deploy implemented and verified.

---

## Documentation

- **Master Plan (v3.0)**: [`docs/plans/feasibility_and_dev_plan_v3.0.md`](docs/plans/feasibility_and_dev_plan_v3.0.md)
- **3D Model Generation Playbook (Zero-Interference CAD SOP)**: [`docs/3D_MODEL_GENERATION_PLAYBOOK.md`](docs/3D_MODEL_GENERATION_PLAYBOOK.md)
- **Google Drive Hub Index**: [`docs/DRIVE_STRUCTURE.md`](docs/DRIVE_STRUCTURE.md)

## MVP Scope & Delivered Capabilities

- **3D Rendering & Navigation**:
  - Parametric Three.js / React Three Fiber v9 (WebGL 2) single-`<Canvas>` architecture with procedural `<Lightformer>` studio lighting (**0 KB external textures / HDR CDNs**).
  - CAD Technical Illustration shading with restrained `EdgesGeometry` outlines, dynamic bounding-sphere `near`/`far` camera clipping, and sorted transparent guards/films (`depthWrite: false`).
  - Interactive **14-View CAD ViewCube** (6 orthographic faces + 8 isometric corners) with smooth GSAP camera snapping + 1-click **Perspective ↔ Orthographic** toggle.
- **3 Complete MVP Equipment Vertical Slices (`1 unit = 1.00 meter`)**:
  1. **Slice #1 — Horizontal Flow Wrapper (`HFFS-4200`)**: 9 subassemblies, switchable `Lug Chain ↔ Smart Belt` infeed and `Rotary ↔ Box Motion` end-seal crimpers, eye-mark photocell & dancer tension arm, `Speed ↔ 8h Shift Output` reverse solver, adjustable film/guard transparency, 3 industry presets, and 3 verified link-only real-OEM video/site references (Syntegon, ULMA, IMA Ilapak).
  2. **Slice #2 — Anaerobic Biodigester (`AD-CSTR-520`)**: 8 subassemblies, `LatheGeometry` `thetaLength` + **solid radial wall-thickness Cap Meshes** (zero `ClippingPlane` paper-shell artifacts), switchable `Central Paddle ↔ Guide-Mast Submersible` agitation and `Internal C-Coils ↔ External 3-Pass Heat Exchanger`, curb-mounted dome air blower, local PLC/CH₄ analyzer HMI pedestal, 4 stratified internal media layers, 84-instance rising biogas bubble field (`InstancedMesh`), `Tank Volume ↔ Target HRT` reverse solver, and 3 verified link-only real-OEM references (EnviTec Biogas, WELTEC BIOPOWER, SUMA Rührtechnik).
  3. **Slice #3 — Automatic Case Packer (`ACP-TS-300`)**: 8 subassemblies, live **Top-Load 2-Axis Vacuum Gantry ↔ Side-Load Horizontal Servo Pusher** architecture switch, switchable **`OPP Tape ↔ Hot-Melt Glue`** sealing (with Nordson-style melter skid, heated hose & compression hold-down), arch crossbridge, twin side-drive traction belts, plow rails & animated minor-flap kicker arm, dual-cup blank erector, dynamic `C × R × L` pack collation array, 4-flap RSC carton folding sequence, `Pack Infeed ↔ Case Rate` reverse solver, and 3 verified link-only real-OEM references (BluePrint Automation, Syntegon, Cama Group).
- **Engineering Deliverables**:
  - **Exploded Assembly View (`0%–100%`)**: Floor-safe (`y ≥ 0`) assembly axes with child-mounted `<Html>` 3D Spec Callout Pins (`①`–`⑨`) and OEM Engineering Watchouts.
  - **Safe `L2R ↔ R2L` Mirroring**: Driven strictly via `flowSign (+1 / -1)` across positions, kinematics, and `ports[]` coupling contracts (**zero negative scale**).
  - **1-Click 4-View CAD Engineering Sheet (`PNG`)**: Offscreen single-WebGLRenderer synthesis (`Top`, `Isometric`, `Front`, `Side`) with 2D vector dimension lines, subassembly BOM, process KPIs, and ISO/ANSI Title Block.
  - **Bilingual & Dual-Unit**: Instant `EN` (default) / `ZH` and `Metric (mm/m)` (default) / `Imperial (in/ft)` conversion + stateless URL parameter snapshot sharing.

## Quick Start & Verification

```bash
# Install dependencies
npm install

# Start local development studio
npm run dev

# Run TypeScript check + Vitest unit & 12-Guardrail audit suite
npm run typecheck
npm test

# Build Cloudflare Pages production bundle (dist/)
npm run build
```

## Cloudflare Pages Deployment

Production (`https://process-simulator.pages.dev`) deploys automatically from GitHub Actions ([`.github/workflows/ci.yml`](.github/workflows/ci.yml)) on every push to `main` (and manual `workflow_dispatch` on `main`) **only after** `npm run typecheck`, `npm test`, and `npm run build` all pass:

- Publishes the verified `dist/` bundle directly with Wrangler (`npx --yes wrangler@4 pages deploy dist --project-name=process-simulator --branch=main`) so Cloudflare does not rebuild twice. Native Cloudflare Pages Git auto-deployments are disabled.
- **Required GitHub Repository Secrets**:
  - `CLOUDFLARE_API_TOKEN` — Account API Token with `Pages Write` permission
  - `CLOUDFLARE_ACCOUNT_ID` — Target Cloudflare Account ID
- **Pull requests** run full verification (`typecheck`, `test`, `build`) without touching secrets or modifying production.
- SPA routing fallback ([`public/_redirects`](public/_redirects)) and crawler headers ([`public/_headers`](public/_headers)) are bundled into `dist/`.

## Repository Structure

```text
Process-Simulator-/
├── .github/workflows/ci.yml    # CI & auto-deploy (tsc + vitest + vite build + Wrangler Pages deploy)
├── docs/
│   ├── plans/                  # Versioned architecture & dev plans (v3.0)
│   └── DRIVE_STRUCTURE.md      # Google Drive folder IDs & asset boundary
├── public/
│   ├── _headers                # Cloudflare Pages response headers
│   └── _redirects              # Cloudflare Pages SPA fallback
└── src/
    ├── core/                   # Types, 14-view ViewCube math, units, i18n, store, URL codec, clock
    ├── primitives3d/           # Technical Illustration materials, TechnicalMesh, SpecPin3D, ports
    ├── components/
    │   ├── viewport/           # Single R3F Canvas, CSS-3D ViewCube, 4-View CAD Sheet exporter
    │   └── studio/             # Header, ControlPanel, MetricsBar, PlaybackBar, SpecInspector, VendorReferencesDrawer
    └── equipment/
        ├── registry.ts         # React.lazy() on-demand 3D equipment registry
        ├── flow-wrapper/       # Slice #1 (HFFS)
        ├── biodigester/        # Slice #2 (Anaerobic CSTR)
        └── case-packer/        # Slice #3 (Top/Side-Load Case Packer)
```
