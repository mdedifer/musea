# Musea

Museum guides in the browser. The visitor opens a link or scans a QR code, follows a route on a 3D plan and gets the story of each room and artwork. No installation, no account.

The software works with any museum. The first one is the Museo del Prado in Madrid.

## Links

- Repository: https://github.com/mdedifer/musea
- Live guide: https://musea-guide.vercel.app/prado

## Start

Node 24 or later.

    npm install
    npm run dev

## How it works

1. `data/<museum>/*.json` holds one museum package: floors, rooms, connections, artists and artworks.
2. `npm run catalog` loads the packages into SQLite, checks them and exports `public/museums/`.
3. The app reads that JSON through `CatalogRepository` (`src/catalog/repository.ts`).

To add a museum, add its data folder and its images in `public/museums/<museum>/images/`. The code does not change: `data/demo` is a fictional museum that proves it in the tests.

## Documentation

- [docs/INDEX.md](docs/INDEX.md): architecture, data, deployment, the app and its design.
- [docs/plan.md](docs/plan.md): the milestones of the plan and the work that closed each one.
- [docs/adr/](docs/adr/INDEX.md): the decisions that are hard to reverse.
- [CHANGELOG.md](CHANGELOG.md): what changed in each version.
- [AGENTS.md](AGENTS.md): the rules for people and agents who change the code.

## URLs

These URLs are printed in QR codes. Do not change them.

| URL | Screen |
|---|---|
| `/` | Goes to the museum. With more than one, it asks for the QR code |
| `/:museum` | Welcome of the museum, with the plan and the route |
| `/:museum/room/:roomId` | Room, e.g. `/prado/room/12` |
| `/:museum/work/:artworkId` | Artwork, e.g. `/prado/work/P001174` |

## Images

Each image has a second version in `images/small/`, with the same name and 480 px on its long side. The build stops if one is missing.

Each artwork stores the source and the licence of its image in `artworks.json`.
