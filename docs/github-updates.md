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
6. Stage the complete tree in a new versioned local directory. Load its entry
   through a same-context cached importer and render the widget. Only a successful render can promote the release.
7. Save the last working release pointer, then rotate any valid destination
   pointer to a `.backup` and move the temporary replacement into the vacant path.
   Attempt to restore the backup after a failed replacement; pointer reads can
   also recover from a backup if the primary is missing or malformed. This is a recoverable pointer change, not a
   claim that multiple files are written in one atomic transaction.
8. On failure, use the active or previous working release. The failed check can
   retry on a later execution. Source, data and their imports stay together.

The source retains the relative-import and `module.exports` convention of
Scriptable's [importModule](https://scriptable.app/docs/reference/importmodule/).
Bootstrap now injects its own importer, resolving only declared source paths and
evaluating unmodified trusted JavaScript in synchronous Function wrappers within
one context. A per-release/run cache prevents duplicate dependency evaluation.
There is no Node `require()`, transformation or build step; source modules export
async functions instead of using top-level await. Native imports are used only
for legacy single-file fallback.
[GitHub's commit API](https://docs.github.com/en/rest/commits/commits#get-a-commit)
provides the revision used to pin the raw requests. Public API rate limits apply;
a failed/rate-limited request falls back to cache.

## Migration and maintenance

Replace the installed Bootstrap once to adopt this loading mechanism and the
in-app management menu. Older
bootstraps still download the legacy `scriptable/bin-widget.js`, which is kept
as hand-written compatibility source. They do not gain new `src/` features until
migrated. The new loader can use their existing single-file caches if its first
source download fails offline, and does not overwrite those files.

For later changes, edit `src/` on a feature branch and open a PR. Add new module paths to the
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
The previous pointer and per-pointer `.backup` files allow recovery if pointer
replacement is interrupted. Native file moves on the tested device reject
existing targets, so replacements explicitly move only into vacant paths.

Calendar validation in Bootstrap is basic, not the full Python/schema validator.
Trusted repository JavaScript executes with Scriptable's permissions; path/export
checks are not a code sandbox or protection against a compromised trusted branch.
Use reviewed changes and a protected default branch. The user confirmed successful
iPhone Home Screen rendering with the revised loader on 4 December 2026. Broader
cache recovery/update tests, live train retrieval and HomeView testing remain open.

Calendar + trains requests visual refreshes every 15 minutes between
06:00 and 22:00 local phone time. Overnight it skips NRE requests and asks for
refreshes at midnight for bin-day rollover, then 06:00. Manual app runs obey the
same NRE hours; their forced GitHub source check remains available at any time.
Calendar events can request an earlier refresh at a start/end boundary without
enabling an overnight NRE request.
iOS controls actual timing. The NRE cache is independent of the daily GitHub check,
shared across source releases, and covers both successful and failed requests.
Cached/candidate rendering therefore does not normally duplicate a train request.
Household widgets request refreshes every five minutes, 24/7, capped
at local midnight. Package GET results (including failures) are memoized only
within the current script execution so cached/candidate renders share one lookup
per endpoint, including across a source update that changes the fixed Pi URL. The next execution fetches again; package state is not
cached on disk. Failures render an explicit unavailable warning alongside bins,
without rejecting a source release or silently claiming no package. The Pi URL
is fixed in the provider; Household needs no endpoint parameter or settings file.
The train and calendar-event modules are delivered through the manifest; no Bootstrap change is
needed for devices already using the module-aware loader.
Neither background widget execution nor daily source checks are guaranteed to run
on a precise schedule. The [Pi service](../server/README.md) is separate from this updater;
source downloads do not deploy or restart server processes.

## Device validation

The user confirmed successful iPhone Home Screen rendering with the revised
loader on 4 December 2026. The inspected screenshot showed centred bin details
and `Trains unavailable`; successful live train retrieval is still unconfirmed.
The original run stopped during native imports, while the app reported a separate
existing-destination pointer-move failure. The same-context loader and pointer
rotation address those observed stages without requiring a build step.

Normal executions are quiet, with console warnings for failures and visible
setup/unavailable messages. The installed Bootstrap must be replaced manually
to adopt loader changes. It can use already cached source, so testing does not
require publishing a new source release first. Broader device recovery tests and
HomeView testing remain outstanding.

## Retiring a view and its device configuration

The combined composition is retired from the source entry point, manifest and
parameter parser. View selection was never written to a settings file. Old
route-only, JSON, combined or missing parameters now render setup from a valid
new release; a configuration error is not a reason to roll back to old source.
Shared route/calendar settings and the NRE cache are still used by the supported
feature view and are not obsolete view configuration.

Widget Parameters are stored by the host and need updating on the device. Old
source folders and fallback pointers can remain on disk for offline recovery;
an old installed loader can still execute an old release if updating fails.
If no retired source should remain on the phone, use Bootstrap's in-app
**Clear source cache and re-download** action while online. It clears only the
shared `homeview-bin-widget-cache` and immediately attempts a fresh download. This
removes every cached release and recovery pointer for all scripts sharing that
cache, while preserving the separate feature settings. See the
[retirement checklist](../README.md#retire-old-widget-configuration).
The legacy single-file bin renderer is a separate bins-only compatibility path,
not the removed train/bin/calendar composition.


## In-app management menu

The installed Bootstrap shows **Run widget**, **Choose calendar** and a destructive
**Clear source cache and re-download** action only for `config.runsInApp`.
The menu is presented before storage initialization or cached module loading;
cancelling it (or the preview-view choice) completes without storage/network
access. With no explicit input, Run/reset asks which supported view to preview,
without persisting a default or changing host widget parameters.

Reset removes the source cache directory, clears run-local module loaders and
recreates storage before reading pointers. Even an unchanged revision downloads
again. This is an explicit destructive reset: offline source/recovery copies
are gone if the network or fresh render fails. The separate calendar selection,
train settings and train-response cache are outside that directory and survive.
Normal automatic-update failures still retain their previous working release.

Calendar selection stays in the downloaded source through the optional
`src/app.js` export `configureCalendar`. Bootstrap calls it only for the explicit
calendar menu action, so an older cached renderer lacking that export is not
executed as a substitute. It checks for current source online; if no compatible
release is available, show the normal download/setup fallback. Its existing
per-run picker guard prevents duplicate selection across cached/candidate renders.
Run/reset previews suppress automatic calendar selection; the previous behavior
remains supported for older Bootstraps that supply no action.

The new menu requires one manual Bootstrap replacement after the source release
is published. No Pi deployment is involved. Tests use Scriptable mocks; actual
menu presentation and reset behavior still need an iPhone check. The reset uses
the same shared directory as the emergency reset script; it is not a guarantee
against another independently running Bootstrap modifying that cache concurrently.
