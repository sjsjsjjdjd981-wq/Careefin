# careefin

AI-powered career discovery platform for Indian students — invite-only, with Google login, access-code unlocking, and device binding.

## Run & Operate

- `pnpm --filter @workspace/career-platform run dev` — run the Next.js app (port 19996)
- `pnpm --filter @workspace/career-platform run db:push` — push Prisma schema changes
- `pnpm --filter @workspace/career-platform run db:seed` — seed access codes
- `pnpm --filter @workspace/api-server run dev` — run the Express API server (port 8080)
- `pnpm run typecheck` — full typecheck across all packages

## Stack

- pnpm workspaces, Node.js 24, TypeScript 5.9
- Frontend/Backend: Next.js 15 (App Router, Server Components)
- Auth: Firebase Authentication (Google OAuth) + firebase-admin for server-side token verification
- DB: PostgreSQL (Replit managed) + Prisma ORM
- Session: JWT cookies via `jose` (HS256, 7-day expiry)
- Styling: Tailwind CSS v4 + inline styles for premium look

## Where things live

```
artifacts/career-platform/
├── app/
│   ├── page.tsx                  — root redirect
│   ├── layout.tsx                — root layout
│   ├── globals.css               — global styles + CSS vars
│   ├── auth/login/page.tsx       — Google login page
│   ├── auth/unlock/page.tsx      — access code unlock screen
│   ├── dashboard/page.tsx        — navigation hub (links to report/profile/liked)
│   ├── report/page.tsx           — career recommendations screen only
│   ├── profile/page.tsx          — student profile screen (interests, strengths, personality)
│   ├── liked/page.tsx            — saved/liked + priority careers screen
│   ├── admin/page.tsx            — protected admin skeleton
│   └── api/
│       ├── auth/session/route.ts — POST (create session), DELETE (sign out)
│       └── access-code/verify/route.ts — POST (verify + bind access code)
├── components/TopNav.tsx         — sticky nav (sign out, admin link)
├── lib/
│   ├── firebase-client.ts        — client-side Firebase init
│   ├── firebase-admin.ts         — server-side Firebase Admin init
│   ├── db.ts                     — Prisma singleton
│   └── session.ts                — JWT session helpers (create/get/delete)
├── middleware.ts                 — route protection + redirect logic
└── prisma/
    ├── schema.prisma             — User + AccessCode models
    └── seed.ts                   — seeds 10 access codes
```

## Access Code Statuses

- `AVAILABLE` — unused, ready to be claimed
- `USER_USED` — claimed by a regular user
- `ADMIN_USED` — claimed via an ADMIN- prefixed code (grants ADMIN role)
- `REVOKED` — manually revoked, rejected on verify

## Seeded Access Codes (dev)

Regular: `CAREER-ALPHA-001` through `CAREER-ALPHA-005`, `CAREER-BETA-001` through `CAREER-BETA-003`
Admin: `ADMIN-MASTER-001`, `ADMIN-MASTER-002` (grants ADMIN role + admin dashboard access)

## Architecture Decisions

- **Next.js App Router** — server components for protected pages (session read at request time, no client round-trip), client components only where Firebase/browser APIs are needed.
- **JWT cookie sessions** (not Firebase session cookies) — decoupled from Firebase, works fully server-side via `jose`, `httpOnly` so JS can't read them.
- **Single-device binding** — `deviceId` generated in `localStorage` on first visit, stored on the `User` row. A second account cannot claim the same device; a second device cannot claim an already-unlocked account.
- **Admin role via code prefix** — codes starting with `ADMIN-` set `role=ADMIN` and `status=ADMIN_USED`. No separate admin invite flow needed for MVP.
- **Prisma over Drizzle** — project specifies Prisma; schema lives in `prisma/schema.prisma`.

## Product (Part 1)

- Google login via Firebase popup
- Access code unlock screen (invite-only gating)
- Device binding (one account per device, one device per account)
- Session-protected dashboard shell with feature previews
- Admin-only route with user stats and recent user table

## Environment Variables / Secrets Required

| Key | Type | Purpose |
|-----|------|---------|
| `NEXT_PUBLIC_FIREBASE_API_KEY` | env | Firebase client config |
| `NEXT_PUBLIC_FIREBASE_AUTH_DOMAIN` | env | Firebase client config |
| `NEXT_PUBLIC_FIREBASE_PROJECT_ID` | env | Firebase client config |
| `NEXT_PUBLIC_FIREBASE_STORAGE_BUCKET` | env | Firebase client config |
| `NEXT_PUBLIC_FIREBASE_MESSAGING_SENDER_ID` | env | Firebase client config |
| `NEXT_PUBLIC_FIREBASE_APP_ID` | env | Firebase client config |
| `FIREBASE_SERVICE_ACCOUNT_KEY` | secret | Firebase Admin SDK (JSON string) |
| `SESSION_SECRET` | secret | JWT signing key |
| `DATABASE_URL` | secret | PostgreSQL connection (Replit managed) |

## Gotchas

- `NEXT_PUBLIC_` vars must be set as env vars (not secrets) so Next.js can embed them at build time.
- `firebase-client.ts` is `"use client"` — never import it from server components.
- Always run `db:push` after changing `prisma/schema.prisma`, then restart the workflow.
- The shared proxy routes `/` to the career-platform app (port 19996). The API server is on `/api` (port 8080) — these are separate services.

## User preferences

_Populate as you build — explicit user instructions worth remembering across sessions._
