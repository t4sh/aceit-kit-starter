# Section reference

Generated from [`src/_data/sectionRegistry.json`](../../src/_data/sectionRegistry.json). Run `npm run sections:generate` after editing the registry.

Import `{% from "macros/section.njk" import renderSection with context %}` once. The third argument replaces the entire default object in `src/_data/sections.json`. Omit it to use the defaults.

Required arrays need at least one item. Each item must match the type before `[]`. Text must contain a non-space character.

## Introductory hero (hero-01)

- Source file [`src/_includes/sections/hero/hero-01.njk`](../../src/_includes/sections/hero/hero-01.njk)
- Working example [`src/pages/index.njk`](../../src/pages/index.njk)
- Call `{{ renderSection("hero", "01", hero) }}`.
- **Required** · `title` (`text`), `subtitle` (`text`)
- **Optional** · `actions` (`action[]`), `variant` (`text`)

## Split hero (hero-02)

- Source file [`src/_includes/sections/hero/hero-02.njk`](../../src/_includes/sections/hero/hero-02.njk)
- Working example [`src/pages/examples/fieldnotes/index.njk`](../../src/pages/examples/fieldnotes/index.njk)
- Call `{{ renderSection("hero", "02", hero) }}`.
- **Required** · `title` (`text`), `subtitle` (`text`)
- **Optional** · `actions` (`action[]`), `visual` (`include`), `variant` (`text`)

## Numbered features (features-01)

- Source file [`src/_includes/sections/features/features-01.njk`](../../src/_includes/sections/features/features-01.njk)
- Working example [`src/pages/examples/fieldnotes/index.njk`](../../src/pages/examples/fieldnotes/index.njk)
- Call `{{ renderSection("features", "01", routes) }}`.
- **Required** · `id` (`id`), `title` (`text`), `description` (`text`), `items` (`feature[]`)
- **Optional** · `visual` (`include`), `variant` (`text`)

## Call to action (cta-01)

- Source file [`src/_includes/sections/cta/cta-01.njk`](../../src/_includes/sections/cta/cta-01.njk)
- Working example [`src/pages/examples/fieldnotes/index.njk`](../../src/pages/examples/fieldnotes/index.njk)
- Call `{{ renderSection("cta", "01", cta) }}`.
- **Required** · `title` (`text`), `description` (`text`), `buttonText` (`text`), `buttonHref` (`url`)
- **Optional** · `buttonVariant` (`primary` or `secondary` or `outline` or `ghost` or `link` or `destructive`), `variant` (`text`)

## Main navigation (nav-01)

- Source file [`src/_includes/sections/nav/nav-01.njk`](../../src/_includes/sections/nav/nav-01.njk)
- Working example [`src/pages/index.njk`](../../src/pages/index.njk)
- Set `navVariant: nav-01` in front matter. Edit `src/_data/nav.json`.
- **Required** · `items` (`link[]`)

## Footer navigation (footer-01)

- Source file [`src/_includes/sections/footer/footer-01.njk`](../../src/_includes/sections/footer/footer-01.njk)
- Working example [`src/pages/index.njk`](../../src/pages/index.njk)
- Set `footerVariant: footer-01` in front matter. Edit `src/_data/nav.json`.
- **Required** · `items` (`link[]`)

## Input types

### action

- **Required** · `label` (`text`)
- **Optional** · `href` (`url`), `variant` (`primary` or `secondary` or `outline` or `ghost` or `link` or `destructive`), `size` (`xs` or `sm` or `lg` or `icon`), `icon` (`text`), `iconOnly` (`boolean`), `attrs` (`object`)

### feature

- **Required** · `title` (`text`), `description` (`text`), `detail` (`text`)

### link

- **Required** · `label` (`text`), `url` (`url`)
