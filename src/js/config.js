const DEFAULT_ADDED_IN_VERSION = 'Version 0.1';
const IGNORED_VERSIONS = new Set(['Version 1.0']);

const AFFIX_SLOTS_BY_LEVEL = [
  { maxLevel: 2, slots: 0 },
  { maxLevel: 4, slots: 1 },
  { maxLevel: 7, slots: 2 },
  { maxLevel: 10, slots: 3 },
  { maxLevel: Infinity, slots: 4 }
];

function getAffixSlots(level) {
  const lvl = parseInt(level, 10);
  if (Number.isNaN(lvl) || lvl < 1) return 0;
  const entry = AFFIX_SLOTS_BY_LEVEL.find(({ maxLevel }) => lvl <= maxLevel);
  return entry ? entry.slots : 4;
}

const UPGRADE_CONFIG = {
  0: { p: 0, q: 1, maxRare: 0 },
  1: { p: 0.05, q: 0.95, maxRare: 1 },
  2: { p: 0.10, q: 0.90, maxRare: 1 },
  3: { p: 0.10, q: 0.90, maxRare: 4 }
};

const UPGRADE_ICONS = [
  null,
  './assets/wiki/Rare_Affixes_I_Upgrade_Icon.png',
  './assets/wiki/Rare_Affixes_II_Upgrade_Icon.png',
  './assets/wiki/Rare_Affixes_III_Upgrade_Icon.png'
];

const CONFIG = {
  gameWikiBase: 'https://windblown.wiki.gg',
  categories: {
    weapons: { label: 'Weapons' },
    trinkets: { label: 'Trinkets' }
  },
  dataCategories: ['weapons', 'trinkets', 'affixes']
};
