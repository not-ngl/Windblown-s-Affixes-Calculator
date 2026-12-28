const UI_STRINGS = {
  en: {
    gearLabelFetching: 'Fetching icons from the wiki...',
    levelPlaceholder: 'Enter level (e.g., 5)',
    resultLabel: 'Your Choice Odds:',
    upgradeNone: 'None',
    gearWeapon: 'Weapon',
    gearTrinket: 'Trinket',
    commonLegend: 'Common',
    rareLegend: 'Rare',
    rarityCommon: 'Common',
    rarityUncommon: 'Uncommon',
    rarityRare: 'Rare',
    rarityEpic: 'Epic',
    rarityMythic: 'Mythic',
    noSlots: (lvl) => `Level ${lvl} has no affix slots.`,
    noAffixes: (name) => `No affixes available for ${name}.`,
    rerollsPrefix: '(1 in ',
    rerollsSuffix: ' rerolls)',
    errorFail: 'Failed to load data files: ',
    copyrightNotice: `© Motion Twin • Icons & data from <a href="https://windblown.wiki.gg/" target="_blank" rel="noopener">Windblown Wiki</a> (<a href="https://creativecommons.org/licenses/by-sa/4.0/" target="_blank" rel="noopener">CC BY-SA 4.0</a>) • by ngl`,
    switchToLight: 'Switch to Light',
    switchToDark: 'Switch to Dark',
    versionTitle: 'Select game version. Gear and affix availability reflect the selected version.'
  },
  fr: {
    gearLabelFetching: 'Chargement des icônes du wiki...',
    levelPlaceholder: 'Niveau (ex. 5)',
    resultLabel: 'Chances d\'avoir :',
    upgradeNone: 'Aucun',
    gearWeapon: 'Arme',
    gearTrinket: 'Relique',
    commonLegend: 'Commun',
    rareLegend: 'Rare',
    rarityCommon: 'Commun',
    rarityUncommon: 'Atypique',
    rarityRare: 'Rare',
    rarityEpic: 'Épique',
    rarityMythic: 'Mythique',
    noSlots: (lvl) => `Le niveau ${lvl} n'a pas d'emplacement d'affixe.`,
    noAffixes: (name) => `Aucun affixe disponible pour ${name}.`,
    rerollsPrefix: '(1 sur ',
    rerollsSuffix: ' relances)',
    errorFail: 'Échec du chargement des données : ',
    copyrightNotice: `© Motion Twin • Icônes et données du <a href="https://windblown.wiki.gg/fr" target="_blank" rel="noopener">Windblown Wiki</a> (<a href="https://creativecommons.org/licenses/by-sa/4.0/" target="_blank" rel="noopener">CC BY-SA 4.0</a>) • par ngl`,
    switchToLight: 'Mode clair',
    switchToDark: 'Mode sombre',
    versionTitle: 'Sélectionner la version du jeu. La disponibilité des équipements et affixes suit la version sélectionnée.'
  }
};

const isEmbedMode = new URLSearchParams(window.location.search).get('embed') === '1';

const Settings = (function() {
  const LANG_STORAGE_KEY = 'windblownCalculatorLang';
  const THEME_STORAGE_KEY = 'windblownCalculatorTheme';

  function isValidLang(lang) {
    return Object.prototype.hasOwnProperty.call(UI_STRINGS, lang);
  }

  function getLang() {
    return appState.lang;
  }

  function setLang(lang, persist = true) {
    if (!isValidLang(lang)) return;
    appState.lang = lang;
    if (persist) localStorage.setItem(LANG_STORAGE_KEY, lang);
    if (typeof document !== 'undefined') document.documentElement.lang = lang;
  }

  function getLangFromURL() {
    const params = new URLSearchParams(window.location.search);
    const lang = params.get('lang');
    return isValidLang(lang) ? lang : null;
  }

  function setLangFromURL() {
    const urlLang = getLangFromURL();
    if (!urlLang) return false;
    setLang(urlLang);
    return true;
  }

  function getCurrentTheme() {
    return appState.theme === 'light' ? 'light' : 'dark';
  }

  function setTheme(theme, persist = true) {
    const normalized = theme === 'light' ? 'light' : 'dark';
    const isLight = normalized === 'light';
    appState.theme = normalized;
    document.documentElement.classList.toggle('view-dark', !isLight);
    document.documentElement.classList.toggle('view-light', isLight);
    if (persist) localStorage.setItem(THEME_STORAGE_KEY, normalized);
    if (typeof updateThemeToggleLabel === 'function') updateThemeToggleLabel();
  }

  function init() {
    const savedLang = localStorage.getItem(LANG_STORAGE_KEY);
    setLang(isValidLang(savedLang) ? savedLang : 'en');
    setLangFromURL();

    const savedTheme = localStorage.getItem(THEME_STORAGE_KEY);
    const prefersDark = window.matchMedia('(prefers-color-scheme: dark)').matches;
    const initialTheme = isEmbedMode
      ? 'dark'
      : savedTheme === 'light' || savedTheme === 'dark'
        ? savedTheme
        : prefersDark ? 'dark' : 'light';
    setTheme(initialTheme, !isEmbedMode);

    if (isEmbedMode) {
      document.documentElement.classList.add('embed-mode');
      document.body.classList.add('embed-mode');
      setupEmbedThemeSupport();
    }

    updateLangUI();
    updateThemeToggleLabel();
  }

  return {
    getLang,
    setLang,
    getLangFromURL,
    setLangFromURL,
    getCurrentTheme,
    setTheme,
    t: (key) => UI_STRINGS[appState.lang]?.[key] ?? UI_STRINGS.en[key] ?? '',
    uiStrings: UI_STRINGS,
    init
  };
})();

let languageToggleInitialized = false;
let themeToggleInitialized = false;
let embedThemeListenerInstalled = false;

function updateLangUI() {
  const label = document.getElementById('langLabel');
  if (label) label.textContent = Settings.getLang().toUpperCase();
  document.documentElement.lang = Settings.getLang();
  document.querySelectorAll('.lang-option').forEach(option => {
    option.setAttribute('aria-selected', String(option.dataset.lang === Settings.getLang()));
  });
}

function updateThemeToggleLabel() {
  const button = document.getElementById('themeToggleBtn');
  if (!button) return;
  const label = button.querySelector('.theme-label');
  if (label) {
    label.textContent = Settings.getCurrentTheme() === 'light'
      ? Settings.t('switchToDark')
      : Settings.t('switchToLight');
  }
  button.setAttribute('aria-pressed', String(Settings.getCurrentTheme() === 'light'));
}

function setupLanguageToggle() {
  if (languageToggleInitialized) return;
  const button = document.getElementById('langToggleBtn');
  const dropdown = document.getElementById('langDropdown');
  if (!button || !dropdown) return;
  languageToggleInitialized = true;
  let dropdownOpen = false;

  const closeDropdown = () => {
    dropdownOpen = false;
    dropdown.hidden = true;
    button.setAttribute('aria-expanded', 'false');
  };

  button.addEventListener('click', event => {
    event.stopImmediatePropagation();
    event.preventDefault();
    dropdownOpen = !dropdownOpen;
    dropdown.hidden = !dropdownOpen;
    button.setAttribute('aria-expanded', String(dropdownOpen));
  });

  document.addEventListener('click', event => {
    if (dropdownOpen && !dropdown.contains(event.target) && event.target !== button) {
      closeDropdown();
    }
  });

  document.querySelectorAll('.lang-option').forEach(option => {
    option.addEventListener('click', async event => {
      event.stopImmediatePropagation();
      event.preventDefault();
      const newLang = option.dataset.lang;
      closeDropdown();
      if (newLang === Settings.getLang()) return;

      Settings.setLang(newLang);
      const url = new URL(window.location.href);
      url.searchParams.set('lang', newLang);
      history.pushState({}, '', url);
      updateLangUI();
      updateThemeToggleLabel();

      appState.selectedGear = null;
      appState.selectedAffixes.clear();
      appState.level = null;
      const levelInput = document.getElementById('levelInput');
      if (levelInput) levelInput.value = '';

      const loaded = await loadData();
      if (loaded) {
        setupVersionSelector();
        if (typeof renderApp === 'function') renderApp();
      } else if (typeof showDataError === 'function') {
        showDataError(appState.loadError);
      }
    });
  });
}

function setupThemeToggle() {
  if (themeToggleInitialized) return;
  const button = document.getElementById('themeToggleBtn');
  if (!button) return;
  themeToggleInitialized = true;
  updateThemeToggleLabel();
  button.addEventListener('click', () => {
    Settings.setTheme(Settings.getCurrentTheme() === 'light' ? 'dark' : 'light');
  });
}

function setupEmbedThemeSupport() {
  if (embedThemeListenerInstalled) return;
  embedThemeListenerInstalled = true;
  window.addEventListener('message', event => {
    if (event.data?.type !== 'wdb-theme'
      || (event.data.theme !== 'light' && event.data.theme !== 'dark')) return;

    Settings.setTheme(event.data.theme, false);
    if (isEmbedMode && event.data.vars && typeof event.data.vars === 'object') {
      Object.entries(event.data.vars).forEach(([property, value]) => {
        if (property.startsWith('--') && typeof value === 'string' && value) {
          document.documentElement.style.setProperty(property, value);
        }
      });
    }
  });
}
