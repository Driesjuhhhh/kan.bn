import { and, eq } from "drizzle-orm";

import type { dbClient } from "@kan/db/client";
import { pushSubscriptions } from "@kan/db/schema";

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
  await db.insert(pushSubscriptions).values(subscription).onConflictDoUpdate({
    target: pushSubscriptions.endpoint,
    set: { userId, p256dh, auth },
  });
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
