import { eq } from "drizzle-orm";
import { expect, it } from "vitest";

import * as cardRepo from "@kan/db/repository/card.repo";
import * as pushSubscriptionRepo from "@kan/db/repository/pushSubscription.repo";
import { boards, cards, lists, pushSubscriptions } from "@kan/db/schema";

import { createTestDb, seedTestData } from "./test-db";

it("re-arms a sent reminder only when the due date changes", async () => {
  const db = await createTestDb();
  const { user, workspace } = await seedTestData(db);
  const [board] = await db
    .insert(boards)
    .values({
      publicId: "board1234567",
      name: "Board",
      slug: "board",
      createdBy: user.id,
      workspaceId: workspace.id,
    })
    .returning();
  const [list] = await db
    .insert(lists)
    .values({
      publicId: "list12345678",
      name: "List",
      index: 0,
      createdBy: user.id,
      boardId: board!.id,
    })
    .returning();
  const dueDate = new Date("2027-01-01T10:00:00.000Z");
  const { publicId } = await cardRepo.create(db, {
    title: "a",
    description: null,
    createdBy: user.id,
    listId: list!.id,
    workspaceId: workspace.id,
    position: "end",
    dueDate,
    reminderMinutes: [10],
  });

  const sentAt = new Date("2026-12-31T00:00:00.000Z");
  const sentAtAfter = async (input: Parameters<typeof cardRepo.update>[1]) => {
    await db.update(cards).set({ reminderSentAt: sentAt });
    await cardRepo.update(db, input, { cardPublicId: publicId });
    const card = await db.query.cards.findFirst({
      where: eq(cards.publicId, publicId),
    });
    return card?.reminderSentAt;
  };

  expect(await sentAtAfter({ title: "b" })).toEqual(sentAt);
  expect(await sentAtAfter({ dueDate, reminderMinutes: [10] })).toEqual(sentAt);
  expect(await sentAtAfter({ dueDate: new Date("2027-01-02") })).toBeNull();
  expect(await sentAtAfter({ reminderMinutes: [0, 60] })).toEqual(sentAt);
  expect(await sentAtAfter({ reminderMinutes: null })).toEqual(sentAt);
  expect(await sentAtAfter({ dueDate: null })).toBeNull();
  expect(await sentAtAfter({ dueDate: null })).toEqual(sentAt);

  const subscription = {
    userId: user.id,
    endpoint: "https://push.example.com/1",
    p256dh: "a",
    auth: "b",
  };
  await pushSubscriptionRepo.upsert(db, subscription);
  await pushSubscriptionRepo.upsert(db, { ...subscription, auth: "c" });
  expect(await db.select().from(pushSubscriptions)).toMatchObject([
    { auth: "c" },
  ]);
  await pushSubscriptionRepo.remove(db, subscription);
  expect(await db.select().from(pushSubscriptions)).toEqual([]);
});
