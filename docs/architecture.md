# One installed bootstrap, four source feature folders

The intended product is one dynamic widget with bins, package alerts, train
information and drying advice. This restructure preserves the deployed bin-only
behaviour while reserving the other feature folders.

## Source layout

- `src/app.js` exports `render({ schedule })`, currently delegating to bins.
- `src/features/bins/model.js` selects explicit Friday entries and derives Thursday
  reminders without Scriptable UI globals or network access.
- `src/features/bins/render.js` presents that model in the current standalone UI.
- `src/ui/` contains centred rows/icons and the palette; `src/shared/` contains
  local calendar-day helpers.
- `src/features/packages/`, `trains/` and `drying/` reserve future feature boundaries.
  No live code, placeholders or fetching are enabled for them yet.
- `pi/` reserves the future private service boundary, with no server implemented.

## No build step

All widget modules are plain JavaScript, using literal relative `importModule()`
calls and `module.exports`. `scriptable/widget-manifest.json` lists the entry
(`src/app.js`), every widget module and the calendar file. Add/remove file paths
there when adding/removing modules; ordinary edits need no manifest version bump.

Bootstrap resolves the configured GitHub ref to a commit and downloads the
manifest/tree at that SHA. It preserves the directory structure locally so native
relative imports work. It stages, imports and renders a candidate before selecting
it as the active cache. See `github-updates.md` for update and recovery details.
There is no npm dependency, generated source or local/CI build step. Development
checks and tests use only Node's standard library and Python's existing jsonschema.

The source/manifest checker parses every module and checks declared dependencies;
renderer tests import the actual module graph with a test-only Scriptable loader.
The test loader is not shipped or downloaded to the phone.

A one-time Bootstrap replacement is required to migrate from the earlier
single-file loader. Its legacy hand-written renderer remains at the old URL;
future widget features update automatically from `src/` on migrated devices.

## Next feature stage

The next step is a shared display model and priority policy, tested with fixtures:

| Situation | Intended feature items |
| --- | --- |
| Package detected | Package alert only, occupying the widget |
| No package, daytime Thursday | Trains, drying, bins |
| No package, other daytime | Trains, drying |
| No package, Thursday night | Trains, bins |
| No package, other night | Trains |

This policy is not active yet. The restructure does not hide bins on other days,
remove its countdown or replace its current layout. Confirm the night boundary,
station/London calling points, package clear action and Pi connectivity before
implementing integrations. Preserve holiday uncertainty and expired-calendar
fallbacks when bins become a Thursday-only item.

Keep global exclusive-mode/visibility rules in the app layer rather than letting
features hide one another. Keep feature data and decisions independent of native
UI APIs. All widget modules stay inside the declared `src/` tree and update together.

The proposed Pi service can receive package events and normalize train/weather
responses with separate freshness timestamps. Credentials, private endpoints and
household location belong in private settings, never this public repository.
Server deployment is a separate concern; the widget updater cannot deploy a Pi
process. No Pi dependency or new live provider is enabled by this restructure.

iOS controls widget execution. A webhook changing Pi state cannot guarantee an
immediate redraw. Live features need fresh/stale/error states and on-device refresh
testing, particularly for packages and departing trains.
