import { auth, database } from "@/lib/auth";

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
  const name = typeof input.name === "string" ? input.name.trim() : "";
  if (!name || name.length > 40 || /[\u0000-\u001f\u007f]/.test(name)) {
    return Response.json({ message: "昵称需为 1–40 个字符，且不能包含换行或控制字符。" }, { status: 400 });
  }

  database.prepare('UPDATE "user" SET name = ?, updatedAt = ? WHERE id = ?').run(
    name,
    new Date().toISOString(),
    session.user.id,
  );
  return Response.json({ name });
}
