# Direct source updates from GitHub

Install `scriptable/Bootstrap.js` once. The module-aware loader downloads plain
JavaScript source and calendar JSON directly; there is no build, package manager,
compiled artifact or build pipeline.

| File | Role | Installed manually? |
| --- | --- | --- |
| `scriptable/Bootstrap.js` | Commit lookup, staging, cache pointers, imports, fallback | Once; replace older single-file bootstraps to migrate |
| `scriptable/widget-manifest.json` | Entry point and declared source/data file paths | No |
| `src/` | Shared app, feature modules, UI and date helpers | No |
| `data/calendar.json` | Version 1 council schedule | No |
| `scriptable/bin-widget.js` | Legacy hand-written renderer for pre-migration loaders | No; retained for compatibility, not generated |

## How updates work

1. Widget runs check when the last successful check is at least 24 hours old.
   Running inside Scriptable (`config.runsInApp`) forces a check immediately.
2. Fetch the public commit metadata from
   `https://api.github.com/repos/robbutcher2001/homeview-widgets/commits/main`.
   Resolve the configured branch/ref to a full commit SHA. No token is needed.
3. If the cached working release already has that commit, record a successful
   check without downloading unchanged files.
4. Otherwise fetch `scriptable/widget-manifest.json` and every listed source/data
   file from `raw.githubusercontent.com`, using that same immutable commit SHA.
   A branch moving mid-download cannot mix file revisions.
5. Validate the manifest paths, basic calendar structure, source exports and
   declared literal relative imports. Paths may only name `src/...js` modules
   and `data/calendar.json`; no arbitrary URLs or filesystem traversal.
6. Stage the complete tree in a new versioned local directory. Import its entry
   and render the widget. Only a successful render can promote the release.
7. Save the last working release pointer, then replace the active pointer via a
   temporary file and file move. This is a recoverable pointer change, not a
   claim that multiple files are written in one atomic transaction.
8. On failure, use the active or previous working release. The failed check can
   retry on a later execution. Source, data and their imports stay together.

Scriptable's [importModule](https://scriptable.app/docs/reference/importmodule/)
supports relative module paths and returns `module.exports`. The source uses
that API directly, with no Node `require()` or ES-module transformation.
[GitHub's commit API](https://docs.github.com/en/rest/commits/commits#get-a-commit)
provides the revision used to pin the raw requests. Public API rate limits apply;
a failed/rate-limited request falls back to cache.

## Migration and maintenance

Replace the installed Bootstrap once to adopt this loading mechanism. Older
bootstraps still download the legacy `scriptable/bin-widget.js`, which is kept
as hand-written compatibility source. They do not gain new `src/` features until
migrated. The new loader can use their existing single-file caches if its first
source download fails offline, and does not overwrite those files.

For later changes, edit `src/` and commit directly. Add new module paths to the
manifest in the same PR. No version number needs incrementing for ordinary
source/calendar updates; GitHub commits identify releases. Merge reviewed changes
and run Bootstrap inside Scriptable to test immediately, or allow the daily check.

The manifest keeps its own schema version 1; the calendar's independent version 1
contract remains unchanged. CI checks syntax, source/manifest dependency coverage,
calendar semantics and behavioural tests only. Nothing is compiled or generated.

## Cache and remaining limits

Release trees live under the existing local cache directory's `releases/` folder.
Active/previous JSON pointers select working releases; older unreferenced release
folders are retained for now, with automatic garbage collection left for later.
Candidate failures never intentionally delete an active/previous source tree.
The previous pointer allows recovery if active-pointer replacement is interrupted.

Calendar validation in Bootstrap is basic, not the full Python/schema validator.
Trusted repository JavaScript executes with Scriptable's permissions; path/export
checks are not a code sandbox or protection against a compromised trusted branch.
Use reviewed changes and a protected default branch. Device testing is still needed
for the module-aware loader, especially native file moves and import caching.

The current train/bin app requests a visual refresh after 15 minutes; iOS controls
actual timing. Its NRE request cache is independent of the daily GitHub check,
shared across source releases, and covers both successful and failed requests.
Cached/candidate rendering therefore does not normally duplicate a train request.
The new train modules are delivered through the manifest; no Bootstrap change is
needed for devices already using the module-aware loader.
Neither background widget execution nor daily source checks are guaranteed to run
on a precise schedule. The future Pi service is separate from this updater;
source downloads do not deploy or restart server processes.
