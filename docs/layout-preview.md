# Two-widget design mockup

Updated 15 December 2026. The design is now two separate small square widgets:

1. **Calendar + trains:** up to two calendar events within seven days ahead and
   one next departure for each of up to two private routes. Trains use separate
   departure/route and status lines; a larger gap separates the sections. No
   divider line is used. The runtime has leading calendar/train/bin icons and left-aligned text.
2. **Household:** package alerts, bins and outdoor drying advice. With no package,
   Thursday bins appear **08:00–23:59 local time**, alongside drying advice when
   there is more than an hour of sunlight left.

![Two main widgets and alternative household states](layout-preview.svg)

The first row is the pair of widgets. The smaller cards below are alternative
states of the same Household widget, not additional installed widgets. The
household package alert takes over only that widget, **24/7**. The bins-only card illustrates the current Wednesday “Tomorrow night” reminder.
The planned Thursday-only policy will retain bins until the end of Thursday.
The quiet-state card uses **“Drying advice resumes at sunrise”** when there is no
package, no active bin reminder and the drying window is closed.
All sample events, route codes, train statuses and weather advice are fictional.
The SVG uses illustrative vector equivalents of native SF Symbols. It is a
layout sketch, not a device screenshot or a validated iOS layout simulation.

The previous single-widget 66%/33% split is superseded. Both groups have a
full small-widget slot. Calendar + trains and the shared bins/drying mockup use
12-point icon columns, a 4-point gap, zero added left padding and icons aligned
with the first text line. Calendar and trains take their natural heights;
flexible space above, between and below shares spare height 1:2:1, with
8/20/8-point minimum gaps. Shared Household uses the same spacing for two items;
three items use 1:2:2:1 spare-height shares with 8/20/20/8-point minimum gaps.
The SVG illustrates one allocation of that space.
HomeView's own host margins are not simulated.

Every standalone Household example uses a 24-point icon above horizontally
centred text, with a 10-point gap and normal horizontal padding. This applies
to packages, drying, bins and the quiet fallback. Count status items, not their
wrapped text lines. “Tomorrow” and “night” are separate centred rows. The live
Household view implements package polling/takeover, Thursday-only bins and drying advice. A
package lookup failure shares a compact warning alongside bins. Drying is still
planned. Long titles and device fit remain to review.

## Runtime restored

The static Scriptable display code has been removed. `src/app.js` now routes
real data to selectable Calendar + trains or package/bins Household views. The
combined composition is removed. Explicit pipe-delimited parameters are required;
old route-only, JSON and empty parameters show setup. See the
[view setup instructions](../README.md#select-each-widgets-view).
There is no static renderer, duplicate `src/live.js` or preview parameter mode.
Two-event/seven-day calendar formatting and two-route/two-line trains are
implemented with left-aligned text and leading icons. Package takeover is
implemented using the fixed Pi URL in the package provider and the bare
`household` parameter, with best-effort five-minute refresh requests, 24/7. Thursday 08:00 visibility
and drying advice are implemented, with device validation still pending. The design decisions live in
[design.md](design.md), with implementation details in [drying.md](drying.md).

If Bootstrap on the phone still targets `feat/layout-preview`, restore
`const REF = "main";` and run it in Scriptable while online to fetch the live app.
Replace an old preview or route-only parameter with `calendar-trains|AAA,BBB`
(your private codes; optionally append `|CCC,DDD` for a second route),
`calendar-trains` (saved routes), or `household`. Saved
route and calendar choices are retained. No Bootstrap replacement is needed.

Bootstrap still uses a shared source cache across scripts, without branch
isolation. An old static release may remain on disk as a previous/fallback
release, but it is not imported into the new live release. Run online to adopt
the restored source; an offline failure may continue showing the cached preview.
The SVG is documentation only and is not in the widget download manifest.

## Daylight rule and remaining decisions

Drying advice shows from local sunrise until one hour before local sunset.
At the cutoff itself it hides: a 15:30 sunset means a 14:30 cutoff. This does
not change the 06:00–22:00 train-request window or Thursday's 08:00 bin start.
Bins remain until Friday 00:00, and package alerts can take over at any hour.
The quiet-state message is the user's suggested working copy; it also covers
late afternoon after the cutoff when no bins/package apply.

Solar/weather provider choice, private location configuration, unavailable-data
handling, persistent package state, actual layout sizing, iPhone readability
and HomeView compatibility remain open. These rules are documented for future
implementation. Package set/clear uses the Pi's authoritative flag, with an
explicit unavailable warning instead of stale state when a lookup fails.
