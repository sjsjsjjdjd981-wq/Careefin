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

// ── Design tokens ─────────────────────────────────────────────────────────────

const C = {
  salary:  { color: "#3730a3", border: "#a5b4fc", bg: "#eef2ff" },
  path:    { color: "#5b21b6", border: "#c4b5fd", bg: "#f5f3ff" },
  skill:   { color: "#1d4ed8", border: "#bfdbfe", bg: "#eff6ff" },
  backup:  { color: "#475569", border: "#cbd5e1", bg: "#f1f5f9" },
  neutral: { color: "#475569", border: "#cbd5e1", bg: "#f8fafc" },
  env:     { color: "#0f766e", border: "#99f6e4", bg: "#f0fdfa" },
  high:    { color: "#15803d", border: "#86efac", bg: "#f0fdf4" },
  medium:  { color: "#b45309", border: "#fcd34d", bg: "#fffbeb" },
  low:     { color: "#b91c1c", border: "#fca5a5", bg: "#fef2f2" },
  vhigh:   { color: "#9f1239", border: "#fda4af", bg: "#fff1f2" },
  blue:    { color: "#1d4ed8", border: "#93c5fd", bg: "#eff6ff" },
} as const;

type ChipStyle = { color: string; border: string; bg: string };

function levelStyle(value: string, goodIsHigh = true): ChipStyle {
  const v = value.toLowerCase().trim();
  if (v.startsWith("very high") || v.startsWith("very")) return goodIsHigh ? C.high : C.vhigh;
  if (v.startsWith("high"))   return goodIsHigh ? C.high : C.low;
  if (v.startsWith("medium") || v.startsWith("moderate") || v.startsWith("med")) return C.medium;
  if (v.startsWith("low"))    return goodIsHigh ? C.low : C.high;
  return C.neutral;
}

function competitionStyle(value: string): ChipStyle {
  const v = value.toLowerCase();
  if (v.includes("very high") || v.includes("very")) return C.vhigh;
  if (v.includes("high"))   return C.low;
  if (v.includes("low"))    return C.high;
  return C.medium;
}

function aiStyle(value: string): ChipStyle {
  const v = value.toLowerCase();
  if (v.includes("low risk") || v.includes("support")) return C.high;
  if (v.includes("high risk")) return C.low;
  if (v.includes("medium risk")) return C.medium;
  return C.blue;
}

// ── Micro components ──────────────────────────────────────────────────────────

function Chip({ value, s, size = 12 }: { value: string; s: ChipStyle; size?: number }) {
  return (
    <span style={{
      display: "inline-block", fontSize: size, fontWeight: 500,
      color: s.color, background: s.bg,
      border: `1.5px solid ${s.border}`,
      borderRadius: 8, padding: "3px 9px",
      lineHeight: 1.4, whiteSpace: "nowrap" as const,
    }}>
      {value}
    </span>
  );
}

function Section({ label, children }: { label: string; children: React.ReactNode }) {
  return (
    <div>
      <p style={{ fontSize: 10, fontWeight: 700, color: "#94a3b8", textTransform: "uppercase" as const, letterSpacing: "0.5px", marginBottom: 6 }}>
        {label}
      </p>
      {children}
    </div>
  );
}

function MiniStat({ label, value, s }: { label: string; value: string; s: ChipStyle }) {
  if (!value) return null;
  return (
    <div style={{ display: "flex", flexDirection: "column" as const, gap: 4 }}>
      <p style={{ fontSize: 9, fontWeight: 700, color: "#94a3b8", textTransform: "uppercase" as const, letterSpacing: "0.4px" }}>{label}</p>
      <span style={{ display: "inline-block", fontSize: 11, fontWeight: 600, color: s.color, background: s.bg, border: `1.5px solid ${s.border}`, borderRadius: 7, padding: "3px 8px", lineHeight: 1.4 }}>
        {value}
      </span>
    </div>
  );
}

function Stars({ rating }: { rating: number }) {
  const r = Math.max(0, Math.min(7, rating));
  return (
    <span style={{ display: "inline-flex", alignItems: "center", gap: 2 }} aria-label={`${r} out of 7`}>
      {Array.from({ length: 7 }).map((_, i) => (
        <svg key={i} width="11" height="11" viewBox="0 0 24 24" fill={i < r ? "#f59e0b" : "#e2e8f0"} stroke="none">
          <path d="M12 2l2.9 6.26L22 9.27l-5 4.87 1.18 6.88L12 17.77l-6.18 3.25L7 14.14 2 9.27l7.1-1.01L12 2z" />
        </svg>
      ))}
      <span style={{ fontSize: 11, fontWeight: 700, color: "#b45309", marginLeft: 3 }}>{r}/7</span>
    </span>
  );
}

function HeartIcon({ filled }: { filled: boolean }) {
  return (
    <svg width="16" height="16" viewBox="0 0 24 24" fill={filled ? "#e11d48" : "none"} stroke={filled ? "#e11d48" : "#94a3b8"} strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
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

function CareerCardItem({ card, state, handlers }: { card: CardView; state: InteractionState; handlers: CardHandlers }) {
  const [open, setOpen] = useState(false);

  // Extract qualification = first path segment (what you need to start)
  const pathParts = (card.pathToAchieve ?? "").split(/\s*[→>]\s*/).map((s) => s.trim()).filter(Boolean);
  const qualification = pathParts[0] ?? "";

  const comp = competitionStyle(card.competitionLevel);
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
      borderRadius: 14,
      overflow: "hidden",
      transition: "border-color 0.15s, box-shadow 0.15s",
      boxShadow: open ? "0 4px 16px rgba(79,70,229,0.06)" : "none",
    }}>
      {/* ── Always-visible header ── */}
      <div style={{ padding: "13px 15px 12px" }}>
        {/* Row 1: name + badges + action buttons */}
        <div style={{ display: "flex", alignItems: "flex-start", gap: 8, marginBottom: 9 }}>
          <div style={{ flex: 1, minWidth: 0 }}>
            <div style={{ display: "flex", alignItems: "center", flexWrap: "wrap", gap: 7, marginBottom: 5 }}>
              <h4 style={{ fontSize: 14, fontWeight: 700, color: "#0f172a", lineHeight: 1.3 }}>{card.careerName}</h4>
              {activeTag && (
                <span style={{ fontSize: 10, fontWeight: 700, color: "#4338ca", background: "#eef2ff", padding: "2px 7px", borderRadius: 20, letterSpacing: "0.2px" }}>★ {activeTag}</span>
              )}
              {state.explored && !activeTag && (
                <span style={{ fontSize: 10, color: "#94a3b8", background: "#f1f5f9", padding: "2px 7px", borderRadius: 20 }}>Seen</span>
              )}
            </div>
            <Stars rating={card.recommendationRating} />
          </div>

          <div style={{ display: "flex", alignItems: "center", gap: 5, flexShrink: 0, marginTop: 2 }}>
            <button
              type="button"
              aria-label={state.liked ? "Unlike" : "Like"}
              onClick={(e) => { e.stopPropagation(); handlers.onToggleLike(card.id); }}
              style={{ background: state.liked ? "#fff1f2" : "#f8fafc", border: `1px solid ${state.liked ? "#fecdd3" : "#e8ecf4"}`, borderRadius: 8, width: 30, height: 30, display: "flex", alignItems: "center", justifyContent: "center", cursor: "pointer" }}
            >
              <HeartIcon filled={state.liked} />
            </button>
            <button
              type="button"
              aria-label={open ? "Collapse" : "Expand"}
              onClick={toggleOpen}
              style={{ background: open ? "#eef2ff" : "#f8fafc", border: `1px solid ${open ? "#c7d2fe" : "#e8ecf4"}`, borderRadius: 8, width: 30, height: 30, display: "flex", alignItems: "center", justifyContent: "center", cursor: "pointer" }}
            >
              <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke={open ? "#4f46e5" : "#94a3b8"} strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round" style={{ transform: open ? "rotate(180deg)" : "none", transition: "transform 0.2s" }}>
                <path d="M6 9l6 6 6-6" />
              </svg>
            </button>
          </div>
        </div>

        {/* Row 2: key preview chips — always visible */}
        <div style={{ display: "flex", flexWrap: "wrap", gap: 5 }}>
          {card.salaryRange && <Chip value={card.salaryRange} s={C.salary} />}
          {qualification && <Chip value={qualification} s={C.path} />}
          {card.competitionLevel && <Chip value={card.competitionLevel} s={comp} />}
        </div>
      </div>

      {/* ── Expanded body ── */}
      {open && (
        <div style={{ borderTop: "1px solid #f0f4ff", padding: "14px 15px 16px", display: "flex", flexDirection: "column", gap: 13 }}>

          {/* PATH */}
          {card.pathToAchieve && (
            <Section label="Path">
              <Chip value={card.pathToAchieve} s={C.path} />
            </Section>
          )}

          {/* SKILLS */}
          {card.requiredSkills?.length > 0 && (
            <Section label="Skills">
              <div style={{ display: "flex", flexWrap: "wrap", gap: 5 }}>
                {card.requiredSkills.map((sk, i) => <Chip key={i} value={sk} s={C.skill} />)}
              </div>
            </Section>
          )}

          {/* STATS GRID: Growth / Balance / Security / Cost / Time / Env / AI */}
          <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fill, minmax(90px, 1fr))", gap: 10 }}>
            {card.growthScope       && <MiniStat label="Growth"    value={card.growthScope}       s={levelStyle(card.growthScope)} />}
            {card.workLifeBalance   && <MiniStat label="Balance"   value={card.workLifeBalance}   s={levelStyle(card.workLifeBalance)} />}
            {card.jobSecurity       && <MiniStat label="Security"  value={card.jobSecurity}       s={levelStyle(card.jobSecurity)} />}
            {card.preparationCost   && <MiniStat label="Cost"      value={card.preparationCost}   s={C.neutral} />}
            {card.timeInvestment    && <MiniStat label="Time"      value={card.timeInvestment}    s={C.neutral} />}
            {card.workEnvironment   && <MiniStat label="Env"       value={card.workEnvironment}   s={C.env} />}
            {card.aiAutomationImpact && <MiniStat label="AI Impact" value={card.aiAutomationImpact} s={aiStyle(card.aiAutomationImpact)} />}
          </div>

          {/* BACKUP */}
          {card.backupOptions?.length > 0 && (
            <Section label="Backup">
              <div style={{ display: "flex", flexWrap: "wrap", gap: 5 }}>
                {card.backupOptions.map((b, i) => <Chip key={i} value={b} s={C.backup} />)}
              </div>
            </Section>
          )}

          {/* PRIORITY TAGS */}
          <Section label="Set Priority">
            <div style={{ display: "flex", flexWrap: "wrap", gap: 5 }}>
              {PRIORITY_TAGS.map((tag) => {
                const active = state.tags.includes(tag);
                return (
                  <button
                    key={tag}
                    type="button"
                    onClick={() => handlers.onToggleTag(card.id, card.careerName, tag)}
                    style={{
                      fontSize: 12, fontWeight: 600, padding: "4px 10px", borderRadius: 8,
                      cursor: "pointer", transition: "all 0.12s",
                      border: `1.5px solid ${active ? "#4f46e5" : "#e2e8f0"}`,
                      background: active ? "#4f46e5" : "#fff",
                      color: active ? "#fff" : "#64748b",
                    }}
                  >
                    {active ? `★ ${tag}` : tag}
                  </button>
                );
              })}
            </div>
          </Section>
        </div>
      )}
    </div>
  );
}

// ── Section rank badge ────────────────────────────────────────────────────────

function rankBadge(rank: number): { label: string; color: string; bg: string } {
  if (rank === 1) return { label: "Top match",         color: "#15803d", bg: "#dcfce7" };
  if (rank === 2) return { label: "Strong fit",        color: "#1d4ed8", bg: "#dbeafe" };
  return            { label: "Worth considering",      color: "#b45309", bg: "#fef3c7" };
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
      .then((res) => { if (!res.ok) revert(); }).catch(revert);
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

  // ── In-progress ───────────────────────────────────────────────────────────

  if (inProgress) {
    return (
      <div style={{ background: "#fff", border: "1px solid #e8ecf4", borderRadius: 16, padding: "36px 24px", textAlign: "center", boxShadow: "0 1px 4px rgba(0,0,0,0.04)" }}>
        <div style={{ width: 48, height: 48, border: "3px solid #e2e8f0", borderTop: "3px solid #4f46e5", borderRadius: "50%", margin: "0 auto 20px", animation: "spin 0.9s linear infinite" }} />
        <style>{`@keyframes spin{to{transform:rotate(360deg)}}`}</style>
        <p style={{ fontSize: 16, fontWeight: 600, color: "#0f172a", marginBottom: 8 }}>Finding your best career matches…</p>
        <p style={{ fontSize: 14, color: "#64748b" }}>The AI is building stage-safe recommendations from your profile. This takes about a minute — the page updates automatically.</p>
      </div>
    );
  }

  // ── Failed ────────────────────────────────────────────────────────────────

  if (status === "FAILED") {
    return (
      <div style={{ background: "#fef2f2", border: "1px solid #fecaca", borderRadius: 16, padding: 24, textAlign: "center" }}>
        <p style={{ fontSize: 15, fontWeight: 600, color: "#b91c1c", marginBottom: 8 }}>Could not generate recommendations</p>
        <p style={{ fontSize: 14, color: "#64748b", marginBottom: 16 }}>This is usually a temporary AI quota issue. You can try again now or check back in a little while.</p>
        <button onClick={retry} disabled={retrying} style={{ background: "#dc2626", color: "#fff", fontSize: 14, fontWeight: 600, padding: "9px 20px", borderRadius: 9, border: "none", cursor: retrying ? "default" : "pointer", opacity: retrying ? 0.7 : 1 }}>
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
      <div style={{ display: "flex", flexDirection: "column", gap: 20 }}>
        {/* Section (mode) selector */}
        <div style={{ display: "flex", flexWrap: "wrap", gap: 8 }}>
          {sections.map((section) => {
            const badge = rankBadge(section.rank);
            const active = section.id === activeSection.id;
            return (
              <button
                key={section.id}
                type="button"
                onClick={() => { setActiveSectionId(section.id); setActiveCategoryId(section.categories[0]?.id ?? null); }}
                style={{ display: "flex", alignItems: "center", gap: 7, fontSize: 13, fontWeight: 600, padding: "9px 14px", borderRadius: 11, cursor: "pointer", border: active ? "1px solid #4f46e5" : "1px solid #e2e8f0", background: active ? "#4f46e5" : "#fff", color: active ? "#fff" : "#334155", boxShadow: active ? "0 2px 8px rgba(79,70,229,0.22)" : "none", transition: "all 0.15s" }}
              >
                {section.title}
                <span style={{ fontSize: 10, fontWeight: 700, color: active ? "#fff" : badge.color, background: active ? "rgba(255,255,255,0.2)" : badge.bg, padding: "2px 7px", borderRadius: 20 }}>
                  {badge.label}
                </span>
              </button>
            );
          })}
        </div>

        {/* Category selector */}
        <div style={{ display: "flex", flexWrap: "wrap", gap: 7 }}>
          {activeSection.categories.map((cat) => {
            const active = cat.id === activeCategory?.id;
            return (
              <button
                key={cat.id}
                type="button"
                onClick={() => setActiveCategoryId(cat.id)}
                style={{ fontSize: 13, fontWeight: 600, padding: "7px 13px", borderRadius: 20, cursor: "pointer", border: active ? "1px solid #4338ca" : "1px solid #e2e8f0", background: active ? "#eef2ff" : "#fff", color: active ? "#4338ca" : "#64748b", transition: "all 0.15s" }}
              >
                {cat.name}
              </button>
            );
          })}
        </div>

        {/* Cards */}
        {activeCategory && (
          <div style={{ display: "flex", flexDirection: "column", gap: 8 }}>
            {activeCategory.cards.map((card) => (
              <CareerCardItem key={card.id} card={card} state={getState(card.id)} handlers={handlers} />
            ))}
          </div>
        )}

        {/* Move-tag confirmation modal */}
        {pendingMove && (
          <div
            onClick={() => setPendingMove(null)}
            style={{ position: "fixed", inset: 0, background: "rgba(15,23,42,0.45)", display: "flex", alignItems: "center", justifyContent: "center", padding: 20, zIndex: 50 }}
          >
            <div
              onClick={(e) => e.stopPropagation()}
              style={{ background: "#fff", borderRadius: 16, padding: 24, maxWidth: 380, width: "100%", boxShadow: "0 20px 50px rgba(0,0,0,0.25)" }}
            >
              <p style={{ fontSize: 16, fontWeight: 700, color: "#0f172a", marginBottom: 10 }}>Move {pendingMove.tag}?</p>
              <p style={{ fontSize: 14, color: "#475569", lineHeight: 1.6, marginBottom: 20 }}>
                <strong>{pendingMove.tag}</strong> is currently on <strong>{pendingMove.fromCareerName}</strong>. Move it to <strong>{pendingMove.toCareerName}</strong> instead?
              </p>
              <div style={{ display: "flex", gap: 10, justifyContent: "flex-end" }}>
                <button onClick={() => setPendingMove(null)} style={{ fontSize: 14, fontWeight: 600, color: "#475569", background: "#f1f5f9", border: "none", borderRadius: 9, padding: "9px 16px", cursor: "pointer" }}>
                  Cancel
                </button>
                <button onClick={confirmMove} style={{ fontSize: 14, fontWeight: 600, color: "#fff", background: "#4f46e5", border: "none", borderRadius: 9, padding: "9px 16px", cursor: "pointer" }}>
                  Move tag
                </button>
              </div>
            </div>
          </div>
        )}
      </div>
    );
  }

  // ── Ready but no data ─────────────────────────────────────────────────────

  if (status === "READY") {
    return (
      <div style={{ background: "#fff", border: "1px solid #e8ecf4", borderRadius: 16, padding: 24, textAlign: "center" }}>
        <p style={{ fontSize: 15, fontWeight: 600, color: "#0f172a", marginBottom: 8 }}>No recommendations to show yet</p>
        <p style={{ fontSize: 14, color: "#64748b", marginBottom: 16 }}>Something went wrong building your matches. Please try generating again.</p>
        <button onClick={retry} disabled={retrying} style={{ background: "#4f46e5", color: "#fff", fontSize: 14, fontWeight: 600, padding: "9px 20px", borderRadius: 9, border: "none", cursor: retrying ? "default" : "pointer", opacity: retrying ? 0.7 : 1 }}>
          {retrying ? "Retrying…" : "Try again"}
        </button>
      </div>
    );
  }

  return null;
}
