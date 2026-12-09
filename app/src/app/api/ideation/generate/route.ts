import { randomUUID } from "node:crypto";
import { deepseek } from "@ai-sdk/deepseek";
import { generateText, Output } from "ai";
import { z } from "zod";
import { auth, database } from "@/lib/auth";
import { creationPlanSchema } from "@/lib/creation";
import { getDeviceInfo, withDeviceCookie } from "@/lib/device";
import { isAdminUser, recordUsage, refundGeneration, reserveGeneration } from "@/lib/entitlements";

export const maxDuration = 60;

const inputSchema = z.object({
  originalIdea: z.string().trim().min(1).max(5_000),
  clarifications: z.array(z.object({
    question: z.string().max(1_000),
    answer: z.string().max(2_000),
  })).max(50),
  confirmedSummary: z.string().trim().min(1).max(20_000),
  platform: z.enum(["抖音", "小红书"]),
  format: z.enum(["图文", "视频"]),
});

const platformGuides: Record<string, string> = {
  "抖音-视频": "平台适配：抖音视频，前 3 秒强钩子，节奏快，口播配字幕，镜头与场景切换明确，结尾引导互动。",
  "抖音-图文": "平台适配：抖音图文，封面标题抓眼，短句分页，适合图文轮播或图文视频化，引导评论。",
  "小红书-图文": "平台适配：小红书图文，标题包含关键词与人群，封面清晰，正文分点，适度使用 emoji 与标签。",
  "小红书-视频": "平台适配：小红书视频，封面与标题先行，vlog 或口播自然，信息密度高，附标签与搜索词。",
};

export async function POST(request: Request) {
  const session = await auth.api.getSession({ headers: request.headers });
  if (!session) return Response.json({ message: "请先登录后再生成方案。" }, { status: 401 });

  let body: z.infer<typeof inputSchema>;
  try {
    body = inputSchema.parse(await request.json());
  } catch {
    return Response.json({ message: "提交内容无效，请检查需求摘要和平台形式。" }, { status: 400 });
  }

  const modelId = process.env.AI_MODEL?.trim() || "deepseek-v4-flash";
  if (!process.env.DEEPSEEK_API_KEY) {
    return Response.json({
      message: "方案生成服务尚未配置。请在 app/.env.local 中设置 DEEPSEEK_API_KEY。",
      code: "AI_NOT_CONFIGURED",
    }, { status: 503 });
  }

  const admin = isAdminUser(session.user);
  const device = getDeviceInfo(request);
  const reservation = reserveGeneration(session.user.id, admin, device);
  if (!reservation) {
    return withDeviceCookie(Response.json({
      code: "PAYMENT_REQUIRED",
      message: "免费体验已用完或该设备已使用，请兑换次数后继续。",
      freeTrialUsed: true,
      creditBalance: 0,
    }, { status: 402 }), device);
  }

  const preferences = database.prepare(
    "SELECT tone, audience FROM user_preferences WHERE userId = ?",
  ).get(session.user.id) as { tone?: string | null; audience?: string | null } | undefined;

  const transcript = body.clarifications.map((item, index) =>
    `${index + 1}. 问：${item.question}\n   答：${item.answer}`,
  ).join("\n");
  const preferenceText = [
    preferences?.tone ? `语气=${preferences.tone}` : "",
    preferences?.audience ? `受众=${preferences.audience}` : "",
  ].filter(Boolean).join("；");

  try {
    const { output } = await generateText({
      model: deepseek(modelId),
      output: Output.object({ schema: creationPlanSchema }),
      system: [
        "你是中文内容创作策划助手。用户已经完成需求梳理，你要为指定平台和形式提供三个彼此有实质差异的创作角度。",
        "每个角度必须包含：title（角度名称）、opening（标题或开场，视频为前 3 秒钩子）、structure（内容结构，按顺序列出）、draft（可直接参考的文案或脚本草稿）、materials（用户自行制作素材的说明）、platformAdvice（平台适配建议）、searchKeywords（2–5 个中文检索关键词，既覆盖主题也覆盖本角度的具体切入）。",
        "三个角度必须使用不同的切入点和结构，不能只是替换标题或措辞。",
        "不要生成图片或视频文件，不要代替用户发布。全部使用中文。",
      ].join("\n"),
      prompt: [
        `原始想法：\n${body.originalIdea}`,
        transcript ? `追问与回答：\n${transcript}` : "此前没有追问。",
        `已确认需求摘要：\n${body.confirmedSummary}`,
        `目标平台：${body.platform}\n内容形式：${body.format}`,
        platformGuides[`${body.platform}-${body.format}`],
        preferenceText ? `创作偏好：${preferenceText}` : "创作偏好：未设置。",
        "请生成三个差异化创作角度，并确保每个字段都有实质内容；structure 和 materials 请给出清晰的条目；searchKeywords 用于后续检索参考作品，请给出适合在抖音和小红书搜索的中文关键词。",
      ].join("\n\n"),
    });

    const angles = output.angles;
    const id = randomUUID();
    const now = new Date().toISOString();
    const title = body.originalIdea.slice(0, 80);
    const references: unknown[] = [];
    const content = JSON.stringify({
      originalIdea: body.originalIdea,
      clarifications: body.clarifications,
      confirmedSummary: body.confirmedSummary,
      platform: body.platform,
      format: body.format,
      angles,
      references,
    });
    const searchText = `${title}\n${content}`.toLowerCase();

    const usageKind = reservation.kind === "trial"
      ? "free_trial"
      : reservation.kind === "credit"
        ? "credit_spend"
        : "admin_generation";

    database.transaction(() => {
      database.prepare(
        `INSERT INTO creation_records
          (id, userId, title, originalIdea, clarificationsJson, confirmedSummary, platform, format,
           anglesJson, referencesJson, searchText, createdAt, updatedAt)
         VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
      ).run(
        id,
        session.user.id,
        title,
        body.originalIdea,
        JSON.stringify(body.clarifications),
        body.confirmedSummary,
        body.platform,
        body.format,
        JSON.stringify(angles),
        JSON.stringify(references),
        searchText,
        now,
        now,
      );
      recordUsage(session.user.id, usageKind, reservation.kind === "credit" ? -1 : 0, id);
    })();

    return withDeviceCookie(Response.json({ recordId: id, angles }), device);
  } catch (error) {
    refundGeneration(session.user.id, reservation);
    console.error("Creation plan generation failed:", error instanceof Error ? error.message : "unknown error");
    return withDeviceCookie(Response.json({ message: "暂时无法生成创作方案，请稍后重试。" }, { status: 502 }), device);
  }
}
