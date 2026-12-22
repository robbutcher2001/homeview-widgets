const { savedCalendarId, chooseCalendar } = importModule('./config.js');
const { queryWindow, nextCalendarEvents } = importModule('./model.js');

const loadCalendarEvents = async ({ now = new Date(), chooseCalendarInApp = true } = {}) => {
  const selectedId = savedCalendarId();
  const inApp = typeof config !== 'undefined' && config.runsInApp === true;
  const setup = { items: [{ text: 'Select calendar in app', warning: true }] };
  // Calendar permission and selection UI must be handled in the app first.
  if (!selectedId && (!inApp || !chooseCalendarInApp)) return setup;
  try {
    const calendars = await Calendar.forEvents();
    if (!Array.isArray(calendars)) throw new Error('Calendar list unavailable');
    const available = calendars.filter((calendar) => typeof calendar?.identifier === 'string' && calendar.identifier.trim());
    let selected = available.find((calendar) => calendar.identifier === selectedId);
    if (inApp && chooseCalendarInApp) {
      if (!available.length) {
        return { items: [{ text: 'No calendars available', warning: true }] };
      }
      selected = await chooseCalendar(available, selected) || selected;
    }
    if (!selected) return setup;
    const window = queryWindow(now);
    // Never omit this filter: query only the explicitly selected calendar.
    const events = await CalendarEvent.between(window.from, window.through, [selected]);
    return nextCalendarEvents(events, now, window.through);
  } catch (_) {
    // Event titles, calendar names and private identifiers must not enter logs.
    console.warn('Calendar access unavailable; open Scriptable to check calendar permissions');
    return { items: [{ text: 'Calendar unavailable · open app', warning: true }] };
  }
};

module.exports = { loadCalendarEvents };
