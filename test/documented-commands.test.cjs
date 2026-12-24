const assert = require('node:assert/strict');
const { readFileSync } = require('node:fs');
const test = require('node:test');
const { scripts, aceitMode } = require('../package.json');

test('documented npm commands exist in package.json', () => {
  for (const file of [
    'README.md',
    'AGENTS.md',
    'docs/agents/troubleshooting.md',
    'docs/agents/extensions.md',
    'docs/agents/collections.md',
    'docs/agents/sections.md',
    ...(aceitMode === 'minimal' ? [] : ['docs/production-extensions.md']),
  ]) {
    const doc = readFileSync(file, 'utf8');
    for (const match of doc.matchAll(/\bnpm\s+(?:run\s+([\w:.-]+)|(test)\b)/g)) {
      const name = match[1] || match[2];
      assert.ok(Object.hasOwn(scripts, name), `${file}: missing npm script "${name}"`);
    }
  }
});
