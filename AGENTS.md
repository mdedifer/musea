# Musea: rules for agents

What the project is and how it is built: [README.md](README.md) and [docs/INDEX.md](docs/INDEX.md).

## Verify

- `npm run check` (catalogue, types, tests and build) must pass before each commit.
- `npm run build`, then `npm run e2e`: Playwright on a 360 px phone, against `vite preview`.
- `npm run links` checks the links to other sites. It needs the network and is not in CI.
- After changing a dependency, run `npm run sbom` and commit `docs/sbom.cdx.json` and `docs/licenses.md`.
- The scripts call `node node_modules/...` on purpose: the local folder has an `&` in its path and the npm shims fail there on Windows.

## Branches

Work on a branch and open a pull request to `develop`. A release is a pull request from `develop` to `main`. Both branches are protected: no direct push, and `check` and `e2e` must pass. Do not merge without the order of the Project lead.

## Contracts: stop and ask before changing them

- The format of a museum package, `src/catalog/schema.ts` and `scripts/schema.sql`.
- The URLs in `README.md`: they are printed in QR codes.
- The app reads the catalogue only through `CatalogRepository`, and `src` names no museum. `tests/boundaries.test.ts` checks both.

## Sensitive areas

- `.github/workflows/ci.yml` and `vercel.json` decide what is tested and what is published.
- `data/<museum>/`: every fact about an artwork needs a source in its `sources`, and every image its licence.

## Conventions

- Everything in the product is in English.
- Commits: `type(scope): description`, with the description in Spanish.
