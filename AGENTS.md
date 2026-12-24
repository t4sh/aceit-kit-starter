# Agent Instructions — {{PROJECT_NAME}}

> For any AI agent, tool, or automation working on this project.
> Tool-specific configs: `.claude/` (Claude Code), `.cursor/rules/` (Cursor).

## First Steps

1. Read this file completely.
2. _(Optional)_ If the `agent-memory` skill is installed for this project, follow its instructions for cross-session persistent memory. Install with:
   ```bash
   npx skills add t4sh/skills4sh --skill agent-memory
   ```
   Details: https://skills.sh/t4sh/skills4sh/agent-memory

## Common tasks

[Set up the optional CMS and component assets](docs/agents/extensions.md)

[Publish a Markdown collection](docs/agents/collections.md) · `npm run collection:add -- posts`

[Section reference](docs/agents/sections.md) · [Author a section](README.md#author-a-section) · `npm run check:sections`

[Choose minimal or showcase setup](README.md#start-a-new-project) · [Troubleshoot setup and builds](docs/agents/troubleshooting.md)

| Task                                                                         | Working example                                                            | Check               |
| ---------------------------------------------------------------------------- | -------------------------------------------------------------------------- | ------------------- |
| [Change the default hero](README.md#change-the-default-hero)                 | [Shared copy](src/_data/sections.json) and [homepage](src/pages/index.njk) | `npm run verify`    |
| [Change only the Fieldnotes hero](README.md#change-only-the-fieldnotes-hero) | [Page data and section call](src/pages/examples/fieldnotes/index.njk)      | `npm run verify`    |
| [Export a prototype](README.md#try-or-export-a-prototype)                    | [Fieldnotes](src/pages/examples/fieldnotes/index.njk)                      | `npm run build:all` |

## Hosted previews

Stable demos for `main` · [Cloudflare Pages](https://aceit-kit-starter.pages.dev/) · [GitHub Pages](https://t4sh.github.io/aceit-kit-starter/)

Use the Cloudflare Pages check for branch previews. Vercel is unverified for this starter. Choose the custom domain after the hosting decision.

## Agent skills

### Issue tracker

Issues are tracked in GitHub Issues, and external PRs are also treated as a triage request surface. See `docs/agents/issue-tracker.md`.

### Triage labels

Use the default five-label vocabulary: `needs-triage`, `needs-info`, `ready-for-agent`, `ready-for-human`, `wontfix`. See `docs/agents/triage-labels.md`.

### Domain docs

This is a single-context repo: read root `CONTEXT.md` and root `docs/adr/` when present. See `docs/agents/domain.md`.

## Tech Stack

| Layer   | Technology                                                                                                 |
| ------- | ---------------------------------------------------------------------------------------------------------- |
| SSG     | Eleventy v3 + Nunjucks                                                                                     |
| CSS     | Tailwind v4 (browser in dev, compiled in production) + custom @layer (tokens, base, components, utilities) |
| JS      | Vanilla ES6 modules — no bundler                                                                           |
| Icons   | Hugeicons, rendered as inline SVG at build time                                                            |
| Fonts   | Self-hosted Inter Variable with system sans, serif, and monospace faces                                    |
| Linting | ESLint, Stylelint, Prettier (with jinja-template plugin)                                                   |
| Build   | 11ty → `inline-build.mjs` (standalone + SPA)                                                               |

## Project Structure

```
{{project-name}}/
├── eleventy.config.js        # 11ty config
├── AGENTS.md                 # Canonical shared instructions (this file)
├── CLAUDE.md                 # Claude-specific → "read AGENTS.md first"
├── .claude/                  # Claude Code native settings
├── .cursor/rules/            # Cursor native rules
├── .agents/skills/           # Bundled AI agent skills
├── source-reference/         # DROP ZONE: raw HTML/React source pages
├── docs/                     # Agent setup docs + optional production-extension roadmap
├── scripts/inline-build.mjs  # Standalone + SPA builder
├── src/
│   ├── _includes/
│   │   ├── layouts/          # base.njk, page.njk
│   │   ├── sections/         # {domain}/{domain}-{nn}.njk
│   │   └── macros/           # button.njk, etc.
│   ├── _data/                # site.js, nav.json, sections.json
│   ├── pages/                # .njk page templates
│   └── assets/               # css/, js/, images/
```

## Key Rules

1. **Token-driven.** All values via `var(--token)` in `tokens.css` — never hardcoded.
2. **Pluggable design system.** Swap `tokens.css` to change the visual identity.
3. **Section-based.** Pages composed from `_includes/sections/`. Numbered variants.
4. **11ty layout chain.** `{{ content | safe }}`, not `{% block %}` / `{% extends %}`.
5. **4-file CSS.** tokens → base (@layer base) → components → utilities.
6. **oklch() colors.** Dark mode via `html.dark` in tokens.css.
7. **Motion-aware.** `prefers-reduced-motion` everywhere. Single IntersectionObserver.
8. **View Transitions API.** Lifecycle: `{{project-name}}:page-loaded`, `{{project-name}}:before-page-unload` (the `{{project-name}}` token is rewritten by `setup.sh` to the kebab-case slug of the project).
9. **No bundler.** Vanilla ES6 IIFE, `<script defer>`.
10. **Production checks.** See [quality and production checks](README.md#quality-and-production-checks) for visual regression and social images. The [roadmap](docs/production-extensions.md) covers optional extensions.

## Commands

Use the [command reference](README.md#commands) for build outputs and local tooling.
