const { REFRESH_MS, trainUpdatesActive, journeyRequest, nextTrain } = importModule('./model.js');
const { loadRoute } = importModule('./config.js');

const ENDPOINT = 'https://jpservices.nationalrail.co.uk/journey-planner';

async function loadTrain({ now = new Date(), parameter } = {}) {
  // Apply before reading cache or settings: no overnight lookup, even on app runs.
  if (!trainUpdatesActive(now)) return { text: 'Train updates from 06:00', warning: false };
  const route = loadRoute(parameter);
  if (!route) return { text: 'Set train route', warning: true };
  const routeKey = `${route.origin}-${route.destination}`;
  let fm;
  let path;
  let cache = null;
  try {
    fm = FileManager.local();
    // Stable across source release directories, so Bootstrap's candidate render
    // and its cached render share one 15-minute request window.
    path = fm.joinPath(fm.documentsDirectory(), 'homeview-trains-cache.json');
    cache = JSON.parse(fm.readString(path));
    if (!cache || cache.schema_version !== 1 || cache.route !== routeKey ||
        !Number.isFinite(cache.checkedAt) || cache.checkedAt > now.getTime() ||
        now.getTime() - cache.checkedAt >= REFRESH_MS) cache = null;
  } catch (_) { cache = null; }

  if (!cache) {
    cache = { schema_version: 1, route: routeKey, checkedAt: now.getTime(), response: null };
    try {
      const request = new Request(ENDPOINT);
      request.method = 'POST';
      request.headers = { 'Content-Type': 'application/json', Accept: 'application/json' };
      request.body = JSON.stringify(journeyRequest(now, route));
      request.timeoutInterval = 10;
      const response = JSON.parse(await request.loadString());
      if (request.response && request.response.statusCode !== 200) throw new Error(`NRE HTTP ${request.response.statusCode}`);
      nextTrain(response, now, route); // Validate before caching; malformed responses are unavailable.
      cache.response = response;
    } catch (error) { console.warn(`Train request unavailable: ${error}`); }
    try { if (fm && path) fm.writeString(path, JSON.stringify(cache)); }
    catch (error) { console.warn(`Train cache write failed: ${error}`); }
  }

  try {
    if (cache.response) return nextTrain(cache.response, now, route);
  } catch (error) { console.warn(`Train cache unavailable: ${error}`); }
  // Never keep an old "On time" claim after a failed refresh.
  return { text: 'Trains unavailable', warning: true };
}

module.exports = { loadTrain };
