import { redirect } from "next/navigation";
import { getSession } from "@/lib/session";
import { db } from "@/lib/db";
import { PRIORITY_TAGS, isPriorityTag } from "@/lib/interactions";
import TopNav from "@/components/TopNav";
import BackLink from "@/components/BackLink";

export const metadata = { title: "Saved Careers — careefin" };

export default async function LikedPage() {
  const session = await getSession();
  if (!session || !session.hasUnlocked) redirect("/auth/login");

  const user = await db.user.findUnique({
    where: { firebaseUid: session.uid },
  });
  if (!user) redirect("/dashboard");

  const interactions = await db.userCareerInteraction.findMany({
    where: { userId: user.id, OR: [{ liked: true }, { tags: { isEmpty: false } }] },
    orderBy: { updatedAt: "desc" },
    include: { careerCard: true },
  });

  // Priority summary (Top 1–5 → career name)
  const tagSummary: Record<string, string | null> = {};
  for (const t of PRIORITY_TAGS) tagSummary[t] = null;

  const liked: { name: string; qualification: string; salaryRange: string; tag: string | null }[] = [];
  for (const i of interactions) {
    const cardTags = i.tags.filter(isPriorityTag).sort();
    for (const t of cardTags) tagSummary[t] = i.careerCard.careerName;
    if (i.liked) {
      liked.push({
        name: i.careerCard.careerName,
        qualification: i.careerCard.qualification,
        salaryRange: i.careerCard.salaryRange,
        tag: cardTags[0] ?? null,
      });
    }
  }
  liked.sort((a, b) => {
    if (a.tag && b.tag) return a.tag.localeCompare(b.tag);
    if (a.tag) return -1;
    if (b.tag) return 1;
    return 0;
  });

  const hasPriority = Object.values(tagSummary).some((v) => v !== null);
  const isEmpty = !hasPriority && liked.length === 0;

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
          Saved careers
        </h1>
        <p style={{ fontSize: "14px", color: "#64748b", marginBottom: "32px" }}>
          The careers you liked and marked as your top priorities
        </p>

        {/* ── Empty state ───────────────────────────────────────── */}
        {isEmpty && (
          <div
            style={{
              background: "#fff",
              border: "1px solid #e8ecf4",
              borderRadius: "16px",
              padding: "40px 24px",
              textAlign: "center",
              boxShadow: "0 1px 4px rgba(0,0,0,0.04)",
            }}
          >
            <div
              style={{
                width: "48px",
                height: "48px",
                borderRadius: "50%",
                background: "#fff1f2",
                display: "flex",
                alignItems: "center",
                justifyContent: "center",
                margin: "0 auto 16px",
              }}
            >
              <svg width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="#e11d48" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
                <path d="M20.84 4.61a5.5 5.5 0 0 0-7.78 0L12 5.67l-1.06-1.06a5.5 5.5 0 1 0-7.78 7.78l1.06 1.06L12 21.23l7.78-7.78 1.06-1.06a5.5 5.5 0 0 0 0-7.78z" />
              </svg>
            </div>
            <p style={{ fontSize: "16px", fontWeight: 600, color: "#0f172a", marginBottom: "8px" }}>
              Nothing saved yet
            </p>
            <p style={{ fontSize: "14px", color: "#64748b", marginBottom: "18px" }}>
              Open your recommendations, like the careers you find interesting, and set your top priorities.
            </p>
            <a
              href="/report"
              style={{
                display: "inline-block",
                background: "linear-gradient(135deg, #4f46e5, #6d28d9)",
                color: "#fff",
                fontSize: "14px",
                fontWeight: 600,
                padding: "10px 20px",
                borderRadius: "9px",
                textDecoration: "none",
                boxShadow: "0 3px 10px rgba(79,70,229,0.25)",
              }}
            >
              Browse recommendations →
            </a>
          </div>
        )}

        {/* ── Priority careers ──────────────────────────────────── */}
        {hasPriority && (
          <div style={{ marginBottom: "28px" }}>
            <h2 style={{ fontSize: "13px", fontWeight: 600, color: "#94a3b8", letterSpacing: "0.6px", textTransform: "uppercase", marginBottom: "12px" }}>
              Your priority careers
            </h2>
            <div
              style={{
                background: "#fff",
                border: "1px solid #e8ecf4",
                borderRadius: "16px",
                padding: "20px 22px",
                boxShadow: "0 1px 4px rgba(0,0,0,0.04)",
                display: "flex",
                flexDirection: "column",
                gap: "12px",
              }}
            >
              {PRIORITY_TAGS.map((tag) => {
                const name = tagSummary[tag];
                return (
                  <div key={tag} style={{ display: "flex", alignItems: "center", gap: "12px" }}>
                    <span
                      style={{
                        flexShrink: 0,
                        width: "62px",
                        fontSize: "11px",
                        fontWeight: 700,
                        color: name ? "#4338ca" : "#cbd5e1",
                        background: name ? "#eef2ff" : "#f8fafc",
                        border: `1px solid ${name ? "#e0e7ff" : "#eef2f7"}`,
                        padding: "5px 0",
                        borderRadius: "8px",
                        textAlign: "center",
                      }}
                    >
                      ★ {tag}
                    </span>
                    <span style={{ fontSize: "14px", fontWeight: name ? 600 : 400, color: name ? "#0f172a" : "#94a3b8" }}>
                      {name ?? "Not set"}
                    </span>
                  </div>
                );
              })}
            </div>
          </div>
        )}

        {/* ── Liked careers ─────────────────────────────────────── */}
        {liked.length > 0 && (
          <div>
            <h2 style={{ fontSize: "13px", fontWeight: 600, color: "#94a3b8", letterSpacing: "0.6px", textTransform: "uppercase", marginBottom: "12px" }}>
              Careers you liked
            </h2>
            <div style={{ display: "flex", flexDirection: "column", gap: "12px" }}>
              {liked.map((c, i) => (
                <div
                  key={`${c.name}-${i}`}
                  style={{
                    background: "#fff",
                    border: "1px solid #e8ecf4",
                    borderRadius: "14px",
                    padding: "16px 18px",
                    boxShadow: "0 1px 4px rgba(0,0,0,0.04)",
                  }}
                >
                  <div style={{ display: "flex", alignItems: "center", justifyContent: "space-between", gap: "10px", marginBottom: "8px" }}>
                    <div style={{ display: "flex", alignItems: "center", gap: "8px", minWidth: 0 }}>
                      <svg width="15" height="15" viewBox="0 0 24 24" fill="#e11d48" stroke="none" style={{ flexShrink: 0 }}>
                        <path d="M20.84 4.61a5.5 5.5 0 0 0-7.78 0L12 5.67l-1.06-1.06a5.5 5.5 0 1 0-7.78 7.78l1.06 1.06L12 21.23l7.78-7.78 1.06-1.06a5.5 5.5 0 0 0 0-7.78z" />
                      </svg>
                      <h3 style={{ fontSize: "14px", fontWeight: 600, color: "#0f172a", lineHeight: 1.3, overflow: "hidden", textOverflow: "ellipsis", whiteSpace: "nowrap" }}>{c.name}</h3>
                    </div>
                    {c.tag && (
                      <span style={{ flexShrink: 0, fontSize: "10px", fontWeight: 700, color: "#4338ca", background: "#eef2ff", padding: "2px 7px", borderRadius: "20px" }}>
                        ★ {c.tag}
                      </span>
                    )}
                  </div>
                  <div style={{ display: "flex", flexWrap: "wrap", gap: "5px" }}>
                    {c.qualification && (
                      <span style={{ fontSize: "11px", fontWeight: 500, color: "#5b21b6", background: "#f5f3ff", border: "1.5px solid #c4b5fd", borderRadius: "7px", padding: "2px 8px" }}>{c.qualification}</span>
                    )}
                    {c.salaryRange && (
                      <span style={{ fontSize: "11px", fontWeight: 500, color: "#3730a3", background: "#eef2ff", border: "1.5px solid #a5b4fc", borderRadius: "7px", padding: "2px 8px" }}>{c.salaryRange}</span>
                    )}
                  </div>
                </div>
              ))}
            </div>
            <a
              href="/report"
              style={{
                display: "inline-block",
                marginTop: "18px",
                fontSize: "13px",
                fontWeight: 600,
                color: "#4f46e5",
                textDecoration: "none",
              }}
            >
              Edit in recommendations →
            </a>
          </div>
        )}
      </main>
    </div>
  );
}
