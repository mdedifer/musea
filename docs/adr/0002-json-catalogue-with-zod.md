# ADR 0002: A museum is a JSON package validated with Zod

Status: Accepted. Date: 2026-12-09.

## Context

The catalogue is the contract between the data, the app, the tests and the QR codes. The same format has to be checked when the catalogue is built and when the browser reads it.

## Decision

Each museum is a folder of JSON files in `data/<museum>/`. `src/catalog/schema.ts` defines its format with Zod, and the build and the browser parse it with the same schema.

## Alternatives

- Hand-written checks: two definitions of the format, which drift apart.

## Consequences

- One definition gives both the check and the TypeScript type.
- A change of the schema is a change of contract: it is agreed first, because data, app, tests and QR codes depend on it.
