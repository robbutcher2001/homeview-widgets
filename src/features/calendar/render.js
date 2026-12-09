const { centeredText } = importModule('../../ui/layout.js');
const { theme } = importModule('../../ui/theme.js');

function renderCalendarEvent(stack, event) {
  // Temporary extra item: cap wrapping to keep the small widget usable.
  centeredText(stack, event.text, 11, event.warning ? theme.warning : theme.status);
}

module.exports = { renderCalendarEvent };
