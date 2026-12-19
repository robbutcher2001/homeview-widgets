const localDateKey = (date) => {
  const y = date.getFullYear();
  const m = String(date.getMonth() + 1).padStart(2, '0');
  const d = String(date.getDate()).padStart(2, '0');
  return `${y}-${m}-${d}`;
};

const fromDateKey = (key) => {
  const [year, month, day] = key.split('-').map(Number);
  // Noon avoids midnight/DST issues and UTC off-by-one errors.
  return new Date(year, month - 1, day, 12, 0, 0);
};

const calendarDaysBetween = (from, through) => {
  // Compare local calendar-day components, not elapsed hours across DST changes.
  const dayNumber = (date) => Date.UTC(date.getFullYear(), date.getMonth(), date.getDate()) / 86400000;
  return dayNumber(through) - dayNumber(from);
};

const clockTime = (date) => {
  return `${String(date.getHours()).padStart(2, '0')}:${String(date.getMinutes()).padStart(2, '0')}`;
};

module.exports = { localDateKey, fromDateKey, calendarDaysBetween, clockTime };
