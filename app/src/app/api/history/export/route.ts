import { auth, database } from "@/lib/auth";
import { recordsToJson, recordsToMarkdown, type ExportRecord } from "@/lib/history-export";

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

export async function GET(request: Request) {
  const session = await auth.api.getSession({ headers: request.headers });
  if (!session) return Response.json({ message: "请先登录。" }, { status: 401 });

  const rows = database.prepare(
    `SELECT id, title, originalIdea, clarificationsJson, confirmedSummary,
      platform, format, anglesJson, referencesJson, publishedAt, createdAt, updatedAt
     FROM creation_records
     WHERE userId = ?
     ORDER BY createdAt ASC`,
  ).all(session.user.id) as HistoryRow[];

  const records: ExportRecord[] = rows.map((row) => ({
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
  }));

  const format = new URL(request.url).searchParams.get("format") === "json" ? "json" : "md";
  const date = new Date().toISOString().slice(0, 10);
  const body = format === "json" ? recordsToJson(records) : recordsToMarkdown(records);

  return new Response(body, {
    headers: {
      "Content-Type": format === "json" ? "application/json; charset=utf-8" : "text/markdown; charset=utf-8",
      "Content-Disposition": `attachment; filename="linggan-creation-records-${date}.${format === "json" ? "json" : "md"}"`,
      "Cache-Control": "no-store",
    },
  });
}
