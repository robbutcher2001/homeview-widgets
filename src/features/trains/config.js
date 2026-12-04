function parseRoute(value) {
  let origin;
  let destination;
  if (typeof value === 'string') {
    const parts = value.split(',');
    if (parts.length !== 2) return null;
    [origin, destination] = parts;
  } else if (value && typeof value === 'object') {
    ({ origin, destination } = value);
  }
  if (typeof origin !== 'string' || typeof destination !== 'string') return null;
  origin = origin.trim().toUpperCase();
  destination = destination.trim().toUpperCase();
  if (!/^[A-Z]{3}$/.test(origin) || !/^[A-Z]{3}$/.test(destination) || origin === destination) return null;
  return { origin, destination };
}

function loadRoute(parameter) {
  const supplied = parameter !== undefined && parameter !== null && String(parameter).trim() !== '';
  const route = parseRoute(parameter);
  // An explicitly invalid parameter must not silently reuse another route.
  if (supplied && !route) return null;
  try {
    const fm = FileManager.local();
    const path = fm.joinPath(fm.documentsDirectory(), 'homeview-trains-settings.json');
    if (route) fm.writeString(path, JSON.stringify(route));
    else return parseRoute(JSON.parse(fm.readString(path)));
  } catch (_) { /* A valid parameter still works if local storage is unavailable. */ }
  return route;
}

module.exports = { parseRoute, loadRoute };
