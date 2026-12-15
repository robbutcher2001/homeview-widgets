const { loadTrain } = importModule('../features/trains/provider.js');
const { renderTrain } = importModule('../features/trains/render.js');
const { nextRefreshDate } = importModule('../features/trains/model.js');
const { loadCalendarEvent } = importModule('../features/calendar/provider.js');
const { renderCalendarEvent } = importModule('../features/calendar/render.js');
const { createWidget } = importModule('../ui/layout.js');

async function render({ routeParameter }) {
  const train = await loadTrain({ parameter: routeParameter });
  const event = await loadCalendarEvent();
  const now = new Date();
  const widget = createWidget();
  widget.addSpacer();
  const content = widget.addStack();
  content.layoutVertically();
  renderCalendarEvent(content, event);
  content.addSpacer(12);
  renderTrain(content, train);
  widget.addSpacer();
  const refresh = nextRefreshDate(now).getTime();
  widget.refreshAfterDate = new Date(Number.isFinite(event.refreshAt) && event.refreshAt > now.getTime() ?
    Math.min(refresh, event.refreshAt) : refresh);
  return widget;
}

module.exports = { render };
