# ADR 0007: develop as pre-production, main as production

Status: Accepted. Date: 2026-12-21.

## Context

Every merge to `main` was published at once, and the checks were a rule of the team, not enforced by GitHub.

## Decision

`develop` is pre-production: each push deploys to a fixed Vercel preview. `main` is production at musea-guide.vercel.app. A change goes by pull request to `develop`, and a release is a pull request from `develop` to `main`. Both branches are protected: no direct or forced push, administrators included, and the `check` and `e2e` jobs must pass.

## Alternatives

- Keep publishing every merge to `main`.
- Separate test and production environments with their own data: not needed without a backend.

## Consequences

- A change can be seen in pre-production before it reaches visitors.
- Vercel builds again for each environment, so the artifact tested is not the one deployed.
- The details are in [despliegue.md](../despliegue.md).
