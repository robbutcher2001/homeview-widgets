# AGENTS.md — HomeView Widgets (Codex project handover)

## Required Git workflow

Use feature branches and pull requests. Never merge or push changes directly
into `main`. Only merge a PR when the user explicitly asks; asking whether work
is ready to merge is not merge authorization. This applies to documentation too.

## Design session: two widgets

The user chose two separate widgets on 15 December 2026. `docs/layout-preview.svg`
is the design mockup; `docs/design.md` records decisions for implementation.
Widget 1 combines calendar and trains. Widget 2 combines household information:
package alerts take over that widget, otherwise bins appear from 08:00 on
Thursdays through 23:59:59 (stop at Friday 00:00), including after dark. Drying
advice shows from sunrise inclusive until one hour before sunset exclusive,
so a 15:30 sunset means hiding it at 14:30. Bins and drying can share the widget;
package alerts take it over 24/7. With none of those active outside the drying
window, the working fallback is “Drying advice resumes at sunrise”. Use private,
date-appropriate solar data from the Pi; Met Office and SunCalc use private
server environment configuration. The old 66%/33% single-widget design is superseded.
Calendar/train icons use a compact 12-point column and 4-point gap, aligned
with the first text line; the user confirmed this top alignment after device
review. Their gutter is 16 points. The user confirmed on 22 December 2026 that the
zero left widget padding looks correct on HomeView; its Mac appearance is not a
reason to change it. Fixed top/bottom padding stays 8 and right stays 10. Calendar
and trains take their natural heights; share spare height 1:2:1 above, between
and below the sections using one, two and one flexible spacers respectively.
All three gaps shrink as content grows, down to 8/20/8-point minimums.
HomeView may apply its own host margin; do not claim the weather widget has
zero padding based on a photograph alone. Shared Household layouts follow the
same compact rule: zero added left padding, a 12-point icon column, 4-point gap
and icons aligned with the first text line. This applies when two status items
(e.g. bins and drying) share the widget; count items, not wrapped text lines.
Shared Household also uses flexible height: one share above and below, two in
each middle gap, with 8-point outer and 20-point middle minimums. This gives
1:2:1 shares for two items and 1:2:2:1 for three items.
With one Household item (bins, package, drying or the quiet fallback), use a
24-point icon above the text, a 10-point gap and horizontal centring of the icon
and every text row, preserving the normal 10-point left/right padding. The whole
block stays vertically balanced. Render “Tomorrow” and “night” as separate
centred single-line rows; automatic wrapping inside one WidgetText left-aligns
the continuation. Household now supports a standalone package takeover, bins-only
display and a package-unavailable warning alongside bins. Drying uses these layouts; revised device checks remain outstanding.
Quiet messages use deliberate two-line splits: “Drying advice” / “resumes at
sunrise” (14-point standalone text) and “Train updates” / “resume at 06:00”
(12-point text). Balanced lengths avoid independent font shrinking.
Keep route codes private.

The static preview runtime code has been removed. There is no `src/live.js`,
static preview renderer or preview Widget Parameter mode. `src/app.js` is the
shared live entry point. Per-widget parameters select `calendar-trains` or
`household`; missing, old route-only, JSON and combined parameters show setup.
Use `calendar-trains|AAA,BBB` or `calendar-trains|AAA,BBB|CCC,DDD` to supply
one or two private routes; bare `calendar-trains` reuses saved routes. Calendar
shows up to two events through the end of the seventh day ahead, without “Next:”.
Keep “Today”, “Tomorrow” and “Now” labels. Events beyond tomorrow use local
three-letter weekdays, e.g. “Fri: Sample event” or “Fri 14:00: Sample event”,
including across year/DST boundaries; the query is limited to seven days ahead.
Timed events retain start times; all-day rows use “Tomorrow: Sample event”. Each
train uses departure/route then status on two compact lines. Use a flexible middle gap with a 20-point minimum
between sections, 4 points between entries and no divider. Overnight show one
shared train-update message without NRE/settings/cache access. Liquid Glass may
ignore colours, so statuses must remain explicit. The combined composition and its manifest entry are removed.
`src/config.js` parses view/route settings and `src/views/` owns each composition.
Household polls its fixed Pi package endpoint and gives a detected
package priority 24/7; otherwise it combines Thursday-only bins and Pi drying
advice. It has no NRE or calendar access. Device validation remains outstanding.
The approved design is recorded in the SVG and documentation; do not
reintroduce fictional display data into the downloaded widget source.

Read this file and `README.md` before editing the repository. This is the project brief, including decisions from the original ChatGPT discussion. The files in this repository are a **starter implementation**, not a production-hardened or HomeView-tested release. Inspect the actual source before making claims about what already works.

## 1. Goal and user experience

Build two low-maintenance **Scriptable iOS Home Screen widgets** for timely
household information: one for calendar events and trains, and one for bins,
package alerts and outdoor washing advice. They should share the existing
GitHub-distributed feature modules and update mechanism. Small square widget
slots on an **Apple HomeView standard Modular face** remain an intended target;
HomeView rendering is observed in the 16 December 2026 user photo.
Broader refresh/offline behaviour and the revised layout still need device checks.
The current implementation offers Calendar + trains and Household views, with
no combined view or default selection. Household supports package
polling/takeover, explicit unavailable states, Thursday-only bins and Pi drying
advice. Real-world threshold and device validation remain outstanding.
The user must not need to paste revised feature JavaScript or new calendars into
Scriptable every year. Council schedule updates should be validated GitHub PRs;
merging should allow adoption on a subsequent successful update check.

The user is technically experienced and develops in an IDE using **Codex CLI**. Priorities: a small reliable UI, accuracy, a well-defined JSON contract, straightforward maintenance, privacy, and graceful offline behavior. Do not turn this into a large server, account-based app, or cloud backend; GitHub's public raw files are sufficient for distribution.

The user has approved **two widgets with five isolated features**:

- Calendar + trains: both items remain visible in their own widget.
- Household: package alerts take over only this widget **24/7**. Otherwise,
  bins appear **Thursday 08:00 through 23:59:59 local time**. Drying advice shows
  **sunrise inclusive to sunset minus one hour exclusive**, alongside bins when
  eligible. When outside that window with no bins/package, the working quiet
  message is **Drying advice resumes at sunrise**.

View selection, 24/7 package priority, Thursday-only bins and drying visibility
are implemented. See docs/drying.md for the server contract and heuristics.
Only the two explicit views are supported. They reuse existing feature renderers
and provider logic; retired parameters must not silently select either view.
A basic household-local Pi package-state server now exists under `server/`
(renamed from `pi/`); Household polls it using a fixed URL in the provider. See
`docs/design.md` and `docs/architecture.md` for the design and boundaries.

## 2. Product requirements

### Current bin display

- Fit a **small square iOS Home Screen widget** (and, if compatible, the same size on HomeView's standard Modular face).
- Household shows the Thursday-night put-out reminder and service summary; trains/calendar belong only in their separate view. Omit the old **Bins** title; show the bin SF Symbol above the reminder/services when bins are the only item (beside them when sharing with another item). Omit the separate Friday collection-date row. The underlying model/legacy countdown displays **Bins in X days** with lowercase **in** (normally 6 on Friday down to 2 on Tuesday), **Tomorrow night** on the Wednesday before the selected Friday, then **Tonight** on Thursday. Calculate calendar-day differences from local date components, not elapsed hours across DST changes. Household itself shows bins only Thursday 08:00–23:59:59, normally **Tonight**. Missing Friday entries must not trigger an early reminder. Replace normal reminders with a council-check warning during holiday disruption; display no guessed holiday date.
- Keep standalone Household content vertically balanced with outer flexible spacers. Shared Household uses the same flexible gap rule as Calendar + trains: one share at each edge, two in each middle gap, with 8-point outer and 20-point middle minimums. Calendar + trains shares spare height 1:2:1 above, between and below its natural-height sections, with 8/20/8-point minimum gaps. Left-align shared layouts and setup rows. The bins-only Household state centres each text row (including its warnings) with flexible spacers before and after; other rows use only a trailing spacer. Each text line uses its own horizontal stack. Calendar/train SF Symbols use a 12-point column with a 4-point gap, aligned with the first text line. Shared Household icons follow the same 12-point column, 4-point gap and first-line alignment, with zero added left padding. Standalone Household items have a 24-point icon above centred text with normal horizontal padding. The standalone “Tomorrow night” reminder uses two separate centred rows. Check long titles and two-route fit on a device; the earlier horizontally centred layout is superseded.
- Household keeps its existing bin spacing. Calendar + trains uses a flexible middle gap of at least 20 points between sections and 4 between entries; each event wraps to at most two lines, each train has separate route/time and status lines. There is no heading, divider or update footer.
- Keep the visual design simple: dark navy background (currently `#192536`), white heading/reminders except **Tonight** in warm red (`#FF5C5C`), green service text and amber warnings, no lengthy text overflowing the square. Make the actual bin names clear; colour alone is insufficient. Holiday warnings take priority over the red Tonight reminder.
- Display normal services in green (`#9BD09A`), including **Food + paper** and garden waste. Use amber (`#FFCA72`) for **Garden waste paused**, holiday warnings and unavailable-calendar/setup messages. Keep warnings explicit in wording and bold where appropriate. Use no orange or blue-grey text. UI colours do not change the source calendar's green/blue pattern meanings.
- The active bins-only Household view puts its 24-point bin icon above the text, with a 10-point gap, without restoring the old title. Both the icon and each text row are horizontally centred whenever Household has only one status item; the icon sits beside left-aligned bins when sharing with a package-unavailable warning or drying item. Calendar and trains each have one leading icon for their full section, including quiet/error states. The legacy single-file renderer remains unchanged for older bootstraps.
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

Widget distribution intentionally uses **Scriptable + GitHub**. The separate
local package-state server is deployed with Compose. Household polls its fixed
URL in the package provider; Calendar + trains is independent.

1. `scriptable/Bootstrap.js` is installed **once** as a Scriptable script on the iPhone. This is the only locally maintained entry point.
2. It resolves the public GitHub ref to a commit SHA, downloads `scriptable/widget-manifest.json` and its declared `src/` modules plus `data/calendar.json` at that revision, and stages them using Scriptable `FileManager.local()`. There is no build step, package manager or generated artifact. The user explicitly rejects bundling or a local/CI build workflow.
3. Background widget executions check GitHub **at most once per ~24 hours** after a successful check; failed checks may retry later. Running inside Scriptable (`config.runsInApp`) forces a check. An unchanged commit only refreshes the check timestamp. Distinguish source-update cadence from visual refresh cadence. Older single-file bootstraps need a one-time replacement to adopt module loading; subsequent source/calendar edits need no reinstall.
4. When offline or GitHub is unreachable, continue rendering from previously validated local files. On a first run without a valid cache, show a clear setup/download error instead of a blank widget.
5. The downloaded `src/app.js` exports an async `render({ schedule })` returning a ListWidget. Bootstrap evaluates trusted modules using synchronous `Function` wrappers in its own JavaScript context, injecting a manifest-scoped `importModule` function and caching exports once per module/release/run. Source still uses literal relative imports and `module.exports`, with no transformation, build or generated artifact. Native recursive imports stopped the observed Home Screen run; only legacy single-file fallback still uses the native importer. Keep `scriptable/bin-widget.js` as legacy hand-written source for older installed bootstraps; it is not a generated artifact.
6. Calendar + trains requests a refresh every **15 minutes during 06:00–22:00 local phone time**, stopping at the closing boundary. Train lookups are allowed from 06:00 inclusive until 22:00 exclusive, including manual app runs. Overnight the row says **Train updates resume at 06:00**, with no NRE request or cached departure display. Overnight refresh requests target midnight for bin-day rollover, then 06:00; construct local calendar times to handle DST. The next execution after 06:00 can request fresh data. NRE responses, including failures, have a route-keyed 15-minute cache shared across source releases. One next departure is shown for each of up to two private routes; the old single-route cache remains readable. The calendar item may request an earlier refresh at its event start/end, including overnight, without enabling an overnight NRE request. GitHub source checks remain daily. Household requests refreshes every five minutes, 24/7, capped at local midnight; each execution performs a fresh package GET. The Pi polls Met Office at startup within the solar window and every 30 minutes while active, sleeping from sunset minus one hour until sunrise, independent of widget runs; Household reads compact drying advice on non-package executions. Earlier solar/advice and Thursday 08:00 boundaries can advance its refresh request. HomeView and iOS decide actual execution times, so **neither 15-minute widget refreshes nor daily GitHub checks can be guaranteed to run on schedule**. Avoid promising precise refresh timing or building essential logic around sub-minute updates. Household calls neither NRE nor Calendar APIs; package GET failures still request a five-minute retry.
7. Publishing new calendar dates should require: update the JSON in a branch, open a PR, pass schema/semantic tests, human-check the council PDF, then merge to the default branch. No manual change on the iPhone.
8. Edit widget source under `src/` and add/remove paths in `scriptable/widget-manifest.json` when modules change. Commit source and manifest together. Existing CI checks syntax, dependency coverage and behaviour only; it does not build or publish files. After merging, a successful update downloads the complete source/calendar release.
9. The loader validates paths, basic data shape and declared imports, then imports and renders a staged candidate before promotion. It saves a previous working release pointer before replacing the active pointer. Device moves rejected existing destinations: valid pointers now rotate to `.backup` before moving a temporary pointer into the vacant target. Restore is attempted on failure, and reads can recover from backups. This is recoverable staging, not a multi-file atomicity guarantee or a code sandbox. The revised loader renders on the iPhone Home Screen; broader update/offline testing and HomeView validation remain outstanding.
10. Prefer a stable public GitHub repo + protected default branch. `Bootstrap.js` is configured from the verified origin: `OWNER = 'robbutcher2001'`, `REPO = 'homeview-widgets'`, `REF = 'main'`. The repository is public and raw renderer downloads have been verified without authentication. Never invent GitHub settings; verify them before installation.

## Pi package-state server v1

The user authorized this first server implementation on 19 December 2026.
`pi/` is renamed to `server/`; deployment follows the local-build Compose pattern
from controller-proxy without copying any private controller configuration.
Use port **9002**, Node 24.12+ native TypeScript, and `docker compose -f
server/compose.yaml up --build -d`. The server uses Express 5, following
guest-bedroom-control/server: app setup/error middleware in `src/app.ts`,
route/state factory in `src/routes.ts`, and startup in `src/index.ts`. Express
JSON middleware handles parsing once with a 64 KiB limit; handlers validate
`req.body`. A route helper decodes UniFi's JSON-encoded `text` once before
Boolean validation; Express still parses the HTTP body once. No raw parser or
custom parser-selection wrapper. TypeScript/Node/Express types are dev-only.
No compiled artifacts or image-publishing CI.

`POST /package` requires JSON `{ "detected": true }` or false and
Content-Type application/json. UniFi Alarm Manager uses Custom Content for
this Boolean body. The user's Test Alarm on 19 December 2026 confirmed Protect
sets the JSON header automatically and sends `{ alarm_id, text }`, where `text`
is a JSON string containing the Boolean object. Decode that string exactly
once; ignore alarm metadata. HomeKit clears it with a direct Boolean object
using the same endpoint. Top-level `detected` takes precedence if present, and
an invalid direct value must not fall back to wrapped content. Reject malformed,
non-object and recursively wrapped content without changing state or timestamp.
The temporary diagnostics from PR #9 have been reverted after this confirmation.
No custom header entry is needed in Protect. No query-flag
mode, raw-body parser, health endpoint or Compose health check. `GET /package`
returns `{ detected, updatedAt }` and is no-store; GET cannot mutate.
Invalid requests must leave state unchanged. Alarm payloads are never logged
or retained. The service is an unauthenticated LAN test endpoint; it does not
fetch camera footage, run ML, log into Protect or configure HomeKit/UniFi.

State is deliberately in memory for this test, initially false/updatedAt null
on every restart. No expiry, disk persistence, event ordering or deduplication.
The user will configure Protect detection to set true and a door-open HomeKit
automation to clear false. Household reads the state with GET only. Authentication
and persistence remain separate next steps. Do not add server files to the widget
manifest. Run `npm ci`, `npm run check`, `npm test` under `server/`; the existing
validation workflow also runs these checks on Node 24, without a build step.

## Household package integration

The user authorized polling their deployed Pi on 19 December 2026 and then
explicitly requested hardcoding the URL to simplify HomeView setup. The fixed host and port belong in
`src/shared/config.js` as `PI.host` and `PI.port`; package/drying providers both
derive their URLs from it. Change this one configuration if the Pi moves. The Widget Parameter is only `household`, with no
endpoint field, endpoint parser or saved package settings. Calendar + trains
must not call the package provider. No real train codes or credentials may be
committed; this fixed LAN URL is the explicit exception to private endpoints.

The provider GETs with a five-second idle timeout, validates HTTP 200 and
`{ detected: boolean, updatedAt: ISO UTC string | null }`, accepting initial
false/null but rejecting true/null. Treat the server flag as authoritative;
`updatedAt` records a webhook and must not expire a still-active package.
No package settings/state are persisted on the phone. A versioned promise map
on the shared JS context memoizes one lookup per endpoint per execution,
including failures, across Bootstrap cached/candidate renders. Key by endpoint
so a source update changing the fixed URL makes a new lookup. Every new
execution fetches again; this is not a multi-run cache. Do not log request URLs
or response bodies.

True shows an amber 24-point `shippingbox` icon above separate centred
**Package** / **outside!** rows (10-point gap), hiding bins 24/7 even when the
schedule is expired. False restores the eligible Thursday bins/drying composition. A
network/HTTP/JSON failure is unknown, not false: show **Packages unavailable**
in amber alongside eligible bins/drying using compact 12-point leading icons, 4-point gaps,
first-line alignment and zero added left padding. Provider errors must not
reject an otherwise valid source release. The widget is read-only; UniFi/HomeKit
own set/clear. State resets false when the server restarts.

Household requests refreshes every five minutes, including failures and
overnight, capped at the next local midnight. Actual timing remains controlled
by iOS/HomeView; there is no webhook-driven redraw. The device needs LAN/private
VPN reachability. Drying and Thursday-only bins were added subsequently on
21 December 2026, as described below. Unit/Bootstrap tests cannot establish device local-network
permission, layout or refresh reliability.

Local verification on 19 December 2026 used the actual widget source with test
UI objects and curl-backed requests against the deployed Pi: set true rendered
the alert, clear false restored bins, and the original false flag was restored.
This is not a Scriptable/HomeView device test. Package, configuration and
Bootstrap tests cover priority, privacy, failed responses and run-local GET reuse.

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
src/app.js                         Per-widget routing and actionable configuration fallback.
src/config.js                      Pure view/route Widget Parameter parsing.
src/views/                         Calendar + trains and package/bins Household compositions.
src/features/bins/                 Pure collection model and Scriptable renderer.
src/features/calendar/             Private event-calendar selection and next-two-event section.
src/features/packages/             Fixed Pi URL, GET provider, validation and alert renderer.
src/features/trains/               Private route settings, NRE cache, model and row.
src/features/drying/               Pi advice provider, contract/solar validation and renderer.
src/shared/                        Shared calendar-day helpers.
src/ui/                            Shared left-aligned text, feature icons and palette.
server/README.md                   Pi package-state API, Compose deployment and test instructions.
server/src/                        TypeScript HTTP server; no widget/runtime imports.
server/test/                       HTTP contract and input-validation tests.
server/compose.yaml                Local image build and port 9002 mapping.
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
tests/widget-views.test.cjs         View selection, provider isolation, private settings and refresh tests.
tests/packages.test.cjs             Package contract, priority, privacy, failure/recovery and refresh tests.
tests/fixtures/nre-journeys.json    Synthetic NRE-shaped response with fictional station codes.
tests/helpers/module-loader.cjs     Test-only relative Scriptable module loader.
docs/architecture.md               Direct source loading and future feature migration.
docs/data-contract.md               Field semantics, validation and annual parser workflow.
docs/github-updates.md              Current download process and planned cache safeguards.
.github/workflows/validate-schedule.yml   GitHub Actions PR/main validation.
```

Current repository has Python contract tests, source syntax/manifest checks, renderer tests and loader tests with Scriptable mocks in CI. Loader tests cover pinned downloads, daily/manual checks, invalid sources/data, interrupted pointer replacement, legacy migration and offline fallback. There is **no device/layout simulator**. On-device calendar validation remains basic; old release directories are retained without automatic cleanup. See `docs/github-updates.md` for remaining limitations. The 16 December 2026 HomeView photo confirms calendar, live train rows and bins render on the device; it does not establish refresh reliability or every layout/error state. The user's Scrypted snapshot widget and parking JSON widget were working in Scriptable on an iPhone, but they are *separate projects* and do not establish HomeView compatibility.

Observed device status: on 4 December 2026 the user confirmed the revised loader
renders on the iPhone Home Screen. The supplied screenshot was inspected: the
train-unavailable row and bin countdown/services were centred and readable. The
original blank rendering is resolved in this observed case. The train row says
`Trains unavailable`; successful live train retrieval on the device is not
established. HomeView compatibility and broader device tests remain open.

Observed HomeView status: on 16 December 2026 the user supplied a device photo
showing calendar events, two train routes with explicit on-time status and bins.
The photo exposed excess calendar/train icon gutter and a left-aligned wrapped
“night”. This change narrows the gutter and gives each reminder word its own
centred row. The revised layout still needs a subsequent device check; automatic
refresh timing, offline recovery and all states remain unverified on HomeView.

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
- [ ] The UI is left-aligned with leading icons and vertically balanced, readable without truncation on a small widget, and doesn't depend on colour alone.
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

- Use `const` arrow functions for JavaScript/TypeScript helpers, callbacks and
  exported functions, including test helpers. Define them before they are used;
  arrow bindings are not hoisted. Class constructors remain constructors; test
  methods use arrow fields/properties. Keep Bootstrap's required dynamic
  `Function` module evaluator intact.
- Scriptable's runtime is **not Node.js**. Use its documented APIs (`Request`, `FileManager`, `ListWidget`, `Font`, `Color`, `Size`, `SFSymbol`, `Calendar`, `CalendarEvent`, `Alert`, `importModule`, `Script`, `config`, `args`). Do not use Node built-ins like `fs`, `process` or CommonJS `require` for runtime features. `module.exports` is specifically used for Scriptable module exports.
- `src/` contains plain JavaScript modules using literal relative `importModule()` calls and `module.exports`. Bootstrap injects the manifest-scoped importer into same-context Function wrappers. Modules must export async functions rather than use top-level await. Keep all widget modules in the manifest. Node tools/tests and future Pi code are separate and must not enter the widget download tree.
- Avoid hardcoding private URLs, credentials, or household-specific location data.
  The static Pi host/port in `src/shared/config.js` is an explicit
  user-authorized exception for easier HomeView setup; train routes remain private.
- The current bin feature and direct NRE test need no new app, backend, token or subscription. The user has approved a two-widget design and a small Pi package-state service; the selected views reuse existing feature renderers and providers, with no combined view or saved view default. Do not expand this into an account-based app or cloud backend. The widget's only outbound external API provider currently enabled is the temporary direct NRE integration; calendar events are read from the native iOS store. The user also authorized a local inbound webhook/state server under `server/`, with no ML/camera/controller access. The user subsequently authorized widget GET polling and explicitly requested hardcoding that Pi endpoint on 19 December 2026.
- The user explicitly authorized the temporary direct NRE POST to `https://jpservices.nationalrail.co.uk/journey-planner` for an on-device configured route, with the current UTC time and `directTrains: true`. Privacy review: this sends station codes and request time to NRE, with no credentials, address or camera data; station names and real route codes must never appear in public source, docs or fixtures. Read the route from the private Widget Parameter (`calendar-trains|AAA,BBB|CCC,DDD` is a fictional two-route example; bare `calendar-trains` may reuse saved routes), save validated routes only in Scriptable local documents and key responses/failures independently by route. Reject duplicate or invalid explicit routes before any provider/settings access; never partially save a route list. Missing/invalid configuration must not issue a request. Keep this provider isolated for later Pi migration. Other current fetching is public GitHub metadata/source/calendar. Household additionally GETs its fixed package endpoint. The Pi also polls Met Office and supplies drying advice; the widget only reads that compact Pi result. Camera fetching is not enabled.
- The user authorized reading one on-device event calendar for the next two event rows, including shared iCloud calendars as well as subscribed feeds. Do not filter by `isSubscribed`: shared/native event calendars may have that flag false. Choose it only in the Scriptable app from event calendars available to Scriptable and save only its identifier in local `homeview-calendar-settings.json`, ignored by Git. Never commit the feed URL, real calendar names/identifiers, event titles or contents. Query `CalendarEvent.between` with exactly the selected calendar, from local today through the end of the seventh day ahead (exclusive midnight on day eight); show at most two events, show ongoing events before upcoming ones, handle all-day exclusive end dates, and make empty results explicit about the window. iOS handles recurrence and sync. No feed fetching, event disk cache, event writes or private calendar logging. Missing selection/permission errors must show an actionable row without breaking bins/trains. The new calendar row still needs on-device permission/selection/layout testing.
- The new Bootstrap in-app menu separates **Run widget**, **Choose calendar** and **Clear source cache and re-download**. Only Choose calendar opens selection, marks the current choice and allows **Keep current** without changing settings. Run/reset previews use saved selection without reopening the picker. Older Bootstraps without action options retain their automatic manual-run picker behavior. A per-execution flag in the shared JavaScript context suppresses duplicate pickers across cached/candidate renders; do not persist that flag. Background widget runs never prompt. Removing/recreating Home Screen widgets does not reset the shared local settings file.
- View selection is explicit per Widget Parameter, never a shared saved default. Accept `household`, `calendar-trains`, `calendar-trains|AAA,BBB` or `calendar-trains|AAA,BBB|CCC,DDD`; normalise whitespace/case. Do not retain a combined view, JSON parameter format, route-only alias or empty-parameter default. Unsupported/missing/retired parameters show setup without provider/settings access, including when old feature settings exist. Explicit invalid routes must never use saved routes. Calendar-name fields are not enabled yet; all one or two fields after the view must be valid, distinct routes. Household must not call train/calendar providers, open selection UI or read/write their settings. During app runs only, `args.shortcutParameter` may provide the same explicit format if no Widget Parameter is supplied. The new Bootstrap asks for an explicit per-run preview view when both are absent; it passes previewParameter only for run/reset actions. Nothing persists as a default. Background or older bare app calls still show setup. Calendar parameter selection remains a later task. Household shows bins only Thursday 08:00–23:59:59 and drying inside the solar window, unless a package takes over. It requests five-minute refreshes 24/7, capped at midnight, Thursday 08:00 and supplied solar/advice boundaries.
- No combined-view configuration file exists. Shared private route/calendar settings remain valid feature settings. Host Widget Parameters must be changed on the device. Old source release folders/backups may contain retired code; the new manifest never imports them. For strict on-device source removal, clear the shared source cache once and redownload online, retaining the separate private settings. Do not automatically delete recovery releases while staging a candidate.
- Treat the uploaded calendar PDF as the authoritative source for **what it actually states**, and be transparent about uncertainty and holiday exceptions; do not silently replace it with assumed patterns.
- If a design or functionality change conflicts with an item above, explain the trade-off and update this brief after explicit agreement.

## Drying provider and configuration decision — 21 December 2026

The user chose Met Office DataHub Global Spot hourly and has obtained an API key.
Keep the key and forecast coordinates private; do not put credentials in public
source/chat. `server/.env.example` defines `MET_OFFICE_API_KEY`,
`WEATHER_LATITUDE`, `WEATHER_LONGITUDE` and `WEATHER_TIMEZONE=Europe/London`.
Real values belong in `server/.env` on the Pi, ignored by Git and Docker builds.
Compose loads that file using the string form of env_file, compatible with the
Pi's older Compose version. The earlier optional path/required mapping was
rejected there. The file must exist; package-only deployments can copy the
template with blank weather values. Missing or invalid weather settings disable
weather fetching without preventing package requests.

The Pi polls Global Spot hourly at startup only inside the drying solar window,
then every **30 minutes** while active, independent of HTTP requests. It pauses
at sunset minus one hour and schedules a fresh request at sunrise. Overnight
startup and manual GETs make no weather requests; quiet responses have null
forecast fields and optional last-known site/fetch metadata. Boundary timers
follow private date-appropriate solar times across DST and year rollover.
The scheduler starts only in index.ts and stops on shutdown; app factories remain
side-effect-free for tests. Concurrent requests share one fetch and failures
wait for the same interval. Forecast rows stay in Pi memory. Static widget Pi host/port is shared in
src/shared/config.js; endpoint-keyed run-local caches still follow changes. A failed refresh
replaces the old positive data; no stale recommendation survives it.

server/src/solar.ts uses SunCalc 2.1.4 and WEATHER_TIMEZONE (Europe/London by
default) for the household's civil day, independent of the server timezone.
Unknown/polar solar data is unavailable, never assumed daylight. server/src/drying.ts
uses conservative, adjustable rules documented in docs/drying.md, not a claim
that a load will finish drying. Positive advice needs two continuous hours;
rain probability >=30%, hourly rain >=0.1 mm, temperature <5C, humidity >=85%,
wind >10 m/s, or damp still air rule out hanging out. Good conditions require
>=12C, <=70% humidity and >=1.5 m/s wind; other usable conditions are slow.
Missing rain totals or gaps are unknown. Advice stops at the first unsuitable
hour or sunset and expires when fewer than two usable hours remain.

GET /drying retains compact debug forecast fields and optional nearest-site
locationName, adding a version-1 drying object with status/message, sunrise,
sunset, cutoff, nextChangeAt and validUntil. Full forecasts, coordinates and API
keys are never returned/logged. Advice recalculates at each read, with ten-minute
maximum validity capped at boundaries. Invalid config is 503; upstream/expired
forecasts are 502. Those errors carry unavailable advice, or valid solar-only
quiet state outside the window. The upstream timeout remains five seconds.

The widget validates the contract/expiry/solar window and uses one run-local
GET promise per fixed drying endpoint across cached/candidate releases. No
weather state persists on the phone. A detected package skips drying access.
With no package, bins show Thursday 08:00 through 23:59:59 phone-local time;
drying shows sunrise inclusive to sunset-minus-one-hour exclusive. Quiet text
is omitted beside bins or a package-unavailable warning. Single items use a
24-point centred icon above centred rows; shared items use 12-point leading
icons/4-point gaps and zero left padding. Poor/unavailable advice is amber;
good/slow advice is green. Package failure can accompany bins and drying.

Deploy the server before widget source. Old responses without the new contract
show Drying unavailable without rejecting a source release. The drying feature itself
needs no Bootstrap replacement; the separate management menu added later does. See docs/drying.md for API fields and initial thresholds.
The earlier connection-test endpoint was confirmed on local Docker and the Pi
on 21 December 2026. Local Docker confirmed real data and a simulated daytime
clock using real upcoming Met Office data; the widget harness rendered real
server responses. After adding solar sleep, a cold nighttime Docker start
returns quiet state with null forecast fields and package reads remain available.
Mocked fetch/timer tests verify zero overnight requests, sunrise wake-up, the
30-minute interval, cutoff suppression, DST/year rollover and shutdown; this
is not an overnight or 30-minute live wait. On-device
layout and refresh checks remain; these tests cannot prove HomeView timing. Keep all household
coordinates, real routes and API keys private.


## In-app source management — 22 December 2026

The user authorized replacing the external source-cache reset snippet with an
in-app Bootstrap menu. It appears only for config.runsInApp, before cached
modules or storage access. Actions are Run widget, Choose calendar, and Clear
source cache and re-download. Run/reset without explicit input asks which of
the two supported views to preview; this is ephemeral, not a default or new
Widget Parameter mode. Cancelling either menu changes nothing.

Reset deletes only homeview-bin-widget-cache and its source/calendar releases,
legacy source, pointers and backups, then downloads again even at the same SHA.
Calendar selection, private train settings and train-response cache survive.
The menu explicitly states that internet is required and offline backups are
removed. A failed reset download shows a fallback without restoring cleared
source; ordinary automatic update failure continues to preserve working cache.
Reset runs before any cached module in this execution and clears module-loader
memoization. This does not establish concurrency safety across separate scripts.

Calendar setup remains self-updating source, through src/app.js's optional
configureCalendar export. It is app-only and calls neither trains nor Household
providers. Bootstrap skips older cached renderers lacking this export for the
calendar action. Run/reset render options suppress automatic selection, while
older Bootstraps retain that behavior. Publish this source before replacing the
installed Bootstrap once; a source update alone cannot replace the loader/menu.
No Pi deploy is needed. Device menu presentation, preview sizing and actual
cache-reset behavior remain to verify on an iPhone.
