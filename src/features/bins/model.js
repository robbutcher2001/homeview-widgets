// Calendar selection independent of Scriptable UI APIs and network requests.
const { calendarDaysBetween, fromDateKey, localDateKey } = importModule('../../shared/dates.js');

const COLLECTION_WEEKDAY = 5;

const putOutDate = (collectionKey) => {
  const collection = fromDateKey(collectionKey);
  return new Date(collection.getFullYear(), collection.getMonth(), collection.getDate() - 1, 12);
};

const putOutReminder = (today, collectionKey) => {
  const days = calendarDaysBetween(today, putOutDate(collectionKey));
  if (days === 0) return 'Tonight';
  if (days === 1) return 'Tomorrow night';
  return `in ${days} days`;
};

const getBinsModel = ({ schedule, now }) => {
  const today = localDateKey(now);
  const next = Object.keys(schedule.coloured_dates)
    .filter((key) => fromDateKey(key).getDay() === COLLECTION_WEEKDAY &&
      localDateKey(putOutDate(key)) >= today)
    .sort()[0];

  if (!next) return { available: false };

  const delayed = schedule.delayed_pickup_period;
  const disrupted = Boolean(delayed && today <= delayed.through &&
    (today >= delayed.from || (next >= delayed.from && next <= delayed.through)));
  const breakDates = schedule.garden_waste_break;
  const gardenPaused = Boolean(breakDates && next >= breakDates.start && next < breakDates.resume);

  return {
    available: true,
    collectionDate: next,
    pattern: schedule.coloured_dates[next],
    reminder: putOutReminder(now, next),
    disrupted,
    gardenPaused,
  };
};

module.exports = { getBinsModel };
