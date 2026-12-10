# One installed bootstrap, five source feature folders

On `feat/layout-preview`, `src/app.js` temporarily renders static fictional
examples from `src/ui/layout-preview.js`. The live composition documented here is
retained as `src/live.js` and remains covered by the existing feature tests.
See [the preview test and cache caveats](layout-preview.md). This branch does not
implement live priority switching or the proposed Thursday-evening cutoff.
The current [working design decisions](design.md) supersede the historical
full-widget package takeover table below for future implementation: calendar
and trains stay in the upper section, while packages take over the lower one.

The intended product is one dynamic widget with bins, package alerts, train
information, drying advice and calendar events. The current prototype combines a
direct NRE train request, the existing bin countdown and a temporary next-event
row from an on-device event calendar. Packages and drying remain planned.

## Source layout

- `src/app.js` exports `render({ schedule })`, composing trains, bins and a calendar-event row.
- `src/features/bins/model.js` selects explicit Friday entries and derives Thursday
  reminders without Scriptable UI globals or network access.
- `src/features/bins/render.js` draws the bin details without the old title/icon.
- `src/ui/` contains centred rows/icons and the palette; `src/shared/` contains
  local calendar-day helpers.
- `src/features/trains/` isolates private on-device route configuration, a pure
  journey selector, a temporary direct NRE provider with a shared 15-minute cache,
  and the train row. This provider can later move to the Pi. `packages/` and
  `drying/` reserve future feature boundaries.
- `src/features/calendar/` uses native iOS calendar access, a private on-device
  selection covering shared/native event calendars and subscribed feeds, a pure next-event model and a temporary extra row. It has no external
  feed request and does not persist or log event contents.
- `pi/` reserves the future private service boundary, with no server implemented.

## No build step

All widget modules are plain JavaScript, using literal relative `importModule()`
calls and `module.exports`. `scriptable/widget-manifest.json` lists the entry
(`src/app.js`), every widget module and the calendar file. Add/remove file paths
there when adding/removing modules; ordinary edits need no manifest version bump.

Bootstrap resolves the configured GitHub ref to a commit and downloads the
manifest/tree at that SHA, preserving the directory structure locally. A loader
injects a manifest-scoped relative importer into each source module's synchronous
Function wrapper. Exports are cached once per module/release/run in Bootstrap's
own JavaScript context. No source transformation or output file is generated.
Native recursive imports stopped the observed Home Screen run before rendering;
the revised loader bypasses them. It stages, loads and
renders a candidate before selecting it as the active cache. See `github-updates.md` for update and recovery details.
There is no npm dependency, generated source or local/CI build step. Development
checks and tests use only Node's standard library and Python's existing jsonschema.

The source/manifest checker parses every module and checks declared dependencies;
feature tests import modules through a test-only loader. Bootstrap integration
tests run its actual source loader against the real manifest and module graph
with native imports disabled, plus file mocks that reject overwriting moves.
No Node helper is shipped or downloaded to the phone. Export async functions from
source modules; top-level await is only supported in Bootstrap itself.

A one-time Bootstrap replacement is required to migrate from the earlier
single-file loader. Its legacy hand-written renderer remains at the old URL;
future widget features update automatically from `src/` on migrated devices.

## Next feature stage

The previous baseline priority plan is below. Calendar events are now a fifth
desired item: their final placement/visibility and the earlier three-item maximum
are undecided. The current extra row is explicitly a test, not this final policy.

| Situation | Intended feature items |
| --- | --- |
| Package detected | Package alert only, occupying the widget |
| No package, daytime Thursday | Trains, drying, bins |
| No package, other daytime | Trains, drying |
| No package, Thursday night | Trains, bins |
| No package, other night | Trains |

This policy is not active yet. Bins still appear every day with their countdown;
the train test removes only their title/icon to make space. The route comes from
a private Widget Parameter, direct trains only; there is no real station code or
name in the repository. Confirm the night boundary, package clear action and Pi
connectivity before implementing the remaining integrations. Preserve holiday
uncertainty and expired-calendar fallbacks when bins become a Thursday-only item.

Keep global exclusive-mode/visibility rules in the app layer rather than letting
features hide one another. Keep feature data and decisions independent of native
UI APIs. All widget modules stay inside the declared `src/` tree and update together.

The proposed Pi service can receive package events and normalize train/weather
responses with separate freshness timestamps. Credentials, private endpoints and
household location belong in private settings, never this public repository.
Server deployment is a separate concern; the widget updater cannot deploy a Pi
process. No Pi dependency is enabled; the temporary NRE provider calls the public
journey-planner endpoint directly with station codes and the current request time.

Train requests run from 06:00 inclusive until 22:00 exclusive in the phone's
local timezone, including manual app runs. Outside those hours the provider
returns `Train updates from 06:00` before reading route settings or cached results;
there is no NRE request or cached departure display. The app requests refreshes
at 15-minute intervals during that window, capped at 22:00. Overnight the next
refresh is midnight for bin-day rollover, then 06:00, using calendar date
components so DST and year boundaries work correctly. The calendar model can
bring a refresh forward to its next event start/end, including overnight. That
extra execution still obeys the provider's no-NRE-outside-hours guard.

The temporary bin countdown reads `Bins in X days`; Wednesday and Thursday retain
`Tomorrow night` and `Tonight`. Holiday warnings continue to take priority.

NRE results, including failures, are cached for 15 minutes across source releases
and keyed by the private route
to avoid duplicate requests during Bootstrap validation. A failed train request stays inside the feature and
does not reject an otherwise valid source release. GitHub source checks remain daily.

iOS controls widget execution. A webhook changing Pi state cannot guarantee an
immediate redraw. Live features need fresh/stale/error states and on-device refresh
testing, particularly for packages and departing trains.
