# HomeView design decisions

Working design session, updated 15 December 2026. The user chose **two separate
widgets**, superseding the earlier single-widget 66%/33% design. The mockup is
`docs/layout-preview.svg`. Static example display code has been removed; the
runtime now offers only explicit Calendar + trains and bins-only Household
views using the existing renderers. The combined composition and its defaults
are removed; pipe-delimited parameters select the two supported views. The SVG styling and Household visibility rules below are
still design decisions, not already implemented behaviour.

## Widget 1: Calendar + trains

Keep both sections visible in this widget. The calendar shows up to two
ongoing/upcoming events through the end of the seventh day ahead. Use
“Tomorrow: Sample event” or “Fri: Another thing” for all-day events, and
“Today 18:30: Sample event” for timed events. Keep Today/Tomorrow/Now, then
use abbreviated local weekdays for events beyond tomorrow, including across
year changes. Omit “Next:” and “all day”.
Each event can wrap to two lines. Show the next train for each of up to two
private routes, configured as `calendar-trains|AAA,BBB|CCC,DDD`. Each train
has two lines:

```text
18:42 AAA → BBB
Delayed 2m
```

These are fictional route codes. Actual origin/destination codes must come
from private on-device route settings, never public source, docs or fixtures.
Put departure time and route on the first line and explicit status on the
second. Preserve on-time, delayed, cancelled and unknown states. Train lookups
remain restricted to 06:00 inclusive to 22:00 exclusive local phone time;
the overnight row does not display an expired cached departure.

The runtime exposes structured departure/route/status fields. Use a 20-point
gap between the calendar and train sections, 4 points between entries and no
divider. Overnight use one shared “Train updates from 06:00” message. macOS
Liquid Glass may override colours; explicit text must convey every status.
The expanded layout and long titles still need iPhone readability review.

## Widget 2: Household

The display rules are independent of the train-request window:

1. **Package detected:** take over the whole Household widget **24/7**, until
   cleared. Calendar and trains remain visible in their separate widget.
2. **Bins:** with no package, show Thursday's bin reminder from **08:00 local
   time through 23:59:59**, stopping at Friday 00:00. Keep the reminder visible
   after dark in case bins have not been put out before bed. Select Friday's
   actual services internally; preserve council and unavailable-data warnings.
3. **Drying:** with no package, show advice from **sunrise inclusive until one
   hour before sunset exclusive**. Hide it as soon as the cutoff is reached,
   since the user wants more than an hour of remaining sunlight for drying.
   Bins and drying can appear together during their overlapping windows.
4. **Quiet state:** outside the drying window, with no package and no active
   bin reminder, use the working copy **“Drying advice resumes at sunrise”**.
   The user suggested this as the overnight fallback; the mockup uses it for
   the entire quiet period, including after the afternoon cutoff. Its wording
   can be refined later. Do not show a redundant fallback below active bins.

For example, if sunset is 15:30, drying advice disappears at **14:30**, not at a
fixed evening clock time. Resume at the next sunrise. The quiet state after
Friday 00:00 replaces Thursday's bin reminder when no package is present.
Package alerts are never hidden by daylight or midnight transitions.

Use local, date-appropriate sunrise/sunset times for privately configured
household location when this is implemented. The provider/location mechanism
and unavailable-solar-data behaviour remain to design; do not hardcode a
sunset or place household coordinates in the public repo. A positive weather
recommendation still requires suitable conditions; being in the daylight
window alone must not imply good drying. No solar/weather provider, polling
policy or runtime visibility code is added by this design update.

## Shared visual rules

When bins are the only Household item, place a 24-point bin icon above the
reminder/services with a 10-point gap. Centre the icon and every text row
horizontally, keeping the full block vertically balanced. This centring applies
only when bins are the sole Household item. When bins share the widget with drying, use the smaller
leading icon beside their section. “Tomorrow” and “night” use separate
centred single-line rows to avoid a left-aligned continuation. The current live
Household view is bins-only.

- Dark navy background, white normal headings, green normal services/advice,
  amber warnings and warm red Tonight. State meanings explicitly in text.
- Calendar/train sections use **12-point icons/columns and a 4-point gap**,
  aligned with the first text line, leaving more width for event titles and routes.
  Keep this top alignment. Calendar + trains trials **zero left widget padding**,
  retaining 8 points top/bottom and 10 right; Household padding stays unchanged.
  Compare the resulting inset on HomeView, whose host margins are separate.
- Future shared Household items use a 20-point icon column and 10-point gap,
  with icons vertically centred against their full section. Left-align
  each complete feature group and every text line, including wrapped titles,
  quiet states and warnings. Keep the overall content vertically balanced.
  This supersedes the earlier horizontally centred layout.
- Each calendar event wraps to at most two lines; each train uses two lines. The fullest bin state may use three
  compact lines. Check readability before reducing text size or adding items.
- Both widgets get a full square slot. The old 96/48-point section heights
  belong to the superseded single-widget prototype and are not requirements.

## Implementation and merge boundary

The design lives in documentation and SVG mockups, with the live entry point
restored. Implementing the design must not enable fictional data.
Two-widget selection, two-event calendar and two-route train formatting are
implemented, with left-aligned text and leading calendar/train/bin icons.
Real priority switching, Thursday-only bins,
package state/clearance and drying calculations still need implementation. Keep one
GitHub source/update mechanism and shared feature modules, without a build step
or duplicated source trees. Preserve private settings and offline fallbacks.

Before implementation is promoted, check actual long titles, every train status,
Thursday 08:00/Friday 00:00 transitions, holiday warnings, sunrise and
sunset-minus-one-hour transitions, package alerts overnight and failed
providers on an iPhone. HomeView compatibility and slot availability require
further device verification. Rendering is observed in the 16 December HomeView
photo; the revised compact layout and refresh reliability remain to check.
Real refresh timing remains controlled by iOS.
