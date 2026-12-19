const { renderBins } = importModule('../features/bins/render.js');
const { createWidget, iconAbove } = importModule('../ui/layout.js');

const render = async ({ schedule }) => {
  const now = new Date();
  const widget = createWidget();
  widget.addSpacer();
  const content = widget.addStack();
  content.layoutVertically();
  // Bins are the only implemented Household item; centre this standalone state.
  // A future shared layout uses the bin renderer's default left alignment.
  iconAbove(content, 'trash', { centered: true });
  renderBins(content, { schedule, now, centered: true });
  widget.addSpacer();
  // Only local bin dates can change in this view today; no train polling needed.
  widget.refreshAfterDate = new Date(now.getFullYear(), now.getMonth(), now.getDate() + 1);
  return widget;
};

module.exports = { render };
