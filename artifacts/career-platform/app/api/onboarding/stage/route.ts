import { NextRequest, NextResponse } from "next/server";
import { getSession, createSession } from "@/lib/session";
import { db } from "@/lib/db";

export const runtime = "nodejs";

const VALID_STAGES = ["below_10th", "10th_passed", "12th_passed", "graduation"];
const VALID_STREAMS = ["Science", "Commerce", "Arts"];

export async function POST(request: NextRequest) {
  try {
    const session = await getSession();
    if (!session || !session.hasUnlocked) {
      return NextResponse.json({ error: "Not authenticated" }, { status: 401 });
    }

    const body = await request.json();
    const { stage, stream, subjects, graduationDegree } = body as {
      stage: string;
      stream?: string;
      subjects?: string[];
      graduationDegree?: string;
    };

    // ── Validate stage ────────────────────────────────────────────────────────
    if (!stage || !VALID_STAGES.includes(stage)) {
      return NextResponse.json({ error: "Invalid stage" }, { status: 400 });
    }

    // ── Validate 12th fields ──────────────────────────────────────────────────
    if (stage === "12th_passed") {
      if (!stream || !VALID_STREAMS.includes(stream)) {
        return NextResponse.json({ error: "Stream is required for 12th passed" }, { status: 400 });
      }
      if (!subjects || subjects.length === 0) {
        return NextResponse.json({ error: "Select at least one subject" }, { status: 400 });
      }
    }

    // ── Validate graduation fields ────────────────────────────────────────────
    if (stage === "graduation") {
      if (!graduationDegree || graduationDegree.trim().length < 2) {
        return NextResponse.json({ error: "Please enter your degree" }, { status: 400 });
      }
    }

    // ── Look up user ──────────────────────────────────────────────────────────
    const user = await db.user.findUnique({ where: { firebaseUid: session.uid } });
    if (!user) {
      return NextResponse.json({ error: "User not found" }, { status: 404 });
    }

    // ── Upsert stage profile (allow re-doing onboarding later if needed) ──────
    const stageProfile = await db.stageProfile.upsert({
      where: { userId: user.id },
      create: {
        userId: user.id,
        stage,
        stream: stage === "12th_passed" ? stream ?? null : null,
        subjects: stage === "12th_passed" ? (subjects ?? []) : [],
        graduationDegree: stage === "graduation" ? (graduationDegree?.trim() ?? null) : null,
      },
      update: {
        stage,
        stream: stage === "12th_passed" ? stream ?? null : null,
        subjects: stage === "12th_passed" ? (subjects ?? []) : [],
        graduationDegree: stage === "graduation" ? (graduationDegree?.trim() ?? null) : null,
      },
    });

    // ── Create interview session ───────────────────────────────────────────────
    const interviewSession = await db.interviewSession.create({
      data: {
        userId: user.id,
        stageProfileId: stageProfile.id,
        status: "IN_PROGRESS",
      },
    });

    // ── Refresh JWT with hasSelectedStage = true ──────────────────────────────
    await createSession({
      ...session,
      hasSelectedStage: true,
    });

    return NextResponse.json({ sessionId: interviewSession.id });
  } catch (err) {
    console.error("Stage onboarding error:", err);
    return NextResponse.json({ error: "Failed to save your profile. Please try again." }, { status: 500 });
  }
}
