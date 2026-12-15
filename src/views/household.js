const { renderBins } = importModule('../features/bins/render.js');
const { createWidget, featureBlock } = importModule('../ui/layout.js');

async function render({ schedule }) {
  const now = new Date();
  const widget = createWidget();
  widget.addSpacer();
  const content = widget.addStack();
  content.layoutVertically();
  // First split: only the existing bin feature is implemented for this view.
  renderBins(featureBlock(content, 'trash'), { schedule, now });
  widget.addSpacer();
  // Only local bin dates can change in this view today; no train polling needed.
  widget.refreshAfterDate = new Date(now.getFullYear(), now.getMonth(), now.getDate() + 1);
  return widget;
}

module.exports = { render };
