const { theme } = importModule('./theme.js');

function centeredText(stack, value, size, color, bold) {
  // Scriptable ignores text alignment inside stacks. Centre each row with spacers.
  const row = stack.addStack();
  row.addSpacer();
  const item = row.addText(value);
  item.font = bold ? Font.boldSystemFont(size) : Font.systemFont(size);
  item.textColor = new Color(color);
  item.lineLimit = 2;
  item.minimumScaleFactor = 0.7;
  row.addSpacer();
  return item;
}

function centeredIcon(stack, name) {
  const symbol = SFSymbol.named(name);
  if (!symbol) return;
  symbol.applyFont(Font.systemFont(24));
  const row = stack.addStack();
  row.addSpacer();
  const icon = row.addImage(symbol.image);
  icon.imageSize = new Size(24, 24);
  icon.tintColor = new Color(theme.icon);
  row.addSpacer();
  stack.addSpacer(4);
}

function createWidget() {
  const widget = new ListWidget();
  widget.backgroundColor = new Color(theme.background);
  widget.setPadding(8, 6, 8, 6);
  return widget;
}

module.exports = { centeredText, centeredIcon, createWidget };
