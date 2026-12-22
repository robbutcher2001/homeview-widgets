const { textLine } = importModule('../../ui/layout.js');
const { theme } = importModule('../../ui/theme.js');

const renderTrain = (stack, train) => {
  const color = train.warning ? theme.warning : theme.status;
  if (train.paused) {
    for (const value of ['Train updates', 'resume at 06:00']) {
      textLine(stack, value, 12, color, true).lineLimit = 1;
    }
    return;
  }
  if (train.route) {
    const route = `${train.route.origin} → ${train.route.destination}`;
    const heading = textLine(stack, train.departure ? `${train.departure} ${route}` : route, 11, color, true);
    heading.lineLimit = 1;
    const status = textLine(stack, train.status || train.text, 10, color);
    status.lineLimit = 1;
    return;
  }
  const line = textLine(stack, train.text, 12, color, true);
  line.lineLimit = 2;
};

module.exports = { renderTrain };
