import { NextResponse } from "next/server";
import { getSession } from "@/lib/session";
import { db } from "@/lib/db";
import { generateAndSaveRecommendations } from "@/lib/recommendationGeneration";

/**
 * Kicks off (or retries) career recommendation generation for the signed-in
 * user's latest completed interview. Idempotent — the generator atomically
 * claims the job, so repeated calls are safe.
 */
export async function POST() {
  const session = await getSession();
  if (!session || !session.hasUnlocked) {
    return NextResponse.json({ error: "unauthorized" }, { status: 401 });
  }

  const user = await db.user.findUnique({
    where: { firebaseUid: session.uid },
    include: {
      sessions: {
        where: { status: "COMPLETED" },
        orderBy: { completedAt: "desc" },
        take: 1,
        include: { studentProfile: { include: { recommendation: true } } },
      },
    },
  });

  const profile = user?.sessions[0]?.studentProfile ?? null;
  if (!profile || profile.status !== "READY") {
    return NextResponse.json({ status: "profile_not_ready" }, { status: 409 });
  }

  const rec = profile.recommendation;
  if (!rec) {
    return NextResponse.json({ status: "no_result" }, { status: 409 });
  }

  if (rec.status === "READY") {
    return NextResponse.json({ status: "ready" });
  }

  if (rec.status === "PENDING" || rec.status === "FAILED") {
    // Fire-and-forget — the dev server stays alive to finish the work.
    generateAndSaveRecommendations(rec.id).catch((err) =>
      console.error("[recommendations/generate] error:", err),
    );
  }

  return NextResponse.json({ status: "generating" });
}
