import { redirect } from "next/navigation";
import { getSession } from "@/lib/session";
import { db } from "@/lib/db";
import TopNav from "@/components/TopNav";
import BackLink from "@/components/BackLink";

export const metadata = { title: "Your Profile — careefin" };

// ── Helper components ────────────────────────────────────────────────────────

function Chip({ label, color, bg }: { label: string; color: string; bg: string }) {
  return (
    <span
      style={{
        display: "inline-block",
        padding: "5px 12px",
        borderRadius: "20px",
        fontSize: "13px",
        fontWeight: "500",
        color,
        background: bg,
        margin: "3px",
        lineHeight: "1.4",
      }}
    >
      {label}
    </span>
  );
}

function PrefCard({ label, value }: { label: string; value: string }) {
  const display: Record<string, { text: string; color: string; bg: string }> = {
    // learningStyle
    "hands-on": { text: "Hands-on", color: "#0369a1", bg: "#e0f2fe" },
    reading: { text: "Reading", color: "#0369a1", bg: "#e0f2fe" },
    watching: { text: "Watching", color: "#0369a1", bg: "#e0f2fe" },
    experimenting: { text: "Experimenting", color: "#0369a1", bg: "#e0f2fe" },
    "being-taught": { text: "Being taught", color: "#0369a1", bg: "#e0f2fe" },
    // workingStyle
    solo: { text: "Solo", color: "#7c3aed", bg: "#f5f3ff" },
    team: { text: "Team", color: "#7c3aed", bg: "#f5f3ff" },
    // shared
    mixed: { text: "Mixed", color: "#64748b", bg: "#f1f5f9" },
    both: { text: "Both", color: "#64748b", bg: "#f1f5f9" },
    balanced: { text: "Balanced", color: "#64748b", bg: "#f1f5f9" },
    // peopleVsSystems
    people: { text: "People-oriented", color: "#be185d", bg: "#fdf2f8" },
    systems: { text: "Systems-oriented", color: "#0369a1", bg: "#e0f2fe" },
    // creativityVsLogic
    creative: { text: "Creative", color: "#b45309", bg: "#fffbeb" },
    logical: { text: "Logical", color: "#0369a1", bg: "#e0f2fe" },
    // stabilityVsFreedom
    stability: { text: "Prefers stability", color: "#166534", bg: "#f0fdf4" },
    freedom: { text: "Prefers freedom", color: "#b45309", bg: "#fffbeb" },
    // financialMindset
    "security-first": { text: "Security-first", color: "#166534", bg: "#f0fdf4" },
    "growth-first": { text: "Growth-first", color: "#0369a1", bg: "#e0f2fe" },
    "impact-first": { text: "Impact-first", color: "#be185d", bg: "#fdf2f8" },
    // studyPatience
    low: { text: "Low patience", color: "#b91c1c", bg: "#fef2f2" },
    medium: { text: "Medium patience", color: "#b45309", bg: "#fffbeb" },
    high: { text: "High patience", color: "#166534", bg: "#f0fdf4" },
    // pressureHandling
    calm: { text: "Calm under pressure", color: "#166534", bg: "#f0fdf4" },
    avoidant: { text: "Avoids pressure", color: "#b91c1c", bg: "#fef2f2" },
    adaptive: { text: "Adaptive", color: "#0369a1", bg: "#e0f2fe" },
    struggles: { text: "Struggles with pressure", color: "#b91c1c", bg: "#fef2f2" },
  };

  const d = display[value] ?? { text: value, color: "#0f172a", bg: "#f1f5f9" };

  return (
    <div
      style={{
        background: "#fff",
        border: "1px solid #e8ecf4",
        borderRadius: "12px",
        padding: "14px 16px",
        display: "flex",
        flexDirection: "column",
        gap: "6px",
      }}
    >
      <p style={{ fontSize: "11px", fontWeight: "600", color: "#94a3b8", textTransform: "uppercase", letterSpacing: "0.5px" }}>
        {label}
      </p>
      <span
        style={{
          display: "inline-block",
          padding: "4px 10px",
          borderRadius: "8px",
          fontSize: "13px",
          fontWeight: "600",
          color: d.color,
          background: d.bg,
          width: "fit-content",
        }}
      >
        {d.text}
      </span>
    </div>
  );
}

function Section({ title, children }: { title: string; children: React.ReactNode }) {
  return (
    <div style={{ marginBottom: "28px" }}>
      <h2
        style={{
          fontSize: "13px",
          fontWeight: "600",
          color: "#94a3b8",
          textTransform: "uppercase",
          letterSpacing: "0.6px",
          marginBottom: "12px",
        }}
      >
        {title}
      </h2>
      {children}
    </div>
  );
}

// ── Page ─────────────────────────────────────────────────────────────────────

export default async function ProfilePage() {
  const session = await getSession();
  if (!session || !session.hasUnlocked) redirect("/auth/login");

  const user = await db.user.findUnique({
    where: { firebaseUid: session.uid },
    include: {
      sessions: {
        where: { status: "COMPLETED" },
        orderBy: { completedAt: "desc" },
        take: 1,
        include: { studentProfile: true },
      },
    },
  });

  const completedSession = user?.sessions[0] ?? null;
  if (!completedSession) redirect("/dashboard");
  const profile = completedSession.studentProfile;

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
          Your profile
        </h1>
        <p style={{ fontSize: "14px", color: "#64748b", marginBottom: "32px" }}>
          A picture of you, built from your AI interview
        </p>

        {/* ── Pending state ─────────────────────────────────────── */}
        {(!profile || profile.status === "PENDING") && (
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
            <p style={{ fontSize: "16px", fontWeight: "600", color: "#0f172a", marginBottom: "8px" }}>
              Building your profile…
            </p>
            <p style={{ fontSize: "14px", color: "#64748b" }}>
              The AI is reading your interview answers. This takes about 30–60 seconds.
              <br />
              Refresh this page in a moment.
            </p>
          </div>
        )}

        {/* ── Failed state ──────────────────────────────────────── */}
        {profile?.status === "FAILED" && (
          <div
            style={{
              background: "#fef2f2",
              border: "1px solid #fecaca",
              borderRadius: "16px",
              padding: "24px",
              textAlign: "center",
            }}
          >
            <p style={{ fontSize: "15px", fontWeight: "600", color: "#b91c1c", marginBottom: "8px" }}>
              Profile generation failed
            </p>
            <p style={{ fontSize: "14px", color: "#64748b" }}>
              The AI ran into a problem. This is usually a temporary quota issue. Please check back in a few hours.
            </p>
          </div>
        )}

        {/* ── Ready state — full profile ────────────────────────── */}
        {profile?.status === "READY" && (
          <>
            {/* Narrative */}
            {profile.narrativeSummary && (
              <Section title="About you">
                <div
                  style={{
                    background: "#fff",
                    border: "1px solid #e8ecf4",
                    borderRadius: "14px",
                    padding: "22px 24px",
                    fontSize: "15px",
                    lineHeight: "1.7",
                    color: "#1e293b",
                    boxShadow: "0 1px 4px rgba(0,0,0,0.04)",
                    whiteSpace: "pre-line",
                  }}
                >
                  {profile.narrativeSummary}
                </div>
              </Section>
            )}

            {/* Interests / Strengths / Dislikes */}
            {profile.interests.length > 0 && (
              <Section title="Interests">
                <div style={{ display: "flex", flexWrap: "wrap", margin: "-3px" }}>
                  {profile.interests.map((i) => (
                    <Chip key={i} label={i} color="#166534" bg="#f0fdf4" />
                  ))}
                </div>
              </Section>
            )}

            {profile.strengths.length > 0 && (
              <Section title="Strengths">
                <div style={{ display: "flex", flexWrap: "wrap", margin: "-3px" }}>
                  {profile.strengths.map((s) => (
                    <Chip key={s} label={s} color="#1d4ed8" bg="#eff6ff" />
                  ))}
                </div>
              </Section>
            )}

            {profile.dislikes.length > 0 && (
              <Section title="Dislikes / Drains">
                <div style={{ display: "flex", flexWrap: "wrap", margin: "-3px" }}>
                  {profile.dislikes.map((d) => (
                    <Chip key={d} label={d} color="#64748b" bg="#f1f5f9" />
                  ))}
                </div>
              </Section>
            )}

            {/* Preferences grid */}
            <Section title="Personality & preferences">
              <div
                style={{
                  display: "grid",
                  gridTemplateColumns: "repeat(auto-fill, minmax(180px, 1fr))",
                  gap: "10px",
                }}
              >
                {profile.learningStyle && <PrefCard label="Learning style" value={profile.learningStyle} />}
                {profile.workingStyle && <PrefCard label="Working style" value={profile.workingStyle} />}
                {profile.peopleVsSystems && <PrefCard label="Orientation" value={profile.peopleVsSystems} />}
                {profile.creativityVsLogic && <PrefCard label="Thinking style" value={profile.creativityVsLogic} />}
                {profile.stabilityVsFreedom && <PrefCard label="Career preference" value={profile.stabilityVsFreedom} />}
                {profile.financialMindset && <PrefCard label="Financial mindset" value={profile.financialMindset} />}
                {profile.studyPatience && <PrefCard label="Study patience" value={profile.studyPatience} />}
                {profile.pressureHandling && <PrefCard label="Under pressure" value={profile.pressureHandling} />}
              </div>
            </Section>

            {/* Motivations */}
            {profile.motivations.length > 0 && (
              <Section title="What motivates you">
                <div style={{ display: "flex", flexWrap: "wrap", margin: "-3px" }}>
                  {profile.motivations.map((m) => (
                    <Chip key={m} label={m} color="#7c3aed" bg="#f5f3ff" />
                  ))}
                </div>
              </Section>
            )}

            {/* Goals */}
            {profile.futureGoals && (
              <Section title="Future goals">
                <div
                  style={{
                    background: "#fff",
                    border: "1px solid #e8ecf4",
                    borderRadius: "14px",
                    padding: "18px 20px",
                    fontSize: "14px",
                    lineHeight: "1.65",
                    color: "#1e293b",
                  }}
                >
                  {profile.futureGoals}
                </div>
              </Section>
            )}

            {/* Constraints */}
            {profile.constraints.length > 0 && (
              <Section title="Constraints & context">
                <div style={{ display: "flex", flexWrap: "wrap", margin: "-3px" }}>
                  {profile.constraints.map((c) => (
                    <Chip key={c} label={c} color="#b45309" bg="#fffbeb" />
                  ))}
                </div>
              </Section>
            )}

            {/* Personality notes */}
            {profile.personalityNotes.length > 0 && (
              <Section title="AI observations">
                <div
                  style={{
                    background: "#fff",
                    border: "1px solid #e8ecf4",
                    borderRadius: "14px",
                    overflow: "hidden",
                  }}
                >
                  {profile.personalityNotes.map((note, i) => (
                    <div
                      key={i}
                      style={{
                        padding: "14px 18px",
                        fontSize: "14px",
                        color: "#334155",
                        lineHeight: "1.55",
                        borderBottom:
                          i < profile.personalityNotes.length - 1
                            ? "1px solid #f1f5f9"
                            : "none",
                        display: "flex",
                        gap: "10px",
                        alignItems: "flex-start",
                      }}
                    >
                      <span style={{ color: "#a5b4fc", fontSize: "16px", lineHeight: "1.4", flexShrink: 0 }}>●</span>
                      {note}
                    </div>
                  ))}
                </div>
              </Section>
            )}

            {/* Career avoidance */}
            {profile.careerAvoidance.length > 0 && (
              <Section title="Careers to avoid">
                <div style={{ display: "flex", flexWrap: "wrap", margin: "-3px" }}>
                  {profile.careerAvoidance.map((c) => (
                    <Chip key={c} label={c} color="#9f1239" bg="#fff1f2" />
                  ))}
                </div>
              </Section>
            )}

            <a
              href="/report"
              style={{
                display: "inline-flex",
                alignItems: "center",
                gap: "8px",
                marginTop: "8px",
                background: "linear-gradient(135deg, #4f46e5, #6d28d9)",
                color: "#fff",
                fontSize: "14px",
                fontWeight: 600,
                padding: "11px 22px",
                borderRadius: "10px",
                textDecoration: "none",
                boxShadow: "0 3px 10px rgba(79,70,229,0.25)",
              }}
            >
              View career recommendations →
            </a>
          </>
        )}
      </main>
    </div>
  );
}
