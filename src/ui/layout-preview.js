// Static design samples, with no access to providers or saved household settings.
const { centeredText, createWidget } = importModule('./layout.js');
const { theme } = importModule('./theme.js');

function line(stack, text, size, color = theme.text, bold = false) {
  const item = centeredText(stack, text, size, color, bold);
  item.lineLimit = 1;
  // Keep this a readability test rather than shrinking text until anything fits.
  item.minimumScaleFactor = 0.9;
}

function renderLayoutPreview(parameter) {
  const widget = createWidget();
  widget.setPadding(10, 10, 10, 10);
  widget.addSpacer();
  const content = widget.addStack();
  content.layoutVertically();

  // Two independently centred rows stand in for a wrapped, long calendar event.
  const upper = content.addStack();
  upper.layoutVertically();
  line(upper, 'Today 18:30 · Sample', 12, theme.text, true);
  line(upper, 'concert & refreshments', 12);
  upper.addSpacer(6);
  line(upper, 'Train 18:42 · Delayed 12m', 11.5, theme.warning, true);

  content.addSpacer(9);
  const divider = content.addStack();
  divider.size = new Size(0, 1);
  divider.backgroundColor = new Color(theme.text, 0.15);
  divider.addSpacer();
  content.addSpacer(9);

  const lower = content.addStack();
  lower.layoutVertically();
  if (parameter === 'preview-package') {
    line(lower, 'Package', 22, theme.warning, true);
    line(lower, 'outside!', 20, theme.warning, true);
  } else if (parameter === 'preview-drying') {
    line(lower, 'Good drying', 17, theme.status, true);
    lower.addSpacer(4);
    line(lower, 'until 3pm', 12, theme.status);
  } else {
    // The most crowded normal state: a bin reminder plus two service rows.
    line(lower, 'Bins tonight', 18, theme.tonight, true);
    lower.addSpacer(4);
    line(lower, 'Refuse + recycling', 12, theme.status);
    line(lower, 'Food + paper', 12, theme.status);
  }
  widget.addSpacer();
  return widget;
}

module.exports = { renderLayoutPreview };
