import { randomUUID } from "node:crypto";
import { auth, database } from "@/lib/auth";
import { removeRecordMedia } from "@/lib/reference-media";

type HistoryRow = {
  id: string;
  title: string;
  originalIdea: string;
  clarificationsJson: string;
  confirmedSummary: string;
  platform: string;
  format: string;
  anglesJson: string;
  referencesJson: string;
  publishedAt: string | null;
  createdAt: string;
  updatedAt: string;
};

function present(row: HistoryRow) {
  return {
    id: row.id,
    title: row.title,
    originalIdea: row.originalIdea,
    clarifications: JSON.parse(row.clarificationsJson),
    confirmedSummary: row.confirmedSummary,
    platform: row.platform,
    format: row.format,
    angles: JSON.parse(row.anglesJson),
    references: JSON.parse(row.referencesJson),
    isPublished: Boolean(row.publishedAt),
    publishedAt: row.publishedAt,
    createdAt: row.createdAt,
    updatedAt: row.updatedAt,
  };
}

export async function GET(request: Request) {
  const session = await auth.api.getSession({ headers: request.headers });
  if (!session) return Response.json({ message: "请先登录。" }, { status: 401 });

  const query = new URL(request.url).searchParams.get("q")?.trim().toLowerCase() ?? "";
  const rows = database.prepare(
    `SELECT id, title, originalIdea, clarificationsJson, confirmedSummary,
      platform, format, anglesJson, referencesJson, publishedAt, createdAt, updatedAt
     FROM creation_records
     WHERE userId = ? AND (? = '' OR instr(searchText, ?) > 0)
     ORDER BY createdAt DESC
     LIMIT 100`,
  ).all(session.user.id, query, query) as HistoryRow[];

  return Response.json({ records: rows.map(present) });
}

export async function POST(request: Request) {
  const session = await auth.api.getSession({ headers: request.headers });
  if (!session) return Response.json({ message: "请先登录。" }, { status: 401 });

  let input: Record<string, unknown>;
  try {
    input = await request.json() as Record<string, unknown>;
  } catch {
    return Response.json({ message: "提交内容无效。" }, { status: 400 });
  }

  const originalIdea = typeof input.originalIdea === "string" ? input.originalIdea.trim() : "";
  const confirmedSummary = typeof input.confirmedSummary === "string" ? input.confirmedSummary.trim() : "";
  const platform = typeof input.platform === "string" ? input.platform.trim() : "";
  const format = typeof input.format === "string" ? input.format.trim() : "";
  const clarifications = Array.isArray(input.clarifications) ? input.clarifications : [];
  const angles = Array.isArray(input.angles) ? input.angles : [];
  const references = Array.isArray(input.references) ? input.references : [];

  if (!originalIdea || originalIdea.length > 5_000 || !confirmedSummary || confirmedSummary.length > 20_000 ||
      !platform || platform.length > 40 || !format || format.length > 40 || angles.length !== 3 ||
      clarifications.length > 50 || references.length > 100) {
    return Response.json({ message: "创作记录格式无效，方案需包含三个创作角度。" }, { status: 400 });
  }

  const content = JSON.stringify({ originalIdea, clarifications, confirmedSummary, platform, format, angles, references });
  if (content.length > 1_000_000) return Response.json({ message: "创作记录内容过大。" }, { status: 413 });

  const id = randomUUID();
  const now = new Date().toISOString();
  const title = typeof input.title === "string" && input.title.trim()
    ? input.title.trim().slice(0, 160)
    : originalIdea.slice(0, 80);
  const searchText = `${title}\n${content}`.toLowerCase();

  database.prepare(
    `INSERT INTO creation_records
      (id, userId, title, originalIdea, clarificationsJson, confirmedSummary, platform, format,
       anglesJson, referencesJson, searchText, createdAt, updatedAt)
     VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
  ).run(id, session.user.id, title, originalIdea, JSON.stringify(clarifications), confirmedSummary,
    platform, format, JSON.stringify(angles), JSON.stringify(references), searchText, now, now);

  return Response.json({ id, message: "创作记录已保存。" }, { status: 201 });
}

export async function DELETE(request: Request) {
  const session = await auth.api.getSession({ headers: request.headers });
  if (!session) return Response.json({ message: "请先登录。" }, { status: 401 });

  let body: { confirmation?: unknown };
  try {
    body = await request.json() as { confirmation?: unknown };
  } catch {
    return Response.json({ message: "请输入“删除全部”以确认。" }, { status: 400 });
  }
  if (body.confirmation !== "删除全部") {
    return Response.json({ message: "请输入“删除全部”以确认。" }, { status: 400 });
  }

  const recordIds = database.prepare(
    "SELECT id FROM creation_records WHERE userId = ?",
  ).all(session.user.id) as { id: string }[];
  const result = database.prepare("DELETE FROM creation_records WHERE userId = ?").run(session.user.id);
  for (const record of recordIds) await removeRecordMedia(record.id);
  return Response.json({ deleted: result.changes });
}
