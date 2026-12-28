# Changelog

All notable changes to `ortoni-report-react` are documented in this file.

## [4.10.1] - 2026-12-12

### Added
- **Interactive Test Steps Timeline (`StepTimeline`)**: Added an offline waterfall timeline view inside the **Steps** tab with a `List` | `Timeline` toggle (persisted in `localStorage`), relative start-offset bars, category/failure color-coding, `Expand all` / `Collapse all` controls, hover tooltips, and click-to-inspect error snippets/locations.
- **Tests Page Triage & Sorting**: Added 1-click borderless status segmented tabs with live counts in `FilterBar`, a sort selector (`Default order`, `Slowest first`, `Fastest first`, `Failed first`) in `TestList`, a `Showing X of Y tests` counter, and automatic file expansion while filters/search are active (restoring previous expand state when cleared).
- **Agent Documentation**: Added `AGENTS.md` with architecture, data injection, verification, and build guardrails.

### Changed
- **Flat, Linear-Style UI Redesign**:
  - Removed outer card borders, heavy gradients, `BorderBeam`, and nested outlines across **Tests**, **Test Details**, **Dashboard** (`MetaCard`, `ErrorAnalysis`), **Glance**, and **Analytics** (`SlowTests`), replacing them with clean horizontal dividers, subtle surface tints, and borderless status indicators.
  - Replaced the Playwright CLI `ReproBar` in **Test Details** with a compact **Open in IDE** dropdown positioned directly next to the test location pill.
  - Removed the `Test Attachments` and `Annotations` section headings in **Test Details** and removed the duplicate category legend from the `StepTimeline` toolbar.

### Fixed
- **Nested Dialog `Escape` Handling**: Pressing `Escape` while a screenshot or video dialog is open now closes only that modal instead of also closing the Test Details sheet.
- **Timeline Duration Overlap**: Widened the duration/status column and constrained the waterfall track width in `StepTimeline` so duration labels never overlap timeline bars.
