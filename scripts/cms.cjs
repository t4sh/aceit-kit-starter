const fs = require('node:fs');
const path = require('node:path');
const { recipes } = require('./add-collection.cjs');

const root = path.resolve(__dirname, '..');
const field = (name, widget = 'string', options = {}) => ({
  name,
  label: name[0].toUpperCase() + name.slice(1),
  widget,
  ...options,
});
const optional = (name, widget) => field(name, widget, { required: false });
const body = field('body', 'markdown', { required: false });
const read = (file) => JSON.parse(fs.readFileSync(path.join(root, file), 'utf8'));

function siteContent() {
  const sections = read('src/_data/sections.json');
  const hero = field('hero', 'object', {
    fields: [
      field('variant', 'hidden'),
      field('title'),
      field('subtitle', 'text'),
      field('actions', 'list', {
        required: false,
        fields: [
          field('label'),
          field('href'),
          optional('variant'),
          optional('size'),
          optional('icon'),
        ],
      }),
    ],
  });
  const fields = [hero];
  if (sections.cta)
    fields.push(
      field('cta', 'object', {
        fields: [
          field('variant', 'hidden'),
          field('title'),
          field('description', 'text'),
          field('buttonText'),
          field('buttonHref'),
        ],
      })
    );
  return {
    name: 'site',
    label: 'Site',
    files: [
      {
        name: 'copy',
        label: 'Section defaults',
        file: 'src/_data/sections.json',
        format: 'json',
        fields,
      },
      {
        name: 'navigation',
        label: 'Navigation',
        file: 'src/_data/nav.json',
        format: 'json',
        fields: [field('items', 'list', { min: 1, fields: [field('label'), field('url')] })],
      },
    ],
  };
}

function configuration(args) {
  const [repo, branch = 'main'] = args;
  const demo = repo === '--demo' && args.length === 1;
  if (
    !demo &&
    (!repo ||
      args.length > 2 ||
      !/^[\w-]+\/[\w.-]+$/.test(repo) ||
      !/^[\w-]+(?:[./][\w-]+)*$/.test(branch))
  ) {
    throw new Error(
      'Usage: npm run cms:build -- OWNER/REPOSITORY [BRANCH] or npm run cms:build -- --demo'
    );
  }
  const collections = [siteContent()];
  for (const name of Object.keys(recipes)) {
    const folder = 'src/pages/' + name;
    const file = folder + '/' + name + '.json';
    if (!fs.existsSync(path.join(root, file))) continue;
    const data = read(file);
    if (data.collectionKind !== name) continue;
    const fields = [field('title'), field('description', 'text')];
    for (const key of Object.keys(recipes[name].fields)) {
      if (key === 'date')
        fields.push(field(key, 'datetime', { time_format: false, format: 'YYYY-MM-DD' }));
      else if (key === 'version')
        fields.push(
          field(key, 'string', {
            pattern: [
              '^(0|[1-9][0-9]*)[.](0|[1-9][0-9]*)[.](0|[1-9][0-9]*)$',
              'Enter a version such as 1.2.0',
            ],
          })
        );
      else fields.push(field(key));
    }
    collections.push({
      name,
      label: data.collectionLabel,
      folder,
      create: true,
      extension: 'md',
      format: 'yaml-frontmatter',
      slug: name === 'releases' ? '{{version}}' : '{{slug}}',
      fields: [...fields, body],
    });
  }
  return {
    load_config_file: false,
    backend: demo ? { name: 'test-repo' } : { name: 'github', repo, branch },
    media_folder: 'src/assets/images/uploads',
    public_folder: '/assets/images/uploads',
    output: { omit_empty_optional_fields: true },
    collections,
  };
}

function editor(config) {
  const json = JSON.stringify(config, null, 2).replaceAll('<', '\\u003c');
  return `<!doctype html>
<html lang="en">
<head>
  <meta charset="utf-8">
  <meta name="viewport" content="width=device-width, initial-scale=1">
  <meta name="robots" content="noindex,nofollow">
  <title>Content editor</title>
</head>
<body>
  <noscript>Enable JavaScript to open the editor.</noscript>
  <script>window.CMS_MANUAL_INIT = true;</script>
  <script src="https://unpkg.com/@sveltia/cms@5.21.0/dist/sveltia-cms.js" crossorigin="anonymous" integrity="sha384-p8xb9vBmiLRE7cmqrxVhsR5VD29xAqOUC1lhSTtNncCfIky62B2QpPsGH+bsHA3W"></script>
  <script>
    if (window.CMS) CMS.init({config: ${json}});
    else document.body.textContent = 'The editor could not load. Check your connection and reload.';
  </script>
</body>
</html>
`;
}

if (require.main === module) {
  let config;
  try {
    config = configuration(process.argv.slice(2));
  } catch (error) {
    console.error(error.message);
    process.exit(1);
  }
  const output = path.join(root, 'out-cms/admin');
  fs.mkdirSync(output, { recursive: true });
  fs.writeFileSync(path.join(output, 'index.html'), editor(config));
  console.log(
    'Built out-cms/admin/index.html for ' +
      (config.backend.repo || 'browser-only demo') +
      ' with ' +
      config.collections.map((c) => c.name).join(', ')
  );
}
module.exports = { configuration, editor };
