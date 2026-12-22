const { loadTrains } = importModule('../features/trains/provider.js');
const { renderTrain } = importModule('../features/trains/render.js');
const { nextRefreshDate } = importModule('../features/trains/model.js');
const { loadCalendarEvents } = importModule('../features/calendar/provider.js');
const { renderCalendarEvents } = importModule('../features/calendar/render.js');
const { createWidget, featureBlock } = importModule('../ui/layout.js');

const render = async ({ routeParameter, chooseCalendarInApp = true }) => {
  const now = new Date();
  const trains = await loadTrains({ parameter: routeParameter, now });
  const event = await loadCalendarEvents({ now, chooseCalendarInApp });
  const widget = createWidget({ leading: 0 });
  renderCalendarEvents(featureBlock(widget, 'calendar'), event);
  // Keep the section break, then give all remaining height to the middle.
  // Each section takes its natural height against the widget's outer padding.
  widget.addSpacer(20);
  widget.addSpacer();
  const trainContent = featureBlock(widget, 'tram.fill');
  trains.forEach((train, index) => {
    if (index) trainContent.addSpacer(4);
    renderTrain(trainContent, train);
  });
  const refresh = nextRefreshDate(now).getTime();
  widget.refreshAfterDate = new Date(Number.isFinite(event.refreshAt) && event.refreshAt > now.getTime() ?
    Math.min(refresh, event.refreshAt) : refresh);
  return widget;
};

module.exports = { render };
