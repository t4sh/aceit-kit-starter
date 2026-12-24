const path = require('node:path');
const yaml = require('js-yaml');
const { recipes } = require('./add-collection.cjs');
const formatter = new Intl.DateTimeFormat('en-GB', { dateStyle: 'long', timeZone: 'UTC' });

function dateStamp(value) {
  if (value instanceof Date && !Number.isFinite(+value)) return;
  const stamp = value instanceof Date ? value.toISOString().slice(0, 10) : value;
  if (typeof stamp !== 'string' || !/^\d{4}-\d{2}-\d{2}$/.test(stamp)) return;
  const parsed = new Date(stamp);
  if (Number.isFinite(+parsed) && parsed.toISOString().startsWith(stamp)) return stamp;
}

function entries(pages) {
  const versions = new Set();
  const records = [];
  for (const item of pages) {
    const { data, inputPath } = item;
    if (data.listing) continue;
    const kind = data.collectionKind;
    const invalid = (message) => {
      throw new Error(inputPath + ': ' + message);
    };
    if (!Object.hasOwn(recipes, kind)) invalid('unknown collection ' + kind);
    const fields = Object.keys(recipes[kind].fields);
    const stamp = fields.includes('date') ? dateStamp(data.date) : undefined;
    for (const key of ['title', 'description', ...fields]) {
      if (key === 'date') {
        if (!stamp) invalid('date must be YYYY-MM-DD');
      } else if (typeof data[key] !== 'string' || !data[key].trim()) {
        invalid(key + ' must be non-empty text');
      }
    }
    if (kind === 'releases') {
      if (!/^(0|[1-9]\d*)\.(0|[1-9]\d*)\.(0|[1-9]\d*)$/.test(data.version))
        invalid('version must be X.Y.Z');
      if (versions.has(data.version)) invalid('duplicate version ' + data.version);
      versions.add(data.version);
    }
    records.push({
      item,
      stamp,
      dateLabel: stamp && formatter.format(new Date(stamp)),
      byline: byline(data, stamp),
    });
  }
  return records.sort(
    (a, b) =>
      (b.stamp || '').localeCompare(a.stamp || '') ||
      String(b.item.data.version || '').localeCompare(String(a.item.data.version || ''), 'en', {
        numeric: true,
      }) ||
      a.item.data.title.localeCompare(b.item.data.title, 'en') ||
      a.item.url.localeCompare(b.item.url)
  );
}

function byline(data, stamp) {
  const fields = Object.keys(recipes[data.collectionKind].fields);
  return fields
    .map((key) =>
      key === 'date'
        ? formatter.format(new Date(stamp))
        : key === 'version'
          ? 'v' + data.version
          : data[key]
    )
    .join(' · ');
}

function register(config) {
  // YAML timestamps can silently turn an impossible date into the next month.
  // Keep date strings intact for collection validation and Eleventy's date parser.
  const pages = path.resolve(__dirname, '../src/pages');
  config.setFrontMatterParsingOptions({
    engines: {
      yaml(source, options) {
        const file = options.filePath || '';
        const [kind] = path.relative(pages, file).split(path.sep);
        if (file.endsWith('.md') && Object.hasOwn(recipes, kind) && recipes[kind].fields.date) {
          return yaml.load(source, { ...options, schema: yaml.CORE_SCHEMA });
        }
        return yaml.load(source, options);
      },
    },
  });
  config.addCollection('recipeLists', (api) =>
    api.getFilteredByTag('recipePages').filter((item) => item.data.listing)
  );
  config.addCollection('recipeEntries', (api) => entries(api.getFilteredByTag('recipePages')));
  config.addFilter('collectionItems', (records, kind) =>
    records.filter(({ item }) => item.data.collectionKind === kind)
  );
  config.addFilter(
    'entryByline',
    (records, url) => records.find(({ item }) => item.url === url).byline
  );
}
module.exports = { entries, register };
