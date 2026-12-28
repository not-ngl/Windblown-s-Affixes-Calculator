const fs = require('fs');
const path = require('path');
const crypto = require('crypto');
const luaparse = require('luaparse');

function envNumber(name, fallback) {
  const value = Number(process.env[name]);
  return Number.isFinite(value) && value >= 0 ? value : fallback;
}

const LOCAL_ASSET_DIR = path.join('src', 'assets', 'wiki');
const FORCE_ASSETS = process.argv.includes('--force-assets');
const REQUEST_INTERVAL_MS = envNumber('WIKI_REQUEST_INTERVAL_MS', 5000);
const MAX_REQUEST_RETRIES = Math.floor(envNumber('WIKI_MAX_REQUEST_RETRIES', 3));
const RETRY_BASE_MS = envNumber('WIKI_RETRY_BASE_MS', 1000);
let lastWikiRequestAt = 0;

const STATIC_ASSETS = [
  { imageName: 'Weapons_Icon.png', fileName: 'Weapons_Icon.png' },
  { imageName: 'Trinkets_Icon.png', fileName: 'Trinkets_Icon.png' },
  { imageName: 'Rare_Affixes_I_Upgrade_Icon.png', fileName: 'Rare_Affixes_I_Upgrade_Icon.png' },
  { imageName: 'Rare_Affixes_II_Upgrade_Icon.png', fileName: 'Rare_Affixes_II_Upgrade_Icon.png' },
  { imageName: 'Rare_Affixes_III_Upgrade_Icon.png', fileName: 'Rare_Affixes_III_Upgrade_Icon.png' },
  { imageName: 'Site-background-3.jpg', fileName: 'Site-background-3.jpg', query: '51ba32' },
  { imageName: 'Site-background-2.jpg', fileName: 'Site-background-2.jpg' },
  { imageName: 'Table-border-purple.png', fileName: 'Table-border-purple.png' },
  { imageName: 'Table-border-blue.png', fileName: 'Table-border-blue.png' },
  { imageName: 'Clear_Sky_Icon_Old.png', fileName: 'Clear_Sky_Icon_Old.png' },
  { imageName: 'Clear_Sky_Off_Icon_Old.png', fileName: 'Clear_Sky_Off_Icon_Old.png' },
  { imageName: 'Cataclysmic_Icon_Old.png', fileName: 'Cataclysmic_Icon_Old.png' },
  { imageName: 'Cataclysmic_Off_Icon_Old.png', fileName: 'Cataclysmic_Off_Icon_Old.png' }
];

const LANGUAGES = [
  {
    code: 'en',
    wikiUrl: 'https://windblown.wiki.gg/',
    moduleNames: {
      weapons: 'Module:Weapons/Data',
      trinkets: 'Module:Trinkets/Data',
      affixes: 'Module:Affixes/Data'
    }
  },
  {
    code: 'fr',
    wikiUrl: 'https://windblown.wiki.gg/fr/',
    moduleNames: {
      weapons: 'Module:Armes/Data',
      trinkets: 'Module:Reliques/Data',
      affixes: 'Module:Affixes/Data'
    }
  }
];

const sleep = ms => new Promise(resolve => setTimeout(resolve, ms));

function getRetryDelay(response, attempt) {
  const retryAfter = response.headers?.get?.('retry-after');
  if (retryAfter) {
    const seconds = Number(retryAfter);
    if (Number.isFinite(seconds)) {
      return Math.max(0, seconds * 1000);
    }

    const date = Date.parse(retryAfter);
    if (!Number.isNaN(date)) {
      return Math.max(0, date - Date.now());
    }
  }

  return RETRY_BASE_MS * 2 ** attempt;
}

async function fetchWiki(url) {
  for (let attempt = 0; ; attempt++) {
    const elapsed = Date.now() - lastWikiRequestAt;
    if (elapsed < REQUEST_INTERVAL_MS) {
      await sleep(REQUEST_INTERVAL_MS - elapsed);
    }
    lastWikiRequestAt = Date.now();

    const response = await fetch(url);
    if (response.status !== 429 || attempt >= MAX_REQUEST_RETRIES) {
      return response;
    }

    const delay = getRetryDelay(response, attempt);
    console.warn(`Wiki request returned 429. Retry ${attempt + 1}/${MAX_REQUEST_RETRIES} in ${delay} ms.`);
    await sleep(delay);
  }
}

const fetchWikiModule = async (wikiUrl, moduleName) => {
  const apiUrl = `${wikiUrl}api.php?action=query&titles=${moduleName}&prop=revisions&rvprop=content&format=json&redirects=1`;
  console.log(`API URL: ${apiUrl}`);

  const response = await fetchWiki(apiUrl);
  if (!response.ok) {
    throw new Error(`Request for "${moduleName}" failed: ${response.status} ${response.statusText}`);
  }

  const data = await response.json();
  const pages = data.query?.pages;
  if (!pages) {
    throw new Error('No pages found in API response');
  }

  const page = Object.values(pages)[0];
  const revisions = page.revisions?.[0];
  if (!revisions || !revisions['*']) {
    throw new Error(`Module "${moduleName}" not found or has no content`);
  }

  return revisions['*'];
};

async function fetchWikiVersions(wikiUrl) {
  const apiUrl = `${wikiUrl}api.php?action=query&list=allpages&apprefix=Version_&apnamespace=0&apfilterredir=nonredirects&aplimit=500&format=json`;
  console.log(`API URL: ${apiUrl}`);

  const response = await fetchWiki(apiUrl);
  if (!response.ok) {
    throw new Error(`Version discovery failed: ${response.status} ${response.statusText}`);
  }

  const data = await response.json();
  const pages = data.query?.allpages || [];
  const versions = new Map();

  for (const page of pages) {
    const match = typeof page?.title === 'string'
      ? page.title.match(/^\s*Version[\s_]+(\d+)\.(\d+)\s*$/i)
      : null;
    if (!match) continue;

    const major = parseInt(match[1], 10);
    const minor = parseInt(match[2], 10);
    const key = `${major}.${minor}`;
    if (!versions.has(key)) {
      versions.set(key, { major, minor, title: `Version ${major}.${minor}` });
    }
  }

  if (versions.size === 0) {
    throw new Error('No valid game versions found in wiki response');
  }

  return Array.from(versions.values())
    .sort((a, b) => a.major - b.major || a.minor - b.minor)
    .map(version => version.title);
}

function getAssetNameParts(imageName) {
  const extension = path.extname(imageName) || '.png';
  const base = path.basename(imageName, extension)
    .replace(/[^a-zA-Z0-9_-]+/g, '_')
    .replace(/^_+|_+$/g, '')
    .slice(0, 80) || 'image';
  return { base, extension };
}

function getAssetFileName(imageName) {
  const { base, extension } = getAssetNameParts(imageName);
  return `${base}${extension}`;
}

function getLegacyAssetFileName(imageName) {
  const { base, extension } = getAssetNameParts(imageName);
  const hash = crypto.createHash('sha256').update(imageName).digest('hex').slice(0, 12);
  return `${base}_${hash}${extension}`;
}

function getAssetUrl(wikiUrl, imageName, query = 'format=original') {
  const encodedName = encodeURIComponent(imageName.replace(/ /g, '_'));
  return `${wikiUrl}images/${encodedName}?${query}`;
}

async function fetchAsset(wikiUrl, imageName, query) {
  const assetUrl = getAssetUrl(wikiUrl, imageName, query);
  console.log(`Asset URL: ${assetUrl}`);

  const response = await fetchWiki(assetUrl);
  if (!response.ok) {
    throw new Error(`Asset "${imageName}" failed: ${response.status} ${response.statusText}`);
  }

  const data = Buffer.from(await response.arrayBuffer());
  if (data.length === 0) {
    throw new Error(`Asset "${imageName}" returned no content`);
  }

  return data;
}

async function luaToJson(luaContent) {
  try {
    const ast = luaparse.parse(luaContent);
    const statement = ast.body[0];

    if (statement.type === 'ReturnStatement') {
      return astToJson(statement.arguments[0]);
    }

    throw new Error('Unexpected Lua structure');
  } catch (error) {
    console.error('Error parsing Lua:', error.message);
    throw error;
  }
}

function nodeToValue(node) {
  if (node.type === 'TableConstructorExpression') {
    return astToJson(node);
  }
  if (node.type === 'StringLiteral') {
    return node.raw.slice(1, -1);
  }
  if (node.type === 'NumericLiteral') {
    return node.value;
  }
  if (node.type === 'BooleanLiteral') {
    return node.value;
  }
  if (node.type === 'Identifier' && node.name === 'nil') {
    return null;
  }
  return null;
}

function astToJson(table) {
  const result = {};
  const arrayValues = [];

  if (!table.fields) return result;

  for (const field of table.fields) {
    if (field.type === 'TableKey' || field.type === 'TableKeyString') {
      let key;
      if (field.key.type === 'StringLiteral') {
        key = field.key.raw.slice(1, -1);
      } else if (field.key.type === 'Identifier') {
        key = field.key.name;
      } else {
        key = field.key.value;
      }

      const value = nodeToValue(field.value);
      result[key] = value;
    } else if (field.type === 'TableValue') {
      arrayValues.push(nodeToValue(field.value));
    }
  }

  if (arrayValues.length > 0) {
    result.__array = arrayValues;
  }

  return result;
}

const LOCALIZED_TEXT_FIELDS = ['Name', 'ShortName', 'Description'];
const LOCALIZATION_IDENTITY_FIELDS = ['InternalName', 'ShortName', 'Image', 'LocalImage'];

function cloneData(value) {
  return JSON.parse(JSON.stringify(value));
}

function makeUniqueIdentityIndex(items, field) {
  const index = new Map();
  const ambiguous = new Set();

  for (const [key, item] of Object.entries(items)) {
    const identity = item?.[field];
    if (typeof identity !== 'string' || identity.trim().length === 0) continue;
    if (index.has(identity) || ambiguous.has(identity)) {
      index.delete(identity);
      ambiguous.add(identity);
    } else {
      index.set(identity, key);
    }
  }

  return index;
}

function findLocalizedItem(englishKey, englishItem, localizedItems, indexes) {
  if (Object.prototype.hasOwnProperty.call(localizedItems, englishKey)
    && localizedItems[englishKey]
    && typeof localizedItems[englishKey] === 'object') {
    return localizedItems[englishKey];
  }

  for (const field of LOCALIZATION_IDENTITY_FIELDS) {
    const identity = englishItem?.[field];
    if (typeof identity !== 'string' || identity.trim().length === 0) continue;
    const localizedKey = indexes[field].get(identity);
    if (localizedKey !== undefined) return localizedItems[localizedKey];
  }

  return null;
}

function mergeLocalizedData(canonicalJson, localizedJson, category) {
  const dataKey = category.charAt(0).toUpperCase() + category.slice(1);
  const canonicalItems = canonicalJson?.[dataKey];
  if (!canonicalItems || typeof canonicalItems !== 'object' || Array.isArray(canonicalItems)) {
    throw new Error(`Invalid canonical data for ${category}`);
  }

  const mergedJson = cloneData(canonicalJson);
  const localizedItems = localizedJson?.[dataKey];
  if (!localizedItems || typeof localizedItems !== 'object' || Array.isArray(localizedItems)) {
    return mergedJson;
  }

  const indexes = Object.fromEntries(
    LOCALIZATION_IDENTITY_FIELDS.map(field => [field, makeUniqueIdentityIndex(localizedItems, field)])
  );

  for (const [key, englishItem] of Object.entries(canonicalItems)) {
    const localizedItem = findLocalizedItem(key, englishItem, localizedItems, indexes);
    if (!localizedItem) continue;

    const mergedItem = mergedJson[dataKey][key];
    for (const field of LOCALIZED_TEXT_FIELDS) {
      const text = localizedItem[field];
      if (typeof text === 'string' && text.trim().length > 0) {
        mergedItem[field] = text;
      }
    }
  }

  return mergedJson;
}

async function updateData() {
  const canonicalLanguage = LANGUAGES.find(lang => lang.code === 'en');
  if (!canonicalLanguage) throw new Error('Canonical English language is not configured');
  const orderedLanguages = [
    canonicalLanguage,
    ...LANGUAGES.filter(lang => lang.code !== canonicalLanguage.code)
  ];
  const pendingWrites = [];
  const pendingAssets = new Map();
  const canonicalData = new Map();

  const queueAsset = (wikiUrl, imageName, fileName = getAssetFileName(imageName), query = 'format=original') => {
    const existing = pendingAssets.get(fileName);
    if (existing) {
      if (existing.imageName !== imageName || existing.wikiUrl !== wikiUrl || existing.query !== query) {
        throw new Error(`Asset filename collision for "${fileName}"`);
      }
      return `./assets/wiki/${fileName}`;
    }

    pendingAssets.set(fileName, { wikiUrl, imageName, query });
    return `./assets/wiki/${fileName}`;
  };

  for (const lang of orderedLanguages) {
    const suffix = lang.code === 'en' ? '' : `-${lang.code}`;
    console.log(`\n=== Fetching ${lang.code.toUpperCase()} data ===`);

    if (lang.code === 'en') {
      const versions = await fetchWikiVersions(lang.wikiUrl);
      pendingWrites.push({ category: 'versions', suffix, json: { versions } });
    }

    for (const [category, moduleName] of Object.entries(lang.moduleNames)) {
      console.log(`Fetching ${category}...`);
      let json = null;
      try {
        const lua = await fetchWikiModule(lang.wikiUrl, moduleName);
        json = await luaToJson(lua);
      } catch (error) {
        if (lang.code === 'en') throw error;
        console.warn(`Could not fetch ${lang.code} ${category}; using English fallback: ${error.message}`);
      }

      const dataKey = category.charAt(0).toUpperCase() + category.slice(1);
      const items = json?.[dataKey];
      const valid = items && typeof items === 'object' && !Array.isArray(items) && Object.keys(items).length > 0;
      if (!valid) {
        if (lang.code === 'en') {
          throw new Error(`Module "${moduleName}" returned no valid ${dataKey} data`);
        }
        if (json) console.warn(`Invalid ${lang.code} ${category} data; using English fallback`);
        json = null;
      }

      if (lang.code === 'en') {
        for (const item of Object.values(items)) {
          if (item?.Image) {
            item.LocalImage = queueAsset(lang.wikiUrl, item.Image);
          }
        }
        canonicalData.set(category, json);
        pendingWrites.push({ category, suffix, json });
        continue;
      }

      const canonicalJson = canonicalData.get(category);
      if (!canonicalJson) throw new Error(`Canonical English ${category} data is required`);
      pendingWrites.push({
        category,
        suffix,
        json: mergeLocalizedData(canonicalJson, json, category)
      });
    }
  }

  for (const asset of STATIC_ASSETS) {
    queueAsset(canonicalLanguage.wikiUrl, asset.imageName, asset.fileName, asset.query);
  }

  const pendingAssetWrites = [];
  const migrations = [];
  for (const [fileName, asset] of pendingAssets) {
    const filePath = path.join(LOCAL_ASSET_DIR, fileName);
    const legacyFilePath = path.join(LOCAL_ASSET_DIR, getLegacyAssetFileName(asset.imageName));
    let stats = fs.existsSync(filePath) ? fs.statSync(filePath) : null;
    let cachedPath = filePath;

    if (!FORCE_ASSETS && !stats) {
      const legacyStats = fs.existsSync(legacyFilePath) ? fs.statSync(legacyFilePath) : null;
      if (legacyStats?.isFile() && legacyStats.size > 0) {
        migrations.push({ from: legacyFilePath, to: filePath });
        stats = legacyStats;
        cachedPath = legacyFilePath;
      }
    }

    const cached = stats?.isFile() && stats.size > 0;
    if (!FORCE_ASSETS && cached) {
      console.log(`Using cached ${cachedPath}`);
      continue;
    }

    const data = await fetchAsset(asset.wikiUrl, asset.imageName, asset.query);
    pendingAssetWrites.push({ filePath, data });
  }

  // Do not replace existing data or assets until every download has succeeded.
  fs.mkdirSync('data', { recursive: true });
  fs.mkdirSync(LOCAL_ASSET_DIR, { recursive: true });
  for (const { from, to } of migrations) {
    fs.renameSync(from, to);
    console.log(`Renamed ${from} -> ${to}`);
  }
  for (const { filePath, data } of pendingAssetWrites) {
    fs.writeFileSync(filePath, data);
    console.log(`Saved ${filePath}`);
  }

  for (const { category, suffix, json } of pendingWrites) {
    const filePath = `data/${category}${suffix}.json`;
    fs.writeFileSync(filePath, JSON.stringify(json, null, 2));
    console.log(`Saved ${filePath}`);
  }

  if ((pendingAssetWrites.length > 0 || migrations.length > 0) && process.env.GITHUB_OUTPUT) {
    fs.appendFileSync(process.env.GITHUB_OUTPUT, 'assets_updated=true\n');
  }

  console.log('\nAll data and assets fetched.');
}

updateData().catch(error => {
  console.error(`Failed to fetch wiki data: ${error.message}`);
  process.exitCode = 1;
});
