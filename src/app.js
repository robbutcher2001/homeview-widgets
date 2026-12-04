// Direct-download entry point for the module-aware Bootstrap.
// Feature modules and shared UI update together through the source manifest.
const { renderBins } = importModule('./features/bins/render.js');

async function render({ schedule }) {
  // The shared multi-feature policy will be connected when live providers exist.
  // For this structural migration, preserve the deployed bin widget behaviour.
  return renderBins({ schedule });
}

module.exports = { render };
