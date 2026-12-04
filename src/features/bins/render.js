const { getBinsModel } = importModule('./model.js');
const { centeredText } = importModule('../../ui/layout.js');
const { theme } = importModule('../../ui/theme.js');

function renderBins(content, { schedule, now }) {
  const model = getBinsModel({ schedule, now });
  if (!model.available) {
    centeredText(content, 'No dates', 17, theme.warning, true);
    content.addSpacer(4);
    centeredText(content, 'Update calendar', 11, theme.warning);
  } else {
    const reminder = model.reminder.startsWith('in ') ? `Bins ${model.reminder}` : model.reminder;
    const reminderColor = model.reminder === 'Tonight' ? theme.tonight : theme.text;
    // Normal reminders must not imply a known replacement holiday date.
    centeredText(content, model.disrupted ? 'Holiday delay: check council' : reminder,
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
}

module.exports = { renderBins };
