import { deepseek } from "@ai-sdk/deepseek";
import { generateText, Output } from "ai";
import { z } from "zod";
import { auth } from "@/lib/auth";
import { canClarify, isAdminUser, recordClarify } from "@/lib/entitlements";

export const maxDuration = 30;

const inputSchema = z.object({
  idea: z.string().trim().min(1).max(5_000),
  clarifications: z.array(z.object({
    question: z.string().max(1_000),
    answer: z.string().max(2_000),
  })).max(4),
  action: z.enum(["continue", "summary"]),
});

const outputSchema = z.object({
  status: z.enum(["question", "summary"]),
  question: z.string(),
  summary: z.string(),
});

export async function POST(request: Request) {
  const session = await auth.api.getSession({ headers: request.headers });
  if (!session) return Response.json({ message: "请先登录后再梳理创作想法。" }, { status: 401 });

  const admin = isAdminUser(session.user);
  if (!admin) {
    if (!canClarify(session.user.id, false)) {
      return Response.json({ message: "今天的梳理次数已用完，请明天再试。" }, { status: 429 });
    }
    recordClarify(session.user.id);
  }

  let body: z.infer<typeof inputSchema>;
  try {
    body = inputSchema.parse(await request.json());
  } catch {
    return Response.json({ message: "提交内容无效，请检查想法和补充信息。" }, { status: 400 });
  }

  const modelId = process.env.AI_MODEL?.trim() || "deepseek-v4-flash";
  if (!process.env.DEEPSEEK_API_KEY) {
    return Response.json({
      message: "创作梳理服务尚未配置。请在 app/.env.local 中设置 DEEPSEEK_API_KEY（AI_MODEL 默认为 deepseek-v4-flash）。",
      code: "AI_NOT_CONFIGURED",
    }, { status: 503 });
  }

  const transcript = body.clarifications.map((item, index) =>
    `${index + 1}. 问：${item.question}\n   答：${item.answer}`,
  ).join("\n");
  const mustSummarize = body.action === "summary" || body.clarifications.length >= 4;

  try {
    const { output } = await generateText({
      model: deepseek(modelId),
      output: Output.object({ schema: outputSchema }),
      system: [
        "你是中文内容创作需求梳理助手。目标是理解创作者自己的内容想法，为后续图文或视频方案提供清晰输入。",
        "只询问与用户创作想法直接相关、且答案会实质改变创作方案的信息。不要问账号、平台选择、发布计划、预算等与当前想法无关的问题。",
        "每轮最多提出一个简短、具体的问题；不要重复已回答内容。若关键信息已足够，返回 summary。最多追问四轮。",
        "summary 必须忠实概括原始想法、目标受众（如已知）、希望表达的重点、语气/素材/限制（仅包含已知内容）；不要编造。可标注尚未指定项。",
        "需要追问时 status=question，question 填唯一问题，summary 可为空。整理摘要时 status=summary，summary 填可直接供创作方案使用的摘要，question 置空。",
      ].join("\n"),
      prompt: [
        `创作者原始想法：\n${body.idea}`,
        transcript ? `此前追问与回答：\n${transcript}` : "此前没有追问。",
        mustSummarize
          ? "现在请直接整理需求摘要，不要再追问。"
          : "判断是否还缺少会实质影响方案的创作信息；若缺少，只提出最重要的一个问题，否则整理需求摘要。",
      ].join("\n\n"),
    });
    return Response.json(output);
  } catch (error) {
    console.error("Ideation clarification failed:", error instanceof Error ? error.message : "unknown error");
    return Response.json({ message: "暂时无法梳理创作想法，请稍后重试。" }, { status: 502 });
  }
}
