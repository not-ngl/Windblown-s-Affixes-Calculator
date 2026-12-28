const DEFAULT_ADDED_IN_VERSION = 'Version 0.1';

const RARITIES = ['common', 'uncommon', 'rare', 'epic', 'mythic'];
const RARITY_CONFIG = RARITIES.map((name, index) => ({
  name,
  index,
  levelOffset: index,
  multiplier: 1 + index * 0.15
}));

const VERSION_CONFIGS = [
  {
    since: 'Version 0.1',
    maxLevel: 7,
    maxUpgradeAvailable: 0,
    rareAffixesExist: false,
    raritiesAvailable: false,
    rareMode: 'none',
    rarityMode: 'none'
  },
  {
    since: 'Version 0.3',
    maxLevel: null,
    maxUpgradeAvailable: 0,
    rareAffixesExist: false,
    raritiesAvailable: false,
    rareMode: 'none',
    rarityMode: 'none'
  },
  {
    since: 'Version 0.7',
    maxLevel: null,
    maxUpgradeAvailable: 1,
    rareAffixesExist: true,
    raritiesAvailable: false,
    rareMode: 'single',
    rarityMode: 'none'
  },
  {
    since: 'Version 0.9',
    maxLevel: null,
    maxUpgradeAvailable: 2,
    rareAffixesExist: true,
    raritiesAvailable: true,
    rareMode: 'single',
    rarityMode: 'additive_level'
  },
  {
    since: 'Version 0.10',
    maxLevel: null,
    maxUpgradeAvailable: 3,
    rareAffixesExist: true,
    raritiesAvailable: true,
    rareMode: 'independent',
    rarityMode: 'additive_level'
  },
  {
    since: 'Version 0.99',
    maxLevel: null,
    maxUpgradeAvailable: 3,
    rareAffixesExist: true,
    raritiesAvailable: true,
    rareMode: 'chained',
    rarityMode: 'early_slot_and_multiplier'
  }
];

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
