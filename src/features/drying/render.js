const { textLine } = importModule('../../ui/layout.js');
const { theme } = importModule('../../ui/theme.js');

const renderDrying = (content, state, { centered = false } = {}) => {
  const warning = ['poor', 'unavailable'].includes(state.status);
  const match = /^(Good|Slow) drying until (.+)$/.exec(state.message);
  const splitWarnings = {
    'Too cold for drying': ['Too cold', 'for drying'],
    'Too humid for drying': ['Too humid', 'for drying'],
    'Too windy for drying': ['Too windy', 'for drying'],
    'Too still for drying': ['Too still', 'for drying'],
    'Not enough drying time': ['Not enough', 'drying time'],
  };
  const lines = state.status === 'quiet' ? ['Drying advice resumes', 'at sunrise']
    : match ? [`${match[1]} drying`, `until ${match[2]}`] : [state.message];
  const displayLines = centered && Object.prototype.hasOwnProperty.call(splitWarnings, state.message)
    ? splitWarnings[state.message] : lines;
  for (const line of displayLines) {
    const text = textLine(content, line, centered ? 14 : 12,
      warning ? theme.warning : theme.status, warning, centered);
    if (centered) text.lineLimit = 1;
  }
};

module.exports = { renderDrying };
