function getWikiArray(value) {
  if (Array.isArray(value)) return [...value];
  if (Array.isArray(value?.__array)) return [...value.__array];
  return [];
}

function getDataCollection(category) {
  const dataCategory = category === 'weapon' ? 'weapons'
    : category === 'trinket' ? 'trinkets'
    : category;
  const collection = appState.data[dataCategory] || [];
  return Array.isArray(collection) ? collection : Object.values(collection);
}

function normalizeTooltipOptions(options) {
  return options && typeof options === 'object'
    ? options
    : { effectiveLevel: options };
}

function parseCustomTooltip(baseValue, tooltipText, options = {}) {
  const opts = normalizeTooltipOptions(options);
  const levelMatch = tooltipText.match(/Past Level (\d+)/) || tooltipText.match(/Au-delà du niveau (\d+)/);
  const incrementMatch = tooltipText.match(/([\+\-]\d+(?:[,.]\d+)?)/);
  const baseNumMatch = baseValue.match(/([\+\-]?\d+(?:[,.]\d+)?)/);
  if (!baseNumMatch) return baseValue;

  const parsedRarityIndex = Number(opts.rarityIndex);
  const rarityIndex = Number.isFinite(parsedRarityIndex) ? Math.max(0, parsedRarityIndex) : 0;
  const rarityMode = opts.rarityMode || 'none';
  const multiplier = rarityMode === 'early_slot_and_multiplier'
    ? 1 + rarityIndex * 0.15
    : 1;
  const hasLevelScaling = Boolean(levelMatch && incrementMatch);
  const rawLevel = opts.effectiveLevel ?? appState.level;
  const effectiveLevel = Number(rawLevel);

  if (hasLevelScaling && (rawLevel == null || rawLevel === '' || !Number.isFinite(effectiveLevel))) {
    return baseValue;
  }

  let levelsAbove = 0;
  if (hasLevelScaling) {
    const thresholdLevel = parseInt(levelMatch[1], 10);
    levelsAbove = Math.max(effectiveLevel - thresholdLevel, 0);
  }

  if ((!hasLevelScaling || levelsAbove === 0) && multiplier === 1) return baseValue;

  const perLevelIncrement = hasLevelScaling
    ? parseFloat(incrementMatch[1].replace(',', '.'))
    : 0;
  const baseNum = parseFloat(baseNumMatch[1].replace(',', '.'));
  if (!Number.isFinite(baseNum) || !Number.isFinite(perLevelIncrement)) return baseValue;

  const total = Math.round((baseNum + levelsAbove * perLevelIncrement) * multiplier * 100) / 100;
  const sign = total >= 0 ? '+' : '';
  const locale = appState.lang === 'fr' ? 'fr-FR' : 'en-US';
  return sign + total.toLocaleString(locale) + baseValue.replace(baseNumMatch[0], '');
}

function cleanWikiText(text, options = appState.level) {
  if (text == null) return '';
  const opts = normalizeTooltipOptions(options);
  let result = String(text);
  result = result.replace(/\{\{CustomTooltip\|([^|]+)\|([^}]+)\}\}/g,
    (match, baseValue, tooltipText) => parseCustomTooltip(baseValue, tooltipText, opts));
  result = result.replace(/\{\{[^}]+\|([^{]*)?(?:\|([^{]*))?\}\}/g, (match, arg1, arg2) => {
    return arg2 !== undefined ? arg2.trim() : (arg1 ? arg1.trim() : match);
  });
  return result;
}

function normalizeDataItems(json, category) {
  const rootName = category.charAt(0).toUpperCase() + category.slice(1);
  const items = json?.[rootName];
  if (!items || typeof items !== 'object' || Array.isArray(items)) {
    throw new Error(`Invalid data for ${category}`);
  }

  return Object.entries(items).map(([key, value]) => {
    const raw = value || {};
    return {
      key,
      category,
      name: raw.Name || raw.ShortName || key,
      description: raw.Description || '',
      imageUrl: raw.LocalImage || (raw.Image
        ? `${CONFIG.gameWikiBase}/images/${raw.Image.replace(/ /g, '_')}?format=original`
        : null),
      raw
    };
  });
}

async function loadData() {
  try {
    const suffix = appState.lang === 'en' ? '' : `-${appState.lang}`;
    const previousVersion = appState.selectedVersion;

    const fetchedVersionsPromise = (async () => {
      try {
        let response = await fetch('../data/versions.json');
        if (!response.ok) return null;

        const json = await response.json();
        const versions = json?.versions;
        return Array.isArray(versions)
          && versions.length > 0
          && versions.every(version => typeof version === 'string' && version.trim().length > 0)
          ? versions
          : null;
      } catch {
        return null;
      }
    })();

    const loadedEntries = await Promise.all(CONFIG.dataCategories.map(async category => {
      const response = await fetch(`../data/${category}${suffix}.json`);
      if (!response.ok) {
        throw new Error(`${category}${suffix}.json: ${response.status}`);
      }
      const json = await response.json();
      return { category, items: normalizeDataItems(json, category) };
    }));

    const fetchedVersions = await fetchedVersionsPromise;
    const loadedData = {};
    loadedEntries.forEach(({ category, items }) => {
      loadedData[category] = items;
    });

    const versions = deriveAvailableVersions(loadedData, fetchedVersions);
    appState.data = loadedData;
    appState.selectedGear = null;
    appState.selectedAffixes.clear();
    appState.selectedVersion = previousVersion && versions.includes(previousVersion)
      ? previousVersion
      : null;
    selectedVersionParsed = appState.selectedVersion ? parseVersion(appState.selectedVersion) : null;
    setAvailableVersions(versions);
    appState.loadError = null;

    return true;
  } catch (error) {
    appState.loadError = error.message;
    console.error('Error loading data:', error);
    return false;
  }
}
