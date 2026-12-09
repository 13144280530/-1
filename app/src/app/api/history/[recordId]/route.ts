import { auth, database } from "@/lib/auth";
import { removeRecordMedia } from "@/lib/reference-media";

export async function DELETE(request: Request, context: { params: Promise<{ recordId: string }> }) {
  const session = await auth.api.getSession({ headers: request.headers });
  if (!session) return Response.json({ message: "请先登录。" }, { status: 401 });

  const { recordId } = await context.params;
  const result = database.prepare(
    "DELETE FROM creation_records WHERE id = ? AND userId = ?",
  ).run(recordId, session.user.id);
  if (result.changes === 0) return Response.json({ message: "未找到这条创作记录。" }, { status: 404 });
  await removeRecordMedia(recordId);
  return Response.json({ deleted: true });
}

export async function PATCH(request: Request, context: { params: Promise<{ recordId: string }> }) {
  const session = await auth.api.getSession({ headers: request.headers });
  if (!session) return Response.json({ message: "请先登录。" }, { status: 401 });

  let body: { isPublished?: unknown };
  try {
    body = await request.json() as { isPublished?: unknown };
  } catch {
    return Response.json({ message: "提交内容无效。" }, { status: 400 });
  }
  if (typeof body.isPublished !== "boolean") {
    return Response.json({ message: "请提供已发布状态。" }, { status: 400 });
  }

  const { recordId } = await context.params;
  const now = new Date().toISOString();
  const result = database.prepare(
    "UPDATE creation_records SET publishedAt = ?, updatedAt = ? WHERE id = ? AND userId = ?",
  ).run(body.isPublished ? now : null, now, recordId, session.user.id);
  if (result.changes === 0) return Response.json({ message: "未找到这条创作记录。" }, { status: 404 });
  return Response.json({ isPublished: body.isPublished, publishedAt: body.isPublished ? now : null });
}
