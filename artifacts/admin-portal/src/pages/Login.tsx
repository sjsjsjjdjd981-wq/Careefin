import { useState, FormEvent } from "react";
import { setToken } from "../lib/auth";
import { api } from "../lib/api";

export default function Login({ onLogin }: { onLogin: () => void }) {
  const [username, setUsername] = useState("");
  const [password, setPassword] = useState("");
  const [error, setError] = useState("");
  const [loading, setLoading] = useState(false);

  async function handleSubmit(e: FormEvent) {
    e.preventDefault();
    setError("");
    setLoading(true);
    try {
      const res = await api.post("/auth", { username, password });
      const data = await res.json();
      if (!res.ok) {
        setError(data.error ?? "Login failed");
        return;
      }
      setToken(data.token);
      onLogin();
    } catch {
      setError("Connection error. Please try again.");
    } finally {
      setLoading(false);
    }
  }

  return (
    <div
      style={{
        minHeight: "100vh",
        background: "#0f172a",
        display: "flex",
        alignItems: "center",
        justifyContent: "center",
        padding: "20px",
      }}
    >
      <div style={{ width: "100%", maxWidth: "360px" }}>
        <div style={{ marginBottom: "28px", textAlign: "center" }}>
          <div
            style={{
              display: "inline-flex",
              alignItems: "center",
              justifyContent: "center",
              width: "44px",
              height: "44px",
              borderRadius: "12px",
              background: "linear-gradient(135deg,#4f46e5,#7c3aed)",
              marginBottom: "16px",
            }}
          >
            <svg width="22" height="22" fill="none" viewBox="0 0 24 24" stroke="#fff" strokeWidth={2}>
              <path strokeLinecap="round" strokeLinejoin="round" d="M12 15v2m-6 4h12a2 2 0 002-2v-6a2 2 0 00-2-2H6a2 2 0 00-2 2v6a2 2 0 002 2zm10-10V7a4 4 0 00-8 0v4h8z" />
            </svg>
          </div>
          <p style={{ fontSize: "11px", fontWeight: "700", color: "#475569", letterSpacing: "1.5px", textTransform: "uppercase", marginBottom: "6px" }}>
            careefin
          </p>
          <h1 style={{ fontSize: "22px", fontWeight: "700", color: "#f1f5f9", letterSpacing: "-0.4px" }}>
            Admin Panel
          </h1>
          <p style={{ fontSize: "13px", color: "#475569", marginTop: "5px" }}>
            Authorised access only
          </p>
        </div>

        <form
          onSubmit={handleSubmit}
          style={{
            background: "#1e293b",
            borderRadius: "16px",
            padding: "28px",
            border: "1px solid #334155",
          }}
        >
          <div style={{ marginBottom: "14px" }}>
            <label style={{ display: "block", fontSize: "11px", fontWeight: "700", color: "#64748b", letterSpacing: "0.6px", textTransform: "uppercase", marginBottom: "6px" }}>
              Username
            </label>
            <input
              type="text"
              value={username}
              onChange={(e) => setUsername(e.target.value)}
              required
              autoComplete="username"
              spellCheck={false}
              style={{ width: "100%", padding: "11px 14px", borderRadius: "8px", border: "1px solid #334155", background: "#0f172a", color: "#f1f5f9", fontSize: "14px", outline: "none", boxSizing: "border-box" }}
            />
          </div>

          <div style={{ marginBottom: "22px" }}>
            <label style={{ display: "block", fontSize: "11px", fontWeight: "700", color: "#64748b", letterSpacing: "0.6px", textTransform: "uppercase", marginBottom: "6px" }}>
              Password
            </label>
            <input
              type="password"
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              required
              autoComplete="current-password"
              style={{ width: "100%", padding: "11px 14px", borderRadius: "8px", border: "1px solid #334155", background: "#0f172a", color: "#f1f5f9", fontSize: "14px", outline: "none", boxSizing: "border-box" }}
            />
          </div>

          {error && (
            <div style={{ marginBottom: "16px", padding: "10px 14px", borderRadius: "8px", background: "#450a0a", border: "1px solid #7f1d1d", fontSize: "13px", color: "#fca5a5" }}>
              {error}
            </div>
          )}

          <button
            type="submit"
            disabled={loading}
            style={{ width: "100%", padding: "12px", borderRadius: "8px", background: loading ? "#334155" : "#4f46e5", color: "#fff", fontSize: "14px", fontWeight: "600", border: "none", cursor: loading ? "not-allowed" : "pointer" }}
          >
            {loading ? "Signing in…" : "Sign In"}
          </button>
        </form>
      </div>
    </div>
  );
}
