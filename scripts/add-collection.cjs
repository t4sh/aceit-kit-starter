const { mkdirSync, writeFileSync, existsSync } = require('node:fs');
const path = require('node:path');

const recipes = {
  projects: {
    description: 'Selected projects and case studies.',
    slug: 'river-walk',
    title: 'River walk',
    summary: 'A walking map for the east bank.',
    fields: { client: 'Parks department' },
    body: '## The brief\n\nConnect three riverside trails with a map that fits on one sheet of paper.',
  },
  posts: {
    description: 'Articles and field notes.',
    slug: 'mapping-a-trail',
    title: 'Mapping a trail',
    summary: 'How to test a route before publishing it.',
    fields: { author: 'Sam Rivera', date: '2026-05-21' },
    body: 'Walk the route in both directions. Mark every junction where the next turn is hard to see.',
  },
  team: {
    description: 'Meet the people behind the work.',
    slug: 'sam-rivera',
    title: 'Sam Rivera',
    summary: 'Sam designs maps and trail signs.',
    fields: { role: 'Cartographer' },
    body: 'Sam works with local walking groups to make public paths easier to follow.',
  },
  products: {
    description: 'Browse the catalogue.',
    slug: 'field-guide',
    title: 'Field guide',
    summary: 'A pocket guide to the riverside paths.',
    fields: { price: '$12' },
    body: 'The guide includes six illustrated routes, walking times and accessible entrances.',
  },
  releases: {
    description: 'Changes and migration notes.',
    slug: '1.0.0',
    title: 'First edition',
    summary: 'The first public edition of the guide.',
    fields: { version: '1.0.0', date: '2026-04-16' },
    body: '## Added\n\n- Walking directions for six riverside routes.',
  },
  testimonials: {
    description: 'What readers say.',
    slug: 'walking-club',
    title: 'Riverside Walking Club',
    summary: 'A guide for first-time visitors.',
    fields: { attribution: 'Alex Lee, walk leader' },
    body: '> Everyone could follow the route, even at the old railway crossing.',
  },
};

function install(kind) {
  if (!Object.hasOwn(recipes, kind)) {
    throw new Error('Choose a collection: ' + Object.keys(recipes).join(', '));
  }
  const recipe = recipes[kind];
  const pages = path.resolve(__dirname, '../src/pages');
  const directory = path.join(pages, kind);

  const label = kind[0].toUpperCase() + kind.slice(1);
  const route = '/' + kind + '/';
  if (['', '.md', '.njk', '.html'].some((ext) => existsSync(directory + ext))) {
    throw new Error('Collection or page already exists: src/pages/' + kind);
  }
  // Only ever create files in a newly allocated directory.
  mkdirSync(directory);
  const write = (name, content) =>
    writeFileSync(path.join(directory, name), content, { flag: 'wx' });
  const data = {
    tags: 'recipePages',
    layout: 'layouts/collection.njk',
    collectionKind: kind,
    collectionLabel: label,
    collectionUrl: route,
  };
  write(kind + '.json', JSON.stringify(data, null, 2) + '\n');
  const index = [
    '---',
    'title: ' + label,
    'description: ' + recipe.description,
    'listing: true',

    '---',
    '',
    '{% include "collection-list.njk" %}',
    '',
  ];
  write('index.njk', index.join('\n'));
  const entry = [
    '---',
    'title: ' + recipe.title,
    'description: ' + recipe.summary,
    ...Object.entries(recipe.fields).map(([key, value]) => key + ': ' + JSON.stringify(value)),
    '---',
    '',
    recipe.body,
    '',
  ];
  write(recipe.slug + '.md', entry.join('\n'));
  console.log(
    'Created src/pages/' +
      kind +
      '/. Edit ' +
      recipe.slug +
      '.md, then run npm run build and open ' +
      route
  );
}

if (require.main === module) {
  try {
    install(process.argv.length === 3 ? process.argv[2] : '');
  } catch (error) {
    console.error(error.message);
    process.exitCode = 1;
  }
}
module.exports = { recipes };
