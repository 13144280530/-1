import { betterAuth } from "better-auth";
import Database from "better-sqlite3";
import { phoneNumber } from "better-auth/plugins";
import { mkdirSync } from "node:fs";
import { dirname } from "node:path";
import { sendAuthEmail } from "@/lib/auth-email";

const databasePath = process.env.AUTH_DATABASE_PATH ?? "./data/auth.sqlite";
mkdirSync(dirname(databasePath), { recursive: true });
export const database = new Database(databasePath);
database.pragma("journal_mode = WAL");
database.pragma("foreign_keys = ON");

const authSecret = process.env.BETTER_AUTH_SECRET ??
  (process.env.NODE_ENV === "production" ? "" : "local-development-secret-change-before-deploy-123456");
if (!authSecret) throw new Error("生产环境必须设置 BETTER_AUTH_SECRET。");

export const auth = betterAuth({
  appName: "灵感工坊",
  baseURL: process.env.BETTER_AUTH_URL ?? "http://localhost:3000",
  secret: authSecret,
  database,
  emailAndPassword: {
    enabled: true,
    // Password credentials are shared by the phone sign-in endpoint. Email endpoints
    // are disabled below; the registered email is only a verified recovery address.
    requireEmailVerification: true,
    autoSignIn: false,
    sendResetPassword: async ({ user, url }) => {
      await sendAuthEmail({
        to: user.email,
        subject: "重置灵感工坊密码",
        text: `请打开以下链接重置密码：${url}`,
      });
    },
    revokeSessionsOnPasswordReset: true,
  },
  emailVerification: {
    sendOnSignUp: false,
    autoSignInAfterVerification: false,
    sendVerificationEmail: async ({ user, url }) => {
      await sendAuthEmail({
        to: user.email,
        subject: "验证你的灵感工坊邮箱",
        text: `请打开以下链接验证邮箱。该邮箱仅用于找回密码，不可用于登录：${url}`,
      });
    },
    afterEmailVerification: async (user) => {
      const now = new Date().toISOString();
      const activatePhone = database.transaction(() => {
        const pending = database.prepare(
          "SELECT phoneNumber FROM pending_phone_registration WHERE userId = ? AND expiresAt > ?",
        ).get(user.id, now) as { phoneNumber: string } | undefined;
        if (!pending) return;
        database.prepare(
          'UPDATE "user" SET phoneNumber = ?, phoneNumberVerified = 0 WHERE id = ?',
        ).run(pending.phoneNumber, user.id);
        database.prepare("DELETE FROM pending_phone_registration WHERE userId = ?").run(user.id);
      });
      activatePhone();
    },
  },
  account: { accountLinking: { enabled: false } },
  user: {
    changeEmail: {
      enabled: true,
    },
  },
  // Expose only phone + password for sign-in. Email remains available for
  // verification and password recovery, not as an alternative login identity.
  disabledPaths: [
    "/sign-in/email",
    "/sign-up/email",
    "/send-verification-email",
    "/request-password-reset",
    "/phone-number/send-otp",
    "/phone-number/verify",
    "/phone-number/update",
    "/phone-number/request-password-reset",
    "/phone-number/reset-password",
  ],
  plugins: [
    phoneNumber({
      requireVerification: false,
      // OTP-based sign-in and verification routes are disabled. Phone + password
      // does not send SMS; recovery is handled through the verified email address.
      sendOTP: async () => {
        throw new Error("当前只支持手机号与密码登录，不提供短信验证码登录。");
      },
    }),
  ],
});

export const authAvailability = {
  phonePassword: true,
  emailRecovery: Boolean(
    process.env.SMTP_HOST &&
      process.env.SMTP_USER &&
      process.env.SMTP_PASSWORD &&
      process.env.AUTH_EMAIL_FROM,
  ),
  emailLogin: false,
  wechatLogin: false,
  smsLogin: false,
};
