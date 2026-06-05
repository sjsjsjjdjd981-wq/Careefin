import { NextRequest, NextResponse } from "next/server";
import { jwtVerify } from "jose";

const USER_COOKIE = "cp_session";

// API paths — always pass through; they enforce their own auth
const API_PREFIXES = ["/auth/session", "/auth/code/verify", "/api/"];

function getUserSecret(): Uint8Array {
  const s = process.env.SESSION_SECRET;
  if (!s) throw new Error("SESSION_SECRET not set");
  return new TextEncoder().encode(s);
}

export async function middleware(request: NextRequest) {
  const { pathname } = request.nextUrl;

  // Always pass Next.js internals
  if (pathname.startsWith("/_next/") || pathname.startsWith("/favicon")) {
    return NextResponse.next();
  }

  // Pass through API routes
  if (API_PREFIXES.some((p) => pathname === p || pathname.startsWith(p))) {
    return NextResponse.next();
  }

  const token = request.cookies.get(USER_COOKIE)?.value;

  // ── No session ──────────────────────────────────────────────────────────────
  if (!token) {
    if (pathname.startsWith("/auth/login")) return NextResponse.next();
    return NextResponse.redirect(new URL("/auth/login", request.url));
  }

  // ── Session exists — verify ─────────────────────────────────────────────────
  try {
    const { payload } = await jwtVerify(token, getUserSecret());
    const session = payload as {
      uid: string;
      hasUnlocked: boolean;
      hasSelectedStage: boolean;
    };

    const { hasUnlocked, hasSelectedStage } = session;

    // Logged-in user hitting login → redirect away
    if (pathname.startsWith("/auth/login")) {
      return NextResponse.redirect(
        new URL(
          !hasUnlocked
            ? "/auth/unlock"
            : !hasSelectedStage
              ? "/onboarding/stage"
              : "/dashboard",
          request.url
        )
      );
    }

    // Root redirect
    if (pathname === "/") {
      return NextResponse.redirect(
        new URL(
          !hasUnlocked
            ? "/auth/unlock"
            : !hasSelectedStage
              ? "/onboarding/stage"
              : "/dashboard",
          request.url
        )
      );
    }

    // /auth/unlock — only for users who haven't redeemed a code
    if (pathname.startsWith("/auth/unlock")) {
      if (hasUnlocked) {
        return NextResponse.redirect(
          new URL(!hasSelectedStage ? "/onboarding/stage" : "/dashboard", request.url)
        );
      }
      return NextResponse.next();
    }

    // All pages beyond here require a valid access code
    if (!hasUnlocked) {
      return NextResponse.redirect(new URL("/auth/unlock", request.url));
    }

    // /onboarding/stage — only for users who haven't selected a stage yet
    if (pathname.startsWith("/onboarding/stage")) {
      if (hasSelectedStage) {
        return NextResponse.redirect(new URL("/dashboard", request.url));
      }
      return NextResponse.next();
    }

    // /interview and /dashboard require stage selected
    if (!hasSelectedStage) {
      return NextResponse.redirect(new URL("/onboarding/stage", request.url));
    }

    return NextResponse.next();
  } catch {
    const res = NextResponse.redirect(new URL("/auth/login", request.url));
    res.cookies.delete(USER_COOKIE);
    return res;
  }
}

export const config = {
  matcher: ["/((?!_next/static|_next/image|favicon.ico).*)"],
};
