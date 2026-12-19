const { renderBins } = importModule('../features/bins/render.js');
const { loadPackage } = importModule('../features/packages/provider.js');
const { renderPackage } = importModule('../features/packages/render.js');
const { nextPackageRefreshDate } = importModule('../features/packages/model.js');
const { createWidget, featureBlock, iconAbove } = importModule('../ui/layout.js');
const { theme } = importModule('../ui/theme.js');

const render = async ({ schedule }) => {
  const now = new Date();
  const state = await loadPackage();
  const unavailable = !state.available;
  const widget = createWidget({ leading: unavailable ? 0 : 10 });
  widget.addSpacer();
  const content = widget.addStack();
  content.layoutVertically();
  if (state.available && state.detected) {
    // A confirmed package takes over Household at any hour, even with no bin data.
    iconAbove(content, 'shippingbox', { color: theme.warning, centered: true });
    renderPackage(content, state, { centered: true });
  } else if (unavailable) {
    renderPackage(featureBlock(content, 'shippingbox', { color: theme.warning }), state);
    content.addSpacer(16);
    renderBins(featureBlock(content, 'trash'), { schedule, now });
  } else {
    iconAbove(content, 'trash', { centered: true });
    renderBins(content, { schedule, now, centered: true });
  }
  widget.addSpacer();
  widget.refreshAfterDate = nextPackageRefreshDate(now);
  return widget;
};

module.exports = { render };
