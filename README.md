# Figma Assets — figmassets.com

An AI-native component playground and UI library. Discover animated components, tweak them with
schema-generated controls, and export JSON, React, HTML/CSS, Tailwind or a ZIP. Import components
from Claude Code, Figma Make, React, HTML/CSS or JSON.

## Run

```bash
npm install
npm run dev        # http://localhost:3000
npm run build      # production build (runs scripts/gen-sources.mjs first)
npm run lint && npm run typecheck
```

## Architecture

| Area | Where | Notes |
| --- | --- | --- |
| Universal Component Schema (v1.0) | `src/lib/schema.ts` | Zod-validated definition: metadata, source, props/controls, preview, dependencies, export formats, render mode, original source. |
| Built-in registry | `src/lib/registry/definitions.ts` | 27 components across 8 categories — 22 code-backed, 5 declarative. |
| Trusted implementations | `src/showcase/*.tsx`, `src/lib/registry/implementations.tsx` | Self-contained React components, code-split with `next/dynamic`. `scripts/gen-sources.mjs` snapshots their source so React export ships the exact code that renders. |
| Declarative renderer | `src/lib/declarative/` | Renders JSON trees from fixed primitives; `{{prop}}` bindings, whitelisted styles, https-only assets. |
| Control engine | `src/components/playground/ControlsPanel.tsx`, `ControlField.tsx` | Slider, number, colour, toggle, select, segmented, text, textarea, spacing, typography — generated from the schema. |
| Playground | `src/components/playground/` | Three panels: controls · live preview (viewports, resize, backgrounds, fullscreen, replay) · export. |
| Export engine | `src/lib/export/` | JSON, React, HTML/CSS, Tailwind, ZIP. `availableFormats()` only lists exporters that actually work. |
| Import & conversion | `src/lib/import/`, `src/components/create/ImportWizard.tsx` | 7-step wizard; React prop inference, CSS-variable mapping, Figma Make asset detection, security checks. |
| Sandbox | `src/lib/sandbox/srcdoc.ts`, `src/components/library/SandboxFrame.tsx` | Imported code runs only in `sandbox="allow-scripts"` iframes (opaque origin) with a strict CSP. |
| Local persistence | `src/lib/store.ts` | Saved, recent, collections, user components and per-component configs in localStorage. |
| Home 3D hero | `src/components/home/Hero3D.tsx` | React Three Fiber characters extruded from the logo pieces. |

The logo riffs on the familiar design-tool grid; Figma Assets is not affiliated with Figma, Inc.
