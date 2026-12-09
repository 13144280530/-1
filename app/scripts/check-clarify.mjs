import { deepseek } from "@ai-sdk/deepseek";
import { generateText, Output } from "ai";
import { z } from "zod";

const modelId = process.env.AI_MODEL?.trim() || "deepseek-v4-flash";

const outputSchema = z.object({
  status: z.enum(["question", "summary"]),
  question: z.string(),
  summary: z.string(),
});

async function run(label, idea, clarifications, action) {
  const transcript = clarifications.map((item, index) =>
    `${index + 1}. 问：${item.question}\n   答：${item.answer}`,
  ).join("\n");
  const mustSummarize = action === "summary" || clarifications.length >= 4;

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
        `创作者原始想法：\n${idea}`,
        transcript ? `此前追问与回答：\n${transcript}` : "此前没有追问。",
        mustSummarize
          ? "现在请直接整理需求摘要，不要再追问。"
          : "判断是否还缺少会实质影响方案的创作信息；若缺少，只提出最重要的一个问题，否则整理需求摘要。",
      ].join("\n\n"),
    });
    console.log(`${label}: ${JSON.stringify(output)}`);
    return output;
  } catch (error) {
    console.error(`${label} FAIL: ` + (error instanceof Error ? error.message : String(error)));
    process.exitCode = 1;
    return null;
  }
}

const idea = "我想分享第一次独自旅行的经验，但不知道从哪里讲起。";
await run("round1", idea, [], "continue");
await run("round2", idea, [
  { question: "你希望重点呈现哪一段经历？", answer: "出发前的犹豫，以及到达后发现比想象中顺利的感受。" },
], "continue");
await run("direct-summary", idea, [], "summary");
