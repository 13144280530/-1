import { auth } from "@/lib/auth";
import { redeemCode } from "@/lib/entitlements";

export async function POST(request: Request) {
  const session = await auth.api.getSession({ headers: request.headers });
  if (!session) return Response.json({ message: "请先登录。" }, { status: 401 });

  let body: unknown;
  try {
    body = await request.json();
  } catch {
    return Response.json({ message: "提交内容无效。" }, { status: 400 });
  }

  const input = body as Record<string, unknown>;
  const code = typeof input.code === "string" ? input.code : "";
  const result = redeemCode(session.user.id, code);
  if (!result.ok) return Response.json({ message: result.message }, { status: 400 });

  return Response.json(result);
}
