# HomeView Bin Widget — Scriptable + GitHub

A small, centred widget showing which bins to put out on Thursday night, managed through GitHub. You install a single Scriptable **Bootstrap.js** once; renderer changes and annual collection-schedule updates happen through GitHub pull requests. Changes to the bootstrap itself still require reinstalling that script.

## Schema and download process

The year-independent [version 1 JSON Schema](schema/calendar.schema.json) defines the PDF parser's output, including explicit dates, fixed service meanings and optional holiday periods. The [data contract](docs/data-contract.md) explains every field, validation commands and the annual PDF workflow. The existing 2026–27 JSON conforms; future dates must come from the next source PDF.

The [GitHub download process](docs/github-updates.md) explains configuration, first run, the current cache/rollback behaviour and the safeguards still needed before relying on it. It separates the one-time bootstrap from the remotely updated renderer and JSON. The current loader performs only basic validation and writes directly to live cache files; repository validation does not make its cache handling production-ready.

## Start with Codex

Open this folder in VS Code and launch `codex` from its integrated terminal. Codex should read the repo-root [`AGENTS.md`](AGENTS.md), which contains the complete project brief, source-calendar caveats, acceptance criteria, known limitations and next steps. The project is a starter: HomeView integration has not yet been tested. Source PDFs are kept outside this repository; the iPhone widget uses JSON only.

## How to install

1. Use the public [robbutcher2001/homeview-widgets](https://github.com/robbutcher2001/homeview-widgets) repository. Downloads need no credentials; keep any fork used by this loader public too.
2. Verify `OWNER`, `REPO` and `REF` in `scriptable/Bootstrap.js` **before installing it**. They are configured for `robbutcher2001/homeview-widgets` on `main`. Change them if using a different repository or branch.
3. Import `scriptable/Bootstrap.js` into Scriptable on your iPhone. Only the bootstrap needs to be installed locally. The first run downloads `scriptable/bin-widget.js` and `data/calendar.json` from GitHub.
4. Add a **small Scriptable widget** to the iPhone Home Screen and select **Bootstrap** as its script. Leave *Widget Parameter* empty. The widget counts down to Thursday night: **in 6 days** on Friday down to **in 2 days** on Tuesday, then **Tomorrow night** on Wednesday and **Tonight** on Thursday. Garden waste is included automatically when due.
5. Run the script inside the Scriptable app while online to download the latest files immediately and preview the widget. Later app runs also force an update check. Then test the widget on your iPhone. If HomeView is able to display Scriptable widgets, use the same widget there.

No weekday or garden-subscription setup is needed. Any old Widget Parameter is ignored by the current renderer. An older installed bootstrap can still load this renderer; normal renderer updates do not need a fresh bootstrap installation.

## Repo layout

```
AGENTS.md                        full project brief for Codex
scriptable/Bootstrap.js          one-time installed loader (verify GitHub settings first)
scriptable/bin-widget.js         GitHub-hosted widget UI code
schema/calendar.schema.json     stable versioned JSON schema
scripts/validate_schedule.py    schema + semantic checks (all weekdays present)
scripts/check_javascript.cjs    syntax checks without executing Scriptable source
tests/test_validate_schedule.py contract and validator regression tests
tests/bin-widget.test.cjs       renderer behaviour checks with Scriptable mocks
tests/bootstrap.test.cjs        manual refresh, daily checks and offline cache tests
docs/data-contract.md           schema meaning and parser validation
docs/github-updates.md          download process and loader limitations
.github/workflows/validate-schedule.yml    PR checks
data/calendar.json            latest council Calendar B schedule
```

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
- The loader keeps locally cached code and JSON on the device for offline support; it also keeps the previous code as a basic rollback if a newly downloaded module fails to render.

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

- Code URL: `https://raw.githubusercontent.com/robbutcher2001/homeview-widgets/main/scriptable/bin-widget.js`
- Data URL: `https://raw.githubusercontent.com/robbutcher2001/homeview-widgets/main/data/calendar.json`
- Home Screen widget executions check each resource when its last successful check was at least 24 hours ago. Running Bootstrap inside the Scriptable app forces an immediate check of both resources, with cached files still used if the request fails.
- The current JSON includes 261 colour-marked dates (including Saturday 2 and 9 January 2027, excluding 25 December 2026 and 1 January 2027) covering 2026-12-01 through 2027-11-30. It is a transcription of the supplied PDF; validation checks consistency, not source accuracy.

## Seeing an older widget after an update

An old **Set day** prompt or a separate collection-date row means an earlier
renderer is still being displayed. The current renderer focuses on Thursday
night, uses Friday's pattern internally and needs no parameter.
Normal Home Screen executions can keep the cached renderer until a daily check is
due. Run Bootstrap inside the Scriptable app while online to force a check.

If the installed bootstrap predates manual refresh support, replace its contents
once with the current `scriptable/Bootstrap.js`, then run it in the app. Older
bootstraps apply the daily limit even to app runs. Clearing the widget parameter or
repeatedly running those older scripts does not bypass their daily cache. If a
forced check fails, it keeps the cache; check Scriptable's console for the error.
