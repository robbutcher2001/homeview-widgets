const { textLine } = importModule('../../ui/layout.js');
const { theme } = importModule('../../ui/theme.js');

const renderCalendarEvents = (stack, calendar) => {
  calendar.items.forEach((event, index) => {
    if (index) stack.addSpacer(4);
    textLine(stack, event.text, 11, event.warning ? theme.warning : theme.status);
  });
};

module.exports = { renderCalendarEvents };
