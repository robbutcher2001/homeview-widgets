const { centeredText } = importModule('../../ui/layout.js');
const { theme } = importModule('../../ui/theme.js');

function renderTrain(stack, train) {
  const color = train.warning ? theme.warning : theme.status;
  if (train.route) {
    const route = `${train.route.origin} → ${train.route.destination}`;
    const heading = centeredText(stack, train.departure ? `${train.departure} ${route}` : route, 11, color, true);
    heading.lineLimit = 1;
    const status = centeredText(stack, train.status || train.text, 10, color);
    status.lineLimit = 1;
    return;
  }
  const line = centeredText(stack, train.text, 12, color, true);
  line.lineLimit = 1;
}

module.exports = { renderTrain };
