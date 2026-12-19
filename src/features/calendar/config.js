const savedCalendarId = () => {
  try {
    const fm = FileManager.local();
    const path = fm.joinPath(fm.documentsDirectory(), 'homeview-calendar-settings.json');
    const settings = JSON.parse(fm.readString(path));
    if (settings?.schema_version === 1 && typeof settings.calendarId === 'string' && settings.calendarId.trim()) {
      return settings.calendarId;
    }
  } catch (_) { /* Setup is performed inside Scriptable, never by a background widget. */ }
  return null;
};

const chooseCalendar = async (calendars, current = null) => {
  // Bootstrap may render both cached and newly downloaded source in one run.
  // Share this in-memory guard across releases, never across script executions.
  if (globalThis.__homeviewCalendarPickerShown) return null;
  const choices = calendars.filter((calendar) => typeof calendar?.identifier === 'string' && calendar.identifier.trim());
  if (!choices.length) return null;
  globalThis.__homeviewCalendarPickerShown = true;
  const picker = new Alert();
  picker.title = 'Choose calendar';
  picker.message = 'Choose the calendar whose next two events should appear in HomeView.';
  for (const calendar of choices) {
    const title = calendar.title || 'Calendar';
    picker.addAction(calendar.identifier === current?.identifier ? `${title} (current)` : title);
  }
  picker.addCancelAction(current ? 'Keep current' : 'Cancel');
  const index = await picker.presentSheet();
  if (!Number.isInteger(index) || index < 0 || index >= choices.length) return null;
  const selected = choices[index];
  if (typeof selected.identifier !== 'string' || !selected.identifier.trim()) throw new Error('Calendar has no identifier');
  const fm = FileManager.local();
  const path = fm.joinPath(fm.documentsDirectory(), 'homeview-calendar-settings.json');
  fm.writeString(path, JSON.stringify({ schema_version: 1, calendarId: selected.identifier }));
  return selected;
};

module.exports = { savedCalendarId, chooseCalendar };
