"use client";

import { useEffect, useRef, useState } from "react";
import { useRouter } from "next/navigation";

// ── Types ─────────────────────────────────────────────────────────────────────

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

interface Props {
  status: string;
  sections: SectionView[];
  initialInteractions?: Record<string, InteractionState>;
}

const EMPTY_STATE: InteractionState = { liked: false, explored: false, tags: [] };
const PRIORITY_TAGS = ["Top 1", "Top 2", "Top 3", "Top 4", "Top 5"];

// ── Text helpers ──────────────────────────────────────────────────────────────

/** Clip a string to maxLen chars, appending "…" if trimmed. */
function clip(value: string | undefined | null, maxLen: number): string {
  if (!value) return "";
  const v = value.trim();
  return v.length > maxLen ? v.slice(0, maxLen).trimEnd() + "…" : v;
}

/** Return up to `max` items from an array. */
function head<T>(arr: T[] | undefined | null, max: number): T[] {
  if (!arr?.length) return [];
  return arr.slice(0, max);
}

// ── Design tokens ─────────────────────────────────────────────────────────────

type CS = { color: string; border: string; bg: string };

const C = {
  salary:  { color: "#3730a3", border: "#a5b4fc", bg: "#eef2ff" } as CS,
  path:    { color: "#5b21b6", border: "#c4b5fd", bg: "#f5f3ff" } as CS,
  skill:   { color: "#1d4ed8", border: "#bfdbfe", bg: "#eff6ff" } as CS,
  backup:  { color: "#475569", border: "#cbd5e1", bg: "#f1f5f9" } as CS,
  neutral: { color: "#475569", border: "#cbd5e1", bg: "#f8fafc" } as CS,
  env:     { color: "#0f766e", border: "#99f6e4", bg: "#f0fdfa" } as CS,
  high:    { color: "#15803d", border: "#86efac", bg: "#f0fdf4" } as CS,
  medium:  { color: "#b45309", border: "#fcd34d", bg: "#fffbeb" } as CS,
  low:     { color: "#b91c1c", border: "#fca5a5", bg: "#fef2f2" } as CS,
  blue:    { color: "#1d4ed8", border: "#93c5fd", bg: "#eff6ff" } as CS,
} as const;

function levelCS(value: string, goodIsHigh = true): CS {
  const v = value.toLowerCase().trim();
  if (v.startsWith("very high") || v.startsWith("very")) return goodIsHigh ? C.high : C.low;
  if (v.startsWith("high"))   return goodIsHigh ? C.high : C.low;
  if (v.startsWith("medium") || v.startsWith("moderate") || v.startsWith("med")) return C.medium;
  if (v.startsWith("low"))    return goodIsHigh ? C.low : C.high;
  return C.neutral;
}

function competitionCS(value: string): CS {
  const v = value.toLowerCase();
  if (v.includes("very high") || v.includes("very")) return C.low;
  if (v.includes("high"))   return { color: "#c2410c", border: "#fed7aa", bg: "#fff7ed" };
  if (v.includes("low"))    return C.high;
  return C.medium;
}

function aiCS(value: string): CS {
  const v = value.toLowerCase();
  if (v.includes("low risk") || v.includes("support")) return C.high;
  if (v.includes("high risk")) return C.low;
  if (v.includes("medium risk")) return C.medium;
  return C.blue;
}

// ── Micro components ──────────────────────────────────────────────────────────

/** Bordered chip with ellipsis-safe text. */
function Chip({ text, s, wrap = false }: { text: string; s: CS; wrap?: boolean }) {
  return (
    <span style={{
      display: "inline-block",
      fontSize: 11,
      fontWeight: 500,
      color: s.color,
      background: s.bg,
      border: `1.5px solid ${s.border}`,
      borderRadius: 7,
      padding: "3px 8px",
      lineHeight: 1.4,
      maxWidth: wrap ? "100%" : 200,
      overflow: "hidden",
      textOverflow: "ellipsis",
      whiteSpace: wrap ? "normal" : ("nowrap" as const),
      wordBreak: wrap ? ("break-word" as const) : "normal",
      boxSizing: "border-box" as const,
      flexShrink: 0,
    }}>
      {text}
    </span>
  );
}

/** Compact labeled row: label above, chips below. */
function Row({ label, children }: { label: string; children: React.ReactNode }) {
  return (
    <div style={{ display: "flex", flexDirection: "column" as const, gap: 4 }}>
      <span style={{ fontSize: 9, fontWeight: 700, color: "#94a3b8", textTransform: "uppercase" as const, letterSpacing: "0.5px" }}>{label}</span>
      <div style={{ display: "flex", flexWrap: "wrap" as const, gap: 4, minWidth: 0 }}>
        {children}
      </div>
    </div>
  );
}

/** Single stat cell: label + one chip stacked. */
function Stat({ label, value, s }: { label: string; value: string; s: CS }) {
  if (!value) return null;
  return (
    <div style={{ display: "flex", flexDirection: "column" as const, gap: 3 }}>
      <span style={{ fontSize: 9, fontWeight: 700, color: "#94a3b8", textTransform: "uppercase" as const, letterSpacing: "0.4px" }}>{label}</span>
      <span style={{
        display: "inline-block", fontSize: 11, fontWeight: 600,
        color: s.color, background: s.bg,
        border: `1.5px solid ${s.border}`,
        borderRadius: 7, padding: "2px 7px", lineHeight: 1.4,
        overflow: "hidden", textOverflow: "ellipsis",
        whiteSpace: "nowrap" as const, maxWidth: 110,
      }}>
        {clip(value, 20)}
      </span>
    </div>
  );
}

function Stars({ rating }: { rating: number }) {
  const r = Math.max(0, Math.min(7, rating));
  return (
    <span style={{ display: "inline-flex", alignItems: "center", gap: 2 }}>
      {Array.from({ length: 7 }).map((_, i) => (
        <svg key={i} width="10" height="10" viewBox="0 0 24 24" fill={i < r ? "#f59e0b" : "#e2e8f0"} stroke="none">
          <path d="M12 2l2.9 6.26L22 9.27l-5 4.87 1.18 6.88L12 17.77l-6.18 3.25L7 14.14 2 9.27l7.1-1.01L12 2z" />
        </svg>
      ))}
      <span style={{ fontSize: 10, fontWeight: 700, color: "#b45309", marginLeft: 3 }}>{r}/7</span>
    </span>
  );
}

function HeartIcon({ filled }: { filled: boolean }) {
  return (
    <svg width="15" height="15" viewBox="0 0 24 24" fill={filled ? "#e11d48" : "none"} stroke={filled ? "#e11d48" : "#94a3b8"} strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
      <path d="M20.84 4.61a5.5 5.5 0 0 0-7.78 0L12 5.67l-1.06-1.06a5.5 5.5 0 1 0-7.78 7.78l1.06 1.06L12 21.23l7.78-7.78 1.06-1.06a5.5 5.5 0 0 0 0-7.78z" />
    </svg>
  );
}

function ChevronIcon({ open }: { open: boolean }) {
  return (
    <svg width="13" height="13" viewBox="0 0 24 24" fill="none" stroke={open ? "#4f46e5" : "#94a3b8"} strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round"
      style={{ transform: open ? "rotate(180deg)" : "none", transition: "transform 0.18s", flexShrink: 0 }}>
      <path d="M6 9l6 6 6-6" />
    </svg>
  );
}

// ── Career card ───────────────────────────────────────────────────────────────

interface CardHandlers {
  onToggleLike: (cardId: string) => void;
  onExplore: (cardId: string) => void;
  onToggleTag: (cardId: string, careerName: string, tag: string) => void;
}

function CareerCardItem({ card, state, handlers }: { card: CardView; state: InteractionState; handlers: CardHandlers }) {
  const [open, setOpen] = useState(false);

  // First path segment = qualification needed (e.g. "12th PCM")
  const pathSegments = (card.pathToAchieve ?? "").split(/\s*[→>]\s*/).map((s) => s.trim()).filter(Boolean);
  const qualification = clip(pathSegments[0], 22);
  const compCS = competitionCS(card.competitionLevel);
  const activeTag = PRIORITY_TAGS.find((t) => state.tags.includes(t));

  function toggleOpen() {
    const next = !open;
    setOpen(next);
    if (next && !state.explored) handlers.onExplore(card.id);
  }

  return (
    <div style={{
      background: "#fff",
      border: `1.5px solid ${open ? "#c7d2fe" : "#e8ecf4"}`,
      borderRadius: 12,
      overflow: "hidden",
      boxSizing: "border-box" as const,
      width: "100%",
      boxShadow: open ? "0 2px 12px rgba(79,70,229,0.07)" : "none",
      transition: "border-color 0.15s, box-shadow 0.15s",
    }}>

      {/* ── Collapsed header — always visible ────────────────────── */}
      <div style={{ padding: "11px 12px 10px", boxSizing: "border-box" as const }}>

        {/* Line 1: career name + like + chevron */}
        <div style={{ display: "flex", alignItems: "center", gap: 6, marginBottom: 7, minWidth: 0 }}>
          <h4 style={{
            flex: 1, minWidth: 0,
            fontSize: 13, fontWeight: 700, color: "#0f172a",
            overflow: "hidden", textOverflow: "ellipsis", whiteSpace: "nowrap" as const,
            lineHeight: 1.3,
          }}>
            {card.careerName}
          </h4>

          {activeTag && (
            <span style={{ fontSize: 9, fontWeight: 700, color: "#4338ca", background: "#eef2ff", padding: "2px 6px", borderRadius: 20, whiteSpace: "nowrap" as const, flexShrink: 0 }}>
              ★ {activeTag}
            </span>
          )}

          <button
            type="button"
            aria-label={state.liked ? "Unlike" : "Like"}
            onClick={(e) => { e.stopPropagation(); handlers.onToggleLike(card.id); }}
            style={{ background: state.liked ? "#fff1f2" : "#f8fafc", border: `1px solid ${state.liked ? "#fecdd3" : "#e8ecf4"}`, borderRadius: 7, width: 28, height: 28, display: "flex", alignItems: "center", justifyContent: "center", cursor: "pointer", flexShrink: 0 }}
          >
            <HeartIcon filled={state.liked} />
          </button>

          <button
            type="button"
            aria-label={open ? "Collapse" : "Expand"}
            onClick={toggleOpen}
            style={{ background: open ? "#eef2ff" : "#f8fafc", border: `1px solid ${open ? "#c7d2fe" : "#e8ecf4"}`, borderRadius: 7, width: 28, height: 28, display: "flex", alignItems: "center", justifyContent: "center", cursor: "pointer", flexShrink: 0 }}
          >
            <ChevronIcon open={open} />
          </button>
        </div>

        {/* Line 2: stars */}
        <div style={{ marginBottom: 8 }}>
          <Stars rating={card.recommendationRating} />
        </div>

        {/* Line 3: 3 key preview chips */}
        <div style={{ display: "flex", flexWrap: "wrap" as const, gap: 5, minWidth: 0 }}>
          {card.salaryRange && (
            <Chip text={clip(card.salaryRange, 18)} s={C.salary} />
          )}
          {qualification && (
            <Chip text={qualification} s={C.path} />
          )}
          {card.competitionLevel && (
            <Chip text={clip(card.competitionLevel, 20)} s={compCS} />
          )}
        </div>
      </div>

      {/* ── Expanded body ─────────────────────────────────────────── */}
      {open && (
        <div style={{ borderTop: "1px solid #f0f4ff", padding: "12px 12px 14px", display: "flex", flexDirection: "column" as const, gap: 11, boxSizing: "border-box" as const }}>

          {/* PATH */}
          {card.pathToAchieve && (
            <Row label="Path">
              <Chip text={clip(card.pathToAchieve, 55)} s={C.path} wrap />
            </Row>
          )}

          {/* SKILLS — max 5 */}
          {(card.requiredSkills?.length ?? 0) > 0 && (
            <Row label="Skills">
              {head(card.requiredSkills, 5).map((sk, i) => (
                <Chip key={i} text={clip(sk, 18)} s={C.skill} />
              ))}
            </Row>
          )}

          {/* STATS GRID */}
          <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fill, minmax(80px, 1fr))", gap: 8, minWidth: 0 }}>
            {card.growthScope        && <Stat label="Growth"    value={card.growthScope}        s={levelCS(card.growthScope)} />}
            {card.workLifeBalance    && <Stat label="Balance"   value={card.workLifeBalance}    s={levelCS(card.workLifeBalance)} />}
            {card.jobSecurity        && <Stat label="Security"  value={card.jobSecurity}        s={levelCS(card.jobSecurity)} />}
            {card.preparationCost    && <Stat label="Cost"      value={card.preparationCost}    s={C.neutral} />}
            {card.timeInvestment     && <Stat label="Time"      value={card.timeInvestment}     s={C.neutral} />}
            {card.workEnvironment    && <Stat label="Env"       value={card.workEnvironment}    s={C.env} />}
            {card.aiAutomationImpact && <Stat label="AI Risk"   value={card.aiAutomationImpact} s={aiCS(card.aiAutomationImpact)} />}
          </div>

          {/* BACKUP — max 3 */}
          {(card.backupOptions?.length ?? 0) > 0 && (
            <Row label="Backup">
              {head(card.backupOptions, 3).map((b, i) => (
                <Chip key={i} text={clip(b, 22)} s={C.backup} />
              ))}
            </Row>
          )}

          {/* DIVIDER */}
          <div style={{ height: 1, background: "#f1f5f9" }} />

          {/* PRIORITY TAGS */}
          <div>
            <span style={{ fontSize: 9, fontWeight: 700, color: "#94a3b8", textTransform: "uppercase" as const, letterSpacing: "0.5px", display: "block", marginBottom: 6 }}>Priority</span>
            <div style={{ display: "flex", flexWrap: "wrap" as const, gap: 5 }}>
              {PRIORITY_TAGS.map((tag) => {
                const active = state.tags.includes(tag);
                return (
                  <button
                    key={tag}
                    type="button"
                    onClick={() => handlers.onToggleTag(card.id, card.careerName, tag)}
                    style={{
                      fontSize: 11, fontWeight: 600, padding: "3px 9px",
                      borderRadius: 7, cursor: "pointer",
                      border: `1.5px solid ${active ? "#4f46e5" : "#e2e8f0"}`,
                      background: active ? "#4f46e5" : "#fff",
                      color: active ? "#fff" : "#64748b",
                      transition: "all 0.12s",
                      whiteSpace: "nowrap" as const,
                    }}
                  >
                    {active ? `★ ${tag}` : tag}
                  </button>
                );
              })}
            </div>
          </div>
        </div>
      )}
    </div>
  );
}

// ── Section rank badge ────────────────────────────────────────────────────────

function rankBadge(rank: number): { label: string; color: string; bg: string } {
  if (rank === 1) return { label: "Top match",       color: "#15803d", bg: "#dcfce7" };
  if (rank === 2) return { label: "Strong fit",      color: "#1d4ed8", bg: "#dbeafe" };
  return            { label: "Worth exploring",      color: "#b45309", bg: "#fef3c7" };
}

// ── Pending move type ─────────────────────────────────────────────────────────

interface PendingMove { cardId: string; tag: string; toCareerName: string; fromCareerName: string; }

// ── Main component ────────────────────────────────────────────────────────────

export default function RecommendationsClient({ status, sections, initialInteractions }: Props) {
  const router = useRouter();
  const triggered = useRef(false);
  const [retrying, setRetrying] = useState(false);
  const [interactions, setInteractions] = useState<Record<string, InteractionState>>(initialInteractions ?? {});
  const [pendingMove, setPendingMove] = useState<PendingMove | null>(null);
  const [activeSectionId, setActiveSectionId] = useState<string | null>(sections[0]?.id ?? null);
  const [activeCategoryId, setActiveCategoryId] = useState<string | null>(sections[0]?.categories[0]?.id ?? null);

  const inProgress = status === "PENDING" || status === "GENERATING";

  useEffect(() => {
    if (!inProgress) return;
    if (!triggered.current) {
      triggered.current = true;
      fetch("/api/recommendations/generate", { method: "POST" }).catch(() => {});
    }
    const interval = setInterval(() => router.refresh(), 12000);
    return () => clearInterval(interval);
  }, [inProgress, router]);

  function getState(id: string): InteractionState { return interactions[id] ?? EMPTY_STATE; }

  function toggleLike(cardId: string) {
    const cur = getState(cardId).liked;
    const next = !cur;
    setInteractions((p) => ({ ...p, [cardId]: { ...(p[cardId] ?? EMPTY_STATE), liked: next } }));
    const revert = () => setInteractions((p) => ({ ...p, [cardId]: { ...(p[cardId] ?? EMPTY_STATE), liked: cur } }));
    fetch("/api/interactions/like", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ careerCardId: cardId, liked: next }) })
      .then((r) => { if (!r.ok) revert(); }).catch(revert);
  }

  function markExplored(cardId: string) {
    if (getState(cardId).explored) return;
    setInteractions((p) => ({ ...p, [cardId]: { ...(p[cardId] ?? EMPTY_STATE), explored: true } }));
    fetch("/api/interactions/explore", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ careerCardId: cardId }) }).catch(() => {});
  }

  function applyTagLocally(cardId: string, tag: string) {
    setInteractions((p) => {
      const copy: Record<string, InteractionState> = {};
      for (const id of Object.keys(p)) {
        copy[id] = p[id].tags.includes(tag) ? { ...p[id], tags: p[id].tags.filter((t) => t !== tag) } : p[id];
      }
      const base = copy[cardId] ?? EMPTY_STATE;
      copy[cardId] = { ...base, tags: Array.from(new Set([...base.tags, tag])) };
      return copy;
    });
  }

  function removeTagLocally(cardId: string, tag: string) {
    setInteractions((p) => ({ ...p, [cardId]: { ...(p[cardId] ?? EMPTY_STATE), tags: (p[cardId]?.tags ?? []).filter((t) => t !== tag) } }));
  }

  async function assignTag(cardId: string, tag: string, confirm: boolean) {
    try {
      const res = await fetch("/api/interactions/tag", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ careerCardId: cardId, tag, action: "assign", confirm }) });
      if (res.status === 409) return false;
      if (res.ok) { applyTagLocally(cardId, tag); return true; }
    } catch { /* ignore */ }
    return true;
  }

  async function toggleTag(cardId: string, careerName: string, tag: string) {
    const has = getState(cardId).tags.includes(tag);
    if (has) {
      removeTagLocally(cardId, tag);
      fetch("/api/interactions/tag", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ careerCardId: cardId, tag, action: "remove" }) }).catch(() => {});
      return;
    }
    const res = await fetch("/api/interactions/tag", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ careerCardId: cardId, tag, action: "assign", confirm: false }) }).catch(() => null);
    if (res && res.status === 409) {
      const data = (await res.json().catch(() => ({}))) as { currentCareerName?: string };
      setPendingMove({ cardId, tag, toCareerName: careerName, fromCareerName: data.currentCareerName ?? "another career" });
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
    try { await fetch("/api/recommendations/generate", { method: "POST" }); router.refresh(); }
    finally { setTimeout(() => setRetrying(false), 1500); }
  }

  // ── Loading ───────────────────────────────────────────────────────────────

  if (inProgress) {
    return (
      <div style={{ background: "#fff", border: "1px solid #e8ecf4", borderRadius: 14, padding: "32px 20px", textAlign: "center" }}>
        <div style={{ width: 40, height: 40, border: "3px solid #e2e8f0", borderTop: "3px solid #4f46e5", borderRadius: "50%", margin: "0 auto 16px", animation: "spin 0.9s linear infinite" }} />
        <style>{`@keyframes spin{to{transform:rotate(360deg)}}`}</style>
        <p style={{ fontSize: 15, fontWeight: 600, color: "#0f172a", marginBottom: 6 }}>Finding your career matches…</p>
        <p style={{ fontSize: 13, color: "#64748b" }}>The AI is analysing your profile. Page updates automatically.</p>
      </div>
    );
  }

  // ── Failed ────────────────────────────────────────────────────────────────

  if (status === "FAILED") {
    return (
      <div style={{ background: "#fef2f2", border: "1px solid #fecaca", borderRadius: 14, padding: 20, textAlign: "center" }}>
        <p style={{ fontSize: 14, fontWeight: 600, color: "#b91c1c", marginBottom: 6 }}>Could not generate recommendations</p>
        <p style={{ fontSize: 13, color: "#64748b", marginBottom: 14 }}>Temporary AI issue. Try again shortly.</p>
        <button onClick={retry} disabled={retrying} style={{ background: "#dc2626", color: "#fff", fontSize: 13, fontWeight: 600, padding: "8px 18px", borderRadius: 8, border: "none", cursor: retrying ? "default" : "pointer", opacity: retrying ? 0.7 : 1 }}>
          {retrying ? "Retrying…" : "Try again"}
        </button>
      </div>
    );
  }

  // ── Ready ─────────────────────────────────────────────────────────────────

  if (status === "READY" && sections.length > 0) {
    const handlers: CardHandlers = { onToggleLike: toggleLike, onExplore: markExplored, onToggleTag: toggleTag };
    const activeSection = sections.find((s) => s.id === activeSectionId) ?? sections[0];
    const activeCategory = activeSection.categories.find((c) => c.id === activeCategoryId) ?? activeSection.categories[0];

    return (
      <div style={{ display: "flex", flexDirection: "column" as const, gap: 16, boxSizing: "border-box" as const, width: "100%", minWidth: 0 }}>

        {/* Section selector */}
        <div style={{ display: "flex", flexWrap: "wrap" as const, gap: 7 }}>
          {sections.map((section) => {
            const badge = rankBadge(section.rank);
            const active = section.id === activeSection.id;
            return (
              <button
                key={section.id}
                type="button"
                onClick={() => { setActiveSectionId(section.id); setActiveCategoryId(section.categories[0]?.id ?? null); }}
                style={{ display: "flex", alignItems: "center", gap: 6, fontSize: 12, fontWeight: 600, padding: "8px 12px", borderRadius: 10, cursor: "pointer", border: active ? "1px solid #4f46e5" : "1px solid #e2e8f0", background: active ? "#4f46e5" : "#fff", color: active ? "#fff" : "#334155", boxShadow: active ? "0 2px 6px rgba(79,70,229,0.2)" : "none", transition: "all 0.14s", whiteSpace: "nowrap" as const }}
              >
                {clip(section.title, 30)}
                <span style={{ fontSize: 9, fontWeight: 700, color: active ? "#fff" : badge.color, background: active ? "rgba(255,255,255,0.2)" : badge.bg, padding: "2px 6px", borderRadius: 20, whiteSpace: "nowrap" as const }}>
                  {badge.label}
                </span>
              </button>
            );
          })}
        </div>

        {/* Category selector */}
        <div style={{ display: "flex", flexWrap: "wrap" as const, gap: 6 }}>
          {activeSection.categories.map((cat) => {
            const active = cat.id === activeCategory?.id;
            return (
              <button
                key={cat.id}
                type="button"
                onClick={() => setActiveCategoryId(cat.id)}
                style={{ fontSize: 12, fontWeight: 600, padding: "6px 12px", borderRadius: 20, cursor: "pointer", border: active ? "1px solid #4338ca" : "1px solid #e2e8f0", background: active ? "#eef2ff" : "#fff", color: active ? "#4338ca" : "#64748b", transition: "all 0.14s", whiteSpace: "nowrap" as const }}
              >
                {clip(cat.name, 28)}
              </button>
            );
          })}
        </div>

        {/* Cards list */}
        {activeCategory && (
          <div style={{ display: "flex", flexDirection: "column" as const, gap: 7 }}>
            {activeCategory.cards.map((card) => (
              <CareerCardItem key={card.id} card={card} state={getState(card.id)} handlers={handlers} />
            ))}
          </div>
        )}

        {/* Move-tag confirmation modal */}
        {pendingMove && (
          <div onClick={() => setPendingMove(null)} style={{ position: "fixed", inset: 0, background: "rgba(15,23,42,0.45)", display: "flex", alignItems: "center", justifyContent: "center", padding: 16, zIndex: 50 }}>
            <div onClick={(e) => e.stopPropagation()} style={{ background: "#fff", borderRadius: 14, padding: 20, maxWidth: 340, width: "100%", boxShadow: "0 16px 40px rgba(0,0,0,0.22)" }}>
              <p style={{ fontSize: 15, fontWeight: 700, color: "#0f172a", marginBottom: 8 }}>Move {pendingMove.tag}?</p>
              <p style={{ fontSize: 13, color: "#475569", lineHeight: 1.6, marginBottom: 18 }}>
                <strong>{pendingMove.tag}</strong> is on <strong>{pendingMove.fromCareerName}</strong>. Move it to <strong>{pendingMove.toCareerName}</strong>?
              </p>
              <div style={{ display: "flex", gap: 8, justifyContent: "flex-end" }}>
                <button onClick={() => setPendingMove(null)} style={{ fontSize: 13, fontWeight: 600, color: "#475569", background: "#f1f5f9", border: "none", borderRadius: 8, padding: "8px 14px", cursor: "pointer" }}>Cancel</button>
                <button onClick={confirmMove} style={{ fontSize: 13, fontWeight: 600, color: "#fff", background: "#4f46e5", border: "none", borderRadius: 8, padding: "8px 14px", cursor: "pointer" }}>Move tag</button>
              </div>
            </div>
          </div>
        )}
      </div>
    );
  }

  // ── Ready but empty ───────────────────────────────────────────────────────

  if (status === "READY") {
    return (
      <div style={{ background: "#fff", border: "1px solid #e8ecf4", borderRadius: 14, padding: 20, textAlign: "center" }}>
        <p style={{ fontSize: 14, fontWeight: 600, color: "#0f172a", marginBottom: 6 }}>No recommendations yet</p>
        <p style={{ fontSize: 13, color: "#64748b", marginBottom: 14 }}>Something went wrong. Try generating again.</p>
        <button onClick={retry} disabled={retrying} style={{ background: "#4f46e5", color: "#fff", fontSize: 13, fontWeight: 600, padding: "8px 18px", borderRadius: 8, border: "none", cursor: retrying ? "default" : "pointer", opacity: retrying ? 0.7 : 1 }}>
          {retrying ? "Retrying…" : "Try again"}
        </button>
      </div>
    );
  }

  return null;
}
