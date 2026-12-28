// Preserve the public browser API without coupling the solver to the DOM.
window.ProbabilityCalculator = ProbabilityCalculator;

let eventListenersInitialized = false;

function setupEventListeners() {
  if (eventListenersInitialized) return;
  eventListenersInitialized = true;

  setupGearDropdown();

  const levelInput = document.getElementById('levelInput');
  if (levelInput) {
    levelInput.addEventListener('input', onLevelChange);
    levelInput.addEventListener('wheel', onLevelWheel, { passive: false });
  }
}

async function init() {
  Settings.init();
  setupLanguageToggle();
  setupThemeToggle();
  setupEventListeners();

  const loaded = await loadData();
  if (!loaded) {
    showDataError(appState.loadError);
    return;
  }

  setupVersionSelector();
  setupRaritySelector();
  renderApp();
}

document.addEventListener('DOMContentLoaded', init);
