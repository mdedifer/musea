# Changelog

All notable changes to Musea. The format follows [Keep a Changelog](https://keepachangelog.com/en/1.1.0/). The change requests (CR) are those of the change log in the Project Plan.

## [0.4.0] - 2026-12-21

### Added
- `develop` as pre-production with a fixed Vercel preview, and `main` as production; both branches protected, with `check` and `e2e` required (CR-09, PR 15).
- MIT licence, a CycloneDX SBOM with the licence list (`npm run sbom`), and the documentation of the architecture, the data and the deployment (PR 15).
- The milestones of the plan, the architecture decision records and this changelog; `CLAUDE.md` points to `AGENTS.md`.

## [0.3.0] - 2026-12-20

### Added
- A welcome with three ways in, a guided tour that asks one question on each screen, and a QR scanner inside the guide, with jsQR where the browser has no reader (CR-07, PR 10).
- Browser tests of the scanner with a simulated camera (PR 13).

### Changed
- The welcome loads faster, does not move while it loads, and `/prado#plan` goes down to the plan (PR 9).
- The name, the line and the three actions of the welcome come with the index of museums, without waiting for the museum file (PR 12).

### Fixed
- A room opened from the scanner, by its code or its number, is the room where the visitor is, and the route moves on (PR 11).

### Removed
- The notice about the academic origin of the site (CR-08, PR 14).

## [0.2.0] - 2026-12-17

### Added
- Browser tests of the screens, a whole route, accessibility and every artwork of the catalogue (PR 8).

### Changed
- The interface was redesigned after the team test session: welcome of the museum, plan by collections and a 3D view of each room (CR-01, PR 4).
- The texts are recorded audio, made with Kokoro, and the voice of the browser is the reserve (CR-02, PR 5).
- The bar of the visit, the plans and the 3D rooms were adjusted after the team test (PR 6).

### Fixed
- The visitor can leave the route, and the next stop works when the visitor reaches a room (PR 6).
- The labels of the 3D plan no longer appear and disappear while it turns (PR 7).

## [0.1.0] - 2026-12-15

### Added
- The data contract and the catalogue build: museum packages in JSON, checked with Zod and SQLite and exported for the browser.
- The plan and the 70 artworks of the Prado, with images and data from Wikidata and Wikimedia Commons (CR-04, PR 1).
- The visitor app: 3D plan, route by time and interest, rooms, artworks, audio and search (CR-03, PR 2). The visitor opens the museum directly, without choosing it (CR-05).
- Texts by interest, collections and small images (PR 3).
