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
  initializeUpgradeBoxes();
  initializeGearTypeBoxes();
  updateStaticText();
  updateLangUI();
  updateAffixDisplay();
  calculateProbability();
}

function renderVersionChange() {
  populateGearDropdown(appState.gearType);
  updateStaticText();
  updateAffixDisplay();
  calculateProbability();
}

function initializeUpgradeBoxes() {
  const upgradeSelection = document.getElementById('upgradeSelection');
  if (!upgradeSelection) return;

  const upgrades = Object.keys(UPGRADE_CONFIG).map(index => ({
    index: Number(index),
    name: Number(index) === 0 ? Settings.t('upgradeNone') : '',
    icon: UPGRADE_ICONS[Number(index)] || null
  }));

  let html = '<div class="upgrade-selection">';
  upgrades.forEach(upgrade => {
    const selected = upgrade.index === appState.upgradeLevel;
    html += `
      <div class="upgrade-box ${selected ? 'selected' : ''} ${upgrade.icon ? 'has-icon' : ''}"
           data-upgrade="${upgrade.index}" tabindex="0" role="button" aria-pressed="${selected}">
        ${upgrade.icon ? `<img src="${upgrade.icon}" alt="">` : ''}
        <span class="upgrade-box-name">${upgrade.name}</span>
      </div>`;
  });
  html += '</div>';
  upgradeSelection.innerHTML = html;

  upgradeSelection.querySelectorAll('.upgrade-box').forEach(box => {
    const select = () => selectUpgradeBox(parseInt(box.dataset.upgrade, 10));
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
  const affixContainer = document.getElementById('affixSelection');
  if (affixContainer) affixContainer.innerHTML = '';
  const levelNote = document.getElementById('levelNote');
  if (levelNote) levelNote.textContent = '';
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

    if (item.imageUrl) {
      const iconSpan = document.createElement('span');
      iconSpan.className = 'option-icon';
      const image = document.createElement('img');
      image.src = item.imageUrl;
      image.alt = item.name;
      iconSpan.appendChild(image);
      option.appendChild(iconSpan);
    }

    option.innerHTML += `<span class="option-name">${item.name}</span>`;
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

  document.querySelectorAll('.gear-option').forEach(option => {
    const selected = option.dataset.gearValue === value;
    option.classList.toggle('selected', selected);
    option.setAttribute('aria-selected', String(selected));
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
    selected = selected.filter(key => byKey.get(key).raw.Rarity !== 'Rare');
  } else if (appState.upgradeLevel === 1 || appState.upgradeLevel === 2) {
    let rareSeen = false;
    selected = selected.filter(key => {
      if (byKey.get(key).raw.Rarity !== 'Rare') return true;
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
    const rarity = raw.Rarity || 'Common';
    const checked = appState.selectedAffixes.has(affix.key) ? ' checked' : '';
    return `
      <label class="affix-label">
        <input type="checkbox" class="affix-checkbox" value="${affix.key}" data-rarity="${rarity}"${checked}>
        <span>${cleanWikiText(description, level)}</span>
      </label>`;
  }).join('');
}

function updateAffixDisplay() {
  const container = document.getElementById('affixSelection');
  const levelNote = document.getElementById('levelNote');
  if (!container) return;

  const levelInput = document.getElementById('levelInput');
  const level = parseInt(levelInput ? levelInput.value.trim() : appState.level, 10);
  appState.level = levelInput ? levelInput.value.trim() : appState.level;
  if (Number.isNaN(level) || level < 1) {
    container.innerHTML = '';
    if (levelNote) levelNote.textContent = '';
    return;
  }

  const numSlots = getAffixSlots(level);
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
    const rarity = affix.raw.Rarity || 'Common';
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
  const gearItem = getSelectedGearItem();
  const levelInput = document.getElementById('levelInput');
  const level = parseInt(levelInput ? levelInput.value.trim() : appState.level, 10);
  const container = document.getElementById('affixSelection');
  const resultValue = document.getElementById('resultValue');
  const resultRerolls = document.getElementById('resultRerolls');
  if (!resultValue || !resultRerolls) return 0;

  if (!gearItem || !levelInput?.value.trim() || Number.isNaN(level) || level < 1 || getAffixSlots(level) === 0 || !container) {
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
  const slotsAvailable = getAffixSlots(level);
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
      Nr, Nu, Nc, appState.upgradeLevel, slotsAvailable, slotsSelected, NrAsked, NuAsked, NcAsked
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
