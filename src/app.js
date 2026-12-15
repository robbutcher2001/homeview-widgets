// One downloaded entry point; each widget selects its view independently.
const { widgetSettings } = importModule('./config.js');
const calendarTrains = importModule('./views/calendar-trains.js');
const household = importModule('./views/household.js');
const { createWidget, centeredText } = importModule('./ui/layout.js');
const { theme } = importModule('./ui/theme.js');

async function render({ schedule }) {
  let parameter = typeof args === 'undefined' ? undefined : args.widgetParameter;
  if ((parameter === undefined || parameter === null || parameter === '') &&
      typeof config !== 'undefined' && config.runsInApp === true && typeof args !== 'undefined') {
    parameter = args.shortcutParameter;
  }
  const settings = widgetSettings(parameter);
  if (!settings || settings.error) {
    const widget = createWidget();
    widget.addSpacer();
    const routeError = settings?.error === 'route';
    centeredText(widget, routeError ? 'Set train route' : 'Set widget view', 14, theme.warning, true);
    widget.addSpacer(6);
    centeredText(widget, routeError ? 'calendar-trains|AAA,BBB' : 'calendar-trains / household', 11, theme.warning);
    widget.addSpacer();
    return widget;
  }
  if (settings.view === 'household') return household.render({ schedule });
  return calendarTrains.render({ routeParameter: settings.routeParameter });
}

module.exports = { render };
