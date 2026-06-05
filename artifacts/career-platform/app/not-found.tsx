import Link from "next/link";

export default function NotFound() {
  return (
    <main
      style={{
        minHeight: "100vh",
        display: "flex",
        alignItems: "center",
        justifyContent: "center",
        padding: "24px",
        background: "#f8fafc",
      }}
    >
      <div style={{ textAlign: "center" }}>
        <p
          style={{
            fontSize: "72px",
            fontWeight: "800",
            color: "#e2e8f0",
            letterSpacing: "-4px",
            lineHeight: "1",
            marginBottom: "16px",
          }}
        >
          404
        </p>
        <h1 style={{ fontSize: "20px", fontWeight: "600", color: "#0f172a", marginBottom: "8px" }}>
          Page not found
        </h1>
        <p style={{ color: "#64748b", fontSize: "14px", marginBottom: "24px" }}>
          The page you are looking for does not exist.
        </p>
        <Link
          href="/dashboard"
          style={{
            display: "inline-block",
            padding: "10px 20px",
            borderRadius: "10px",
            background: "#4f46e5",
            color: "#ffffff",
            textDecoration: "none",
            fontSize: "14px",
            fontWeight: "500",
          }}
        >
          Back to Dashboard
        </Link>
      </div>
    </main>
  );
}
