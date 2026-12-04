# HomeView Bin Widget — Scriptable + GitHub

A small, centred widget showing which bins to put out on Thursday night, managed through GitHub. You install a single Scriptable **Bootstrap.js** once; renderer changes and annual collection-schedule updates happen through GitHub pull requests. Changes to the bootstrap itself still require reinstalling that script.

The repository now has separate source folders for **bins**, **packages**,
**trains** and **drying**. Only bins are implemented and active in this structural
migration. The current countdown and standalone bin layout remain in place;
Thursday-only bin rows, package takeover and the other live features come next.

Bootstrap downloads a small manifest and the plain JavaScript modules under
`src/` directly from GitHub. **No build, bundler, npm installation or generated
artifacts are needed.** Adding a module means adding its path to the manifest.
Code and calendar files are fetched from one pinned commit and cached together.

**Migration:** replace the installed Bootstrap once with this module-aware
version. Future feature/UI and calendar changes download automatically. The older
single-file renderer remains at its existing URL for devices not yet migrated.

## Schema and download process

The year-independent [version 1 JSON Schema](schema/calendar.schema.json) defines the PDF parser's output, including explicit dates, fixed service meanings and optional holiday periods. The [data contract](docs/data-contract.md) explains every field, validation commands and the annual PDF workflow. The existing 2026–27 JSON conforms; future dates must come from the next source PDF.

The [GitHub download process](docs/github-updates.md) explains configuration, first run, the current cache/rollback behaviour and the safeguards still needed before relying on it. It separates the one-time bootstrap from the remotely updated renderer and JSON. The module loader stages and renders a complete source release before promoting its cache pointer. Its calendar checks are basic; repository validation and an iPhone test are still required.

## Start with Codex

Open this folder in VS Code and launch `codex` from its integrated terminal. Codex should read the repo-root [`AGENTS.md`](AGENTS.md), which contains the complete project brief, source-calendar caveats, acceptance criteria, known limitations and next steps. The project is a starter: HomeView integration has not yet been tested. Source PDFs are kept outside this repository; the iPhone widget uses JSON only.

## How to install

1. Use the public [robbutcher2001/homeview-widgets](https://github.com/robbutcher2001/homeview-widgets) repository. Downloads need no credentials; keep any fork used by this loader public too.
2. Verify `OWNER`, `REPO` and `REF` in `scriptable/Bootstrap.js` **before installing it**. They are configured for `robbutcher2001/homeview-widgets` on `main`. Change them if using a different repository or branch.
3. Import `scriptable/Bootstrap.js` into Scriptable on your iPhone. Only the bootstrap needs to be installed locally. The first run fetches the source manifest, its JavaScript modules and `data/calendar.json` from a single GitHub commit.
4. Add a **small Scriptable widget** to the iPhone Home Screen and select **Bootstrap** as its script. Leave *Widget Parameter* empty. The widget counts down to Thursday night: **in 6 days** on Friday down to **in 2 days** on Tuesday, then **Tomorrow night** on Wednesday and **Tonight** on Thursday. Garden waste is included automatically when due.
5. Run the script inside the Scriptable app while online to download the latest files immediately and preview the widget. Later app runs also force an update check. Then test the widget on your iPhone. If HomeView is able to display Scriptable widgets, use the same widget there.

No weekday or garden-subscription setup is needed. Any old Widget Parameter is ignored by the current renderer. Older single-file bootstraps keep using their legacy renderer. Install this module-aware Bootstrap once to receive updates from `src/`; later source updates need no reinstallation.

## Repo layout

```
AGENTS.md                        full project brief for Codex
scriptable/Bootstrap.js          one-time installed loader (verify GitHub settings first)
scriptable/widget-manifest.json  paths of all downloaded source modules and calendar
scriptable/bin-widget.js         legacy hand-written renderer for older bootstraps
src/app.js                      source entry point, currently delegates to bins
src/features/bins/              pure calendar model and Scriptable renderer
src/features/packages/          reserved package feature folder
src/features/trains/            reserved train feature folder
src/features/drying/            reserved drying feature folder
src/shared/                     shared calendar-day helpers
src/ui/                         shared layout and colour palette
pi/README.md                    future Pi service boundary; no server yet
schema/calendar.schema.json     stable versioned calendar schema
schema/widget-manifest.schema.json  source manifest contract
scripts/validate_schedule.py    schema + semantic checks (all weekdays present)
scripts/check_javascript.cjs    syntax checks without executing Scriptable source
tests/test_validate_schedule.py contract and validator regression tests
tests/bin-widget.test.cjs       renderer behaviour checks with Scriptable mocks
tests/bootstrap.test.cjs        manual refresh, daily checks and offline cache tests
tests/bin-model.test.cjs        calendar model runs without Scriptable UI globals
docs/architecture.md            direct-source loading and future feature migration
docs/data-contract.md           schema meaning and parser validation
docs/github-updates.md          download process and loader limitations
.github/workflows/validate-schedule.yml    PR checks
data/calendar.json            latest council Calendar B schedule
```

## Editing widget source

Edit the modules under `src/` directly. Use Scriptable's `importModule()` with
literal relative paths and `module.exports`; there is no compilation step.
When adding/removing a module, update `scriptable/widget-manifest.json` too.
Commit source and manifest changes together. Existing CI only validates and tests;
it does not build or publish generated files.

Development checks use Node.js 22+ with its standard library only:

```sh
node scripts/check_javascript.cjs
TZ=Europe/London node --test tests/*.test.cjs
```

The source/manifest check catches syntax errors, omitted modules and imports that
escape or are absent from the declared source tree. See
[architecture and migration](docs/architecture.md).

## Updating the collection dates next year

1. Retrieve the next **Calendar B** PDF from Reigate & Banstead Council; note the start/end coverage and the coloured weekday types.
2. Open a PR changing only `data/calendar.json`: update `valid_from`, `valid_through`, `coloured_dates`, the `schedule_exceptions` (`no_collection` and `weekend_collection`), and any break/delay periods. Keep `schema_version: 1` and the existing schema properties.
3. GitHub Actions verifies the schema, expected date coverage and exception periods, then runs contract tests, renderer checks and JavaScript syntax checks. This catches missing dates and invalid colours, but **does not verify correctness against the council PDF** — visually review the PR before merging. Use `python scripts/validate_schedule.py /path/to/candidate.json` to validate a parser result before replacing the production file; see the [local setup commands](docs/data-contract.md#validation).
4. Merge the PR into `main`. The next Scriptable execution after the daily cache expires fetches the new data. If offline, the last valid schedule stays cached.

## Important limitations

- The council's colours describe **weekday collection patterns**, not a precise household pickup time. Internally, the widget still selects this household's confirmed Friday calendar entries and derives the preceding Thursday night. It does not display a Friday date or relabel the source data as Thursday collections. Thursday counts until the end of the local day; Friday advances to the following put-out week.
- During **25 December 2026 through 9 January 2027**, the council warns collection days may move 1–3 days later. When today or the selected Friday is in that window, the widget replaces the normal reminder with a warning to check council details. It does **not** display an assumed holiday pickup or put-out date.
- Garden waste is included automatically on blue collection dates for this subscribing household. During its annual break, the widget shows **Garden waste paused** instead of claiming it is due.
- Scriptable asks iOS for an hourly widget refresh. iOS and HomeView determine actual update times. A daily GitHub check is therefore **best effort**, not an exact scheduled background task.
- The widget fetches public GitHub URLs (cloud) for bin data and JavaScript. It does **not** send Scrypted/RTSP images or home-network credentials anywhere. A protected GitHub main branch is recommended, as the widget downloads and executes code from it.
- The loader caches whole source/calendar releases and retains active/previous pointers. Failed candidate downloads or renders do not replace the working release. Legacy single-file caches remain available during migration.

## Widget output

- Green outline bin icon above the title: **Bins** (a local SF Symbol; no image download).
- Main line: **in X days** (lowercase **in**) until the day before the selected Thursday, then **Tomorrow night**, then **Tonight**. No separate collection-date row. The countdown uses local calendar days and the selected explicit collection, so a skipped Friday cannot prompt putting bins out a week early.
- Green week: **Refuse + recycling** / **Food + paper**, both in green.
- Blue week: **Food + paper** / **+ Garden waste**, both in green (or **Garden waste paused** in amber during the annual break).

Normal service lines use green (`#9BD09A`). Garden pauses, holiday warnings and
unavailable-data/setup messages use amber (`#FFCA72`), with explicit wording and
emphasis. The heading, **in X days** and **Tomorrow night** stay white;
**Tonight** uses warm red (`#FF5C5C`) against the navy background. Holiday
warnings take priority and remain amber.

Each text line and the icon sit in their own horizontal row with flexible spacers
on both sides; balanced spacers above and below centre the content vertically.
Scriptable ignores `centerAlignText()` for text inside stacks, so per-row spacers
provide horizontal centring. The updated layout still needs an iPhone preview.

## API behavior

- Commit lookup: `https://api.github.com/repos/robbutcher2001/homeview-widgets/commits/main` (public metadata, no token).
- Manifest: `scriptable/widget-manifest.json`; source modules and `data/calendar.json` are downloaded from raw GitHub URLs pinned to that commit.
- An unchanged commit only needs the metadata request; there is no per-file download on that check.
- Home Screen widget executions check GitHub when the last successful check was at least 24 hours ago. Running Bootstrap inside Scriptable forces an immediate check, with cached files still used if the request fails.
- The current JSON includes 261 colour-marked dates (including Saturday 2 and 9 January 2027, excluding 25 December 2026 and 1 January 2027) covering 2026-12-01 through 2027-11-30. It is a transcription of the supplied PDF; validation checks consistency, not source accuracy.

## Seeing an older widget after an update

Run the module-aware Bootstrap inside Scriptable while online to force an update.
Home Screen executions normally wait until the successful check is 24 hours old.
If your installed Bootstrap predates module support, replace it once with the
current `scriptable/Bootstrap.js`. Older loaders download only the legacy renderer.

Failed updates keep the prior release; inspect Scriptable's console for the
underlying error. First-run failures show **Download failed / Run in Scriptable
online**. GitHub API rate limits or an unreachable raw endpoint can prevent a
check without erasing the last usable cache.
