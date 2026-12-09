# Published components

Every `*.json` file in this folder is a Universal Component Schema document that ships with the site.

1. Import a component at `/admin/import` and choose **Download JSON for publishing**.
2. Save the file here as `<component-id>.json`.
3. Commit and deploy. `scripts/gen-sources.mjs` bundles these files at build time and invalid files are skipped with a warning.
