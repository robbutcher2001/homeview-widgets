// Static design samples, with no access to providers or saved household settings.
const { centeredText, createWidget } = importModule('./layout.js');
const { theme } = importModule('./theme.js');

const ICON_COLUMN_WIDTH = 16;
const ICON_TEXT_GAP = 10;
const TEXT_COLUMN_WIDTH = 108;

function line(stack, text, size, color = theme.text, bold = false) {
  const item = centeredText(stack, text, size, color, bold);
  item.lineLimit = 1;
  // Keep this a readability test rather than shrinking text until anything fits.
  item.minimumScaleFactor = 0.9;
}

function feature(stack, symbolName, rows, color = theme.icon, iconSize = 13) {
  const row = stack.addStack();
  row.addSpacer();
  const group = row.addStack();
  group.centerAlignContent();
  group.size = new Size(ICON_COLUMN_WIDTH + ICON_TEXT_GAP + TEXT_COLUMN_WIDTH, 0);
  const iconColumn = group.addStack();
  iconColumn.size = new Size(ICON_COLUMN_WIDTH, 0);
  iconColumn.addSpacer();
  const symbol = SFSymbol.named(symbolName);
  if (symbol) {
    symbol.applyFont(Font.systemFont(iconSize));
    const icon = iconColumn.addImage(symbol.image);
    icon.imageSize = new Size(iconSize, iconSize);
    icon.tintColor = new Color(color);
  }
  iconColumn.addSpacer();
  group.addSpacer(ICON_TEXT_GAP);
  const text = group.addStack();
  text.layoutVertically();
  text.size = new Size(TEXT_COLUMN_WIDTH, 0);
  for (const values of rows) line(text, ...values);
  row.addSpacer();
}

function renderLayoutPreview(parameter) {
  const widget = createWidget();
  widget.setPadding(4, 10, 4, 10);
  widget.addSpacer();
  const content = widget.addStack();
  content.layoutVertically();

  // Two independently centred rows stand in for a wrapped, long calendar event.
  const upper = content.addStack();
  upper.layoutVertically();
  // A 2:1 content allocation, with outer spacers absorbing extra widget height.
  // 96 + 1 + 48 points plus padding fits a nominal 155-point small widget.
  upper.size = new Size(0, 96);
  upper.addSpacer();
  feature(upper, 'calendar', [
    ['Today 18:30 · Sample', 11.5, theme.text, true],
    ['concert & refreshments', 11.5],
  ]);
  upper.addSpacer(10);
  feature(upper, 'tram.fill', [
    ['18:42 AAA → BBB', 11.5, theme.text, true],
    ['Delayed 2m', 11.5, theme.warning],
  ], theme.warning);
  upper.addSpacer();

  const divider = content.addStack();
  divider.size = new Size(0, 1);
  divider.backgroundColor = new Color(theme.text, 0.15);
  divider.addSpacer();

  const lower = content.addStack();
  lower.layoutVertically();
  lower.size = new Size(0, 48);
  lower.setPadding(4, 0, 0, 0);
  lower.addSpacer();
  if (parameter === 'preview-package') {
    feature(lower, 'shippingbox', [
      ['Package', 18, theme.warning, true],
      ['outside!', 17, theme.warning, true],
    ], theme.warning, 16);
  } else if (parameter === 'preview-drying') {
    feature(lower, 'sun.max', [
      ['Good drying', 14, theme.status, true],
      ['until 3pm', 11, theme.status],
    ], theme.status);
  } else {
    // The most crowded normal state: a bin reminder plus two service rows.
    feature(lower, 'trash', [
      ['Bins tonight', 13.5, theme.tonight, true],
      ['Refuse + recycling', 10.5, theme.status],
      ['Food + paper', 10.5, theme.status],
    ], theme.tonight);
  }
  lower.addSpacer();
  widget.addSpacer();
  return widget;
}

module.exports = { renderLayoutPreview };
