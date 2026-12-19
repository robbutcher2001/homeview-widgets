const { clockTime, localDateKey } = importModule('../../shared/dates.js');
const { parseRoute } = importModule('./config.js');

const REFRESH_MS = 15 * 60 * 1000;

const trainUpdatesActive = (now) => {
  return now.getHours() >= 6 && now.getHours() < 22;
};

const nextRefreshDate = (now) => {
  const year = now.getFullYear();
  const month = now.getMonth();
  const day = now.getDate();
  if (trainUpdatesActive(now)) {
    const closing = new Date(year, month, day, 22);
    return new Date(Math.min(now.getTime() + REFRESH_MS, closing.getTime()));
  }
  const morning = new Date(year, month, day + (now.getHours() >= 22 ? 1 : 0), 6);
  // Bin reminders change at midnight, including Thursday Tonight becoming Friday.
  const midnight = new Date(year, month, day + 1);
  return new Date(Math.min(morning.getTime(), midnight.getTime()));
};

const journeyRequest = (now, route) => {
  const selected = parseRoute(route);
  if (!selected) throw new Error('Invalid train route');
  return {
    origin: { crs: selected.origin },
    destination: { crs: selected.destination },
    outwardTime: { travelTime: now.toISOString(), type: 'DEPART' },
    directTrains: true,
  };
};

const instant = (value) => {
  if (typeof value !== 'string' || !/(Z|[+-]\d{2}:\d{2})$/.test(value)) return null;
  const timestamp = Date.parse(value);
  return Number.isFinite(timestamp) ? timestamp : null;
};

const nextTrain = (response, now, route) => {
  const selected = parseRoute(route);
  if (!selected) throw new Error('Invalid train route');
  if (!response || !Array.isArray(response.outwardJourneys)) throw new Error('Invalid NRE journeys');
  const services = [];
  for (const journey of response.outwardJourneys) {
    if (!journey || journey.origin?.crsCode !== selected.origin || journey.destination?.crsCode !== selected.destination ||
        !Array.isArray(journey.legs) || journey.legs.length !== 1) continue;
    const leg = journey.legs[0];
    if (!leg || leg.mode !== 'TRAIN' || leg.isReplacementBus) continue;
    const scheduled = instant(journey.timetable?.scheduled?.departure) ?? instant(leg.timetable?.scheduled?.departure);
    if (scheduled === null) continue;
    const realtime = instant(leg.timetable?.realtime?.departure) ?? instant(journey.timetable?.realtime?.departure);
    const statuses = [journey.rawStatus, journey.status, leg.rawStatus, leg.status]
      .filter((value) => typeof value === 'string').map((value) => value.toUpperCase().replace(/[^A-Z]/g, ''));
    const cancelled = statuses.some((status) => status.includes('CANCEL'));
    const effective = cancelled ? scheduled : realtime ?? scheduled;
    if (effective < now.getTime()) continue;
    const reportedDelay = Math.max(0, ...[journey.delayInMinutes, leg.delayInMinutes]
      .filter((value) => typeof value === 'number' && Number.isFinite(value)));
    const delay = Math.max(reportedDelay, realtime === null ? 0 : Math.round((realtime - scheduled) / 60000));
    let status = 'Status unknown';
    let warning = true;
    if (cancelled) status = 'Cancelled';
    else if (delay > 0) status = `Delayed ${delay}m`;
    else if (statuses.some((value) => /DELAY|LATE/.test(value))) status = 'Delayed';
    else if (statuses.includes('ONTIME')) { status = 'On time'; warning = false; }
    services.push({ scheduled, effective, status, warning });
  }
  services.sort((a, b) => a.effective - b.effective || a.scheduled - b.scheduled);
  if (!services.length) return { text: 'No direct trains', warning: true };
  const service = services[0];
  const departure = new Date(service.scheduled);
  // Use the phone's local timezone, consistent with the bin calendar.
  const prefix = localDateKey(departure) === localDateKey(now) ? '' :
    `${['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'][departure.getDay()]} `;
  return { text: `${prefix}${clockTime(departure)} ${selected.destination} · ${service.status}`, warning: service.warning,
    departure: `${prefix}${clockTime(departure)}`, status: service.status };
};

module.exports = { REFRESH_MS, trainUpdatesActive, nextRefreshDate, journeyRequest, nextTrain };
