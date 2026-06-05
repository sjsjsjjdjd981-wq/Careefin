"use client";

import { useRouter } from "next/navigation";
import { auth } from "@/lib/firebase-client";
import { signOut } from "firebase/auth";
import type { SessionPayload } from "@/lib/session";

export default function TopNav({ session }: { session: SessionPayload }) {
  const router = useRouter();

  async function handleSignOut() {
    try {
      await signOut(auth);
    } catch {
    }
    await fetch("/auth/session", { method: "DELETE" });
    router.push("/auth/login");
  }

  const initials = session.name
    ? session.name.split(" ").map((n) => n[0]).join("").slice(0, 2).toUpperCase()
    : session.email.slice(0, 2).toUpperCase();

  return (
    <nav
      style={{
        background: "#ffffff",
        borderBottom: "1px solid #e8ecf4",
        padding: "0 20px",
        display: "flex",
        alignItems: "center",
        justifyContent: "space-between",
        height: "60px",
        position: "sticky",
        top: 0,
        zIndex: 100,
        boxShadow: "0 1px 3px rgba(0,0,0,0.04)",
      }}
    >
      <a href="/dashboard" style={{ display: "flex", alignItems: "center", gap: "10px", textDecoration: "none" }}>
        <div
          style={{
            width: "32px",
            height: "32px",
            borderRadius: "9px",
            background: "linear-gradient(135deg, #4f46e5, #7c3aed)",
            display: "flex",
            alignItems: "center",
            justifyContent: "center",
            boxShadow: "0 2px 8px rgba(79,70,229,0.25)",
          }}
        >
          <svg width="18" height="18" viewBox="0 0 24 24" fill="none">
            <path d="M12 2L2 7l10 5 10-5-10-5z" fill="white" opacity="0.9" />
            <path d="M2 12l10 5 10-5" stroke="white" strokeWidth="2" strokeLinecap="round" fill="none" />
          </svg>
        </div>
        <span style={{ fontWeight: "700", fontSize: "16px", color: "#0f172a", letterSpacing: "-0.3px" }}>
          careefin
        </span>
      </a>

      <div style={{ display: "flex", alignItems: "center", gap: "10px" }}>
        {session.photoUrl ? (
          <img
            src={session.photoUrl}
            alt={session.name ?? session.email}
            style={{ width: "34px", height: "34px", borderRadius: "50%", objectFit: "cover" }}
          />
        ) : (
          <div
            style={{
              width: "34px",
              height: "34px",
              borderRadius: "50%",
              background: "linear-gradient(135deg, #818cf8, #6d28d9)",
              display: "flex",
              alignItems: "center",
              justifyContent: "center",
              fontSize: "13px",
              fontWeight: "700",
              color: "#ffffff",
            }}
          >
            {initials}
          </div>
        )}

        <button
          onClick={handleSignOut}
          style={{
            background: "none",
            border: "1px solid #e2e8f0",
            borderRadius: "8px",
            padding: "6px 12px",
            fontSize: "13px",
            color: "#64748b",
            cursor: "pointer",
            fontFamily: "inherit",
            transition: "all 0.15s",
          }}
          onMouseEnter={(e) => {
            e.currentTarget.style.borderColor = "#cbd5e1";
            e.currentTarget.style.color = "#0f172a";
          }}
          onMouseLeave={(e) => {
            e.currentTarget.style.borderColor = "#e2e8f0";
            e.currentTarget.style.color = "#64748b";
          }}
        >
          Sign out
        </button>
      </div>
    </nav>
  );
}
