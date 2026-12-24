const fs = require('node:fs');
const path = require('node:path');

const root = path.resolve(__dirname, '..');
const registryFile = 'src/_data/sectionRegistry.json';
const referenceFile = 'docs/agents/sections.md';
const object = (value) => value !== null && typeof value === 'object' && !Array.isArray(value);
const text = (value) => typeof value === 'string' && value.trim().length > 0;
const checks = {
  text,
  boolean: (value) => typeof value === 'boolean',
  number: Number.isFinite,
  id: (v) => text(v) && !/[\s#]/.test(v),
  object,
  url: (v) => text(v) && require('./template-safety.cjs').safeUrl(v) === v.trim(),
  include: (v) =>
    text(v) &&
    /^[\w-]+(?:\/[\w-]+)*\.njk$/.test(v) &&
    fs.statSync(path.join(root, 'src/_includes', v), { throwIfNoEntry: false })?.isFile(),
};

function fail(message) {
  throw new Error('[sections] ' + message);
}

function fields(shape) {
  return { ...shape.required, ...shape.optional };
}

function checkShape(shape, label, types, metadata = []) {
  if (!object(shape)) fail(label + ' must be an object');
  const allowed = new Set(['required', 'optional', 'open', ...metadata]);
  for (const key of Object.keys(shape))
    if (!allowed.has(key)) fail(label + ' unknown property ' + key);
  if ('open' in shape && typeof shape.open !== 'boolean') fail(label + '.open must be boolean');
  for (const key of ['required', 'optional']) {
    if (key in shape && !object(shape[key])) fail(label + '.' + key + ' must map fields to types');
  }
  for (const [name, type] of Object.entries(fields(shape))) {
    if (Object.hasOwn(shape.required || {}, name) && Object.hasOwn(shape.optional || {}, name))
      fail(label + '.' + name + ' cannot be both required and optional');
    if (Array.isArray(type) && type.length && type.every(text)) continue;
    const base = text(type) && type.replace(/\[\]$/, '');
    if (!base || !(Object.hasOwn(checks, base) || Object.hasOwn(types, base)))
      fail(label + '.' + name + ' has unknown type ' + type);
  }
}

function readRegistry(folder = root) {
  return JSON.parse(fs.readFileSync(path.join(folder, registryFile), 'utf8'));
}

function load(folder = root, registry = readRegistry(folder)) {
  const { types, sections } = registry;
  if (!object(types) || !Array.isArray(sections) || !sections.length)
    fail('Expected types and sections');
  for (const [name, shape] of Object.entries(types)) {
    if (Object.hasOwn(checks, name)) fail('Reserved type ' + name);
    checkShape(shape, name, types);
  }
  const index = new Map();
  for (const entry of sections) {
    if (
      !object(entry) ||
      !text(entry.id) ||
      !/^[a-z0-9_-]+$/.test(entry.id) ||
      !text(entry.name) ||
      !text(entry.source)
    )
      fail('Missing section id, name or source');
    if (entry.input !== undefined && !text(entry.input)) fail(entry.id + ' invalid input name');
    if (index.has(entry.id)) fail('Duplicate section ' + entry.id);
    for (const file of [entry.source, entry.example].filter(Boolean)) {
      if (
        !text(file) ||
        path.isAbsolute(file) ||
        file.split(/[\\/]/).includes('..') ||
        !fs.statSync(path.join(folder, file), { throwIfNoEntry: false })?.isFile()
      )
        fail(entry.id + ' missing source or example ' + file);
    }
    if (!entry.input) fail(entry.id + ' missing input name');
    if (entry.preview && !checks.url(entry.preview)) fail(entry.id + ' invalid preview link');
    checkShape(entry, entry.id, types, ['id', 'name', 'source', 'example', 'input', 'preview']);
    index.set(entry.id, entry);
  }
  const directory = 'src/_includes/sections/';
  const files = fs.readdirSync(path.join(folder, directory), { recursive: true });
  for (const file of files.filter((name) => name.endsWith('.njk'))) {
    const id = path.basename(file, '.njk');
    if (index.get(id)?.source !== directory + file.split(path.sep).join('/'))
      fail('Unregistered section ' + file);
  }
  for (const entry of sections) {
    if (!entry.source.startsWith(directory) || path.basename(entry.source) !== entry.id + '.njk')
      fail('Invalid section source for ' + entry.id);
  }
  return { registry, index };
}

let current;
function reload() {
  current = load();
  const defaults = JSON.parse(fs.readFileSync(path.join(root, 'src/_data/sections.json'), 'utf8'));
  for (const [domain, value] of Object.entries(defaults))
    resolveSection(domain, '', value, defaults, 'src/_data/sections.json');
  const nav = JSON.parse(fs.readFileSync(path.join(root, 'src/_data/nav.json'), 'utf8'));
  validate(nav, 'nav-01', 'src/_data/nav.json');
}
function getSection(id, location) {
  current ||= load();
  const entry = current.index.get(id);
  if (!entry) fail((location || registryFile) + ': unknown section ' + id);
  return entry;
}

function validateFields(data, shape, label) {
  if (!object(data)) fail(label + ' must be an object');
  const declared = fields(shape);
  for (const [name, type] of Object.entries(declared)) {
    const value = Object.hasOwn(data, name) ? data[name] : undefined;
    const key = label + '.' + name;
    const required = Object.hasOwn(shape.required || {}, name);
    if (value === undefined) {
      if (required) fail(key + ' is required');
      continue;
    }
    if (typeof type === 'string' && type.endsWith('[]')) {
      if (!Array.isArray(value) || (required && !value.length))
        fail(key + ' must be ' + (required ? 'a non-empty array' : 'an array'));
      value.forEach((item, i) => validateValue(item, type.slice(0, -2), key + '[' + i + ']'));
    } else validateValue(value, type, key);
  }
  if (!shape.open) {
    for (const name of Object.keys(data)) {
      if (!Object.hasOwn(declared, name)) fail(label + '.' + name + ' is not a supported field');
    }
  }
}

function validateValue(value, type, label) {
  if (Array.isArray(type)) {
    if (!type.includes(value)) fail(label + ' must be one of ' + type.join(', '));
  } else if (Object.hasOwn(checks, type)) {
    if (!checks[type](value)) fail(label + ' must be a valid ' + type);
  } else validateFields(value, current.registry.types[type], label);
}

function validate(data, id, location) {
  const section = getSection(id, location);
  validateFields(data, section, (location || section.source) + ': ' + id);
  return data;
}

function sectionPath(id, domain, location) {
  const entry = getSection(id, location);
  const template = entry.source.slice('src/_includes/'.length);
  if (template !== 'sections/' + domain + '/' + id + '.njk')
    fail(location + ': wrong section domain for ' + id);
  return template;
}
function resolveSection(domain, variant, config, defaults, location) {
  if (!text(domain) || !object(defaults)) fail(location + ': invalid section domain or defaults');
  const fallback = Object.hasOwn(defaults, domain) ? defaults[domain] : undefined;
  const value = config === undefined ? fallback : config;
  const chosen = variant || value?.variant || fallback?.variant || '01';
  const id = domain + '-' + chosen;
  if (config !== undefined && value?.variant && value.variant !== chosen)
    fail(location + ': conflicting variant for ' + id);
  const file = sectionPath(id, domain, location);
  validate(value, id, location);
  return { file, value };
}
function usage(section) {
  const [domain, variant] = section.id.split('-');
  if (domain === 'nav' || domain === 'footer')
    return (
      'Set ' +
      tick(domain + 'Variant: ' + section.id) +
      ' in front matter. Edit ' +
      tick('src/_data/nav.json') +
      '.'
    );
  return (
    'Call ' +
    tick('{{ renderSection("' + domain + '", "' + variant + '", ' + section.input + ') }}') +
    '.'
  );
}
function describe(shape) {
  const lines = [];
  for (const [label, props] of [
    ['Required', shape.required],
    ['Optional', shape.optional],
  ]) {
    if (!props) continue;
    const list = Object.entries(props).map(
      ([key, type]) =>
        tick(key) + ' (' + (Array.isArray(type) ? type.map(tick).join(' or ') : tick(type)) + ')'
    );
    lines.push('- **' + label + '** · ' + list.join(', '));
  }
  if (!lines.length) lines.push('- This section takes no input.');
  if (shape.open) lines.push('- Additional fields are allowed.');
  return lines;
}
function tick(value) {
  return '`' + value + '`';
}
function link(file) {
  return '[' + tick(file) + '](../../' + file + ')';
}
function reference({ sections, types }) {
  const lines = [
    '# Section reference',
    '',
    'Generated from ' +
      link(registryFile) +
      '. Run ' +
      tick('npm run sections:generate') +
      ' after editing the registry.',
    '',
    'Import ' +
      tick('{% from "macros/section.njk" import renderSection with context %}') +
      ' once. The third argument replaces the entire default object in ' +
      tick('src/_data/sections.json') +
      '. Omit it to use the defaults.',
    '',
    'Required arrays need at least one item. Each item must match the type before ' +
      tick('[]') +
      '. Text must contain a non-space character.',
    '',
  ];
  for (const section of sections) {
    lines.push(
      '## ' + section.name + ' (' + section.id + ')',
      '',
      '- Source file ' + link(section.source)
    );
    if (section.example) lines.push('- Working example ' + link(section.example));
    lines.push('- ' + usage(section), ...describe(section), '');
  }
  lines.push('## Input types', '');
  for (const [name, shape] of Object.entries(types))
    lines.push('### ' + name, '', ...describe(shape), '');
  return lines.join('\n');
}

// Setup runs before npm ci. Only use Node built-ins here.
function prepareMinimal(target) {
  const registry = readRegistry();
  registry.sections = registry.sections.filter((entry) =>
    fs.existsSync(path.join(target, entry.source))
  );
  const used = new Set();
  function collect(shape) {
    for (const type of Object.values(fields(shape))) {
      if (typeof type !== 'string') continue;
      const name = type.replace(/\[\]$/, '');
      if (Object.hasOwn(registry.types, name) && !used.has(name)) {
        used.add(name);
        collect(registry.types[name]);
      }
    }
  }
  for (const entry of registry.sections) {
    if (entry.example && !fs.existsSync(path.join(target, entry.example))) {
      delete entry.example;
      delete entry.preview;
    }
    collect(entry);
  }
  for (const name of Object.keys(registry.types)) if (!used.has(name)) delete registry.types[name];
  load(target, registry);
  fs.writeFileSync(path.join(target, registryFile), JSON.stringify(registry, null, 2) + '\n');
  fs.writeFileSync(path.join(target, referenceFile), reference(registry));
}

if (require.main === module) {
  reload();
  const expected = reference(current.registry);
  const target = path.join(root, referenceFile);
  if (process.argv.includes('--write')) fs.writeFileSync(target, expected);
  else if (!fs.existsSync(target) || fs.readFileSync(target, 'utf8') !== expected)
    fail('Stale ' + referenceFile + '. Run npm run sections:generate.');
  console.log('Verified ' + current.index.size + ' sections and ' + referenceFile);
}
module.exports = { validate, reload, load, reference, prepareMinimal, resolveSection, sectionPath };
