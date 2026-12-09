import { auth, database } from "@/lib/auth";
import { findReferenceMedia, removeReferenceMediaFile } from "@/lib/reference-media";
import type { CreationReference } from "@/lib/references";

export async function GET(
  request: Request,
  context: { params: Promise<{ recordId: string; referenceId: string }> },
) {
  const session = await auth.api.getSession({ headers: request.headers });
  if (!session) return new Response("请先登录。", { status: 401 });

  const { recordId, referenceId } = await context.params;
  const record = database.prepare(
    "SELECT referencesJson FROM creation_records WHERE id = ? AND userId = ?",
  ).get(recordId, session.user.id) as { referencesJson: string } | undefined;
  if (!record) return new Response("未找到媒体。", { status: 404 });

  let references: CreationReference[];
  try {
    references = JSON.parse(record.referencesJson) as CreationReference[];
  } catch {
    return new Response("未找到媒体。", { status: 404 });
  }

  const reference = Array.isArray(references)
    ? references.find((item) => item.id === referenceId)
    : undefined;
  if (!reference || !reference.mediaExpiresAt) {
    return new Response("未找到媒体。", { status: 404 });
  }

  if (new Date(reference.mediaExpiresAt).getTime() <= Date.now()) {
    await removeReferenceMediaFile(recordId, referenceId);
    return new Response("媒体已过期。", { status: 404 });
  }

  const media = await findReferenceMedia(recordId, referenceId);
  if (!media) return new Response("未找到媒体。", { status: 404 });

  return new Response(new Uint8Array(media.data), {
    headers: {
      "Content-Type": media.contentType,
      "Cache-Control": "private, no-store",
    },
  });
}
