# Calendar event section

Reads up to two ongoing/upcoming events from one event calendar on the iPhone, including shared
iCloud calendars, normal calendars and subscribed feeds.
The calendar section appears above trains in the Calendar + trains view.

Open the installed Bootstrap inside Scriptable and choose **Choose calendar**.
Allow read access and choose the intended calendar from the on-device list.
No Widget Parameter is needed for this explicit setup action, and no other
feature provider is called. The picker includes all valid event calendars
returned by iOS; it does not filter by the subscription flag. Only its identifier is saved in
`homeview-calendar-settings.json` in Scriptable local documents. The public repo
contains no feed URL, real calendar identifier/title or event content. Widget
runs with no selection show **Select calendar in app** and do not trigger setup
or permission UI. Calendar access failures stay within this feature.

The Choose calendar action offers the picker, marking the current selection.
Run widget previews use the saved calendar without reopening selection.
Choose another calendar to replace it, or **Keep current** to leave it unchanged.
A flag in Bootstrap's shared JavaScript context prevents duplicate prompts when
cached and candidate releases render in one execution; it is not saved to disk.
Removing a Home Screen widget does not delete Scriptable's local settings.
The updated Bootstrap offers a per-run preview-view choice when no parameter
is supplied, without saving a default. Background widgets still require their
explicit view parameters. Older Bootstraps retain the automatic calendar picker
for explicit Calendar + trains app previews. The calendar-name parameter remains
unimplemented. The menu needs one Bootstrap replacement after publishing this source.

`provider.js` queries native `CalendarEvent.between()` with an explicit one-calendar
filter, from today's local midnight through the end of the seventh day ahead
(exclusive midnight on day eight). iOS handles
subscription synchronisation and recurring occurrences. Event data is read into
memory for rendering and is not written to a widget event cache or log.

`model.js` filters ended events, sorts ongoing/upcoming events by start time and
selects at most two. Fictional examples: **Tomorrow: Sample event**, **Fri:
Another thing**, **Today 14:00: Sample event**, or **Now 11:30: Sample event**.
Today/Tomorrow/Now keep their labels. Beyond tomorrow, use local abbreviated
weekdays (e.g. **Fri 14:00: Sample event**), including across year changes.
All-day events omit the time and “all day” label. Empty results explicitly say
**No events within 7 days**. Weekdays and times use the phone's local timezone.

The app requests an earlier refresh at either displayed event's start/end if it precedes the
normal refresh time, including overnight. NRE lookups remain restricted to
06:00–22:00. iOS controls actual widget execution and subscription sync timing.
Each event wraps to at most two lines; permissions, setup and small-widget
layout still need an iPhone test.
