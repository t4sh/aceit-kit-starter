# Optional editor and component assets

## Try the editor

Run `npm run cms:build -- --demo`. Serve `out-cms/` as a separate static site over HTTPS and open `/admin/`. Choose **Work with Test Repository**. The test backend stores its own examples in the browser. It cannot change the site or read your project files.

The editor uses [Sveltia CMS](https://sveltiacms.app/docs/api/initialization). The HTML pins the browser bundle and checks its integrity. Opening the editor requires an internet connection for that bundle and its supporting modules. Normal builds and offline exports omit the editor.

## Connect a repository

Run `npm run cms:build -- OWNER/REPOSITORY BRANCH` with your own GitHub repository and branch. The branch defaults to `main`. The command only generates `out-cms/admin/index.html`. It never signs in, writes to GitHub or deploys the editor. Serve the generated directory separately. Rebuilding replaces its previous configuration.

- For [local editing](https://sveltiacms.app/docs/workflows/local), open the editor in Chrome, choose **Work with Local Repository** and select the root of your Git checkout.
- For remote editing, configure [GitHub authentication](https://sveltiacms.app/docs/backends/github) for the editor origin. Use a working branch for review. Saving remotely can commit directly to the configured branch. Keep credentials outside the generated HTML, source and build arguments.
- Restrict editing to trusted maintainers. Markdown pages can include Nunjucks expressions. Review changes before publishing. The CMS does not enforce repository permissions or replace build checks.

## Editable content

Edit the default hero, navigation links and the default call to action when installed. Page-level overrides still take precedence. All installed [collection recipes](collections.md) support new Markdown entries. Rebuild the editor after adding or removing a recipe. Uploaded media goes in `src/assets/images/uploads/`.

Run `npm run og:generate` if route metadata changed, then `npm run verify`. To disable the editor, stop serving its separate directory. Leave the public build command unchanged.

## Component assets

[The asset rules](../../scripts/component-assets.cjs) inspect rendered elements. Add a rule for the marker a component already renders. Keep the shared layout and its global controls available on every page.

Only pages using `data-observe` or a collection search field load the matching scripts. Navigation falls back to a full page load when dependencies change. Fieldnotes keeps its script-free standalone treatment. Flat pages inline the selected scripts. The single-file export includes each required script once across all routes, including pages reached after the homepage.
