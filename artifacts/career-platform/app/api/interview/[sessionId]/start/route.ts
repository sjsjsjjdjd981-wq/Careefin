import { NextRequest, NextResponse } from "next/server";
import { getSession } from "@/lib/session";
import { db } from "@/lib/db";
import { generateMCQQuestion, QuotaExceededError, TOTAL_QUESTIONS, type InterviewLanguage } from "@/lib/gemini";

const VALID_LANGUAGES: InterviewLanguage[] = ["english", "hindi", "hinglish"];

export async function POST(
  req: NextRequest,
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

  const user = await db.user.findUnique({ where: { firebaseUid: session.uid } });
  if (!user || interviewSession.userId !== user.id) {
    return NextResponse.json({ error: "Forbidden" }, { status: 403 });
  }

  // If questions already exist, resume instead of restarting
  if (interviewSession.questions.length > 0) {
    const currentQuestion = interviewSession.questions.find((q) => q.answerText === null);
    return NextResponse.json({
      question: currentQuestion ?? interviewSession.questions[interviewSession.questions.length - 1],
      language: interviewSession.language,
      alreadyStarted: true,
      totalQuestions: TOTAL_QUESTIONS,
    });
  }

  // Read language from body (default english)
  const body = await req.json().catch(() => ({}));
  const language: InterviewLanguage = VALID_LANGUAGES.includes(body.language)
    ? body.language
    : "english";

  await db.interviewSession.update({
    where: { id: sessionId },
    data: { language },
  });

  const { stageProfile } = interviewSession;

  try {
    const mcq = await generateMCQQuestion({
      stage: stageProfile.stage,
      stream: stageProfile.stream,
      subjects: stageProfile.subjects,
      graduationDegree: stageProfile.graduationDegree,
      history: [],
      questionNo: 1,
      language,
    });

    const question = await db.interviewQuestion.create({
      data: {
        sessionId,
        questionNo: 1,
        questionText: mcq.questionText,
        options: mcq.options,
        selectionMode: mcq.selectionMode,
        selectedOptionIds: [],
      },
    });

    return NextResponse.json({ question, language, totalQuestions: TOTAL_QUESTIONS });
  } catch (err) {
    if (err instanceof QuotaExceededError) {
      return NextResponse.json(
        { error: "quota_exceeded", message: "AI is temporarily unavailable." },
        { status: 503 }
      );
    }
    throw err;
  }
}
