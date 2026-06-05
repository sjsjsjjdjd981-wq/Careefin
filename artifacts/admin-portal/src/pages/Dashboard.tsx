import { useState, useEffect, useCallback } from "react";
import { clearToken } from "../lib/auth";
import { api } from "../lib/api";

type Stats = {
  users: number;
  totalCodes: number;
  usedCodes: number;
  availableCodes: number;
  revokedCodes: number;
};

type Code = {
  id: string;
  code: string;
  status: string;
  label: string | null;
  usedAt: string | null;
  createdAt: string;
};

type User = {
  id: string;
  email: string;
  name: string | null;
  role: string;
  createdAt: string;
  accessCode: string | null;
};

function statusStyle(s: string): { bg: string; color: string } {
  if (s === "AVAILABLE") return { bg: "#052e16", color: "#4ade80" };
  if (s === "USER_USED") return { bg: "#1e3a5f", color: "#93c5fd" };
  return { bg: "#450a0a", color: "#fca5a5" };
}

export default function Dashboard({ onLogout }: { onLogout: () => void }) {
  const [stats, setStats] = useState<Stats | null>(null);
  const [codes, setCodes] = useState<Code[]>([]);
  const [users, setUsers] = useState<User[]>([]);
  const [tab, setTab] = useState<"codes" | "users">("codes");
  const [loadingId, setLoadingId] = useState<string | null>(null);
  const [customCode, setCustomCode] = useState("");
  const [creating, setCreating] = useState(false);
  const [flash, setFlash] = useState<{ msg: string; ok: boolean } | null>(null);
  const [signingOut, setSigningOut] = useState(false);

  // Multi-select state
  const [selected, setSelected] = useState<Set<string>>(new Set());
  const [bulkLoading, setBulkLoading] = useState(false);

  const showFlash = (msg: string, ok: boolean) => {
    setFlash({ msg, ok });
    setTimeout(() => setFlash(null), 4000);
  };

  const loadAll = useCallback(async () => {
    const [statsRes, codesRes, usersRes] = await Promise.all([
      api.get("/stats"),
      api.get("/codes"),
      api.get("/users"),
    ]);
    if (statsRes.ok) setStats(await statsRes.json());
    if (codesRes.ok) setCodes(await codesRes.json());
    if (usersRes.ok) setUsers(await usersRes.json());
  }, []);

  useEffect(() => { loadAll(); }, [loadAll]);

  // Clear selection when tab changes
  useEffect(() => { setSelected(new Set()); }, [tab]);

  async function handleSignOut() {
    setSigningOut(true);
    clearToken();
    onLogout();
  }

  async function createCode() {
    setCreating(true);
    try {
      const res = await api.post("/codes", { code: customCode });
      const data = await res.json();
      if (!res.ok) {
        showFlash(data.error ?? "Failed", false);
      } else {
        setCodes((prev) => [data, ...prev]);
        setCustomCode("");
        showFlash(`Created: ${data.code}`, true);
        const statsRes = await api.get("/stats");
        if (statsRes.ok) setStats(await statsRes.json());
      }
    } catch {
      showFlash("Connection error", false);
    } finally {
      setCreating(false);
    }
  }

  async function updateCode(id: string, action: "revoke" | "restore" | "tag" | "untag") {
    setLoadingId(id);
    try {
      const res = await api.patch(`/codes/${id}`, { action });
      const data = await res.json();
      if (!res.ok) {
        showFlash(data.error ?? "Failed", false);
      } else {
        setCodes((prev) => prev.map((c) => (c.id === id ? data : c)));
        const msgs: Record<string, string> = {
          revoke: "Code revoked",
          restore: "Code restored",
          tag: "Tagged as sold",
          untag: "Tag removed",
        };
        showFlash(msgs[action], true);
        if (["revoke", "restore"].includes(action)) {
          const statsRes = await api.get("/stats");
          if (statsRes.ok) setStats(await statsRes.json());
        }
      }
    } catch {
      showFlash("Connection error", false);
    } finally {
      setLoadingId(null);
    }
  }

  async function deleteCode(id: string) {
    setLoadingId(id);
    try {
      const res = await api.delete(`/codes/${id}`);
      const data = await res.json();
      if (!res.ok) {
        showFlash(data.error ?? "Failed to delete", false);
      } else {
        setCodes((prev) => prev.filter((c) => c.id !== id));
        setSelected((prev) => { const n = new Set(prev); n.delete(id); return n; });
        showFlash("Code deleted", true);
        const statsRes = await api.get("/stats");
        if (statsRes.ok) setStats(await statsRes.json());
      }
    } catch {
      showFlash("Connection error", false);
    } finally {
      setLoadingId(null);
    }
  }

  async function bulkAction(action: "delete" | "tag" | "untag") {
    if (selected.size === 0) return;
    setBulkLoading(true);
    try {
      const res = await api.post("/codes/bulk", { ids: [...selected], action });
      const data = await res.json();
      if (!res.ok) {
        showFlash(data.error ?? "Bulk action failed", false);
      } else {
        if (action === "delete") {
          const deleted: string[] = data.deleted ?? [];
          setCodes((prev) => prev.filter((c) => !deleted.includes(c.id)));
          setSelected(new Set());
          showFlash(`Deleted ${deleted.length} code(s)`, true);
          const statsRes = await api.get("/stats");
          if (statsRes.ok) setStats(await statsRes.json());
        } else {
          const updated: Code[] = data.updated ?? [];
          const map = new Map(updated.map((c) => [c.id, c]));
          setCodes((prev) => prev.map((c) => map.get(c.id) ?? c));
          setSelected(new Set());
          showFlash(
            action === "tag"
              ? `Tagged ${updated.length} code(s) as sold`
              : `Removed tag from ${updated.length} code(s)`,
            true
          );
        }
      }
    } catch {
      showFlash("Connection error", false);
    } finally {
      setBulkLoading(false);
    }
  }

  function toggleSelect(id: string) {
    setSelected((prev) => {
      const n = new Set(prev);
      if (n.has(id)) n.delete(id); else n.add(id);
      return n;
    });
  }

  function toggleSelectAll() {
    if (selected.size === codes.length) {
      setSelected(new Set());
    } else {
      setSelected(new Set(codes.map((c) => c.id)));
    }
  }

  const statCards = stats
    ? [
        { label: "Total Users", value: stats.users, color: "#818cf8", bg: "#1e1b4b" },
        { label: "Codes Total", value: stats.totalCodes, color: "#38bdf8", bg: "#0c4a6e" },
        { label: "Used", value: stats.usedCodes, color: "#4ade80", bg: "#052e16" },
        { label: "Available", value: stats.availableCodes, color: "#fbbf24", bg: "#431407" },
      ]
    : [];

  const allSelected = codes.length > 0 && selected.size === codes.length;
  const someSelected = selected.size > 0 && selected.size < codes.length;

  return (
    <div style={{ minHeight: "100vh", background: "#0f172a" }}>
      {/* Top bar */}
      <div style={{ background: "#1e293b", borderBottom: "1px solid #334155", padding: "0 24px", height: "52px", display: "flex", alignItems: "center", justifyContent: "space-between", position: "sticky", top: 0, zIndex: 50 }}>
        <div style={{ display: "flex", alignItems: "center", gap: "10px" }}>
          <div style={{ width: "28px", height: "28px", borderRadius: "7px", background: "linear-gradient(135deg,#4f46e5,#7c3aed)", display: "flex", alignItems: "center", justifyContent: "center" }}>
            <svg width="14" height="14" fill="none" viewBox="0 0 24 24" stroke="#fff" strokeWidth={2.2}>
              <path strokeLinecap="round" strokeLinejoin="round" d="M12 15v2m-6 4h12a2 2 0 002-2v-6a2 2 0 00-2-2H6a2 2 0 00-2 2v6a2 2 0 002 2zm10-10V7a4 4 0 00-8 0v4h8z" />
            </svg>
          </div>
          <span style={{ fontSize: "13px", fontWeight: "700", color: "#f1f5f9" }}>careefin</span>
          <span style={{ fontSize: "11px", color: "#475569", fontWeight: "600" }}>/ ADMIN</span>
        </div>
        <button
          onClick={handleSignOut}
          disabled={signingOut}
          style={{ padding: "6px 14px", borderRadius: "8px", background: "none", border: "1px solid #334155", color: "#94a3b8", fontSize: "12px", fontWeight: "500", cursor: "pointer" }}
        >
          Sign out
        </button>
      </div>

      <main style={{ maxWidth: "1080px", margin: "0 auto", padding: "28px 20px" }}>
        {/* Stats */}
        <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fill, minmax(190px, 1fr))", gap: "12px", marginBottom: "24px" }}>
          {statCards.map((s) => (
            <div key={s.label} style={{ background: "#1e293b", borderRadius: "12px", padding: "18px 20px", border: "1px solid #334155" }}>
              <p style={{ fontSize: "11px", fontWeight: "700", color: "#475569", textTransform: "uppercase", letterSpacing: "0.5px", marginBottom: "8px" }}>{s.label}</p>
              <p style={{ fontSize: "30px", fontWeight: "700", color: s.color, letterSpacing: "-1px", lineHeight: 1 }}>{s.value ?? "—"}</p>
            </div>
          ))}
        </div>

        {/* Tabs */}
        <div style={{ display: "flex", gap: "4px", marginBottom: "20px" }}>
          {(["codes", "users"] as const).map((t) => (
            <button
              key={t}
              onClick={() => setTab(t)}
              style={{
                padding: "8px 18px",
                borderRadius: "8px",
                border: "none",
                fontSize: "13px",
                fontWeight: "600",
                cursor: "pointer",
                background: tab === t ? "#4f46e5" : "transparent",
                color: tab === t ? "#fff" : "#64748b",
                textTransform: "capitalize",
              }}
            >
              {t === "codes" ? `Access Codes (${codes.length})` : `Users (${users.length})`}
            </button>
          ))}
        </div>

        {/* Codes tab */}
        {tab === "codes" && (
          <div>
            {/* Create code */}
            <div style={{ background: "#1e293b", borderRadius: "14px", border: "1px solid #334155", padding: "20px 22px", marginBottom: "16px" }}>
              <h2 style={{ fontSize: "14px", fontWeight: "700", color: "#f1f5f9", marginBottom: "14px" }}>Generate Access Code</h2>
              <div style={{ display: "flex", gap: "10px", flexWrap: "wrap", alignItems: "flex-end" }}>
                <div style={{ flex: 1, minWidth: "220px" }}>
                  <label style={{ display: "block", fontSize: "11px", fontWeight: "700", color: "#475569", textTransform: "uppercase", letterSpacing: "0.5px", marginBottom: "5px" }}>Custom code (optional)</label>
                  <input
                    value={customCode}
                    onChange={(e) => setCustomCode(e.target.value.toUpperCase())}
                    placeholder="Leave blank to auto-generate"
                    style={{ width: "100%", padding: "9px 12px", borderRadius: "7px", border: "1px solid #334155", background: "#0f172a", color: "#f1f5f9", fontSize: "13px", fontFamily: "monospace", outline: "none", boxSizing: "border-box" }}
                  />
                </div>
                <button
                  onClick={createCode}
                  disabled={creating}
                  style={{ padding: "9px 18px", borderRadius: "7px", background: creating ? "#334155" : "#4f46e5", color: "#fff", fontSize: "13px", fontWeight: "600", border: "none", cursor: creating ? "not-allowed" : "pointer", whiteSpace: "nowrap" }}
                >
                  {creating ? "Creating…" : "+ New Code"}
                </button>
              </div>
              {flash && (
                <div style={{ marginTop: "10px", padding: "8px 12px", borderRadius: "7px", background: flash.ok ? "#052e16" : "#450a0a", border: `1px solid ${flash.ok ? "#166534" : "#7f1d1d"}`, fontSize: "13px", color: flash.ok ? "#4ade80" : "#fca5a5", fontFamily: "monospace" }}>
                  {flash.msg}
                </div>
              )}
            </div>

            {/* Bulk action bar — shown when rows are selected */}
            {selected.size > 0 && (
              <div style={{
                background: "#1e293b",
                border: "1px solid #4f46e5",
                borderRadius: "12px",
                padding: "12px 18px",
                marginBottom: "12px",
                display: "flex",
                alignItems: "center",
                gap: "12px",
                flexWrap: "wrap",
              }}>
                <span style={{ fontSize: "13px", fontWeight: "600", color: "#818cf8", flex: 1 }}>
                  {selected.size} code{selected.size > 1 ? "s" : ""} selected
                </span>
                <button
                  onClick={() => bulkAction("tag")}
                  disabled={bulkLoading}
                  style={{ padding: "7px 14px", borderRadius: "7px", background: "#2e1065", border: "1px solid #4c1d95", color: "#c4b5fd", fontSize: "12px", fontWeight: "600", cursor: bulkLoading ? "not-allowed" : "pointer", opacity: bulkLoading ? 0.5 : 1 }}
                >
                  🏷 Tag as Sold
                </button>
                <button
                  onClick={() => bulkAction("untag")}
                  disabled={bulkLoading}
                  style={{ padding: "7px 14px", borderRadius: "7px", background: "#1e293b", border: "1px solid #334155", color: "#94a3b8", fontSize: "12px", fontWeight: "600", cursor: bulkLoading ? "not-allowed" : "pointer", opacity: bulkLoading ? 0.5 : 1 }}
                >
                  Remove Tag
                </button>
                <button
                  onClick={() => bulkAction("delete")}
                  disabled={bulkLoading}
                  style={{ padding: "7px 14px", borderRadius: "7px", background: "#450a0a", border: "1px solid #7f1d1d", color: "#fca5a5", fontSize: "12px", fontWeight: "600", cursor: bulkLoading ? "not-allowed" : "pointer", opacity: bulkLoading ? 0.5 : 1 }}
                >
                  🗑 Delete
                </button>
                <button
                  onClick={() => setSelected(new Set())}
                  style={{ padding: "7px 10px", borderRadius: "7px", background: "none", border: "none", color: "#475569", fontSize: "12px", cursor: "pointer" }}
                >
                  ✕ Deselect
                </button>
              </div>
            )}

            {/* Codes table */}
            <div style={{ background: "#1e293b", borderRadius: "14px", border: "1px solid #334155", overflow: "hidden" }}>
              <div style={{ overflowX: "auto" }}>
                <table style={{ width: "100%", borderCollapse: "collapse" }}>
                  <thead>
                    <tr style={{ borderBottom: "1px solid #0f172a" }}>
                      {/* Select all checkbox */}
                      <th style={{ padding: "11px 16px", width: "36px" }}>
                        <input
                          type="checkbox"
                          checked={allSelected}
                          ref={(el) => { if (el) el.indeterminate = someSelected; }}
                          onChange={toggleSelectAll}
                          style={{ width: "14px", height: "14px", cursor: "pointer", accentColor: "#4f46e5" }}
                        />
                      </th>
                      {["Code", "Status", "Used On", "Action"].map((h) => (
                        <th key={h} style={{ padding: "11px 16px 11px 0", textAlign: "left", fontSize: "11px", fontWeight: "700", color: "#475569", textTransform: "uppercase", letterSpacing: "0.5px", whiteSpace: "nowrap" }}>{h}</th>
                      ))}
                    </tr>
                  </thead>
                  <tbody>
                    {codes.map((c, i) => {
                      const sc = statusStyle(c.status);
                      const isSold = c.label === "admin_sold";
                      const isSelected = selected.has(c.id);
                      return (
                        <tr
                          key={c.id}
                          onClick={() => toggleSelect(c.id)}
                          style={{
                            borderTop: i > 0 ? "1px solid #0f172a" : undefined,
                            background: isSelected ? "#1e1b4b" : i % 2 === 0 ? "transparent" : "#172033",
                            cursor: "pointer",
                            transition: "background 0.1s",
                          }}
                        >
                          {/* Checkbox */}
                          <td style={{ padding: "12px 16px" }} onClick={(e) => e.stopPropagation()}>
                            <input
                              type="checkbox"
                              checked={isSelected}
                              onChange={() => toggleSelect(c.id)}
                              style={{ width: "14px", height: "14px", cursor: "pointer", accentColor: "#4f46e5" }}
                            />
                          </td>

                          {/* Code */}
                          <td style={{ padding: "12px 16px 12px 0" }}>
                            <span style={{ fontFamily: "monospace", fontSize: "13px", color: "#e2e8f0", background: "#0f172a", padding: "3px 8px", borderRadius: "4px", border: "1px solid #334155" }}>{c.code}</span>
                          </td>

                          {/* Status + Sold tag */}
                          <td style={{ padding: "12px 16px 12px 0" }}>
                            <div style={{ display: "flex", alignItems: "center", gap: "6px", flexWrap: "wrap" }}>
                              <span style={{ padding: "3px 9px", borderRadius: "6px", fontSize: "11px", fontWeight: "600", background: sc.bg, color: sc.color, whiteSpace: "nowrap" }}>
                                {c.status.replace("_", " ")}
                              </span>
                              {isSold && (
                                <span style={{ padding: "2px 7px", borderRadius: "5px", fontSize: "10px", fontWeight: "700", background: "#431407", color: "#fbbf24", border: "1px solid #92400e", letterSpacing: "0.3px", whiteSpace: "nowrap" }}>
                                  SOLD
                                </span>
                              )}
                            </div>
                          </td>

                          {/* Used On */}
                          <td style={{ padding: "12px 16px 12px 0", fontSize: "12px", color: "#475569", whiteSpace: "nowrap" }}>
                            {c.usedAt ? new Date(c.usedAt).toLocaleDateString("en-IN", { day: "numeric", month: "short", year: "numeric" }) : "—"}
                          </td>

                          {/* Actions */}
                          <td style={{ padding: "12px 16px 12px 0" }} onClick={(e) => e.stopPropagation()}>
                            <div style={{ display: "flex", gap: "6px", flexWrap: "wrap" }}>
                              {/* Tag / Untag */}
                              {!["USER_USED", "ADMIN_USED"].includes(c.status) && (
                                isSold ? (
                                  <button
                                    onClick={() => updateCode(c.id, "untag")}
                                    disabled={loadingId === c.id}
                                    style={{ fontSize: "11px", color: "#94a3b8", background: "none", border: "1px solid #334155", borderRadius: "6px", padding: "3px 9px", cursor: loadingId === c.id ? "not-allowed" : "pointer", whiteSpace: "nowrap" }}
                                  >
                                    {loadingId === c.id ? "…" : "Untag"}
                                  </button>
                                ) : (
                                  <button
                                    onClick={() => updateCode(c.id, "tag")}
                                    disabled={loadingId === c.id}
                                    style={{ fontSize: "11px", color: "#c4b5fd", background: "none", border: "1px solid #4c1d95", borderRadius: "6px", padding: "3px 9px", cursor: loadingId === c.id ? "not-allowed" : "pointer", whiteSpace: "nowrap" }}
                                  >
                                    {loadingId === c.id ? "…" : "Tag Sold"}
                                  </button>
                                )
                              )}
                              {/* Revoke / Restore */}
                              {c.status === "AVAILABLE" && (
                                <button
                                  onClick={() => updateCode(c.id, "revoke")}
                                  disabled={loadingId === c.id}
                                  style={{ fontSize: "11px", color: "#f87171", background: "none", border: "1px solid #7f1d1d", borderRadius: "6px", padding: "3px 9px", cursor: loadingId === c.id ? "not-allowed" : "pointer" }}
                                >
                                  {loadingId === c.id ? "…" : "Revoke"}
                                </button>
                              )}
                              {c.status === "REVOKED" && (
                                <button
                                  onClick={() => updateCode(c.id, "restore")}
                                  disabled={loadingId === c.id}
                                  style={{ fontSize: "11px", color: "#4ade80", background: "none", border: "1px solid #166534", borderRadius: "6px", padding: "3px 9px", cursor: loadingId === c.id ? "not-allowed" : "pointer" }}
                                >
                                  {loadingId === c.id ? "…" : "Restore"}
                                </button>
                              )}
                              {/* Delete */}
                              {!["USER_USED", "ADMIN_USED"].includes(c.status) && (
                                <button
                                  onClick={() => deleteCode(c.id)}
                                  disabled={loadingId === c.id}
                                  style={{ fontSize: "11px", color: "#f87171", background: "none", border: "none", borderRadius: "6px", padding: "3px 6px", cursor: loadingId === c.id ? "not-allowed" : "pointer", opacity: 0.6 }}
                                  title="Delete code"
                                >
                                  {loadingId === c.id ? "…" : "🗑"}
                                </button>
                              )}
                            </div>
                          </td>
                        </tr>
                      );
                    })}
                    {codes.length === 0 && (
                      <tr><td colSpan={5} style={{ padding: "40px", textAlign: "center", color: "#475569", fontSize: "14px" }}>No codes yet.</td></tr>
                    )}
                  </tbody>
                </table>
              </div>
            </div>
          </div>
        )}

        {/* Users tab */}
        {tab === "users" && (
          <div style={{ background: "#1e293b", borderRadius: "14px", border: "1px solid #334155", overflow: "hidden" }}>
            <div style={{ overflowX: "auto" }}>
              <table style={{ width: "100%", borderCollapse: "collapse" }}>
                <thead>
                  <tr style={{ borderBottom: "1px solid #0f172a" }}>
                    {["User", "Role", "Access Code", "Joined"].map((h) => (
                      <th key={h} style={{ padding: "11px 22px", textAlign: "left", fontSize: "11px", fontWeight: "700", color: "#475569", textTransform: "uppercase", letterSpacing: "0.5px" }}>{h}</th>
                    ))}
                  </tr>
                </thead>
                <tbody>
                  {users.map((u, i) => (
                    <tr key={u.id} style={{ borderTop: i > 0 ? "1px solid #1e293b" : undefined }}>
                      <td style={{ padding: "13px 22px" }}>
                        <p style={{ fontSize: "13px", fontWeight: "500", color: "#e2e8f0" }}>{u.name ?? "—"}</p>
                        <p style={{ fontSize: "12px", color: "#475569" }}>{u.email}</p>
                      </td>
                      <td style={{ padding: "13px 22px" }}>
                        <span style={{ padding: "3px 8px", borderRadius: "6px", fontSize: "11px", fontWeight: "700", background: u.role === "ADMIN" ? "#2e1065" : "#1e3a5f", color: u.role === "ADMIN" ? "#c4b5fd" : "#93c5fd" }}>{u.role}</span>
                      </td>
                      <td style={{ padding: "13px 22px" }}>
                        <span style={{ fontFamily: "monospace", fontSize: "12px", color: "#64748b", background: "#0f172a", padding: "2px 7px", borderRadius: "4px" }}>{u.accessCode ?? "—"}</span>
                      </td>
                      <td style={{ padding: "13px 22px", fontSize: "12px", color: "#475569", whiteSpace: "nowrap" }}>
                        {new Date(u.createdAt).toLocaleDateString("en-IN", { day: "numeric", month: "short", year: "numeric" })}
                      </td>
                    </tr>
                  ))}
                  {users.length === 0 && (
                    <tr><td colSpan={4} style={{ padding: "40px", textAlign: "center", color: "#475569", fontSize: "14px" }}>No users yet.</td></tr>
                  )}
                </tbody>
              </table>
            </div>
          </div>
        )}
      </main>
    </div>
  );
}
