// View selection is per widget. Never save it as a device-wide default.
const { parseRoute } = importModule('./features/trains/config.js');

const widgetSettings = (parameter) => {
  if (typeof parameter !== 'string') return null;
  const fields = parameter.split('|').map((field) => field.trim());
  const view = fields[0].toLowerCase();
  if (view === 'household') return fields.length === 1 ? { view } : null;
  if (view !== 'calendar-trains' || fields.length > 3) return null;
  if (fields.length === 1) return { view, routeParameter: undefined };
  const routes = fields.slice(1).map(parseRoute);
  if (routes.some((route) => !route)) return { view, error: 'route' };
  const parameters = routes.map((route) => `${route.origin},${route.destination}`);
  if (new Set(parameters).size !== parameters.length) return { view, error: 'route' };
  return { view, routeParameter: parameters.join('|') };
};

module.exports = { widgetSettings };
