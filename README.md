# HomeView Widgets

One dynamic Scriptable widget for household information: bins, package alerts,
trains to London and outdoor washing advice. Designed for a small square widget,
with information shown according to its priority and the time of day.

Install one [Bootstrap.js](scriptable/Bootstrap.js) script in Scriptable. It
fetches the widget source and calendar directly from this public GitHub repo and
keeps a local working copy. **No build step, npm install or generated files.**

## Current status

The repository structure and direct-source updater are in place. **Only the bin
feature is implemented.** It still shows the existing standalone bin layout and
Thursday-night countdown throughout the week. The combined layout and priority
rules below are the next stage.

| Feature | Intended behaviour | Status |
| --- | --- | --- |
| Bins | A Thursday-only line showing which bins to put out that night | Existing standalone feature; line-item conversion planned |
| Packages | A text alert such as “Package outside!” occupying the whole widget when detected | Planned; Pi webhook/state service not built |
| Trains | The next train from the local station to London, with on-time, delayed or cancelled status | Planned; National Rail integration not connected |
| Drying | Actionable advice such as “Good drying until 3pm”, based on rain, humidity, temperature and wind | Planned; weather integration not connected |

HomeView compatibility has not been verified. The bin widget has been used on an
iPhone; the new module-aware Bootstrap still needs device testing.

## Planned display priorities

- A detected package takes over the widget and hides all other items. The alert
  uses text; no camera image is fetched.
- Otherwise, show trains at all times, drying advice during the day, and bins on
  Thursdays.
- This gives one to three visible items. The night boundary and handling of stale
  provider data still need to be defined.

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
   Leave **Widget Parameter** empty.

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
4. It checks the files, saves a separate local release, imports `src/app.js` and
   renders it. A successful render allows the new release to become active.
5. Failed updates use the working cache. With no usable cache, the widget shows
   **Download failed / Run in Scriptable online**.

Background runs normally check once the last successful check is at least 24
hours old. Running inside Scriptable forces a check immediately. The current
bin renderer requests an hourly visual refresh. Refresh and provider-polling
intervals for packages, trains and weather are still to be designed. iOS controls
actual execution, so neither refreshes nor source checks have guaranteed timing.
Future package events will not guarantee an immediate widget redraw.

The loader performs basic calendar checks; full schema and semantic validation
happen in the repository. Downloaded source runs with Scriptable's permissions,
so reviewed changes and a protected default branch are recommended. Keep private
endpoints, household locations and credentials outside this public repository.
The planned Pi service will have a separate deployment process.

See [download, cache and recovery details](docs/github-updates.md).

## Current bin behaviour

The household has Friday collections and puts bins out on Thursday night. The
renderer selects Friday's explicit calendar entry internally and displays no
separate collection-date row. No weekday or garden-subscription parameter is
needed; garden waste is included automatically for this subscribing household.

- Reminder: **in X days**, then **Tomorrow night** on Wednesday and **Tonight**
  on Thursday. Thursday counts until the end of its local day.
- Green calendar pattern: **Refuse + recycling** and **Food + paper**.
- Blue calendar pattern: **Food + paper** and **+ Garden waste**.
- Normal service text is green, **Tonight** is warm red, and warnings are amber,
  against a dark navy background with a local outline bin icon.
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
src/app.js                      App entry; currently delegates to bins
src/features/bins/              Calendar selection and bin rendering
src/features/packages/          Reserved package feature
src/features/trains/            Reserved train feature
src/features/drying/            Reserved drying feature
src/shared/                     Shared date helpers
src/ui/                         Shared layout and colours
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
and `module.exports`. Add/remove paths in the manifest when modules change and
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
