const { theme } = importModule('./theme.js');

function textLine(stack, value, size, color, bold, centered = false) {
  // Stack alignment uses spacers; only standalone bins opt into centring.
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
}

function featureBlock(stack, symbolName, { color = theme.icon, compact = false } = {}) {
  const row = stack.addStack();
  row.layoutHorizontally();
  // Compact calendar/train icons stay at the first line (the default top alignment).
  if (!compact) row.centerAlignContent();
  const column = row.addStack();
  column.layoutHorizontally();
  column.centerAlignContent();
  column.size = new Size(compact ? 12 : 20, 0);
  column.addSpacer();
  const symbol = SFSymbol.named(symbolName);
  if (symbol) {
    const size = compact ? 12 : 14;
    symbol.applyFont(Font.systemFont(size));
    const icon = column.addImage(symbol.image);
    icon.imageSize = new Size(size, size);
    icon.tintColor = new Color(color);
  }
  column.addSpacer();
  row.addSpacer(compact ? 4 : 10);
  const content = row.addStack();
  content.layoutVertically();
  return content;
}

function iconAbove(stack, symbolName, { color = theme.icon, centered = false } = {}) {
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
}

function createWidget({ leading = 10 } = {}) {
  const widget = new ListWidget();
  widget.backgroundColor = new Color(theme.background);
  widget.setPadding(8, leading, 8, 10);
  return widget;
}

module.exports = { textLine, featureBlock, iconAbove, createWidget };
