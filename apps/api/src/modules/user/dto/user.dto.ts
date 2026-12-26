import { createZodDto } from "nestjs-zod";
import { z } from "zod";

import { PushEndpointSchema } from "../../webhook/dto/webhook.dto.js";

export const UserResponseSchema = z.object({
  id: z.string(),
  email: z.string(),
  name: z.string().nullable(),
  image: z.string().nullable(),
  hasPassword: z.boolean(),
  hasMagicLinkAccount: z.boolean(),
  apiKey: z.object({ prefix: z.string().nullable() }).nullable(),
});

export class UserResponseDto extends createZodDto(UserResponseSchema) {}

export const UpdateUserSchema = z.object({
  name: z.string().optional().describe("New display name."),
  image: z.string().optional().describe("New avatar image URL."),
});

export class UpdateUserDto extends createZodDto(UpdateUserSchema) {}

export const SetPasswordSchema = z.object({
  newPassword: z.string().min(8, "Password must be at least 8 characters"),
});

export class SetPasswordDto extends createZodDto(SetPasswordSchema) {}

export const SuccessResponseSchema = z.object({ success: z.boolean() });

export class SuccessResponseDto extends createZodDto(SuccessResponseSchema) {}

export const NotificationSettingsSchema = z.object({
  push: z.boolean(),
  email: z.boolean(),
  emailAvailable: z
    .boolean()
    .describe("Whether this instance can send e-mail."),
  vapidPublicKey: z
    .string()
    .nullable()
    .describe("Key to subscribe to web push. Null if push isn't configured."),
});

export class NotificationSettingsDto extends createZodDto(
  NotificationSettingsSchema,
) {}

export const UpdateNotificationSettingsSchema = z.object({
  push: z.boolean().optional().describe("Send reminders as push messages."),
  email: z.boolean().optional().describe("Send reminders by e-mail."),
});

export class UpdateNotificationSettingsDto extends createZodDto(
  UpdateNotificationSettingsSchema,
) {}

export const PushSubscriptionSchema = z.object({
  endpoint: PushEndpointSchema,
  keys: z.object({
    p256dh: z.string().min(1).max(512),
    auth: z.string().min(1).max(512),
  }),
});

export class PushSubscriptionDto extends createZodDto(PushSubscriptionSchema) {}

export const DeletePushSubscriptionSchema = z.object({
  endpoint: z.string().max(2048),
});

export class DeletePushSubscriptionDto extends createZodDto(
  DeletePushSubscriptionSchema,
) {}
