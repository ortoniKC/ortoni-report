# Ortoni Report - React UI

## About

This workspace builds the single-file HTML report interface (`../dist/index.html`) for Ortoni Report. The Playwright reporter (`../src/`) collects test execution details and injects serialized JSON into the `<script id="__ORTONI_REPORT_DATA__">` tag in `index.html`.

## Scripts (run from repository root)

- `npm run dev:ui` — Start the Vite dev server with `mockdata/noProject.json`
- `npm run build:ui` — Typecheck and build directly into `../dist/index.html`
- `npm run build` — Clean `dist/` and build both the reporter and React UI
- `npm run tsc:ui` — Typecheck the React UI
- `npm run lint:ui` — Lint the React UI
