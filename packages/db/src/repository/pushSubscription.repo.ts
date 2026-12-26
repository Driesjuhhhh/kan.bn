import { and, desc, eq, inArray, sql } from "drizzle-orm";

import type { dbClient } from "@kan/db/client";
import { pushSubscriptions } from "@kan/db/schema";

const MAX_PER_USER = 10;

// An endpoint identifies a browser, so whoever subscribed it last owns it.
export const upsert = async (
  db: dbClient,
  subscription: {
    userId: string;
    endpoint: string;
    p256dh: string;
    auth: string;
  },
) => {
  const { userId, p256dh, auth } = subscription;
  await db
    .insert(pushSubscriptions)
    .values(subscription)
    .onConflictDoUpdate({
      target: pushSubscriptions.endpoint,
      // Re-registering counts as use, so the cap drops idle browsers first.
      set: { userId, p256dh, auth, createdAt: sql`now()` },
    });
  await db
    .delete(pushSubscriptions)
    .where(
      inArray(
        pushSubscriptions.id,
        db
          .select({ id: pushSubscriptions.id })
          .from(pushSubscriptions)
          .where(eq(pushSubscriptions.userId, userId))
          .orderBy(
            desc(pushSubscriptions.createdAt),
            desc(pushSubscriptions.id),
          )
          .offset(MAX_PER_USER),
      ),
    );
};

export const remove = async (
  db: dbClient,
  args: { userId: string; endpoint: string },
) => {
  await db
    .delete(pushSubscriptions)
    .where(
      and(
        eq(pushSubscriptions.userId, args.userId),
        eq(pushSubscriptions.endpoint, args.endpoint),
      ),
    );
};

export const getByUserId = (db: dbClient, userId: string) =>
  db
    .select()
    .from(pushSubscriptions)
    .where(eq(pushSubscriptions.userId, userId));
