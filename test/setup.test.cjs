const assert = require('node:assert/strict');
const { execFileSync } = require('node:child_process');
const {
  existsSync,
  mkdirSync,
  mkdtempSync,
  readFileSync,
  rmSync,
  symlinkSync,
  writeFileSync,
} = require('node:fs');
const { tmpdir } = require('node:os');
const { join, resolve } = require('node:path');
const test = require('node:test');

test('setup isolates examples, builds a minimal site and refuses to overwrite a project', (t) => {
  const root = mkdtempSync(join(tmpdir(), 'aceit-setup-'));
  t.after(() => rmSync(root, { recursive: true, force: true }));
  const name = 'River & Oak';
  const setup = (flag, path) =>
    execFileSync('bash', ['setup.sh', name, flag, path], { stdio: 'pipe' });
  assert.throws(() => setup('--typo', join(root, 'invalid')), /Usage/);
  assert.ok(!existsSync(join(root, 'invalid')));
  for (const mode of ['minimal', 'showcase']) {
    const project = join(root, mode);
    const read = (file) => readFileSync(join(project, file), 'utf8');
    setup('--' + mode, project);
    assert.throws(() => setup('--showcase', project), /EEXIST/);
    assert.equal(JSON.parse(read('package.json')).aceitMode, mode);
    assert.equal(JSON.parse(read('package-lock.json')).packages[''].name, 'river-oak');
    for (const path of [
      'src/pages/examples/fieldnotes/index.njk',
      'src/pages/sections/index.njk',
      'src/pages/about.njk',
      'src/_includes/examples/fieldnotes-map.njk',
      'src/assets/images/og/examples/fieldnotes.png',
    ]) {
      assert.equal(existsSync(join(project, path)), mode === 'showcase', path);
    }
    assert.ok(existsSync(join(project, 'docs/agents/troubleshooting.md')));
    assert.ok(!existsSync(join(project, 'out')));
    assert.ok(!existsSync(join(project, 'node_modules')));
    execFileSync(process.execPath, ['scripts/sections.cjs'], { cwd: project });
    if (mode === 'minimal') {
      symlinkSync(resolve('node_modules'), join(project, 'node_modules'), 'junction');
      execFileSync(process.execPath, ['./node_modules/@11ty/eleventy/cmd.cjs', '--quiet'], {
        cwd: project,
        env: { ...process.env, SITE_NAME: '', SITE_INDEXABLE: 'false', TAILWIND_MODE: '' },
      });
      assert.ok(read('out/index.html').includes('River &amp; Oak'));
      assert.ok(existsSync(join(project, 'src/_includes/sections/hero/hero-02.njk')));
      assert.ok(read('src/assets/js/page-lifecycle.js').includes('river-oak:page-loaded'));
      assert.equal(JSON.parse(read('src/_data/sections.json')).hero.title, name);
      assert.ok(!existsSync(join(project, 'out/assets/downloads/fieldnotes')));
      assert.ok(!read('out/index.html').includes('/examples/fieldnotes/'));

      const add = (kind) =>
        execFileSync(process.execPath, ['scripts/add-collection.cjs', kind], {
          cwd: project,
          stdio: 'pipe',
        });
      assert.throws(() => add('../bad'), /Choose a collection/);
      for (const kind of ['posts', 'projects', 'team', 'products', 'testimonials', 'releases'])
        add(kind);
      execFileSync(process.execPath, ['scripts/cms.cjs', '--demo'], { cwd: project });
      const admin = read('out-cms/admin/index.html');
      for (const kind of ['posts', 'projects', 'team', 'products', 'testimonials', 'releases']) {
        assert.ok(admin.includes('"folder": "src/pages/' + kind + '"'), kind);
      }
      assert.ok(!existsSync(join(project, 'out/admin')));
      assert.ok(!read('out/index.html').includes('@sveltia/cms'));
      const uploads = join(project, 'src/assets/images/uploads');
      mkdirSync(uploads, { recursive: true });
      writeFileSync(join(uploads, 'trail map.svg'), '<svg xmlns="http://www.w3.org/2000/svg"/>');
      const post = join(project, 'src/pages/posts/field-test.md');
      writeFileSync(
        post,
        `---
title: Trail test
description: Walking the north bank
author: Amina
date: "2026-06-24"
---
A second route with **two bridges**. [Home](/posts/)
![Trail map](/assets/images/uploads/trail%20map.svg)

~~~
route:
    north

    east
~~~
`
      );
      assert.throws(() => add('posts'), /already exists/);
      execFileSync(process.execPath, ['./node_modules/@11ty/eleventy/cmd.cjs', '--quiet'], {
        cwd: project,
        env: { ...process.env, ELEVENTY_PATH_PREFIX: '/kit' },
      });
      const listing = read('out/posts/index.html');
      assert.ok(
        listing.includes('Trail test') &&
          listing.indexOf('Trail test') < listing.indexOf('Mapping a trail')
      );
      assert.ok(listing.includes('/kit/assets/js/collection-filter.js'));
      assert.ok(!read('out/index.html').includes('collection-filter.js'));
      assert.ok(!listing.includes('River walk'));
      const detail = read('out/posts/field-test/index.html');
      assert.ok(detail.includes('<strong>two bridges</strong>'));
      assert.ok(detail.includes('Amina · 24 June 2026'));
      execFileSync(process.execPath, ['scripts/inline-build.mjs', '--spa'], { cwd: project });
      const spa = read('out-spa/app.html');
      assert.ok(spa.includes('route:\n    north\n\n    east'), 'Preserve code indentation');
      assert.ok(spa.includes('<img src="data:image/svg+xml;base64,'), 'Bundle uploaded images');
      assert.ok(!spa.includes('trail%20map.svg'));
      assert.ok(spa.includes('href="/posts/field-test/"'));
      execFileSync(process.execPath, ['scripts/inline-build.mjs'], { cwd: project });
      assert.ok(read('out-standalone/posts.html').includes('href="posts-field-test.html"'));
      assert.ok(detail.includes('href="/kit/posts/">Home</a>'));
      assert.ok(listing.includes('href="/kit/posts/field-test/"'));
      assert.ok(listing.includes('data-entry-list'));
      assert.ok(read('out/index.html').includes('href="/kit/posts/"'));
      const validPost = read('src/pages/posts/field-test.md');
      writeFileSync(post, validPost.replace('"2026-06-24"', '2026-02-29'));
      assert.throws(
        () =>
          execFileSync(process.execPath, ['./node_modules/@11ty/eleventy/cmd.cjs', '--quiet'], {
            cwd: project,
            stdio: 'pipe',
          }),
        (error) => {
          const log = String(error.stdout) + String(error.stderr);
          return log.includes('field-test.md') && /2026-02-29|date must/.test(log);
        },
        'An invalid unquoted date must not roll over into March'
      );
      writeFileSync(post, validPost);
      writeFileSync(
        join(project, 'src/pages/invalid.njk'),
        `{% from "macros/section.njk" import renderSection with context %}
{{ renderSection("hero", "02", { title: "Missing subtitle" }) }}`
      );
      assert.throws(
        () =>
          execFileSync(process.execPath, ['./node_modules/@11ty/eleventy/cmd.cjs', '--quiet'], {
            cwd: project,
            stdio: 'pipe',
          }),
        (error) => (String(error.stdout) + String(error.stderr)).includes('hero-02.subtitle')
      );
      writeFileSync(join(project, 'docs/agents/sections.md'), 'stale');
      assert.throws(
        () =>
          execFileSync(process.execPath, ['scripts/sections.cjs'], { cwd: project, stdio: 'pipe' }),
        /Stale .*sections.md/
      );
    }
  }
});
