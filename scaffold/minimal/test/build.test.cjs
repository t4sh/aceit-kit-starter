const assert = require('node:assert/strict');
const { execFileSync } = require('node:child_process');
const { readFileSync } = require('node:fs');
const test = require('node:test');
const { checkLinks } = require('../scripts/check-links.cjs');

test('public builds work under a path prefix', () => {
  const env = {
    ...process.env,
    SITE_INDEXABLE: 'true',
    SITE_BASE_URL: 'https://example.org/project',
    ELEVENTY_PATH_PREFIX: '/project',
  };
  for (const task of ['build:production', 'verify:build']) {
    execFileSync('npm', ['run', task], { env });
  }
  assert.match(readFileSync('out/index.html', 'utf8'), /href="\/project\/assets\/css\/tokens.css/);
});

test('flat and single-file builds include the homepage', () => {
  execFileSync('npm', ['run', 'build:production'], {
    env: { ...process.env, SITE_NAME: 'River & Oak' },
  });
  execFileSync('npm', ['run', 'build:inline']);
  assert.deepEqual(checkLinks('out-standalone', { portable: true }), []);
  const spa = readFileSync('out-spa/app.html', 'utf8');
  assert.match(spa, /data-title="[^"]*River &amp; Oak"/);
  for (const file of ['out-standalone/index.html', 'out-spa/app.html']) {
    assert.match(readFileSync(file, 'utf8'), /<h1\b/);
  }
});
