import { Suspense } from "react";
import { redirect } from "next/navigation";
import { getSession } from "@/lib/session";
import InterviewClient from "./InterviewClient";

export const metadata = { title: "Interview — careefin" };

export default async function InterviewPage() {
  const session = await getSession();
  if (!session || !session.hasUnlocked || !session.hasSelectedStage) {
    redirect("/onboarding/stage");
  }

  return (
    <Suspense
      fallback={
        <main
          style={{
            minHeight: "100vh",
            background: "linear-gradient(160deg, #f0f4ff 0%, #fafafa 55%, #f5f3ff 100%)",
            display: "flex",
            alignItems: "center",
            justifyContent: "center",
          }}
        >
          <div
            style={{
              width: 36,
              height: 36,
              border: "3px solid #e2e8f0",
              borderTop: "3px solid #4f46e5",
              borderRadius: "50%",
              animation: "spin 0.8s linear infinite",
            }}
          />
          <style>{`@keyframes spin { to { transform: rotate(360deg); } }`}</style>
        </main>
      }
    >
      <InterviewClient />
    </Suspense>
  );
}
