# AGENTS.md — HomeView Bin Widget (Codex project handover)

Read this file and `README.md` before editing the repository. This is the project brief, including decisions from the original ChatGPT discussion. The files in this repository are a **starter implementation**, not a production-hardened or HomeView-tested release. Inspect the actual source before making claims about what already works.

## 1. Goal and user experience

Build a low-maintenance **Scriptable iOS Home Screen widget** intended to run in one of the small, square third-party widget slots of an **Apple HomeView standard Modular face** in the kitchen. It should show **when to put the bins out on Thursday night and which bins/services are due**, without a separate Friday collection-date row. The user must not need to paste revised widget JavaScript or new calendars into Scriptable every year. Updating the council schedule should be a GitHub PR to data files, validated by CI; merging it should cause the widget to adopt the new dates at its next successful update check.

The user is technically experienced and develops in an IDE using **Codex CLI**. Priorities: a small reliable UI, accuracy, a well-defined JSON contract, straightforward maintenance, privacy, and graceful offline behavior. Do not turn this into a large server, account-based app, or cloud backend; GitHub's public raw files are sufficient for distribution.

## 2. Product requirements

### Widget display

- Fit a **small square iOS Home Screen widget** (and, if compatible, the same size on HomeView's standard Modular face).
- Show **Bins**, a prominent Thursday-night put-out reminder and a readable summary of services. Omit the separate Friday collection-date row. The reminder is **in X days** with lowercase **in** (normally 6 on Friday down to 2 on Tuesday), **Tomorrow night** on the Wednesday before the selected Friday, then **Tonight** on Thursday. Calculate calendar-day differences from local date components, not elapsed hours across DST changes. Missing Friday entries must not trigger an early reminder. Replace normal reminders with a council-check warning during holiday disruption; display no guessed holiday date.
- Centre the content block vertically and horizontally; use balanced flexible spacers. Each text line and the icon must have its own horizontal row with flexible spacers before and after. Scriptable's `centerAlignText()` has no effect inside stacks. The user observed left-aligned text in the earlier iPhone rendering; visually verify this corrected layout on a device.
- Keep a larger gap after **Bins** than after the put-out reminder: currently 14 points below the heading and 10 points before the service lines.
- Keep the visual design simple: dark navy background (currently `#192536`), white heading/reminders except **Tonight** in warm red (`#FF5C5C`), green service text and amber warnings, no lengthy text overflowing the square. Make the actual bin names clear; colour alone is insufficient. Holiday warnings take priority over the red Tonight reminder.
- Display normal services in green (`#9BD09A`), including **Food + paper** and garden waste. Use amber (`#FFCA72`) for **Garden waste paused**, holiday warnings and unavailable-calendar/setup messages. Keep warnings explicit in wording and bold where appropriate. Use no orange or blue-grey text. UI colours do not change the source calendar's green/blue pattern meanings.
- Show a compact green outline bin icon above **Bins**, using the local `trash` SF Symbol with no external image fetch.
- Show an actionable fallback when the schedule is unavailable/expired or the current date is beyond its covered period. **Never invent future pickup dates by extrapolating the alternation.**
- In an exceptional holiday window, show an obvious warning rather than confidently claiming a precise pickup date that the council PDF does not specify.
- A visible last-successful-data/update indicator is a nice enhancement if it fits without crowding the widget, but isn't yet implemented.

### Collection semantics

- Source: **Reigate & Banstead Borough Council, “2027 Recycling and refuse collection dates Calendar B”**, one-page PDF supplied by the user. The colours in the PDF indicate a **collection pattern for every weekday**, not the resident's personal collection weekday. Household configuration belongs in the renderer, separately from this data.
- The schedule covers **2026-12-01 through 2027-11-30**. `data/calendar.json` is an initial transcription of the PDF; **verify against the PDF rather than presuming the transcription is infallible**. Source PDFs are kept outside the repository at the user's request. Obtain the source separately for visual audits; provenance is recorded in `docs/data-contract.md`. The PDF is not needed at runtime.
- **Green/light green:** `refuse`, `recycling`, `food`, `paper`.
- **Blue:** `food`, `paper`, plus `garden_waste_paid_members_only`. The user has confirmed this household subscribes: include garden waste automatically when due, with no subscription flag. During the annual suspension, show **Garden waste paused** rather than listing it as due. Preserve the source service identifier in JSON.
- The user has confirmed **Friday collection, bins out Thursday night**, and wants the UI to focus only on Thursday night. Keep Friday (`getDay() === 5`) for internal calendar selection and derive its preceding Thursday. No Widget Parameter is needed; ignore old parameters. Select Friday colour entries, not Thursday entries. Do not infer exact holiday replacement dates from this normal routine.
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
2. It loads these public raw GitHub files: `scriptable/bin-widget.js` (UI) and `data/calendar.json` (collection schedule), and saves copies using Scriptable `FileManager.local()`.
3. On subsequent background widget executions, it checks each remote resource **at most once per ~24 hours** after a *successful* update check; failed checks may retry on a later widget execution. Running Bootstrap inside the Scriptable app (`config.runsInApp`) explicitly forces an immediate check of both resources, enabling testing without waiting for the daily cache. Distinguish this data-update cadence from the widget's visual refresh cadence. Older installed bootstraps need a one-time replacement to gain manual refresh support.
4. When offline or GitHub is unreachable, continue rendering from previously validated local files. On a first run without a valid cache, show a clear setup/download error instead of a blank widget.
5. The downloaded renderer exports `module.exports.render = async ({ schedule }) => ListWidget`; the loader calls it via Scriptable `importModule()`. Older bootstraps passing extra properties remain compatible with this renderer.
6. The widget currently asks iOS for a refresh in approximately **one hour**. HomeView and iOS decide actual execution times, so **neither hourly widget refreshes nor daily GitHub checks can be guaranteed to run on schedule**. Avoid promising precise refresh timing or building essential logic around sub-minute updates.
7. Publishing new calendar dates should require: update the JSON in a branch, open a PR, pass schema/semantic tests, human-check the council PDF, then merge to the default branch. No manual change on the iPhone.
8. Publishing UI changes should similarly be a PR changing `scriptable/bin-widget.js`; after merging, a later successful widget execution downloads the code.
9. The loader should validate downloaded data **before** replacing the good cache; ideally use a safe temp/replace strategy. It should reject malformed/unexpected code and avoid destroying a working renderer. The current implementation makes an initial rollback attempt; assess its limitations and strengthen it before production.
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
scriptable/Bootstrap.js             One-time Scriptable-installed loader/cache/entry point.
scriptable/bin-widget.js            GitHub-hosted renderer, using Scriptable APIs.
data/calendar.json                Colour-coded 2026–27 Calendar B schedule.
schema/calendar.schema.json         Versioned schedule JSON Schema.
scripts/validate_schedule.py        JSON Schema + semantic consistency validation.
scripts/check_javascript.cjs        Parse Scriptable JS without executing it (dev-only Node).
tests/test_validate_schedule.py     Contract/validator regression tests, including 2028 leap day.
tests/bin-widget.test.cjs           Renderer behaviour tests with minimal Scriptable mocks.
tests/bootstrap.test.cjs            Manual/daily refresh and offline tests with in-memory APIs.
docs/data-contract.md               Field semantics, validation and annual parser workflow.
docs/github-updates.md              Current download process and planned cache safeguards.
.github/workflows/validate-schedule.yml   GitHub Actions PR/main validation.
```

Current repository has Python contract tests, JavaScript syntax checks, renderer tests and basic loader refresh/offline tests with Scriptable mocks in CI. There is **no device/layout simulator**, and cache corruption, invalid downloads and rollback still need broader coverage. The loader still uses basic on-device data validation and direct cache writes; `docs/github-updates.md` records the gaps and candidate-promotion plan. Do not say the widget was tested on HomeView: **the user's HomeView device had not yet arrived at the time this starter was created**. The user's Scrypted snapshot widget and parking JSON widget were working in Scriptable on an iPhone, but they are *separate projects* and do not establish HomeView compatibility.

## 6. Acceptance criteria / definition of done

- [ ] The one-time bootstrap installs in Scriptable and a small widget can select it with no Widget Parameter.
- [ ] The widget correctly displays the next Thursday-night reminder using Friday's services internally, including automatic garden waste and annual pauses, and month/year boundaries.
- [ ] The UI is horizontally/vertically centred, readable without truncation on a small widget, and doesn't depend on colour alone.
- [ ] The widget never displays an unsupported or fabricated pickup date, notably during the stated December/January disruption.
- [ ] Invalid or unavailable downloaded code/data does not wipe the last usable cache; first-run failure provides a helpful message.
- [ ] Remote data and code changes in `main` are adopted after a subsequent best-effort update check without reinstalling the bootstrap.
- [ ] CI rejects invalid JSON/schema, incorrect coverage, invalid colour values and clearly broken code; representative schedule-selection tests exist.
- [ ] README explains GitHub owner/repo configuration, the public-repo trust model, installation with no parameter, Friday collection/Thursday-night routine, confirmed garden membership, annual updates, offline/cache behaviour, limitations and troubleshooting.
- [ ] Test on a real iPhone first; **test HomeView when it becomes available**, documenting whether its standard Modular face hosts Scriptable and supports automatic refreshing. Do not imply that compatibility is proven until observed.

## 7. Suggested work in the IDE (do these in order)

1. Inspect all current source files and run existing validator before making changes: `python -m pip install 'jsonschema>=4.20,<5' && python scripts/validate_schedule.py`.
2. Review and, where appropriate, refactor pure date/collection-selection logic into testable functions. Extend tests for date boundaries, holiday exceptions and missing schedules. Preserve fixed-Friday selection, Thursday reminder, garden pause and icon coverage. Keep Scriptable-specific UI separate from pure logic where practical.
3. Review loader correctness around failed updates, validation, atomic writes, stale cache, module-load failure and rollback. Add tests/mocks where practical. **Never execute arbitrary downloaded source from an untrusted URL.**
4. Keep JS syntax, renderer behaviour and Python contract tests in CI; these run for widget/loader JS changes as well as schema/data changes. Add loader behaviour tests when implementing cache changes.
5. Confirm the UI in Scriptable's small-widget preview and on an iPhone. Later, validate on the actual HomeView Modular face.
6. Make changes in small reviewed commits/PRs; keep README, schema, example JSON and AGENTS.md aligned.

## 8. Implementation guardrails

- Scriptable's runtime is **not Node.js**. Use its documented APIs (`Request`, `FileManager`, `ListWidget`, `Font`, `Color`, `Size`, `SFSymbol`, `importModule`, `Script`, `config`, `args`). Do not use Node built-ins like `fs`, `process` or CommonJS `require` for runtime features. `module.exports` is specifically used for Scriptable module exports.
- Avoid hardcoding private URLs, credentials, or household-specific location data.
- Keep the widget usable without a new app, backend, token or subscription. Don't expand this into a multi-widget platform without asking.
- Any additional external fetching requires a privacy/security review; the desired cloud dependency is limited to downloading **public GitHub-hosted JS and calendar JSON**. Camera imagery remains local to other separate widgets and isn't part of this repo.
- Treat the uploaded calendar PDF as the authoritative source for **what it actually states**, and be transparent about uncertainty and holiday exceptions; do not silently replace it with assumed patterns.
- If a design or functionality change conflicts with an item above, explain the trade-off and update this brief after explicit agreement.
