import { auth } from "@/lib/auth";
import { getEntitlement, isAdminUser } from "@/lib/entitlements";

export async function GET(request: Request) {
  const session = await auth.api.getSession({ headers: request.headers });
  if (!session) return Response.json({ message: "请先登录。" }, { status: 401 });

  const admin = isAdminUser(session.user);
  return Response.json(getEntitlement(session.user.id, admin));
}
