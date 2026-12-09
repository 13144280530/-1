import { auth, database } from "@/lib/auth";

export async function GET(request: Request) {
  const session = await auth.api.getSession({ headers: request.headers });
  if (!session) return Response.json({ message: "请先登录。" }, { status: 401 });

  const stats = database.prepare(
    `SELECT COUNT(*) AS total,
      COALESCE(SUM(CASE WHEN publishedAt IS NOT NULL THEN 1 ELSE 0 END), 0) AS published
     FROM creation_records WHERE userId = ?`,
  ).get(session.user.id) as { total: number; published: number };

  return Response.json({ total: stats.total, published: stats.published });
}
