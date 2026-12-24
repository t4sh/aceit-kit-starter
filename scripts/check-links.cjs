const { readFileSync, readdirSync } = require('node:fs');
const { join, relative, sep } = require('node:path');
const { Parser } = require('htmlparser2');

function parsePage(file) {
  const anchors = new Set();
  const links = [];
  let templates = 0;
  const parser = new Parser({
    onopentag(tag, attrs) {
      if (tag === 'template') templates++;
      if (templates) return;
      if (attrs.id) anchors.add(attrs.id);
      if (tag === 'a' && attrs.name) anchors.add(attrs.name);
      for (const url of [attrs.href, attrs.src]) {
        if (url && url !== '#' && !/^(?:[a-z][\w+.-]*:|\/\/)/i.test(url))
          links.push({ url, navigation: tag === 'a' || tag === 'area' });
      }
    },
    onclosetag(tag) {
      if (tag === 'template') templates--;
    },
  });
  parser.end(readFileSync(file, 'utf8'));
  return { anchors, links };
}

function checkLinks(root, { prefix = '', portable = false } = {}) {
  const files = new Set(
    readdirSync(root, { recursive: true, withFileTypes: true })
      .filter((entry) => entry.isFile())
      .map((entry) => relative(root, join(entry.parentPath, entry.name)).split(sep).join('/'))
  );
  const pages = new Map();
  for (const file of files) {
    if (file.endsWith('.html')) pages.set(file, parsePage(join(root, file)));
  }
  const problems = new Set();
  if (!pages.has('index.html')) problems.add('Missing index.html');
  const edges = new Map();
  const base = new URL('https://site.invalid/');
  const mount = portable ? '/offline/' : prefix ? '/' + prefix + '/' : '/';
  for (const [file, page] of pages) {
    const destinations = new Set();
    edges.set(file, destinations);
    const current = new URL(mount + file, base);
    for (const { url, navigation } of page.links) {
      if (portable && url.startsWith('/')) {
        problems.add(file + ': absolute path in offline output ' + url);
        continue;
      }
      let path, fragment, rawFragment;
      try {
        const target = new URL(url, current);
        if (target.origin !== base.origin) continue;
        path = decodeURIComponent(target.pathname);
        // Browsers try the literal fragment first, then its percent-decoded form.
        rawFragment = target.hash.slice(1);
        fragment = decodeURIComponent(rawFragment);
      } catch {
        problems.add(file + ': invalid URL ' + url);
        continue;
      }
      if (prefix && path + '/' === mount) path = mount;
      if (!path.startsWith(mount)) {
        problems.add(file + ': outside site prefix ' + url);
        continue;
      }
      let dest = path.slice(mount.length);
      if (
        path.endsWith('/') ||
        (!portable && files.has(dest + '/index.html') && !files.has(dest))
      ) {
        dest = join(dest, 'index.html').split(sep).join('/');
      }
      if (!files.has(dest)) {
        const kind = dest.startsWith('assets/') ? 'asset' : 'page';
        problems.add(file + ': missing referenced ' + kind + ' /' + path.slice(mount.length));
      } else if (pages.has(dest)) {
        if (navigation) destinations.add(dest);
        if (
          fragment &&
          fragment.toLowerCase() !== 'top' &&
          !pages.get(dest).anchors.has(rawFragment) &&
          !pages.get(dest).anchors.has(fragment)
        )
          problems.add(file + ': missing anchor ' + url);
      }
    }
  }
  // Self-links and isolated groups do not make a page reachable from home.
  const reachable = new Set(['index.html']);
  for (const file of reachable) {
    for (const dest of edges.get(file) || []) reachable.add(dest);
  }
  for (const file of pages.keys()) {
    if (!reachable.has(file) && file !== '404.html') problems.add('Unreachable: ' + file);
  }
  return [...problems];
}
module.exports = { checkLinks };
