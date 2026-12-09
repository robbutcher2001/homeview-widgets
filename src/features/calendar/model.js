const { clockTime, localDateKey } = importModule('../../shared/dates.js');

const LOOKAHEAD_DAYS = 365;

function queryWindow(now) {
  return {
    from: new Date(now.getFullYear(), now.getMonth(), now.getDate()),
    through: new Date(now.getFullYear(), now.getMonth(), now.getDate() + LOOKAHEAD_DAYS,
      now.getHours(), now.getMinutes(), now.getSeconds(), now.getMilliseconds()),
  };
}

function eventTimestamp(date) {
  if (!date || typeof date.getTime !== 'function') return null;
  const value = date.getTime();
  return Number.isFinite(value) ? value : null;
}

function nextCalendarEvent(events, now, through) {
  if (!Array.isArray(events)) throw new Error('Invalid calendar events');
  const candidates = events.map((event) => ({
    event, start: eventTimestamp(event?.startDate), end: eventTimestamp(event?.endDate),
  })).filter(({ start, end }) => start !== null && end !== null && end >= start &&
    start < through.getTime() && (end > now.getTime() || start >= now.getTime()));
  candidates.sort((a, b) => a.start - b.start || a.end - b.end);
  if (!candidates.length) return { text: `No events within ${LOOKAHEAD_DAYS} days`, warning: false };
  const { event, start, end } = candidates[0];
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
  const when = event.isAllDay ? `${day}, all day` : ongoing ? 'Now' : `${day} ${clockTime(date)}`;
  return {
    text: ongoing && !event.isAllDay ? `Now: ${title}` : `Next: ${when} · ${title}`, warning: false,
    refreshAt: ongoing ? end : start > now.getTime() ? start : undefined,
  };
}

module.exports = { LOOKAHEAD_DAYS, queryWindow, nextCalendarEvent };
