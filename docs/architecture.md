# Shared source, five features, selectable widget views

The intended product is two Scriptable widgets sharing one GitHub-distributed
source tree: **Calendar + trains** and **Household** (packages, bins and drying).
See [the working design](design.md) and [two-widget SVG mockup](layout-preview.md).

`src/app.js` is the shared live entry point. It reads per-widget view settings
and delegates to `src/views/calendar-trains.js` or `src/views/household.js`.
There is no combined composition or default view. The two views use the existing
feature renderers with left-aligned text and leading feature icons.
Household polls its fixed Pi endpoints and supports 24/7 package takeover,
Thursday 08:00–23:59 bins and solar-gated drying advice. The Pi owns weather
polling and calculations; the phone receives a small status.

## Source layout

- `src/app.js` exports `render({ schedule })` and routes each invocation.
- `src/config.js` accepts `household`, `calendar-trains`, or
  `calendar-trains|AAA,BBB` or `calendar-trains|AAA,BBB|CCC,DDD` (fictional
  routes). Explicit view selection is required;
  empty, route-only, JSON and retired parameters return setup without provider
  access. View selection is never stored in a shared settings file.
  Household accepts only the bare view name, with no endpoint parameter.
- `src/views/calendar-trains.js` loads only trains and calendar events. Its refresh
  requests retain the train window and can advance to an event start/end.
  Compact icons use 12-point columns and 4-point gaps, aligned with the first line.
  This view requests zero left widget padding; top/bottom remain 8 and right 10.
  Standalone Household keeps the default 10-point horizontal padding;
  shared Household follows the same zero-left-padding compact rule.
- `src/views/household.js` loads package state, showing only the parcel alert
  on true and otherwise composing eligible Thursday bins and drying advice.
  Package failures remain explicit. It requests a refresh within five minutes,
  capped at local midnight, Thursday 08:00 and supplied solar/advice boundaries, 24/7. It never calls NRE, Calendar/CalendarEvent or their settings.
- `src/features/bins/model.js` selects explicit Friday entries and derives Thursday
  reminders without Scriptable UI globals or network access.
- `src/features/bins/render.js` draws bin details without the old title, defaulting to left alignment; the Household view
  supplies a larger icon above the text and opts into horizontal centring of
  both icon and every text row while bins are the only item. “Tomorrow” and
  “night” get separate centred rows to avoid left-aligned automatic wrapping. The
  shared Household layout uses a 12-point leading icon and 4-point gap, aligned
  with the first text line. Standalone package, drying and quiet states use the
  same centred icon-above-text rule as bins.
- `src/ui/` contains left-aligned text rows, icon/text feature blocks and the palette; `src/shared/` contains
  local calendar-day helpers.
- `src/features/trains/` isolates private on-device route configuration, a pure
  journey selector, a temporary direct NRE provider with a shared 15-minute cache,
  and two-line train entries (one departure for each of up to two routes). This provider can later move to the Pi.
- `src/features/packages/` owns the fixed Pi endpoint, response validation,
  a read-only GET provider and the alert/unavailable renderer. The user requested
  static configuration for easier HomeView setup. Both Pi provider URLs derive
  from `src/shared/config.js` (host and port). No package settings
  or state are persisted. Cached/candidate renders share one
  lookup per endpoint per execution; the next run always reads fresh state.
  `drying/` separately GETs compact advice, checks its expiry/solar window and
  renders it. Package takeover skips this lookup. It has the same per-execution
  request sharing, with no disk state or external weather access.
- `src/features/calendar/` uses native iOS calendar access, a private on-device
  selection covering shared/native event calendars and subscribed feeds, a pure next-two-events model with a seven-day lookahead and a compact section. It has no external
  feed request and does not persist or log event contents.
- `server/` (renamed from `pi/`) contains the TypeScript package webhook/state
  Express server, HTTP tests and Docker Compose deployment on port 9002. It is independent
  of widget downloads. Household queries fixed package/drying provider URLs.
  `weather.ts` retains the forecast and polls every 30 minutes during the drying
  solar window, sleeping until sunrise otherwise; `solar.ts` uses
  SunCalc and a private IANA timezone; `drying.ts` contains pure heuristics.
  See [the drying contract](drying.md).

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
Widget source has no npm dependencies, generated source or local/CI build step.
Its development checks use Node's standard library and Python jsonschema.
The separate server uses Express and SunCalc, installed by its Docker image.

The source/manifest checker parses every module and checks declared dependencies;
feature tests import modules through a test-only loader. Bootstrap integration
tests run its actual source loader against the real manifest and module graph
with native imports disabled, plus file mocks that reject overwriting moves.
No Node helper is shipped or downloaded to the phone. Export async functions from
source modules; top-level await is only supported in Bootstrap itself.

A one-time Bootstrap replacement is required to migrate from the earlier
single-file loader. Its legacy hand-written renderer remains at the old URL;
future widget features update automatically from `src/` on migrated devices.

## Feature behavior

View selection is implemented without changing Bootstrap. The pipe-delimited
route form retains native route validation; explicit invalid values never reuse
saved settings. Missing, unknown, retired and malformed parameters render setup
without provider access. A saved route/calendar identifier cannot select a view.
The installed Bootstrap offers an in-app management menu. Run/reset with no
explicit input asks for a view for that preview only; Shortcuts input retains the
same grammar. Choose calendar invokes the downloaded configureCalendar export
without the other providers. Background runs still require explicit host parameters. Both widgets share one source release; feature providers are invoked
only by the selected composition. Bootstrap still downloads the common manifest
and public council calendar as part of its source release.

Two-event calendar formatting and two-route/two-line trains are implemented.
Leading calendar/train/bin icons and left-aligned text are also implemented.
Package priority, Thursday-only bins and solar-gated drying are implemented.
The numerical drying heuristics and device layout still need real-world review.

| Situation | Calendar + trains | Household design |
| --- | --- | --- |
| Package detected, any hour | Both items remain visible | Package alert takes over this widget 24/7 |
| No package, Thursday 08:00–23:59 within drying window | Both items remain visible | Bins and drying together |
| No package, Thursday 08:00–23:59 outside drying window | Both items remain visible | Bins remain visible after dark |
| No package or active bins, within drying window | Both items remain visible | Drying advice |
| No package or active bins, outside drying window | Both items remain visible; train requests obey their own time window | Drying advice resumes at sunrise |

The drying window is sunrise inclusive until sunset minus one hour exclusive,
using local, date-appropriate solar times. Hide drying at the cutoff itself;
15:30 sunset gives a 14:30 cutoff. Bins stop at Friday 00:00 and package alerts
are eligible at any hour. The Pi uses Met Office hourly forecasts and SunCalc,
with private key/coordinates/timezone supplied through server/.env.

Calendar + trains shows two events above up to two route/status blocks with a
20-point minimum section gap and no divider. Both sections take their natural
heights; flexible spacers share spare height 1:2:1 above, between and below them,
on top of 8/20/8-point minimum gaps. Shared Household items use the same rule:
one flexible share at each edge and two in each middle gap, with 8-point outer
minimums and 20-point minimums between items (1:2:2:1 for three items).
Standalone Household items remain centred as one block. Household selects its
layout by visible item count, preserving holiday uncertainty and expired-calendar bin warnings.
Unavailable Pi data shows explicit warnings; it never reuses stale package
flags or positive drying advice. A quiet fallback is omitted beside active bins.

Keep per-view composition and feature visibility in the app layer. Keep provider
logic and pure models independent of native UI where practical. Widget source
modules remain in the manifest and update together. There is no extra backend,
code build, generated artifact or second source tree for the split.

The Pi server under `server/` now accepts package state on port 9002:
`POST /package` accepts a JSON Boolean `detected`. UniFi uses Custom
Content to send true, automatically supplying the JSON header and an envelope
with JSON-encoded `text`. The server decodes that field once; alarm metadata is
ignored. HomeKit sends false directly through the same endpoint. Every POST
requires a valid JSON object and application/json. There is no URL-flag mode,
raw-body route, health endpoint or Compose health check. `GET /package` returns
the current flag and last update time. The user configures the detection and
front-door automations on their devices.
This is a no-ML, unauthenticated LAN test service with in-memory state, reset to
false on restart. Weather polling is its only outbound provider; there is no camera access or controller login.
Malformed wrappers and non-Boolean values leave state unchanged. A top-level
`detected` takes precedence over wrapped content. Temporary webhook diagnostics
have been removed following the observed UniFi Test Alarm request.

It follows controller-proxy's local Docker Compose build pattern and runs native
TypeScript on Node 24 without generated JS. Express app/Router separation
follows guest-bedroom-control/server, with one Express JSON parser and a shared
JSON error handler; runtime dependencies are installed inside the image. Deployment is separate from widget
updates; the widget updater cannot deploy or restart this process. The widget
reads `GET /package` and `GET /drying`; it never clears state. The server's last webhook time
is not an expiry: a true flag remains active until a clear POST or server restart.
Authentication, persistence and a future train endpoint remain separate
work. Credentials, train routes and household location stay private. The fixed
package URL is explicitly authorized in source.
The temporary NRE provider continues to call its public endpoint directly.
See [server setup and API examples](../server/README.md).

Train requests run from 06:00 inclusive until 22:00 exclusive in the phone's
local timezone, including manual app runs. Outside those hours the provider
returns `Train updates resume at 06:00` before reading route settings or cached results;
there is no NRE request or cached departure display. The app requests refreshes
at 15-minute intervals during that window, capped at 22:00. Overnight the next
refresh is midnight for bin-day rollover, then 06:00, using calendar date
components so DST and year boundaries work correctly. The calendar model can
bring a refresh forward to its next event start/end, including overnight. That
extra execution still obeys the provider's no-NRE-outside-hours guard.

Household shows bins only on Thursday from 08:00 until midnight, normally
reading `Tonight`. Holiday warnings take priority. The model and legacy renderer
retain countdown support; the new composition does not expose it.

NRE results, including failures, are cached for 15 minutes across source releases
with an independent entry per private route. The old single-route settings
and cache remain readable; storing two routes never overwrites one route with
the other. This avoids duplicate requests during Bootstrap validation. A failed train request stays inside the feature and
does not reject an otherwise valid source release. GitHub source checks remain daily.

iOS controls widget execution. A webhook changing Pi state cannot guarantee an
immediate redraw. Live features need fresh/stale/error states and on-device refresh
testing, particularly for packages and departing trains.
