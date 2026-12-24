const assert = require('node:assert/strict');
const { execFileSync } = require('node:child_process');
const { readFileSync, rmSync, writeFileSync } = require('node:fs');
const test = require('node:test');

const env = {
  ...process.env,
  SITE_INDEXABLE: 'true',
  SITE_BASE_URL: 'https://example.com/starter',
  ELEVENTY_PATH_PREFIX: '/starter',
  COMMIT_SHA: 'artifact-contract',
};

function run(command, args, options = {}) {
  return execFileSync(command, args, { cwd: process.cwd(), stdio: 'pipe', env, ...options });
}

test('indexable build emits metadata, crawler files, and build identity', () => {
  run('npm', ['run', 'build:production']);
  run('npm', ['run', 'verify:build']);

  const home = readFileSync('out/index.html', 'utf8');
  const robots = readFileSync('out/robots.txt', 'utf8');
  const sitemap = readFileSync('out/sitemap.xml', 'utf8');
  assert.match(home, /<link rel="canonical" href="https:\/\/example\.com\/starter\/"/);
  assert.match(home, /<meta property="og:image"/);
  assert.match(home, /<meta name="twitter:card" content="summary_large_image"/);
  assert.match(home, /<script type="application\/ld\+json">/);
  assert.match(home, /<meta name="site-build-id" content="artifact-contract"/);
  assert.match(home, /--font-heading: var\(--font-sans\)/);
  assert.doesNotMatch(home, /View repository on GitHub/);
  assert.match(home, /\/starter\/assets\/fonts\/inter-latin-variable\.woff2/);
  assert.equal(
    readFileSync('out/assets/fonts/inter-latin-variable.woff2').subarray(0, 4).toString(),
    'wOF2'
  );
  assert.match(readFileSync('out/assets/licenses/inter-OFL.txt', 'utf8'), /SIL Open Font License/i);
  assert.match(robots, /Allow: \/\nSitemap: https:\/\/example\.com\/starter\/sitemap\.xml/);
  assert.match(sitemap, /<loc>https:\/\/example\.com\/starter\/about\/<\/loc>/);
  assert.match(sitemap, /<loc>https:\/\/example\.com\/starter\/examples\/fieldnotes\/<\/loc>/);
});

test('the public demo links to its repository and a self-contained HTML download', () => {
  run('npm', ['run', 'build'], {
    env: {
      ...env,
      SITE_BASE_URL: 'https://t4sh.github.io/aceit-kit-starter',
      ELEVENTY_PATH_PREFIX: '/aceit-kit-starter',
    },
  });

  const home = readFileSync('out/index.html', 'utf8');
  const gallery = readFileSync('out/sections/index.html', 'utf8');
  const download = readFileSync('out/assets/downloads/fieldnotes', 'utf8');
  assert.match(
    gallery,
    /href="\/aceit-kit-starter\/assets\/downloads\/fieldnotes"\s+download="fieldnotes\.html"/
  );
  const example = readFileSync('out/examples/fieldnotes/index.html', 'utf8');
  const isTemplate = Boolean(require('../src/_data/site.js').templateUrl);
  for (const html of [home, gallery, example]) {
    const repoLink =
      /href="https:\/\/github\.com\/t4sh\/aceit-kit-starter"[\s\S]*?title="View repository on GitHub"[^>]*>\s*<svg\b/;
    assert.equal(repoLink.test(html), isTemplate);
  }
  const heading = example.match(/<h1\b[^>]*>.*?<\/h1>/s);
  assert.ok(heading && download.includes(heading[0]));
  assert.match(download, /\.fieldnotes:has\(#style-ink:checked\)/);
  assert.doesNotMatch(download, /<link[^>]+rel="stylesheet"|<script[^>]+src=/i);
  assert.doesNotMatch(download, /inter-latin-variable\.woff2/);
  assert.match(home, /<svg class="hugeicon nav-icon theme-icon-sun"[^>]*aria-hidden="true"/);
  assert.doesNotMatch(home, /data-lucide|unpkg\.com/);
  const favicon = /<link rel="icon" href="data:image\/svg\+xml,([^"]+)"/;
  const iconSource = home.match(favicon)?.[1];
  assert.ok(iconSource);
  assert.match(decodeURIComponent(iconSource), /<svg[^>]+viewBox="0 0 32 32"[\s\S]*<path /);
  assert.equal(download.match(favicon)?.[1], iconSource);
  assert.match(readFileSync('out/assets/licenses/hugeicons-MIT.txt', 'utf8'), /MIT License/i);
});

test('build verification rejects missing page and asset links under a site prefix', () => {
  run('npm', ['run', 'build']);
  rmSync('out/assets/css/tokens.css');
  rmSync('out/about/index.html');
  assert.throws(
    () => run('npm', ['run', 'verify:build']),
    (error) => {
      const output = `${error.stdout || ''}${error.stderr || ''}`;
      return (
        output.includes('missing referenced asset') &&
        output.includes('missing referenced page /about/')
      );
    }
  );
});

test('OG verification rejects manifest drift', () => {
  run('npm', ['run', 'build']);
  const manifestPath = 'scripts/og-image-manifest.json';
  const original = readFileSync(manifestPath, 'utf8');
  const manifest = JSON.parse(original);
  manifest['/'].hash = 'stale';
  writeFileSync(manifestPath, `${JSON.stringify(manifest, null, 2)}\n`);
  try {
    assert.throws(
      () => run('node', ['scripts/check-og-images.mjs']),
      (error) => `${error.stdout || ''}${error.stderr || ''}`.includes('stale manifest')
    );
  } finally {
    writeFileSync(manifestPath, original);
  }
});
