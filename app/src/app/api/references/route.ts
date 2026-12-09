import { deepseek } from "@ai-sdk/deepseek";
import { generateText, Output } from "ai";
import { z } from "zod";
import { auth, database } from "@/lib/auth";
import type { CreationAngle } from "@/lib/creation";
import { saveReferenceMedia } from "@/lib/reference-media";
import { searchReferencesForAngles } from "@/lib/reference-search";
import { mapWithConcurrency } from "@/lib/reference-utils";
import type { SearchReference } from "@/lib/references";
import { referenceTakeawaysSchema, type CreationReference } from "@/lib/references";

export const maxDuration = 60;

const inputSchema = z.object({
  recordId: z.string().min(1).max(100),
});

const fallbackTakeaway = "可借鉴它的选题切入与内容结构。";

async function createTakeaways(references: SearchReference[], modelId: string) {
  const fallback = references.map(() => fallbackTakeaway);
  if (!process.env.DEEPSEEK_API_KEY) return fallback;

  try {
    const lines = references.map((reference, index) =>
      `[${index}] 创作角度 ${reference.angleIndex + 1}；来源：${reference.source}；参考标题：${reference.title}；作品摘要：${reference.description.slice(0, 180) || "（无摘要）"}`,
    ).join("\n");
    const { output } = await generateText({
      model: deepseek(modelId),
      output: Output.object({ schema: referenceTakeawaysSchema }),
      system: [
        "你是中文内容创作参考分析助手。",
        "为每条参考作品写一句 15–40 字的可借鉴创作点，说明它对应创作角度有什么参考价值。",
        "不要复述标题，不要编造未提供的信息；只输出 takeaways 数组，index 使用列表中方括号内的编号。",
      ].join("\n"),
      prompt: `参考作品列表：\n${lines}\n\n请为每条作品给出一句可借鉴创作点。`,
    });
    const byIndex = new Map(output.takeaways.map((item) => [item.index, item.takeaway]));
    return references.map((_, index) => byIndex.get(index) ?? fallbackTakeaway);
  } catch (error) {
    console.error("Reference takeaway generation failed:", error instanceof Error ? error.message : "unknown error");
    return fallback;
  }
}

export async function POST(request: Request) {
  const session = await auth.api.getSession({ headers: request.headers });
  if (!session) return Response.json({ message: "请先登录后再检索参考作品。" }, { status: 401 });

  let body: z.infer<typeof inputSchema>;
  try {
    body = inputSchema.parse(await request.json());
  } catch {
    return Response.json({ message: "提交内容无效。" }, { status: 400 });
  }

  const record = database.prepare(
    `SELECT id, originalIdea, confirmedSummary, anglesJson, referencesJson, searchText, referencesCheckedAt
     FROM creation_records WHERE id = ? AND userId = ?`,
  ).get(body.recordId, session.user.id) as {
    id: string;
    originalIdea: string;
    confirmedSummary: string;
    anglesJson: string;
    referencesJson: string;
    searchText: string;
    referencesCheckedAt: string | null;
  } | undefined;

  if (!record) return Response.json({ message: "未找到这条创作记录。" }, { status: 404 });

  let existing: CreationReference[] = [];
  try {
    existing = JSON.parse(record.referencesJson) as CreationReference[];
  } catch {
    existing = [];
  }
  if (Array.isArray(existing) && existing.length > 0) {
    return Response.json({ references: existing, notice: "" });
  }
  if (record.referencesCheckedAt) {
    return Response.json({
      references: [],
      notice: "之前未找到可直接展示的参考作品；这不影响方案使用。",
    });
  }

  let angles: CreationAngle[];
  try {
    angles = JSON.parse(record.anglesJson) as CreationAngle[];
  } catch {
    return Response.json({ message: "创作记录中的角度数据无效。" }, { status: 400 });
  }
  if (!Array.isArray(angles) || angles.length !== 3) {
    return Response.json({ message: "创作记录缺少三个创作角度。" }, { status: 400 });
  }

  let searchResults: SearchReference[];
  try {
    searchResults = await searchReferencesForAngles(
      angles,
      record.confirmedSummary || record.originalIdea,
      6,
    );
  } catch (error) {
    console.error("Reference search failed:", error instanceof Error ? error.message : "unknown error");
    return Response.json({
      references: [],
      notice: "参考作品检索暂时不可用，方案仍可正常使用。",
    });
  }

  if (!searchResults.length) {
    const now = new Date().toISOString();
    database.prepare(
      "UPDATE creation_records SET referencesCheckedAt = ?, updatedAt = ? WHERE id = ? AND userId = ?",
    ).run(now, now, record.id, session.user.id);
    return Response.json({
      references: [],
      notice: "暂未找到可直接展示的参考作品；这不影响方案使用。",
    });
  }

  const modelId = process.env.AI_MODEL?.trim() || "deepseek-v4-flash";
  const takeaways = await createTakeaways(searchResults, modelId);
  const withTakeaways = searchResults.map((reference, index) => ({
    ...reference,
    takeaway: takeaways[index],
  }));

  const references: CreationReference[] = await mapWithConcurrency(withTakeaways, 4, async (reference) => {
    const media = await saveReferenceMedia(record.id, reference.id, reference.imageUrl);
    return media
      ? {
          ...reference,
          imageUrl: media.mediaUrl,
          imageSourceUrl: media.imageSourceUrl,
          mediaCapturedAt: media.mediaCapturedAt,
          mediaExpiresAt: media.mediaExpiresAt,
        }
      : { ...reference, imageSourceUrl: reference.imageUrl };
  });

  const searchText = `${record.searchText}\n${JSON.stringify(references)}`.toLowerCase();
  const now = new Date().toISOString();
  database.prepare(
    `UPDATE creation_records
     SET referencesJson = ?, searchText = ?, referencesCheckedAt = ?, updatedAt = ?
     WHERE id = ? AND userId = ?`,
  ).run(
    JSON.stringify(references),
    searchText,
    now,
    now,
    record.id,
    session.user.id,
  );

  return Response.json({ references, notice: "" });
}
