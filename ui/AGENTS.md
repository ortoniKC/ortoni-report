# AGENTS.md

Guidance for coding agents working in `ortoni-report-react` — the React UI for [Ortoni Report](https://github.com/ortoniKC/ortoni-report), compiled into a single self-contained `dist/index.html` via `vite-plugin-singlefile`.

## Tech Stack & Tooling

- **Framework**: React 19, TypeScript (`~5.8.3`), Vite 7 (`vite-plugin-singlefile`)
- **Routing**: `react-router-dom` (`HashRouter` — required for `file://` and static report hosting)
- **Styling & UI**: Tailwind CSS v4 (`@tailwindcss/vite`), shadcn/ui (`new-york` style, `lucide-react` icons, configured in `components.json`), Radix UI primitives, `framer-motion` / `motion`
- **Data & Visualization**: Recharts, `@tanstack/react-virtual` (virtualized test list), `react-markdown` + `remark-gfm`
- **Linting**: ESLint 9 (`eslint.config.js` with `typescript-eslint`, `react-hooks`, `react-refresh`)

## Commands & Build Guardrails

- **Local dev (mock data)**: `npm run dev:ui` from repo root (sets `VITE_DEBUG=true` and loads `mockdata/noProject.json`)
- **Typecheck**: `npm run tsc:ui` (or `npx tsc -b` inside `ui/`)
- **Tests**: `npm run test:ui` (or `npm test` inside `ui/`)
- **Lint**: `npm run lint:ui`
- **Build**: `npm run build:ui` (runs `tsc -b && vite build`, emitting directly to `../dist/index.html` with `emptyOutDir: false`)

### Required Verification

After making code changes:
1. Run `npm run tsc:ui`
2. Run `npm run test:ui`
3. Run `npm run build:ui`
4. For UI changes, visually verify in the browser using `npm run dev:ui` or a generated report.

## Architecture & Directory Map

```text
src/
├── main.tsx                     # Entrypoint: loads mock data (VITE_DEBUG=true) or parses #__ORTONI_REPORT_DATA__
├── App.tsx                      # ReportProvider, ThemeProvider, HashRouter routes (/dashboard, /tests, /glance, /analytics, /screenshots)
├── hooks/
│   ├── use-report-context.tsx   # ReportProvider & useReport() hook
│   ├── theme-provider.tsx       # Dark/light theme state (defaultTheme="dark", storageKey="ortoni-theme")
│   ├── toggle-theme.tsx
│   └── use-mobile.ts
├── lib/
│   ├── types/OrtoniReportData.ts # Core report JSON contract (ReportResponse, OrtoniReportData, TestResultItem, etc.)
│   ├── error-utils.ts           # Error normalization & similarity grouping helpers
│   ├── repro-utils.ts           # Playwright CLI reproduction command helpers
│   └── utils.ts                 # cn() and shared utilities
└── components/
    ├── ui/                      # Clean shadcn/ui primitives — do not mix feature logic here
    ├── appui/                   # Feature UI: home/, testdetails/, analytics/, glance/, screenshots/, common/
    ├── charts/                  # Recharts visualizations (overallExecutionChart, reliabilityHeatmap, etc.)
    └── mvpblocks/               # Layout/grid blocks (masonry-grid-1.tsx)
```

## Data Injection & Runtime Model

- **Production mode** (`VITE_DEBUG !== "true"`): `index.html` contains `<script id="__ORTONI_REPORT_DATA__" type="application/json">__ORTONI_TEST_REPORTDATA__</script>`. `ortoni-report` replaces `__ORTONI_TEST_REPORTDATA__` with serialized `ReportResponse` JSON, which `src/main.tsx` parses at startup.
- **Debug mode** (`VITE_DEBUG=true`): `src/main.tsx` loads `mockdata/noproject.json` (on-disk `mockdata/noProject.json`).
- **Build behavior**: `vite.config.ts` uses `vite-plugin-singlefile`, `terser` minification, and `esbuild: { drop: ["console", "debugger"] }` (production builds strip `console.*` and `debugger`).
- **Path alias**: `@/` maps to `./src/`.

## Conventions & Guardrails

- **UI primitives vs. feature code**: Keep `src/components/ui/*` as clean shadcn/ui primitives. Put all feature components, dialogs, and domain logic in `src/components/appui/*` (and chart components in `src/components/charts/*`).
- **Adding shadcn components**: Follow `components.json` (`new-york` style, CSS variables in `src/index.css`, `lucide-react` icons).
- **Roadmaps & backlog**: Check `todo.md` for planned enhancements and existing feature status before proposing or implementing new capabilities.
