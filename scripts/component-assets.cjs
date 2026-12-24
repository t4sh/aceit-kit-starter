const { Parser } = require('htmlparser2');

// Match rendered elements, including nested includes. Examples in code blocks and
// script strings must not cause downloads. Each dependency appears at most once.
function componentAssets(html) {
  const assets = new Set();
  let templates = 0;
  const parser = new Parser({
    onclosetag(tag) {
      if (tag === 'template') templates--;
    },
    onopentag(tag, attrs) {
      if (tag === 'template') templates++;
      if (templates) return;
      if (Object.hasOwn(attrs, 'data-observe')) assets.add('observer');
      if (Object.hasOwn(attrs, 'data-filter-tools')) assets.add('collection-filter');
    },
  });
  parser.end(String(html));
  return [...assets];
}
module.exports = { componentAssets };
