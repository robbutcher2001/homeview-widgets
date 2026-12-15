const { loadTrains } = importModule('../features/trains/provider.js');
const { renderTrain } = importModule('../features/trains/render.js');
const { nextRefreshDate } = importModule('../features/trains/model.js');
const { loadCalendarEvents } = importModule('../features/calendar/provider.js');
const { renderCalendarEvents } = importModule('../features/calendar/render.js');
const { createWidget } = importModule('../ui/layout.js');

async function render({ routeParameter }) {
  const now = new Date();
  const trains = await loadTrains({ parameter: routeParameter, now });
  const event = await loadCalendarEvents({ now });
  const widget = createWidget();
  widget.addSpacer();
  const content = widget.addStack();
  content.layoutVertically();
  renderCalendarEvents(content, event);
  content.addSpacer(20);
  trains.forEach((train, index) => {
    if (index) content.addSpacer(4);
    renderTrain(content, train);
  });
  widget.addSpacer();
  const refresh = nextRefreshDate(now).getTime();
  widget.refreshAfterDate = new Date(Number.isFinite(event.refreshAt) && event.refreshAt > now.getTime() ?
    Math.min(refresh, event.refreshAt) : refresh);
  return widget;
}

module.exports = { render };
