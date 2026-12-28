let versionConfigsParsed = null;

function getVersionConfigs() {
  if (!versionConfigsParsed) {
    versionConfigsParsed = VERSION_CONFIGS
      .map(config => ({ ...config, parsed: parseVersion(config.since) }))
      .filter(config => config.parsed)
      .sort((a, b) => compareVersions(a.parsed, b.parsed));
  }
  return versionConfigsParsed;
}

function resolveVersionConfig(versionStr) {
  const configs = getVersionConfigs();
  if (!configs.length) return null;

  const target = parseVersion(versionStr)
    || parseVersion(availableVersionsList[availableVersionsList.length - 1]);
  let chosen = configs[0];

  for (const config of configs) {
    if (!target || compareVersions(config.parsed, target) <= 0) chosen = config;
    else break;
  }
  return chosen;
}

function getCurrentVersionConfig() {
  return resolveVersionConfig(appState.selectedVersion);
}

function applyVersionRules(versionConfig = getCurrentVersionConfig()) {
  if (!versionConfig) return null;

  const maxLevel = versionConfig.maxLevel;
  if (typeof document !== 'undefined') {
    const levelInput = document.getElementById('levelInput');
    if (levelInput) {
      levelInput.max = maxLevel || '';
      const inputLevel = parseInt(levelInput.value, 10);
      if (maxLevel != null && !Number.isNaN(inputLevel) && inputLevel > maxLevel) {
        levelInput.value = String(maxLevel);
        appState.level = String(maxLevel);
      }
    }
  }

  if (maxLevel != null && appState.level != null) {
    const stateLevel = parseInt(appState.level, 10);
    if (!Number.isNaN(stateLevel) && stateLevel > maxLevel) {
      appState.level = String(maxLevel);
    }
  }

  if (appState.upgradeLevel > versionConfig.maxUpgradeAvailable) {
    appState.upgradeLevel = versionConfig.maxUpgradeAvailable;
  }
  if (!versionConfig.raritiesAvailable) {
    appState.rarity = 'common';
  }

  return versionConfig;
}

function getEffectiveSelectedVersion() {
  return selectedVersionParsed || parseVersion(appState.selectedVersion);
}

function parseVersion(versionStr) {
  if (!versionStr || typeof versionStr !== 'string') return null;
  const match = versionStr.match(/Version\s+(\d+)\.(\d+)/i);
  if (!match) return null;
  return {
    original: versionStr,
    major: parseInt(match[1], 10),
    minor: parseInt(match[2], 10)
  };
}

function compareVersions(v1, v2) {
  if (v1.major !== v2.major) return v1.major - v2.major;
  return v1.minor - v2.minor;
}

function isItemAvailable(item, selectedVersionParsed) {
  if (!selectedVersionParsed) return true;

  const raw = item?.raw || item || {};
  const addedIn = parseVersion(raw.AddedIn) || parseVersion(DEFAULT_ADDED_IN_VERSION);
  const removedIn = parseVersion(raw.RemovedIn);
  const addedBack = parseVersion(raw.AddedBack);

  if (compareVersions(addedIn, selectedVersionParsed) > 0) return false;

  if (removedIn && addedBack) {
    const inGap = compareVersions(selectedVersionParsed, removedIn) >= 0
      && compareVersions(selectedVersionParsed, addedBack) < 0;
    if (inGap) return false;
    return compareVersions(selectedVersionParsed, addedIn) >= 0;
  }

  if (removedIn && compareVersions(removedIn, selectedVersionParsed) <= 0) return false;
  return true;
}

function deriveAvailableVersions(data = appState.data, fetchedVersions = null) {
  const parsedFetchedVersions = Array.isArray(fetchedVersions)
    ? fetchedVersions
      .filter(version => typeof version === 'string' && version.trim().length > 0)
      .map(version => parseVersion(version))
      .filter(version => version !== null)
      .sort(compareVersions)
    : [];

  if (parsedFetchedVersions.length > 0) {
    return parsedFetchedVersions.map(version => version.original);
  }

  const versions = new Set([DEFAULT_ADDED_IN_VERSION]);
  const collections = Array.isArray(data) ? [data] : Object.values(data || {});
  collections.forEach(collection => {
    const items = Array.isArray(collection) ? collection : Object.values(collection || {});
    items.forEach(item => {
      const raw = item?.raw || item || {};
      if (raw.AddedIn) versions.add(raw.AddedIn);
      if (raw.RemovedIn) versions.add(raw.RemovedIn);
      if (raw.AddedBack) versions.add(raw.AddedBack);
    });
  });

  const parsed = Array.from(versions)
    .map(version => parseVersion(version))
    .filter(version => version !== null)
    .sort(compareVersions);

  return parsed.map(version => version.original);
}

function getVisibleItems(category) {
  const dataCategory = category === 'weapon' ? 'weapons'
    : category === 'trinket' ? 'trinkets'
    : category;
  const collection = appState.data[dataCategory] || [];
  const items = Array.isArray(collection) ? collection : Object.values(collection);
  const version = getEffectiveSelectedVersion();
  if (!appState.selectedVersion || !version) return [...items];
  return items.filter(item => isItemAvailable(item, version));
}

function updateVersionSelectorUI() {
  const label = document.getElementById('version-label');
  if (label) {
    label.textContent = appState.selectedVersion
      ? appState.selectedVersion.replace('Version ', '')
      : '-';
  }

  const button = document.getElementById('version-btn');
  if (button) button.title = Settings.t('versionTitle');

  document.querySelectorAll('#version-dropdown .version-option').forEach(option => {
    option.setAttribute('aria-selected', String(option.dataset.version === appState.selectedVersion));
  });
}

function setVersionDropdownOpen(open) {
  const button = document.getElementById('version-btn');
  const dropdown = document.getElementById('version-dropdown');
  if (!button || !dropdown) return;
  dropdown.hidden = !open;
  button.setAttribute('aria-expanded', String(open));
}

let versionSelectorInitialized = false;

function setupVersionSelector() {
  const button = document.getElementById('version-btn');
  const dropdown = document.getElementById('version-dropdown');
  if (!button || !dropdown) return;

  dropdown.innerHTML = '';
  [...availableVersionsList].reverse().forEach(version => {
    const option = document.createElement('button');
    option.type = 'button';
    option.className = 'version-option';
    option.dataset.version = version;
    option.setAttribute('role', 'option');
    option.setAttribute('aria-selected', 'false');
    option.textContent = version.replace('Version ', '');
    dropdown.appendChild(option);
  });

  if (availableVersionsList.length > 0) {
    appState.selectedVersion = availableVersionsList.includes(appState.selectedVersion)
      ? appState.selectedVersion
      : availableVersionsList[availableVersionsList.length - 1];
    selectedVersionParsed = parseVersion(appState.selectedVersion);
  } else {
    appState.selectedVersion = null;
    selectedVersionParsed = null;
  }
  applyVersionRules();
  updateVersionSelectorUI();

  if (versionSelectorInitialized) return;
  versionSelectorInitialized = true;

  button.addEventListener('click', event => {
    event.stopPropagation();
    setVersionDropdownOpen(dropdown.hidden);
  });

  dropdown.addEventListener('click', event => {
    const option = event.target.closest('.version-option');
    if (!option || !dropdown.contains(option)) return;
    event.stopPropagation();
    handleVersionChange(option.dataset.version);
    setVersionDropdownOpen(false);
    button.focus();
  });

  document.addEventListener('click', event => {
    const toggle = document.getElementById('version-toggle');
    if (!dropdown.hidden && toggle && !toggle.contains(event.target)) {
      setVersionDropdownOpen(false);
    }
  });

  document.addEventListener('keydown', event => {
    if (event.key === 'Escape' && !dropdown.hidden) {
      setVersionDropdownOpen(false);
      button.focus();
    }
  });
}

function handleVersionChange(newVersion) {
  if (!newVersion || newVersion === appState.selectedVersion) return;

  appState.selectedVersion = newVersion;
  selectedVersionParsed = parseVersion(newVersion);
  applyVersionRules();
  updateVersionSelectorUI();

  const availableGear = getVisibleItems(appState.gearType);
  if (appState.selectedGear && !availableGear.some(item =>
    item.key === appState.selectedGear || item.name === appState.selectedGear
  )) {
    appState.selectedGear = null;
    appState.selectedAffixes.clear();
  }

  if (typeof renderVersionChange === 'function') {
    renderVersionChange();
  } else {
    if (typeof populateGearDropdown === 'function') populateGearDropdown(appState.gearType);
    if (typeof updateAffixDisplay === 'function') updateAffixDisplay();
    if (typeof calculateProbability === 'function') calculateProbability();
  }
}
