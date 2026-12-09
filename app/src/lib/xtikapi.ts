import { XTikClient } from "xtikapi";
import type { SearchReference } from "@/lib/references";
import { firstUrl, referenceId } from "@/lib/reference-utils";

type DouyinItem = {
  id?: string;
  url?: string;
  text?: string;
  cover?: unknown;
};

const client = new XTikClient({
  apiKey: process.env.XTIKAPI_API_KEY,
  timeoutMs: 25_000,
});

export async function searchDouyinWithXtikapi(query: string, limit: number): Promise<SearchReference[]> {
  if (!process.env.XTIKAPI_API_KEY?.trim()) return [];

  try {
    const response = await client.call<{ items?: DouyinItem[] }>(
      "douyin.videos.search",
      { keyword: query },
      { maxPriceUsd: 0.03 },
    );
    const items = response.data?.items ?? [];
    const references: SearchReference[] = [];
    const seen = new Set<string>();

    for (const item of items) {
      const title = typeof item.text === "string" ? item.text.trim() : "";
      const cover = firstUrl(item.cover);
      const url = (typeof item.url === "string" && item.url.trim())
        || (item.id ? `https://www.douyin.com/video/${item.id}` : "");
      if (!title || !cover || !url || seen.has(url)) continue;

      seen.add(url);
      references.push({
        id: referenceId(url),
        angleIndex: 0,
        title: title.slice(0, 120),
        url,
        source: "抖音",
        description: title.slice(0, 1_000),
        imageUrl: cover,
      });
      if (references.length >= limit) break;
    }
    return references;
  } catch (error) {
    console.error(`XTikAPI Douyin search failed: ${error instanceof Error ? error.message : "unknown error"}`);
    return [];
  }
}
