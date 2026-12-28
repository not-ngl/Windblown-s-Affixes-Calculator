// Preserve the public browser API without coupling the solver to the DOM.
window.ProbabilityCalculator = ProbabilityCalculator;

let eventListenersInitialized = false;

function setupEventListeners() {
  if (eventListenersInitialized) return;
  eventListenersInitialized = true;

  const gearTypeSelect = document.getElementById('gearTypeSelect');
  if (gearTypeSelect) {
    gearTypeSelect.addEventListener('change', onGearTypeChange);
  }

  const gearSelectButton = document.getElementById('gearSelectButton');
  if (gearSelectButton) {
    gearSelectButton.addEventListener('click', event => {
      event.stopPropagation();
      const expanded = gearSelectButton.getAttribute('aria-expanded') === 'true';
      if (expanded) hideGearDropdown();
      else showGearDropdown();
    });
    gearSelectButton.addEventListener('keydown', event => {
      if (event.key === 'Enter' || event.key === ' ') {
        event.preventDefault();
        const expanded = gearSelectButton.getAttribute('aria-expanded') === 'true';
        if (expanded) hideGearDropdown();
        else showGearDropdown();
      } else if (event.key === 'Escape') {
        hideGearDropdown();
      }
    });
  }

  document.addEventListener('click', event => {
    const dropdown = document.getElementById('gearSelectDropdown');
    const button = document.getElementById('gearSelectButton');
    if (dropdown && button && !dropdown.contains(event.target) && event.target !== button) {
      hideGearDropdown();
    }
  });

  const levelInput = document.getElementById('levelInput');
  if (levelInput) {
    levelInput.addEventListener('input', onLevelChange);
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
