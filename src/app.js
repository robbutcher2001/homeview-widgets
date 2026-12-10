// Temporary entry point for feat/layout-preview. All displayed data is fictional.
const { renderLayoutPreview } = importModule('./ui/layout-preview.js');

async function render() {
  const parameter = typeof args === 'undefined' ? undefined : args.widgetParameter;
  return renderLayoutPreview(parameter);
}

module.exports = { render };
