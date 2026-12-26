import { generateRequestDetails } from "web-push";

import type { dbClient } from "@kan/db/client";
import * as cardRepo from "@kan/db/repository/card.repo";
import * as permissionRepo from "@kan/db/repository/permission.repo";
import * as pushSubscriptionRepo from "@kan/db/repository/pushSubscription.repo";
import * as userRepo from "@kan/db/repository/user.repo";
import { sendEmail } from "@kan/email";
import { createLogger } from "@kan/logger";
import { env } from "@kan/shared/env";

import { hasBoardAccess } from "./permissions";
import { postToPublicUrl } from "./webhook";

const log = createLogger("reminders");

const BATCH_SIZE = 50;

type ClaimedCard = Awaited<
  ReturnType<typeof cardRepo.claimDueReminders>
>[number];

// Relative, because the server doesn't know the recipient's time zone.
function dueText(dueDate: Date, now: Date): string {
  const minutes = Math.round((dueDate.getTime() - now.getTime()) / 60_000);
  const [value, unit] =
    Math.abs(minutes) >= 1440
      ? [minutes / 1440, "day" as const]
      : Math.abs(minutes) >= 60
        ? [minutes / 60, "hour" as const]
        : [minutes, "minute" as const];
  const format = new Intl.RelativeTimeFormat("en", { numeric: "auto" });
  return `due ${format.format(Math.round(value), unit)}`;
}

async function sendPush(db: dbClient, userId: string, payload: string) {
  const { VAPID_PUBLIC_KEY, VAPID_PRIVATE_KEY, VAPID_SUBJECT } = process.env;
  if (!VAPID_PUBLIC_KEY || !VAPID_PRIVATE_KEY || !VAPID_SUBJECT) return;

  const subscriptions = await pushSubscriptionRepo.getByUserId(db, userId);

  await Promise.all(
    subscriptions.map(async ({ endpoint, p256dh, auth }) => {
      try {
        // web-push only encrypts and signs; we send it behind the SSRF guard.
        const request = generateRequestDetails(
          { endpoint, keys: { p256dh, auth } },
          payload,
          {
            vapidDetails: {
              subject: VAPID_SUBJECT,
              publicKey: VAPID_PUBLIC_KEY,
              privateKey: VAPID_PRIVATE_KEY,
            },
            TTL: 24 * 60 * 60,
          },
        );
        const { status } = await postToPublicUrl(
          endpoint,
          request.headers,
          request.body,
        );
        if (status === 404 || status === 410)
          await pushSubscriptionRepo.remove(db, { userId, endpoint });
        else if (status < 200 || status >= 300)
          log.error({ userId, status }, "Push delivery failed");
      } catch (error) {
        log.error({ err: error, userId }, "Push delivery failed");
      }
    }),
  );
}

async function remind(db: dbClient, card: ClaimedCard, now: Date) {
  const { board, userIds } = await cardRepo.getReminderTargets(db, card);
  if (!board || !card.dueDate) return;

  const due = dueText(card.dueDate, now);
  const path = `/cards/${card.publicId}`;

  await Promise.allSettled(
    userIds.map(async (userId) => {
      // Membership is checked too: templates are open to any caller.
      if (
        !(await permissionRepo.getMemberWithRole(
          db,
          userId,
          board.workspaceId,
        )) ||
        !(await hasBoardAccess(db, userId, board))
      )
        return;

      const user = await userRepo.getById(db, userId);
      if (!user) return;
      const preferences = await userRepo.getNotificationPreferences(db, userId);

      const results = await Promise.allSettled([
        preferences?.pushNotifications
          ? sendPush(
              db,
              userId,
              JSON.stringify({
                title: card.title.slice(0, 200),
                body: `${due.charAt(0).toUpperCase()}${due.slice(1)} · ${board.name}`,
                url: path,
              }),
            )
          : undefined,
        preferences?.emailNotifications &&
        process.env.NEXT_PUBLIC_DISABLE_EMAIL?.toLowerCase() !== "true" &&
        process.env.SMTP_HOST &&
        process.env.EMAIL_FROM
          ? sendEmail(user.email, `Reminder: ${card.title}`, "DUE_REMINDER", {
              cardTitle: card.title,
              boardName: board.name,
              dueText: due,
              cardUrl: `${env("NEXT_PUBLIC_BASE_URL")}${path}`,
            })
          : undefined,
      ]);
      for (const result of results)
        if (result.status === "rejected")
          log.error({ err: result.reason, userId }, "Reminder failed");
    }),
  );
}

// Never throws, so the caller can fire and forget.
// shortcut: claimed before sending, so a crash or failed send is not retried;
// add an outbox if reminders must be guaranteed.
export async function sendDueReminders(
  db: dbClient,
  now = new Date(),
): Promise<void> {
  try {
    let due: ClaimedCard[];
    do {
      due = await cardRepo.claimDueReminders(db, now, BATCH_SIZE);
      await Promise.all(
        due.map((card) =>
          remind(db, card, now).catch((error: unknown) =>
            log.error(
              { err: error, cardPublicId: card.publicId },
              "Reminder failed",
            ),
          ),
        ),
      );
    } while (due.length === BATCH_SIZE);
  } catch (error) {
    log.error({ err: error }, "Failed to send due reminders");
  }
}
