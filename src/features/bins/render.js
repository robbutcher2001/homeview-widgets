const { getBinsModel } = importModule('./model.js');
const { textLine } = importModule('../../ui/layout.js');
const { theme } = importModule('../../ui/theme.js');

function renderBins(content, { schedule, now }) {
  const model = getBinsModel({ schedule, now });
  if (!model.available) {
    textLine(content, 'No dates', 17, theme.warning, true);
    content.addSpacer(4);
    textLine(content, 'Update calendar', 11, theme.warning);
  } else {
    const reminder = model.reminder.startsWith('in ') ? `Bins ${model.reminder}` : model.reminder;
    const reminderColor = model.reminder === 'Tonight' ? theme.tonight : theme.text;
    // Normal reminders must not imply a known replacement holiday date.
    textLine(content, model.disrupted ? 'Holiday delay: check council' : reminder,
      model.disrupted ? 12 : 17, model.disrupted ? theme.warning : reminderColor, true);
    content.addSpacer(10);
    if (model.pattern === 'green') {
      textLine(content, 'Refuse + recycling', 12, theme.status);
      textLine(content, 'Food + paper', 11, theme.status);
    } else {
      textLine(content, 'Food + paper', 12, theme.status);
      textLine(content, model.gardenPaused ? 'Garden waste paused' : '+ Garden waste', 11,
        model.gardenPaused ? theme.warning : theme.status);
    }
  }
}

module.exports = { renderBins };
