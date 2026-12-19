const { getBinsModel } = importModule('./model.js');
const { textLine } = importModule('../../ui/layout.js');
const { theme } = importModule('../../ui/theme.js');

const renderBins = (content, { schedule, now, centered = false }) => {
  const line = (value, size, color, bold = false) => textLine(content, value, size, color, bold, centered);
  const model = getBinsModel({ schedule, now });
  if (!model.available) {
    line('No dates', 17, theme.warning, true);
    content.addSpacer(4);
    line('Update calendar', 11, theme.warning);
  } else {
    const reminder = model.reminder.startsWith('in ') ? `Bins ${model.reminder}` : model.reminder;
    const reminderColor = model.reminder === 'Tonight' ? theme.tonight : theme.text;
    // Normal reminders must not imply a known replacement holiday date.
    if (centered && !model.disrupted && reminder === 'Tomorrow night') {
      // A wrapped WidgetText left-aligns its continuation inside a stack.
      // Give each word its own centred row instead of relying on automatic wrapping.
      line('Tomorrow', 17, reminderColor, true).lineLimit = 1;
      line('night', 17, reminderColor, true).lineLimit = 1;
    } else {
      line(model.disrupted ? 'Holiday delay: check council' : reminder,
        model.disrupted ? 12 : 17, model.disrupted ? theme.warning : reminderColor, true);
    }
    content.addSpacer(10);
    if (model.pattern === 'green') {
      line('Refuse + recycling', 12, theme.status);
      line('Food + paper', 11, theme.status);
    } else {
      line('Food + paper', 12, theme.status);
      line(model.gardenPaused ? 'Garden waste paused' : '+ Garden waste', 11,
        model.gardenPaused ? theme.warning : theme.status);
    }
  }
};

module.exports = { renderBins };
