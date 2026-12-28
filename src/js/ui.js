function getDataCollection(category) {
  const dataCategory = category === 'weapon' ? 'weapons'
    : category === 'trinket' ? 'trinkets'
    : category;
  const collection = appState.data[dataCategory] || [];
  return Array.isArray(collection) ? collection : Object.values(collection);
}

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
  if (dropdown) dropdown.hidden = true;
  if (button) button.setAttribute('aria-expanded', 'false');
}

function updateRaritySelectorUI() {
  const selector = document.getElementById('raritySelector');
  const label = document.getElementById('raritySelectLabel');
  const versionConfig = getCurrentVersionConfig() || {};
  const available = Boolean(versionConfig.raritiesAvailable);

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
  if (!versionConfig.raritiesAvailable) {
    selector.hidden = true;
    hideRarityDropdown();
    updateRaritySelectorUI();
    return;
  }
  selector.hidden = false;

  if (!raritySelectorInitialized) {
    raritySelectorInitialized = true;

    button.addEventListener('click', event => {
      event.stopPropagation();
      if (selector.hidden) return;
      const open = dropdown.hidden;
      dropdown.hidden = !open;
      button.setAttribute('aria-expanded', String(open));
    });

    button.addEventListener('keydown', event => {
      if (event.key === 'Enter' || event.key === ' ') {
        event.preventDefault();
        if (selector.hidden) return;
        const open = dropdown.hidden;
        dropdown.hidden = !open;
        button.setAttribute('aria-expanded', String(open));
      } else if (event.key === 'Escape') {
        hideRarityDropdown();
      }
    });

    dropdown.addEventListener('click', event => {
      const option = event.target.closest('.rarity-option');
      if (!option || !dropdown.contains(option)) return;
      event.stopPropagation();
      selectRarity(option.dataset.rarity);
      button.focus();
    });

    document.addEventListener('click', event => {
      if (!dropdown.hidden && !selector.contains(event.target)) hideRarityDropdown();
    });

    document.addEventListener('keydown', event => {
      if (event.key === 'Escape' && !dropdown.hidden) {
        hideRarityDropdown();
        button.focus();
      }
    });
  }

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

  document.querySelectorAll('.gear-type-box').forEach(box => {
    const name = box.querySelector('.gear-type-box-name');
    if (!name) return;
    name.textContent = box.dataset.gearType === 'weapon'
      ? Settings.t('gearWeapon')
      : Settings.t('gearTrinket');
  });

  const copyrightNotice = document.querySelector('.copyright-notice');
  if (copyrightNotice) copyrightNotice.innerHTML = Settings.t('copyrightNotice');

  const versionButton = document.getElementById('version-btn');
  if (versionButton) versionButton.title = Settings.t('versionTitle');
}

function showDataError(message) {
  const result = document.getElementById('result');
  if (result) result.innerHTML = `<p class="error">${Settings.t('errorFail')}${message || ''}</p>`;
}

function clearResultError() {
  const result = document.getElementById('result');
  if (result) result.innerHTML = '';
}

function renderApp() {
  applyVersionRules();
  initializeUpgradeBoxes();
  initializeGearTypeBoxes();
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

  let html = '<div class="upgrade-selection">';
  upgrades.forEach(upgrade => {
    const selected = upgrade.index === appState.upgradeLevel;
    const disabled = upgrade.index > versionConfig.maxUpgradeAvailable;
    html += `
      <div class="upgrade-box ${selected ? 'selected' : ''} ${upgrade.icon ? 'has-icon' : ''} ${disabled ? 'disabled' : ''}"
           data-upgrade="${upgrade.index}" tabindex="${disabled ? -1 : 0}" role="button" aria-pressed="${selected}" aria-disabled="${disabled}">
        ${upgrade.icon ? `<img src="${upgrade.icon}" alt="">` : ''}
        <span class="upgrade-box-name">${upgrade.name}</span>
      </div>`;
  });
  html += '</div>';
  upgradeSelection.innerHTML = html;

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
  document.querySelectorAll('.upgrade-box').forEach((box, boxIndex) => {
    const selected = boxIndex === index;
    box.classList.toggle('selected', selected);
    box.setAttribute('aria-pressed', String(selected));
  });
  clearResultError();
  updateAffixDisplay();
  calculateProbability();
}

function initializeGearTypeBoxes() {
  const selection = document.getElementById('gearTypeSelection');
  if (!selection) return;

  const gearTypes = [
    { name: Settings.t('gearWeapon'), icon: './assets/wiki/Weapons_Icon.png', value: 'weapon' },
    { name: Settings.t('gearTrinket'), icon: './assets/wiki/Trinkets_Icon.png', value: 'trinket' }
  ];
  selection.innerHTML = '';

  gearTypes.forEach(gearType => {
    const selected = gearType.value === appState.gearType;
    const box = document.createElement('div');
    box.className = `gear-type-box ${selected ? 'selected' : ''}`;
    box.dataset.gearType = gearType.value;
    box.tabIndex = 0;
    box.role = 'button';
    box.setAttribute('aria-pressed', String(selected));
    box.innerHTML = `
      <img src="${gearType.icon}" alt="${gearType.name}" class="invert-on-light">
      <span class="gear-type-box-name">${gearType.name}</span>
    `;
    const select = () => selectGearTypeBox(gearType.value);
    box.addEventListener('click', select);
    box.addEventListener('keydown', event => {
      if (event.key === 'Enter' || event.key === ' ') {
        event.preventDefault();
        select();
      }
    });
    selection.appendChild(box);
  });

  populateGearDropdown(appState.gearType);
}

function selectGearTypeBox(type) {
  if (type !== 'weapon' && type !== 'trinket') return;
  const changed = appState.gearType !== type;
  appState.gearType = type;
  if (changed) {
    appState.selectedGear = null;
    appState.selectedAffixes.clear();
  }

  document.querySelectorAll('.gear-type-box').forEach(box => {
    const selected = box.dataset.gearType === type;
    box.classList.toggle('selected', selected);
    box.setAttribute('aria-pressed', String(selected));
  });
  const hiddenType = document.getElementById('gearTypeSelect');
  if (hiddenType) hiddenType.value = type;

  populateGearDropdown(type);
  onGearChange();
}

function populateGearDropdown(gearType) {
  const button = document.getElementById('gearSelectButton');
  const dropdown = document.getElementById('gearSelectDropdown');
  const hidden = document.getElementById('gearSelect');
  if (!button || !dropdown || !hidden) return;
  dropdown.innerHTML = '';

  const version = getEffectiveSelectedVersion();
  const collator = new Intl.Collator(appState.lang, { sensitivity: 'accent', usage: 'sort' });
  const items = getDataCollection(gearType)
    .filter(item => isItemAvailable(item, version))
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
    if (label) label.textContent = '';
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
  if (gearLabel) gearLabel.textContent = label;

  const gearIcon = document.getElementById('gearSelectIcon');
  if (gearIcon) {
    if (iconUrl) {
      gearIcon.innerHTML = `<img src="${iconUrl}" alt="${label}">`;
      gearIcon.classList.add('has-icon');
    } else {
      gearIcon.innerHTML = '';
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

function showGearDropdown() {
  const dropdown = document.getElementById('gearSelectDropdown');
  const button = document.getElementById('gearSelectButton');
  if (dropdown && button) {
    dropdown.hidden = false;
    button.setAttribute('aria-expanded', 'true');
  }
}

function hideGearDropdown() {
  const dropdown = document.getElementById('gearSelectDropdown');
  const button = document.getElementById('gearSelectButton');
  if (dropdown && button) {
    dropdown.hidden = true;
    button.setAttribute('aria-expanded', 'false');
  }
}

function onGearTypeChange() {
  const select = document.getElementById('gearTypeSelect');
  if (select) selectGearTypeBox(select.value);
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

function getApplicableAffixes(gearItem) {
  const gearKey = appState.gearType === 'weapon' ? 'GearWeapon' : 'GearTrinket';
  const version = getEffectiveSelectedVersion();
  return getDataCollection('affixes').filter(affix => {
    if (!isItemAvailable(affix, version)) return false;
    const items = getWikiArray(affix.raw[gearKey]);
    return items.includes(gearItem.name) || items.includes(gearItem.key);
  });
}

function pruneSelectedAffixes(applicableAffixes) {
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
  appState.selectedAffixes = new Set(selected);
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

function renderAffixItems(affixes, gearItem, level) {
  const gearKey = appState.gearType === 'weapon' ? 'GearWeapon' : 'GearTrinket';
  const customValueKey = appState.gearType === 'weapon' ? 'CustomValueW' : 'CustomValueT';
  const versionConfig = getCurrentVersionConfig() || {};
  const rarityMode = versionConfig.rarityMode || 'none';
  const gearRarityIndex = getRarityIndex(appState.rarity);
  return affixes.map(affix => {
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
    const affixRarity = getAffixRarity(affix);
    const effectiveLevel = rarityMode === 'additive_level' ? level + gearRarityIndex : level;
    const tooltipOptions = { effectiveLevel, rarityIndex: gearRarityIndex, rarityMode };
    const checked = appState.selectedAffixes.has(affix.key) ? ' checked' : '';
    return `
      <label class="affix-label">
        <input type="checkbox" class="affix-checkbox" value="${affix.key}" data-rarity="${affixRarity}"${checked}>
        <span>${cleanWikiText(description, tooltipOptions)}</span>
      </label>`;
  }).join('');
}

function updateAffixDisplay() {
  const container = document.getElementById('affixSelection');
  const levelNote = document.getElementById('levelNote');
  if (!container) return;

  applyVersionRules();
  const levelInput = document.getElementById('levelInput');
  const level = parseInt(levelInput ? levelInput.value.trim() : appState.level, 10);
  appState.level = levelInput ? levelInput.value.trim() : appState.level;
  if (Number.isNaN(level) || level < 1) {
    container.innerHTML = '';
    if (levelNote) levelNote.textContent = '';
    return;
  }

  const levelCalculation = getLevelCalculation(level);
  const numSlots = levelCalculation.slotsAvailable;
  if (levelNote) levelNote.textContent = '';
  if (numSlots === 0) {
    container.innerHTML = `<hr>${Settings.t('noSlots')(level)}`;
    return;
  }

  const gearItem = getSelectedGearItem();
  if (!gearItem) {
    container.innerHTML = '<hr>';
    appState.selectedAffixes.clear();
    return;
  }

  const applicableAffixes = getApplicableAffixes(gearItem);
  pruneSelectedAffixes(applicableAffixes);
  if (applicableAffixes.length === 0) {
    container.innerHTML = `<p>${Settings.t('noAffixes')(gearItem.name)}</p>`;
    return;
  }

  const byRarity = { Common: [], Uncommon: [], Rare: [] };
  applicableAffixes.forEach(affix => {
    const rarity = getAffixRarity(affix);
    byRarity[rarity]?.push(affix);
  });
  const combined = [...byRarity.Common, ...byRarity.Uncommon];
  let html = '<hr><div class="affix-list">';

  if (combined.length > 0) {
    html += `<fieldset class="rarity-group common-uncommon"><legend>${Settings.t('commonLegend')} (${combined.length})</legend>`;
    html += renderAffixItems(combined, gearItem, level);
    html += '</fieldset>';
  }
  if (byRarity.Rare.length > 0) {
    html += `<fieldset class="rarity-group rare"><legend>${Settings.t('rareLegend')} (${byRarity.Rare.length})</legend>`;
    html += renderAffixItems(byRarity.Rare, gearItem, level);
    html += '</fieldset>';
  }
  html += '</div>';
  container.innerHTML = html;

  container.querySelectorAll('.affix-checkbox').forEach(checkbox => {
    checkbox.addEventListener('change', () => {
      if ((appState.upgradeLevel === 1 || appState.upgradeLevel === 2)
        && checkbox.dataset.rarity === 'Rare' && checkbox.checked) {
        const otherRare = container.querySelectorAll(`.affix-checkbox[data-rarity="Rare"]:checked:not([value="${checkbox.value}"])`);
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

function calculateProbability() {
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
