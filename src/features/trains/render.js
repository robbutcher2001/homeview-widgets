const { centeredText } = importModule('../../ui/layout.js');
const { theme } = importModule('../../ui/theme.js');

function renderTrain(stack, train) {
  const line = centeredText(stack, train.text, 13, train.warning ? theme.warning : theme.status, true);
  line.lineLimit = 1;
}

module.exports = { renderTrain };
