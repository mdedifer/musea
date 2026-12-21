---
estado: vivo
---
# Environments, CI/CD and rollback

## Environments

| Environment | Branch | Address | Who can open it |
|---|---|---|---|
| Development and pre-production | `develop` | https://musea-git-develop-mdedifers-projects.vercel.app | Members of the Vercel account, signed in (Vercel Authentication) |
| Production | `main` | https://musea-guide.vercel.app | Everyone |

Vercel (framework preset Vite, so `npm run build` and `dist/`) builds every pushed branch as a preview, and each branch keeps a fixed address of the form `musea-git-<branch>-mdedifers-projects.vercel.app`. Only `main` is the production branch of the Vercel project, so nothing else reaches musea-guide.vercel.app.

## Flow of a change

1. Work on a branch and open a pull request to `develop`.
2. GitHub runs the `CI` workflow (`.github/workflows/ci.yml`) on the pull request. `develop` accepts the merge only when its two jobs pass:
   - `check`: `npm ci` and `npm run check` (catalogue, types, unit and integration tests, build).
   - `e2e`: the build and `npm run e2e` in a headless Chromium on a 360 px phone. The report is kept for 14 days as an artifact.
3. The merge deploys the preview. The team checks the change there.
4. A release is a pull request from `develop` to `main`, with the same two jobs required. The merge deploys production.

`main` and `develop` are protected in GitHub: no direct push, no force push, no deletion, and the `check` and `e2e` jobs must pass before a merge. The rules also apply to administrators. A pull request needs no approval from a second person, and the branch does not need to be up to date with its base.

The workflow also runs on every push to `main` and `develop`.

## What is not there yet

- Vercel builds again for each environment. The artifact tested in CI is not the one that is deployed ("build once, deploy many" is not met).
- There is no automatic smoke test against the preview or production after a deployment.

## Rollback

Every production deployment stays in Vercel. To go back, promote the previous production deployment in the Vercel dashboard (Instant Rollback) or with `vercel rollback`; it takes effect at once, without a build. Then revert the change in `main` through a pull request, so the code and the site agree again. No rollback has been needed so far.
