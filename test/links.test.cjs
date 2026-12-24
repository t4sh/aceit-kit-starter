const assert = require('node:assert/strict');
const { mkdtempSync, mkdirSync, rmSync, writeFileSync } = require('node:fs');
const { tmpdir } = require('node:os');
const { join } = require('node:path');
const test = require('node:test');
const { checkLinks } = require('../scripts/check-links.cjs');

test('link checks resolve encoded anchors and detect disconnected pages', (t) => {
  const root = mkdtempSync(join(tmpdir(), 'aceit-links-'));
  t.after(() => rmSync(root, { recursive: true, force: true }));
  mkdirSync(join(root, 'guide'));
  writeFileSync(join(root, 'index.html'), '<a href="guide/?lang=en#caf%C3%A9">Guide</a>');
  writeFileSync(join(root, 'guide/index.html'), '<h1 id="café">Café</h1><a href="../">Home</a>');
  assert.deepEqual(checkLinks(root), []);
  writeFileSync(join(root, 'guide/index.html'), '<h1 id="caf%C3%A9">Café</h1>');
  assert.deepEqual(checkLinks(root), []);

  writeFileSync(join(root, 'left.html'), '<a href="right.html">Right</a>');
  writeFileSync(join(root, 'right.html'), '<a href="left.html">Left</a>');
  writeFileSync(
    join(root, 'guide/index.html'),
    '<a href="#missing">Broken</a><img src="lost.png">'
  );
  const errors = checkLinks(root).join('\n');
  assert.match(errors, /missing anchor guide\/\?lang=en#caf%C3%A9/);
  assert.match(errors, /missing anchor #missing/);
  assert.match(errors, /lost.png/);
  assert.match(errors, /Unreachable: left.html/);
  assert.match(errors, /Unreachable: right.html/);
});
