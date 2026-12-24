# {{PROJECT_NAME}}

Run `npm ci`, then `npm run dev`. Edit the homepage in `src/pages/index.njk` and its copy in `src/_data/sections.json`. Add navigation in `src/_data/nav.json`. Keep the layout chain and reusable sections under `src/_includes/`.

Run `npm run verify` before publishing. For portable files, run `npm run build:production` followed by `npm run build:inline`. Open `out-standalone/index.html` or `out-spa/app.html`.

[Set up the optional CMS and component assets](docs/agents/extensions.md)

[Publish a Markdown collection](docs/agents/collections.md) · `npm run collection:add -- posts`

Consult the [section reference](docs/agents/sections.md) before editing a component. Change [the registry](src/_data/sectionRegistry.json) to define new inputs, run `npm run sections:generate`, then `npm run check:sections`.

[Diagnose a build or export problem](docs/agents/troubleshooting.md)
