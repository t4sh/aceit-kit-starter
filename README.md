# Aceit Kit Starter

An Eleventy and Tailwind CSS v4 starter for HTML prototypes, with reusable Nunjucks sections and standalone exports.

[Cloudflare Pages](https://aceit-kit-starter.pages.dev/) · [GitHub Pages](https://t4sh.github.io/aceit-kit-starter/) · [Use this template](https://github.com/t4sh/aceit-kit-starter/generate) · [Section library](https://t4sh.github.io/aceit-kit-starter/sections/) · [Fieldnotes example](https://t4sh.github.io/aceit-kit-starter/examples/fieldnotes/)

![The Fieldnotes example in Paper and Ink, with the same layout and artwork](docs/fieldnotes-preview.webp)

## Optional editor and component assets

Run `npm run cms:build -- --demo` to generate a browser-only Sveltia CMS demo under `out-cms/admin/`. The public site stays separate. See [editor setup and component loading](docs/agents/extensions.md) for GitHub configuration, editable content and asset rules.

## Publish a collection

Run `npm run collection:add -- posts` to create a posts listing and a sample Markdown entry. Add another file under `src/pages/posts/` to publish it. See the [collection recipes](docs/agents/collections.md) for projects, posts, team members, products, releases and testimonials.

## Author a section

Use the [section reference](docs/agents/sections.md) to choose a variant. The [section library](src/pages/sections/index.njk) shows the same required and optional fields with links to live examples.

To add a variant, create its numbered Nunjucks file and register the matching ID, source, example and input fields in [sectionRegistry.json](src/_data/sectionRegistry.json). The section macro validates the selected variant before including it. Passing a third argument replaces the shared data, so include every required field.

Run `npm run sections:generate` after changing the registry. Run `npm run check:sections` to check the reference and render the site with validation enabled. Setup generates a reference for the selected mode. The full project check includes these checks.

## Start a new project

From the template root, choose one mode.

```bash
bash setup.sh "My Project" --minimal
bash setup.sh "My Project" --showcase
```

Both commands create `../my-project`. Run only one per destination. To choose a different location, pass a new directory outside the template as the third argument. Its parent must exist. Setup leaves the template untouched and refuses to overwrite an existing folder.

- **Minimal** keeps the homepage, 404 page, tokens, layouts, sections and export tools. It omits Fieldnotes, its download, the section gallery and Quick start.
- **Showcase** includes every example, the download and their verification checks.

```bash
cd ../my-project
npm ci
npm run verify
npm run dev
```

The original one-argument setup below still renames the template in place and installs dependencies. See [troubleshooting](docs/agents/troubleshooting.md) for setup and build failures.

## Quick start

Requires Node.js 24 or newer, npm, Bash, and Perl.
Use `nvm install` and `nvm use` to select the version pinned in `.nvmrc`.

```bash
bash setup.sh "My Project Name"
npm run dev
```

Open the address Eleventy prints. Change the hero title in [sections.json](src/_data/sections.json), save, and watch the preview reload. Then change your palette in [tokens.css](src/assets/css/tokens.css).

```text
src/
├── pages/               Routes and example content
├── _data/               Site settings, navigation, and section defaults
├── _includes/sections/  Reusable Nunjucks sections
└── assets/css/          Design tokens, styles, and utilities
```

## Hero recipes

### Change the default hero

1. In [sections.json](src/_data/sections.json), change `hero.title` to “Plan your next trip” and edit `hero.subtitle`.
2. Check the [homepage](src/pages/index.njk). Its heading and introduction follow the defaults. The template preview supplies its own action links.
3. Open Fieldnotes. Its heading still comes from its own page data. Run `npm run verify`.

### Change only the Fieldnotes hero

1. In [Fieldnotes](src/pages/examples/fieldnotes/index.njk), change the nested `hero.title` to “Walk the river trail”. The top-level `title` sets the page title.
2. Keep the rest of the `hero` block, including `actions`. The [section macro](src/_includes/macros/section.njk) uses the third argument as the complete content for variant `02`.
3. Check the heading in Fieldnotes and its **Download HTML** copy. The homepage still uses the shared title. Run `npm run verify`.

## Try or export a prototype

[Fieldnotes](https://t4sh.github.io/aceit-kit-starter/examples/fieldnotes/) combines a hero, feature list, and call to action. Paper and Ink change the same page's tokens. Use **Download HTML** in the [section library](https://t4sh.github.io/aceit-kit-starter/sections/) to save the example and open it offline.

Print Fieldnotes before a walk to take the route descriptions, timings, map, and packing note with you. Its print layout draws on the article printing example in [Matter for Web](https://www.getmatter.com/web-app/).

```bash
npm run build:production
npm run build:standalone
```

The static site is in `out/` and the flat HTML export is in `out-standalone/`. For a single-page prototype with hash navigation, run `npm run build:spa` after building and open `out-spa/app.html`. The Fieldnotes download includes its styles and artwork. The starter shell ships Inter Variable locally and renders Hugeicons as inline SVG at build time.

## Hosted previews

Pushes to `main` update the Cloudflare Pages and GitHub Pages demos linked above. For a branch preview, open the Cloudflare Pages check on the pull request. This repository has no verified Vercel preview.

## Deploy to GitHub Pages

This starter builds static Eleventy output and includes a GitHub Actions workflow at
`.github/workflows/pages.yml`. Push to `main`, then enable **Settings → Pages → Source:
GitHub Actions**.

The workflow automatically prefixes internal links and assets for project sites such as
`https://owner.github.io/repository/`. For a user/organization site or custom domain, it
uses the root path automatically. To override this, add a repository variable named
`ELEVENTY_PATH_PREFIX` (for example, `/docs`).

Nunjucks runs during the build; GitHub Pages serves the generated `out/` directory and does
not execute Nunjucks or Node.js at request time.

Production metadata is controlled with environment variables:

```bash
SITE_BASE_URL=https://example.com SITE_INDEXABLE=true npm run build:production
```

`SITE_ANALYTICS_ENABLED=true` opts into the provider-neutral consent hook. It performs no
network requests itself; a project-specific integration can listen for
`site:analytics-consent`.

## Quality and production checks

```bash
npm run verify          # content, design, build, tests, links, anchors and reachability
npm run check:a11y      # public pages × desktop/mobile/reduced-motion
npm run check:visual    # four lightweight screenshot comparisons
npm run og:generate     # deterministic 1200×630 per-route PNG images
npm run check:og-images # verify manifest, image format, and rendered references
```

The production build compiles Tailwind locally. Regular `npm run dev` retains the browser
Tailwind mode for fast prototyping. Visual CI compares both revisions on the same Ubuntu runner.
For an intentional visual change, review the comparison artifact and update the affected images
in `visual/ci-baselines/` from its `current/` folder. CI compares those routes with the updated
images and still compares other routes with the base revision. Refresh local screenshots with
`npm run check:visual -- --update`.

## What You Get

- **3 output formats** — static site, standalone HTML files, single-file SPA
- **Pluggable design system** — swap `tokens.css` to change Material v3, Basecoat, or custom
- **Reusable sections** — Nunjucks partials with numbered variants (hero-01, hero-02, etc.)
- **Motion-aware** — `prefers-reduced-motion` respected everywhere, single IntersectionObserver
- **View Transitions API** — smooth page transitions with graceful fallback
- **Dark mode** — flash-free toggle with localStorage persistence
- **AI-ready** — AGENTS.md + bundled skills for Claude/Cursor. Optional cross-session memory via the [`agent-memory` skill](https://skills.sh/t4sh/skills4sh/agent-memory).

## Adding Pages

Create a new `.njk` file in `src/pages/`:

```nunjucks
---
layout: layouts/page.njk
title: My Page
description: A short introduction to my project.
---

{% from "macros/section.njk" import renderSection with context %}
{{ renderSection("hero") }}

<section class="section">
  <div class="container">
    <h2>Your content here</h2>
  </div>
</section>

{{ renderSection("cta") }}
```

## Adding Sections

Create in `src/_includes/sections/{domain}/{domain}-{nn}.njk`:

```
sections/
├── hero/hero-01.njk       ← exists
├── hero/hero-02.njk       ← Fieldnotes
├── pricing/pricing-01.njk ← add a new domain
└── features/features-01.njk
```

Use in pages via the section authoring module:

```nunjucks
{% from "macros/section.njk" import renderSection with context %}
{{ renderSection("pricing") }}
```

Default variants and content live in `src/_data/sections.json`.

Register icons in [src/\_lib/icons.js](src/_lib/icons.js) and render them with `{% icon "layers" %}`. The site mark and embedded favicon both use the layers icon.

## Changing the Design System

The starter defaults follow [Aceit Docs’ Warm theme](https://t4sh.github.io/aceit-docs/). Edit the color roles in `src/assets/css/tokens.css` to reskin the shell:

```css
:root {
  --primary: oklch(0.44 0.077 58);
  --surface: oklch(0.995 0.001 85);
  /* ... */
}
```

Set font stacks and type sizes in `src/_data/theme.json`. The layout exposes these values as CSS custom properties and as Tailwind theme values in the browser build.

## Source Reference Workflow

Drop raw HTML/React/prototype files into `source-reference/`. AI agents can convert them to 11ty pages:

1. Read `source-reference/_CONVENTIONS.md` for the conversion rules
2. Agent decomposes the source into sections
3. Agent creates `.njk` partials and pages
4. Review in dev server

## Production Extensions

See the [production roadmap](docs/production-extensions.md) for optional additions such as a version banner, a content security policy, or shared tokens across sites.

## Commands

| Command                    | Description                   |
| -------------------------- | ----------------------------- |
| `npm run dev`              | Dev server at localhost:3000  |
| `npm run build`            | Prototype 11ty build → `out/` |
| `npm run build:production` | Compiled Tailwind + 11ty      |
| `npm run build:standalone` | Flat HTML → `out-standalone/` |
| `npm run build:spa`        | SPA → `out-spa/app.html`      |
| `npm run build:all`        | Prototype, flat HTML and SPA  |
| `npm run verify`           | Tests and production checks   |
| `npm run lint`             | ESLint + Stylelint            |
| `npm run format`           | Prettier                      |

## AI Agent Skills

Bundled in `.agents/skills/`. See [.agents/README.md](.agents/README.md) for setup instructions.

To sync to your global skills (recommended):

```bash
mkdir -p ~/.agents/skills
cp -r .agents/skills/* ~/.agents/skills/
```

## License

The code in this repository is released under the [MIT License](LICENSE). Inter Variable ships with its SIL Open Font License in the built assets. Libraries loaded from CDNs keep their own licenses, and your own content and the sites you build from this template are yours.
