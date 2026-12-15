// View selection is per widget. Never save it as a device-wide default.
const { parseRoute } = importModule('./features/trains/config.js');

function widgetSettings(parameter) {
  if (typeof parameter !== 'string') return null;
  const fields = parameter.split('|').map((field) => field.trim());
  const view = fields[0].toLowerCase();
  if (view === 'household') return fields.length === 1 ? { view } : null;
  if (view !== 'calendar-trains' || fields.length > 2) return null;
  if (fields.length === 1) return { view, routeParameter: undefined };
  const route = parseRoute(fields[1]);
  if (!route) return { view, error: 'route' };
  return { view, routeParameter: `${route.origin},${route.destination}` };
}

module.exports = { widgetSettings };
