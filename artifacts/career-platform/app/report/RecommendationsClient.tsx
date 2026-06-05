"use client";

import { useEffect, useRef, useState } from "react";
import { useRouter } from "next/navigation";

// ── Serializable view types (passed from the server component) ────────────────

export interface CardView {
  id: string;
  careerName: string;
  whatItIs: string;
  whoItSuits: string;
  dailyLife: string;
  salaryRange: string;
  pathToAchieve: string;
  competitionLevel: string;
  requiredSkills: string[];
  growthScope: string;
  jobSecurity: string;
  workLifeBalance: string;
  preparationCost: string;
  timeInvestment: string;
  workEnvironment: string;
  aiAutomationImpact: string;
  backupOptions: string[];
  recommendationRating: number;
}

export interface CategoryView {
  id: string;
  name: string;
  description: string | null;
  cards: CardView[];
}

export interface SectionView {
  id: string;
  rank: number;
  title: string;
  summary: string | null;
  categories: CategoryView[];
}

export interface InteractionState {
  liked: boolean;
  explored: boolean;
  tags: string[];
}

const PRIORITY_TAGS = ["Top 1", "Top 2", "Top 3", "Top 4", "Top 5"];

interface Props {
  status: string; // PENDING | GENERATING | READY | FAILED
  sections: SectionView[];
  initialInteractions?: Record<string, InteractionState>;
}

const EMPTY_STATE: InteractionState = { liked: false, explored: false, tags: [] };

// ── Small UI helpers ──────────────────────────────────────────────────────────

function Stars({ rating }: { rating: number }) {
  const r = Math.max(0, Math.min(7, rating));
  return (
    <span style={{ display: "inline-flex", alignItems: "center", gap: "2px" }} aria-label={`${r} out of 7`}>
      {Array.from({ length: 7 }).map((_, i) => (
        <svg
          key={i}
          width="13"
          height="13"
          viewBox="0 0 24 24"
          fill={i < r ? "#f59e0b" : "#e2e8f0"}
          stroke="none"
        >
          <path d="M12 2l2.9 6.26L22 9.27l-5 4.87 1.18 6.88L12 17.77l-6.18 3.25L7 14.14 2 9.27l7.1-1.01L12 2z" />
        </svg>
      ))}
      <span style={{ fontSize: "12px", fontWeight: 700, color: "#b45309", marginLeft: "4px" }}>{r}/7</span>
    </span>
  );
}

function competitionColor(level: string): { color: string; bg: string } {
  const l = level.toLowerCase();
  if (l.includes("very")) return { color: "#b91c1c", bg: "#fef2f2" };
  if (l.includes("high")) return { color: "#c2410c", bg: "#fff7ed" };
  if (l.includes("low")) return { color: "#166534", bg: "#f0fdf4" };
  return { color: "#b45309", bg: "#fffbeb" }; // moderate
}

function Stat({ label, value }: { label: string; value: string }) {
  if (!value) return null;
  return (
    <div style={{ display: "flex", flexDirection: "column", gap: "3px" }}>
      <span style={{ fontSize: "10px", fontWeight: 600, color: "#94a3b8", textTransform: "uppercase", letterSpacing: "0.4px" }}>
        {label}
      </span>
      <span style={{ fontSize: "13px", color: "#334155", lineHeight: 1.45 }}>{value}</span>
    </div>
  );
}

function Block({ label, value }: { label: string; value: string }) {
  if (!value) return null;
  return (
    <div>
      <p style={{ fontSize: "10px", fontWeight: 600, color: "#94a3b8", textTransform: "uppercase", letterSpacing: "0.4px", marginBottom: "4px" }}>
        {label}
      </p>
      <p style={{ fontSize: "13px", color: "#334155", lineHeight: 1.55 }}>{value}</p>
    </div>
  );
}

function Pills({ items, color, bg }: { items: string[]; color: string; bg: string }) {
  if (!items?.length) return null;
  return (
    <div style={{ display: "flex", flexWrap: "wrap", gap: "5px" }}>
      {items.map((t, i) => (
        <span key={i} style={{ fontSize: "12px", color, background: bg, padding: "3px 9px", borderRadius: "20px" }}>
          {t}
        </span>
      ))}
    </div>
  );
}

function HeartIcon({ filled }: { filled: boolean }) {
  return (
    <svg
      width="18"
      height="18"
      viewBox="0 0 24 24"
      fill={filled ? "#e11d48" : "none"}
      stroke={filled ? "#e11d48" : "#94a3b8"}
      strokeWidth="2"
      strokeLinecap="round"
      strokeLinejoin="round"
    >
      <path d="M20.84 4.61a5.5 5.5 0 0 0-7.78 0L12 5.67l-1.06-1.06a5.5 5.5 0 1 0-7.78 7.78l1.06 1.06L12 21.23l7.78-7.78 1.06-1.06a5.5 5.5 0 0 0 0-7.78z" />
    </svg>
  );
}

// ── Career card ───────────────────────────────────────────────────────────────

interface CardHandlers {
  onToggleLike: (cardId: string) => void;
  onExplore: (cardId: string) => void;
  onToggleTag: (cardId: string, careerName: string, tag: string) => void;
}

function CareerCardItem({
  card,
  state,
  handlers,
}: {
  card: CardView;
  state: InteractionState;
  handlers: CardHandlers;
}) {
  const [open, setOpen] = useState(false);
  const comp = competitionColor(card.competitionLevel);
  const activeTag = PRIORITY_TAGS.find((t) => state.tags.includes(t));

  function toggleOpen() {
    const next = !open;
    setOpen(next);
    if (next && !state.explored) handlers.onExplore(card.id);
  }

  return (
    <div style={{ background: "#fff", border: "1px solid #e8ecf4", borderRadius: "14px", overflow: "hidden" }}>
      {/* Header — always visible */}
      <div
        role="button"
        tabIndex={0}
        onClick={toggleOpen}
        onKeyDown={(e) => {
          if (e.key === "Enter" || e.key === " ") {
            e.preventDefault();
            toggleOpen();
          }
        }}
        style={{
          cursor: "pointer",
          padding: "16px 18px",
          display: "flex",
          flexDirection: "column",
          gap: "10px",
        }}
      >
        <div style={{ display: "flex", alignItems: "flex-start", justifyContent: "space-between", gap: "12px" }}>
          <div style={{ display: "flex", flexDirection: "column", gap: "6px", flex: 1, minWidth: 0 }}>
            <h4 style={{ fontSize: "16px", fontWeight: 600, color: "#0f172a", lineHeight: 1.3 }}>{card.careerName}</h4>
            <div style={{ display: "flex", alignItems: "center", flexWrap: "wrap", gap: "8px" }}>
              <Stars rating={card.recommendationRating} />
              {state.explored && (
                <span style={{ fontSize: "10px", fontWeight: 700, color: "#64748b", background: "#f1f5f9", padding: "2px 8px", borderRadius: "20px", textTransform: "uppercase", letterSpacing: "0.4px" }}>
                  Explored
                </span>
              )}
              {activeTag && (
                <span style={{ fontSize: "10px", fontWeight: 700, color: "#4338ca", background: "#eef2ff", padding: "2px 8px", borderRadius: "20px", textTransform: "uppercase", letterSpacing: "0.4px" }}>
                  ★ {activeTag}
                </span>
              )}
            </div>
          </div>

          <div style={{ display: "flex", alignItems: "center", gap: "10px", flexShrink: 0 }}>
            <button
              type="button"
              aria-label={state.liked ? "Unlike" : "Like"}
              onClick={(e) => {
                e.stopPropagation();
                handlers.onToggleLike(card.id);
              }}
              style={{
                background: state.liked ? "#fff1f2" : "#f8fafc",
                border: `1px solid ${state.liked ? "#fecdd3" : "#e8ecf4"}`,
                borderRadius: "10px",
                width: "36px",
                height: "36px",
                display: "flex",
                alignItems: "center",
                justifyContent: "center",
                cursor: "pointer",
              }}
            >
              <HeartIcon filled={state.liked} />
            </button>
            <svg
              width="18"
              height="18"
              viewBox="0 0 24 24"
              fill="none"
              stroke="#94a3b8"
              strokeWidth="2.5"
              strokeLinecap="round"
              strokeLinejoin="round"
              style={{ transform: open ? "rotate(180deg)" : "none", transition: "transform 0.2s" }}
            >
              <path d="M6 9l6 6 6-6" />
            </svg>
          </div>
        </div>

        {card.whatItIs && (
          <p style={{ fontSize: "13.5px", color: "#475569", lineHeight: 1.55 }}>{card.whatItIs}</p>
        )}
      </div>

      {/* Expanded detail */}
      {open && (
        <div style={{ padding: "0 18px 18px", display: "flex", flexDirection: "column", gap: "16px", borderTop: "1px solid #f1f5f9", paddingTop: "16px" }}>
          {/* Priority tag selector */}
          <div>
            <p style={{ fontSize: "10px", fontWeight: 600, color: "#94a3b8", textTransform: "uppercase", letterSpacing: "0.4px", marginBottom: "8px" }}>
              Set priority
            </p>
            <div style={{ display: "flex", flexWrap: "wrap", gap: "6px" }}>
              {PRIORITY_TAGS.map((tag) => {
                const active = state.tags.includes(tag);
                return (
                  <button
                    key={tag}
                    type="button"
                    onClick={() => handlers.onToggleTag(card.id, card.careerName, tag)}
                    style={{
                      fontSize: "12px",
                      fontWeight: 600,
                      padding: "6px 12px",
                      borderRadius: "20px",
                      cursor: "pointer",
                      border: active ? "1px solid #4f46e5" : "1px solid #e2e8f0",
                      background: active ? "#4f46e5" : "#fff",
                      color: active ? "#fff" : "#475569",
                    }}
                  >
                    {active ? `★ ${tag}` : tag}
                  </button>
                );
              })}
            </div>
          </div>

          <Block label="Who it suits" value={card.whoItSuits} />
          <Block label="A typical day" value={card.dailyLife} />
          <Block label="How to get there" value={card.pathToAchieve} />

          <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fill, minmax(140px, 1fr))", gap: "14px" }}>
            <Stat label="Salary range" value={card.salaryRange} />
            <Stat label="Job security" value={card.jobSecurity} />
            <Stat label="Work-life balance" value={card.workLifeBalance} />
            <Stat label="Prep cost" value={card.preparationCost} />
            <Stat label="Time investment" value={card.timeInvestment} />
            <Stat label="Work environment" value={card.workEnvironment} />
          </div>

          {card.competitionLevel && (
            <div>
              <p style={{ fontSize: "10px", fontWeight: 600, color: "#94a3b8", textTransform: "uppercase", letterSpacing: "0.4px", marginBottom: "5px" }}>
                Competition
              </p>
              <span style={{ fontSize: "12px", fontWeight: 600, color: comp.color, background: comp.bg, padding: "4px 10px", borderRadius: "8px" }}>
                {card.competitionLevel}
              </span>
            </div>
          )}

          {card.requiredSkills?.length > 0 && (
            <div>
              <p style={{ fontSize: "10px", fontWeight: 600, color: "#94a3b8", textTransform: "uppercase", letterSpacing: "0.4px", marginBottom: "6px" }}>
                Skills needed
              </p>
              <Pills items={card.requiredSkills} color="#1d4ed8" bg="#eff6ff" />
            </div>
          )}

          <Block label="Growth scope" value={card.growthScope} />
          <Block label="AI / automation impact" value={card.aiAutomationImpact} />

          {card.backupOptions?.length > 0 && (
            <div>
              <p style={{ fontSize: "10px", fontWeight: 600, color: "#94a3b8", textTransform: "uppercase", letterSpacing: "0.4px", marginBottom: "6px" }}>
                Backup options
              </p>
              <Pills items={card.backupOptions} color="#64748b" bg="#f1f5f9" />
            </div>
          )}
        </div>
      )}
    </div>
  );
}

function rankBadge(rank: number): { label: string; color: string; bg: string } {
  if (rank === 1) return { label: "Top match", color: "#15803d", bg: "#dcfce7" };
  if (rank === 2) return { label: "Strong fit", color: "#1d4ed8", bg: "#dbeafe" };
  return { label: "Worth considering", color: "#b45309", bg: "#fef3c7" };
}

// ── Main component ────────────────────────────────────────────────────────────

interface PendingMove {
  cardId: string;
  tag: string;
  toCareerName: string;
  fromCareerName: string;
}

export default function RecommendationsClient({ status, sections, initialInteractions }: Props) {
  const router = useRouter();
  const triggered = useRef(false);
  const [retrying, setRetrying] = useState(false);
  const [interactions, setInteractions] = useState<Record<string, InteractionState>>(
    initialInteractions ?? {},
  );
  const [pendingMove, setPendingMove] = useState<PendingMove | null>(null);
  const [activeSectionId, setActiveSectionId] = useState<string | null>(
    sections[0]?.id ?? null,
  );
  const [activeCategoryId, setActiveCategoryId] = useState<string | null>(
    sections[0]?.categories[0]?.id ?? null,
  );

  const inProgress = status === "PENDING" || status === "GENERATING";

  // Auto-trigger generation + poll for completion while pending
  useEffect(() => {
    if (!inProgress) return;

    if (!triggered.current) {
      triggered.current = true;
      fetch("/api/recommendations/generate", { method: "POST" }).catch(() => {});
    }

    const interval = setInterval(() => router.refresh(), 12000);
    return () => clearInterval(interval);
  }, [inProgress, router]);

  function getState(id: string): InteractionState {
    return interactions[id] ?? EMPTY_STATE;
  }

  function toggleLike(cardId: string) {
    const cur = getState(cardId).liked;
    const next = !cur;
    setInteractions((p) => ({ ...p, [cardId]: { ...(p[cardId] ?? EMPTY_STATE), liked: next } }));
    const revert = () =>
      setInteractions((p) => ({ ...p, [cardId]: { ...(p[cardId] ?? EMPTY_STATE), liked: cur } }));
    fetch("/api/interactions/like", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ careerCardId: cardId, liked: next }),
    })
      .then((res) => {
        if (!res.ok) revert();
      })
      .catch(revert);
  }

  function markExplored(cardId: string) {
    if (getState(cardId).explored) return;
    setInteractions((p) => ({ ...p, [cardId]: { ...(p[cardId] ?? EMPTY_STATE), explored: true } }));
    fetch("/api/interactions/explore", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ careerCardId: cardId }),
    }).catch(() => {});
  }

  function applyTagLocally(cardId: string, tag: string) {
    setInteractions((p) => {
      const copy: Record<string, InteractionState> = {};
      for (const id of Object.keys(p)) {
        copy[id] = p[id].tags.includes(tag)
          ? { ...p[id], tags: p[id].tags.filter((t) => t !== tag) }
          : p[id];
      }
      const base = copy[cardId] ?? EMPTY_STATE;
      copy[cardId] = { ...base, tags: Array.from(new Set([...base.tags, tag])) };
      return copy;
    });
  }

  function removeTagLocally(cardId: string, tag: string) {
    setInteractions((p) => ({
      ...p,
      [cardId]: { ...(p[cardId] ?? EMPTY_STATE), tags: (p[cardId]?.tags ?? []).filter((t) => t !== tag) },
    }));
  }

  async function assignTag(cardId: string, tag: string, confirm: boolean) {
    try {
      const res = await fetch("/api/interactions/tag", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ careerCardId: cardId, tag, action: "assign", confirm }),
      });
      if (res.status === 409) return false; // conflict — caller handles
      if (res.ok) {
        applyTagLocally(cardId, tag);
        return true;
      }
    } catch {
      /* ignore */
    }
    return true; // don't surface a conflict prompt for generic failures
  }

  async function toggleTag(cardId: string, careerName: string, tag: string) {
    const has = getState(cardId).tags.includes(tag);

    if (has) {
      // Remove this tag from this card.
      removeTagLocally(cardId, tag);
      fetch("/api/interactions/tag", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ careerCardId: cardId, tag, action: "remove" }),
      }).catch(() => {});
      return;
    }

    // Assign — may conflict if another card holds the tag.
    const res = await fetch("/api/interactions/tag", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ careerCardId: cardId, tag, action: "assign", confirm: false }),
    }).catch(() => null);

    if (res && res.status === 409) {
      const data = (await res.json().catch(() => ({}))) as { currentCareerName?: string };
      setPendingMove({
        cardId,
        tag,
        toCareerName: careerName,
        fromCareerName: data.currentCareerName ?? "another career",
      });
      return;
    }

    if (res && res.ok) applyTagLocally(cardId, tag);
  }

  async function confirmMove() {
    if (!pendingMove) return;
    const { cardId, tag } = pendingMove;
    setPendingMove(null);
    await assignTag(cardId, tag, true);
  }

  async function retry() {
    setRetrying(true);
    try {
      await fetch("/api/recommendations/generate", { method: "POST" });
      router.refresh();
    } finally {
      setTimeout(() => setRetrying(false), 1500);
    }
  }

  // ── In-progress ─────────────────────────────────────────────
  if (inProgress) {
    return (
      <div style={{ background: "#fff", border: "1px solid #e8ecf4", borderRadius: "16px", padding: "36px 24px", textAlign: "center", boxShadow: "0 1px 4px rgba(0,0,0,0.04)" }}>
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
          Finding your best career matches…
        </p>
        <p style={{ fontSize: "14px", color: "#64748b" }}>
          The AI is building stage-safe recommendations from your profile. This takes about a minute — the page updates automatically.
        </p>
      </div>
    );
  }

  // ── Failed ──────────────────────────────────────────────────
  if (status === "FAILED") {
    return (
      <div style={{ background: "#fef2f2", border: "1px solid #fecaca", borderRadius: "16px", padding: "24px", textAlign: "center" }}>
        <p style={{ fontSize: "15px", fontWeight: 600, color: "#b91c1c", marginBottom: "8px" }}>
          Could not generate recommendations
        </p>
        <p style={{ fontSize: "14px", color: "#64748b", marginBottom: "16px" }}>
          This is usually a temporary AI quota issue. You can try again now or check back in a little while.
        </p>
        <button
          onClick={retry}
          disabled={retrying}
          style={{
            background: "#dc2626",
            color: "#fff",
            fontSize: "14px",
            fontWeight: 600,
            padding: "9px 20px",
            borderRadius: "9px",
            border: "none",
            cursor: retrying ? "default" : "pointer",
            opacity: retrying ? 0.7 : 1,
          }}
        >
          {retrying ? "Retrying…" : "Try again"}
        </button>
      </div>
    );
  }

  // ── Ready ───────────────────────────────────────────────────
  if (status === "READY" && sections.length > 0) {
    const handlers: CardHandlers = {
      onToggleLike: toggleLike,
      onExplore: markExplored,
      onToggleTag: toggleTag,
    };

    const activeSection =
      sections.find((s) => s.id === activeSectionId) ?? sections[0];
    const activeCategory =
      activeSection.categories.find((c) => c.id === activeCategoryId) ??
      activeSection.categories[0];

    return (
      <div style={{ display: "flex", flexDirection: "column", gap: "24px" }}>
        {/* Mode selector buttons */}
        <div style={{ display: "flex", flexWrap: "wrap", gap: "10px" }}>
          {sections.map((section) => {
            const badge = rankBadge(section.rank);
            const active = section.id === activeSection.id;
            return (
              <button
                key={section.id}
                type="button"
                onClick={() => {
                  setActiveSectionId(section.id);
                  setActiveCategoryId(section.categories[0]?.id ?? null);
                }}
                style={{
                  display: "flex",
                  alignItems: "center",
                  gap: "8px",
                  fontSize: "14px",
                  fontWeight: 600,
                  padding: "10px 16px",
                  borderRadius: "12px",
                  cursor: "pointer",
                  border: active ? "1px solid #4f46e5" : "1px solid #e2e8f0",
                  background: active ? "#4f46e5" : "#fff",
                  color: active ? "#fff" : "#334155",
                  boxShadow: active ? "0 2px 8px rgba(79,70,229,0.25)" : "none",
                  transition: "all 0.15s",
                }}
              >
                {section.title}
                <span
                  style={{
                    fontSize: "10px",
                    fontWeight: 700,
                    color: active ? "#fff" : badge.color,
                    background: active ? "rgba(255,255,255,0.22)" : badge.bg,
                    padding: "2px 8px",
                    borderRadius: "20px",
                  }}
                >
                  {badge.label}
                </span>
              </button>
            );
          })}
        </div>

        {/* Category selector buttons */}
        <div style={{ display: "flex", flexWrap: "wrap", gap: "8px" }}>
          {activeSection.categories.map((cat) => {
            const active = cat.id === activeCategory?.id;
            return (
              <button
                key={cat.id}
                type="button"
                onClick={() => setActiveCategoryId(cat.id)}
                style={{
                  fontSize: "13px",
                  fontWeight: 600,
                  padding: "8px 14px",
                  borderRadius: "20px",
                  cursor: "pointer",
                  border: active ? "1px solid #4338ca" : "1px solid #e2e8f0",
                  background: active ? "#eef2ff" : "#fff",
                  color: active ? "#4338ca" : "#64748b",
                  transition: "all 0.15s",
                }}
              >
                {cat.name}
              </button>
            );
          })}
        </div>

        {/* Active category cards */}
        {activeCategory && (
          <div>
            <div style={{ display: "flex", flexDirection: "column", gap: "12px" }}>
              {activeCategory.cards.map((card) => (
                <CareerCardItem
                  key={card.id}
                  card={card}
                  state={getState(card.id)}
                  handlers={handlers}
                />
              ))}
            </div>
          </div>
        )}

        {/* Move-tag confirmation modal */}
        {pendingMove && (
          <div
            onClick={() => setPendingMove(null)}
            style={{
              position: "fixed",
              inset: 0,
              background: "rgba(15,23,42,0.45)",
              display: "flex",
              alignItems: "center",
              justifyContent: "center",
              padding: "20px",
              zIndex: 50,
            }}
          >
            <div
              onClick={(e) => e.stopPropagation()}
              style={{
                background: "#fff",
                borderRadius: "16px",
                padding: "24px",
                maxWidth: "380px",
                width: "100%",
                boxShadow: "0 20px 50px rgba(0,0,0,0.25)",
              }}
            >
              <p style={{ fontSize: "16px", fontWeight: 700, color: "#0f172a", marginBottom: "10px" }}>
                Move {pendingMove.tag}?
              </p>
              <p style={{ fontSize: "14px", color: "#475569", lineHeight: 1.6, marginBottom: "20px" }}>
                <strong>{pendingMove.tag}</strong> is currently on{" "}
                <strong>{pendingMove.fromCareerName}</strong>. Move it to{" "}
                <strong>{pendingMove.toCareerName}</strong> instead?
              </p>
              <div style={{ display: "flex", gap: "10px", justifyContent: "flex-end" }}>
                <button
                  onClick={() => setPendingMove(null)}
                  style={{
                    fontSize: "14px",
                    fontWeight: 600,
                    color: "#475569",
                    background: "#f1f5f9",
                    border: "none",
                    borderRadius: "9px",
                    padding: "9px 16px",
                    cursor: "pointer",
                  }}
                >
                  Cancel
                </button>
                <button
                  onClick={confirmMove}
                  style={{
                    fontSize: "14px",
                    fontWeight: 600,
                    color: "#fff",
                    background: "#4f46e5",
                    border: "none",
                    borderRadius: "9px",
                    padding: "9px 16px",
                    cursor: "pointer",
                  }}
                >
                  Move tag
                </button>
              </div>
            </div>
          </div>
        )}
      </div>
    );
  }

  // ── Ready but no data (rare — validation normally prevents this) ─
  if (status === "READY") {
    return (
      <div style={{ background: "#fff", border: "1px solid #e8ecf4", borderRadius: "16px", padding: "24px", textAlign: "center" }}>
        <p style={{ fontSize: "15px", fontWeight: 600, color: "#0f172a", marginBottom: "8px" }}>
          No recommendations to show yet
        </p>
        <p style={{ fontSize: "14px", color: "#64748b", marginBottom: "16px" }}>
          Something went wrong building your matches. Please try generating again.
        </p>
        <button
          onClick={retry}
          disabled={retrying}
          style={{
            background: "#4f46e5",
            color: "#fff",
            fontSize: "14px",
            fontWeight: 600,
            padding: "9px 20px",
            borderRadius: "9px",
            border: "none",
            cursor: retrying ? "default" : "pointer",
            opacity: retrying ? 0.7 : 1,
          }}
        >
          {retrying ? "Retrying…" : "Try again"}
        </button>
      </div>
    );
  }

  return null;
}
