import { createECDH, randomBytes } from "crypto";
import { eq } from "drizzle-orm";
import { beforeEach, describe, expect, it, vi } from "vitest";
import { generateVAPIDKeys } from "web-push";

import * as cardRepo from "@kan/db/repository/card.repo";
import * as pushSubscriptionRepo from "@kan/db/repository/pushSubscription.repo";
import * as userRepo from "@kan/db/repository/user.repo";
import * as schema from "@kan/db/schema";

import type { TestDbClient } from "./test-db";
import { sendDueReminders } from "../src/utils/reminders";
import { createTestDb, seedTestData } from "./test-db";

const { sendEmail, post } = vi.hoisted(() => ({
  sendEmail: vi.fn(),
  post: vi.fn(),
}));
vi.mock("@kan/email", () => ({ sendEmail }));
vi.mock("../src/utils/webhook", () => ({ postToPublicUrl: post }));
// Real keys, so web-push's encryption and signing run for real.
const vapid = generateVAPIDKeys();
const ecdh = createECDH("prime256v1");
const keys = {
  p256dh: ecdh.generateKeys("base64url"),
  auth: randomBytes(16).toString("base64url"),
};

const now = new Date("2027-01-10T12:00:00.000Z");
const minutesFromNow = (m: number) => new Date(now.getTime() + m * 60_000);

describe("sendDueReminders", () => {
  let db: TestDbClient;
  let userId: string;
  let workspaceId: number;
  let listId: number;
  let boardId: number;

  beforeEach(async () => {
    vi.clearAllMocks();
    post.mockResolvedValue({ status: 201 });
    for (const [key, value] of Object.entries({
      VAPID_PUBLIC_KEY: vapid.publicKey,
      VAPID_PRIVATE_KEY: vapid.privateKey,
      VAPID_SUBJECT: "mailto:a@example.com",
      SMTP_HOST: "smtp.example.com",
      EMAIL_FROM: "kan@example.com",
      NEXT_PUBLIC_DISABLE_EMAIL: "",
    }))
      vi.stubEnv(key, value);

    db = await createTestDb();
    const seeded = await seedTestData(db);
    userId = seeded.user.id;
    workspaceId = seeded.workspace.id;
    const [board] = await db
      .insert(schema.boards)
      .values({
        publicId: "board1234567",
        name: "Board",
        slug: "board",
        createdBy: userId,
        workspaceId,
      })
      .returning();
    boardId = board!.id;
    const [list] = await db
      .insert(schema.lists)
      .values({
        publicId: "list12345678",
        name: "List",
        index: 0,
        createdBy: userId,
        boardId,
      })
      .returning();
    listId = list!.id;
  });

  const addCard = (title: string, dueDate: Date, reminderMinutes = [10]) =>
    cardRepo.create(db, {
      title,
      description: null,
      createdBy: userId,
      listId,
      workspaceId,
      position: "end",
      dueDate,
      reminderMinutes,
    });

  const enable = (id: string, push: boolean, email: boolean) =>
    userRepo.update(db, id, {
      pushNotifications: push,
      emailNotifications: email,
    });

  const subscribe = (id: string, name: string) =>
    pushSubscriptionRepo.upsert(db, {
      userId: id,
      endpoint: `https://push.example.com/${name}`,
      ...keys,
    });

  const emailedSubjects = () => sendEmail.mock.calls.map((c) => c[1]).sort();

  it("claims only the reminder window and never sends twice", async () => {
    await enable(userId, false, true);
    await addCard("due now", minutesFromNow(10));
    await addCard("yesterday", minutesFromNow(-23 * 60));
    await addCard("too early", minutesFromNow(11));
    await addCard("too old", minutesFromNow(-25 * 60));
    const archived = await addCard("archived", minutesFromNow(5));
    await db
      .update(schema.cards)
      .set({ archivedAt: now })
      .where(eq(schema.cards.id, archived.id));

    await Promise.all([sendDueReminders(db, now), sendDueReminders(db, now)]);
    await sendDueReminders(db, now);

    expect(emailedSubjects()).toEqual([
      "Reminder: due now",
      "Reminder: yesterday",
    ]);
  });

  it("sends once for every reminder on a card", async () => {
    await enable(userId, false, true);
    await addCard("a", minutesFromNow(60), [5, 30]);

    for (const minute of [29, 30, 31, 54, 55, 56])
      await sendDueReminders(db, minutesFromNow(minute));

    expect(sendEmail).toHaveBeenCalledTimes(2);
  });

  it("claims in batches until nothing is due", async () => {
    await enable(userId, false, true);
    for (let i = 0; i < 51; i++) await addCard(`card ${i}`, now);

    expect(await cardRepo.claimDueReminders(db, now, 2)).toHaveLength(2);
    await sendDueReminders(db, now);

    expect(sendEmail).toHaveBeenCalledTimes(49);
    expect(await cardRepo.claimDueReminders(db, now, 100)).toEqual([]);
  }, 30_000);

  it.each(["boards", "lists"] as const)("skips deleted %s", async (table) => {
    await enable(userId, false, true);
    await addCard("a", now);
    await db.update(schema[table]).set({ deletedAt: now });

    await sendDueReminders(db, now);

    expect(sendEmail).not.toHaveBeenCalled();
  });

  it("prefers assignees with board access over the creator", async () => {
    const assignee = crypto.randomUUID();
    await db.insert(schema.users).values({
      id: assignee,
      email: "assignee@example.com",
      emailVerified: true,
    });
    const [member] = await db
      .insert(schema.workspaceMembers)
      .values({
        publicId: "wm2222222222",
        email: "assignee@example.com",
        userId: assignee,
        workspaceId,
        createdBy: userId,
        role: "member",
        status: "active",
      })
      .returning();
    await enable(userId, false, true);
    await enable(assignee, false, true);
    const assign = async (title: string) => {
      const card = await addCard(title, now);
      await db
        .insert(schema.cardToWorkspaceMembers)
        .values({ cardId: card.id, workspaceMemberId: member!.id });
    };

    // Not on the board yet: nobody, not even the creator.
    await assign("no access");
    await sendDueReminders(db, now);
    expect(sendEmail).not.toHaveBeenCalled();

    await db
      .insert(schema.boardMembers)
      .values({ boardId, workspaceMemberId: member!.id });
    await assign("a");
    await sendDueReminders(db, now);

    expect(sendEmail.mock.calls.map((c) => c[0])).toEqual([
      "assignee@example.com",
    ]);
  });

  it("follows preferences, drops dead subscriptions, isolates failures", async () => {
    await enable(userId, true, true);
    await subscribe(userId, "gone");
    await subscribe(userId, "broken");
    await subscribe(userId, "ok");
    post.mockImplementation((url: string) => {
      if (url.endsWith("broken")) return Promise.reject(new Error("boom"));
      return Promise.resolve({ status: url.endsWith("gone") ? 410 : 201 });
    });
    sendEmail.mockRejectedValue(new Error("smtp down"));
    await addCard("a", now);

    await sendDueReminders(db, now);

    expect(post).toHaveBeenCalledTimes(3);
    expect(sendEmail).toHaveBeenCalledTimes(1);
    const left = await pushSubscriptionRepo.getByUserId(db, userId);
    expect(left.map((s) => s.endpoint).sort()).toEqual([
      "https://push.example.com/broken",
      "https://push.example.com/ok",
    ]);
  });

  it("sends nothing by default and no push without VAPID keys", async () => {
    await subscribe(userId, "ok");
    await addCard("off", now);
    await sendDueReminders(db, now);

    await enable(userId, true, false);
    vi.stubEnv("VAPID_PRIVATE_KEY", "");
    await addCard("no keys", now);
    await sendDueReminders(db, now);

    expect(post).not.toHaveBeenCalled();
    expect(sendEmail).not.toHaveBeenCalled();
  });

  it("keeps the 10 most recently registered subscriptions", async () => {
    for (let i = 0; i < 10; i++) await subscribe(userId, `${i}`);
    await subscribe(userId, "0"); // used again, so "1" is now the oldest
    await subscribe(userId, "10");

    const left = await pushSubscriptionRepo.getByUserId(db, userId);
    expect(left).toHaveLength(10);
    expect(left.map((s) => s.endpoint)).not.toContain(
      "https://push.example.com/1",
    );
  });
});
