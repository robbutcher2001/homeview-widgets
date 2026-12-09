// Direct-download entry point for the module-aware Bootstrap.
// Feature modules and shared UI update together through the source manifest.
const { renderBins } = importModule('./features/bins/render.js');
const { loadTrain } = importModule('./features/trains/provider.js');
const { renderTrain } = importModule('./features/trains/render.js');
const { nextRefreshDate } = importModule('./features/trains/model.js');
const { createWidget } = importModule('./ui/layout.js');
const { loadCalendarEvent } = importModule('./features/calendar/provider.js');
const { renderCalendarEvent } = importModule('./features/calendar/render.js');

async function render({ schedule }) {
  const train = await loadTrain({ parameter: typeof args === 'undefined' ? undefined : args.widgetParameter });
  const event = await loadCalendarEvent();
  const now = new Date();
  const widget = createWidget();
  widget.addSpacer();
  const content = widget.addStack();
  content.layoutVertically();
  renderTrain(content, train);
  content.addSpacer(12);
  renderBins(content, { schedule, now });
  content.addSpacer(10);
  renderCalendarEvent(content, event);
  widget.addSpacer();
  // Best-effort execution request; source/calendar downloads still check daily.
  const refresh = nextRefreshDate(now).getTime();
  widget.refreshAfterDate = new Date(Number.isFinite(event.refreshAt) && event.refreshAt > now.getTime() ?
    Math.min(refresh, event.refreshAt) : refresh);
  return widget;
}

module.exports = { render };
