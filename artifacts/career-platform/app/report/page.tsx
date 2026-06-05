import { redirect } from "next/navigation";
import { getSession } from "@/lib/session";
import { db } from "@/lib/db";
import TopNav from "@/components/TopNav";
import BackLink from "@/components/BackLink";
import RecommendationsClient, {
  type SectionView,
  type InteractionState,
} from "./RecommendationsClient";
import { isPriorityTag } from "@/lib/interactions";

export const metadata = { title: "Career Recommendations — careefin" };

export default async function ReportPage() {
  const session = await getSession();
  if (!session || !session.hasUnlocked) redirect("/auth/login");

  const user = await db.user.findUnique({
    where: { firebaseUid: session.uid },
    include: {
      sessions: {
        where: { status: "COMPLETED" },
        orderBy: { completedAt: "desc" },
        take: 1,
        include: {
          studentProfile: {
            include: {
              recommendation: {
                include: {
                  sections: {
                    orderBy: { rank: "asc" },
                    include: {
                      categories: {
                        orderBy: { displayOrder: "asc" },
                        include: {
                          cards: { orderBy: { displayOrder: "asc" } },
                        },
                      },
                    },
                  },
                },
              },
            },
          },
        },
      },
    },
  });

  const completedSession = user?.sessions[0] ?? null;
  if (!completedSession) redirect("/dashboard");

  const profile = completedSession.studentProfile ?? null;
  const recommendation = profile?.recommendation ?? null;

  // Load this user's saved interactions (liked / explored / tags) for the report.
  const rawInteractions = user
    ? await db.userCareerInteraction.findMany({ where: { userId: user.id } })
    : [];
  const initialInteractions: Record<string, InteractionState> = {};
  for (const i of rawInteractions) {
    initialInteractions[i.careerCardId] = {
      liked: i.liked,
      explored: i.explored,
      tags: i.tags.filter(isPriorityTag),
    };
  }

  const recSections: SectionView[] = (recommendation?.sections ?? []).map((s) => ({
    id: s.id,
    rank: s.rank,
    title: s.title,
    summary: s.summary,
    categories: s.categories.map((c) => ({
      id: c.id,
      name: c.name,
      description: c.description,
      cards: c.cards.map((card) => ({
        id: card.id,
        careerName: card.careerName,
        whatItIs: card.whatItIs,
        whoItSuits: card.whoItSuits,
        dailyLife: card.dailyLife,
        salaryRange: card.salaryRange,
        pathToAchieve: card.pathToAchieve,
        competitionLevel: card.competitionLevel,
        requiredSkills: card.requiredSkills,
        growthScope: card.growthScope,
        jobSecurity: card.jobSecurity,
        workLifeBalance: card.workLifeBalance,
        preparationCost: card.preparationCost,
        timeInvestment: card.timeInvestment,
        workEnvironment: card.workEnvironment,
        aiAutomationImpact: card.aiAutomationImpact,
        backupOptions: card.backupOptions,
        recommendationRating: card.recommendationRating,
      })),
    })),
  }));

  return (
    <div style={{ minHeight: "100vh", background: "#f8fafc" }}>
      <TopNav session={session} />

      <main style={{ maxWidth: "680px", margin: "0 auto", padding: "32px 20px 60px" }}>
        <BackLink />

        <h1
          style={{
            fontSize: "26px",
            fontWeight: "700",
            color: "#0f172a",
            letterSpacing: "-0.4px",
            marginBottom: "6px",
          }}
        >
          Career recommendations
        </h1>
        <p style={{ fontSize: "14px", color: "#64748b", marginBottom: "32px" }}>
          Career paths matched to your profile — tap any to explore, like, or set a priority
        </p>

        {recommendation ? (
          <RecommendationsClient
            status={recommendation.status}
            sections={recSections}
            initialInteractions={initialInteractions}
          />
        ) : (
          <div
            style={{
              background: "#fff",
              border: "1px solid #e8ecf4",
              borderRadius: "16px",
              padding: "36px 24px",
              textAlign: "center",
              boxShadow: "0 1px 4px rgba(0,0,0,0.04)",
            }}
          >
            <div
              style={{
                width: "48px",
                height: "48px",
                border: "3px solid #e2e8f0",
                borderTop: "3px solid #4f46e5",
                borderRadius: "50%",
                margin: "0 auto 20px",
                animation: "spin 0.9s linear infinite",
              }}
            />
            <style>{`@keyframes spin { to { transform: rotate(360deg); } }`}</style>
            <p style={{ fontSize: "16px", fontWeight: 600, color: "#0f172a", marginBottom: "8px" }}>
              Preparing your recommendations…
            </p>
            <p style={{ fontSize: "14px", color: "#64748b" }}>
              We&apos;re building your profile first. Refresh this page in a moment.
            </p>
          </div>
        )}
      </main>
    </div>
  );
}
