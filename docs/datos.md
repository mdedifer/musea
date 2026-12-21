---
estado: vivo
---
# Adding a museum

A museum is a folder of JSON files and its media. The code does not change: `data/demo` is a fictional museum that proves it in the tests.

1. Create `data/<museum>/` with these files. The format is `src/catalog/schema.ts`.
   - `museum.json`: id, name, city, country, `status` (`available` or `hidden`), tagline, accent colour, entrance room and the notice about the plan.
   - `floors.json`, `rooms.json` (each room with its polygon on the plan) and `connections.json` (doors, stairs and lifts between rooms).
   - `artists.json` and `artworks.json`. Each artwork needs at least one source, and its image needs its credit and licence.
   - `collections.json` and `audio.json` are optional.
2. Put the media in `public/museums/<museum>/`:
   - `images/<file>` for each artwork, and `images/small/<file>` with the same name and 480 px on its long side.
   - `audio/<file>` for each clip listed in `audio.json`.
3. Run `npm run catalog`. It loads the packages into SQLite, which checks the relations between them, and then checks the rules of `src/catalog/rules.ts` (the entrance exists, every gallery has an intro and artworks, every room can be reached from the entrance, every recording belongs to a room or an artwork) and that every image and recording file exists. It stops with a list of problems if something is wrong, and otherwise writes `public/museums/index.json` and `public/museums/<museum>/museum.json`, which git does not keep.
4. Run `npm run check` and `npm run e2e`.

A museum with `status: hidden` is built and can be opened by its address, but it is not listed. With only one available museum, the root address opens it directly.

The Prado package was made with the tools in `scripts/prado/`: the plan from the museum leaflet, the small images and the recordings (Kokoro voice model, run on a computer; it is not a dependency of the app). Its images and facts come from Wikidata and Wikimedia Commons, and each artwork keeps its sources.
