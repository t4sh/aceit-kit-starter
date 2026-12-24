const assert = require('node:assert/strict');
const { readFileSync } = require('node:fs');
const test = require('node:test');
const sections = require('../scripts/sections.cjs');

test('the generated reference matches every installed section', () => {
  const { registry } = sections.load();
  const actual = readFileSync('docs/agents/sections.md', 'utf8');
  assert.equal(actual, sections.reference(registry));
  for (const entry of registry.sections) {
    assert.ok(actual.includes(entry.source), entry.id);
    if (entry.example) assert.ok(actual.includes(entry.example), entry.id);
  }
});

test('invalid definitions and missing sources fail before rendering', () => {
  const { registry } = sections.load();
  const first = registry.sections[0];
  function invalid(changes) {
    sections.load(undefined, {
      ...registry,
      sections: [{ ...first, ...changes }, ...registry.sections.slice(1)],
    });
  }
  assert.throws(() => invalid({ id: registry.sections[1].id }), /Duplicate section/);
  assert.throws(() => invalid({ source: 'missing-template.njk' }), /missing source/);
  assert.throws(() => invalid({ required: { label: 'bogus' } }), /unknown type/);
  assert.throws(() => invalid({ requried: {} }), /unknown property/);
  assert.throws(() => sections.validate({}, 'missing-id', 'page.njk'), /page.njk: unknown section/);
});

test('section selection checks defaults, explicit variants and complete overrides', () => {
  const hero = { title: 'Welcome', subtitle: 'An introduction', variant: '01' };
  const resolve = (variant, value) =>
    sections.resolveSection('hero', variant, value, { hero }, 'home.njk');
  assert.equal(resolve('', undefined).value, hero);
  assert.equal(resolve('02', undefined).file, 'sections/hero/hero-02.njk');
  assert.throws(() => resolve('02', hero), /conflicting variant/);
  assert.equal(
    resolve('02', { title: 'Alternate', subtitle: 'Copy' }).file,
    'sections/hero/hero-02.njk'
  );
  assert.throws(() => resolve('99', hero), /variant|unknown section/);
  assert.throws(() => resolve('99', {}), /unknown section hero-99/);
  assert.throws(() => resolve('', { title: 'Changed' }), /home.njk: hero-01.subtitle is required/);
  assert.throws(() => resolve('', { ...hero, subitle: 'Typo' }), /unsupported|not a supported/);
  assert.throws(
    () => resolve('', { ...hero, actions: [{ label: 'Go', href: 'javascript:alert(1)' }] }),
    /actions\[0\].href/
  );
  assert.throws(
    () => resolve('02', { title: 'Split', subtitle: 'Text', visual: '../unsafe.njk' }),
    /visual/
  );
  assert.throws(() => sections.sectionPath('hero-01', 'nav', 'page.njk'), /wrong section domain/);
});

test('feature rows report the index of incomplete nested data', () => {
  const input = { id: 'walks', title: 'Walks', description: 'Seasonal routes', items: [] };
  assert.throws(() => sections.validate(input, 'features-01'), /non-empty array/);
  input.items.push({ title: 'Park', description: 'Autumn' });
  assert.throws(() => sections.validate(input, 'features-01'), /items\[0\].detail/);
});
