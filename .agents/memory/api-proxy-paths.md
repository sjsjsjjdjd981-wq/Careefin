---
name: career-platform API proxy paths
description: Why every new /api/* route in the Next app must be added to artifact.toml service paths.
---

# career-platform /api proxy routing

The `career-platform` Next.js app and the shared `api-server` both serve under `/api`.
The api-server claims `/api` broadly; career-platform lists **specific** `/api/<prefix>`
entries in its `.replit-artifact/artifact.toml` `[[services]].paths`.

**Rule:** any new API route group the Next app serves (e.g. `/api/interactions`,
`/api/recommendations`) MUST be added to career-platform's `paths` list, or the shared
proxy routes those requests to the api-server instead (most-specific-match wins, and
the unlisted prefix only matches api-server's `/api`). Symptom: the endpoint exists in
the Next app but returns api-server's 404/responses through `localhost:80`.

**How to apply:** edit paths only via the artifacts skill temp-file flow
(`verifyAndReplaceArtifactToml`), never edit `artifact.toml` directly, then restart the
`artifacts/career-platform: web` workflow for the proxy change to take effect.
