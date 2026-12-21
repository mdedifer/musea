# ADR 0001: No backend in the MVP

Status: Accepted. Date: 2026-12-09.

## Context

The visitor only reads the catalogue of a museum. Nobody signs in, writes shared data or pays, and a museum is small enough to send to the phone (the Prado is 84 KB compressed).

## Decision

The MVP has no server code and no database at run time. The catalogue is exported as static JSON and served by Vercel with the app; the route, the visit and the audio run on the phone.

## Alternatives

- A Node API with a database from the start: it would add cost, another point of failure and security to maintain, and give the visitor nothing in the MVP.

## Consequences

- Each correction of the content needs a new build and publication, and the museum cannot edit on its own.
- There are no statistics, and the progress of a visit lives on one phone.
- The API and the database come when museums manage their content or there are accounts. `CatalogRepository` is the bridge: the screens do not change when it calls an API instead of reading JSON.
