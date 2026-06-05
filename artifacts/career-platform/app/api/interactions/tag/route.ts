import { NextResponse } from "next/server";
import { getSession } from "@/lib/session";
import {
  getUserId,
  userOwnsCard,
  assignTag,
  removeTag,
  isPriorityTag,
} from "@/lib/interactions";

export async function POST(req: Request) {
  const session = await getSession();
  if (!session || !session.hasUnlocked) {
    return NextResponse.json({ error: "unauthorized" }, { status: 401 });
  }

  const body = (await req.json().catch(() => null)) as {
    careerCardId?: string;
    tag?: string;
    action?: "assign" | "remove";
    confirm?: boolean;
  } | null;

  const careerCardId = body?.careerCardId;
  const tag = body?.tag;
  const action = body?.action ?? "assign";

  if (typeof careerCardId !== "string" || typeof tag !== "string" || !isPriorityTag(tag)) {
    return NextResponse.json({ error: "invalid_body" }, { status: 400 });
  }

  const userId = await getUserId(session.uid);
  if (!userId) return NextResponse.json({ error: "no_user" }, { status: 404 });

  if (!(await userOwnsCard(userId, careerCardId))) {
    return NextResponse.json({ error: "forbidden" }, { status: 403 });
  }

  if (action === "remove") {
    await removeTag(userId, careerCardId, tag);
    return NextResponse.json({ status: "removed" });
  }

  const result = await assignTag(userId, careerCardId, tag, body?.confirm === true);
  if (result.status === "conflict") {
    return NextResponse.json(
      {
        status: "conflict",
        currentCardId: result.currentCardId,
        currentCareerName: result.currentCareerName,
      },
      { status: 409 },
    );
  }

  return NextResponse.json({ status: "assigned" });
}
