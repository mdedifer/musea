---
estado: vivo
---
# Architecture

Musea is a static web app. A build step turns each museum package into JSON files; the browser downloads them and does everything else on the phone: the plan, the route, the visit and the audio. There is no server code and no database at run time.

## Map of the repository

| Path | What is there |
|---|---|
| `data/<museum>/` | One museum package in JSON. `data/demo` is a fictional museum for the tests |
| `scripts/build-catalog.ts` | Loads the packages into SQLite, checks them and exports `public/museums/` |
| `scripts/prado/` | Python tools of the Prado data: plan, small images, audio recordings |
| `src/catalog/` | The contract (`schema.ts`), the checks (`rules.ts`), `CatalogRepository` and the `Guide` |
| `src/screens/` | The screens and their frame: welcome, guided tour, room, artwork |
| `src/plan/`, `src/room/` | The 2D and 3D plan, and the 3D view of a room |
| `src/route/`, `src/visit/` | The route planner and the visit kept on the device |
| `src/scan/` | The QR scanner inside the guide |
| `tests/` | Unit and integration tests (Vitest); `tests/e2e/` has the browser tests (Playwright) |

## Components

```mermaid
flowchart LR
  subgraph build["Build (npm run catalog, then vite build)"]
    data["data/&lt;museum&gt;/*.json<br>museum package"] --> catalog["scripts/build-catalog.ts<br>SQLite in memory, checks"]
    catalog --> exported["public/museums/<br>index.json, &lt;museum&gt;/museum.json"]
    assets["public/museums/&lt;museum&gt;/<br>images, small images, audio"]
    src["src/ (React, TypeScript)"] --> bundle["dist/ (Vite bundle)"]
  end
  subgraph browser["Phone browser"]
    repo["CatalogRepository<br>src/catalog/repository.ts"] --> guide["Guide<br>rooms, artworks, graph"]
    guide --> screens["Screens<br>welcome, tour, plan, room, artwork"]
    screens --> planner["Route planner<br>src/route/"]
    screens --> visit["Visit store<br>localStorage"]
    screens --> scanner["QR scanner<br>BarcodeDetector or jsQR"]
    screens --> audio["Audio player<br>recordings, browser voice as fallback"]
  end
  exported --> repo
  assets --> screens
  bundle --> browser
```

- `CatalogRepository` is the only part that reads catalogue files. The screens get a `Guide` from it, so a future API client can replace the JSON without changing them.
- The contract is `src/catalog/schema.ts` (Zod). The build and the browser parse the same schema.
- The code holds nothing of one museum. The name, colours, rooms and texts come from the package, and `tests/boundaries.test.ts` fails if `src` names the Prado.

## Data flow of a visit

```mermaid
sequenceDiagram
  participant V as Visitor
  participant A as App (browser)
  participant C as Static files (Vercel)
  V->>A: opens /prado or scans a room QR code
  A->>C: index.json (preloaded by the page)
  A-->>V: welcome: name and three actions
  A->>C: prado/museum.json, cover image
  A-->>V: plan, guided tour, room or artwork
  V->>A: chooses time and interest
  A-->>V: route planned on the phone
  V->>A: arrives at a room (QR code or scanner)
  A->>A: visit saved in localStorage, route moves on
  A->>C: images and audio of that room
```

Nothing about the visit leaves the phone: the requests are GET requests for static files, with no query string, and there are no cookies. The e2e test of a whole route checks it.

## Deployment

```mermaid
flowchart LR
  work["work branch"] -->|pull request, check and e2e| develop["develop"]
  develop -->|every push| preview["Vercel preview<br>musea-git-develop-mdedifers-projects.vercel.app"]
  develop -->|release pull request, check and e2e| main["main"]
  main -->|every push| production["Vercel production<br>musea-guide.vercel.app"]
```

Vercel builds each pushed commit with `npm run build` (its Vite preset) and serves `dist/` from its CDN. `vercel.json` sends every path that is not a file to `index.html` and caches the hashed assets for a year. The details, and how to go back to an earlier version, are in [despliegue.md](despliegue.md).
