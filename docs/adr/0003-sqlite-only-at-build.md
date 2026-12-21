# ADR 0003: SQLite only while building the catalogue

Status: Accepted. Date: 2026-12-09.

## Context

Zod checks the shape of each file, but not the references between them: a room on a floor that does not exist, a door to an unknown room, an artwork of an unknown artist.

## Decision

`scripts/build-catalog.ts` loads every package into SQLite in memory (`node:sqlite`), with foreign keys, `CHECK` rules and `STRICT` types from `scripts/schema.sql`, and exports the JSON from it. SQLite does not exist at run time.

## Alternatives

- Hand-written reference checks.
- A database in production, which ADR 0001 rules out.

## Consequences

- Broken references stop the build, so they never reach a visitor.
- `node:sqlite` is a release candidate in Node 24; it only runs during the build, so a failure stops a publication, not a visit.
- The same tables can move to PostgreSQL when there is a backend.
