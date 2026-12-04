const { getBinsModel } = importModule('./model.js');
const { centeredIcon, centeredText, createWidget } = importModule('../../ui/layout.js');
const { theme } = importModule('../../ui/theme.js');

function renderBins({ schedule }) {
  const widget = createWidget();
  widget.addSpacer();
  const content = widget.addStack();
  content.layoutVertically();

  centeredIcon(content, 'trash');
  centeredText(content, 'Bins', 22, theme.text, true);
  content.addSpacer(14);

  const model = getBinsModel({ schedule, now: new Date() });
  if (!model.available) {
    centeredText(content, 'No dates', 17, theme.warning, true);
    content.addSpacer(4);
    centeredText(content, 'Update calendar', 11, theme.warning);
  } else {
    const reminderColor = model.reminder === 'Tonight' ? theme.tonight : theme.text;
    // Normal reminders must not imply a known replacement holiday date.
    centeredText(content, model.disrupted ? 'Holiday delay: check council' : model.reminder,
      model.disrupted ? 12 : 17, model.disrupted ? theme.warning : reminderColor, true);
    content.addSpacer(10);
    if (model.pattern === 'green') {
      centeredText(content, 'Refuse + recycling', 12, theme.status);
      centeredText(content, 'Food + paper', 11, theme.status);
    } else {
      centeredText(content, 'Food + paper', 12, theme.status);
      centeredText(content, model.gardenPaused ? 'Garden waste paused' : '+ Garden waste', 11,
        model.gardenPaused ? theme.warning : theme.status);
    }
  }

  widget.addSpacer();
  // Best-effort visual refresh; Bootstrap independently controls GitHub checks.
  widget.refreshAfterDate = new Date(Date.now() + 60 * 60 * 1000);
  return widget;
}

module.exports = { renderBins };
