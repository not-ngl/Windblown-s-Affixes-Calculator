const UI_STRINGS = {
  en: {
    gearLabelFetching: 'Fetching icons from the wiki...',
    levelPlaceholder: 'Level',
    resultLabel: 'Your Choice Odds:',
    generalParametersLabel: 'General parameters',
    affixesLabel: 'Affixes',
    gearTypeToggleLabel: (current) => `Gear type: ${current}`,
    gearTypeToggleTitle: (current, next) => `Gear type: ${current}. Switch to ${next}.`,
    removeAffix: (description) => `Remove affix: ${description}`,
    summaryEmpty: 'Select a gear item',
    upgradeNone: 'None',
    upgradeMinimumVersion: (version) => `v${version}+`,
    upgradeMinimumVersionTitle: (version) => `Requires version ${version} or later.`,
    gearWeapon: 'Weapon',
    gearTrinket: 'Trinket',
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
    copyrightNotice: `© <a href="https://windblown.game/" target="_blank" rel="noopener">Motion Twin</a> • Icons & data from <a href="https://windblown.wiki.gg/" target="_blank" rel="noopener">Windblown Wiki</a> (<a href="https://creativecommons.org/licenses/by-sa/4.0/" target="_blank" rel="noopener">CC BY-SA 4.0</a>) • by ngl`,
    switchToLight: 'Switch to Light',
    switchToDark: 'Switch to Dark',
    themeToggleLabel: 'Toggle light/dark theme',
    versionTitle: 'Select game version. Gear and affix availability reflect the selected version.'
  },
  fr: {
    gearLabelFetching: 'Chargement des icônes du wiki...',
    levelPlaceholder: 'Niveau',
    resultLabel: 'Chances d\'avoir :',
    generalParametersLabel: 'Paramètres généraux',
    affixesLabel: 'Affixes',
    gearTypeToggleLabel: (current) => `Type d'équipement : ${current}`,
    gearTypeToggleTitle: (current, next) => `Type d'équipement : ${current}. Passer à ${next}.`,
    removeAffix: (description) => `Retirer l'affixe : ${description}`,
    summaryEmpty: 'Sélectionnez un équipement',
    upgradeNone: 'Aucun',
    upgradeMinimumVersion: (version) => `v${version}+`,
    upgradeMinimumVersionTitle: (version) => `Nécessite la version ${version} ou une version ultérieure.`,
    gearWeapon: 'Arme',
    gearTrinket: 'Relique',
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
    copyrightNotice: `© <a href="https://windblown.game/" target="_blank" rel="noopener">Motion Twin</a> • Icônes et données du <a href="https://windblown.wiki.gg/fr" target="_blank" rel="noopener">Windblown Wiki</a> (<a href="https://creativecommons.org/licenses/by-sa/4.0/" target="_blank" rel="noopener">CC BY-SA 4.0</a>) • par ngl`,
    switchToLight: 'Mode clair',
    switchToDark: 'Mode sombre',
    themeToggleLabel: 'Basculer entre les modes clair et sombre',
    versionTitle: 'Sélectionner la version du jeu. La disponibilité des équipements et affixes suit la version sélectionnée.'
  }
};

const isEmbedMode = new URLSearchParams(window.location.search).get('embed') === '1';
const EMBED_THEME_ORIGIN = 'https://windblown.wiki.gg';
const EMBED_THEME_PROPERTIES = new Set([
  '--theme-content-background',
  '--theme-content-background-secondary',
  '--theme-content-border',
  '--theme-content-text',
  '--theme-content-text-muted',
  '--theme-content-heading',
  '--theme-content-link',
  '--theme-accent',
  '--theme-accent-hover',
  '--theme-accent-label',
  '--theme-content-bg-rgb',
  '--theme-content-link-rgb',
  '--wiki-content-border-image'
]);
const EMBED_THEME_URL_ORIGINS = new Set(['https://wiki.gg', EMBED_THEME_ORIGIN]);

function isValidEmbedThemeValue(value) {
  if (typeof value !== 'string' || !value.trim()) return false;
  if (!/url\s*\(/i.test(value)) return true;

  const match = value.trim().match(/^url\(\s*(?:(["'])(.*?)\1|([^)\s]+))\s*\)$/i);
  if (!match) return false;

  try {
    const url = new URL(match[2] ?? match[3]);
    return url.protocol === 'https:' && EMBED_THEME_URL_ORIGINS.has(url.origin);
  } catch {
    return false;
  }
}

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
    setLang(urlLang, !isEmbedMode);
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

    const darkIcon = document.getElementById('theme-dark-icon');
    const lightIcon = document.getElementById('theme-light-icon');
    const logo = document.getElementById('site-logo');
    if (darkIcon) {
      darkIcon.setAttribute('src', isLight
        ? './assets/wiki/Cataclysmic_Off_Icon_Old.png'
        : './assets/wiki/Cataclysmic_Icon_Old.png');
      darkIcon.classList.toggle('is-active', !isLight);
    }
    if (lightIcon) {
      lightIcon.setAttribute('src', isLight
        ? './assets/wiki/Clear_Sky_Icon_Old.png'
        : './assets/wiki/Clear_Sky_Off_Icon_Old.png');
      lightIcon.classList.toggle('is-active', isLight);
    }
    if (logo) {
      logo.setAttribute('src', isLight
        ? './assets/wac-logo-light.png'
        : './assets/wac-logo-dark.png');
    }

    if (persist) localStorage.setItem(THEME_STORAGE_KEY, normalized);
    updateThemeToggleLabel();
  }

  function init() {
    const savedLang = localStorage.getItem(LANG_STORAGE_KEY);
    setLang(isValidLang(savedLang) ? savedLang : 'en', !isEmbedMode);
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
  const button = document.getElementById('theme-toggle');
  if (!button) return;
  const isLight = Settings.getCurrentTheme() === 'light';
  const label = Settings.t('themeToggleLabel');
  const actionLabel = isLight ? Settings.t('switchToDark') : Settings.t('switchToLight');
  button.setAttribute('aria-label', label);
  button.setAttribute('title', actionLabel);
  button.setAttribute('aria-pressed', String(isLight));
}

function setupLanguageToggle() {
  if (isEmbedMode || languageToggleInitialized) return;
  const button = document.getElementById('langToggleBtn');
  const dropdown = document.getElementById('langDropdown');
  if (!button || !dropdown) return;
  languageToggleInitialized = true;
  const dropdownController = createDropdownController(button, dropdown);

  document.querySelectorAll('.lang-option').forEach(option => {
    option.addEventListener('click', async event => {
      event.preventDefault();
      const newLang = option.dataset.lang;
      dropdownController.close();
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
        renderApp();
      } else {
        showDataError(appState.loadError);
      }
    });
  });
}

function setupThemeToggle() {
  if (isEmbedMode || themeToggleInitialized) return;
  const button = document.getElementById('theme-toggle');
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
    if (event.origin !== EMBED_THEME_ORIGIN) return;
    if (event.data?.type !== 'wdb-theme'
      || (event.data.theme !== 'light' && event.data.theme !== 'dark')) return;

    Settings.setTheme(event.data.theme, false);
    if (isEmbedMode && event.data.vars && typeof event.data.vars === 'object') {
      Object.entries(event.data.vars).forEach(([property, value]) => {
        if (!EMBED_THEME_PROPERTIES.has(property) || !isValidEmbedThemeValue(value)) return;
        document.documentElement.style.setProperty(property, value);
      });
    }
  });
}
