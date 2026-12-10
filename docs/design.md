# HomeView design decisions

Working design session, 10 December 2026. The runnable mockups live on
`feat/layout-preview`; the live widget on `main` has not adopted this layout.
Keep these decisions when implementing the real feature composition. Merge
the final layout and documentation deliberately, rather than merging the
static fictional entry point into the live widget.

## Layout direction

- One small square widget, with a dark navy background and a subtle divider.
- Upper section: calendar and train items, always present. Allocate roughly
  two-thirds of the content height to this section.
- Lower section: one dynamic item, occupying roughly one-third. The current
  prototype uses 96/48-point sections; final sizing needs device validation.
- Each of the five features has a leading icon: calendar, train, bin, parcel
  and sun. Keep a 10-point gap between the icon and its text column.
- Each text line is centred within its column. The complete icon-and-text
  group must also be centred horizontally in its section. Icons stay beside
  the text, centred vertically against the entire text block, including
  two-line train/calendar items and three-line bin details. Centre each glyph
  within a consistent icon column so all five features align.
- Calendar and train each have two text lines. Keep the fullest bin state
  readable in three compact lines. Avoid relying on heavy text shrinking.
- Preserve the existing green normal-service text, amber warnings, white
  normal headings and warm red Tonight reminder. Text must state the meaning
  even when colour is unavailable.

## Train item

The requested structure is:

```text
18:42 AAA → BBB
Delayed 2m
```

These are fictional route codes. Actual origin/destination codes must come
from the private on-device route settings, never public source, docs, mockups
or fixtures. Put the departure time and route on the first line, with status
on the second. Keep explicit on-time, delayed, cancelled and unknown states;
the overnight no-lookup policy remains unchanged. The current mockup uses
white route/time text and amber delayed status.

For real implementation, expose structured departure/route/status fields from
the train model instead of parsing a combined display string in the renderer.
This design session changes no live train provider or polling logic.

## Lower-section priority direction

1. Package detected: replace the entire lower section with a prominent text
   alert until the package is cleared. Keep calendar and train visible above.
2. Thursday evening: show the put-out reminder and applicable bin services,
   replacing drying advice. Preserve council disruption and unavailable-data
   warnings; never invent a collection date.
3. Other daytime: show actionable drying advice.

This supersedes the earlier full-widget package takeover direction for the
working design. Detection/clearance, drying advice and real priority switching
remain unimplemented. Thursday's start time, daytime/night boundaries and the
empty lower-section state still need decisions. The previously suggested
16:00 threshold is a proposal, not a confirmed requirement.

## Before merging the real layout

Use actual data with long event titles, disruption warnings and every train
status. Confirm icon alignment, section sizing and text readability on an
iPhone. Keep private route/calendar settings, source updates and offline
fallbacks intact. HomeView compatibility still needs separate device testing.
