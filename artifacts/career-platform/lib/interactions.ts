import { db } from "./db";

/** The five fixed personal priority tags. Each tag lives on at most one card. */
export const PRIORITY_TAGS = ["Top 1", "Top 2", "Top 3", "Top 4", "Top 5"] as const;
export type PriorityTag = (typeof PRIORITY_TAGS)[number];

export function isPriorityTag(t: string): t is PriorityTag {
  return (PRIORITY_TAGS as readonly string[]).includes(t);
}

/** Resolve the internal user id from a Firebase uid. */
export async function getUserId(firebaseUid: string): Promise<string | null> {
  const user = await db.user.findUnique({
    where: { firebaseUid },
    select: { id: true },
  });
  return user?.id ?? null;
}

/**
 * Verify a career card belongs to the given user's own recommendation result.
 * Prevents a user from interacting with cards that aren't theirs.
 */
export async function userOwnsCard(userId: string, careerCardId: string): Promise<boolean> {
  const card = await db.careerCard.findUnique({
    where: { id: careerCardId },
    select: {
      category: {
        select: {
          section: {
            select: { result: { select: { profile: { select: { userId: true } } } } },
          },
        },
      },
    },
  });
  return card?.category.section.result.profile.userId === userId;
}

export async function setLike(userId: string, careerCardId: string, liked: boolean): Promise<void> {
  await db.userCareerInteraction.upsert({
    where: { userId_careerCardId: { userId, careerCardId } },
    create: { userId, careerCardId, liked },
    update: { liked },
  });
}

export async function setExplored(userId: string, careerCardId: string): Promise<void> {
  await db.userCareerInteraction.upsert({
    where: { userId_careerCardId: { userId, careerCardId } },
    create: { userId, careerCardId, explored: true },
    update: { explored: true },
  });
}

export type TagAssignResult =
  | { status: "assigned" }
  | { status: "conflict"; currentCardId: string; currentCareerName: string };

/**
 * Assign a priority tag to a card. A tag can live on only one card at a time.
 * If another card already holds the tag and `confirm` is false, returns a
 * conflict (so the UI can ask before moving it). With `confirm` true, the tag
 * is moved off the previous card and onto the target.
 */
export async function assignTag(
  userId: string,
  careerCardId: string,
  tag: PriorityTag,
  confirm: boolean,
): Promise<TagAssignResult> {
  // Conflict pre-check (outside the txn) so we can prompt before mutating.
  const preHolder = await db.userCareerInteraction.findFirst({
    where: { userId, tags: { has: tag }, NOT: { careerCardId } },
    include: { careerCard: { select: { careerName: true } } },
  });

  if (preHolder && !confirm) {
    return {
      status: "conflict",
      currentCardId: preHolder.careerCardId,
      currentCareerName: preHolder.careerCard.careerName,
    };
  }

  // Re-read and mutate inside the transaction so the tag is removed from
  // whichever card currently holds it at commit time (keeps "one tag, one
  // card" consistent even if the holder changed since the pre-check).
  await db.$transaction(async (tx) => {
    const holders = await tx.userCareerInteraction.findMany({
      where: { userId, tags: { has: tag }, NOT: { careerCardId } },
    });
    for (const h of holders) {
      await tx.userCareerInteraction.update({
        where: { id: h.id },
        data: { tags: h.tags.filter((t) => t !== tag) },
      });
    }

    const target = await tx.userCareerInteraction.findUnique({
      where: { userId_careerCardId: { userId, careerCardId } },
    });
    const nextTags = Array.from(
      new Set([...(target?.tags ?? []).filter(isPriorityTag), tag]),
    );

    await tx.userCareerInteraction.upsert({
      where: { userId_careerCardId: { userId, careerCardId } },
      create: { userId, careerCardId, tags: [tag] },
      update: { tags: nextTags },
    });
  });

  return { status: "assigned" };
}

/** Remove a priority tag from a card (no-op if not present). */
export async function removeTag(
  userId: string,
  careerCardId: string,
  tag: PriorityTag,
): Promise<void> {
  const existing = await db.userCareerInteraction.findUnique({
    where: { userId_careerCardId: { userId, careerCardId } },
  });
  if (!existing) return;
  await db.userCareerInteraction.update({
    where: { id: existing.id },
    data: { tags: existing.tags.filter((t) => t !== tag) },
  });
}
