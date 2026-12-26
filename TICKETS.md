# Due date reminders (push + e-mail)

Order: T1 first, then T2 and T3 in parallel, then T4.

## Design (fixed, do not renegotiate)
- One reminder per card: `card.reminderMinutes` (int, nullable, minutes before `dueDate`; null = none) and `card.reminderSentAt` (timestamp, nullable).
- Changing `dueDate` or `reminderMinutes` resets `reminderSentAt` to null.
- User preferences: `user.pushNotifications` and `user.emailNotifications`, booleans, default false.
- Table `push_subscription` (userId FK cascade, endpoint unique, p256dh, auth, createdAt).
- Recipients: the card's assigned members; if none, the card creator. Only users who still have access to the board.
- Config: env `VAPID_PUBLIC_KEY`, `VAPID_PRIVATE_KEY`, `VAPID_SUBJECT`. Without them push is off and nothing crashes. E-mail uses the existing SMTP setup.
- The public VAPID key reaches the browser through the API, not through a NEXT_PUBLIC var.

## T1 - Database and API
- Drizzle schema + generated migration (existing tooling, include meta snapshot/journal).
- `reminderMinutes` accepted on card create and update (0..40320 or null) and returned on card/board reads where `dueDate` is returned. MCP tools for card create/update get it too.
- `GET/PATCH /v1/users/me/notifications` -> `{ push, email, emailAvailable, vapidPublicKey | null }`.
- `POST/DELETE /v1/users/me/push-subscriptions`. Endpoint must be a public https URL (reuse `webhookUrlSchema`).
- Regenerate the api client (and openapi if checked in).
- Done when: typecheck + tests pass.

## T2 - Reminder worker
- Runs inside apps/api, every 60 s.
- Atomically claims due reminders (`UPDATE ... SET reminderSentAt ... RETURNING`), so two ticks or replicas never send twice.
- Skips deleted/archived cards, lists and boards. Skips reminders whose dueDate is more than 24 h in the past.
- Sends web push (`web-push`) and/or e-mail per recipient preference. Drops subscriptions that answer 404/410. One failure never blocks the others.
- `node apps/api/build.mjs` must still succeed (image has no node_modules).
- docker-compose.yml and .env.example pass the three VAPID vars through.
- Done when: unit tests cover claim window, no double send, recipient choice, dead subscription cleanup.

## T3 - Frontend
- Due date gets an optional time (native `<input type="time">`), in the card view, board due date modal and new card form.
- Reminder select next to it: none, at due time, 5 min, 10 min, 30 min, 1 h, 2 h, 1 day, 2 days, 1 week.
- Settings -> Account: "Notifications" rows with a push toggle and an e-mail toggle (both off by default). Push toggle asks browser permission, subscribes this device, and stores the subscription. Explain the unsupported/denied cases (iOS needs the PWA on the home screen).
- After login, if push is supported, permission is still `default` and the user has not dismissed it: show a small prompt with an "enable" button (permission needs a user gesture). Remember dismissal.
- `public/sw.js`: show the notification, open the card on click.
- New strings go through lingui like the rest, including nl translations.

## T4 - Verification (local)
- Full typecheck, lint, tests, web and api build.
- Migrate an existing upstream database forward (no data loss).
- Real run: Postgres + app, browser test of settings, date/time/reminder, and a worker tick that reaches a fake push endpoint.
- Independent review of the diff.
