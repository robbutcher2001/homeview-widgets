# HomeView Widgets

**Layout preview branch:** `feat/layout-preview` runs a static two-section mock
with fictional content. Change Bootstrap's `REF` to `"feat/layout-preview"` and
run it inside Scriptable while online. The default is the most crowded normal
state: two calendar lines, two train lines, and three bin lines. Feature icons
lead each item, and the upper/lower sections have a 2:1 height allocation.
See [the sketch, optional scenarios and return-to-main instructions](docs/layout-preview.md).
The [design decisions](docs/design.md) record the intended real implementation
as the mockups evolve.
The live app described below is retained in `src/live.js`; this branch's
downloaded `src/app.js` displays the static preview instead.

![Layout sketch with bins, package and drying variants](docs/layout-preview.svg)

One dynamic Scriptable widget for household information: bins, package alerts,
trains to London, outdoor washing advice and calendar events. Designed for a small square widget,
with information shown according to its priority and the time of day.

Install one [Bootstrap.js](scriptable/Bootstrap.js) script in Scriptable. It
fetches the widget source and calendar directly from this public GitHub repo and
keeps a local working copy. **No build step, npm install or generated files.**

## Current status

The prototype combines **bins, trains and a next-calendar-event row**. The train
row sits above the existing bin reminder/services, with the bin icon/title
removed, and the extra calendar item sits below them. This is a test layout.
The bin countdown still appears throughout the week; the final priorities and
visibility rules remain to be designed.

| Feature | Intended behaviour | Status |
| --- | --- | --- |
| Bins | A Thursday-only line showing which bins to put out that night | Compact details active; Thursday-only visibility planned |
| Packages | A text alert such as “Package outside!” occupying the whole widget when detected | Planned; Pi webhook/state service not built |
| Trains | The next train from the local station to London, with on-time, delayed or cancelled status | Direct NRE test active with a private route; Pi migration planned |
| Drying | Actionable advice such as “Good drying until 3pm”, based on rain, humidity, temperature and wind | Planned; weather integration not connected |
| Calendar events | Next event from one event calendar on the iPhone, including shared calendars | Temporary native-calendar row; device selection/permission/layout test pending |

The revised loader renders on the iPhone Home Screen, confirmed by the user
and screenshot on 4 December 2026. The shown layout is centred and readable,
including the train row and bin details. The train row shows **Trains
unavailable**, so live train retrieval on the device still needs checking.
HomeView compatibility has not been verified.

## Planned display priorities

- A detected package takes over the widget and hides all other items. The alert
  uses text; no camera image is fetched.
- Otherwise, keep a train row (live updates from 06:00 until 22:00), drying
  advice during the day, and bins on Thursdays.
- Calendar events are a fifth desired item. Their final priority/visibility and
  the previous three-item maximum need revisiting. The current added row is a
  prototype; the drying night boundary and stale-data policy also remain open.

See [architecture and next steps](docs/architecture.md) for the feature boundaries
and planned Pi service.

## Install or upgrade

1. Open [Bootstrap.js](scriptable/Bootstrap.js), copy its contents into a new
   Scriptable script and name it **HomeView**. If upgrading, replace the contents
   of your existing Bootstrap script instead.
2. The GitHub settings already point to `robbutcher2001/homeview-widgets` on
   `main`. Change `OWNER`, `REPO` and `REF` only if using a different repository
   or branch. The repository must be public for the current loader.
3. Run the script inside Scriptable while online. It downloads the source and
   calendar, then opens a small-widget preview.
4. Add a small Scriptable widget to the iPhone Home Screen and select that script.
   Set **Widget Parameter** to your origin and destination CRS codes, separated by
   a comma: `AAA,BBB` (fictional placeholders; enter your own codes on the phone).
   Until configured, the train row shows **Set train route** and makes no request.
   Bins need no parameter. After the widget runs with a valid route, it saves it
   locally so later Scriptable app previews can reuse it.
5. For calendar events, run Bootstrap inside Scriptable, allow calendar read
   access and choose the intended calendar. Shared iCloud calendars and subscribed
   feeds are both supported. Each manual run offers the picker again; choose
   **Keep current** to retain your selection. Until configured, the extra row
   says **Select calendar in app**.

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
hours old. Running inside Scriptable forces a source check immediately. The app
requests a visual refresh every **15 minutes from 06:00 until 22:00**, using the
phone's local time, with a separate 15-minute cache for NRE responses. At closing,
the next requested refresh is midnight for bin-day rollover, then 06:00 to resume
train updates. An upcoming calendar event start/end can bring that refresh
forward, including overnight, without making an NRE request. iOS controls actual execution, so neither refreshes nor source
checks have guaranteed timing. A widget that runs late requests trains
when it next executes; no background timer polls NRE independently. Future
package events will not guarantee an immediate widget redraw.

The loader performs basic calendar checks; full schema and semantic validation
happen in the repository. Downloaded source runs with Scriptable's permissions,
so reviewed changes and a protected default branch are recommended. Keep private
endpoints, household locations and credentials outside this public repository.
The planned Pi service will have a separate deployment process.

See [download, cache and recovery details](docs/github-updates.md).

## Live train test

The widget POSTs to `https://jpservices.nationalrail.co.uk/journey-planner` for
**your privately configured origin and destination**, with `directTrains: true`
and the current UTC time as `outwardTime.travelTime`. The route and time are sent to NRE; no
credentials, camera data or private Pi endpoints are involved in this test.

Example row: **12:45 BBB · Cancelled**. On-time results are green; delayed,
cancelled and unknown statuses use amber and explicit text. Services already
departed are filtered out. A delayed service can remain eligible after its
scheduled time when a future live departure is supplied.

Train lookups run only from **06:00 inclusive until 22:00 exclusive**, in the
phone's local timezone, including manual app runs. Overnight the row reads
**Train updates from 06:00**, without showing cached departures or making an NRE
request. The first execution after 06:00 can fetch fresh data.

The response is cached locally for 15 minutes, shared across cached/candidate
source renders. Failures also wait 15 minutes before retrying and show **Trains
unavailable**, without retaining an expired “On time” claim. Empty eligible
results show **No direct trains**. Manual app runs force GitHub source checks;
they still respect the train cache interval.

Train times use the phone's local timezone (intended for UK use). The provider
is isolated under `src/features/trains/` for later replacement with a Pi endpoint.

Routes have no defaults in public source. A valid Widget Parameter is stored in
`homeview-trains-settings.json` under Scriptable's local documents directory;
the response cache is local too and is keyed by route. Changing the parameter
fetches the new route without reusing the old route's cached data. An invalid
parameter shows **Set train route** instead of silently reusing saved settings.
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

To change calendars, run Bootstrap inside Scriptable and choose another one.
The current calendar is marked in the picker; **Keep current** dismisses it
without changing anything. The picker appears at most once per script execution,
even when Bootstrap renders both cached and updated source. Home Screen runs
use the saved selection without prompting. Removing a Home Screen widget or
creating another Bootstrap script does not clear Scriptable's shared local settings.

The query covers today through 365 calendar days ahead, for that one calendar
only. It shows an ongoing event first, otherwise the earliest upcoming event.
Example fictional rows: **Now: Sample event**, **Next: Today 14:00 · Sample event**,
or **Next: Tomorrow, all day · Sample event**. Empty results say **No events within
365 days**. The row wraps to at most two lines; this is not the final design.

Calendar access errors display **Calendar unavailable · open app** while the
other items keep working. iOS handles recurring-event expansion and subscription
sync. Calendar events are read each time the widget runs, and the next event's
start/end can request an earlier refresh. iOS controls the actual timing.
See [calendar module details](src/features/calendar/README.md).

## Current bin behaviour

The household has Friday collections and puts bins out on Thursday night. The
renderer selects Friday's explicit calendar entry internally and displays no
separate collection-date row. No weekday or garden-subscription parameter is
needed; garden waste is included automatically for this subscribing household.

- Reminder: **Bins in X days**, then **Tomorrow night** on Wednesday and **Tonight**
  on Thursday. Thursday counts until the end of its local day.
- Green calendar pattern: **Refuse + recycling** and **Food + paper**.
- Blue calendar pattern: **Food + paper** and **+ Garden waste**.
- Normal service text is green, **Tonight** is warm red, and warnings are amber,
  against a dark navy background. The title and icon are removed for the train test.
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
src/app.js                      Static layout-preview entry point on this branch
src/live.js                     Retained live train/bin/calendar app
src/features/bins/              Collection selection and bin rendering
src/features/calendar/          Private calendar selection and temporary event row
src/features/packages/          Reserved package feature
src/features/trains/            NRE request/cache, selection and train row
src/features/drying/            Reserved drying feature
src/shared/                     Shared date helpers
src/ui/                         Shared layout, colours and static layout preview
data/calendar.json              Council collection schedule
schema/                         Calendar and manifest JSON contracts
pi/                             Planned service; no server implemented
scripts/                        Development validation tools
tests/                          Calendar, renderer and loader tests
docs/                           Architecture, updates and data contract
.github/workflows/              Existing validation and test checks
AGENTS.md                       Detailed project brief for coding agents
```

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
