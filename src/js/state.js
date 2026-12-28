let appState = {
  lang: 'en',
  theme: 'dark',
  selectedVersion: null,
  gearType: 'weapon',
  selectedGear: null,
  level: null,
  rarity: 'common',
  upgradeLevel: 3,
  selectedAffixes: new Set(),
  data: {
    weapons: [],
    trinkets: [],
    affixes: []
  },
  availableVersions: []
};

let availableVersionsList = [];
let selectedVersionParsed = null;

function setAvailableVersions(versions) {
  const normalized = Array.isArray(versions) ? [...versions] : [];
  appState.availableVersions = normalized;
  availableVersionsList = normalized;
}
