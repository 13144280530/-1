import { auth, database } from "@/lib/auth";

type Preferences = {
  defaultPlatform: string;
  defaultFormat: string;
  tone: string;
  audience: string;
};

const emptyPreferences: Preferences = {
  defaultPlatform: "",
  defaultFormat: "",
  tone: "",
  audience: "",
};

function present(row: Partial<Preferences> | undefined): Preferences {
  return {
    defaultPlatform: row?.defaultPlatform ?? "",
    defaultFormat: row?.defaultFormat ?? "",
    tone: row?.tone ?? "",
    audience: row?.audience ?? "",
  };
}

export async function GET(request: Request) {
  const session = await auth.api.getSession({ headers: request.headers });
  if (!session) return Response.json({ message: "请先登录。" }, { status: 401 });

  const row = database.prepare(
    "SELECT defaultPlatform, defaultFormat, tone, audience FROM user_preferences WHERE userId = ?",
  ).get(session.user.id) as Partial<Preferences> | undefined;

  return Response.json(present(row));
}

export async function PUT(request: Request) {
  const session = await auth.api.getSession({ headers: request.headers });
  if (!session) return Response.json({ message: "请先登录。" }, { status: 401 });

  let body: unknown;
  try {
    body = await request.json();
  } catch {
    return Response.json({ message: "提交内容无效。" }, { status: 400 });
  }

  const input = body as Record<string, unknown>;
  const preferences: Preferences = {
    defaultPlatform: typeof input.defaultPlatform === "string" ? input.defaultPlatform.trim() : "",
    defaultFormat: typeof input.defaultFormat === "string" ? input.defaultFormat.trim() : "",
    tone: typeof input.tone === "string" ? input.tone.trim() : "",
    audience: typeof input.audience === "string" ? input.audience.trim() : "",
  };

  if (!["", "抖音", "小红书"].includes(preferences.defaultPlatform)) {
    return Response.json({ message: "默认平台无效。" }, { status: 400 });
  }
  if (!["", "图文", "视频"].includes(preferences.defaultFormat)) {
    return Response.json({ message: "默认形式无效。" }, { status: 400 });
  }
  if (preferences.tone.length > 40 || preferences.audience.length > 80) {
    return Response.json({ message: "语气最多 40 字，受众最多 80 字。" }, { status: 400 });
  }
  if (/[\u0000-\u001f\u007f]/.test(preferences.tone + preferences.audience)) {
    return Response.json({ message: "偏好不能包含换行或控制字符。" }, { status: 400 });
  }

  database.prepare(
    `INSERT INTO user_preferences (userId, defaultPlatform, defaultFormat, tone, audience, updatedAt)
     VALUES (?, ?, ?, ?, ?, ?)
     ON CONFLICT(userId) DO UPDATE SET
       defaultPlatform = excluded.defaultPlatform,
       defaultFormat = excluded.defaultFormat,
       tone = excluded.tone,
       audience = excluded.audience,
       updatedAt = excluded.updatedAt`,
  ).run(
    session.user.id,
    preferences.defaultPlatform,
    preferences.defaultFormat,
    preferences.tone,
    preferences.audience,
    new Date().toISOString(),
  );

  return Response.json(preferences);
}

export async function DELETE(request: Request) {
  const session = await auth.api.getSession({ headers: request.headers });
  if (!session) return Response.json({ message: "请先登录。" }, { status: 401 });

  database.prepare("DELETE FROM user_preferences WHERE userId = ?").run(session.user.id);
  return Response.json(emptyPreferences);
}
