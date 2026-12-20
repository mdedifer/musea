# Musea: rules for contributors

- **Verify:** `npm run check` (catalogue, types, tests and build). It must pass before each commit.
- **End-to-end:** `npm run build`, then `npm run e2e`. Playwright opens the build with `vite preview` on a 360 px phone. CI runs both. `npm run links` checks the links to other sites; it needs the network, so it is not in CI.
- **Scripts call `node node_modules/...` on purpose.** The local folder has an `&` in its path and the npm shims can fail there on Windows.
- **Sensitive areas:** the contract in `src/catalog/schema.ts` and the URLs in `README.md`. Data, app, tests and QR codes depend on them. Agree a change first.
- **Nothing about one museum in the code.** Names, colours, floors and texts come from the museum package.
- **The app reads the catalogue only through `CatalogRepository`.**
- **Facts need a source.** Do not write a claim about an artwork without a source in its `sources`.
- Everything in the product is in English. Commits: `type(scope): description`, with the description in Spanish.
