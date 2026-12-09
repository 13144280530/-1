import { auth, database } from "@/lib/auth";
import { detectImageType, findAvatar, removeAvatarFiles, saveAvatar } from "@/lib/avatars";

const maxBytes = 2 * 1024 * 1024;

export async function GET(request: Request) {
  const session = await auth.api.getSession({ headers: request.headers });
  if (!session) return new Response("请先登录。", { status: 401 });

  const avatar = await findAvatar(session.user.id);
  if (!avatar) return new Response("没有头像。", { status: 404 });

  return new Response(new Uint8Array(avatar.data), {
    headers: {
      "Content-Type": avatar.contentType,
      "Cache-Control": "private, max-age=31536000, immutable",
    },
  });
}

export async function POST(request: Request) {
  const session = await auth.api.getSession({ headers: request.headers });
  if (!session) return Response.json({ message: "请先登录。" }, { status: 401 });

  const form = await request.formData().catch(() => null);
  const file = form?.get("avatar");
  if (!(file instanceof File) || file.size === 0) {
    return Response.json({ message: "请选择一张图片。" }, { status: 400 });
  }
  if (file.size > maxBytes) {
    return Response.json({ message: "头像不能超过 2MB。" }, { status: 413 });
  }

  const bytes = Buffer.from(await file.arrayBuffer());
  const extension = detectImageType(bytes);
  if (!extension) {
    return Response.json({ message: "仅支持 JPG、PNG 或 WebP 图片。" }, { status: 415 });
  }

  await saveAvatar(session.user.id, bytes, extension);
  const image = `/api/account/avatar?v=${Date.now()}`;
  database.prepare('UPDATE "user" SET image = ?, updatedAt = ? WHERE id = ?').run(
    image,
    new Date().toISOString(),
    session.user.id,
  );
  return Response.json({ image });
}

export async function DELETE(request: Request) {
  const session = await auth.api.getSession({ headers: request.headers });
  if (!session) return Response.json({ message: "请先登录。" }, { status: 401 });

  await removeAvatarFiles(session.user.id);
  database.prepare('UPDATE "user" SET image = NULL, updatedAt = ? WHERE id = ?').run(
    new Date().toISOString(),
    session.user.id,
  );
  return Response.json({ image: null });
}
