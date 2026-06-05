"use client";

import { useEffect, useRef, useState, useCallback } from "react";
import { useSearchParams, useRouter } from "next/navigation";
import type { InterviewLanguage, MCQOption } from "@/lib/gemini";

const TOTAL_QUESTIONS = 15;

interface Question {
  id: string;
  questionNo: number;
  questionText: string;
  answerText: string | null;
  options: MCQOption[] | null;
  selectionMode: "single" | "multiple" | null;
}

type Phase = "loading" | "lang_select" | "starting" | "active" | "submitting" | "retrying" | "completed" | "error";

const LANG_OPTIONS: {
  id: InterviewLanguage;
  label: string;
  flag: string;
  desc: string;
  example: string;
}[] = [
  {
    id: "english",
    label: "English",
    flag: "🇬🇧",
    desc: "Clear, simple English",
    example: "\"What kind of problems genuinely excite you?\"",
  },
  {
    id: "hindi",
    label: "हिंदी",
    flag: "🇮🇳",
    desc: "शुद्ध हिंदी में",
    example: "\"आपको किस तरह की चीज़ें सबसे ज़्यादा पसंद हैं?\"",
  },
  {
    id: "hinglish",
    label: "Hinglish",
    flag: "💬",
    desc: "Hindi + English mix",
    example: "\"Aapko kaunsi cheezein genuinely interesting lagti hain?\"",
  },
];

export default function InterviewClient() {
  const searchParams = useSearchParams();
  const router = useRouter();
  const [sessionId, setSessionId] = useState<string | null>(searchParams.get("session"));

  const [phase, setPhase] = useState<Phase>("loading");
  const [selectedLang, setSelectedLang] = useState<InterviewLanguage>("english");
  const [currentQuestion, setCurrentQuestion] = useState<Question | null>(null);
  const [answeredCount, setAnsweredCount] = useState(0);
  const [selectedIds, setSelectedIds] = useState<string[]>([]);
  const [errorMsg, setErrorMsg] = useState("");
  const [retryCountdown, setRetryCountdown] = useState(0);

  const lastSelectionRef = useRef<string[]>([]);
  const retryTimerRef = useRef<ReturnType<typeof setInterval> | null>(null);

  useEffect(() => {
    return () => { if (retryTimerRef.current) clearInterval(retryTimerRef.current); };
  }, []);

  useEffect(() => {
    const fromUrl = searchParams.get("session");
    if (fromUrl) {
      setSessionId(fromUrl);
    } else {
      resolveActiveSession();
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  useEffect(() => {
    if (sessionId) loadSession(sessionId);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [sessionId]);

  async function resolveActiveSession() {
    try {
      const res = await fetch("/api/interview/active");
      if (!res.ok) throw new Error();
      const data = await res.json();
      if (data.completed) { setAnsweredCount(TOTAL_QUESTIONS); setPhase("completed"); return; }
      if (!data.session) { router.replace("/onboarding/stage"); return; }
      setSessionId(data.session.id);
    } catch {
      setErrorMsg("Could not load your interview. Please go back and try again.");
      setPhase("error");
    }
  }

  async function loadSession(sid: string) {
    try {
      const res = await fetch(`/api/interview/${sid}`);
      if (!res.ok) throw new Error();
      const data = await res.json();

      if (data.session.status === "COMPLETED") {
        setAnsweredCount(data.answeredCount);
        setPhase("completed");
        return;
      }

      setAnsweredCount(data.answeredCount);

      if (data.currentQuestion) {
        setCurrentQuestion(data.currentQuestion);
        setSelectedIds([]);
        setPhase("active");
      } else if (data.questions.length === 0) {
        setPhase("lang_select");
      } else {
        setPhase("completed");
      }
    } catch {
      setErrorMsg("Something went wrong loading your interview. Please refresh.");
      setPhase("error");
    }
  }

  async function handleStartInterview() {
    if (!sessionId) return;
    setPhase("starting");
    try {
      const res = await fetch(`/api/interview/${sessionId}/start`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ language: selectedLang }),
      });
      if (!res.ok) throw new Error();
      const data = await res.json();
      setCurrentQuestion(data.question);
      setSelectedIds([]);
      setAnsweredCount(0);
      setPhase("active");
    } catch {
      setErrorMsg("Could not start your interview. Please refresh.");
      setPhase("error");
    }
  }

  const applyAnswerResponse = useCallback((data: { completed?: boolean; question?: Question; alreadyDone?: boolean }) => {
    setSelectedIds([]);
    if (data.completed) {
      setAnsweredCount(TOTAL_QUESTIONS);
      setPhase("completed");
    } else if (data.question) {
      setCurrentQuestion(data.question);
      setAnsweredCount((n) => n + 1);
      setPhase("active");
    }
  }, []);

  const startRetryCountdown = useCallback((savedIds: string[], savedOptions: MCQOption[], seconds = 55) => {
    if (retryTimerRef.current) clearInterval(retryTimerRef.current);
    setRetryCountdown(seconds);
    setPhase("retrying");

    retryTimerRef.current = setInterval(() => {
      setRetryCountdown((prev) => {
        if (prev <= 1) {
          clearInterval(retryTimerRef.current!);
          retryTimerRef.current = null;
          setPhase("submitting");
          return 0;
        }
        return prev - 1;
      });
    }, 1000);

    setTimeout(async () => {
      if (!sessionId) return;
      try {
        const res = await fetch(`/api/interview/${sessionId}/answer`, {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ selectedOptionIds: savedIds, options: savedOptions }),
        });
        const data = await res.json().catch(() => ({}));
        if (!res.ok) {
          if (data.error === "quota_exceeded") {
            startRetryCountdown(savedIds, savedOptions, 55);
            return;
          }
          throw new Error();
        }
        applyAnswerResponse(data);
      } catch {
        setErrorMsg("Something went wrong. Please refresh and try again.");
        setPhase("error");
      }
    }, seconds * 1000);
  }, [sessionId, applyAnswerResponse]);

  function toggleOption(id: string) {
    if (!currentQuestion) return;
    const mode = currentQuestion.selectionMode ?? "single";

    if (mode === "single") {
      setSelectedIds([id]);
    } else {
      setSelectedIds((prev) =>
        prev.includes(id) ? prev.filter((x) => x !== id) : [...prev, id]
      );
    }
  }

  async function handleSubmit() {
    if (selectedIds.length === 0 || !currentQuestion || !sessionId) return;
    setErrorMsg("");
    setPhase("submitting");

    const savedIds = [...selectedIds];
    const savedOptions = (currentQuestion.options ?? []) as MCQOption[];
    lastSelectionRef.current = savedIds;

    try {
      const res = await fetch(`/api/interview/${sessionId}/answer`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ selectedOptionIds: savedIds, options: savedOptions }),
      });
      const data = await res.json().catch(() => ({}));

      if (!res.ok) {
        if (data.error === "quota_exceeded") {
          startRetryCountdown(savedIds, savedOptions);
          return;
        }
        throw new Error();
      }

      applyAnswerResponse(data);
    } catch {
      setErrorMsg("Failed to save your answer. Please try again.");
      setPhase("active");
    }
  }

  const progress = Math.round((answeredCount / TOTAL_QUESTIONS) * 100);
  const questionLabel = currentQuestion ? currentQuestion.questionNo : answeredCount + 1;
  const options = (currentQuestion?.options ?? []) as MCQOption[];
  const selectionMode = currentQuestion?.selectionMode ?? "single";
  const isMultiple = selectionMode === "multiple";
  const canSubmit = selectedIds.length > 0 && phase === "active";

  // ── Completion ────────────────────────────────────────────────────────────
  if (phase === "completed") {
    return (
      <main style={s.root}>
        <div style={{ ...s.card, textAlign: "center", maxWidth: 480 }}>
          <div style={s.completionIcon}>
            <svg width="36" height="36" viewBox="0 0 24 24" fill="none" stroke="#fff" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round">
              <path d="M20 6L9 17l-5-5" />
            </svg>
          </div>
          <h1 style={s.completionTitle}>Interview complete!</h1>
          <p style={s.completionSub}>
            You answered all {TOTAL_QUESTIONS} questions. We&apos;ve saved everything and will use it to build your personalised career profile.
          </p>
          <button onClick={() => router.push("/dashboard")} style={s.primaryBtn}>
            Continue to Dashboard
          </button>
        </div>
        <style>{css}</style>
      </main>
    );
  }

  // ── Error ─────────────────────────────────────────────────────────────────
  if (phase === "error") {
    return (
      <main style={s.root}>
        <div style={{ ...s.card, textAlign: "center", maxWidth: 420 }}>
          <p style={{ color: "#ef4444", fontSize: 15, marginBottom: 20 }}>{errorMsg}</p>
          <button onClick={() => window.location.reload()} style={s.primaryBtn}>Refresh</button>
        </div>
        <style>{css}</style>
      </main>
    );
  }

  // ── Quota retry waiting ───────────────────────────────────────────────────
  if (phase === "retrying") {
    return (
      <main style={s.root}>
        <div style={{ ...s.card, textAlign: "center", maxWidth: 480 }}>
          <div style={{ ...s.spinnerWrap, marginBottom: 20 }}>
            <div style={s.spinner} />
          </div>
          <h2 style={{ fontSize: 18, fontWeight: 700, color: "#0f172a", marginBottom: 10 }}>
            AI is busy right now
          </h2>
          <p style={{ fontSize: 14, color: "#64748b", lineHeight: 1.6, marginBottom: 20 }}>
            Your answer has been saved. The AI will generate your next question shortly.
          </p>
          <div style={{ fontSize: 48, fontWeight: 800, color: "#4f46e5", fontVariantNumeric: "tabular-nums", marginBottom: 8, letterSpacing: "-2px" }}>
            {retryCountdown}
          </div>
          <p style={{ fontSize: 13, color: "#94a3b8" }}>Retrying automatically…</p>
        </div>
        <style>{css}</style>
      </main>
    );
  }

  // ── Loading / Starting ────────────────────────────────────────────────────
  if (phase === "loading" || phase === "starting") {
    return (
      <main style={s.root}>
        <div style={{ ...s.card, textAlign: "center", maxWidth: 420 }}>
          <div style={s.spinnerWrap}><div style={s.spinner} /></div>
          <p style={s.loadingText}>
            {phase === "starting" ? "Generating your first question…" : "Loading your interview…"}
          </p>
          <p style={s.loadingSubtext}>The AI is personalising your session.</p>
        </div>
        <style>{css}</style>
      </main>
    );
  }

  // ── Language selection ────────────────────────────────────────────────────
  if (phase === "lang_select") {
    return (
      <main style={s.root}>
        <div style={{ ...s.card, maxWidth: 520 }}>
          <div style={s.aiBadge}>
            <span style={s.aiDot} />
            <span style={s.aiBadgeText}>AI Interview</span>
          </div>
          <h2 style={s.langTitle}>Choose your interview language</h2>
          <p style={s.langSubtitle}>
            The AI will ask questions in your chosen language. You can answer in any language.
          </p>

          <div style={{ display: "flex", flexDirection: "column", gap: 10, margin: "22px 0" }}>
            {LANG_OPTIONS.map((opt) => {
              const selected = selectedLang === opt.id;
              return (
                <button
                  key={opt.id}
                  onClick={() => setSelectedLang(opt.id)}
                  style={{
                    display: "flex",
                    flexDirection: "column",
                    alignItems: "flex-start",
                    gap: 8,
                    padding: "14px 16px",
                    borderRadius: 14,
                    border: `2px solid ${selected ? "#4f46e5" : "#e2e8f0"}`,
                    background: selected ? "#eef2ff" : "#fafafa",
                    cursor: "pointer",
                    textAlign: "left",
                    transition: "all 0.15s ease",
                    boxShadow: selected ? "0 0 0 4px rgba(79,70,229,0.08)" : "none",
                    width: "100%",
                  }}
                >
                  <div style={{ display: "flex", alignItems: "center", gap: 10, width: "100%" }}>
                    <span style={{ fontSize: 20 }}>{opt.flag}</span>
                    <div style={{ flex: 1 }}>
                      <p style={{ fontSize: 15, fontWeight: 700, color: selected ? "#312e81" : "#0f172a", marginBottom: 1 }}>
                        {opt.label}
                      </p>
                      <p style={{ fontSize: 12, color: selected ? "#6366f1" : "#94a3b8" }}>{opt.desc}</p>
                    </div>
                    <div style={{
                      width: 20, height: 20, borderRadius: "50%",
                      border: `2px solid ${selected ? "#4f46e5" : "#cbd5e1"}`,
                      background: selected ? "#4f46e5" : "transparent",
                      display: "flex", alignItems: "center", justifyContent: "center", flexShrink: 0,
                    }}>
                      {selected && (
                        <svg width="10" height="10" viewBox="0 0 12 12" fill="none">
                          <path d="M2 6l3 3 5-5" stroke="#fff" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" />
                        </svg>
                      )}
                    </div>
                  </div>
                  <div style={{ background: selected ? "rgba(79,70,229,0.07)" : "#f1f5f9", borderRadius: 8, padding: "8px 12px", width: "100%", boxSizing: "border-box" }}>
                    <p style={{ fontSize: 11, fontWeight: 600, color: selected ? "#4f46e5" : "#94a3b8", textTransform: "uppercase", letterSpacing: "0.4px", marginBottom: 3 }}>
                      Example question
                    </p>
                    <p style={{ fontSize: 13, color: selected ? "#3730a3" : "#64748b", lineHeight: 1.5, fontStyle: "italic" }}>
                      {opt.example}
                    </p>
                  </div>
                </button>
              );
            })}
          </div>

          <button onClick={handleStartInterview} style={{ ...s.primaryBtn, width: "100%" }}>
            Start Interview →
          </button>
        </div>
        <style>{css}</style>
      </main>
    );
  }

  // ── Active interview ──────────────────────────────────────────────────────
  return (
    <main style={s.root}>
      {/* Progress bar */}
      <div style={s.progressWrap}>
        <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", marginBottom: 8 }}>
          <span style={s.progressLabel}>Question {questionLabel} of {TOTAL_QUESTIONS}</span>
          <span style={{ fontSize: 12, color: "#94a3b8", fontWeight: 500 }}>{progress}%</span>
        </div>
        <div style={s.progressTrack}>
          <div style={{ ...s.progressFill, width: `${progress}%` }} />
        </div>
      </div>

      <div style={s.card}>
        <div style={s.aiBadge}>
          <span style={s.aiDot} />
          <span style={s.aiBadgeText}>AI Interview</span>
        </div>

        {/* Question text or loading */}
        {phase === "submitting" ? (
          <div style={s.generatingWrap}>
            <div style={s.spinner} />
            <p style={s.generatingText}>Generating next question…</p>
          </div>
        ) : (
          <>
            <p style={s.questionText}>{currentQuestion?.questionText}</p>

            {/* Multiple select hint */}
            {isMultiple && (
              <p style={{ fontSize: 12, color: "#7c3aed", fontWeight: 600, marginBottom: 14, display: "flex", alignItems: "center", gap: 5 }}>
                <svg width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5">
                  <rect x="3" y="3" width="18" height="18" rx="3" />
                  <path d="M9 12l2 2 4-4" strokeLinecap="round" strokeLinejoin="round" />
                </svg>
                Select all that apply
              </p>
            )}

            {/* MCQ Options */}
            <div style={{ display: "flex", flexDirection: "column", gap: 8, marginBottom: 20 }}>
              {options.map((opt) => {
                const selected = selectedIds.includes(opt.id);
                return (
                  <button
                    key={opt.id}
                    type="button"
                    onClick={() => toggleOption(opt.id)}
                    style={{
                      display: "flex",
                      alignItems: "center",
                      gap: 12,
                      padding: "13px 16px",
                      borderRadius: 12,
                      border: `2px solid ${selected ? "#4f46e5" : "#e2e8f0"}`,
                      background: selected ? "#eef2ff" : "#fafafa",
                      cursor: "pointer",
                      textAlign: "left",
                      transition: "all 0.12s ease",
                      boxShadow: selected ? "0 0 0 3px rgba(79,70,229,0.10)" : "none",
                      width: "100%",
                    }}
                  >
                    {/* Indicator */}
                    <div style={{
                      width: 20,
                      height: 20,
                      borderRadius: isMultiple ? 5 : "50%",
                      border: `2px solid ${selected ? "#4f46e5" : "#cbd5e1"}`,
                      background: selected ? "#4f46e5" : "#fff",
                      flexShrink: 0,
                      display: "flex",
                      alignItems: "center",
                      justifyContent: "center",
                      transition: "all 0.12s ease",
                    }}>
                      {selected && (
                        <svg width="10" height="10" viewBox="0 0 12 12" fill="none">
                          <path d="M2 6l3 3 5-5" stroke="#fff" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round" />
                        </svg>
                      )}
                    </div>

                    <span style={{
                      fontSize: 14,
                      fontWeight: selected ? 600 : 500,
                      color: selected ? "#3730a3" : "#334155",
                      lineHeight: 1.4,
                      flex: 1,
                    }}>
                      {opt.text}
                    </span>
                  </button>
                );
              })}
            </div>

            {errorMsg && <p style={s.inlineError}>{errorMsg}</p>}

            <button
              onClick={handleSubmit}
              disabled={!canSubmit}
              style={{
                ...s.primaryBtn,
                opacity: canSubmit ? 1 : 0.4,
                cursor: canSubmit ? "pointer" : "not-allowed",
                width: "100%",
              }}
            >
              {questionLabel === TOTAL_QUESTIONS ? "Finish Interview" : "Next Question →"}
            </button>
          </>
        )}
      </div>
      <style>{css}</style>
    </main>
  );
}

const s: Record<string, React.CSSProperties> = {
  root: {
    minHeight: "100vh",
    background: "linear-gradient(160deg, #f0f4ff 0%, #fafafa 55%, #f5f3ff 100%)",
    display: "flex",
    flexDirection: "column",
    alignItems: "center",
    justifyContent: "center",
    padding: "24px 16px 48px",
    fontFamily: "system-ui, -apple-system, sans-serif",
  },
  progressWrap: { width: "100%", maxWidth: 560, marginBottom: 20 },
  progressTrack: { height: 6, background: "#e2e8f0", borderRadius: 99, overflow: "hidden" },
  progressFill: { height: "100%", background: "linear-gradient(90deg, #4f46e5, #7c3aed)", borderRadius: 99, transition: "width 0.5s ease" },
  progressLabel: { fontSize: 13, fontWeight: 500, color: "#64748b" },
  card: {
    width: "100%",
    maxWidth: 560,
    background: "#ffffff",
    borderRadius: 20,
    border: "1px solid #e8ecf4",
    padding: "26px 22px",
    boxShadow: "0 4px 24px rgba(0,0,0,0.06)",
  },
  aiBadge: { display: "inline-flex", alignItems: "center", gap: 6, background: "rgba(79,70,229,0.07)", borderRadius: 20, padding: "4px 12px", marginBottom: 18 },
  aiDot: { display: "inline-block", width: 7, height: 7, borderRadius: "50%", background: "#4f46e5", animation: "pulse 1.6s ease-in-out infinite" },
  aiBadgeText: { fontSize: 11, fontWeight: 600, color: "#4f46e5", letterSpacing: "0.5px", textTransform: "uppercase" },
  langTitle: { fontSize: "clamp(18px, 5vw, 22px)", fontWeight: 700, color: "#0f172a", letterSpacing: "-0.3px", marginBottom: 8 },
  langSubtitle: { fontSize: 14, color: "#64748b", lineHeight: 1.6 },
  questionText: {
    fontSize: "clamp(16px, 4vw, 19px)",
    fontWeight: 600,
    color: "#0f172a",
    lineHeight: 1.55,
    marginBottom: 20,
    letterSpacing: "-0.1px",
    wordBreak: "break-word",
  },
  inlineError: { color: "#ef4444", fontSize: 13, marginBottom: 12 },
  primaryBtn: {
    display: "inline-flex", alignItems: "center", justifyContent: "center",
    padding: "14px 28px", borderRadius: 12,
    background: "linear-gradient(135deg, #4f46e5, #7c3aed)",
    color: "#fff", fontSize: 15, fontWeight: 600, border: "none",
    boxShadow: "0 4px 16px rgba(79,70,229,0.28)", transition: "all 0.15s ease", letterSpacing: "-0.1px",
  },
  spinnerWrap: { display: "flex", justifyContent: "center", marginBottom: 20 },
  spinner: { width: 36, height: 36, border: "3px solid #e2e8f0", borderTop: "3px solid #4f46e5", borderRadius: "50%", animation: "spin 0.8s linear infinite" },
  loadingText: { fontSize: 16, fontWeight: 600, color: "#0f172a", marginBottom: 8, textAlign: "center" },
  loadingSubtext: { fontSize: 14, color: "#64748b", textAlign: "center" },
  generatingWrap: { display: "flex", flexDirection: "column", alignItems: "center", padding: "24px 0", gap: 14 },
  generatingText: { fontSize: 15, color: "#64748b", fontWeight: 500 },
  completionIcon: {
    display: "inline-flex", alignItems: "center", justifyContent: "center",
    width: 72, height: 72, borderRadius: "50%",
    background: "linear-gradient(135deg, #4f46e5, #7c3aed)",
    marginBottom: 24, boxShadow: "0 12px 32px rgba(79,70,229,0.3)",
    animation: "popIn 0.4s cubic-bezier(0.34,1.56,0.64,1)",
  },
  completionTitle: { fontSize: 26, fontWeight: 800, color: "#0f172a", letterSpacing: "-0.5px", marginBottom: 12 },
  completionSub: { fontSize: 15, color: "#64748b", lineHeight: 1.6, marginBottom: 32 },
};

const css = `
  @keyframes spin { to { transform: rotate(360deg); } }
  @keyframes pulse { 0%,100% { opacity:1; transform:scale(1); } 50% { opacity:0.45; transform:scale(0.8); } }
  @keyframes popIn { from { transform:scale(0.5); opacity:0; } to { transform:scale(1); opacity:1; } }
`;
