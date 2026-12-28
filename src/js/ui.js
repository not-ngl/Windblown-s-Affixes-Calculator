function getSelectedGearItem() {
  const items = getDataCollection(appState.gearType);
  if (appState.selectedGear != null) {
    const selected = items.find(item => item.key === appState.selectedGear || item.name === appState.selectedGear);
    if (selected) return selected;
  }

  const hiddenValue = document.getElementById('gearSelect')?.value;
  return items.find(item => item.key === hiddenValue || item.name === hiddenValue) || null;
}

let raritySelectorInitialized = false;
let gearDropdownInitialized = false;

function getRarityIndex(rarity = appState.rarity) {
  const normalized = String(rarity || 'common').toLowerCase();
  const index = RARITIES.indexOf(normalized);
  return index >= 0 ? index : 0;
}

function getRarityLabel(rarity) {
  const normalized = String(rarity || 'common').toLowerCase();
  const key = `rarity${normalized.charAt(0).toUpperCase()}${normalized.slice(1)}`;
  return Settings.t(key);
}

function getAffixRarity(affix) {
  const normalized = String(affix?.raw?.Rarity || 'Common').toLowerCase();
  const rarity = normalized.charAt(0).toUpperCase() + normalized.slice(1);
  const versionConfig = getCurrentVersionConfig();
  if (versionConfig && !versionConfig.rareAffixesExist && rarity === 'Rare') {
    return 'Common';
  }
  return rarity;
}

function getLevelCalculation(baseLevel, rarity = appState.rarity, versionConfig = getCurrentVersionConfig()) {
  const config = versionConfig || {};
  const rarityIndex = getRarityIndex(rarity);
  const rarityMode = config.rarityMode || 'none';
  const baseSlots = getAffixSlots(baseLevel);
  let effectiveLevel = baseLevel;
  let slotsAvailable = baseSlots;

  if (rarityMode === 'additive_level') {
    effectiveLevel = baseLevel + rarityIndex;
    slotsAvailable = getAffixSlots(effectiveLevel);
  } else if (rarityMode === 'early_slot_and_multiplier' && rarityIndex >= 2) {
    slotsAvailable = Math.min(4, baseSlots + 1);
  }

  return {
    baseLevel,
    effectiveLevel,
    rarityIndex,
    rarityMode,
    slotsAvailable
  };
}

function hideRarityDropdown() {
  const dropdown = document.getElementById('raritySelectDropdown');
  const button = document.getElementById('raritySelectBtn');
  if (dropdown && button) setDropdownOpen(button, dropdown, false);
}

function updateRaritySelectorUI() {
  const selector = document.getElementById('raritySelector');
  const label = document.getElementById('raritySelectLabel');
  const parametersGrid = document.querySelector('.general-parameters-grid');
  const versionConfig = getCurrentVersionConfig() || {};
  const available = Boolean(versionConfig.raritiesAvailable);

  if (parametersGrid) parametersGrid.classList.toggle('rarities-available', available);
  if (selector) selector.hidden = !available;
  if (!available) appState.rarity = 'common';
  const rarity = RARITIES.includes(appState.rarity) ? appState.rarity : 'common';
  const levelInput = document.getElementById('levelInput');
  const rawLevel = levelInput ? levelInput.value.trim() : appState.level;
  const baseLevel = parseInt(rawLevel, 10);
  const showEffectiveLevel = versionConfig.rarityMode === 'additive_level'
    && rarity !== 'common' && Number.isFinite(baseLevel) && baseLevel >= 1;

  if (label) {
    label.className = `rarity-select-label rarity-${rarity}`;
    if (showEffectiveLevel) {
      const calculation = getLevelCalculation(baseLevel, rarity, versionConfig);
      label.textContent = `(${calculation.effectiveLevel})`;
    } else {
      label.textContent = getRarityLabel(rarity);
    }
  }

  document.querySelectorAll('#raritySelectDropdown .rarity-option').forEach(option => {
    const optionRarity = option.dataset.rarity;
    const selected = optionRarity === rarity;
    option.textContent = getRarityLabel(optionRarity);
    option.className = `rarity-option rarity-${optionRarity}`;
    option.setAttribute('role', 'option');
    option.classList.toggle('selected', selected);
    option.setAttribute('aria-selected', String(selected));
  });

  if (!available) hideRarityDropdown();
}

function selectRarity(rarity) {
  if (!RARITIES.includes(rarity)) return;
  appState.rarity = rarity;
  updateRaritySelectorUI();
  hideRarityDropdown();
  onGearChange();
}

function setupRaritySelector() {
  const selector = document.getElementById('raritySelector');
  const button = document.getElementById('raritySelectBtn');
  const dropdown = document.getElementById('raritySelectDropdown');
  if (!selector || !button || !dropdown) return;

  const versionConfig = applyVersionRules() || getCurrentVersionConfig() || {};

  if (!raritySelectorInitialized) {
    raritySelectorInitialized = true;
    createDropdownController(button, dropdown, {
      isDisabled: () => selector.hidden
    });

    dropdown.addEventListener('click', event => {
      const option = event.target.closest('.rarity-option');
      if (!option || !dropdown.contains(option)) return;
      selectRarity(option.dataset.rarity);
      button.focus();
    });
  }

  if (!versionConfig.raritiesAvailable) {
    selector.hidden = true;
    hideRarityDropdown();
    updateRaritySelectorUI();
    return;
  }
  selector.hidden = false;
  updateRaritySelectorUI();
}

function updateStaticText() {
  const levelInput = document.getElementById('levelInput');
  if (levelInput) levelInput.placeholder = Settings.t('levelPlaceholder');

  const resultLabel = document.querySelector('.result-label');
  if (resultLabel) resultLabel.textContent = Settings.t('resultLabel');

  const gearSelectLabel = document.getElementById('gearSelectLabel');
  if (gearSelectLabel && (!gearSelectLabel.textContent || /Fetching|Chargement/.test(gearSelectLabel.textContent))) {
    gearSelectLabel.textContent = Settings.t('gearLabelFetching');
  }

  const noneBox = document.querySelector('.upgrade-box[data-upgrade="0"] .upgrade-box-name');
  if (noneBox) noneBox.textContent = Settings.t('upgradeNone');

  const generalControlsBox = document.getElementById('generalControlsBox');
  if (generalControlsBox) generalControlsBox.setAttribute('aria-label', Settings.t('generalParametersLabel'));
  const affixBox = document.getElementById('affixBox');
  if (affixBox) affixBox.setAttribute('aria-label', Settings.t('affixesLabel'));
  updateGearTypeToggleUI();

  const copyrightNotice = document.querySelector('.copyright-notice');
  if (copyrightNotice) copyrightNotice.innerHTML = Settings.t('copyrightNotice');

  const versionButton = document.getElementById('version-btn');
  if (versionButton) versionButton.title = Settings.t('versionTitle');
}

function showDataError(message) {
  const result = document.getElementById('result');
  if (!result) return;
  const error = document.createElement('p');
  error.className = 'error';
  error.textContent = `${Settings.t('errorFail')}${message || ''}`;
  result.textContent = '';
  result.appendChild(error);
}

function clearResultError() {
  const result = document.getElementById('result');
  if (result) result.textContent = '';
}

function renderApp() {
  applyVersionRules();
  initializeUpgradeBoxes();
  initializeGearTypeToggle();
  setupRaritySelector();
  updateStaticText();
  updateLangUI();
  updateAffixDisplay();
  calculateProbability();
}

function renderVersionChange() {
  applyVersionRules();
  initializeUpgradeBoxes();
  populateGearDropdown(appState.gearType);
  setupRaritySelector();
  updateStaticText();
  updateAffixDisplay();
  calculateProbability();
}

function initializeUpgradeBoxes() {
  const upgradeSelection = document.getElementById('upgradeSelection');
  if (!upgradeSelection) return;

  const versionConfig = applyVersionRules();
  if (!versionConfig) return;

  const upgrades = Object.keys(UPGRADE_CONFIG).map(index => ({
    index: Number(index),
    name: Number(index) === 0 ? Settings.t('upgradeNone') : '',
    icon: UPGRADE_ICONS[Number(index)] || null
  }));

  upgradeSelection.innerHTML = '';
  upgrades.forEach(upgrade => {
    const selected = upgrade.index === appState.upgradeLevel;
    const disabled = upgrade.index > versionConfig.maxUpgradeAvailable;
    const minimumVersion = disabled ? getMinimumVersionForUpgrade(upgrade.index) : null;
    const box = document.createElement('div');
    box.className = `upgrade-box ${selected ? 'selected' : ''} ${upgrade.icon ? 'has-icon' : ''} ${disabled ? 'disabled' : ''}`;
    box.dataset.upgrade = String(upgrade.index);
    box.tabIndex = disabled ? -1 : 0;
    box.setAttribute('role', 'button');
    box.setAttribute('aria-pressed', String(selected));
    box.setAttribute('aria-disabled', String(disabled));

    if (upgrade.icon) {
      const icon = document.createElement('img');
      icon.src = upgrade.icon;
      icon.alt = '';
      box.appendChild(icon);
    }

    const name = document.createElement('span');
    name.className = 'upgrade-box-name';
    name.textContent = upgrade.name;
    box.appendChild(name);

    if (minimumVersion) {
      const shortVersion = minimumVersion.replace('Version ', '');
      const badge = document.createElement('span');
      badge.className = 'upgrade-minimum-version';
      badge.textContent = Settings.t('upgradeMinimumVersion')(shortVersion);
      box.appendChild(badge);
      box.title = Settings.t('upgradeMinimumVersionTitle')(shortVersion);
    }

    upgradeSelection.appendChild(box);
  });

  upgradeSelection.querySelectorAll('.upgrade-box').forEach(box => {
    const disabled = box.getAttribute('aria-disabled') === 'true';
    const select = () => {
      if (!disabled) selectUpgradeBox(parseInt(box.dataset.upgrade, 10));
    };
    box.addEventListener('click', select);
    box.addEventListener('keydown', event => {
      if (event.key === 'Enter' || event.key === ' ') {
        event.preventDefault();
        select();
      }
    });
  });
}

function selectUpgradeBox(index) {
  const versionConfig = getCurrentVersionConfig();
  if (!Number.isInteger(index) || index < 0
    || (versionConfig && index > versionConfig.maxUpgradeAvailable)) return;

  appState.upgradeLevel = index;
  document.querySelectorAll('.upgrade-box').forEach(box => {
    const selected = Number(box.dataset.upgrade) === index;
    box.classList.toggle('selected', selected);
    box.setAttribute('aria-pressed', String(selected));
  });
  clearResultError();
  updateAffixDisplay();
  calculateProbability();
}

let gearTypeToggleInitialized = false;

function updateGearTypeToggleUI() {
  const toggle = document.getElementById('gearTypeToggle');
  if (!toggle) return;

  const isWeapon = appState.gearType === 'weapon';
  const currentLabel = isWeapon ? Settings.t('gearWeapon') : Settings.t('gearTrinket');
  const nextLabel = isWeapon ? Settings.t('gearTrinket') : Settings.t('gearWeapon');
  const weaponIcon = document.getElementById('gearTypeWeaponIcon');
  const trinketIcon = document.getElementById('gearTypeTrinketIcon');

  toggle.dataset.gearType = appState.gearType;
  toggle.setAttribute('aria-pressed', String(!isWeapon));
  toggle.setAttribute('aria-label', Settings.t('gearTypeToggleLabel')(currentLabel));
  toggle.title = Settings.t('gearTypeToggleTitle')(currentLabel, nextLabel);
  if (weaponIcon) weaponIcon.classList.toggle('is-active', isWeapon);
  if (trinketIcon) trinketIcon.classList.toggle('is-active', !isWeapon);
}

function initializeGearTypeToggle() {
  const toggle = document.getElementById('gearTypeToggle');
  if (!toggle) return;

  updateGearTypeToggleUI();
  if (!gearTypeToggleInitialized) {
    gearTypeToggleInitialized = true;
    toggle.addEventListener('click', () => {
      selectGearType(appState.gearType === 'weapon' ? 'trinket' : 'weapon');
    });
  }
  populateGearDropdown(appState.gearType);
}

function selectGearType(type) {
  if (type !== 'weapon' && type !== 'trinket') return;
  const changed = appState.gearType !== type;
  appState.gearType = type;
  if (changed) {
    appState.selectedGear = null;
    appState.selectedAffixes.clear();
  }

  updateGearTypeToggleUI();
  populateGearDropdown(type);
  onGearChange();
}

function populateGearDropdown(gearType) {
  const button = document.getElementById('gearSelectButton');
  const dropdown = document.getElementById('gearSelectDropdown');
  const hidden = document.getElementById('gearSelect');
  if (!button || !dropdown || !hidden) return;
  dropdown.innerHTML = '';

  const collator = new Intl.Collator(appState.lang, { sensitivity: 'accent', usage: 'sort' });
  const items = getVisibleItems(gearType)
    .sort((a, b) => collator.compare(a.name, b.name));

  const previous = appState.selectedGear;
  let selectedItem = items.find(item => item.key === previous || item.name === previous) || null;
  if (previous && !selectedItem) {
    appState.selectedGear = null;
    appState.selectedAffixes.clear();
  }
  if (!selectedItem && items.length > 0) selectedItem = items[0];

  items.forEach(item => {
    const option = document.createElement('button');
    option.className = 'gear-option';
    option.type = 'button';
    option.dataset.gearValue = item.key;
    option.setAttribute('role', 'option');
    option.setAttribute('aria-selected', 'false');
    option.setAttribute('aria-label', item.name);
    option.title = item.name;

    if (item.imageUrl) {
      const iconSpan = document.createElement('span');
      iconSpan.className = 'option-icon';
      const image = document.createElement('img');
      image.src = item.imageUrl;
      image.alt = item.name;
      iconSpan.appendChild(image);
      option.appendChild(iconSpan);
    }

    const nameSpan = document.createElement('span');
    nameSpan.className = 'option-name';
    nameSpan.textContent = item.name;
    nameSpan.title = item.name;
    option.appendChild(nameSpan);
    option.addEventListener('click', () => selectGearOption(item.key, item.name, item.imageUrl));
    dropdown.appendChild(option);
  });

  if (selectedItem) {
    selectGearOption(selectedItem.key, selectedItem.name, selectedItem.imageUrl, false);
  } else {
    appState.selectedGear = null;
    hidden.value = '';
    const label = document.getElementById('gearSelectLabel');
    if (label) {
      label.textContent = '';
      label.removeAttribute('title');
    }
    button.removeAttribute('title');
    button.removeAttribute('aria-label');
    const icon = document.getElementById('gearSelectIcon');
    if (icon) {
      icon.innerHTML = '';
      icon.classList.remove('has-icon');
    }
  }
}

function selectGearOption(value, label, iconUrl, triggerCalculation = true) {
  const changed = appState.selectedGear !== value;
  appState.selectedGear = value;
  if (changed) appState.selectedAffixes.clear();

  const hidden = document.getElementById('gearSelect');
  if (hidden) hidden.value = value;
  const gearLabel = document.getElementById('gearSelectLabel');
  if (gearLabel) {
    gearLabel.textContent = label;
    gearLabel.title = label;
  }
  const gearButton = document.getElementById('gearSelectButton');
  if (gearButton) {
    gearButton.title = label;
    gearButton.setAttribute('aria-label', label);
  }

  const gearIcon = document.getElementById('gearSelectIcon');
  if (gearIcon) {
    gearIcon.innerHTML = '';
    if (iconUrl) {
      const image = document.createElement('img');
      image.src = iconUrl;
      image.alt = label;
      gearIcon.appendChild(image);
      gearIcon.classList.add('has-icon');
    } else {
      gearIcon.classList.remove('has-icon');
    }
  }

  document.querySelectorAll('#gearSelectDropdown .gear-option').forEach(option => {
    const selected = option.dataset.gearValue === value;
    option.classList.toggle('selected', selected);
    option.setAttribute('aria-selected', selected ? 'true' : 'false');
  });

  hideGearDropdown();
  if (triggerCalculation) onGearChange();
}

function setupGearDropdown() {
  const button = document.getElementById('gearSelectButton');
  const dropdown = document.getElementById('gearSelectDropdown');
  if (!button || !dropdown || gearDropdownInitialized) return;
  gearDropdownInitialized = true;
  createDropdownController(button, dropdown);
}

function showGearDropdown() {
  const dropdown = document.getElementById('gearSelectDropdown');
  const button = document.getElementById('gearSelectButton');
  if (dropdown && button) setDropdownOpen(button, dropdown, true);
}

function hideGearDropdown() {
  const dropdown = document.getElementById('gearSelectDropdown');
  const button = document.getElementById('gearSelectButton');
  if (dropdown && button) setDropdownOpen(button, dropdown, false);
}

function onGearChange() {
  clearResultError();
  updateAffixDisplay();
  calculateProbability();
}

function onLevelChange() {
  const input = document.getElementById('levelInput');
  appState.level = input ? input.value.trim() : appState.level;
  applyVersionRules();
  updateRaritySelectorUI();
  clearResultError();
  updateAffixDisplay();
  calculateProbability();
}

function onLevelWheel(event) {
  if (!event.deltaY) return;
  const input = document.getElementById('levelInput');
  if (!input || input.disabled || input.readOnly) return;
  event.preventDefault();

  const current = parseInt(input.value, 10);
  const hasCurrent = input.value.trim() !== '' && Number.isFinite(current);
  const direction = event.deltaY < 0 ? 1 : -1;
  const min = input.min !== '' ? Number(input.min) : 1;
  const max = input.max !== '' ? Number(input.max) : null;
  let next = hasCurrent ? current + direction : 1;
  if (Number.isFinite(min)) next = Math.max(min, next);
  if (max !== null && Number.isFinite(max)) next = Math.min(max, next);
  if (hasCurrent && next === current) return;

  input.value = String(next);
  onLevelChange();
}

function getApplicableAffixes(gearItem) {
  const gearKey = appState.gearType === 'weapon' ? 'GearWeapon' : 'GearTrinket';
  const version = getEffectiveSelectedVersion();
  return getDataCollection('affixes').filter(affix => {
    if (!isItemAvailable(affix, version)) return false;
    const items = getWikiArray(affix.raw[gearKey]);
    return items.includes(gearItem.name) || items.includes(gearItem.key);
  });
}

function pruneSelectedAffixes(applicableAffixes, numSlots = Infinity) {
  const byKey = new Map(applicableAffixes.map(affix => [affix.key, affix]));
  let selected = [...appState.selectedAffixes].filter(key => byKey.has(key));

  if (appState.upgradeLevel === 0) {
    selected = selected.filter(key => getAffixRarity(byKey.get(key)) !== 'Rare');
  } else if (appState.upgradeLevel === 1 || appState.upgradeLevel === 2) {
    let rareSeen = false;
    selected = selected.filter(key => {
      if (getAffixRarity(byKey.get(key)) !== 'Rare') return true;
      if (rareSeen) return false;
      rareSeen = true;
      return true;
    });
  }
  selected = selected.slice(0, numSlots);
  appState.selectedAffixes = new Set(selected);
  pruneRecapSizeBoosts(appState.selectedAffixes);
}

function updateCheckboxStates(numSlots, upgradeLevel = appState.upgradeLevel) {
  const container = document.getElementById('affixSelection');
  if (!container) return;
  const allCheckboxes = [...container.querySelectorAll('.affix-checkbox')];
  const rareCheckboxes = allCheckboxes.filter(checkbox => checkbox.dataset.rarity === 'Rare');
  const totalChecked = allCheckboxes.filter(checkbox => checkbox.checked).length;
  const rareChecked = rareCheckboxes.filter(checkbox => checkbox.checked).length;
  const rareRestriction = (upgradeLevel === 1 || upgradeLevel === 2) && rareChecked >= 1;

  allCheckboxes.forEach(checkbox => {
    const label = checkbox.closest('.affix-label');
    let shouldDisable = false;
    if (upgradeLevel === 0 && checkbox.dataset.rarity === 'Rare') shouldDisable = true;
    else if (totalChecked >= numSlots && !checkbox.checked) shouldDisable = true;
    else if (rareRestriction && checkbox.dataset.rarity === 'Rare' && !checkbox.checked) shouldDisable = true;
    checkbox.disabled = shouldDisable;
    if (label) label.classList.toggle('disabled', shouldDisable);
  });
}

function resolveAffixDescription(affix, gearItem, level) {
  const gearKey = appState.gearType === 'weapon' ? 'GearWeapon' : 'GearTrinket';
  const customValueKey = appState.gearType === 'weapon' ? 'CustomValueW' : 'CustomValueT';
  const versionConfig = getCurrentVersionConfig() || {};
  const rarityMode = versionConfig.rarityMode || 'none';
  const gearRarityIndex = getRarityIndex(appState.rarity);
  const raw = affix.raw;
  const gearItems = getWikiArray(raw[gearKey]);
  const gearIndex = gearItems.findIndex(name => name === gearItem.name || name === gearItem.key);
  let description = raw.Description || '';
  if (gearIndex >= 0) {
    const customValues = getWikiArray(raw[customValueKey]);
    const value = customValues[gearIndex];
    if (value !== undefined) {
      const locale = appState.lang === 'fr' ? 'fr-FR' : 'en-US';
      description = description.replace(/''x''/g, value.toLocaleString(locale));
    }
  }
  const effectiveLevel = rarityMode === 'additive_level' ? level + gearRarityIndex : level;
  const tooltipOptions = { effectiveLevel, rarityIndex: gearRarityIndex, rarityMode };
  return cleanWikiText(description, tooltipOptions);
}

function renderAffixItems(affixes, gearItem, level) {
  return affixes.map(affix => {
    const affixRarity = getAffixRarity(affix);
    const description = resolveAffixDescription(affix, gearItem, level);
    const checked = appState.selectedAffixes.has(affix.key) ? ' checked' : '';
    return `
      <label class="affix-label">
        <input type="checkbox" class="affix-checkbox" value="${affix.key}" data-rarity="${affixRarity}"${checked}>
        <span>${description}</span>
      </label>`;
  }).join('');
}

const RECAP_SIZE_MULTIPLIERS = {
  ShapeScaling: 2,
  ShapeScalingRare: 3
};
const RECAP_ICON_BASE_SIZE = 24;
const AFFIX_LONG_PRESS_MS = 500;
let affixLongPressInitialized = false;
let affixLongPress = null;
let suppressedAffixClickKey = null;
let suppressedAffixClickTimer = null;

function cancelAffixLongPress() {
  if (affixLongPress?.timer) clearTimeout(affixLongPress.timer);
  affixLongPress = null;
}

function clearSuppressedAffixClick() {
  suppressedAffixClickKey = null;
  if (suppressedAffixClickTimer) clearTimeout(suppressedAffixClickTimer);
  suppressedAffixClickTimer = null;
}

function suppressNextAffixClick(affixKey) {
  suppressedAffixClickKey = affixKey;
  if (suppressedAffixClickTimer) clearTimeout(suppressedAffixClickTimer);
  suppressedAffixClickTimer = setTimeout(clearSuppressedAffixClick, 1000);
}

function pruneRecapSizeBoosts(selectedKeys) {
  for (const key of [...appState.sizeBoostAffixes]) {
    if (!selectedKeys.has(key)) appState.sizeBoostAffixes.delete(key);
  }
}

function getRecapIconScale(selectedKeys) {
  let scale = 1;
  for (const [key, multiplier] of Object.entries(RECAP_SIZE_MULTIPLIERS)) {
    if (selectedKeys.has(key) && appState.sizeBoostAffixes.has(key)) scale *= multiplier;
  }
  return scale;
}

function setupAffixLongPress() {
  const container = document.getElementById('affixSelection');
  if (!container || affixLongPressInitialized) return;
  affixLongPressInitialized = true;

  container.addEventListener('pointerdown', event => {
    if (event.button !== 0 || event.isPrimary === false) return;
    const label = event.target.closest?.('.affix-label');
    const checkbox = label?.querySelector('.affix-checkbox');
    if (!label || !container.contains(label) || !checkbox
      || !RECAP_SIZE_MULTIPLIERS[checkbox.value]
      || checkbox.checked || checkbox.disabled) return;

    cancelAffixLongPress();
    clearSuppressedAffixClick();
    const press = {
      pointerId: event.pointerId,
      checkbox,
      x: event.clientX,
      y: event.clientY,
      longPressed: false,
      timer: null
    };
    affixLongPress = press;
    press.timer = setTimeout(() => {
      if (affixLongPress !== press) return;
      press.longPressed = true;
      press.timer = null;
      if (press.checkbox.checked || press.checkbox.disabled) {
        suppressNextAffixClick(press.checkbox.value);
        return;
      }
      press.checkbox.click();
      if (press.checkbox.checked) {
        appState.sizeBoostAffixes.add(press.checkbox.value);
        updateSelectionSummary();
      }
      suppressNextAffixClick(press.checkbox.value);
    }, AFFIX_LONG_PRESS_MS);
  });

  container.addEventListener('pointermove', event => {
    const press = affixLongPress;
    if (!press || press.pointerId !== event.pointerId || press.longPressed) return;
    if (Math.hypot(event.clientX - press.x, event.clientY - press.y) > 10) {
      cancelAffixLongPress();
    }
  });

  container.addEventListener('pointerup', event => {
    const press = affixLongPress;
    if (!press || press.pointerId !== event.pointerId) return;
    const wasLongPressed = press.longPressed;
    cancelAffixLongPress();
    if (!wasLongPressed) clearSuppressedAffixClick();
  });

  container.addEventListener('pointercancel', event => {
    if (!affixLongPress || affixLongPress.pointerId !== event.pointerId) return;
    cancelAffixLongPress();
    clearSuppressedAffixClick();
  });

  container.addEventListener('pointerleave', () => {
    if (affixLongPress && !affixLongPress.longPressed) cancelAffixLongPress();
  });

  container.addEventListener('click', event => {
    if (!suppressedAffixClickKey) return;
    const label = event.target.closest?.('.affix-label');
    const checkbox = label?.querySelector('.affix-checkbox');
    if (!checkbox || checkbox.value !== suppressedAffixClickKey) {
      clearSuppressedAffixClick();
      return;
    }
    event.preventDefault();
    event.stopPropagation();
    clearSuppressedAffixClick();
  }, true);
}

function updateAffixDisplay() {
  const container = document.getElementById('affixSelection');
  const levelNote = document.getElementById('levelNote');
  if (!container) return;

  setupAffixLongPress();
  cancelAffixLongPress();
  applyVersionRules();
  const levelInput = document.getElementById('levelInput');
  const level = parseInt(levelInput ? levelInput.value.trim() : appState.level, 10);
  appState.level = levelInput ? levelInput.value.trim() : appState.level;
  if (Number.isNaN(level) || level < 1) {
    container.textContent = '';
    if (levelNote) levelNote.textContent = '';
    return;
  }

  const levelCalculation = getLevelCalculation(level);
  const numSlots = levelCalculation.slotsAvailable;
  if (levelNote) levelNote.textContent = '';
  if (numSlots === 0) {
    appState.selectedAffixes.clear();
    appState.sizeBoostAffixes.clear();
    container.textContent = '';
    container.appendChild(document.createTextNode(Settings.t('noSlots')(level)));
    return;
  }

  const gearItem = getSelectedGearItem();
  if (!gearItem) {
    container.textContent = '';
    appState.selectedAffixes.clear();
    return;
  }

  const applicableAffixes = getApplicableAffixes(gearItem);
  pruneSelectedAffixes(applicableAffixes, numSlots);
  if (applicableAffixes.length === 0) {
    const message = document.createElement('p');
    message.textContent = Settings.t('noAffixes')(gearItem.name);
    container.textContent = '';
    container.appendChild(message);
    return;
  }

  const byRarity = { Common: [], Uncommon: [], Rare: [] };
  applicableAffixes.forEach(affix => {
    const rarity = getAffixRarity(affix);
    byRarity[rarity]?.push(affix);
  });
  const orderedAffixes = [
    ...byRarity.Common,
    ...byRarity.Uncommon,
    ...byRarity.Rare
  ];
  container.innerHTML = `<div class="affix-list">${renderAffixItems(orderedAffixes, gearItem, level)}</div>`;

  container.querySelectorAll('.affix-checkbox').forEach(checkbox => {
    checkbox.addEventListener('change', () => {
      if ((appState.upgradeLevel === 1 || appState.upgradeLevel === 2)
        && checkbox.dataset.rarity === 'Rare' && checkbox.checked) {
        const otherRare = [...container.querySelectorAll('.affix-checkbox[data-rarity="Rare"]:checked')]
          .filter(cb => cb !== checkbox);
        if (otherRare.length >= 1) {
          checkbox.checked = false;
          return;
        }
      }
      appState.selectedAffixes = new Set(
        [...container.querySelectorAll('.affix-checkbox:checked')].map(item => item.value)
      );
      updateCheckboxStates(numSlots);
      calculateProbability();
    });
  });
  updateCheckboxStates(numSlots);
}

function formatProbabilitySignificant(prob) {
  if (prob < 0) return 'Error (<0)';
  if (prob === 0) return '0%';
  const percentage = prob * 100;
  let decimalPlaces;
  if (percentage >= 10) decimalPlaces = 1;
  else if (percentage >= 1) decimalPlaces = 2;
  else decimalPlaces = Math.max(0, Math.floor(-Math.log10(percentage)) + 3);
  const locale = appState.lang === 'fr' ? 'fr-FR' : 'en-US';
  return percentage.toLocaleString(locale, { minimumFractionDigits: decimalPlaces, maximumFractionDigits: decimalPlaces }) + '%';
}

function formatRerollsRaw(prob) {
  if (prob < 0) return 'Error (<0)';
  if (prob > 1) return 'Error (>1)';
  const locale = appState.lang === 'fr' ? 'fr-FR' : 'en-US';
  return Math.round(1 / prob).toLocaleString(locale);
}

function getAffixSummaryDescription(affix, gearItem, level) {
  const description = resolveAffixDescription(affix, gearItem, level);
  const template = document.createElement('template');
  template.innerHTML = description.replace(/<br\s*\/?>/gi, ' ');
  return template.content.textContent || '';
}

function removeSelectedAffix(affixKey) {
  const checkbox = [...document.querySelectorAll('#affixSelection .affix-checkbox')]
    .find(item => item.value === affixKey);
  if (checkbox) checkbox.click();
}

function updateSelectionSummary() {
  const summary = document.getElementById('selectionSummary');
  if (!summary) return;

  const gearItem = getSelectedGearItem();
  const levelInput = document.getElementById('levelInput');
  const rawLevel = levelInput ? levelInput.value.trim() : '';
  const level = parseInt(rawLevel, 10);
  const validLevel = rawLevel !== '' && Number.isFinite(level) && level >= 1;
  const versionConfig = getCurrentVersionConfig() || {};
  const affixContainer = document.getElementById('affixSelection');
  const selectedKeys = new Set(
    affixContainer
      ? [...affixContainer.querySelectorAll('.affix-checkbox:checked')].map(checkbox => checkbox.value)
      : []
  );
  if (!validLevel || !gearItem) appState.sizeBoostAffixes.clear();
  else pruneRecapSizeBoosts(selectedKeys);
  const selectedAffixes = validLevel && gearItem
    ? getDataCollection('affixes').filter(affix => selectedKeys.has(affix.key))
    : [];
  const slotsAvailable = validLevel
    ? getLevelCalculation(level, appState.rarity, versionConfig).slotsAvailable
    : 0;
  const rarity = versionConfig.raritiesAvailable && RARITIES.includes(appState.rarity)
    ? appState.rarity
    : 'common';

  const gearIcon = document.getElementById('summaryGearIcon');
  if (gearIcon) {
    const iconSize = RECAP_ICON_BASE_SIZE * getRecapIconScale(selectedKeys);
    gearIcon.style.width = `${iconSize}px`;
    gearIcon.style.height = `${iconSize}px`;
    gearIcon.className = gearItem ? `summary-gear-icon rarity-${rarity}` : 'summary-gear-icon';
    if (gearItem) gearIcon.dataset.rarity = rarity;
    else gearIcon.removeAttribute('data-rarity');
    gearIcon.textContent = '';
    if (gearItem?.imageUrl) {
      const image = document.createElement('img');
      image.src = gearItem.imageUrl;
      image.alt = '';
      gearIcon.appendChild(image);
    }
  }

  const gearName = document.getElementById('summaryGearName');
  if (gearName) {
    gearName.className = gearItem ? `summary-gear-name rarity-${rarity}` : 'summary-gear-name';
    if (gearItem) gearName.dataset.rarity = rarity;
    else gearName.removeAttribute('data-rarity');
    gearName.textContent = gearItem ? gearItem.name : Settings.t('summaryEmpty');
  }

  const summaryAffixes = document.getElementById('summaryAffixes');
  if (!summaryAffixes) return;
  summaryAffixes.textContent = '';

  for (let slotIndex = 0; slotIndex < 4; slotIndex++) {
    const affix = selectedAffixes[slotIndex];
    const available = slotIndex < slotsAvailable;
    if (affix && available) {
      const description = getAffixSummaryDescription(affix, gearItem, level);
      const row = document.createElement('button');
      row.type = 'button';
      row.className = 'summary-affix summary-affix-button';
      row.dataset.affixKey = affix.key;
      row.textContent = description;
      row.title = description;
      row.setAttribute('aria-label', Settings.t('removeAffix')(description));
      row.addEventListener('click', () => removeSelectedAffix(affix.key));
      summaryAffixes.appendChild(row);
    } else {
      const row = document.createElement('div');
      row.className = `summary-affix summary-affix-empty${available ? '' : ' unavailable'}`;
      row.textContent = '-';
      summaryAffixes.appendChild(row);
    }
  }
}

function calculateProbability() {
  updateSelectionSummary();
  const versionConfig = applyVersionRules() || getCurrentVersionConfig() || {};
  const gearItem = getSelectedGearItem();
  const levelInput = document.getElementById('levelInput');
  const level = parseInt(levelInput ? levelInput.value.trim() : appState.level, 10);
  const container = document.getElementById('affixSelection');
  const resultValue = document.getElementById('resultValue');
  const resultRerolls = document.getElementById('resultRerolls');
  if (!resultValue || !resultRerolls) return 0;

  const levelCalculation = getLevelCalculation(level, appState.rarity, versionConfig);
  const slotsAvailable = levelCalculation.slotsAvailable;
  if (!gearItem || !levelInput?.value.trim() || Number.isNaN(level) || level < 1 || slotsAvailable === 0 || !container) {
    resultValue.textContent = '-';
    resultRerolls.textContent = '';
    return 0;
  }

  const allCheckboxes = container.querySelectorAll('.affix-checkbox');
  if (allCheckboxes.length === 0) {
    resultValue.textContent = '-';
    resultRerolls.textContent = '';
    return 0;
  }

  const selectedCheckboxes = container.querySelectorAll('.affix-checkbox:checked');
  const slotsSelected = selectedCheckboxes.length;
  if (slotsSelected === 0) {
    resultValue.textContent = '-';
    resultRerolls.textContent = '';
    return 0;
  }
  if (slotsSelected > slotsAvailable) {
    resultValue.textContent = 'Error';
    resultRerolls.textContent = '';
    return 0;
  }

  try {
    let NrAsked = 0;
    let NuAsked = 0;
    let NcAsked = 0;
    selectedCheckboxes.forEach(checkbox => {
      if (checkbox.dataset.rarity === 'Rare') NrAsked++;
      else if (checkbox.dataset.rarity === 'Uncommon') NuAsked++;
      else if (checkbox.dataset.rarity === 'Common') NcAsked++;
    });

    const Nr = container.querySelectorAll('.affix-checkbox[data-rarity="Rare"]').length;
    const Nu = container.querySelectorAll('.affix-checkbox[data-rarity="Uncommon"]').length;
    const Nc = container.querySelectorAll('.affix-checkbox[data-rarity="Common"]').length;
    const probability = ProbabilityCalculator.calculateProbabilities(
      Nr, Nu, Nc, appState.upgradeLevel, slotsAvailable, slotsSelected,
      NrAsked, NuAsked, NcAsked, versionConfig.rareMode || 'chained'
    );
    resultValue.textContent = formatProbabilitySignificant(probability);
    resultRerolls.textContent = probability > 0
      ? `${Settings.t('rerollsPrefix')}${formatRerollsRaw(probability)}${Settings.t('rerollsSuffix')}`
      : '';
    return probability;
  } catch (error) {
    resultValue.textContent = 'Error (it somehow failed)';
    return 0;
  }
}
