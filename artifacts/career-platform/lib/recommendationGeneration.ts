import { db } from "./db";
import {
  generateRecommendationMode,
  isGovernmentCategory,
  type ProfileForRec,
  type RecModeData,
} from "./gemini";

const MODE_TITLES: Record<number, string> = {
  1: "Best for you",
  2: "2nd best for you",
  3: "3rd best for you",
};

const GOVERNMENT_CATEGORY_NAME = "Government Career Options";

function clampRating(n: number): number {
  if (typeof n !== "number" || Number.isNaN(n)) return 4;
  return Math.max(1, Math.min(7, Math.round(n)));
}

function normalizeName(s: string): string {
  return s.trim().toLowerCase().replace(/\s+/g, " ");
}

/**
 * Deterministically clean generated modes before persistence:
 * - normalise government category names to the canonical label
 * - drop duplicate careers across modes (and within a mode), while always
 *   preserving at least one card per category so no category (incl. government)
 *   silently disappears.
 */
function dedupeAndNormalize(modes: { rank: number; data: RecModeData }[]): {
  rank: number;
  data: RecModeData;
}[] {
  const seen = new Set<string>();

  for (const { data } of modes) {
    for (const cat of data.categories) {
      if (isGovernmentCategory(cat.name)) cat.name = GOVERNMENT_CATEGORY_NAME;

      const kept: typeof cat.cards = [];
      for (const card of cat.cards) {
        const key = normalizeName(card.careerName);
        if (!seen.has(key)) kept.push(card);
      }
      // Preserve the category even if every card was a duplicate.
      if (kept.length === 0 && cat.cards.length > 0) kept.push(cat.cards[0]);

      for (const card of kept) seen.add(normalizeName(card.careerName));
      cat.cards = kept;
    }
  }

  return modes;
}

/**
 * Fire-and-forget: reads a READY StudentProfile, generates 3 ranked recommendation
 * modes via Gemini (eligibility-first), saves sections → categories → cards, and
 * flips the RecommendationResult to READY only on full success.
 */
export async function generateAndSaveRecommendations(resultId: string): Promise<void> {
  // Atomically claim the job so concurrent triggers (page loads, retries) can't
  // double-run. Only one runner can move PENDING|FAILED -> GENERATING.
  const claim = await db.recommendationResult.updateMany({
    where: { id: resultId, status: { in: ["PENDING", "FAILED"] } },
    data: { status: "GENERATING" },
  });
  if (claim.count === 0) return; // already claimed, generating, or ready

  const result = await db.recommendationResult.findUnique({
    where: { id: resultId },
    include: { profile: true },
  });

  if (!result) {
    console.error(`[recGen] Result not found: ${resultId}`);
    return;
  }

  const p = result.profile;
  if (p.status !== "READY") {
    console.error(`[recGen] Profile not ready for result ${resultId}`);
    await db.recommendationResult
      .update({ where: { id: resultId }, data: { status: "FAILED" } })
      .catch(() => {});
    return;
  }

  // A previous FAILED attempt rolls back its transaction, but clear any stray
  // sections defensively before regenerating.
  const existing = await db.recommendationSection.findMany({
    where: { resultId },
    include: { categories: { include: { cards: true } } },
  });
  if (existing.length > 0) {
    await db.$transaction([
      db.careerCard.deleteMany({
        where: { category: { section: { resultId } } },
      }),
      db.recommendationCategory.deleteMany({ where: { section: { resultId } } }),
      db.recommendationSection.deleteMany({ where: { resultId } }),
    ]);
  }

  const profileForRec: ProfileForRec = {
    stage: p.stage,
    stream: p.stream,
    subjects: p.subjects,
    graduationDegree: p.graduationDegree,
    narrativeSummary: p.narrativeSummary,
    interests: p.interests,
    strengths: p.strengths,
    dislikes: p.dislikes,
    learningStyle: p.learningStyle,
    workingStyle: p.workingStyle,
    peopleVsSystems: p.peopleVsSystems,
    creativityVsLogic: p.creativityVsLogic,
    stabilityVsFreedom: p.stabilityVsFreedom,
    financialMindset: p.financialMindset,
    studyPatience: p.studyPatience,
    pressureHandling: p.pressureHandling,
    motivations: p.motivations,
    futureGoals: p.futureGoals,
    constraints: p.constraints,
    personalityNotes: p.personalityNotes,
    careerAvoidance: p.careerAvoidance,
  };

  try {
    // Generate all 3 modes sequentially so each excludes careers already used.
    const usedCareers: string[] = [];
    const modes: { rank: number; data: RecModeData }[] = [];

    for (const rank of [1, 2, 3]) {
      const data = await generateRecommendationMode({
        profile: profileForRec,
        rank,
        excludeCareers: usedCareers,
      });
      modes.push({ rank, data });
      for (const cat of data.categories) {
        for (const card of cat.cards) usedCareers.push(card.careerName);
      }
    }

    // Deterministic cleanup: canonical government label + cross-mode de-dup.
    dedupeAndNormalize(modes);

    // Persist everything atomically. Gemini calls are done above (outside the tx).
    await db.$transaction(
      async (tx) => {
        for (const { rank, data } of modes) {
          const section = await tx.recommendationSection.create({
            data: {
              resultId,
              rank,
              title: MODE_TITLES[rank] ?? `Group ${rank}`,
              summary: data.summary || null,
            },
          });

          let catOrder = 0;
          for (const cat of data.categories) {
            const category = await tx.recommendationCategory.create({
              data: {
                sectionId: section.id,
                name: cat.name,
                description: cat.description || null,
                displayOrder: catOrder++,
              },
            });

            let cardOrder = 0;
            for (const card of cat.cards) {
              await tx.careerCard.create({
                data: {
                  categoryId: category.id,
                  careerName: card.careerName,
                  whatItIs: card.whatItIs,
                  whoItSuits: card.whoItSuits || "",
                  dailyLife: card.dailyLife || "",
                  salaryRange: card.salaryRange || "",
                  pathToAchieve: card.pathToAchieve || "",
                  competitionLevel: card.competitionLevel || "moderate",
                  requiredSkills: Array.isArray(card.requiredSkills) ? card.requiredSkills : [],
                  growthScope: card.growthScope || "",
                  workLifeBalance: card.workLifeBalance || "",
                  jobSecurity: card.jobSecurity || "",
                  preparationCost: card.preparationCost || "",
                  timeInvestment: card.timeInvestment || "",
                  workEnvironment: card.workEnvironment || "",
                  aiAutomationImpact: card.aiAutomationImpact || "",
                  backupOptions: Array.isArray(card.backupOptions) ? card.backupOptions : [],
                  recommendationRating: clampRating(card.recommendationRating),
                  displayOrder: cardOrder++,
                },
              });
            }
          }
        }

        await tx.recommendationResult.update({
          where: { id: resultId },
          data: { status: "READY", generatedAt: new Date() },
        });
      },
      { timeout: 30000 },
    );

    console.log(`[recGen] Recommendations ready: ${resultId}`);
  } catch (err) {
    console.error(`[recGen] Generation failed for ${resultId}:`, err);
    await db.recommendationResult
      .update({ where: { id: resultId }, data: { status: "FAILED" } })
      .catch(() => {});
  }
}
