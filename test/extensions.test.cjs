const assert = require('node:assert/strict');
const { existsSync } = require('node:fs');
const test = require('node:test');
const { configuration, editor } = require('../scripts/cms.cjs');
const { componentAssets } = require('../scripts/component-assets.cjs');

test('editor configuration targets only installed source files and explicit backends', () => {
  assert.throws(() => configuration([]), /Usage/);
  assert.throws(() => configuration(['https://github.com/example/site']), /Usage/);
  assert.throws(() => configuration(['example/site', 'bad branch']), /Usage/);
  const demo = configuration(['--demo']);
  assert.deepEqual(demo.backend, { name: 'test-repo' });
  const github = configuration(['example/site', 'editor/drafts']);
  assert.deepEqual(github.backend, {
    name: 'github',
    repo: 'example/site',
    branch: 'editor/drafts',
  });
  assert.deepEqual(github.collections, demo.collections);
  for (const collection of demo.collections) {
    for (const file of collection.files || []) assert.ok(existsSync(file.file), file.file);
    if (collection.folder) {
      assert.ok(existsSync(collection.folder));
      assert.equal(collection.extension, 'md');
      assert.ok(collection.fields.some(({ name }) => name === 'body'));
    }
  }
  const html = editor({ ...github, app_title: '</script><b>hello</b>' });
  assert.ok(!html.includes('<b>hello</b>'));
  assert.match(html, /integrity="sha384-/);
});

test('component assets follow live elements and deduplicate repeated instances', () => {
  const element = '<section data-observe="reveal"></section><div data-filter-tools></div>';
  assert.deepEqual(
    componentAssets(`<template><template>${element}</template>${element}</template>`),
    []
  );
  assert.deepEqual(componentAssets(element.repeat(2)), ['observer', 'collection-filter']);
  assert.deepEqual(componentAssets('<!--' + element + '--><script>' + element + '</script>'), []);
});
