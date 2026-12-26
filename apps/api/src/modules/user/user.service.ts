import type { Readable } from "node:stream";
import {
  BadRequestException,
  Injectable,
  InternalServerErrorException,
  PayloadTooLargeException,
} from "@nestjs/common";

import * as pushSubscriptionRepo from "@kan/db/repository/pushSubscription.repo";
import * as userRepo from "@kan/db/repository/user.repo";
import { generateAvatarUrl, uploadObject } from "@kan/shared/utils";

import { assertFound } from "../../common/assert-found.util.js";
import { db, setUserPassword } from "../../common/session.util.js";

const AVATAR_CONTENT_TYPES = ["image/jpeg", "image/png", "image/webp"];

@Injectable()
export class UserService {
  async getUser(input: { userId: string }) {
    const user = await assertFound(
      userRepo.getById(db, input.userId),
      `User not found`,
    );
    const apiKey = user.apiKeys[0];

    return {
      id: user.id,
      email: user.email,
      name: user.name,
      image: await generateAvatarUrl(user.image),
      hasPassword: user.hasPassword,
      hasMagicLinkAccount: user.hasMagicLinkAccount,
      apiKey: apiKey ? { prefix: apiKey.prefix } : null,
    };
  }

  async update(input: { userId: string; name?: string; image?: string }) {
    await assertFound(
      userRepo.update(db, input.userId, {
        name: input.name,
        image: input.image,
      }),
      `User not found`,
    );

    return this.getUser(input);
  }

  async getNotificationSettings(input: { userId: string }) {
    const user = await assertFound(
      userRepo.getNotificationPreferences(db, input.userId),
      `User not found`,
    );
    const { VAPID_PUBLIC_KEY, VAPID_PRIVATE_KEY, VAPID_SUBJECT } = process.env;

    return {
      push: user.pushNotifications,
      email: user.emailNotifications,
      emailAvailable: Boolean(
        process.env.SMTP_HOST &&
        process.env.EMAIL_FROM &&
        process.env.NEXT_PUBLIC_DISABLE_EMAIL?.toLowerCase() !== "true",
      ),
      vapidPublicKey:
        VAPID_PUBLIC_KEY && VAPID_PRIVATE_KEY && VAPID_SUBJECT
          ? VAPID_PUBLIC_KEY
          : null,
    };
  }

  async updateNotificationSettings(input: {
    userId: string;
    push?: boolean;
    email?: boolean;
  }) {
    // Drizzle refuses an update with nothing to set.
    if (input.push !== undefined || input.email !== undefined)
      await userRepo.update(db, input.userId, {
        pushNotifications: input.push,
        emailNotifications: input.email,
      });

    return this.getNotificationSettings(input);
  }

  async createPushSubscription(input: {
    userId: string;
    endpoint: string;
    keys: { p256dh: string; auth: string };
  }) {
    await pushSubscriptionRepo.upsert(db, {
      userId: input.userId,
      endpoint: input.endpoint,
      ...input.keys,
    });
  }

  async deletePushSubscription(input: { userId: string; endpoint: string }) {
    await pushSubscriptionRepo.remove(db, input);
  }

  async setPassword(input: {
    userId: string;
    newPassword: string;
    headers: Headers;
  }) {
    const user = await assertFound(
      userRepo.getById(db, input.userId),
      `User not found`,
    );

    if (user.hasPassword)
      throw new BadRequestException(
        `Password already set; use change password instead`,
      );

    try {
      await setUserPassword(input.headers, input.newPassword);
    } catch {
      throw new InternalServerErrorException("Failed to set password");
    }

    return { success: true };
  }

  async uploadAvatar(input: {
    userId: string;
    body: Readable;
    filename: string;
    contentType: string;
    maxBytes: number;
  }) {
    if (!AVATAR_CONTENT_TYPES.includes(input.contentType))
      throw new BadRequestException("Invalid content type");

    const bucket = process.env.NEXT_PUBLIC_AVATAR_BUCKET_NAME;
    if (!bucket)
      throw new InternalServerErrorException("Avatar bucket not configured");

    const chunks: Buffer[] = [];
    let size = 0;
    for await (const chunk of input.body as AsyncIterable<Buffer>) {
      size += chunk.length;
      if (size > input.maxBytes)
        throw new PayloadTooLargeException("File too large");
      chunks.push(chunk);
    }

    const filename = input.filename
      .replace(/[^a-zA-Z0-9._-]/g, "_")
      .substring(0, 200);
    const key = `${input.userId}/${filename}`;

    await uploadObject(
      bucket,
      key,
      Buffer.concat(chunks),
      input.contentType,
      size,
    );
    await userRepo.update(db, input.userId, { image: key });

    return { success: true };
  }
}
