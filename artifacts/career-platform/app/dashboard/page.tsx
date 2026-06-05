import { redirect } from "next/navigation";
import { getSession } from "@/lib/session";
import { db } from "@/lib/db";
import TopNav from "@/components/TopNav";

export const metadata = { title: "Dashboard — careefin" };

// ── Navigation tile ──────────────────────────────────────────────────────────

function NavTile({
  href,
  title,
  subtitle,
  icon,
  iconColor,
  iconBg,
}: {
  href: string;
  title: string;
  subtitle: string;
  icon: React.ReactNode;
  iconColor: string;
  iconBg: string;
}) {
  return (
    <a
      href={href}
      style={{
        display: "flex",
        alignItems: "center",
        gap: "16px",
        background: "#fff",
        border: "1px solid #e8ecf4",
        borderRadius: "16px",
        padding: "20px 22px",
        textDecoration: "none",
        boxShadow: "0 1px 4px rgba(0,0,0,0.04)",
      }}
    >
      <div
        style={{
          width: "44px",
          height: "44px",
          borderRadius: "12px",
          background: iconBg,
          color: iconColor,
          display: "flex",
          alignItems: "center",
          justifyContent: "center",
          flexShrink: 0,
        }}
      >
        {icon}
      </div>
      <div style={{ flex: 1, minWidth: 0 }}>
        <p style={{ fontSize: "15px", fontWeight: 700, color: "#0f172a", marginBottom: "2px" }}>{title}</p>
        <p style={{ fontSize: "13px", color: "#64748b" }}>{subtitle}</p>
      </div>
      <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="#cbd5e1" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round" style={{ flexShrink: 0 }}>
        <path d="M9 18l6-6-6-6" />
      </svg>
    </a>
  );
}

export default async function DashboardPage() {
  const session = await getSession();
  if (!session || !session.hasUnlocked) redirect("/auth/login");

  const firstName = session.name?.split(" ")[0] ?? "there";
  const hour = new Date().getHours();
  const greeting =
    hour < 12 ? "Good morning" : hour < 17 ? "Good afternoon" : "Good evening";

  let activeSessionId: string | null = null;
  let interviewCompleted = false;
  let recStatus: string | null = null; // PENDING | GENERATING | READY | FAILED

  try {
    const user = await db.user.findUnique({
      where: { firebaseUid: session.uid },
      include: {
        sessions: {
          orderBy: { createdAt: "desc" },
          take: 5,
          include: {
            studentProfile: {
              include: { recommendation: { select: { status: true } } },
            },
          },
        },
      },
    });

    if (user) {
      const inProgress = user.sessions.find((s) => s.status === "IN_PROGRESS");
      if (inProgress) {
        activeSessionId = inProgress.id;
      } else {
        const completed = user.sessions.find((s) => s.status === "COMPLETED");
        if (completed) {
          interviewCompleted = true;
          recStatus = completed.studentProfile?.recommendation?.status ?? null;
        }
      }
    }
  } catch {
    // Non-critical
  }

  const recReady = recStatus === "READY";
  const recFailed = recStatus === "FAILED";
  const interviewNotStarted = !activeSessionId && !interviewCompleted;

  const recSubtitle = recReady
    ? "Your matches are ready to explore"
    : recFailed
      ? "We hit a snag — tap to try again"
      : "Being prepared, this takes about a minute";

  return (
    <div style={{ minHeight: "100vh", background: "#f8fafc" }}>
      <TopNav session={session} />

      <main style={{ maxWidth: "680px", margin: "0 auto", padding: "40px 20px" }}>
        {/* Greeting */}
        <div style={{ marginBottom: "32px" }}>
          <h1
            style={{
              fontSize: "26px",
              fontWeight: "700",
              color: "#0f172a",
              letterSpacing: "-0.4px",
              marginBottom: "4px",
            }}
          >
            {greeting}, {firstName}
          </h1>
          <p style={{ color: "#64748b", fontSize: "15px" }}>
            {interviewCompleted
              ? "Here's everything from your career discovery."
              : "Let's discover the careers that fit you best."}
          </p>
        </div>

        {/* ── State: Interview in progress ───────────────────── */}
        {activeSessionId && (
          <a
            href={`/interview?session=${activeSessionId}`}
            style={{
              display: "flex",
              alignItems: "center",
              justifyContent: "space-between",
              gap: "16px",
              background: "linear-gradient(135deg, #4f46e5 0%, #7c3aed 100%)",
              borderRadius: "16px",
              padding: "22px 24px",
              textDecoration: "none",
              boxShadow: "0 4px 20px rgba(79,70,229,0.22)",
            }}
          >
            <div style={{ display: "flex", alignItems: "center", gap: "14px" }}>
              <div
                style={{
                  width: "42px",
                  height: "42px",
                  borderRadius: "11px",
                  background: "rgba(255,255,255,0.15)",
                  display: "flex",
                  alignItems: "center",
                  justifyContent: "center",
                  flexShrink: 0,
                }}
              >
                <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="#fff" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
                  <path d="M21 15a2 2 0 0 1-2 2H7l-4 4V5a2 2 0 0 1 2-2h14a2 2 0 0 1 2 2z" />
                </svg>
              </div>
              <div>
                <p style={{ fontSize: "15px", fontWeight: "700", color: "#fff", marginBottom: "2px" }}>
                  Your interview is in progress
                </p>
                <p style={{ fontSize: "13px", color: "rgba(255,255,255,0.72)" }}>
                  Continue where you left off
                </p>
              </div>
            </div>
            <span
              style={{
                background: "rgba(255,255,255,0.18)",
                borderRadius: "9px",
                padding: "9px 16px",
                color: "#fff",
                fontSize: "14px",
                fontWeight: "600",
                whiteSpace: "nowrap",
                flexShrink: 0,
              }}
            >
              Continue →
            </span>
          </a>
        )}

        {/* ── State: Not started ─────────────────────────────── */}
        {interviewNotStarted && (
          <div
            style={{
              background: "#fff",
              border: "1px solid #e8ecf4",
              borderRadius: "16px",
              padding: "28px 24px",
              boxShadow: "0 1px 4px rgba(0,0,0,0.04)",
            }}
          >
            <div style={{ display: "flex", alignItems: "flex-start", gap: "16px" }}>
              <div
                style={{
                  width: "44px",
                  height: "44px",
                  borderRadius: "12px",
                  background: "#eef2ff",
                  display: "flex",
                  alignItems: "center",
                  justifyContent: "center",
                  flexShrink: 0,
                }}
              >
                <svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="#4f46e5" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
                  <circle cx="12" cy="12" r="10" />
                  <path d="M12 8v4l3 3" />
                </svg>
              </div>
              <div style={{ flex: 1 }}>
                <h2 style={{ fontSize: "16px", fontWeight: "700", color: "#0f172a", marginBottom: "6px" }}>
                  Start your AI interview
                </h2>
                <p style={{ fontSize: "14px", color: "#64748b", lineHeight: "1.55", marginBottom: "18px" }}>
                  A short 15-question conversation to understand your interests, strengths, and goals. Takes about 10–15 minutes.
                </p>
                <a
                  href="/onboarding/stage"
                  style={{
                    display: "inline-block",
                    background: "linear-gradient(135deg, #4f46e5, #6d28d9)",
                    color: "#fff",
                    fontSize: "14px",
                    fontWeight: "600",
                    padding: "10px 20px",
                    borderRadius: "9px",
                    textDecoration: "none",
                    boxShadow: "0 3px 10px rgba(79,70,229,0.25)",
                  }}
                >
                  Begin →
                </a>
              </div>
            </div>
          </div>
        )}

        {/* ── State: Completed — navigation hub ──────────────── */}
        {interviewCompleted && (
          <div style={{ display: "flex", flexDirection: "column", gap: "12px" }}>
            <NavTile
              href="/report"
              title="Career recommendations"
              subtitle={recSubtitle}
              iconColor="#16a34a"
              iconBg="#dcfce7"
              icon={
                <svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
                  <path d="M9 11l3 3L22 4" />
                  <path d="M21 12v7a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2h11" />
                </svg>
              }
            />
            <NavTile
              href="/profile"
              title="Your profile"
              subtitle="Interests, strengths & personality"
              iconColor="#4f46e5"
              iconBg="#eef2ff"
              icon={
                <svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
                  <path d="M20 21v-2a4 4 0 0 0-4-4H8a4 4 0 0 0-4 4v2" />
                  <circle cx="12" cy="7" r="4" />
                </svg>
              }
            />
            <NavTile
              href="/liked"
              title="Saved careers"
              subtitle="Careers you liked & your priorities"
              iconColor="#e11d48"
              iconBg="#fff1f2"
              icon={
                <svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
                  <path d="M20.84 4.61a5.5 5.5 0 0 0-7.78 0L12 5.67l-1.06-1.06a5.5 5.5 0 1 0-7.78 7.78l1.06 1.06L12 21.23l7.78-7.78 1.06-1.06a5.5 5.5 0 0 0 0-7.78z" />
                </svg>
              }
            />
          </div>
        )}
      </main>
    </div>
  );
}
