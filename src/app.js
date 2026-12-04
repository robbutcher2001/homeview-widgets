// Direct-download entry point for the module-aware Bootstrap.
// Feature modules and shared UI update together through the source manifest.
const { renderBins } = importModule('./features/bins/render.js');
const { loadTrain } = importModule('./features/trains/provider.js');
const { renderTrain } = importModule('./features/trains/render.js');
const { REFRESH_MS } = importModule('./features/trains/model.js');
const { createWidget } = importModule('./ui/layout.js');

async function render({ schedule }) {
  const train = await loadTrain({ parameter: typeof args === 'undefined' ? undefined : args.widgetParameter });
  const now = new Date();
  const widget = createWidget();
  widget.addSpacer();
  const content = widget.addStack();
  content.layoutVertically();
  renderTrain(content, train);
  content.addSpacer(12);
  renderBins(content, { schedule, now });
  widget.addSpacer();
  // Best-effort execution request; source/calendar downloads still check daily.
  widget.refreshAfterDate = new Date(now.getTime() + REFRESH_MS);
  return widget;
}

module.exports = { render };
