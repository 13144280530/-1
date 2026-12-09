import { auth, database } from "@/lib/auth";
import { authRateLimited } from "@/lib/auth-rate-limit";

const genericMessage = "如果该邮箱对应已验证账号，密码重置链接会发送到该邮箱。";

export async function POST(request: Request) {
  if (authRateLimited(request, "password-recovery", 5)) {
    return Response.json({ message: "请求过于频繁，请稍后再试。" }, { status: 429 });
  }
  let email = "";
  try {
    const body = await request.json() as { email?: unknown };
    email = typeof body.email === "string" ? body.email.trim().toLowerCase() : "";
  } catch {
    return Response.json({ message: "请提供有效邮箱地址。" }, { status: 400 });
  }
  if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) {
    return Response.json({ message: "请提供有效邮箱地址。" }, { status: 400 });
  }

  const user = database.prepare(
    'SELECT emailVerified FROM "user" WHERE lower(email) = ?',
  ).get(email) as { emailVerified: number } | undefined;
  if (user?.emailVerified) {
    try {
      await auth.api.requestPasswordReset({
        body: {
          email,
          redirectTo: `${process.env.BETTER_AUTH_URL ?? "http://localhost:3000"}/reset-password`,
        },
        headers: request.headers,
      });
    } catch {
      return Response.json({ message: "邮件暂时无法发送，请稍后重试。" }, { status: 503 });
    }
  }
  return Response.json({ message: genericMessage });
}
