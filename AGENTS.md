# Musea: rules for contributors

Musea is a museum guide that runs in the phone browser. A visitor scans a QR code or opens a link, chooses a guided tour or walks the 3D plan freely, and hears the story of each room and artwork. No installation and no account. The software works for any museum; the first one is the Museo del Prado.

## Map of the repository

| Path | What is there |
|---|---|
| `data/<museum>/` | One museum package in JSON: floors, rooms, connections, collections, artists, artworks, audio. `data/demo` is a fictional museum for the tests |
| `scripts/build-catalog.ts` | Loads the packages into SQLite, checks them and exports `public/museums/` |
| `scripts/prado/` | Python tools of the Prado data: plan, small images, audio recordings |
| `src/catalog/` | The contract (`schema.ts`, Zod), the checks (`rules.ts`), `CatalogRepository` and the `Guide` |
| `src/screens/` | The screens and their frame: welcome, guided tour, room, artwork |
| `src/plan/`, `src/room/` | The 2D and 3D plan, and the 3D view of a room |
| `src/route/`, `src/visit/` | The route planner and the visit kept on the device |
| `src/scan/` | The QR scanner inside the guide |
| `tests/` | Unit and integration tests (Vitest); `tests/e2e/` has the browser tests (Playwright) |
| `docs/` | The documentation, from [docs/INDEX.md](docs/INDEX.md) |

## How to verify

- `npm run check`: catalogue, types, tests and build. It must pass before each commit.
- `npm run build`, then `npm run e2e`: Playwright opens the build with `vite preview` on a 360 px phone.
- `npm run links`: the links to other sites. It needs the network, so it is not in CI.
- `npm run sbom`: writes the SBOM and the licence list again. Run it after changing a dependency.
- Scripts call `node node_modules/...` on purpose. The local folder has an `&` in its path and the npm shims can fail there on Windows.

## Branches and environments

Work goes on a branch, then a pull request to `develop`. Every push to `develop` deploys to the preview. A release is a pull request from `develop` to `main`, and `main` is production. GitHub requires the `check` and `e2e` jobs to pass before either branch accepts a merge, and neither takes a direct push. Details in [docs/despliegue.md](docs/despliegue.md).

## Contracts that do not break

- The format of a museum package, in `src/catalog/schema.ts`. Data, app, tests and QR codes depend on it. Agree a change first.
- The URLs in `README.md`. They are printed in QR codes.
- The app reads the catalogue only through `CatalogRepository`. `tests/boundaries.test.ts` checks it.
- Nothing about one museum in `src`: no names, colours, rooms or collections. The same test checks that `prado` does not appear there.

## Sensitive areas

- `src/catalog/schema.ts` and `scripts/schema.sql`, for the reasons above.
- `.github/workflows/ci.yml` and `vercel.json`: they decide what is tested and what is published.
- `data/<museum>/`: every fact about an artwork needs a source in its `sources`, and every image its licence.

## Conventions

Everything in the product is in English. Commits are `type(scope): description`, with the description in Spanish.

## Documentation

- [docs/arquitectura.md](docs/arquitectura.md): components, data flow and deployment.
- [docs/datos.md](docs/datos.md): how to add a museum.
- [docs/despliegue.md](docs/despliegue.md): environments, CI/CD and rollback.
- [docs/features/visitor-app.md](docs/features/visitor-app.md) and [docs/design.md](docs/design.md): the app and its look.
- [docs/licenses.md](docs/licenses.md) and [docs/sbom.cdx.json](docs/sbom.cdx.json): the components and their licences.
