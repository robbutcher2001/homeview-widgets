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

The previous single-widget 66%/33% split is superseded. Both groups now have a
full small-widget slot. Calendar/train icons use a 12-point column and 4-point gap, aligned with
the first text line. The Calendar + trains card has no added left inset, matching
the zero-left-padding HomeView trial; host margins are not simulated. Future
shared Household icons retain a 20-point column
and 10-point gap, centred against their whole section. Each
complete icon/text group and all its text are left-aligned. Each icon stays horizontally centred within its fixed column. The bins-only card instead uses a larger icon above
the text, with icon and every text row horizontally centred only in this
standalone state, matching the current bins-only Household view. “Tomorrow”
and “night” are separate centred rows. Each real calendar entry can wrap to two lines; long titles and the crowded
two-route state still need device review.

## Runtime restored

The static Scriptable display code has been removed. `src/app.js` now routes
real data to selectable Calendar + trains or bins-only Household views. The
combined composition is removed. Explicit pipe-delimited parameters are required;
old route-only, JSON and empty parameters show setup. See the
[view setup instructions](../README.md#select-each-widgets-view).
There is no static renderer, duplicate `src/live.js` or preview parameter mode.
Two-event/seven-day calendar formatting and two-route/two-line trains are
implemented with left-aligned text and leading icons. Thursday 08:00 visibility, package alerts
and drying advice remain to implement. The design decisions live in
[design.md](design.md) for the next implementation.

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
handling, package clearance/freshness, actual layout sizing, iPhone readability
and HomeView compatibility remain open. These rules are documented for future
implementation; the selectable views still use their existing feature renderers.
