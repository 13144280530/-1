import { auth, database } from "@/lib/auth";
import { authRateLimited } from "@/lib/auth-rate-limit";

export async function POST(request: Request) {
  if (authRateLimited(request, "resend-verification", 3)) {
    return Response.json({ message: "请求过于频繁，请稍后再试。" }, { status: 429 });
  }
  let email = "";
  try {
    const body = await request.json() as { email?: unknown };
    email = typeof body.email === "string" ? body.email.trim().toLowerCase() : "";
  } catch {
    return Response.json({ message: "如果该邮箱对应未验证账号，验证邮件会发送到该邮箱。" });
  }

  if (/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) {
    const row = database.prepare(
      'SELECT id, emailVerified FROM "user" WHERE lower(email) = ?',
    ).get(email) as { id: string; emailVerified: number } | undefined;
    const pending = row && database.prepare(
      "SELECT 1 FROM pending_phone_registration WHERE userId = ?",
    ).get(row.id);
    if (row && !row.emailVerified && pending) {
      try {
        database.prepare("UPDATE pending_phone_registration SET expiresAt = ? WHERE userId = ?").run(
          new Date(Date.now() + 24 * 60 * 60 * 1000).toISOString(),
          row.id,
        );
        await auth.api.sendVerificationEmail({
          body: { email, callbackURL: `${process.env.BETTER_AUTH_URL ?? "http://localhost:3000"}/login?verified=1` },
          headers: request.headers,
        });
      } catch {
        return Response.json({ message: "邮件暂时无法发送，请稍后重试。" }, { status: 503 });
      }
    }
  }
  return Response.json({ message: "如果该邮箱对应未验证账号，验证邮件会发送到该邮箱。" });
}
