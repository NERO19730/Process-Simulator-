# Process-Simulator

Quickly generate interactive 3D process animations for **food/pharmaceutical process and packaging equipment**, highlighted with engineering specifications.

> **Status**: Repository & Google Drive workspace scaffolded. Ready to implement **Phase 0 + Slice #1 (`Horizontal Flow Wrapper`)**.

---

## Documentation

- **Master Plan (v3.0)**: [`docs/plans/feasibility_and_dev_plan_v3.0.md`](docs/plans/feasibility_and_dev_plan_v3.0.md)
- **Google Drive Hub Index**: [`docs/DRIVE_STRUCTURE.md`](docs/DRIVE_STRUCTURE.md)

## MVP Scope & Conventions

- **3D Rendering**: Parametric Three.js / React Three Fiber v9 (WebGL 2), CAD Technical Illustration style (flat matte + crisp `EdgesGeometry` + Exploded View), 14-view interactive ViewCube (6 orthographic faces + 8 isometric corners).
- **Equipment Roadmap**:
  1. **Horizontal Flow Wrapper (HFFS)** — Slice #1 (Vertical Slice)
  2. **Biodigester** — Slice #2
  3. **Case Packer** — Slice #3
- **Localization & Units**: Bilingual `EN` (default) / `ZH`; `Metric` (default) / `Imperial`.
- **Sharing & Hosting**: Stateless frontend with URL snapshot sharing; deployed via **Cloudflare Pages** (`dist/` + `public/_redirects`).

## Repository Structure

```text
Process-Simulator-/
├── .github/workflows/          # CI workflows (tsc + vitest + vite build)
├── docs/
│   ├── plans/                  # Versioned architecture & dev plans
│   └── DRIVE_STRUCTURE.md      # Google Drive folder IDs & asset boundary
├── public/
│   └── _redirects              # Cloudflare Pages SPA fallback
└── src/
    ├── core/                   # Types, ViewCube vectors, units, i18n, store, URL state
    ├── primitives3d/           # Technical Illustration materials & reusable 3D parts
    ├── components/
    │   ├── viewport/           # R3F Canvas, ViewCube, 4-View Sheet exporter
    │   └── studio/             # Controls, metrics, playback, spec inspector
    └── equipment/
        ├── flow-wrapper/       # Slice #1 (HFFS)
        ├── biodigester/        # Slice #2
        └── case-packer/        # Slice #3
```
