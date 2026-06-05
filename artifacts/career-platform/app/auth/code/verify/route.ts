import { NextRequest, NextResponse } from "next/server";
import { getSession, createSession } from "@/lib/session";
import { db } from "@/lib/db";

export const runtime = "nodejs";

export async function POST(request: NextRequest) {
  try {
    const session = await getSession();
    if (!session) {
      return NextResponse.json({ error: "Not authenticated" }, { status: 401 });
    }

    const body = await request.json();
    const code: string = (body.code ?? "").trim().toLowerCase();
    const deviceId: string = (body.deviceId ?? "").trim();

    if (!code || !deviceId) {
      return NextResponse.json(
        { error: "Access code and device ID are required" },
        { status: 400 }
      );
    }

    // ── Code lookup ───────────────────────────────────────────────────────────
    const accessCode = await db.accessCode.findUnique({ where: { code } });

    if (!accessCode) {
      return NextResponse.json({ error: "Invalid access code" }, { status: 400 });
    }

    // ── Status checks ─────────────────────────────────────────────────────────
    if (accessCode.status === "REVOKED") {
      return NextResponse.json(
        { error: "This access code has been revoked and cannot be used" },
        { status: 400 }
      );
    }
    if (accessCode.status === "USER_USED") {
      return NextResponse.json(
        { error: "This access code has already been used" },
        { status: 400 }
      );
    }

    // ── User state check ──────────────────────────────────────────────────────
    const currentUser = await db.user.findUnique({
      where: { firebaseUid: session.uid },
    });

    if (!currentUser) {
      return NextResponse.json({ error: "User record not found" }, { status: 404 });
    }
    if (currentUser.accessCodeId) {
      return NextResponse.json(
        { error: "Your account is already unlocked" },
        { status: 400 }
      );
    }

    // ── Atomic write: mark code used + bind device ────────────────────────────
    await db.$transaction([
      db.accessCode.update({
        where: { id: accessCode.id },
        data: { status: "USER_USED", usedAt: new Date() },
      }),
      db.user.update({
        where: { firebaseUid: session.uid },
        data: { accessCodeId: accessCode.id, deviceId, role: "USER" },
      }),
    ]);

    // ── Refresh session with hasUnlocked: true ────────────────────────────────
    await createSession({
      ...session,
      hasUnlocked: true,
      hasSelectedStage: false,
      deviceId,
    });

    return NextResponse.json({ success: true });
  } catch (err) {
    console.error("Access code verify error:", err);
    return NextResponse.json(
      { error: "Verification failed. Please try again." },
      { status: 500 }
    );
  }
}
