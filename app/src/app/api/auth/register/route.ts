import { auth, database } from "@/lib/auth";
import { authRateLimited } from "@/lib/auth-rate-limit";
import { normalizePhone } from "@/lib/phone";

const genericResponse = {
  message: "如果信息有效且邮箱尚未注册，请查收验证邮件。验证完成后即可用手机号和密码登录。",
};

function normalizeEmail(value: unknown) {
  if (typeof value !== "string") return null;
  const email = value.trim().toLowerCase();
  return /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email) ? email : null;
}

export async function POST(request: Request) {
  if (authRateLimited(request, "register")) {
    return Response.json({ message: "请求过于频繁，请稍后再试。" }, { status: 429 });
  }

  let body: unknown;
  try {
    body = await request.json();
  } catch {
    return Response.json({ message: "提交内容无效。" }, { status: 400 });
  }
  const input = body as Record<string, unknown>;
  const phoneNumber = typeof input.phoneNumber === "string" ? normalizePhone(input.phoneNumber) : null;
  const email = normalizeEmail(input.email);
  const password = typeof input.password === "string" ? input.password : "";
  if (!phoneNumber || !email || password.length < 8 || password.length > 128) {
    return Response.json({ message: "请检查手机号、邮箱和密码（8–128 个字符）。" }, { status: 400 });
  }

  const existingEmail = database.prepare(
    'SELECT id, emailVerified FROM "user" WHERE lower(email) = ?',
  ).get(email) as { id: string; emailVerified: number } | undefined;
  if (existingEmail) {
    const pending = database.prepare(
      "SELECT phoneNumber FROM pending_phone_registration WHERE userId = ?",
    ).get(existingEmail.id) as { phoneNumber: string } | undefined;
    if (!existingEmail.emailVerified && pending?.phoneNumber === phoneNumber) {
      try {
        database.prepare("UPDATE pending_phone_registration SET expiresAt = ? WHERE userId = ?").run(
          new Date(Date.now() + 24 * 60 * 60 * 1000).toISOString(),
          existingEmail.id,
        );
        await auth.api.sendVerificationEmail({
          body: { email, callbackURL: `${process.env.BETTER_AUTH_URL ?? "http://localhost:3000"}/login?verified=1` },
          headers: request.headers,
        });
      } catch {
        return Response.json({ message: "邮件暂时无法发送，请检查邮件服务配置后重试。" }, { status: 503 });
      }
    }
    return Response.json(genericResponse, { status: 202 });
  }

  const phoneInUse = database.prepare(
    'SELECT 1 AS found FROM "user" WHERE phoneNumber = ? UNION SELECT 1 AS found FROM pending_phone_registration WHERE phoneNumber = ? LIMIT 1',
  ).get(phoneNumber, phoneNumber);
  if (phoneInUse) return Response.json({ message: "该手机号已注册，请直接登录或找回密码。" }, { status: 409 });

  const expiresAt = new Date(Date.now() + 24 * 60 * 60 * 1000).toISOString();
  database.prepare("DELETE FROM pending_phone_registration WHERE expiresAt <= ?").run(new Date().toISOString());
  try {
    database.prepare(
      "INSERT INTO pending_phone_registration (email, phoneNumber, expiresAt, createdAt) VALUES (?, ?, ?, ?)",
    ).run(email, phoneNumber, expiresAt, new Date().toISOString());

    const result = await auth.api.signUpEmail({
      body: {
        name: phoneNumber,
        email,
        password,
        callbackURL: `${process.env.BETTER_AUTH_URL ?? "http://localhost:3000"}/login?verified=1`,
      },
      headers: request.headers,
    });
    const userId = result?.user?.id;
    if (!userId) {
      database.prepare("DELETE FROM pending_phone_registration WHERE email = ?").run(email);
      return Response.json(genericResponse, { status: 202 });
    }

    const user = database.prepare('SELECT email FROM "user" WHERE id = ?').get(userId) as { email: string } | undefined;
    if (!user || user.email.toLowerCase() !== email) {
      database.prepare("DELETE FROM pending_phone_registration WHERE email = ?").run(email);
      return Response.json(genericResponse, { status: 202 });
    }
    database.prepare("UPDATE pending_phone_registration SET userId = ? WHERE email = ?").run(userId, email);

    await auth.api.sendVerificationEmail({
      body: { email, callbackURL: `${process.env.BETTER_AUTH_URL ?? "http://localhost:3000"}/login?verified=1` },
      headers: request.headers,
    });
    return Response.json(genericResponse, { status: 202 });
  } catch (error) {
    // Keep a created account's pending phone mapping so the verification email
    // can be resent once SMTP has been configured; remove only unattached rows.
    database.prepare("DELETE FROM pending_phone_registration WHERE email = ? AND userId IS NULL").run(email);
    const message = error instanceof Error ? error.message : "注册暂时失败，请稍后重试。";
    const status = message.toLowerCase().includes("email") || message.includes("已注册") ? 409 : 503;
    return Response.json({ message: status === 409 ? "邮箱或手机号已注册，请登录或重新找回密码。" : "注册暂时不可用，请检查邮件服务配置后重试。" }, { status });
  }
}
