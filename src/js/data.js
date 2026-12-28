function getWikiArray(value) {
  if (Array.isArray(value)) return [...value];
  if (Array.isArray(value?.__array)) return [...value.__array];
  return [];
}

function parseCustomTooltip(baseValue, tooltipText, currentLevel) {
  const levelMatch = tooltipText.match(/Past Level (\d+)/) || tooltipText.match(/Au-delà du niveau (\d+)/);
  if (!levelMatch) return baseValue;

  const thresholdLevel = parseInt(levelMatch[1], 10);
  const incrementMatch = tooltipText.match(/([\+\-]\d+(?:[,.]\d+)?)/);
  if (!incrementMatch) return baseValue;

  const perLevelIncrement = parseFloat(incrementMatch[1].replace(',', '.'));
  const baseNumMatch = baseValue.match(/([\+\-]?\d+(?:[,.]\d+)?)/);
  if (!baseNumMatch) return baseValue;

  const baseNum = parseFloat(baseNumMatch[1].replace(',', '.'));
  if (currentLevel > thresholdLevel) {
    const total = Math.round((baseNum + (currentLevel - thresholdLevel) * perLevelIncrement) * 100) / 100;
    const sign = total >= 0 ? '+' : '';
    const locale = appState.lang === 'fr' ? 'fr-FR' : 'en-US';
    return sign + total.toLocaleString(locale) + baseValue.replace(baseNumMatch[0], '');
  }

  return baseValue;
}

function cleanWikiText(text, currentLevel = appState.level) {
  if (text == null) return '';
  let result = String(text);
  result = result.replace(/\{\{CustomTooltip\|([^|]+)\|([^}]+)\}\}/g,
    (match, baseValue, tooltipText) => parseCustomTooltip(baseValue, tooltipText, currentLevel));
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
      imageUrl: raw.LocalImage || null,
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
        const response = await fetch('./data/versions.json');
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
      const response = await fetch(`./data/${category}${suffix}.json`);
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

    console.log('Data loaded:', {
      weaponsCount: loadedData.weapons.length,
      affixesCount: loadedData.affixes.length,
      trinketsCount: loadedData.trinkets.length,
      versionsCount: versions.length
    });
    return true;
  } catch (error) {
    appState.loadError = error.message;
    console.error('Error loading data:', error);
    return false;
  }
}
