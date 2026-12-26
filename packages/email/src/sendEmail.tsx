import nodemailer from "nodemailer";
import { render } from "react-email";

import { createLogger } from "@kan/logger";

import DueReminderTemplate from "./templates/due-reminder";
import JoinWorkspaceTemplate from "./templates/join-workspace";
import MagicLinkTemplate from "./templates/magic-link";
import MentionTemplate from "./templates/mention";
import ResetPasswordTemplate from "./templates/reset-password";
import SignInCodeTemplate from "./templates/sign-in-code";

const log = createLogger("email");

type Templates =
  | "MAGIC_LINK"
  | "SIGN_IN_CODE"
  | "JOIN_WORKSPACE"
  | "RESET_PASSWORD"
  | "MENTION"
  | "DUE_REMINDER";

// eslint-disable-next-line @typescript-eslint/no-explicit-any -- each template takes different props
const emailTemplates: Record<Templates, React.ComponentType<any>> = {
  MAGIC_LINK: MagicLinkTemplate,
  SIGN_IN_CODE: SignInCodeTemplate,
  JOIN_WORKSPACE: JoinWorkspaceTemplate,
  RESET_PASSWORD: ResetPasswordTemplate,
  MENTION: MentionTemplate,
  DUE_REMINDER: DueReminderTemplate,
};

const smtpOptions = {
  host: process.env.SMTP_HOST,
  port: Number(process.env.SMTP_PORT),
  secure:
    process.env.SMTP_SECURE === undefined
      ? true
      : process.env.SMTP_SECURE.toLowerCase() === "true",
  tls: {
    rejectUnauthorized:
      process.env.SMTP_REJECT_UNAUTHORIZED === undefined
        ? true
        : process.env.SMTP_REJECT_UNAUTHORIZED.toLowerCase() === "true",
  },
  ...(process.env.SMTP_USER &&
    process.env.SMTP_PASSWORD && {
      auth: {
        user: process.env.SMTP_USER,
        pass: process.env.SMTP_PASSWORD,
      },
    }),
};

const transporter = nodemailer.createTransport(smtpOptions);

// Reminders are sent from a background loop, which a hanging server must not stall.
const reminderTransporter = nodemailer.createTransport({
  ...smtpOptions,
  connectionTimeout: 10_000,
  greetingTimeout: 10_000,
  socketTimeout: 20_000,
});

export const sendEmail = async (
  to: string,
  subject: string,
  template: Templates,
  data: Record<string, string>,
) => {
  log.info({ to, subject, template }, "Sending email");
  try {
    const EmailTemplate = emailTemplates[template];

    const html = await render(<EmailTemplate {...data} />, { pretty: true });

    const options = {
      from: process.env.EMAIL_FROM,
      to,
      subject,
      html,
    };

    const response = await (
      template === "DUE_REMINDER" ? reminderTransporter : transporter
    ).sendMail(options);

    if (!response.accepted.length) {
      throw new Error(`Failed to send email: ${response.response}`);
    }

    log.info(
      { to, subject, template, messageId: response.messageId },
      "Email sent",
    );
    return response;
  } catch (error) {
    log.error(
      { err: error, to, from: process.env.EMAIL_FROM, subject, template },
      "Email sending failed",
    );
    throw error;
  }
};
