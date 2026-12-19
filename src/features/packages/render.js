const { textLine } = importModule('../../ui/layout.js');
const { theme } = importModule('../../ui/theme.js');

const renderPackage = (content, state, { centered = false } = {}) => {
  if (!state.available) {
    textLine(content, 'Packages unavailable', 12, theme.warning, true, centered);
    return;
  }
  // Separate rows keep both words centred even on a small HomeView slot.
  textLine(content, 'Package', 20, theme.warning, true, centered).lineLimit = 1;
  textLine(content, 'outside!', 19, theme.warning, true, centered).lineLimit = 1;
};

module.exports = { renderPackage };
