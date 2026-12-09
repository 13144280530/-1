import { auth } from "@/lib/auth";
import { createRedemptionCodes, isAdminUser } from "@/lib/entitlements";

export async function POST(request: Request) {
  const session = await auth.api.getSession({ headers: request.headers });
  if (!session) return Response.json({ message: "请先登录。" }, { status: 401 });
  if (!isAdminUser(session.user)) {
    return Response.json({ message: "仅管理员可以创建兑换码。" }, { status: 403 });
  }

  let body: unknown;
  try {
    body = await request.json();
  } catch {
    return Response.json({ message: "提交内容无效。" }, { status: 400 });
  }

  const input = body as Record<string, unknown>;
  const credits = Number(input.credits);
  const count = Number(input.count);
  if (!Number.isInteger(credits) || credits < 1 || credits > 1_000) {
    return Response.json({ message: "次数需为 1–1000 的整数。" }, { status: 400 });
  }
  if (!Number.isInteger(count) || count < 1 || count > 100) {
    return Response.json({ message: "数量需为 1–100 的整数。" }, { status: 400 });
  }

  const codes = createRedemptionCodes(credits, count);
  return Response.json({ credits, count, codes });
}
