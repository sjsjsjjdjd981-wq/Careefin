---
name: careefin Part 2A architecture
description: Stage selection + interview session design decisions for the onboarding flow.
---

# careefin Part 2A — Stage Selection & Interview Session

## User flow (post Part 2A)
login → access-code unlock → `/onboarding/stage` → POST `/api/onboarding/stage` → `/interview?session=<id>`

## JWT session flags
`hasUnlocked` and `hasSelectedStage` are both stored in the `cp_session` cookie (HS256 JWT).
Middleware enforces: unlock → stage → interview/dashboard. Each step is gated in `middleware.ts`.

**Why:** Avoids extra DB lookup on every request; middleware can gate routes purely from the JWT.

**How to apply:** Whenever adding a new required onboarding step, add a boolean flag to `SessionPayload` in `lib/session.ts`, update `createSession` calls in both `auth/session/route.ts` and `auth/code/verify/route.ts`, and add gating in `middleware.ts`.

## DB models
- `StageProfile` — one per user (`userId` unique), stores `stage`, `stream`, `subjects` (String[]), `graduationDegree`.
- `InterviewSession` — one per attempt, FK to both `User` and `StageProfile`.
- `User` now has `stageProfile StageProfile?` and `sessions InterviewSession[]` relations.

## Stage values (string enum stored as plain String in Prisma)
`"below_10th"` | `"10th_passed"` | `"12th_passed"` | `"graduation"`

## Streams (for 12th_passed)
`"Science"` | `"Commerce"` | `"Arts"`

## Subjects per stream (server-validated in API, also listed client-side)
- Science: Physics, Chemistry, Mathematics, Biology, Computer Science, English, Physical Education
- Commerce: Accountancy, Business Studies, Economics, Mathematics, Computer Science, English, Entrepreneurship
- Arts: History, Geography, Political Science, Sociology, Psychology, English Literature, Fine Arts, Music

## API route
`POST /api/onboarding/stage` — upserts `StageProfile` + creates `InterviewSession`, then refreshes JWT with `hasSelectedStage: true`. Returns `{ sessionId }`.

## Interview page
`/interview?session=<id>` is a placeholder server component for Part 2B. Requires `hasSelectedStage: true` in session.

## Middleware API passthrough
`API_PREFIXES = ["/auth/session", "/auth/code/verify", "/api/"]` — all `/api/*` paths pass through.

## Career recommendation engine (Part 2B)

- Schema mapping: `RecommendationSection` rank 1/2/3 = the 3 ranked modes (Best/2nd/3rd for you). `RecommendationCategory` = AI-decided groupings. `CareerCard` = careers (18 descriptive fields + 1–7 `recommendationRating`).
- Generation is **per-mode** (3 sequential Gemini calls), passing already-used career names forward as `excludeCareers` to reduce cross-mode dupes. Retry-once-per-model on invalid JSON, with model fallback chain (see `gemini-integration.md`).
- Transient status **`GENERATING`** (not in the original PENDING|READY|FAILED set) acts as a lock. Job claimed atomically via `updateMany` PENDING|FAILED→GENERATING before any work. READY only after the full persist transaction succeeds; FAILED on any error.

### Mandatory-output enforcement (don't weaken)
**Why:** User requires every mode to contain a "Government Career Options" category, validated output, and retry-on-invalid.
**How to apply:**
- `validateRecMode()` in `gemini.ts` is the retry trigger — it rejects a mode missing a government category (matched by `isGovernmentCategory()` regex: government|public sector|civil service|govt) or with incomplete cards. Failing validation drives the retry-once; persistent failure → whole batch FAILED.
- `dedupeAndNormalize()` in `recommendationGeneration.ts` runs **before** persistence: renames any government-ish category to canonical "Government Career Options", and drops duplicate careers across modes — BUT always keeps ≥1 card per category so the mandatory government section can never be deduped away.
- Rating is **clamped** (1–7) at save rather than rejected, to avoid burning quota on otherwise-valid output.
