import { NextRequest, NextResponse } from "next/server";
import { getSession } from "@/lib/session";
import { db } from "@/lib/db";
import { generateMCQQuestion, QuotaExceededError, TOTAL_QUESTIONS, type InterviewLanguage, type MCQOption } from "@/lib/gemini";
import { generateAndSaveProfile } from "@/lib/profileGeneration";

export async function POST(
  req: NextRequest,
  { params }: { params: Promise<{ sessionId: string }> }
) {
  const session = await getSession();
  if (!session) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  const { sessionId } = await params;

  const body = await req.json().catch(() => ({}));

  // Support both MCQ answers (selectedOptionIds + options) and legacy text answers
  const selectedOptionIds: string[] = Array.isArray(body.selectedOptionIds) ? body.selectedOptionIds : [];
  const submittedOptions: MCQOption[] = Array.isArray(body.options) ? body.options : [];

  // Derive human-readable answerText from selected options
  let answerText: string = (body.answerText ?? "").trim();
  if (selectedOptionIds.length > 0 && submittedOptions.length > 0) {
    const selectedTexts = selectedOptionIds
      .map((id) => submittedOptions.find((o) => o.id === id)?.text)
      .filter(Boolean);
    if (selectedTexts.length > 0) {
      answerText = selectedTexts.join(" / ");
    }
  }

  if (!answerText || answerText.length < 1) {
    return NextResponse.json({ error: "Answer cannot be empty" }, { status: 400 });
  }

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

  if (interviewSession.status === "COMPLETED") {
    return NextResponse.json({ completed: true, alreadyDone: true });
  }

  const language = (interviewSession.language as InterviewLanguage) ?? "english";
  const { stageProfile } = interviewSession;

  // ── Find current unanswered question ──────────────────────────────────────
  const currentQuestion = interviewSession.questions.find((q) => q.answerText === null);

  // ── Recovery: answer already saved but next question generation failed ─────
  if (!currentQuestion) {
    const answeredQuestions = interviewSession.questions.filter((q) => q.answerText !== null);
    const answeredCount = answeredQuestions.length;

    if (answeredCount >= TOTAL_QUESTIONS) {
      await db.interviewSession.update({
        where: { id: sessionId },
        data: { status: "COMPLETED", completedAt: new Date() },
      });
      await triggerProfileGeneration(sessionId, user.id, stageProfile);
      return NextResponse.json({ completed: true });
    }

    const lastAnswered = answeredQuestions[answeredQuestions.length - 1];
    const nextQuestionNo = lastAnswered.questionNo + 1;
    const history = answeredQuestions.map((q) => ({
      question: q.questionText,
      answer: q.answerText!,
    }));

    const mcq = await generateMCQQuestion({
      stage: stageProfile.stage,
      stream: stageProfile.stream,
      subjects: stageProfile.subjects,
      graduationDegree: stageProfile.graduationDegree,
      history,
      questionNo: nextQuestionNo,
      language,
    });

    const nextQuestion = await db.interviewQuestion.create({
      data: {
        sessionId,
        questionNo: nextQuestionNo,
        questionText: mcq.questionText,
        options: mcq.options,
        selectionMode: mcq.selectionMode,
        selectedOptionIds: [],
      },
    });

    return NextResponse.json({ completed: false, question: nextQuestion, totalQuestions: TOTAL_QUESTIONS });
  }

  // ── Normal flow: save answer ───────────────────────────────────────────────
  await db.interviewQuestion.update({
    where: { id: currentQuestion.id },
    data: {
      answerText,
      selectedOptionIds,
      answeredAt: new Date(),
    },
  });

  const nextQuestionNo = currentQuestion.questionNo + 1;

  if (nextQuestionNo > TOTAL_QUESTIONS) {
    await db.interviewSession.update({
      where: { id: sessionId },
      data: { status: "COMPLETED", completedAt: new Date() },
    });
    await triggerProfileGeneration(sessionId, user.id, stageProfile);
    return NextResponse.json({ completed: true });
  }

  // ── Generate next MCQ question ─────────────────────────────────────────────
  const history = interviewSession.questions
    .filter((q) => q.answerText !== null)
    .map((q) => ({ question: q.questionText, answer: q.answerText! }));
  history.push({ question: currentQuestion.questionText, answer: answerText });

  try {
    const mcq = await generateMCQQuestion({
      stage: stageProfile.stage,
      stream: stageProfile.stream,
      subjects: stageProfile.subjects,
      graduationDegree: stageProfile.graduationDegree,
      history,
      questionNo: nextQuestionNo,
      language,
    });

    const nextQuestion = await db.interviewQuestion.create({
      data: {
        sessionId,
        questionNo: nextQuestionNo,
        questionText: mcq.questionText,
        options: mcq.options,
        selectionMode: mcq.selectionMode,
        selectedOptionIds: [],
      },
    });

    return NextResponse.json({ completed: false, question: nextQuestion, totalQuestions: TOTAL_QUESTIONS });
  } catch (err) {
    if (err instanceof QuotaExceededError) {
      return NextResponse.json(
        { error: "quota_exceeded", message: "AI is temporarily unavailable. Please try again in a few hours." },
        { status: 503 }
      );
    }
    throw err;
  }
}

async function triggerProfileGeneration(
  sessionId: string,
  userId: string,
  stageProfile: { stage: string; stream: string | null; subjects: string[]; graduationDegree: string | null }
): Promise<void> {
  const existing = await db.studentProfile.findUnique({ where: { sessionId } });
  if (existing) return;

  const newProfile = await db.studentProfile.create({
    data: {
      userId,
      sessionId,
      status: "PENDING",
      stage: stageProfile.stage,
      stream: stageProfile.stream,
      subjects: stageProfile.subjects,
      graduationDegree: stageProfile.graduationDegree,
      interests: [],
      strengths: [],
      dislikes: [],
      motivations: [],
      constraints: [],
      personalityNotes: [],
      careerAvoidance: [],
    },
  });

  generateAndSaveProfile(newProfile.id).catch((err) =>
    console.error("[answer route] Profile generation error:", err)
  );
}
