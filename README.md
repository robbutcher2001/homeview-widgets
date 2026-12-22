# HomeView Widgets

Two Scriptable widget views from one installed script: **Calendar + trains**
and **Household**. Each Home Screen widget selects its view through its own
Widget Parameter. Both share the same downloaded source and update mechanism.
Only these two explicit views are supported; there is no default or combined view.

![Two-widget design and alternative household states](docs/layout-preview.svg)

See [the design decisions](docs/design.md) and [mockup notes](docs/layout-preview.md).
The earlier static Scriptable preview has been removed. Bootstrap loads the
real widget; mockup examples exist only in the SVG and documentation.

Install one [Bootstrap.js](scriptable/Bootstrap.js) script in Scriptable. It
fetches the widget source and calendar directly from this public GitHub repo and
keeps a local working copy. **No build step, npm install or generated files.**

## Current status

The entry-point split is implemented with real data and the existing renderers:
**Calendar + trains** shows up to two calendar events above one next train per
configured route (up to two routes); **Household** shows package alerts, Thursday bin
reminders and Pi-calculated drying advice, with no train or calendar access.
Blank, old route-only, JSON and retired view parameters show setup without calling providers.

The train entries use two lines: departure/route, then explicit status. Calendar
and train icons use 12-point columns with a 4-point gap, aligned with their first
text line. Calendar + trains keeps zero left padding, confirmed by the user on
HomeView, with 8 points of fixed top/bottom padding and 10 on the right. Calendar
and trains take their natural heights. Spare height is shared 1:2:1 above,
between and below them, so all three gaps shrink as content grows, down to
8/20/8-point minimums. HomeView may add host margins.
Standalone Household states keep normal horizontal padding. Shared Household
uses the same compact top-aligned icons and zero left padding when a package
warning and bins share it, and when bins/drying share the slot. It also shares
spare height 1:2:1 for two items, or 1:2:2:1 for three, with 8-point outer
minimums and a 20-point minimum between items. A single Household item (bins, package, drying
or its quiet fallback) uses a 24-point icon above centred text with a
10-point gap; the icon and each text line are horizontally centred. Count status items,
not the number of lines their text wraps onto. “Tomorrow”
and “night” use separate centred rows so wrapping cannot left-align “night”.
Household now polls the fixed Pi package endpoint: a detected
package takes over its entire slot, day or night. Otherwise, bins show on
Thursday from 08:00 to midnight, alongside eligible drying advice. Outside the
solar window, an empty Household slot says **Drying advice resumes at sunrise**.

| Feature | Intended behaviour | Status |
| --- | --- | --- |
| Bins | Thursday 08:00–23:59 in Household, alongside eligible drying advice | Implemented; device transition checks pending |
| Packages | A 24/7 “Package outside!” alert occupying Household when detected | Pi polling and takeover implemented; device refresh/layout checks pending |
| Trains | Next train for each of up to two private routes, with explicit status | Direct NRE test active; Pi migration planned |
| Drying | Actionable advice from sunrise until one hour before sunset, using rain, humidity, temperature and wind | Pi polling, solar rules and advice implemented; device/threshold checks pending |
| Calendar events | Up to two events through seven days ahead from one on-device calendar | Native-calendar section; device selection/permission/layout test pending |

The user confirmed iPhone Home Screen rendering on 4 December 2026. A HomeView
photo on 16 December 2026 also shows calendar events, two live train rows with
explicit on-time status and bins. That photo prompted the tighter icon spacing
and bin reminder alignment changes; this revised layout still needs device
review. HomeView refresh reliability, offline behaviour and all display states
have not been established.

## Display priorities

- **Calendar + trains:** keep both items visible in their own widget; train
  lookups remain limited to 06:00–22:00.
- **Household:** a detected package takes over this widget **24/7** until
  cleared. Otherwise, bins show **Thursday 08:00–23:59**, including after dark.
- Show drying advice from **sunrise until one hour before sunset**, alongside
  bins when both are eligible. A 15:30 sunset means a 14:30 cutoff.
- Outside the drying window, with no bins or package, the working quiet-state
  message is **Drying advice resumes at sunrise**. The alert uses text; no
  camera image is fetched. The Pi supplies date-appropriate solar times and advice.

See [architecture and next steps](docs/architecture.md) for the feature boundaries
and the [Pi package-state server](server/README.md).

## Install or upgrade

1. Open [Bootstrap.js](scriptable/Bootstrap.js), copy its contents into a new
   Scriptable script and name it **HomeView**. If upgrading, replace the contents
   of your existing Bootstrap script instead.
2. The GitHub settings already point to `robbutcher2001/homeview-widgets` on
   `main`. Change `OWNER`, `REPO` and `REF` only if using a different repository
   or branch. The repository must be public for the current loader.
3. Run the script inside Scriptable while online. Choose **Run widget**, then
   **Calendar + trains** or **Household** for this preview. It downloads the source
   and calendar, then opens a small-widget preview. No default view is saved.
4. Add two small Scriptable widgets to the iPhone Home Screen and select the
   **same HomeView script** for both. Set their Widget Parameters using the table
   below. Enter your real route only on the phone. Configured train routes are
   saved locally so later app previews and view selectors can reuse them.
5. For calendar events, open the script and choose **Choose calendar**. Allow
   calendar read access and select the intended calendar. Shared iCloud calendars
   and subscribed feeds are supported. **Keep current** retains your selection.
   Run widget previews use that saved selection without reopening the picker.
   Until configured, the calendar row says **Select calendar in app**.

## Select each widget's view

Use one plain-text Widget Parameter per widget:

| Widget | Widget Parameter |
| --- | --- |
| Calendar + trains, setting a private route | `calendar-trains\|AAA,BBB` |
| Calendar + trains, setting two private routes | `calendar-trains\|AAA,BBB\|CCC,DDD` |
| Calendar + trains, using saved routes | `calendar-trains` |
| Household | `household` |

The route codes above are fictional: enter your own three-letter CRS codes only on the phone.
Spaces around the delimiter and station codes are trimmed; view names and codes
are normalised. An explicitly invalid route shows **Set train route** and never
falls back to saved routes. Duplicate routes and more than two routes are
rejected. With no explicit routes, the saved one- or two-route selection is used.
Household needs only `household`, with no extra fields. It polls the fixed Pi
URLs derived from [shared widget configuration](src/shared/config.js), and
never reads or changes train/calendar settings. Change `PI.host` and `PI.port`
there if the Pi moves; no endpoint settings file or
on-device URL entry is used.

Only explicit view names are accepted. Blank, route-only, JSON, unknown or
retired parameters show **Set widget view** without provider access. There is no
combined renderer, alias, saved default view or migration back to that view.
Each field after `calendar-trains` must be a valid route; a calendar-name field
is not supported yet. Calendar selection still uses the in-app setup below.

### In-app menu and previews

Opening the script inside Scriptable shows a menu before any downloaded source
runs. Home Screen/HomeView executions never show it:

- **Run widget:** checks GitHub and previews the widget. With no input parameter,
  choose Calendar + trains or Household for this preview only. With an existing
  Widget Parameter or Shortcuts input, use that explicit configuration. No shared
  view default is saved and the host's widget parameters are unchanged.
- **Choose calendar:** opens calendar selection and previews its event rows,
  without train, package or weather access. No view parameter is needed.
- **Clear source cache and re-download:** removes the downloaded source/calendar,
  old release folders and recovery pointers, then downloads a fresh copy, even
  when GitHub's revision is unchanged. This affects every script sharing the
  cache. Calendar selection, train routes and train-response caches are kept.

Reset requires internet and removes offline source backups. If no parameter is
supplied, choose a view to preview after reset. Cancelling either menu leaves
storage untouched. If the subsequent download fails, the source cache stays
empty and the script shows a download error until a successful online run.

**Replace the installed Bootstrap once to gain this menu.** The downloaded source
also needs this release for calendar setup and preview controls; publish/merge
it before installing the new Bootstrap. Older module-aware Bootstraps continue
rendering widgets, but retain their previous manual calendar-picker behavior.
Future source/calendar updates still download automatically without reinstalling.

Shortcuts can still pass the normal pipe-delimited parameter to **Run Script**
with **Run in App** enabled. The menu then uses that explicit input for previews.
See Scriptable's [input parameter documentation](https://scriptable.app/docs/reference/args/).

### Retire old widget configuration

1. After the new release is published, replace each old Home Screen/HomeView
   Widget Parameter with one of the supported strings above. Widget Parameters
   belong to the host and cannot be cleared by deleting a repository file.
2. Run Bootstrap online to download the new release. Bad/retired parameters show
   setup from the new release; they do not trigger fallback to an old renderer.
3. There is no combined-view settings file to delete. The saved train route,
   calendar identifier and route-keyed NRE cache are feature settings used by
   Calendar + trains; retain them unless you want to reconfigure those features.
4. For a strict removal of old downloaded source, open Bootstrap and choose
   **Clear source cache and re-download** while online. This also removes rollback
   releases; automatic source updates retain them for offline recovery.

For an older Bootstrap without the menu, this temporary Scriptable script
remains an emergency alternative (run Bootstrap online afterwards):

```js
const fm = FileManager.local();
const path = fm.joinPath(fm.documentsDirectory(), "homeview-bin-widget-cache");
if (fm.fileExists(path)) fm.remove(path);
Script.complete();
```

This affects every Bootstrap sharing that cache, preserves the separate private
feature settings, and requires an online download afterwards. Without this
one-time clear, an old installed Bootstrap may still render an old release if a
source update fails; the new release never imports files from those old folders.

**Upgrading from the old single-file loader requires replacing Bootstrap once.**
After that, source and calendar updates download automatically. Bootstrap itself
is installed locally, so changes to that file still require manual replacement.
Older loaders continue using the retained legacy `scriptable/bin-widget.js`.

## How updates work

1. Bootstrap tries the cached source and calendar.
2. When an update check is due, it resolves `main` to a commit SHA through the
   public GitHub API. An unchanged commit needs no further downloads.
3. For a new commit, it fetches [widget-manifest.json](scriptable/widget-manifest.json)
   and every listed module/data file from that same revision.
4. It checks the files, saves a separate local release, loads `src/app.js` and
   renders it. Modules run once per release/run in Bootstrap's JavaScript context,
   using a cached relative importer instead of recursive native imports. A successful render allows the new release to become active.
5. Failed updates use the working cache. With no usable cache, the widget shows
   **Download failed / Run in Scriptable online**.

Background runs normally check once the last successful check is at least 24
hours old. A non-cancelled in-app menu action forces a source check immediately.
Calendar + trains requests a visual refresh every **15 minutes
from 06:00 until 22:00**, using the
phone's local time, with a separate 15-minute cache for NRE responses. At closing,
the next requested refresh is midnight for bin-day rollover, then 06:00 to resume
train updates. An upcoming calendar event start/end can bring that refresh
forward, including overnight, without making an NRE request. iOS controls actual execution, so neither refreshes nor source
checks have guaranteed timing. A widget that runs late requests trains
when it next executes; no background timer polls NRE independently. Future
package events will not guarantee an immediate widget redraw.

Household requests refreshes every
**five minutes, 24/7**, or at local midnight if sooner. Every execution makes a
fresh package GET and (unless a package takes over) a drying GET; Bootstrap's cached/candidate renders share one lookup per endpoint
within that execution. Earlier solar/advice or Thursday 08:00 boundaries can
advance this refresh. This is a refresh request, not a guaranteed timer.
It does not poll NRE or read native calendars. All views share the same source
cache and daily update check state.

The loader performs basic calendar checks; full schema and semantic validation
happen in the repository. Downloaded source runs with Scriptable's permissions,
so reviewed changes and a protected default branch are recommended. Station
routes, household locations and credentials stay private. The package Pi URL is
static in `src/shared/config.js` at the user's request.
The [Pi server](server/README.md) uses Docker Compose and has a separate
deployment process; widget updates do not deploy server changes.

See [download, cache and recovery details](docs/github-updates.md).

## Live train test

The widget POSTs to `https://jpservices.nationalrail.co.uk/journey-planner` for
**your privately configured origin and destination**, with `directTrains: true`
and the current UTC time as `outwardTime.travelTime`. The route and time are sent to NRE; no
credentials, camera data or private Pi endpoints are involved in this test.

Example train entry: **12:45 AAA → BBB**, then **Cancelled** on its second line. On-time results are green; delayed,
cancelled and unknown statuses use amber and explicit text. Services already
departed are filtered out. A delayed service can remain eligible after its
scheduled time when a future live departure is supplied.

Train lookups run only from **06:00 inclusive until 22:00 exclusive**, in the
phone's local timezone, including manual app runs. Overnight the row reads
**Train updates resume at 06:00**, without showing cached departures or making an NRE
request. The first execution after 06:00 can fetch fresh data.

Each route's response is cached locally for 15 minutes, shared across cached/candidate
source renders. Failures also wait 15 minutes before retrying and show **Trains
unavailable**, without retaining an expired “On time” claim. Empty eligible
results show **No direct trains**. Manual app runs force GitHub source checks;
they still respect the train cache interval.

Train times use the phone's local timezone (intended for UK use). The provider
is isolated under `src/features/trains/` for later replacement with a Pi endpoint.

Routes have no defaults in public source. Only validated routes are stored in
`homeview-trains-settings.json` under Scriptable's local documents directory;
the response cache is local too and is keyed by route. Each route keeps its own response and failure timestamp, so switching or
reordering routes reuses only their matching fresh entries. Old single-route
settings and cache files remain readable. An invalid
explicit route shows **Set train route** instead of silently reusing saved settings.
These private files are excluded by `.gitignore`; do not copy real routes into
source, docs or fixtures. Tests use fictional station codes.

## Troubleshooting

If the widget is blank, confirm the Home Screen widget selects the installed
Bootstrap script, then run it inside Scriptable and inspect any console warnings.
After replacing Bootstrap, reselect the script in the Home Screen widget. Missing
train settings show **Set train route**; failed requests show **Trains unavailable**.
Keep the private Widget Parameter out of shared screenshots and console output.

## Calendar event prototype

The extra item reads from one event calendar in iOS, using native Scriptable
APIs. Select it on the phone; shared iCloud calendars, normal event calendars and
subscribed feeds are all eligible. The picker does not filter by `isSubscribed`; there is no calendar feed
URL or real identifier in the repository. Only the selected identifier is saved
in local `homeview-calendar-settings.json`. Event content is not written to a
widget cache, log or GitHub, and no event is created or edited.

To change calendars, open the script and choose **Choose calendar**, then select
another calendar. Run widget previews retain the saved selection.
The current calendar is marked in the picker; **Keep current** dismisses it
without changing anything. The picker appears at most once per script execution,
even when Bootstrap renders both cached and updated source. Home Screen runs
use the saved selection without prompting. Removing a Home Screen widget or
creating another Bootstrap script does not clear Scriptable's shared local settings.

The query covers local today through the end of the seventh day ahead, for
that one calendar only. It shows up to two ongoing/upcoming events in start-time
order; ended events are omitted. Fictional rows: **Tomorrow: Sample event**,
**Fri: Another thing**, or **Today 14:00: Sample event**. Events beyond tomorrow
use abbreviated local weekdays rather than dates, including across year changes.
Timed events keep
their start time; ongoing timed events use **Now 11:30: Sample event**. All-day
events omit the time and “all day” label. Empty results say **No events within
7 days**. Each event wraps to at most two lines. Flexible space above, between and
below the sections shares spare height 1:2:1, with 8/20/8-point minimum gaps and
no divider. Long titles and two-route
readability still need device review.

Calendar access errors display **Calendar unavailable · open app** while the
other items keep working. iOS handles recurring-event expansion and subscription
sync. Calendar events are read each time the widget runs, and the displayed events'
start/end can request an earlier refresh. iOS controls the actual timing.
See [calendar module details](src/features/calendar/README.md).

## Current bin behaviour

The household has Friday collections and puts bins out on Thursday night. The
renderer selects Friday's explicit calendar entry internally and displays no
separate collection-date row. No weekday or garden-subscription parameter is
needed; garden waste is included automatically for this subscribing household.

- Household shows bins only **Thursday 08:00 through 23:59:59**. The reminder is
  **Tonight**, unless a holiday warning takes priority. The underlying model and
  legacy renderer retain countdown support; Household no longer shows the countdown.
- Green calendar pattern: **Refuse + recycling** and **Food + paper**.
- Blue calendar pattern: **Food + paper** and **+ Garden waste**.
- Normal service text is green, **Tonight** is warm red, and warnings are amber,
  against a dark navy background. The old heading stays removed; a bin icon sits above the reminder/services when bins are the only item.
- During the annual garden break, show **Garden waste paused**. During the
  council's Christmas/New Year disruption, show a council-check warning rather
  than guessing a replacement date.
- When dates run out, show **No dates / Update calendar**; never extrapolate the
  collection pattern.

The current [calendar.json](data/calendar.json) covers **1 December 2026 through
30 November 2027**, transcribed from the council's Calendar B PDF. The printed
holiday disruption is **25 December 2026 through 9 January 2027**. Source PDFs
stay outside the repo and are not needed at runtime.

For the next year, obtain the correct Calendar B PDF, update the JSON without
assuming the same alternating pattern or holiday rules, validate it and visually
review the dates against the PDF before merging. The year-independent
[calendar schema](schema/calendar.schema.json) remains version 1. See the
[data contract and annual update workflow](docs/data-contract.md).

## Repository layout

```text
scriptable/Bootstrap.js          Installed loader, cache and entry point
scriptable/widget-manifest.json Downloaded module/data paths
scriptable/bin-widget.js         Legacy renderer for older bootstraps
src/app.js                      Per-widget view routing and setup fallback
src/config.js                   View/route Widget Parameter parsing
src/views/                      Calendar + trains and package/bins Household compositions
src/features/bins/              Collection selection and bin rendering
src/features/calendar/          Private calendar selection and temporary event row
src/features/packages/          Fixed Pi endpoint, package polling and alert rendering
src/features/trains/            NRE request/cache, selection and train row
src/features/drying/            Compact Pi advice provider, validation and renderer
src/shared/                     Shared date helpers
src/ui/                         Shared layout and colours
data/calendar.json              Council collection schedule
schema/                         Calendar and manifest JSON contracts
server/                         TypeScript package-state server and Docker Compose
scripts/                        Development validation tools
tests/                          Calendar, renderer and loader tests
docs/                           Architecture, updates and data contract
.github/workflows/              Existing validation and test checks
AGENTS.md                       Detailed project brief for coding agents
```

## Package-state server v1

The household-local service now lives in [`server/`](server/README.md), renamed
from `pi/`. It follows controller-proxy's local Docker Compose build pattern,
listens on **9002**, and uses Express with TypeScript running directly on Node 24
without generated JS. App/Router separation follows guest-bedroom-control/server.

```sh
docker compose -f server/compose.yaml up --build -d
```

- `POST /package` with `{"detected":true}` or `{"detected":false}`
  sets or clears the flag; `Content-Type: application/json` is required.
- UniFi uses **Custom Content** to POST `{"detected":true}`; HomeKit
  clears it with the same JSON shape and false. Protect supplies the JSON header
  automatically and wraps Custom Content as a JSON string in `text`; the server
  decodes that wrapper. No query-flag mode is provided.
- `GET /package` returns the flag and last update time. State is in memory and
  starts false on each restart. There is no health endpoint or Compose health check.

This is an unauthenticated LAN test service. Configure the Protect alarm and
HomeKit door-open automation on your devices; see [deployment, curl examples
and checks](server/README.md). The widget only reads the flag; it never clears it
or fetches camera footage.

Weather configuration is defined under
[`server/.env.example`](server/.env.example). Keep the real Met Office key and
forecast coordinates in `server/.env` on the Pi. The Pi fetches Global Spot at
startup when inside the drying window and every 30 minutes while active. It
pauses at sunset minus one hour and wakes with a fresh fetch at sunrise. The
forecast stays on the Pi, which returns compact advice through `GET /drying`. Household GETs it on each non-package execution. Deploy
the server before the widget update. See [rules, messages and contract](docs/drying.md). See [weather setup and connection test](server/README.md#private-weather-configuration).

### Enable package alerts in Household

Set the Household Widget Parameter to **`household`**. Its Pi host and port are
static in [shared configuration](src/shared/config.js) for easy HomeView setup;
package and drying providers both use them.
The device must be able to reach the Pi, normally on the same LAN or through
your private VPN. Allow local-network access if iOS prompts. You can also pass
`household` as Shortcuts input for an in-app preview. Household source updates
need no Bootstrap replacement; the management menu described above does.

- **Detected:** show an amber parcel icon above two centred rows, **Package**
  and **outside!**, hiding bins at any hour.
- **Not detected:** restore the normal centred bins display.
- **Unreachable or invalid response:** show **Packages unavailable** in amber
  alongside bins, with compact leading icons. This means unknown state, not a
  confirmed absence. When away from the LAN without a VPN this is expected.

Responses must contain Boolean `detected` and nullable UTC ISO `updatedAt`.
The initial server state (`false`, `null`) is valid. The timestamp records the
last webhook, not an expiry; an old positive flag remains active until cleared.
Package results are not persisted on the phone, so failed runs never reuse an
old alert or a stale “no package” result. A server restart resets the flag to
false. No package settings or state files are written; request URLs/bodies are
not logged.

The widget asks to refresh after five minutes, including overnight; iOS/HomeView
can run it later. Server webhooks do not push a redraw. Manually running a
Household preview makes a fresh lookup. Once published, test setting and clearing
the flag using the curl examples, then check the alert and normal state on the
actual device. See [package feature details](src/features/packages/README.md).

## Development

Edit plain JavaScript under `src/`, using literal relative `importModule()` calls
and `module.exports`. Modules export async functions instead of awaiting at the
top level. Add/remove paths in the manifest when modules change and
commit them with the source. After merging to `main`, run Bootstrap inside
Scriptable to check immediately, or wait for a background update check.

JavaScript checks use Node.js 22+ and its standard library:

```sh
node scripts/check_javascript.cjs
TZ=Europe/London node --test tests/*.test.cjs
```

Calendar validation uses Python 3.10+ with `jsonschema`; see the
[setup and validation commands](docs/data-contract.md#validation). Existing CI
validates the contracts, source dependencies and behaviour. It does not build or
publish artifacts. Mocked tests cannot verify native Scriptable layout or
HomeView compatibility.
