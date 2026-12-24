const assert = require('node:assert/strict');
const test = require('node:test');
const { entries } = require('../scripts/collections.cjs');

function release(version, date) {
  return {
    inputPath: 'release.md',
    data: { collectionKind: 'releases', title: 'Update', description: 'A change', version, date },
  };
}

test('collection fields and calendar dates fail with the source path', () => {
  for (const date of [undefined, '2026-02-29', '2026-5-1']) {
    assert.throws(() => entries([release('1.0.1', date)]), /release.md: date/);
  }
  assert.throws(() => entries([release('v1', '2026-05-01')]), /release.md: version/);
  const item = release('1.0.1', '2026-05-01');
  assert.throws(() => entries([item, item]), /duplicate version 1.0.1/);
  item.data.collectionKind = 'posts';
  assert.throws(() => entries([item]), /release.md: author/);
});

test('releases sort by UTC date, then numeric version, without using file timestamps', () => {
  const records = entries([
    release('1.0.2', '2026-04-01'),
    release('1.0.10', new Date('2026-04-01T00:00:00Z')),
    release('1.1.0', '2026-05-01'),
  ]);
  assert.deepEqual(
    records.map(({ item }) => item.data.version),
    ['1.1.0', '1.0.10', '1.0.2']
  );
  assert.equal(records[1].dateLabel, '1 April 2026');
});
