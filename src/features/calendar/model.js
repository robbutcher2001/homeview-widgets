const { clockTime, localDateKey } = importModule('../../shared/dates.js');

const LOOKAHEAD_DAYS = 7;

function queryWindow(now) {
  return {
    from: new Date(now.getFullYear(), now.getMonth(), now.getDate()),
    through: new Date(now.getFullYear(), now.getMonth(), now.getDate() + LOOKAHEAD_DAYS + 1),
  };
}

function eventTimestamp(date) {
  if (!date || typeof date.getTime !== 'function') return null;
  const value = date.getTime();
  return Number.isFinite(value) ? value : null;
}

function nextCalendarEvents(events, now, through) {
  if (!Array.isArray(events)) throw new Error('Invalid calendar events');
  const candidates = events.map((event) => ({
    event, start: eventTimestamp(event?.startDate), end: eventTimestamp(event?.endDate),
  })).filter(({ start, end }) => start !== null && end !== null && end >= start &&
    start < through.getTime() && (end > now.getTime() || start >= now.getTime()));
  candidates.sort((a, b) => a.start - b.start || a.end - b.end);
  if (!candidates.length) return { items: [{ text: `No events within ${LOOKAHEAD_DAYS} days`, warning: false }] };
  const items = candidates.slice(0, 2).map(({ event, start, end }) => {
    const title = typeof event.title === 'string' && event.title.trim() ?
      event.title.replace(/\s+/g, ' ').trim() : 'Untitled event';
    const date = new Date(start);
    const ongoing = start <= now.getTime() && end > now.getTime();
    const today = localDateKey(now);
    const tomorrow = localDateKey(new Date(now.getFullYear(), now.getMonth(), now.getDate() + 1));
    let day;
    if (ongoing || localDateKey(date) === today) day = 'Today';
    else if (localDateKey(date) === tomorrow) day = 'Tomorrow';
    else {
      const month = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'][date.getMonth()];
      day = `${date.getDate()} ${month}`;
      if (date.getFullYear() !== now.getFullYear()) day += ` ${date.getFullYear()}`;
    }
    const when = event.isAllDay ? day : ongoing ? `Now ${clockTime(date)}` : `${day} ${clockTime(date)}`;
    return {
      text: `${when}: ${title}`, warning: false,
      refreshAt: ongoing ? end : start > now.getTime() ? start : undefined,
    };
  });
  const transitions = items.map((item) => item.refreshAt).filter((time) => Number.isFinite(time) && time > now.getTime());
  return { items, refreshAt: transitions.length ? Math.min(...transitions) : undefined };
}

module.exports = { LOOKAHEAD_DAYS, queryWindow, nextCalendarEvents };
