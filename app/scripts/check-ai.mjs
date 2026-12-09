import { deepseek } from "@ai-sdk/deepseek";
import { generateText } from "ai";

const apiKey = process.env.DEEPSEEK_API_KEY?.trim();
const modelId = process.env.AI_MODEL?.trim() || "deepseek-v4-flash";

if (!apiKey) {
  console.error("缺少 DEEPSEEK_API_KEY。");
  process.exit(1);
}

console.log(`model=${modelId}`);
console.log(`keyLength=${apiKey.length}`);

try {
  const { text } = await generateText({
    model: deepseek(modelId),
    prompt: "只回复两个字：可用",
  });
  console.log("OK: " + text.trim().slice(0, 200));
} catch (error) {
  console.error("FAIL: " + (error instanceof Error ? error.message : String(error)));
  process.exit(1);
}
