import { db } from "./db";
import { generateStudentProfile } from "./gemini";
import { generateAndSaveRecommendations } from "./recommendationGeneration";

/**
 * Fire-and-forget: generates the student profile from completed interview Q&A,
 * saves it to the DB, and creates the RecommendationResult placeholder.
 * Called without awaiting — the answer route returns immediately.
 */
export async function generateAndSaveProfile(profileId: string): Promise<void> {
  // Re-fetch everything fresh — by the time this runs, all answers are saved
  const profile = await db.studentProfile.findUnique({
    where: { id: profileId },
    include: {
      session: {
        include: {
          questions: { orderBy: { questionNo: "asc" } },
        },
      },
    },
  });

  if (!profile) {
    console.error(`[profileGeneration] Profile not found: ${profileId}`);
    return;
  }

  // Only process PENDING profiles — guard against duplicate triggers
  if (profile.status !== "PENDING") return;

  const qa = profile.session.questions
    .filter((q) => q.answerText !== null)
    .map((q) => ({ question: q.questionText, answer: q.answerText! }));

  if (qa.length === 0) {
    console.error(`[profileGeneration] No answered questions for profile ${profileId}`);
    await db.studentProfile.update({
      where: { id: profileId },
      data: { status: "FAILED" },
    });
    return;
  }

  try {
    const data = await generateStudentProfile({
      stage: profile.stage,
      stream: profile.stream,
      subjects: profile.subjects,
      graduationDegree: profile.graduationDegree,
      qa,
    });

    await db.studentProfile.update({
      where: { id: profileId },
      data: {
        status: "READY",
        generatedAt: new Date(),
        narrativeSummary: data.narrativeSummary,
        interests: data.interests,
        strengths: data.strengths,
        dislikes: data.dislikes,
        learningStyle: data.learningStyle,
        workingStyle: data.workingStyle,
        peopleVsSystems: data.peopleVsSystems,
        creativityVsLogic: data.creativityVsLogic,
        stabilityVsFreedom: data.stabilityVsFreedom,
        financialMindset: data.financialMindset,
        studyPatience: data.studyPatience,
        pressureHandling: data.pressureHandling,
        motivations: data.motivations,
        futureGoals: data.futureGoals,
        constraints: data.constraints,
        personalityNotes: data.personalityNotes,
        careerAvoidance: data.careerAvoidance,
        confidenceScore: data.confidenceScore,
      },
    });

    // Create recommendation placeholder — PENDING until career cards are generated
    const recResult = await db.recommendationResult.create({
      data: { profileId, status: "PENDING" },
    });

    console.log(`[profileGeneration] Profile ready: ${profileId}`);

    // Fire-and-forget: generate career recommendations now that the profile is ready
    generateAndSaveRecommendations(recResult.id).catch((err) =>
      console.error("[profileGeneration] Recommendation generation error:", err),
    );
  } catch (err) {
    console.error(`[profileGeneration] Generation failed for ${profileId}:`, err);
    await db.studentProfile.update({
      where: { id: profileId },
      data: { status: "FAILED" },
    });
  }
}
