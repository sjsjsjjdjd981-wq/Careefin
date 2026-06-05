import { NextRequest, NextResponse } from "next/server";
import { getSession } from "@/lib/session";
import { db } from "@/lib/db";

export async function GET(
  _req: NextRequest,
  { params }: { params: Promise<{ sessionId: string }> }
) {
  const session = await getSession();
  if (!session) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  const { sessionId } = await params;

  const interviewSession = await db.interviewSession.findUnique({
    where: { id: sessionId },
    include: {
      stageProfile: true,
      questions: { orderBy: { questionNo: "asc" } },
    },
  });

  if (!interviewSession) {
    return NextResponse.json({ error: "Session not found" }, { status: 404 });
  }

  // session.uid is Firebase UID; look up the DB user to compare by cuid
  const user = await db.user.findUnique({ where: { firebaseUid: session.uid } });
  if (!user || interviewSession.userId !== user.id) {
    return NextResponse.json({ error: "Forbidden" }, { status: 403 });
  }

  // Find the current unanswered question (if any)
  const currentQuestion = interviewSession.questions.find(
    (q) => q.answerText === null
  ) ?? null;

  return NextResponse.json({
    session: {
      id: interviewSession.id,
      status: interviewSession.status,
      startedAt: interviewSession.startedAt,
      completedAt: interviewSession.completedAt,
    },
    stageProfile: interviewSession.stageProfile,
    questions: interviewSession.questions,
    currentQuestion,
    totalQuestions: 15,
    answeredCount: interviewSession.questions.filter((q) => q.answerText !== null).length,
  });
}
