import { auth, database } from "@/lib/auth";
import { removeRecordMedia } from "@/lib/reference-media";

export async function POST(request: Request) {
  const session = await auth.api.getSession({ headers: request.headers });
  if (!session) return Response.json({ message: "请先登录。" }, { status: 401 });

  let input: { password?: unknown; confirmation?: unknown };
  try {
    input = await request.json() as { password?: unknown; confirmation?: unknown };
  } catch {
    return Response.json({ message: "提交内容无效。" }, { status: 400 });
  }
  if (input.confirmation !== "注销" || typeof input.password !== "string") {
    return Response.json({ message: "请输入当前密码，并输入“注销”确认。" }, { status: 400 });
  }

  const credential = database.prepare(
    "SELECT password FROM account WHERE userId = ? AND providerId = ? AND password IS NOT NULL LIMIT 1",
  ).get(session.user.id, "credential") as { password: string } | undefined;
  if (!credential) return Response.json({ message: "未找到账号密码凭据。" }, { status: 400 });
  const context = await auth.$context;
  const validPassword = await context.password.verify({ hash: credential.password, password: input.password });
  if (!validPassword) return Response.json({ message: "密码不正确，账号未注销。" }, { status: 401 });

  const signedOut = await auth.api.signOut({ headers: request.headers, returnHeaders: true });
  const recordIds = database.prepare(
    "SELECT id FROM creation_records WHERE userId = ?",
  ).all(session.user.id) as { id: string }[];
  const removeUserData = database.transaction(() => {
    database.prepare("DELETE FROM creation_records WHERE userId = ?").run(session.user.id);
    database.prepare("DELETE FROM pending_phone_registration WHERE userId = ? OR email = ?").run(session.user.id, session.user.email);
    database.prepare("DELETE FROM verification WHERE identifier = ? OR value = ?").run(session.user.email, session.user.id);
  });
  removeUserData();
  await context.internalAdapter.deleteUser(session.user.id);
  for (const record of recordIds) await removeRecordMedia(record.id);

  const responseHeaders = new Headers({ "Content-Type": "application/json" });
  const cookies = signedOut.headers.getSetCookie?.() ?? [];
  for (const cookie of cookies) responseHeaders.append("Set-Cookie", cookie);
  return new Response(JSON.stringify({ deleted: true, message: "账号及个人数据已删除。" }), {
    status: 200,
    headers: responseHeaders,
  });
}
