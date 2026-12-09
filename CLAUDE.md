# CLAUDE.md

Guidance for Claude Code when working in this repository.

## Overview

Brew Comp Scheduler (repo/package name brewcompsched) is a browser-only Vue 3 app (Vite, TypeScript, Pinia) for scheduling
homebrew competition judging. There is no backend. It is deployed as a static site to GitHub Pages.

## Commands

```bash
npm run dev        # dev server on :9000
npm test           # vitest: solver + validation tests (real HiGHS in Node)
npm run typecheck  # vue-tsc --noEmit
npm run build      # dist/
```

## Architecture

- `src/stores/data.ts` holds all data as one `AppData` document (`src/model/types.ts`). It autosaves
  to IndexedDB (debounced deep watch) and saves to / opens from JSON files via `src/storage/fileIO.ts`.
  Pages mutate store objects directly (for example `v-model` on a beer row); there is no API layer.
- Scheduling: `src/scheduling/model.ts` builds a MILP and writes CPLEX LP text; `solve.ts` runs it
  through any `HighsLike` (`highs-js` in `solver.worker.ts`, a fresh instance per solve) and always
  re-checks the result with `validate.ts`. Manual beer moves use the same `validateSchedule`.
- Style preference (`groupByCategory` per competition): soft objective terms only. Grouping solves in two
  stages in `solve.ts` (stage 'groups', then 'colour' warm-started via the highs-js persistent API).
  Never add style rules as hard constraints. Category data: `src/data/aabc.ts`.
- Keep user-facing messages in `precheck`/`diagnose` in sync with tests in `tests/scheduling.test.ts`.
- Offline: `build/offline.ts` (Vite plugin, build only) emits the manifest and icons and writes `dist/sw.js`
  from `build/sw-template.js`, precaching every file in `dist/`. `src/pwa.ts` registers it (production only)
  and shows an update prompt. No PWA dependency; keep `sw-template.js` plain JS.
- Routing uses hash history and Vite `base: './'` so the build works under any GitHub Pages sub-path.

## Front end

- No UI component library. Native elements (table, select, checkbox, `<dialog>`) plus a few components in
  `src/components/`; one stylesheet, `src/css/app.css`.
- Design rule (Tufte): every mark shows state or data. No cards, shadows, icons or decorative colour. Colour only for
  beer colour (`src/data/srm.ts`, BJCP SRM ranges; styles without a fixed colour get no swatch), clickable/selected
  (accent), warnings and problems. Problems appear inline (`ProblemPanel`), not in pop-ups; transient messages go to the
  header status line (`composables/status.ts`). Confirmations use `composables/confirm.ts`.
- Each page starts with a one-line summary of the state in numbers; keep it accurate when adding features.

## Data format

`AppData` has `format: "brewcompsched"` and `version: 1`. If the shape changes, bump `DATA_VERSION`
and teach `src/model/validateData.ts` to upgrade older files, since users keep saved files.
