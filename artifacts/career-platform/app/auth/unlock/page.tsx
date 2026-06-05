"use client";

import { useState, useEffect } from "react";
import { useRouter } from "next/navigation";

function getOrCreateDeviceId(): string {
  const key = "cp_device_id";
  let id = localStorage.getItem(key);
  if (!id) {
    id = `${Date.now()}-${Math.random().toString(36).slice(2)}-${navigator.userAgent.length}`;
    localStorage.setItem(key, id);
  }
  return id;
}

export default function UnlockPage() {
  const router = useRouter();
  const [code, setCode] = useState("");
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    getOrCreateDeviceId();
  }, []);

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    if (!code.trim()) return;

    setLoading(true);
    setError(null);

    try {
      const deviceId = getOrCreateDeviceId();
      const res = await fetch("/auth/code/verify", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ code: code.trim(), deviceId }),
      });

      const data = await res.json();

      if (!res.ok) {
        setError(data.error || "Invalid code. Please try again.");
        return;
      }

      router.push("/onboarding/stage");
      router.refresh();
    } catch {
      setError("Something went wrong. Please try again.");
    } finally {
      setLoading(false);
    }
  }

  return (
    <main
      style={{
        minHeight: "100vh",
        display: "flex",
        alignItems: "center",
        justifyContent: "center",
        padding: "24px",
        background: "linear-gradient(135deg, #f0f4ff 0%, #fafafa 60%, #f8f0ff 100%)",
      }}
    >
      <div style={{ width: "100%", maxWidth: "420px", display: "flex", flexDirection: "column", gap: "32px" }}>
        <div style={{ textAlign: "center" }}>
          <div
            style={{
              display: "inline-flex",
              alignItems: "center",
              justifyContent: "center",
              width: "52px",
              height: "52px",
              borderRadius: "14px",
              background: "linear-gradient(135deg, #4f46e5, #7c3aed)",
              marginBottom: "20px",
              boxShadow: "0 8px 20px rgba(79,70,229,0.3)",
            }}
          >
            <svg width="26" height="26" viewBox="0 0 24 24" fill="none">
              <rect x="3" y="11" width="18" height="11" rx="2" stroke="white" strokeWidth="2" fill="none" />
              <path d="M7 11V7a5 5 0 0 1 10 0v4" stroke="white" strokeWidth="2" strokeLinecap="round" />
              <circle cx="12" cy="16" r="1.5" fill="white" />
            </svg>
          </div>
          <h1 style={{ fontSize: "24px", fontWeight: "700", color: "#0f172a", letterSpacing: "-0.4px" }}>
            Enter your access code
          </h1>
          <p style={{ marginTop: "8px", color: "#64748b", fontSize: "15px", lineHeight: "1.5" }}>
            careefin is invite-only.
            <br />
            Enter the code you received to unlock access.
          </p>
        </div>

        <div
          style={{
            background: "#ffffff",
            borderRadius: "16px",
            padding: "32px",
            boxShadow: "0 4px 24px rgba(0,0,0,0.06), 0 1px 3px rgba(0,0,0,0.04)",
            border: "1px solid #e8ecf4",
          }}
        >
          {error && (
            <div
              style={{
                background: "#fef2f2",
                border: "1px solid #fecaca",
                borderRadius: "10px",
                padding: "12px 16px",
                marginBottom: "20px",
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

          <form onSubmit={handleSubmit} style={{ display: "flex", flexDirection: "column", gap: "16px" }}>
            <div>
              <label
                htmlFor="code"
                style={{ display: "block", fontSize: "13px", fontWeight: "500", color: "#374151", marginBottom: "8px" }}
              >
                Access Code
              </label>
              <input
                id="code"
                type="text"
                value={code}
                onChange={(e) => setCode(e.target.value.toLowerCase())}
                placeholder="e.g. akp66vc8"
                autoComplete="off"
                autoFocus
                style={{
                  width: "100%",
                  padding: "13px 16px",
                  fontSize: "16px",
                  fontWeight: "500",
                  letterSpacing: "0.5px",
                  border: "1.5px solid #e2e8f0",
                  borderRadius: "10px",
                  color: "#0f172a",
                  background: "#fafafa",
                  outline: "none",
                  fontFamily: "inherit",
                  transition: "border-color 0.15s",
                }}
                onFocus={(e) => { e.currentTarget.style.borderColor = "#a5b4fc"; e.currentTarget.style.background = "#ffffff"; }}
                onBlur={(e) => { e.currentTarget.style.borderColor = "#e2e8f0"; e.currentTarget.style.background = "#fafafa"; }}
              />
            </div>

            <button
              type="submit"
              disabled={loading || !code.trim()}
              style={{
                width: "100%",
                padding: "14px",
                borderRadius: "10px",
                border: "none",
                background: loading || !code.trim() ? "#c7d2fe" : "linear-gradient(135deg, #4f46e5, #6d28d9)",
                color: "#ffffff",
                fontSize: "15px",
                fontWeight: "600",
                cursor: loading || !code.trim() ? "not-allowed" : "pointer",
                transition: "all 0.15s ease",
                boxShadow: loading || !code.trim() ? "none" : "0 4px 12px rgba(79,70,229,0.3)",
                letterSpacing: "0.2px",
              }}
            >
              {loading ? "Verifying..." : "Unlock Access"}
            </button>
          </form>
        </div>

        <div style={{ textAlign: "center" }}>
          <button
            onClick={async () => {
              await fetch("/auth/session", { method: "DELETE" });
              router.push("/auth/login");
            }}
            style={{
              background: "none",
              border: "none",
              color: "#94a3b8",
              fontSize: "13px",
              cursor: "pointer",
              textDecoration: "underline",
            }}
          >
            Sign out and use a different account
          </button>
        </div>
      </div>
    </main>
  );
}
