# Downloading widget source from GitHub

Install [`scriptable/Bootstrap.js`](../scriptable/Bootstrap.js) once in Scriptable.
It stays on the iPhone and downloads two public files from the configured GitHub
repository. The widget runs that bootstrap whenever iOS executes it.

| File | Responsibility | Installed manually? |
| --- | --- | --- |
| `scriptable/Bootstrap.js` | GitHub URLs, downloads, local cache, module loading and fallback | Once; later bootstrap changes still need manual installation |
| `scriptable/bin-widget.js` | Widget UI; exports `render({ schedule })` returning a `ListWidget` | No |
| `data/calendar.json` | Calendar data conforming to version 1 | No |

## Configuration and first run

The bootstrap is configured for
[`robbutcher2001/homeview-widgets`](https://github.com/robbutcher2001/homeview-widgets),
branch `main`, matching this checkout's origin. The repository is public, so widget
downloads need no authentication. Keep credentials
and household addresses out of published files. Verify `OWNER`, `REPO` and `REF`
before installing; change them when using a different repository or branch.

```text
https://raw.githubusercontent.com/robbutcher2001/homeview-widgets/main/scriptable/bin-widget.js
https://raw.githubusercontent.com/robbutcher2001/homeview-widgets/main/data/calendar.json
```

Use a branch such as `main` for `REF` to receive future merges. A fixed commit
reference would pin the widget to that revision. No token or GitHub API is needed
for these public raw URLs.

Run Bootstrap in Scriptable while online, then select it in a small Home Screen
widget. Leave Widget Parameter empty: the renderer shows a Thursday-night
reminder for normal collections, with no collection-date row: **Put out tomorrow
night** on Wednesday, **Put out tonight** on Thursday, otherwise **Put out Thu
night**. Internally it selects Friday's calendar entry and derives Thursday's
put-out date. Relative wording follows that date; after Thursday ends it advances
to the next put-out week.
Holiday warnings replace the reminder. This household subscribes
to garden waste; the renderer includes it automatically when due and reports its
annual pause. Household settings live in the renderer, separate from council data.
Old widget parameters are ignored. Existing bootstraps that still pass a parameter
can load the current renderer without reinstallation.

The green outline bin icon uses Scriptable's local
[SF Symbols support](https://docs.scriptable.app/sfsymbol/), with no extra download.

## Current starter flow

1. Use `FileManager.local()` to create `homeview-bin-widget-cache` under its local
   documents directory.
2. When running inside the Scriptable app (`config.runsInApp`), check both resources
   immediately. Background widget runs check if the cache is missing or the last
   successful check was at least 24 hours ago. Fetch with `Request.loadString()`.
3. Run the starter's validation before writing the downloaded text. Code currently
   only needs to contain `module.exports`. JSON currently gets basic version,
   range-field and colour checks, not the full repository schema/semantic checks.
4. Save changed files and successful-check timestamps. Before replacing code,
   copy the current code to `bin-widget-previous.js`. Failed checks keep their old
   timestamp and can retry on the next execution.
5. Parse cached JSON, load the cached renderer with `importModule(path)` and call
   `render({ schedule })`.
6. If the new renderer fails, try the previous renderer with the current JSON. If
   that works, restore its source and clear the code timestamp to allow a retry.
7. If there is no usable combination, display the starter's `Check configuration`
   fallback. The Scriptable console contains the underlying error.

The download, local-file and module-loading steps use documented Scriptable APIs:
[Request](https://docs.scriptable.app/request/),
[FileManager](https://docs.scriptable.app/filemanager/) and
[importModule](https://docs.scriptable.app/importmodule/).

The renderer asks for another refresh after about an hour; this does not mean it
downloads every hour. Background GitHub checks occur only during executions and
when due; app runs force a check, allowing immediate testing of published changes.
iOS controls execution timing; `refreshAfterDate` is an earliest refresh request,
not a guaranteed schedule. See
[Scriptable's refresh documentation](https://docs.scriptable.app/listwidget/#refreshafterdate).
HomeView compatibility and refresh behaviour still need device testing.

Older installed bootstraps do not have this app-refresh bypass. Replace Bootstrap
once with the current source, then run it in Scriptable to refresh cached files.
This does not change the normal process for future renderer/calendar updates.

## Publishing updates

Change the renderer or calendar in a branch, open a PR, pass CI and review the
source PDF for calendar changes. Merge into the configured branch. A later
successful due check downloads each changed file without reinstalling Bootstrap.
Offline runs attempt to use cached files; the renderer should request a calendar
update when coverage runs out rather than inventing future dates.

Code and data are fetched independently. Keep renderer changes compatible with
version 1 data already cached on devices, and keep new data compatible with older
renderers. A coordinated incompatible update needs a separate migration plan.

Only the public raw GitHub URLs are fetched at runtime. Trusting this repository
means trusting executable code with Scriptable's available permissions. Use a
protected default branch and reviewed PRs. A substring check or successful import
does not establish that downloaded code is safe; do not use an untrusted source.

## Safeguards to implement before relying on it

The starter establishes the download mechanism. Its cache writes and rollback
have not been hardened or tested on an iPhone. In particular, it overwrites live
files directly, backs up code before knowing it works, keeps no previous JSON,
and can mark a code download successful before importing/rendering it. The
previous renderer may also fail with the newly downloaded data.

The next implementation step should be:

1. Download into separate candidate files, leaving known-good files untouched.
2. Validate all version 1 data fields, dates, coverage and exception semantics on
   device; CI validation alone cannot protect an installed cache.
3. For code from the configured trusted repository, import the candidate, verify
   its render export, and render with validated data before accepting it. A render
   failure must leave the previous working code and data available.
4. Promote validated candidates using a recoverable file replacement strategy and
   record successful-check timestamps only after acceptance. Include write failures
   and interrupted promotion in recovery tests; do not assume file moves are a
   multi-file atomic transaction.
5. Test first-run offline, failed requests, invalid JSON, missing exports, render
   failure, interrupted writes, cache corruption and adoption of changed files.
   Make setup/download errors actionable on the small widget.

Current loader tests cover immediate app refresh, daily background checks and
offline fallback using in-memory APIs and test-owned source fixtures. Invalid
downloads, rollback and interrupted writes still need broader coverage.

The installed bootstrap itself is deliberately not overwritten remotely. Normal
calendar and renderer updates use the mechanism above; fixes to the bootstrap
require replacing that one Scriptable script manually.
