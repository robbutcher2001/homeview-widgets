# AGENTS.md — HomeView Widgets (Codex project handover)

## Temporary branch override: layout preview

On `feat/layout-preview`, the user authorized a static crowded-layout experiment
and publishing that branch for iPhone testing. `src/app.js` renders fictional
calendar/train content above a divider and bins (default), packages or drying
below it via `src/ui/layout-preview.js`. Each feature has a leading SF Symbol;
the upper/lower sections are allocated 96/48 points (2:1), excluding the divider
and outer margins. This approximates the requested 66%/33% split for a small
widget; compact lower text and device fit still need iPhone review.
No live provider or saved setting is accessed by this preview.
`src/live.js` retains the previous live composition;
feature tests continue targeting it. Main behaviour described below is unchanged
on `main`. See `docs/layout-preview.md` for branch switching and shared-cache
limitations. This is a draft, not implementation of the final display policy.
`docs/design.md` records the working design for later real implementation:
calendar/train always above the divider, lower-section package/bin/drying
priority, leading icons with a 10-point gap, and two-line train time/route/status.
Icons stay beside text, vertically centred against the whole block; horizontally
centre the complete group and use a consistent, centred icon column.
Keep route codes private and merge the layout deliberately without replacing
the live entry point with fictional mockups.

Read this file and `README.md` before editing the repository. This is the project brief, including decisions from the original ChatGPT discussion. The files in this repository are a **starter implementation**, not a production-hardened or HomeView-tested release. Inspect the actual source before making claims about what already works.

## 1. Goal and user experience

Build one low-maintenance **Scriptable iOS Home Screen widget** for timely household information: bins, package alerts, trains to London, outdoor washing advice and calendar events. It is intended for one small, square third-party widget slot on an **Apple HomeView standard Modular face** in the kitchen. Bins, a direct NRE train test and a temporary next-calendar-event row are implemented; packages and drying remain planned. The user must not need to paste revised feature JavaScript or new calendars into Scriptable every year. Updating the council schedule should be a GitHub PR to data files, validated by CI; merging it should cause the widget to adopt the new dates at its next successful update check.

The user is technically experienced and develops in an IDE using **Codex CLI**. Priorities: a small reliable UI, accuracy, a well-defined JSON contract, straightforward maintenance, privacy, and graceful offline behavior. Do not turn this into a large server, account-based app, or cloud backend; GitHub's public raw files are sufficient for distribution.

The user has approved evolving this into **one dynamic widget with five isolated
features**: bins, packages, trains, drying and calendar events. The current prototype adds a live
privately configured train row above the existing bin countdown, without the bin
title/icon, plus a temporary next-event row from one on-device event
calendar. Packages and drying have reserved folders only.
The future display policy is package-only when detected; otherwise a train row always (live updates 06:00–22:00),
drying in daytime and bins on Thursdays. Calendar events are a fifth desired
item, requested on 9 December 2026. Their final priority/visibility and the old
three-item maximum must be reconsidered; the current extra row is a test, not
the final design. The package priority policy is not active yet. A future household-local Pi
service is planned, not implemented. See `docs/architecture.md` for boundaries.

## 2. Product requirements

### Current bin display

- Fit a **small square iOS Home Screen widget** (and, if compatible, the same size on HomeView's standard Modular face).
- For the train test, show the train row above the Thursday-night put-out reminder and service summary. Omit the old **Bins** title and icon. Omit the separate Friday collection-date row. The countdown displays **Bins in X days** with lowercase **in** (normally 6 on Friday down to 2 on Tuesday), **Tomorrow night** on the Wednesday before the selected Friday, then **Tonight** on Thursday. Calculate calendar-day differences from local date components, not elapsed hours across DST changes. Missing Friday entries must not trigger an early reminder. Replace normal reminders with a council-check warning during holiday disruption; display no guessed holiday date.
- Centre the content block vertically and horizontally; use balanced flexible spacers. Each displayed text line must have its own horizontal row with flexible spacers before and after. Scriptable's `centerAlignText()` has no effect inside stacks. The user observed left-aligned text in the earlier iPhone rendering; visually verify this corrected layout on a device.
- The test uses 12 points below the train row, 10 points before the bin service lines and 10 points before the calendar row. There is no heading or update footer. The calendar item wraps to at most two lines.
- Keep the visual design simple: dark navy background (currently `#192536`), white heading/reminders except **Tonight** in warm red (`#FF5C5C`), green service text and amber warnings, no lengthy text overflowing the square. Make the actual bin names clear; colour alone is insufficient. Holiday warnings take priority over the red Tonight reminder.
- Display normal services in green (`#9BD09A`), including **Food + paper** and garden waste. Use amber (`#FFCA72`) for **Garden waste paused**, holiday warnings and unavailable-calendar/setup messages. Keep warnings explicit in wording and bold where appropriate. Use no orange or blue-grey text. UI colours do not change the source calendar's green/blue pattern meanings.
- The bin icon and title are removed in the active train test. The legacy single-file renderer retains them for older bootstraps.
- Show an actionable fallback when the schedule is unavailable/expired or the current date is beyond its covered period. **Never invent future pickup dates by extrapolating the alternation.**
- In an exceptional holiday window, show an obvious warning rather than confidently claiming a precise pickup date that the council PDF does not specify.
- Normal runs have no progress logging, persistent diagnostic reports or update-time footer. Keep normal failure warnings and actionable unavailable/setup messages.

### Collection semantics

- Source: **Reigate & Banstead Borough Council, “2027 Recycling and refuse collection dates Calendar B”**, one-page PDF supplied by the user. The colours in the PDF indicate a **collection pattern for every weekday**, not the resident's personal collection weekday. Household configuration belongs in the renderer, separately from this data.
- The schedule covers **2026-12-01 through 2027-11-30**. `data/calendar.json` is an initial transcription of the PDF; **verify against the PDF rather than presuming the transcription is infallible**. Source PDFs are kept outside the repository at the user's request. Obtain the source separately for visual audits; provenance is recorded in `docs/data-contract.md`. The PDF is not needed at runtime.
- **Green/light green:** `refuse`, `recycling`, `food`, `paper`.
- **Blue:** `food`, `paper`, plus `garden_waste_paid_members_only`. The user has confirmed this household subscribes: include garden waste automatically when due, with no subscription flag. During the annual suspension, show **Garden waste paused** rather than listing it as due. Preserve the source service identifier in JSON.
- The user has confirmed **Friday collection, bins out Thursday night**, and wants the UI to focus only on Thursday night. Keep Friday (`getDay() === 5`) for internal calendar selection and derive its preceding Thursday. Bins need no Widget Parameter; ignore old weekday/subscription parameters for bin selection. Trains use a separate private route parameter. Select Friday colour entries, not Thursday entries. Do not infer exact holiday replacement dates from this normal routine.
- Use the explicit `coloured_dates` entries rather than calculating alternating weeks from a formula; council calendars can include exceptions.
- Be careful with local UK dates and year/month boundaries: parse `YYYY-MM-DD` as a local calendar day (use a noon local time if needed), not as UTC midnight that might shift a date. Thursday put-out dates count until the end of that local day; Friday advances to the next put-out week.
- Explicit exceptional-period notes from the 2027 PDF:
  - **25 December 2026–9 January 2027:** collections may run **1–3 days later**; do not guess individual household replacement dates.
  - Collection crews work **Saturday 2 and Saturday 9 January 2027**.
  - **Normal collections resume Monday 11 January 2027**.
  - Garden waste takes its annual two-week break beginning **25 December 2026**, resumes **Saturday 9 January 2027**.
  - Other bank holidays do not change collections according to this PDF, except Christmas Day and New Year's Day. Do not assume the same rule applies to future calendar years.
- Preserve any explicitly printed exception dates and notes in the data, and **do not conflate a colour-marked date with an assured household pickup date** during holiday disruption.

## 3. Architecture and update flow

This repository intentionally uses **Scriptable + GitHub**, not a server-side widget backend.

1. `scriptable/Bootstrap.js` is installed **once** as a Scriptable script on the iPhone. This is the only locally maintained entry point.
2. It resolves the public GitHub ref to a commit SHA, downloads `scriptable/widget-manifest.json` and its declared `src/` modules plus `data/calendar.json` at that revision, and stages them using Scriptable `FileManager.local()`. There is no build step, package manager or generated artifact. The user explicitly rejects bundling or a local/CI build workflow.
3. Background widget executions check GitHub **at most once per ~24 hours** after a successful check; failed checks may retry later. Running inside Scriptable (`config.runsInApp`) forces a check. An unchanged commit only refreshes the check timestamp. Distinguish source-update cadence from visual refresh cadence. Older single-file bootstraps need a one-time replacement to adopt module loading; subsequent source/calendar edits need no reinstall.
4. When offline or GitHub is unreachable, continue rendering from previously validated local files. On a first run without a valid cache, show a clear setup/download error instead of a blank widget.
5. The downloaded `src/app.js` exports an async `render({ schedule })` returning a ListWidget. Bootstrap evaluates trusted modules using synchronous `Function` wrappers in its own JavaScript context, injecting a manifest-scoped `importModule` function and caching exports once per module/release/run. Source still uses literal relative imports and `module.exports`, with no transformation, build or generated artifact. Native recursive imports stopped the observed Home Screen run; only legacy single-file fallback still uses the native importer. Keep `scriptable/bin-widget.js` as legacy hand-written source for older installed bootstraps; it is not a generated artifact.
6. The active train/bin app requests a refresh every **15 minutes during 06:00–22:00 local phone time**, stopping at the closing boundary. Train lookups are allowed from 06:00 inclusive until 22:00 exclusive, including manual app runs. Overnight the row says **Train updates from 06:00**, with no NRE request or cached departure display. Overnight refresh requests target midnight for bin-day rollover, then 06:00; construct local calendar times to handle DST. The next execution after 06:00 can request fresh data. NRE responses, including failures, have a separate 15-minute cache shared across source releases. The calendar item may request an earlier refresh at its event start/end, including overnight, without enabling an overnight NRE request. GitHub source checks remain daily. Refresh/provider intervals for packages and weather remain to be designed. HomeView and iOS decide actual execution times, so **neither 15-minute widget refreshes nor daily GitHub checks can be guaranteed to run on schedule**. Avoid promising precise refresh timing or building essential logic around sub-minute updates.
7. Publishing new calendar dates should require: update the JSON in a branch, open a PR, pass schema/semantic tests, human-check the council PDF, then merge to the default branch. No manual change on the iPhone.
8. Edit widget source under `src/` and add/remove paths in `scriptable/widget-manifest.json` when modules change. Commit source and manifest together. Existing CI checks syntax, dependency coverage and behaviour only; it does not build or publish files. After merging, a successful update downloads the complete source/calendar release.
9. The loader validates paths, basic data shape and declared imports, then imports and renders a staged candidate before promotion. It saves a previous working release pointer before replacing the active pointer. Device moves rejected existing destinations: valid pointers now rotate to `.backup` before moving a temporary pointer into the vacant target. Restore is attempted on failure, and reads can recover from backups. This is recoverable staging, not a multi-file atomicity guarantee or a code sandbox. The revised loader renders on the iPhone Home Screen; broader update/offline testing and HomeView validation remain outstanding.
10. Prefer a stable public GitHub repo + protected default branch. `Bootstrap.js` is configured from the verified origin: `OWNER = 'robbutcher2001'`, `REPO = 'homeview-widgets'`, `REF = 'main'`. The repository is public and raw renderer downloads have been verified without authentication. Never invent GitHub settings; verify them before installation.

## 4. Data contract and yearly update process

- `schema/calendar.schema.json` is a **JSON Schema 2020-12** contract. `schema_version: 1` must remain stable unless a deliberate, backwards-compatible migration or coordinated loader update is implemented.
- `data/calendar.json` has fields:
  - `schema_version` (1), `calendar` (identifies Calendar B), `valid_from`, `valid_through` (inclusive ISO dates).
  - `types` mapping `green` and `blue` to service identifiers.
  - `coloured_dates` mapping collection-pattern dates (`YYYY-MM-DD`) to `green` or `blue`.
  - `schedule_exceptions.no_collection` and `schedule_exceptions.weekend_collection` for explicit exceptional dates.
  - Optional `warning`, `garden_waste_break: {start,resume}`, `delayed_pickup_period: {from,through}`.
- The Python validator checks the JSON Schema with date formats enabled, duplicate JSON keys, date range, expected weekday coverage, weekend/no-collection entries and period ordering/overlap. It accepts an optional candidate file path. This **cannot prove the council dates were transcribed accurately**; a person must review changes against the source PDF. See `docs/data-contract.md` for field semantics and local commands.
- Version 1 fixes the green/blue service sets to the meanings used by the renderer; service arrays have unique entries and may be reordered. No year is fixed in the schema. New service meanings or multiple break/delay windows require coordinated contract/runtime review.
- Keep production JSON concise and deterministic. Do not add a new date-exception representation without updating schema, validator, UI logic, tests, and documentation together.
- For 2028 and beyond: acquire the **correct Calendar B document** for the new date range; transcribe the colour codes/exception periods; update JSON and any necessary descriptions; validate it; review the PR against the official source; merge. Do not simply increment dates or assume all future schedules alternate identically.
- Source data is public and has no secret home addresses. Do not place postcode, property address, private API keys, Scrypted URLs or other household credentials into public GitHub files.

## 5. Repository map

```text
AGENTS.md                           This Codex brief; keep it current.
.gitignore                          Avoid committing source PDF/cache artefacts.
README.md                           Human setup, publishing and user-facing caveats.
scriptable/Bootstrap.js             Installed loader/cache and startup fallback.
scriptable/widget-manifest.json     Declared source paths and entry point.
scriptable/bin-widget.js            Legacy hand-written renderer for older bootstraps.
src/app.js                         Static layout-preview entry point on this branch.
src/live.js                        Retained train/bin/calendar app and refresh scheduling.
src/features/bins/                 Pure collection model and Scriptable renderer.
src/features/calendar/             Private event-calendar selection and next-event row.
src/features/packages/             Reserved package feature (not implemented).
src/features/trains/               Private route settings, NRE cache, model and row.
src/features/drying/               Reserved drying feature (not implemented).
src/shared/                        Shared calendar-day helpers.
src/ui/                            Shared centred layout primitives and palette.
pi/README.md                       Future Pi service boundary; no server/deployment yet.
data/calendar.json                Colour-coded 2026–27 Calendar B schedule.
schema/calendar.schema.json         Versioned schedule JSON Schema.
schema/widget-manifest.schema.json  Versioned source manifest contract.
scripts/validate_schedule.py        JSON Schema + semantic consistency validation.
scripts/check_javascript.cjs        Parse Scriptable JS without executing it (dev-only Node).
tests/test_validate_schedule.py     Contract/validator regression tests, including 2028 leap day.
tests/bin-widget.test.cjs           Renderer behaviour tests with minimal Scriptable mocks.
tests/bootstrap.test.cjs            Refresh, offline, startup fallback and real source graph tests.
tests/bin-model.test.cjs            Selection independent of Scriptable UI globals.
tests/trains.test.cjs               Private configuration, NRE cache and layout checks.
tests/calendar.test.cjs             Selected-calendar access, event formatting and refresh tests.
tests/fixtures/nre-journeys.json    Synthetic NRE-shaped response with fictional station codes.
tests/helpers/module-loader.cjs     Test-only relative Scriptable module loader.
docs/architecture.md               Direct source loading and future feature migration.
docs/data-contract.md               Field semantics, validation and annual parser workflow.
docs/github-updates.md              Current download process and planned cache safeguards.
.github/workflows/validate-schedule.yml   GitHub Actions PR/main validation.
```

Current repository has Python contract tests, source syntax/manifest checks, renderer tests and loader tests with Scriptable mocks in CI. Loader tests cover pinned downloads, daily/manual checks, invalid sources/data, interrupted pointer replacement, legacy migration and offline fallback. There is **no device/layout simulator**. On-device calendar validation remains basic; old release directories are retained without automatic cleanup. See `docs/github-updates.md` for remaining limitations. Do not say the widget was tested on HomeView: **the user's HomeView device had not yet arrived at the time this starter was created**. The user's Scrypted snapshot widget and parking JSON widget were working in Scriptable on an iPhone, but they are *separate projects* and do not establish HomeView compatibility.

Observed device status: on 4 December 2026 the user confirmed the revised loader
renders on the iPhone Home Screen. The supplied screenshot was inspected: the
train-unavailable row and bin countdown/services were centred and readable. The
original blank rendering is resolved in this observed case. The train row says
`Trains unavailable`; successful live train retrieval on the device is not
established. HomeView compatibility and broader device tests remain open.

The original Home Screen failure stopped during native module imports; the app
also reported an existing-destination pointer-move error. The revised loader uses
one JS context and module memoization plus non-overwriting pointer moves with
recovery backups. This Bootstrap replacement can load already cached source
without a GitHub release. The exact native failure cause and all cache-recovery
behaviour on device have not been established. Temporary instrumentation and the
update-time footer were removed after the successful rendering test.

## 6. Acceptance criteria / definition of done

- [ ] The one-time bootstrap installs in Scriptable; bins need no parameter, while the train route is supplied privately on the device.
- [ ] The widget correctly displays the next Thursday-night reminder using Friday's services internally, including automatic garden waste and annual pauses, and month/year boundaries.
- [ ] The UI is horizontally/vertically centred, readable without truncation on a small widget, and doesn't depend on colour alone.
- [ ] The widget never displays an unsupported or fabricated pickup date, notably during the stated December/January disruption.
- [ ] Invalid or unavailable downloaded code/data does not wipe the last usable cache; first-run failure provides a helpful message.
- [ ] Remote data and code changes in `main` are adopted after a subsequent best-effort update check without reinstalling the bootstrap.
- [ ] CI rejects invalid JSON/schema, incorrect coverage, invalid colour values and clearly broken code; representative schedule-selection tests exist.
- [ ] README explains GitHub owner/repo configuration, the public-repo trust model, installation with a private train parameter and no bin parameter, Friday collection/Thursday-night routine, confirmed garden membership, annual updates, offline/cache behaviour, limitations and troubleshooting.
- [ ] Test on a real iPhone first; **test HomeView when it becomes available**, documenting whether its standard Modular face hosts Scriptable and supports automatic refreshing. Do not imply that compatibility is proven until observed.

## 7. Suggested work in the IDE (do these in order)

1. Inspect all current source files and run existing validator before making changes: `python -m pip install 'jsonschema>=4.20,<5' && python scripts/validate_schedule.py`.
   For JS development use Node 22+, `node scripts/check_javascript.cjs` and `TZ=Europe/London node --test tests/*.test.cjs`. These use only the Node standard library; do not add a build step or generated distribution files.
2. Review and, where appropriate, refactor pure date/collection-selection logic into testable functions. Extend tests for date boundaries, holiday exceptions and missing schedules. Preserve fixed-Friday selection, Thursday reminder, garden pause and compact train/bin coverage. Keep Scriptable-specific UI separate from pure logic where practical.
3. Review loader correctness around failed updates, validation, atomic writes, stale cache, module-load failure and rollback. Add tests/mocks where practical. **Never execute arbitrary downloaded source from an untrusted URL.**
4. Keep JS syntax, renderer behaviour and Python contract tests in CI; these run for widget/loader JS changes as well as schema/data changes. Add loader behaviour tests when implementing cache changes.
5. Confirm the UI in Scriptable's small-widget preview and on an iPhone. Later, validate on the actual HomeView Modular face.
6. Make changes in small reviewed commits/PRs; keep README, schema, example JSON and AGENTS.md aligned.

## 8. Implementation guardrails

- Scriptable's runtime is **not Node.js**. Use its documented APIs (`Request`, `FileManager`, `ListWidget`, `Font`, `Color`, `Size`, `SFSymbol`, `Calendar`, `CalendarEvent`, `Alert`, `importModule`, `Script`, `config`, `args`). Do not use Node built-ins like `fs`, `process` or CommonJS `require` for runtime features. `module.exports` is specifically used for Scriptable module exports.
- `src/` contains plain JavaScript modules using literal relative `importModule()` calls and `module.exports`. Bootstrap injects the manifest-scoped importer into same-context Function wrappers. Modules must export async functions rather than use top-level await. Keep all widget modules in the manifest. Node tools/tests and future Pi code are separate and must not enter the widget download tree.
- Avoid hardcoding private URLs, credentials, or household-specific location data.
- The current bin feature and direct NRE test need no new app, backend, token or subscription. The user has approved one combined widget and a future small Pi package-state service; do not expand this into an account-based app or cloud backend. The only external API provider currently enabled is the temporary direct NRE integration; calendar events are read from the native iOS store.
- The user explicitly authorized the temporary direct NRE POST to `https://jpservices.nationalrail.co.uk/journey-planner` for an on-device configured route, with the current UTC time and `directTrains: true`. Privacy review: this sends station codes and request time to NRE, with no credentials, address or camera data; station names and real route codes must never appear in public source, docs or fixtures. Read the route from the private Widget Parameter (`AAA,BBB` is a fictional example), save it only in Scriptable local documents and key responses by route. Missing/invalid configuration must not issue a request. Keep this provider isolated for later Pi migration. Other current fetching is public GitHub metadata/source/calendar. Any additional provider still needs review; package/weather integrations and camera fetching are not enabled.
- The user authorized reading one on-device event calendar for a temporary next-event row, including shared iCloud calendars as well as subscribed feeds. Do not filter by `isSubscribed`: shared/native event calendars may have that flag false. Choose it only in the Scriptable app from event calendars available to Scriptable and save only its identifier in local `homeview-calendar-settings.json`, ignored by Git. Never commit the feed URL, real calendar names/identifiers, event titles or contents. Query `CalendarEvent.between` with exactly the selected calendar, from local today through 365 calendar days ahead; show ongoing events before upcoming ones, handle all-day exclusive end dates, and make empty results explicit about the window. iOS handles recurrence and sync. No feed fetching, event disk cache, event writes or private calendar logging. Missing selection/permission errors must show an actionable row without breaking bins/trains. The new calendar row still needs on-device permission/selection/layout testing.
- Every manual Scriptable execution offers calendar selection again, marks the current choice and allows **Keep current** without changing settings. A per-execution flag in the shared JavaScript context suppresses duplicate pickers across cached/candidate renders; do not persist that flag. Background widget runs never prompt. Removing/recreating Home Screen widgets does not reset the shared local settings file.
- Treat the uploaded calendar PDF as the authoritative source for **what it actually states**, and be transparent about uncertainty and holiday exceptions; do not silently replace it with assumed patterns.
- If a design or functionality change conflicts with an item above, explain the trade-off and update this brief after explicit agreement.
