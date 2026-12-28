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
  sizeBoostAffixes: new Set(),
  data: {
    weapons: [],
    trinkets: [],
    affixes: []
  },
  availableVersions: []
};

let selectedVersionParsed = null;

function setAvailableVersions(versions) {
  appState.availableVersions = Array.isArray(versions) ? [...versions] : [];
}
