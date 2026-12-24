import { prepareMinimal } from './sections.cjs';
import { cpSync, mkdirSync, readFileSync, realpathSync, writeFileSync, lstatSync } from 'node:fs';
import { basename, dirname, join, resolve, sep } from 'node:path';
import { fileURLToPath } from 'node:url';

const [raw, mode, output, ...extra] = process.argv.slice(2);
const name = raw?.trim() || '';
const slug = name
  .toLowerCase()
  .replace(/[^a-z0-9]+/g, '-')
  .replace(/^-|-$/g, '');
if (
  !slug ||
  slug.length > 214 ||
  !/^[\p{L}\p{M}\p{N} &.'’_-]+$/u.test(name) ||
  !['--minimal', '--showcase'].includes(mode) ||
  output === '' ||
  extra.length
) {
  console.error('Usage: bash setup.sh "My Project" --minimal|--showcase [new-directory]');
  console.error(
    'Include ASCII letters or digits for the package name. Use plain text without markup.'
  );
  process.exit(1);
}

const root = fileURLToPath(new URL('..', import.meta.url));
const requested = resolve(output ?? join(root, '..', slug));
const target = join(realpathSync(dirname(requested)), basename(requested));
if ((target + sep).startsWith(root))
  throw new Error('Choose a new directory outside the template.');
// Exclusive creation protects existing projects, including empty folders and symlinks.
mkdirSync(target);
const minimal = mode === '--minimal';
function copy(path, dest = path) {
  cpSync(join(root, path), join(target, dest), {
    recursive: true,
    filter(file) {
      const leaf = basename(file);
      if (minimal && leaf === 'setup.mjs') return false;
      return (
        !lstatSync(file).isSymbolicLink() &&
        leaf !== 'node_modules' &&
        !leaf.startsWith('.env') &&
        leaf !== '.DS_Store' &&
        leaf !== '.git' &&
        leaf !== '.npmrc' &&
        leaf !== 'tailwind.css' &&
        leaf !== 'optional'
      );
    },
  });
}
function read(file) {
  return JSON.parse(readFileSync(join(target, file), 'utf8'));
}
function save(file, data) {
  writeFileSync(join(target, file), JSON.stringify(data, null, 2) + '\n');
}

const shared = [
  'package.json',
  'package-lock.json',
  'LICENSE',
  '.gitignore',
  '.nvmrc',
  'scripts',
  'eleventy.config.js',
  'eslint.config.mjs',
  '.prettierrc',
  '.prettierignore',
  '.stylelintrc.json',
  '.stylelintignore',
  '.editorconfig',
  '.github/workflows/quality.yml',
  'styles',
  'source-reference',
];
const sources = minimal
  ? [
      'docs/agents/troubleshooting.md',
      'docs/agents/extensions.md',
      'docs/agents/collections.md',
      'src/_includes/collection-list.njk',
      'src/_includes/collection-links.njk',
      'src/_lib',
      'src/_data/site.js',
      'src/_data/theme.json',
      'src/assets/js',
      'src/assets/css',
      'src/_includes/macros',
      'src/_includes/layouts',
      'src/_includes/sections',
      'src/pages/robots.txt.njk',
      'src/pages/sitemap.xml.njk',
      'src/pages/404.njk',
      'src/assets/images/og/404.png',
      'test/analytics-consent.test.cjs',
      'test/content-validation.test.cjs',
      'test/links.test.cjs',
      'test/sections.test.cjs',
      'test/page-identity.test.cjs',
      'test/template-safety.test.cjs',
      'test/extensions.test.cjs',
      'test/collections.test.cjs',
      'test/documented-commands.test.cjs',
    ]
  : [
      'README.md',
      'AGENTS.md',
      'CLAUDE.md',
      'src',
      'docs',
      'setup.sh',
      'scaffold',
      'test',
      'visual/baselines',
    ];
for (const file of [...shared, ...sources]) copy(file);
if (minimal) {
  copy('scaffold/minimal', '.');
  copy('CLAUDE.md');
}

if (minimal) prepareMinimal(target);

const pkg = read('package.json');
const lock = read('package-lock.json');
const previousSlug = pkg.name;
pkg.name = lock.name = lock.packages[''].name = slug;
pkg.displayName = name;
pkg.description = name;
pkg.aceitMode = mode.slice(2);
function replace(file, token, value) {
  const path = join(target, file);
  writeFileSync(
    path,
    readFileSync(path, 'utf8').replaceAll(token, () => value)
  );
}
replace('src/assets/js/page-lifecycle.js', "'" + previousSlug + ':', "'" + slug + ':');
replace('scripts/inline-build.mjs', "|| '" + previousSlug + "';", "|| '" + slug + "';");
if (minimal) {
  const data = read('src/_data/sections.json');
  data.hero.title = name;
  save('src/_data/sections.json', data);
}
for (const file of ['AGENTS.md', 'CLAUDE.md', 'scripts/sync-agent-docs.mjs']) {
  replace(file, '{{PROJECT_NAME}}', name);
  replace(file, '{{project-name}}', slug);
}
save('package.json', pkg);
save('package-lock.json', lock);
console.log('Created ' + pkg.aceitMode + ' project in ' + target);
console.log('In that directory, run npm ci, then npm run verify.');
