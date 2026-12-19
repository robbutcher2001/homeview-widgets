const parseRoute = (value) => {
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
};

const loadRoutes = (parameter) => {
  const supplied = parameter !== undefined && parameter !== null && String(parameter).trim() !== '';
  const validRoutes = (value) => {
    const values = Array.isArray(value) ? value : [value];
    if (!values.length || values.length > 2) return null;
    const routes = values.map(parseRoute);
    if (routes.some((route) => !route)) return null;
    if (new Set(routes.map((route) => `${route.origin},${route.destination}`)).size !== routes.length) return null;
    return routes;
  };
  const routes = supplied ? validRoutes(typeof parameter === 'string' ? parameter.split('|') : parameter) : null;
  // An explicitly invalid parameter must not silently reuse another route.
  if (supplied && !routes) return null;
  try {
    const fm = FileManager.local();
    const path = fm.joinPath(fm.documentsDirectory(), 'homeview-trains-settings.json');
    if (routes) fm.writeString(path, JSON.stringify(routes.length === 1 ? routes[0] : { schema_version: 2, routes }));
    else {
      const saved = JSON.parse(fm.readString(path));
      return validRoutes(saved?.schema_version === 2 ? saved.routes : saved);
    }
  } catch (_) { /* A valid parameter still works if local storage is unavailable. */ }
  return routes;
};

const loadRoute = (parameter) => {
  return loadRoutes(parameter)?.[0] || null;
};

module.exports = { parseRoute, loadRoute, loadRoutes };
