const { theme } = importModule('./theme.js');

const textLine = (stack, value, size, color, bold, centered = false) => {
  // Stack alignment uses spacers; standalone Household items opt into centring.
  const row = stack.addStack();
  row.layoutHorizontally();
  if (centered) row.addSpacer();
  const item = row.addText(value);
  item.font = bold ? Font.boldSystemFont(size) : Font.systemFont(size);
  item.textColor = new Color(color);
  item.lineLimit = 2;
  item.minimumScaleFactor = 0.7;
  row.addSpacer();
  return item;
};

const featureBlock = (stack, symbolName, { color = theme.icon } = {}) => {
  const row = stack.addStack();
  row.layoutHorizontally();
  // Shared sections use compact icons at the first line (default top alignment).
  const column = row.addStack();
  column.layoutHorizontally();
  column.centerAlignContent();
  column.size = new Size(12, 0);
  column.addSpacer();
  const symbol = SFSymbol.named(symbolName);
  if (symbol) {
    const size = 12;
    symbol.applyFont(Font.systemFont(size));
    const icon = column.addImage(symbol.image);
    icon.imageSize = new Size(size, size);
    icon.tintColor = new Color(color);
  }
  column.addSpacer();
  row.addSpacer(4);
  const content = row.addStack();
  content.layoutVertically();
  return content;
};

const iconAbove = (stack, symbolName, { color = theme.icon, centered = false } = {}) => {
  const symbol = SFSymbol.named(symbolName);
  if (!symbol) return;
  symbol.applyFont(Font.systemFont(24));
  const row = stack.addStack();
  row.layoutHorizontally();
  if (centered) row.addSpacer();
  const icon = row.addImage(symbol.image);
  icon.imageSize = new Size(24, 24);
  icon.tintColor = new Color(color);
  row.addSpacer();
  stack.addSpacer(10);
};

const createWidget = ({ leading = 10 } = {}) => {
  const widget = new ListWidget();
  widget.backgroundColor = new Color(theme.background);
  widget.setPadding(8, leading, 8, 10);
  return widget;
};

module.exports = { textLine, featureBlock, iconAbove, createWidget };
