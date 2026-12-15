# Calendar event row (prototype)

Reads the next event from one event calendar on the iPhone, including shared
iCloud calendars, normal calendars and subscribed feeds.
This is a temporary additional item, not the final layout or priority policy.

Run an explicit Calendar + trains in-app preview via a Shortcuts Run Script input
(`calendar-trains` or its pipe-delimited route form), allow read access and choose the intended
calendar from the on-device list. The picker includes all valid event calendars
returned by iOS; it does not filter by the subscription flag. Only its identifier is saved in
`homeview-calendar-settings.json` in Scriptable local documents. The public repo
contains no feed URL, real calendar identifier/title or event content. Widget
runs with no selection show **Select calendar in app** and do not trigger setup
or permission UI. Calendar access failures stay within this feature.

Each explicit Calendar + trains app preview offers the picker, marking the current selection.
Choose another calendar to replace it, or **Keep current** to leave it unchanged.
A flag in Bootstrap's shared JavaScript context prevents duplicate prompts when
cached and candidate releases render in one execution; it is not saved to disk.
Removing a Home Screen widget does not delete Scriptable's local settings.
Bare app runs now show view setup, with no automatic default or picker. The
future calendar-name parameter will replace this setup; it is not implemented yet.

`provider.js` queries native `CalendarEvent.between()` with an explicit one-calendar
filter, from today's local midnight through 365 calendar days ahead. iOS handles
subscription synchronisation and recurring occurrences. Event data is read into
memory for rendering and is not written to a widget event cache or log.

`model.js` filters ended events, then picks the earliest ongoing/upcoming event.
Examples use fictional content: **Now: Sample event**, **Next: Today 14:00 · Sample
event**, **Next: Tomorrow, all day · Sample event**. Empty results explicitly say
**No events within 365 days**. Dates and times use the phone's local timezone.

The app requests an earlier refresh at the event's start/end if it precedes the
train/bin refresh time, including overnight. NRE lookups remain restricted to
06:00–22:00. iOS controls actual widget execution and subscription sync timing.
The extra item wraps to at most two lines; permissions, setup and small-widget
layout still need an iPhone test.
