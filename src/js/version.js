function isVersionIgnored(versionStr) {
  return IGNORED_VERSIONS.has(versionStr);
}

function normalizeVersionSelection(versionStr) {
  if (!isVersionIgnored(versionStr)) return versionStr;
  return availableVersionsList[availableVersionsList.length - 1] || DEFAULT_ADDED_IN_VERSION;
}

function getEffectiveSelectedVersion() {
  if (isVersionIgnored(appState.selectedVersion)) {
    return parseVersion(normalizeVersionSelection(appState.selectedVersion));
  }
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
  const hasFetchedVersions = Array.isArray(fetchedVersions) && fetchedVersions.length > 0;
  const versions = new Set(hasFetchedVersions ? fetchedVersions : [DEFAULT_ADDED_IN_VERSION]);

  if (!hasFetchedVersions) {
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
  }

  const parsed = Array.from(versions)
    .filter(version => !isVersionIgnored(version))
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
    const normalized = normalizeVersionSelection(appState.selectedVersion);
    appState.selectedVersion = availableVersionsList.includes(normalized)
      ? normalized
      : availableVersionsList[availableVersionsList.length - 1];
    selectedVersionParsed = parseVersion(appState.selectedVersion);
  } else {
    appState.selectedVersion = null;
    selectedVersionParsed = null;
  }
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
  const normalized = normalizeVersionSelection(newVersion);
  if (!normalized || normalized === appState.selectedVersion) return;

  appState.selectedVersion = normalized;
  selectedVersionParsed = parseVersion(normalized);
  updateVersionSelectorUI();

  const availableGear = getVisibleItems(appState.gearType);
  if (appState.selectedGear && !availableGear.some(item => item.key === appState.selectedGear)) {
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
