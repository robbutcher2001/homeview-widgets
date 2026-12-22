// One downloaded entry point; each widget selects its view independently.
const { widgetSettings } = importModule('./config.js');
const calendarTrains = importModule('./views/calendar-trains.js');
const household = importModule('./views/household.js');
const { loadCalendarEvents } = importModule('./features/calendar/provider.js');
const { renderCalendarEvents } = importModule('./features/calendar/render.js');
const { createWidget, textLine, featureBlock } = importModule('./ui/layout.js');
const { theme } = importModule('./ui/theme.js');

const configureCalendar = async () => {
  if (typeof config === 'undefined' || config.runsInApp !== true) throw new Error('Open Scriptable for calendar setup');
  // Explicit setup from Bootstrap: no train, package or weather provider access.
  const events = await loadCalendarEvents();
  const widget = createWidget({ leading: 0 });
  widget.addSpacer();
  renderCalendarEvents(featureBlock(widget, 'calendar'), events);
  widget.addSpacer();
  return widget;
};

const render = async ({ schedule, action, previewParameter }) => {
  const inApp = typeof config !== 'undefined' && config.runsInApp === true;
  let parameter = typeof args === 'undefined' ? undefined : args.widgetParameter;
  if ((parameter === undefined || parameter === null || parameter === '') &&
      typeof config !== 'undefined' && config.runsInApp === true && typeof args !== 'undefined') {
    parameter = args.shortcutParameter;
  }
  if (inApp && ['run', 'reset'].includes(action) && ['calendar-trains', 'household'].includes(previewParameter)) {
    parameter = previewParameter;
  }
  const settings = widgetSettings(parameter);
  if (!settings || settings.error) {
    const widget = createWidget();
    widget.addSpacer();
    const routeError = settings?.error === 'route';
    textLine(widget, routeError ? 'Set train route' : 'Set widget view', 14, theme.warning, true);
    widget.addSpacer(6);
    textLine(widget, routeError ? 'calendar-trains|AAA,BBB' : 'calendar-trains / household', 11, theme.warning);
    widget.addSpacer();
    return widget;
  }
  if (settings.view === 'household') return household.render({ schedule });
  return calendarTrains.render({ routeParameter: settings.routeParameter,
    chooseCalendarInApp: !['run', 'reset'].includes(action) });
};

module.exports = { render, configureCalendar };
