import { NextResponse } from "next/server";
import { getSession } from "@/lib/session";
import { db } from "@/lib/db";

export async function GET() {
  const session = await getSession();
  if (!session) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  const user = await db.user.findUnique({ where: { firebaseUid: session.uid } });
  if (!user) {
    return NextResponse.json({ error: "User not found" }, { status: 404 });
  }

  // Return the most recent IN_PROGRESS session
  const activeSession = await db.interviewSession.findFirst({
    where: { userId: user.id, status: "IN_PROGRESS" },
    orderBy: { createdAt: "desc" },
  });

  if (!activeSession) {
    // Check if there's a completed session
    const completedSession = await db.interviewSession.findFirst({
      where: { userId: user.id, status: "COMPLETED" },
      orderBy: { completedAt: "desc" },
    });
    return NextResponse.json({ session: null, completed: !!completedSession });
  }

  return NextResponse.json({ session: activeSession, completed: false });
}
