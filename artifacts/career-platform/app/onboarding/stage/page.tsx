"use client";

import { useState, useCallback } from "react";
import { useRouter } from "next/navigation";

// ─── Stage options ────────────────────────────────────────────────────────────
const STAGES = [
  {
    id: "below_10th",
    label: "Below 10th",
    sub: "Still in school (Class 9 or below)",
    icon: (
      <svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
        <path d="M22 10v6M2 10l10-5 10 5-10 5z" />
        <path d="M6 12v5c3 3 9 3 12 0v-5" />
      </svg>
    ),
  },
  {
    id: "10th_passed",
    label: "10th Passed",
    sub: "Completed secondary school (Class 10)",
    icon: (
      <svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
        <path d="M12 2L2 7l10 5 10-5-10-5z" />
        <path d="M2 17l10 5 10-5" />
        <path d="M2 12l10 5 10-5" />
      </svg>
    ),
  },
  {
    id: "12th_passed",
    label: "12th Passed",
    sub: "Completed higher secondary (Class 12)",
    icon: (
      <svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
        <path d="M4 19.5A2.5 2.5 0 0 1 6.5 17H20" />
        <path d="M6.5 2H20v20H6.5A2.5 2.5 0 0 1 4 19.5v-15A2.5 2.5 0 0 1 6.5 2z" />
        <path d="M8 10h8M8 14h6" />
      </svg>
    ),
  },
  {
    id: "graduation",
    label: "Graduation",
    sub: "Pursuing or completed a degree",
    icon: (
      <svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
        <path d="M22 10v6M2 10l10-5 10 5-10 5z" />
        <path d="M6 12v5c3 3 9 3 12 0v-5" />
        <path d="M12 17v4" />
      </svg>
    ),
  },
];

// ─── Stream → Subjects map ────────────────────────────────────────────────────
const STREAM_SUBJECTS: Record<string, string[]> = {
  Science: ["Physics", "Chemistry", "Mathematics", "Biology", "Computer Science", "English", "Physical Education"],
  Commerce: ["Accountancy", "Business Studies", "Economics", "Mathematics", "Computer Science", "English", "Entrepreneurship"],
  Arts: ["History", "Geography", "Political Science", "Sociology", "Psychology", "English Literature", "Fine Arts", "Music"],
};

const STREAMS = ["Science", "Commerce", "Arts"];

// ─── Colours ──────────────────────────────────────────────────────────────────
const ACCENT = "#4f46e5";
const ACCENT_LIGHT = "#eef2ff";

export default function StagePage() {
  const router = useRouter();

  const [stage, setStage] = useState<string | null>(null);
  const [stream, setStream] = useState<string | null>(null);
  const [subjects, setSubjects] = useState<string[]>([]);
  const [degree, setDegree] = useState("");
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);

  // When stage changes, reset dependent fields
  const handleStageSelect = (s: string) => {
    setStage(s);
    setStream(null);
    setSubjects([]);
    setDegree("");
    setError(null);
  };

  // When stream changes, reset subjects
  const handleStreamSelect = (s: string) => {
    setStream(s);
    setSubjects([]);
  };

  const toggleSubject = useCallback((sub: string) => {
    setSubjects((prev) =>
      prev.includes(sub) ? prev.filter((s) => s !== sub) : [...prev, sub]
    );
  }, []);

  const canSubmit =
    !!stage &&
    (stage === "below_10th" ||
      stage === "10th_passed" ||
      (stage === "12th_passed" && !!stream && subjects.length > 0) ||
      (stage === "graduation" && degree.trim().length >= 2));

  async function handleSubmit() {
    if (!canSubmit || submitting) return;
    setSubmitting(true);
    setError(null);

    try {
      const res = await fetch("/api/onboarding/stage", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ stage, stream, subjects, graduationDegree: degree }),
      });

      const data = await res.json();

      if (!res.ok) {
        setError(data.error ?? "Something went wrong. Please try again.");
        return;
      }

      router.push(`/interview?session=${data.sessionId}`);
      router.refresh();
    } catch {
      setError("Connection error. Please try again.");
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <main
      style={{
        minHeight: "100vh",
        background: "linear-gradient(160deg, #f0f4ff 0%, #fafafa 50%, #f5f3ff 100%)",
        padding: "32px 20px 60px",
        display: "flex",
        flexDirection: "column",
        alignItems: "center",
      }}
    >
      {/* Header */}
      <div style={{ width: "100%", maxWidth: "540px", marginBottom: "36px" }}>
        <div
          style={{
            display: "inline-flex",
            alignItems: "center",
            gap: "8px",
            background: "rgba(79,70,229,0.08)",
            borderRadius: "20px",
            padding: "6px 14px",
            marginBottom: "20px",
          }}
        >
          <div
            style={{
              width: "6px",
              height: "6px",
              borderRadius: "50%",
              background: ACCENT,
            }}
          />
          <span style={{ fontSize: "12px", fontWeight: "600", color: ACCENT, letterSpacing: "0.4px" }}>
            STEP 1 OF 2 — ACADEMIC PROFILE
          </span>
        </div>

        <h1
          style={{
            fontSize: "clamp(24px, 6vw, 30px)",
            fontWeight: "800",
            color: "#0f172a",
            letterSpacing: "-0.6px",
            lineHeight: "1.2",
            marginBottom: "10px",
          }}
        >
          Where are you right now?
        </h1>
        <p style={{ color: "#64748b", fontSize: "15px", lineHeight: "1.6" }}>
          Your academic stage helps us find careers that are genuinely within
          reach for you — no irrelevant suggestions.
        </p>
      </div>

      <div style={{ width: "100%", maxWidth: "540px", display: "flex", flexDirection: "column", gap: "24px" }}>

        {/* ── Stage Cards ─────────────────────────────────────────────────── */}
        <div style={{ display: "flex", flexDirection: "column", gap: "10px" }}>
          {STAGES.map((s) => {
            const selected = stage === s.id;
            return (
              <button
                key={s.id}
                onClick={() => handleStageSelect(s.id)}
                style={{
                  width: "100%",
                  display: "flex",
                  alignItems: "center",
                  gap: "16px",
                  padding: "18px 20px",
                  borderRadius: "14px",
                  border: `2px solid ${selected ? ACCENT : "#e2e8f0"}`,
                  background: selected ? ACCENT_LIGHT : "#ffffff",
                  cursor: "pointer",
                  textAlign: "left",
                  transition: "all 0.18s ease",
                  boxShadow: selected
                    ? "0 0 0 4px rgba(79,70,229,0.1)"
                    : "0 1px 3px rgba(0,0,0,0.05)",
                }}
              >
                {/* Icon */}
                <div
                  style={{
                    flexShrink: 0,
                    width: "44px",
                    height: "44px",
                    borderRadius: "12px",
                    background: selected ? ACCENT : "#f1f5f9",
                    color: selected ? "#ffffff" : "#64748b",
                    display: "flex",
                    alignItems: "center",
                    justifyContent: "center",
                    transition: "all 0.18s ease",
                  }}
                >
                  {s.icon}
                </div>

                {/* Text */}
                <div style={{ flex: 1, minWidth: 0 }}>
                  <p
                    style={{
                      fontSize: "16px",
                      fontWeight: "700",
                      color: selected ? "#312e81" : "#0f172a",
                      marginBottom: "2px",
                      transition: "color 0.18s ease",
                    }}
                  >
                    {s.label}
                  </p>
                  <p style={{ fontSize: "13px", color: selected ? "#6366f1" : "#94a3b8", transition: "color 0.18s ease" }}>
                    {s.sub}
                  </p>
                </div>

                {/* Check */}
                <div
                  style={{
                    flexShrink: 0,
                    width: "22px",
                    height: "22px",
                    borderRadius: "50%",
                    border: `2px solid ${selected ? ACCENT : "#cbd5e1"}`,
                    background: selected ? ACCENT : "transparent",
                    display: "flex",
                    alignItems: "center",
                    justifyContent: "center",
                    transition: "all 0.18s ease",
                  }}
                >
                  {selected && (
                    <svg width="12" height="12" viewBox="0 0 12 12" fill="none">
                      <path d="M2 6l3 3 5-5" stroke="#fff" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" />
                    </svg>
                  )}
                </div>
              </button>
            );
          })}
        </div>

        {/* ── 12th: Stream Selector ────────────────────────────────────────── */}
        {stage === "12th_passed" && (
          <div
            style={{
              background: "#ffffff",
              borderRadius: "16px",
              border: "1.5px solid #e2e8f0",
              padding: "24px",
              boxShadow: "0 2px 8px rgba(0,0,0,0.04)",
              animation: "slideDown 0.22s ease",
            }}
          >
            <p style={{ fontSize: "13px", fontWeight: "700", color: "#475569", textTransform: "uppercase", letterSpacing: "0.6px", marginBottom: "14px" }}>
              Your Stream
            </p>

            <div style={{ display: "flex", gap: "10px", flexWrap: "wrap" }}>
              {STREAMS.map((s) => {
                const sel = stream === s;
                return (
                  <button
                    key={s}
                    onClick={() => handleStreamSelect(s)}
                    style={{
                      padding: "10px 22px",
                      borderRadius: "10px",
                      border: `2px solid ${sel ? ACCENT : "#e2e8f0"}`,
                      background: sel ? ACCENT : "#fafafa",
                      color: sel ? "#ffffff" : "#475569",
                      fontSize: "14px",
                      fontWeight: "600",
                      cursor: "pointer",
                      transition: "all 0.15s ease",
                    }}
                  >
                    {s}
                  </button>
                );
              })}
            </div>

            {/* ── Subjects ────────────────────────────────────────────────── */}
            {stream && (
              <div style={{ marginTop: "20px" }}>
                <p style={{ fontSize: "13px", fontWeight: "700", color: "#475569", textTransform: "uppercase", letterSpacing: "0.6px", marginBottom: "10px" }}>
                  Subjects Studied
                </p>
                <p style={{ fontSize: "12px", color: "#94a3b8", marginBottom: "12px" }}>
                  Select all that apply
                </p>
                <div style={{ display: "flex", flexWrap: "wrap", gap: "8px" }}>
                  {STREAM_SUBJECTS[stream].map((sub) => {
                    const sel = subjects.includes(sub);
                    return (
                      <button
                        key={sub}
                        onClick={() => toggleSubject(sub)}
                        style={{
                          padding: "8px 16px",
                          borderRadius: "24px",
                          border: `1.5px solid ${sel ? ACCENT : "#e2e8f0"}`,
                          background: sel ? ACCENT_LIGHT : "#fafafa",
                          color: sel ? ACCENT : "#64748b",
                          fontSize: "13px",
                          fontWeight: sel ? "600" : "400",
                          cursor: "pointer",
                          transition: "all 0.15s ease",
                          display: "flex",
                          alignItems: "center",
                          gap: "5px",
                        }}
                      >
                        {sel && (
                          <svg width="11" height="11" viewBox="0 0 12 12" fill="none">
                            <path d="M2 6l3 3 5-5" stroke={ACCENT} strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round" />
                          </svg>
                        )}
                        {sub}
                      </button>
                    );
                  })}
                </div>
              </div>
            )}
          </div>
        )}

        {/* ── Graduation: Degree Input ─────────────────────────────────────── */}
        {stage === "graduation" && (
          <div
            style={{
              background: "#ffffff",
              borderRadius: "16px",
              border: "1.5px solid #e2e8f0",
              padding: "24px",
              boxShadow: "0 2px 8px rgba(0,0,0,0.04)",
              animation: "slideDown 0.22s ease",
            }}
          >
            <label
              htmlFor="degree"
              style={{ display: "block", fontSize: "13px", fontWeight: "700", color: "#475569", textTransform: "uppercase", letterSpacing: "0.6px", marginBottom: "10px" }}
            >
              Your Degree
            </label>
            <input
              id="degree"
              type="text"
              value={degree}
              onChange={(e) => setDegree(e.target.value)}
              placeholder="e.g. B.Tech, B.Com, BA, BCA, B.Sc"
              maxLength={80}
              autoComplete="off"
              style={{
                width: "100%",
                padding: "13px 16px",
                fontSize: "15px",
                border: "1.5px solid #e2e8f0",
                borderRadius: "10px",
                color: "#0f172a",
                background: "#fafafa",
                outline: "none",
                fontFamily: "inherit",
                boxSizing: "border-box",
                transition: "border-color 0.15s",
              }}
              onFocus={(e) => {
                e.currentTarget.style.borderColor = "#a5b4fc";
                e.currentTarget.style.background = "#ffffff";
              }}
              onBlur={(e) => {
                e.currentTarget.style.borderColor = "#e2e8f0";
                e.currentTarget.style.background = "#fafafa";
              }}
            />
            <p style={{ fontSize: "12px", color: "#94a3b8", marginTop: "8px" }}>
              Type your degree name exactly as you know it — no need to be formal.
            </p>
          </div>
        )}

        {/* ── Error ───────────────────────────────────────────────────────── */}
        {error && (
          <div
            style={{
              background: "#fef2f2",
              border: "1px solid #fecaca",
              borderRadius: "10px",
              padding: "12px 16px",
              color: "#dc2626",
              fontSize: "14px",
              display: "flex",
              alignItems: "center",
              gap: "8px",
            }}
          >
            <svg width="16" height="16" viewBox="0 0 24 24" fill="currentColor">
              <path d="M12 22C6.477 22 2 17.523 2 12S6.477 2 12 2s10 4.477 10 10-4.477 10-10 10zm-1-7v2h2v-2h-2zm0-8v6h2V7h-2z" />
            </svg>
            {error}
          </div>
        )}

        {/* ── Submit Button ────────────────────────────────────────────────── */}
        <button
          onClick={handleSubmit}
          disabled={!canSubmit || submitting}
          style={{
            width: "100%",
            padding: "16px",
            borderRadius: "12px",
            border: "none",
            background:
              !canSubmit || submitting
                ? "#c7d2fe"
                : `linear-gradient(135deg, ${ACCENT}, #7c3aed)`,
            color: "#ffffff",
            fontSize: "16px",
            fontWeight: "700",
            cursor: !canSubmit || submitting ? "not-allowed" : "pointer",
            letterSpacing: "0.1px",
            boxShadow:
              canSubmit && !submitting
                ? "0 4px 14px rgba(79,70,229,0.35)"
                : "none",
            transition: "all 0.2s ease",
            display: "flex",
            alignItems: "center",
            justifyContent: "center",
            gap: "8px",
          }}
        >
          {submitting ? (
            <>
              <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="#fff" strokeWidth="2.5" style={{ animation: "spin 0.8s linear infinite" }}>
                <path d="M12 2v4M12 18v4M4.93 4.93l2.83 2.83M16.24 16.24l2.83 2.83M2 12h4M18 12h4M4.93 19.07l2.83-2.83M16.24 7.76l2.83-2.83" strokeLinecap="round" />
              </svg>
              Setting up your profile…
            </>
          ) : (
            <>
              Start My Journey
              <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="#fff" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round">
                <path d="M5 12h14M12 5l7 7-7 7" />
              </svg>
            </>
          )}
        </button>

        {/* Bottom spacing note */}
        <p style={{ textAlign: "center", fontSize: "12px", color: "#94a3b8", lineHeight: "1.6" }}>
          This helps our AI give you accurate, personalised career paths.
          <br />
          Your information is private and never shared.
        </p>
      </div>

      <style>{`
        @keyframes slideDown {
          from { opacity: 0; transform: translateY(-8px); }
          to   { opacity: 1; transform: translateY(0); }
        }
        @keyframes spin {
          to { transform: rotate(360deg); }
        }
      `}</style>
    </main>
  );
}
