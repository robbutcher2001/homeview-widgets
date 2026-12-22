const { renderBins } = importModule('../features/bins/render.js');
const { loadPackage } = importModule('../features/packages/provider.js');
const { renderPackage } = importModule('../features/packages/render.js');
const { loadDrying } = importModule('../features/drying/provider.js');
const { renderDrying } = importModule('../features/drying/render.js');
const { binsVisible, nextHouseholdRefresh } = importModule('../features/drying/model.js');
const { createWidget, featureBlock, iconAbove } = importModule('../ui/layout.js');
const { theme } = importModule('../ui/theme.js');

const render = async ({ schedule }) => {
  const now = new Date();
  const state = await loadPackage();
  const items = [];
  let drying;
  if (state.available && state.detected) {
    // Never fetch weather during a confirmed 24/7 package takeover.
    items.push({ symbol: 'shippingbox', color: theme.warning, render: (stack, centered) => renderPackage(stack, state, { centered }) });
  } else {
    drying = await loadDrying();
    if (!state.available) items.push({ symbol: 'shippingbox', color: theme.warning,
      render: (stack, centered) => renderPackage(stack, state, { centered }) });
    if (binsVisible(now)) items.push({ symbol: 'trash', color: theme.icon,
      render: (stack, centered) => renderBins(stack, { schedule, now, centered }) });
    // Quiet text is redundant beside an active bin reminder or package warning.
    if (drying.status !== 'quiet' || items.length === 0) items.push({ symbol: drying.status === 'quiet' ? 'sunrise' : 'sun.max',
      color: ['poor', 'unavailable'].includes(drying.status) ? theme.warning : theme.icon,
      render: (stack, centered) => renderDrying(stack, drying, { centered }) });
  }
  const centered = items.length === 1;
  const widget = createWidget({ leading: centered ? 10 : 0 });
  widget.addSpacer();
  // Shared items use the widget's available height; standalone items stay grouped.
  const content = centered ? widget.addStack() : widget;
  if (centered) content.layoutVertically();
  for (const [index, item] of items.entries()) {
    if (index) {
      // Each middle gap gets twice the spare height of either outer gap.
      content.addSpacer(20);
      content.addSpacer();
      content.addSpacer();
    }
    if (centered) {
      iconAbove(content, item.symbol, { color: item.color, centered: true });
      item.render(content, true);
    } else item.render(featureBlock(content, item.symbol, { color: item.color }), false);
  }
  widget.addSpacer();
  widget.refreshAfterDate = nextHouseholdRefresh(now, drying);
  return widget;
};

module.exports = { render };
