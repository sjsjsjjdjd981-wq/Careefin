import { NextResponse } from "next/server";
import { getSession } from "@/lib/session";
import { getUserId, userOwnsCard, setLike } from "@/lib/interactions";

export async function POST(req: Request) {
  const session = await getSession();
  if (!session || !session.hasUnlocked) {
    return NextResponse.json({ error: "unauthorized" }, { status: 401 });
  }

  const body = (await req.json().catch(() => null)) as
    | { careerCardId?: string; liked?: boolean }
    | null;
  const careerCardId = body?.careerCardId;
  const liked = body?.liked;

  if (typeof careerCardId !== "string" || typeof liked !== "boolean") {
    return NextResponse.json({ error: "invalid_body" }, { status: 400 });
  }

  const userId = await getUserId(session.uid);
  if (!userId) return NextResponse.json({ error: "no_user" }, { status: 404 });

  if (!(await userOwnsCard(userId, careerCardId))) {
    return NextResponse.json({ error: "forbidden" }, { status: 403 });
  }

  await setLike(userId, careerCardId, liked);
  return NextResponse.json({ status: "ok", liked });
}
