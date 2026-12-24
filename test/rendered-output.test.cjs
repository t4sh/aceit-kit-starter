const assert = require('node:assert/strict');
const { execFileSync } = require('node:child_process');
const { readFileSync } = require('node:fs');
const test = require('node:test');
const matter = require('gray-matter');
const { parseDocument, DomUtils } = require('htmlparser2');
const { hero } = require('../src/_data/sections.json');
const site = require('../src/_data/site.js');

function run(command, args) {
  execFileSync(command, args, {
    cwd: process.cwd(),
    stdio: 'pipe',
    env: { ...process.env, npm_config_engine_strict: 'false' },
  });
}

test('Eleventy render preserves page-level section overrides', () => {
  run('npm', ['run', 'build']);

  const about = readFileSync('out/about/index.html', 'utf8');
  assert.match(about, /Ready to build\?/);
  assert.match(about, /Start adding pages and sections to bring your prototype to life\./);
  assert.doesNotMatch(about, /Start your own prototype/);
  assert.doesNotMatch(about, /undefined/);
});

test('homepage and Fieldnotes render their own hero copy', () => {
  run('npm', ['run', 'build']);

  const home = readFileSync('out/index.html', 'utf8');
  const example = readFileSync('out/examples/fieldnotes/index.html', 'utf8');
  const fieldnotes = matter.read('src/pages/examples/fieldnotes/index.njk').data;
  for (const [html, expected] of [
    [home, hero],
    [example, fieldnotes.hero],
  ]) {
    const [heading] = DomUtils.getElementsByTagName('h1', parseDocument(html).children);
    assert.equal(DomUtils.textContent(heading), expected.title);
    assert.equal(DomUtils.textContent(DomUtils.nextElementSibling(heading)), expected.subtitle);
  }
  assert.match(home, /Start your own prototype/);
  assert.equal(
    home.includes('https://github.com/t4sh/aceit-kit-starter/generate'),
    Boolean(site.templateUrl)
  );
  assert.doesNotMatch(home, /\{\{PROJECT_NAME\}\}/);
  assert.doesNotMatch(home, /undefined/);
});

test('Eleventy prefixes internal URLs for GitHub Pages project sites', () => {
  execFileSync('npm', ['run', 'build'], {
    cwd: process.cwd(),
    stdio: 'pipe',
    env: { ...process.env, ELEVENTY_PATH_PREFIX: '/atari-kit-starter' },
  });

  const home = readFileSync('out/index.html', 'utf8');
  const about = readFileSync('out/about/index.html', 'utf8');
  assert.match(home, /href="\/atari-kit-starter\/assets\/css\/tokens\.css\?v=[^"]+"/);
  assert.ok(
    (home.match(/href="\/atari-kit-starter\/about\/"/g) || []).length >= 3,
    'navigation, footer, and button macros should prefix internal links'
  );
  assert.match(about, /src="\/atari-kit-starter\/assets\/js\/theme-toggle\.js\?v=[^"]+"/);
});

test('section library lists every registered source and live example', () => {
  run('npm', ['run', 'build']);
  const gallery = parseDocument(readFileSync('out/sections/index.html', 'utf8'));
  const rows = DomUtils.getElementsByTagName('dt', gallery.children);
  const registry = require('../src/_data/sectionRegistry.json');
  assert.equal(rows.length, registry.sections.length);
  for (const entry of registry.sections) {
    const row = rows.find((node) => DomUtils.textContent(node).trim() === entry.name);
    assert.ok(row, entry.name);
    const details = DomUtils.textContent(DomUtils.nextElementSibling(row));
    assert.ok(details.includes(entry.source.replace('src/_includes/', '')));
    for (const key of Object.keys({ ...entry.required, ...entry.optional }))
      assert.ok(details.includes(key), key);
    if (entry.preview)
      assert.ok(
        DomUtils.getElementsByTagName('a', row.children)[0].attribs.href.endsWith(entry.preview)
      );
  }
});
