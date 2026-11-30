# HomeView Bin Widget — Scriptable + GitHub

A small, centred bin-collection widget managed through GitHub. You install a single Scriptable **Bootstrap.js** once; renderer changes and annual collection-schedule updates happen through GitHub pull requests. Changes to the bootstrap itself still require reinstalling that script.

## Schema and download process

The year-independent [version 1 JSON Schema](schema/calendar.schema.json) defines the PDF parser's output, including explicit dates, fixed service meanings and optional holiday periods. The [data contract](docs/data-contract.md) explains every field, validation commands and the annual PDF workflow. The existing 2026–27 JSON conforms; future dates must come from the next source PDF.

The [GitHub download process](docs/github-updates.md) explains configuration, first run, the current cache/rollback behaviour and the safeguards still needed before relying on it. It separates the one-time bootstrap from the remotely updated renderer and JSON. The current loader performs only basic validation and writes directly to live cache files; repository validation does not make its cache handling production-ready.

## Start with Codex

Open this folder in VS Code and launch `codex` from its integrated terminal. Codex should read the repo-root [`AGENTS.md`](AGENTS.md), which contains the complete project brief, source-calendar caveats, acceptance criteria, known limitations and next steps. The project is a starter: HomeView integration has not yet been tested. Source PDFs are kept outside this repository; the iPhone widget uses JSON only.

## How to install

1. Ensure [robbutcher2001/homeview-widgets](https://github.com/robbutcher2001/homeview-widgets) is **public** before testing downloads. It is currently private; unauthenticated widget downloads will fail until its visibility changes. This calendar needs no credentials.
2. Verify `OWNER`, `REPO` and `REF` in `scriptable/Bootstrap.js` **before installing it**. They are configured for `robbutcher2001/homeview-widgets` on `main`. Change them if using a different repository or branch.
3. Import `scriptable/Bootstrap.js` into Scriptable on your iPhone. Only the bootstrap needs to be installed locally. The first run downloads `scriptable/bin-widget.js` and `data/calendar.json` from GitHub.
4. Add a **small Scriptable widget** to the iPhone Home Screen and select **Bootstrap** as its script. Leave *Widget Parameter* empty: this household's collection day is fixed to **Friday**, with a Thursday-night reminder that says **Put out tomorrow night** on Wednesday and **Put out tonight** on Thursday. Garden waste is included automatically when due.
5. Run the script in the app once to confirm it reads the schedule. Then test the widget on your iPhone. If HomeView is able to display Scriptable widgets, use the same widget there.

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

- The council's colours describe **weekday collection patterns**, not a precise household pickup time. The widget uses this household's confirmed Friday collection day; Thursday night is the normal put-out reminder, not the collection day.
- During **25 December 2026 through 9 January 2027**, the council warns collection days may move 1–3 days later. When today or the next selected Friday is in that window, the widget labels the date **Nominal** and replaces the Thursday reminder with a warning to check council details. It does **not** fabricate exact replacement dates.
- Garden waste is included automatically on blue collection dates for this subscribing household. During its annual break, the widget shows **Garden waste paused** instead of claiming it is due.
- Scriptable asks iOS for an hourly widget refresh. iOS and HomeView determine actual update times. A daily GitHub check is therefore **best effort**, not an exact scheduled background task.
- The widget fetches public GitHub URLs (cloud) for bin data and JavaScript. It does **not** send Scrypted/RTSP images or home-network credentials anywhere. A protected GitHub main branch is recommended, as the widget downloads and executes code from it.
- The loader keeps locally cached code and JSON on the device for offline support; it also keeps the previous code as a basic rollback if a newly downloaded module fails to render.

## Widget output

- Green outline bin icon above the title: **Bins** (a local SF Symbol; no image download).
- Next nominal collection: e.g. **Fri 15 Jan**
- Normal reminder: **Put out tomorrow night** on Wednesday, **Put out tonight** on Thursday, otherwise **Put out Thu night**. Relative wording follows the selected collection, so a skipped Friday cannot prompt putting bins out a week early.
- Green week: **Refuse + recycling** / **Food + paper**
- Blue week: **Food + paper** / **+ Garden waste** (or **Garden waste paused** during the annual break).

Each text line and the icon sit in their own horizontal row with flexible spacers
on both sides; balanced spacers above and below centre the content vertically.
Scriptable ignores `centerAlignText()` for text inside stacks, so per-row spacers
provide horizontal centring. The updated layout still needs an iPhone preview.

## API behavior

- Code URL: `https://raw.githubusercontent.com/robbutcher2001/homeview-widgets/main/scriptable/bin-widget.js`
- Data URL: `https://raw.githubusercontent.com/robbutcher2001/homeview-widgets/main/data/calendar.json`
- Each is checked only when the loader runs and the last successful update was at least 24 hours ago.
- The current JSON includes 261 colour-marked dates (including Saturday 2 and 9 January 2027, excluding 25 December 2026 and 1 January 2027) covering 2026-12-01 through 2027-11-30. It is a transcription of the supplied PDF; validation checks consistency, not source accuracy.
