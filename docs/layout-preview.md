# Two-section layout test

Branch: `feat/layout-preview`. This is a static design test with fictional
content. The crowded default is a two-line calendar event, a two-line train and
the Thursday bin reminder plus two service rows. Bins replace drying advice;
the five features are not shown simultaneously.

![Illustrative layout sketches, not device screenshots](layout-preview.svg)

The upper section stays visible in all three scenarios and has twice the height
of the lower section: approximately 66% / 33% of the content area, excluding the
divider and outer margins. The preview uses 96-point and 48-point stacks with
flexible spacers outside them; this is a nominal small-widget layout, not a
percentage measurement of every device's widget frame. The bin lines are more
compact to fit the smaller lower section.

Each feature starts with a native SF Symbol: calendar (`calendar`), train
(`tram.fill`), bins (`trash`), package (`shippingbox`) and drying (`sun.max`).
The calendar icon appears once before its two-line item; continuation lines
remain together in a text column. Package mode replaces only the lower section,
with larger amber text. The sketch uses illustrative vector equivalents of the
native symbols to show the proposed hierarchy; only Scriptable on the phone can
establish the real fit.
The calendar sample has two explicit centred lines; automatic wrapping of live
event titles is not implemented in this draft.

Icons sit beside their text, centred vertically against the whole text block.
Each complete icon-and-text group is centred horizontally; fixed icon and text
columns keep this consistent between the upper and lower sections. The nominal
preview widths are 16 points for the icon, 10 for the gap and 108 for text.
The train's first line is **18:42 AAA → BBB** and its second is **Delayed 2m**,
using fictional codes.
See [the design decisions for the real implementation](design.md); this branch
remains the design workspace rather than a replacement for the live app.

## Try it on the iPhone

1. In the existing Scriptable Bootstrap, change only:

   ```js
   const REF = "feat/layout-preview";
   ```

2. Run Bootstrap inside Scriptable while online to force a source check.
   Bootstrap renders cached source first, so the old calendar picker may appear
   once before the preview downloads; choose **Keep current**. The downloaded
   preview itself reads no calendars, settings or NRE data and displays no picker.
3. Inspect the small preview, then the Home Screen widget. Check that all seven
   text rows fit, the calendar lines and train status are readable, the divider
   spans the content, all icons render, and the compact lower section is legible.
4. Optional: set the Home Screen **Widget Parameter** to `preview-package` or
   `preview-drying` to try the other lower sections on the next widget execution.
   An empty parameter or any other value shows the crowded bin layout. Manual
   app runs normally have no Widget Parameter and show the default bin layout.
5. To return to the live widget, restore `const REF = "main";` and run Bootstrap
   inside Scriptable again while online. Restore the private train Widget
   Parameter if you replaced it with a preview mode. Saved route/calendar choices
   are retained.

The current Bootstrap uses a shared source cache across scripts, with no branch
isolation. Changing `REF` and running it replaces the active cached source for
other Bootstraps using that cache too. Use one active branch during this test;
duplicating Bootstrap is not an independent preview installation. Returning to
`main` and running in the app downloads the live release again.

## Implementation

- `src/app.js` is the temporary static entry point on this branch.
- `src/ui/layout-preview.js` draws the three sample scenarios using the existing
  centred-row helper and palette. Each feature has a leading icon and text
  column; each text line has its own spacer-centred row. Fixed section heights
  establish the 2:1 split, with flexible spacers centring content within them.
  The icon and text column are wrapped in one group with centred cross-axis
  alignment, so the icon aligns with the full text block rather than its first line.
- `src/live.js` retains the existing live app so feature tests can continue to
  exercise its train, bin and calendar behaviour. The preview never calls it.
- No build, provider integration, real priority switching, package detection,
  drying calculation or Thursday-time cutoff is introduced.
- The static preview sets no timed refresh request. It does not represent live
  train status, bin services, calendar events, package state or weather.

This branch changes neither `main` nor Bootstrap's installed code. It is a
temporary design experiment; iPhone fit and HomeView compatibility remain
unverified until observed on the respective devices. The divider uses the
documented auto width and fixed height of a [Scriptable stack](https://scriptable.app/docs/reference/widgetstack/).
