#!/usr/bin/env node
/**
 * inline-build.mjs
 *
 * Reads HTML from /out (11ty output), inlines CSS/JS/images, then writes:
 *   /out-standalone/  — flat sibling .html files (browsable via file://)
 *   /out-spa/         — single app.html with hash routing
 *
 * Usage:
 *   node scripts/inline-build.mjs               # standalone pages
 *   node scripts/inline-build.mjs --spa          # combined SPA
 *
 * Adapted from atari-kit's inline-build.mjs for starter.
 */

import { readFileSync, writeFileSync, mkdirSync, existsSync, readdirSync, statSync } from 'fs';
import { join, dirname, resolve, relative, extname } from 'path';
import { fileURLToPath, pathToFileURL } from 'url';
import { gzipSync } from 'zlib';

const __dirname = dirname(fileURLToPath(import.meta.url));
const ROOT = resolve(__dirname, '..');
const OUT_DIR = join(ROOT, 'out');
const SRC_DIR = join(ROOT, 'src');
const STANDALONE_DIR = join(ROOT, 'out-standalone');
const SPA_DIR = join(ROOT, 'out-spa');
const FIELDNOTES_DOWNLOAD = 'assets/downloads/fieldnotes';
const SPA_MODE = process.argv.includes('--spa');
const SKIP_FRESHNESS = process.argv.includes('--no-freshness-check');

// -- File system adapter -----------------------------------------------------
// Keep disk effects behind one seam so HTML transform logic can stay local and
// future tests can swap this adapter without rewriting the build module.
const disk = {
  exists: existsSync,
  list: readdirSync,
  stat: statSync,
  mkdir(dir) {
    mkdirSync(dir, { recursive: true });
  },
  readText(filePath) {
    return readFileSync(filePath, 'utf-8');
  },
  readBuffer: readFileSync,
  writeText(filePath, content) {
    writeFileSync(filePath, content, 'utf-8');
  },
  writeBuffer: writeFileSync,
};

// -- Helpers ----------------------------------------------------------------

function ensureDir(dir) {
  if (!disk.exists(dir)) disk.mkdir(dir);
}

function findFiles(dir, ext, files = []) {
  if (!disk.exists(dir)) return files;
  for (const entry of disk.list(dir)) {
    const full = join(dir, entry);
    if (disk.stat(full).isDirectory()) {
      findFiles(full, ext, files);
    } else if (full.endsWith(ext)) {
      files.push(full);
    }
  }
  return files;
}

/**
 * Prerequisite + freshness guard.
 *
 * Fails loudly if `out/` is missing or empty — the downstream inline builds
 * cannot run until 11ty has produced HTML. Also warns if any source file
 * under `src/` has a newer mtime than `out/index.html`, which almost always
 * means someone forgot to re-run `npm run build` after editing templates.
 *
 * The staleness check is advisory (warning, not error) so that fast iteration
 * on inline-build.mjs itself doesn't constantly trip it. Pass
 * --no-freshness-check to silence the warning entirely.
 */
function assertOutIsReady(label) {
  if (!disk.exists(OUT_DIR)) {
    console.error(
      `\n[${label}] /out does not exist.\n` +
        `  Run "npm run build" first, or use "npm run build:all" to do both steps.\n`
    );
    process.exit(1);
  }

  const indexPath = join(OUT_DIR, 'index.html');
  if (!disk.exists(indexPath)) {
    console.error(
      `\n[${label}] /out exists but has no index.html.\n` +
        `  11ty build appears incomplete. Re-run "npm run build".\n`
    );
    process.exit(1);
  }

  if (SKIP_FRESHNESS) return;

  const outMtime = disk.stat(indexPath).mtimeMs;
  let newestSrcMtime = 0;
  let newestSrcFile = '';

  function walk(dir) {
    if (!disk.exists(dir)) return;
    for (const entry of disk.list(dir)) {
      const full = join(dir, entry);
      const st = disk.stat(full);
      if (st.isDirectory()) {
        walk(full);
      } else if (st.mtimeMs > newestSrcMtime) {
        newestSrcMtime = st.mtimeMs;
        newestSrcFile = relative(ROOT, full);
      }
    }
  }
  walk(SRC_DIR);

  if (newestSrcMtime > outMtime) {
    const lagSec = ((newestSrcMtime - outMtime) / 1000).toFixed(0);
    console.warn(
      `\n[${label}] /out/index.html is older than the newest source file.\n` +
        `  Newest source: ${newestSrcFile} (${lagSec}s newer than /out)\n` +
        `  /out may be stale. Run "npm run build" before "npm run build:inline"\n` +
        `  (or use "npm run build:all" to do both). Proceeding anyway.\n`
    );
  }
}

function readFileOrEmpty(filePath) {
  try {
    return disk.readText(filePath);
  } catch {
    return '';
  }
}

function fileToBase64DataUri(filePath) {
  try {
    const buf = disk.readBuffer(filePath);
    const ext = extname(filePath).slice(1).toLowerCase();
    const mimeMap = {
      png: 'image/png',
      jpg: 'image/jpeg',
      jpeg: 'image/jpeg',
      gif: 'image/gif',
      svg: 'image/svg+xml',
      webp: 'image/webp',
      avif: 'image/avif',
      ico: 'image/x-icon',
      woff2: 'font/woff2',
      woff: 'font/woff',
    };
    const mime = mimeMap[ext] || 'application/octet-stream';
    return `data:${mime};base64,${buf.toString('base64')}`;
  } catch {
    return '';
  }
}

// -- Flatten helpers --------------------------------------------------------

function flattenPath(relPath) {
  relPath = relPath.replace(/\\/g, '/');
  if (relPath === 'index.html') return 'index.html';
  if (relPath.endsWith('/index.html')) {
    const dir = relPath.slice(0, -'/index.html'.length);
    return dir.replace(/\//g, '-') + '.html';
  }
  return relPath.replace(/\//g, '-');
}

function urlToFlat(url) {
  const [, pathname, suffix] = url.match(/^([^?#]*)(.*)$/s);
  url = pathname;
  let path = url.startsWith('/') ? url.slice(1) : url;
  if (path.endsWith('/')) path = path.slice(0, -1);
  if (!path) return 'index.html' + suffix;
  return path.replace(/\//g, '-') + '.html' + suffix;
}

function rewriteLinksToFlat(html) {
  html = html.replace(/((?:href|src)=["'])\/assets\//gi, '$1assets/');
  html = html.replace(
    /href="(\/(?!\/|assets\/)[^"]*?)"/gi,
    (_match, url) => `href="${urlToFlat(url)}"`
  );
  html = html.replace(
    /href='(\/(?!\/|assets\/)[^']*?)'/gi,
    (_match, url) => `href='${urlToFlat(url)}'`
  );
  return html;
}

function copyDirSync(src, dest) {
  if (!disk.exists(src)) return;
  ensureDir(dest);
  for (const entry of disk.list(src)) {
    const srcPath = join(src, entry);
    const destPath = join(dest, entry);
    if (disk.stat(srcPath).isDirectory()) {
      copyDirSync(srcPath, destPath);
    } else {
      disk.writeBuffer(destPath, disk.readBuffer(srcPath));
    }
  }
}

// -- Inline CSS/JS/Images ---------------------------------------------------

function resolveAssetPath(value, htmlDir, outputDir = OUT_DIR) {
  const clean = value.split('?')[0].split('#')[0];
  const assetIndex = clean.indexOf('/assets/');
  if (assetIndex !== -1) return join(outputDir, clean.slice(assetIndex + 1));
  return clean.startsWith('/') ? join(outputDir, clean) : join(htmlDir, clean);
}

function inlineCSS(html, htmlDir, outputDir) {
  // Match any <link ...> tag, then pick out rel/href from the attrs so the
  // order doesn't matter (<link rel=".." href=".."> vs <link href=".." rel="..">).
  return html.replace(/<link\s+([^>]*?)\/?>/gi, (match, attrs) => {
    if (!/\brel\s*=\s*["']stylesheet["']/i.test(attrs)) return match;
    const hrefMatch = attrs.match(/\bhref\s*=\s*["']([^"']+)["']/i);
    if (!hrefMatch) return match;
    const href = hrefMatch[1];
    if (href.startsWith('http://') || href.startsWith('https://')) return match;
    const cssPath = resolveAssetPath(href, htmlDir, outputDir);
    const css = readFileOrEmpty(cssPath);
    if (!css) {
      console.warn(`  [inline] missing CSS: ${href} (kept as external <link>)`);
      return match;
    }
    return `<style>/* inlined: ${href} */\n${css}\n</style>`;
  });
}

// The SPA uses the home shell, but later routes may need additional scripts.
const spaComponents = new Map();

function inlineJS(html, htmlDir) {
  return html.replace(/<script\s+[^>]*src=["']([^"']+)["'][^>]*><\/script>/gi, (match, src) => {
    if (src.startsWith('http://') || src.startsWith('https://')) return match;
    const jsPath = resolveAssetPath(src, htmlDir);
    const js = readFileOrEmpty(jsPath);
    if (!js) {
      console.warn(`  [inline] missing JS: ${src} (kept as external <script>)`);
      return match;
    }
    const inline = `<script>/* inlined: ${src} */\n${js}\n</script>`;
    if (SPA_MODE && match.includes('data-component=')) {
      spaComponents.set(src, inline);
      return '';
    }
    return inline;
  });
}

function inlineImages(html, htmlDir) {
  return html.replace(/(<img\s+[^>]*src=["'])([^"']+)(["'][^>]*>)/gi, (match, pre, src, post) => {
    if (/^(?:[a-z][\w+.-]*:|\/\/)/i.test(src)) return match;
    // Markdown encodes spaces and non-ASCII filenames in local upload URLs.
    let imgPath;
    try {
      const path = decodeURIComponent(src.split(/[?#]/, 1)[0]);
      imgPath = resolveAssetPath(path, htmlDir);
    } catch {
      return match;
    }
    if (relative(OUT_DIR, imgPath).startsWith('..')) return match;
    const dataUri = fileToBase64DataUri(imgPath);
    if (!dataUri) {
      console.warn(`  [inline] missing image: ${src} (kept as external <img>)`);
      return match;
    }
    return `${pre}${dataUri}${post}`;
  });
}

function minifyHTML(html) {
  const parts = [];
  // Protect whitespace-sensitive regions. <pre> and <textarea> preserve
  // literal whitespace per HTML spec; collapsing it silently corrupts
  // code samples, comment drafts, etc.
  const re =
    /(<script[\s\S]*?<\/script>|<style[\s\S]*?<\/style>|<pre[\s\S]*?<\/pre>|<textarea[\s\S]*?<\/textarea>)/gi;
  let lastIndex = 0;
  let match;
  while ((match = re.exec(html)) !== null) {
    parts.push({ type: 'html', content: html.slice(lastIndex, match.index) });
    parts.push({ type: 'protected', content: match[0] });
    lastIndex = re.lastIndex;
  }
  parts.push({ type: 'html', content: html.slice(lastIndex) });
  return parts
    .map((p) => {
      if (p.type === 'protected') return p.content;
      return p.content
        .replace(/<!--(?!\[if)[\s\S]*?-->/g, '')
        .replace(/>\s{2,}</g, '> <')
        .replace(/\s{2,}/g, ' ')
        .replace(/\n\s*\n/g, '\n');
    })
    .join('');
}

// Exports can run in a separate shell from the prefixed site build.
function readExportPage(filePath) {
  const html = disk.readText(filePath);
  const prefix = html.match(/<meta name="site-path-prefix" content="([^"]+)"/)?.[1];
  if (!prefix) return html;
  return html.replace(/(\s(?:href|src)=["'])(\/[^"']*)/gi, (match, attr, url) =>
    url.startsWith(prefix + '/') ? attr + url.slice(prefix.length) : match
  );
}

function processFile(filePath) {
  let html = readExportPage(filePath);
  const htmlDir = dirname(filePath);
  html = inlineCSS(html, htmlDir);
  html = html.replace(
    /url\("((?:\/[^/"?#]+)*\/assets\/fonts\/inter-latin-variable\.woff2)"\)/g,
    (match, href) => {
      const dataUri = fileToBase64DataUri(resolveAssetPath(href, htmlDir));
      if (!dataUri) throw new Error('Missing Inter font for HTML export. Rebuild /out first.');
      return 'url("' + dataUri + '")';
    }
  );
  html = inlineJS(html, htmlDir);
  html = inlineImages(html, htmlDir);
  return html;
}

export function writeFieldnotesDownload(outputDir, filePath) {
  const html = inlineCSS(disk.readText(filePath), dirname(filePath), outputDir);
  if (/<link\b[^>]*rel=["']stylesheet["']/i.test(html)) {
    throw new Error('Fieldnotes download still references an external stylesheet.');
  }
  const download = join(outputDir, FIELDNOTES_DOWNLOAD);
  ensureDir(dirname(download));
  // The download attribute supplies the .html filename. Keep this payload out
  // of the page walks used for SPA routes, canonical checks, and share cards.
  disk.writeText(download, html);
}

// -- Standalone build -------------------------------------------------------

function buildStandalone() {
  assertOutIsReady('build:standalone');

  console.log('Building flat standalone pages -> /out-standalone/');
  ensureDir(STANDALONE_DIR);

  const htmlFiles = findFiles(OUT_DIR, '.html');
  if (htmlFiles.length === 0) {
    console.error('No HTML files found in /out. Run "npm run build" first.');
    process.exit(1);
  }

  const assetsSrc = join(OUT_DIR, 'assets');
  const assetsDest = join(STANDALONE_DIR, 'assets');
  if (disk.exists(assetsSrc)) {
    copyDirSync(assetsSrc, assetsDest);
    console.log('  assets/ copied');
  }

  for (const file of htmlFiles) {
    const relPath = relative(OUT_DIR, file).replace(/\\/g, '/');
    if (relPath.startsWith('assets/')) continue;

    const flatName = flattenPath(relPath);
    let html = processFile(file);
    html = rewriteLinksToFlat(html);

    disk.writeText(join(STANDALONE_DIR, flatName), html);
    console.log(`  ${relPath} -> ${flatName}`);
  }

  console.log('\nStandalone files written to /out-standalone/');
}

// -- SPA build --------------------------------------------------------------

function slugify(route) {
  return route.replace(/^\//, '').replace(/\/$/g, '').replace(/\//g, '-') || 'home';
}

// The title already contains HTML entities. Preserve them when moving it to data-title.
function titleAttribute(str) {
  return str.replace(/"/g, '&quot;').replace(/</g, '&lt;').replace(/>/g, '&gt;');
}

function buildSPA() {
  assertOutIsReady('build:spa');

  console.log('Building SPA -> /out-spa/app.html');
  ensureDir(SPA_DIR);

  const htmlFiles = findFiles(OUT_DIR, '.html');
  if (htmlFiles.length === 0) {
    console.error('No HTML files found in /out. Run "npm run build" first.');
    process.exit(1);
  }

  // Use homepage as the shell
  const homepagePath = join(OUT_DIR, 'index.html');
  if (!disk.exists(homepagePath)) {
    console.error('No index.html found in /out.');
    process.exit(1);
  }

  const homeHTML = processFile(homepagePath);
  const headMatch = homeHTML.match(/<head>([\s\S]*?)<\/head>/i);
  const headContent = headMatch ? headMatch[1] : '';

  const bodyMatch = homeHTML.match(/<body([^>]*)>([\s\S]*)<\/body>/i);
  const bodyAttrs = bodyMatch ? bodyMatch[1] : '';
  const bodyContent = bodyMatch ? bodyMatch[2] : '';

  const mainOpenMatch = bodyContent.match(/<main\s+id=["']main-content["'][^>]*>/i);
  const mainCloseIdx = bodyContent.lastIndexOf('</main>');

  let shellBefore = '';
  let shellAfter = '';

  if (mainOpenMatch && mainCloseIdx !== -1) {
    const mainOpenIdx = bodyContent.indexOf(mainOpenMatch[0]);
    shellBefore = bodyContent.substring(0, mainOpenIdx);
    shellAfter = bodyContent.substring(mainCloseIdx + '</main>'.length);
  }

  // Extract pages
  const pages = [];
  for (const file of htmlFiles) {
    const relPath = relative(OUT_DIR, file)
      .replace(/index\.html$/, '')
      .replace(/\.html$/, '')
      .replace(/\\/g, '/');
    const route = '/' + relPath;

    let html = readExportPage(file);
    html = inlineJS(html, dirname(file));

    const mainMatch = html.match(/<main[^>]*>([\s\S]*?)<\/main>/i);
    if (!mainMatch) continue;

    const titleMatch = html.match(/<title>([^<]*)<\/title>/i);
    const title = titleMatch ? titleMatch[1] : relPath || 'Home';

    pages.push({
      route: route || '/',
      title,
      content: minifyHTML(inlineImages(mainMatch[1], dirname(file))),
    });
  }

  console.log(`  Found ${pages.length} pages to bundle.`);

  // Convert internal links to hash routes
  function convertLinksToHash(html) {
    html = html.replace(/href="(\/[^"#]*?)"/g, (_m, path) => `href="#${path}"`);
    html = html.replace(/href='(\/[^'#]*?)'/g, (_m, path) => `href='#${path}'`);
    return html;
  }

  const shellBeforeHash = convertLinksToHash(shellBefore);
  const shellAfterHash = convertLinksToHash(shellAfter);
  const fieldnotesDownload = fileToBase64DataUri(join(OUT_DIR, FIELDNOTES_DOWNLOAD));

  // Build the SPA HTML
  let spaHTML = `<!DOCTYPE html>
<html lang="en">
<head>
${headContent}
<style>
  .spa-page { display: none; }
  .spa-page.is-active { display: block; }
</style>
</head>
<body${bodyAttrs}>
<script>window.PageLifecycleMode = 'spa';</script>
${shellBeforeHash}
  <main id="main-content" tabindex="-1"></main>
${shellAfterHash}
${[...spaComponents.values()].join('\n')}

`;

  for (const p of pages) {
    spaHTML += `  <template id="page-${slugify(p.route)}" data-route="${p.route}" data-title="${titleAttribute(p.title)}">${p.content}</template>\n`;
  }

  spaHTML += `
<script>
(function () {
  'use strict';

  var lifecycle = window.PageLifecycle;
  var fieldnotesFile = ${JSON.stringify(fieldnotesDownload)};
  var templates = document.querySelectorAll('template[data-route]');
  var routeMap = {};
  templates.forEach(function (t) {
    routeMap[t.getAttribute('data-route')] = t;
  });

  function sanitize(html) {
    return lifecycle ? lifecycle.sanitizeHTML(html) : html;
  }

  function dispatchBeforePageUnload(url) {
    if (lifecycle) lifecycle.dispatchBeforePageUnload({ url: url });
  }

  function dispatchPageLoaded(url) {
    if (lifecycle) lifecycle.dispatchPageLoaded({ url: url });
  }

  function navigate() {
    var parts = window.location.hash.slice(1).split('#', 2);
    var hash = parts[0].split('?')[0] || '/';
    var tpl = routeMap[hash] || routeMap['/'];

    if (!tpl) return;

    dispatchBeforePageUnload(hash);

    var main = document.getElementById('main-content');
    main.innerHTML = sanitize(tpl.innerHTML);

    document.title = tpl.getAttribute('data-title') || '{{project-name}}';
    dispatchPageLoaded(hash);
    var target = parts[1] && document.getElementById(parts[1]);
    if (target) target.scrollIntoView();
    else window.scrollTo(0, 0);
  }

  window.addEventListener('hashchange', navigate);

  // Convert remaining internal links to hash on click
  document.addEventListener('click', function (e) {
    var link = e.target.closest('a[href]');
    if (!link) return;
    var href = link.getAttribute('href');
    if (fieldnotesFile && href === '/${FIELDNOTES_DOWNLOAD}' && link.hasAttribute('download')) {
      link.href = fieldnotesFile;
      return;
    }
    var target = href && href.startsWith('#') && document.getElementById(href.slice(1));
    if (target) {
      e.preventDefault();
      target.focus({ preventScroll: true });
      target.scrollIntoView();
      return;
    }
    if (href && href.startsWith('/') && !href.startsWith('//')) {
      e.preventDefault();
      window.location.hash = href;
    }
  });

  // Initial load
  navigate();
})();
</script>
</body>
</html>`;

  disk.writeText(join(SPA_DIR, 'app.html'), spaHTML);

  // Gzip
  const gzipped = gzipSync(Buffer.from(spaHTML, 'utf-8'), { level: 9 });
  disk.writeBuffer(join(SPA_DIR, 'app.html.gz'), gzipped);

  const sizeKB = (Buffer.byteLength(spaHTML, 'utf-8') / 1024).toFixed(1);
  const gzKB = (gzipped.length / 1024).toFixed(1);
  console.log(`\nSPA written: app.html (${sizeKB} KB) / app.html.gz (${gzKB} KB)`);
}

// -- Run --------------------------------------------------------------------

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  if (SPA_MODE) buildSPA();
  else buildStandalone();
}
