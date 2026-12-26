import type { Request } from "express";
import { Body, Delete, Get, Patch, Post, Req } from "@nestjs/common";
import { ApiExtension, ApiOperation } from "@nestjs/swagger";
import { ZodResponse } from "nestjs-zod";

import type { AuthenticatedRequest } from "../../common/interfaces/request.interface.js";
import type { User } from "../../common/interfaces/user.interface.js";
import { AuthenticatedController } from "../../common/decorators/authenticated-controller.decorator.js";
import { CurrentUser } from "../../common/decorators/current-user.decorator.js";
import { NoContent } from "../../common/decorators/no-content.decorator.js";
import {
  ApiRawUpload,
  readUploadHeaders,
} from "../../common/raw-upload.util.js";
import { headersFromRaw } from "../../common/session.util.js";
import {
  DeletePushSubscriptionDto,
  NotificationSettingsDto,
  PushSubscriptionDto,
  SetPasswordDto,
  UpdateNotificationSettingsDto,
  UpdateUserDto,
  UserResponseDto,
} from "./dto/user.dto.js";
import { UserService } from "./user.service.js";

const maxAvatarBytes = () =>
  Number.parseInt(process.env.S3_AVATAR_UPLOAD_LIMIT ?? "2097152", 10);

@AuthenticatedController("Users", "users")
export class UserController {
  constructor(private readonly userService: UserService) {}

  @Get("me")
  @ApiOperation({ operationId: "getUser", summary: "Get the current user" })
  @ZodResponse({ status: 200, type: UserResponseDto })
  async getUser(@CurrentUser() user: User): Promise<UserResponseDto> {
    return this.userService.getUser({ userId: user.id });
  }

  @Patch("me")
  @ApiOperation({
    operationId: "updateUser",
    summary: "Update the current user",
  })
  @ZodResponse({ status: 200, type: UserResponseDto })
  async update(
    @CurrentUser() user: User,
    @Body() input: UpdateUserDto,
  ): Promise<UserResponseDto> {
    return this.userService.update({
      userId: user.id,
      name: input.name,
      image: input.image,
    });
  }

  @ApiExtension("x-internal", true)
  @Get("me/notifications")
  @ApiOperation({
    operationId: "getNotificationSettings",
    summary: "Get the current user's notification settings",
  })
  @ZodResponse({ status: 200, type: NotificationSettingsDto })
  async getNotificationSettings(@CurrentUser() user: User) {
    return this.userService.getNotificationSettings({ userId: user.id });
  }

  @ApiExtension("x-internal", true)
  @Patch("me/notifications")
  @ApiOperation({
    operationId: "updateNotificationSettings",
    summary: "Update the current user's notification settings",
  })
  @ZodResponse({ status: 200, type: NotificationSettingsDto })
  async updateNotificationSettings(
    @CurrentUser() user: User,
    @Body() input: UpdateNotificationSettingsDto,
  ) {
    return this.userService.updateNotificationSettings({
      userId: user.id,
      push: input.push,
      email: input.email,
    });
  }

  @ApiExtension("x-internal", true)
  @Post("me/push-subscriptions")
  @ApiOperation({
    operationId: "createPushSubscription",
    summary: "Register this browser for push notifications",
  })
  @NoContent()
  async createPushSubscription(
    @CurrentUser() user: User,
    @Body() input: PushSubscriptionDto,
  ): Promise<void> {
    await this.userService.createPushSubscription({
      userId: user.id,
      ...input,
    });
  }

  @ApiExtension("x-internal", true)
  @Delete("me/push-subscriptions")
  @ApiOperation({
    operationId: "deletePushSubscription",
    summary: "Unregister a browser from push notifications",
  })
  @NoContent()
  async deletePushSubscription(
    @CurrentUser() user: User,
    @Body() input: DeletePushSubscriptionDto,
  ): Promise<void> {
    await this.userService.deletePushSubscription({
      userId: user.id,
      endpoint: input.endpoint,
    });
  }

  @ApiExtension("x-internal", true)
  @Post("me/password")
  @ApiOperation({
    operationId: "setPassword",
    summary: "Set a password for a user who has none yet",
  })
  @NoContent()
  async setPassword(
    @CurrentUser() user: User,
    @Body() input: SetPasswordDto,
    @Req() req: AuthenticatedRequest,
  ): Promise<void> {
    await this.userService.setPassword({
      userId: user.id,
      newPassword: input.newPassword,
      headers: headersFromRaw(req.headers),
    });
  }

  @ApiExtension("x-internal", true)
  @Post("me/avatar")
  @ApiOperation({
    operationId: "uploadAvatar",
    summary: "Upload a new profile image for the current user",
  })
  @ApiRawUpload()
  @NoContent()
  async uploadAvatar(
    @CurrentUser() user: User,
    @Req() req: Request,
  ): Promise<void> {
    const maxBytes = maxAvatarBytes();
    const { filename, contentType } = readUploadHeaders(req, maxBytes);
    await this.userService.uploadAvatar({
      userId: user.id,
      body: req,
      filename,
      contentType,
      maxBytes,
    });
  }
}
