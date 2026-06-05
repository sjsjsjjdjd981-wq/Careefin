import { NextRequest, NextResponse } from "next/server";
import { getSession } from "@/lib/session";
import { db } from "@/lib/db";
import {
  generateMCQQuestion,
  QuotaExceededError,
  TOTAL_QUESTIONS,
  type InterviewLanguage,
  type MCQOption,
} from "@/lib/gemini";
import { generateAndSaveProfile } from "@/lib/profileGeneration";

export async function POST(
  req: NextRequest,
  { params }: { params: Promise<{ sessionId: string }> }
) {
  const session = await getSession();
  if (!session) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });

  const { sessionId } = await params;
  const body = await req.json().catch(() => ({}));

  // ── Parse answer payload ──────────────────────────────────────────────────
  const selectedOptionIds: string[] = Array.isArray(body.selectedOptionIds) ? body.selectedOptionIds : [];
  const submittedOptions: MCQOption[] = Array.isArray(body.options) ? body.options : [];
  const multipleSelectEnabled: boolean = body.multipleSelectEnabled === true;
  const otherText: string = typeof body.otherText === "string" ? body.otherText.trim() : "";

  // Build human-readable answerText for profile generation
  const hasOther = selectedOptionIds.includes("other");
  const chosenTexts = selectedOptionIds
    .filter((id) => id !== "other")
    .map((id) => submittedOptions.find((o) => o.id === id)?.text)
    .filter(Boolean) as string[];
  if (hasOther && otherText) chosenTexts.push(otherText);

  const answerText = chosenTexts.join(" / ");

  if (!answerText || answerText.length < 1) {
    return NextResponse.json({ error: "Answer cannot be empty" }, { status: 400 });
  }

  // ── Load session ──────────────────────────────────────────────────────────
  const interviewSession = await db.interviewSession.findUnique({
    where: { id: sessionId },
    include: { stageProfile: true, questions: { orderBy: { questionNo: "asc" } } },
  });
  if (!interviewSession) return NextResponse.json({ error: "Session not found" }, { status: 404 });

  const user = await db.user.findUnique({ where: { firebaseUid: session.uid } });
  if (!user || interviewSession.userId !== user.id)
    return NextResponse.json({ error: "Forbidden" }, { status: 403 });

  if (interviewSession.status === "COMPLETED")
    return NextResponse.json({ completed: true, alreadyDone: true });

  const language = (interviewSession.language as InterviewLanguage) ?? "english";
  const { stageProfile } = interviewSession;

  // ── Find current unanswered question ──────────────────────────────────────
  const currentQuestion = interviewSession.questions.find((q) => q.answerText === null);

  // ── Recovery: answer saved but next question generation previously failed ─
  if (!currentQuestion) {
    const answered = interviewSession.questions.filter((q) => q.answerText !== null);
    if (answered.length >= TOTAL_QUESTIONS) {
      await db.interviewSession.update({ where: { id: sessionId }, data: { status: "COMPLETED", completedAt: new Date() } });
      await triggerProfileGeneration(sessionId, user.id, stageProfile);
      return NextResponse.json({ completed: true });
    }

    const nextNo = answered[answered.length - 1].questionNo + 1;
    const history = answered.map((q) => ({ question: q.questionText, answer: q.answerText! }));

    const mcq = await generateMCQQuestion({ stage: stageProfile.stage, stream: stageProfile.stream, subjects: stageProfile.subjects, graduationDegree: stageProfile.graduationDegree, history, questionNo: nextNo, language });
    const nextQ = await db.interviewQuestion.create({ data: { sessionId, questionNo: nextNo, questionText: mcq.questionText, options: mcq.options, selectedOptionIds: [] } });
    return NextResponse.json({ completed: false, question: nextQ, totalQuestions: TOTAL_QUESTIONS });
  }

  // ── Save this answer ──────────────────────────────────────────────────────
  await db.interviewQuestion.update({
    where: { id: currentQuestion.id },
    data: {
      answerText,
      selectedOptionIds,
      otherText: hasOther ? otherText : null,
      multipleSelectEnabled,
      answeredAt: new Date(),
    },
  });

  const nextQuestionNo = currentQuestion.questionNo + 1;

  if (nextQuestionNo > TOTAL_QUESTIONS) {
    await db.interviewSession.update({ where: { id: sessionId }, data: { status: "COMPLETED", completedAt: new Date() } });
    await triggerProfileGeneration(sessionId, user.id, stageProfile);
    return NextResponse.json({ completed: true });
  }

  // ── Generate next MCQ question ────────────────────────────────────────────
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
        selectedOptionIds: [],
      },
    });

    return NextResponse.json({ completed: false, question: nextQuestion, totalQuestions: TOTAL_QUESTIONS });
  } catch (err) {
    if (err instanceof QuotaExceededError)
      return NextResponse.json({ error: "quota_exceeded", message: "AI is temporarily unavailable. Please try again in a few hours." }, { status: 503 });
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
