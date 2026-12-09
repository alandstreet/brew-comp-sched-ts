# Brew Comp Scheduler

**▶ Open the app: [alandstreet.github.io/brew-comp-sched-ts](https://alandstreet.github.io/brew-comp-sched-ts/)**

Schedules judges and beers onto tables for homebrew competitions. It runs entirely in the
browser: there is no server or database to install.

- **Multiple competitions**, each with its own officials, beers, settings and schedule.
- **Automatic scheduling** with the [HiGHS](https://highs.dev) optimisation solver, compiled
  to WebAssembly and run in a Web Worker so the page stays responsive.
- **Manual adjustments**: move a beer to another table on the Beers page; the move is checked
  against the same rules as the solver.
- **Your data stays local.** It is saved automatically in the browser (IndexedDB). Use
  **Save** to keep a copy as a `.json` file, or to move data between computers, and **Open**
  to restore it.

This is a browser-only rewrite of the original Kotlin/Quarkus + Postgres + OR-Tools version.

## Using it offline

After one visit with an internet connection, the app works with no internet at all: the page,
the solver and your data are all kept on the device. To get an app icon and its own window,
install it:

- **Chrome / Edge (Windows, Mac, Android):** the install icon in the address bar, or the menu →
  *Install Brew Comp Scheduler*.
- **Safari (Mac):** *File → Add to Dock*. **iPhone / iPad:** *Share → Add to Home Screen*.

When a new version is published, the app downloads it in the background and shows *A new
version is available*; choose **Reload** to switch. Your data is kept.

Data is stored per browser and per device. Before a competition at a venue without internet,
open the app on the laptop you will use (or **Open** a saved file there) while still online.

## Scheduling rules

1. Every beer is judged at exactly one table.
2. Each table has exactly 2 judges; spare judges sit out.
3. A table has between 1 and *max beers per table* beers (default 6, set per competition).
4. Judges never judge a beer they brewed.
5. Beer counts across tables differ by no more than the *table beer spread* (default 2).
6. Preferably one BJCP judge per table (optimised, not required).

**AABC Categories** (checkbox next to Reschedule, saved per competition) sets the style
preference. Like the BJCP preference it never makes a schedule impossible; it only chooses
between valid schedules.

- **Ticked:** keep each [AABC 2025 category](https://aabc.asn.au/docs/AABC2025CategoriesandStyleslist.pdf)
  on one table where possible. When categories must share a table, mix those closest in
  colour/strength. The success message lists any categories that had to be split.
- **Unticked:** give each table a range of styles (avoid repeating a category at one table).

Grouping is solved in two stages: first the judge balance and fewest category splits (solved
to optimality), then up to 6 seconds improving the colour/strength mix from that starting
point. BJCP styles map to AABC categories in `src/data/aabc.ts`, which also holds the
colour/strength scale (1–10) per category; adjust it there. Local styles X1–X4 are not in the
AABC list and are placed by closest style (noted in that file).

The model uses as few tables as the beers need. Only people listed as **officials** of a
competition and marked as **judges** are seated. If no schedule is possible, the app lists
likely causes (for example a judge who brewed too many of the entries).

## Development

Requires Node 20 or later.

```bash
npm install
npm run dev        # http://localhost:9000
npm test           # solver and validation tests (runs HiGHS in Node)
npm run typecheck  # vue-tsc
npm run build      # static site in dist/
```

### Layout

```
src/
  scheduling/
    model.ts          MILP model (port of the OR-Tools CP-SAT model), LP writer, diagnostics
    solve.ts          precheck → build → solve → extract → validate
    validate.ts       rule checks for manual edits and solver results
    solver.worker.ts  loads highs-js (WASM) in a Web Worker
    client.ts         promise API for the worker
  stores/data.ts      Pinia store: all app data, IndexedDB autosave, file save/open
  pwa.ts              registers the service worker and offers updates
  storage/            IndexedDB and file save/open (File System Access API with download fallback)
  model/              data types, file parsing, demo data
  pages/              Entries, Schedule, People, Competitions
  components/         header, style picker, competition dialog, inline problem panel
  css/app.css         the only stylesheet (no UI component library)
tests/                vitest suite (ported from SchedulingServiceTest plus new cases)
scripts/              one-off export from the old Postgres database
build/offline.ts      Vite plugin: web app manifest, icons, and dist/sw.js (offline cache of the build)
```

## Deploying to GitHub Pages

1. Push this project to a public GitHub repository, on the `main` branch.
2. In the repository, open **Settings → Pages** and set **Source** to **GitHub Actions**.
3. Each push to `main` runs `.github/workflows/deploy.yml`, which tests, builds and publishes
   `dist/`. The site appears at `https://<user>.github.io/<repo>/`.

The build uses relative paths and hash URLs (`/#/beers`), so it works under any repository
name without extra configuration. Commit `package-lock.json` after your first `npm install`
so CI builds are reproducible.

## Moving data from the old Postgres version

```bash
psql -At -h localhost -U postgres -d brewcompsched \
  -f scripts/export-from-postgres.sql > brewcompsched.json
```

Then click **Open** in the app and choose `brewcompsched.json`. If the old database runs in
Docker, pipe the script in with `docker exec -i <container> psql -At -U postgres -d brewcompsched < scripts/export-from-postgres.sql`.

## Data file format

A single JSON document:

```json
{
  "format": "brewcompsched",
  "version": 1,
  "people":       [{ "personId", "name", "isJudge", "isBjcp" }],
  "competitions": [{ "competitionId", "name", "competitionDate", "location",
                     "maxBeersPerTable", "tableBeerSpread", "officialIds": [] }],
  "beers":        [{ "beerId", "competitionId", "name", "brewerId", "bjcpClass",
                     "number", "received", "score", "tableId" }],
  "tables":       [{ "tableId", "competitionId", "name", "judgeIds": [] }]
}
```

People are shared across competitions; everything else belongs to one competition.

## Browser notes

- In Chrome and Edge, **Save** writes back to the file you opened or last saved, and
  **Save as…** picks a new file. Firefox and Safari download a new copy on each save.
- Browser storage is per browser and per device, and can be cleared by the browser (Safari
  may remove it after a period without visits). Save to a file for anything you want to keep.

## License

[MIT](LICENSE). The bundled [HiGHS](https://highs.dev) solver (via
[highs-js](https://github.com/lovasoa/highs-js)) is also MIT-licensed.
