import type { CreationAngle } from "@/lib/creation";
import type { SearchReference } from "@/lib/references";
import { normalizeUrl, referenceId, relevanceScore } from "@/lib/reference-utils";
import { searchTikHubForAngles } from "@/lib/tikhub";
import { searchDouyinWithXtikapi } from "@/lib/xtikapi";

const USER_AGENT = "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/131.0.0.0 Safari/537.36";
const SEARCH_TIMEOUT = 15_000;
const NOTE_TIMEOUT = 15_000;

function decodeHtml(value: string) {
  return value
    .replace(/&amp;/g, "&")
    .replace(/&lt;/g, "<")
    .replace(/&gt;/g, ">")
    .replace(/&quot;/g, '"')
    .replace(/&#39;/g, "'")
    .replace(/&nbsp;/g, " ")
    .replace(/&#x([0-9a-f]+);/gi, (_, hex: string) => String.fromCodePoint(Number.parseInt(hex, 16)))
    .replace(/&#(\d+);/g, (_, dec: string) => String.fromCodePoint(Number.parseInt(dec, 10)));
}

function escapeRegExp(value: string) {
  return value.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
}

function metaContent(html: string, key: string) {
  const escaped = escapeRegExp(key);
  const patterns = [
    new RegExp(`<meta[^>]+(?:property|name)=["']${escaped}["'][^>]*content=["']([^"']*)["']`, "i"),
    new RegExp(`<meta[^>]+content=["']([^"']*)["'][^>]*(?:property|name)=["']${escaped}["']`, "i"),
  ];
  for (const pattern of patterns) {
    const match = html.match(pattern);
    if (match?.[1]) return decodeHtml(match[1]).trim();
  }
  return "";
}

function metaContents(html: string, key: string) {
  const escaped = escapeRegExp(key);
  const patterns = [
    new RegExp(`<meta[^>]+(?:property|name)=["']${escaped}["'][^>]*content=["']([^"']*)["']`, "gi"),
    new RegExp(`<meta[^>]+content=["']([^"']*)["'][^>]*(?:property|name)=["']${escaped}["']`, "gi"),
  ];
  const values: string[] = [];
  for (const pattern of patterns) {
    for (const match of html.matchAll(pattern)) {
      values.push(decodeHtml(match[1]).trim());
    }
  }
  return [...new Set(values)];
}

function extractXhsLinks(html: string, limit: number) {
  const links = new Set<string>();
  const patterns = [
    /data-mdurl=["'](https?:\/\/www\.xiaohongshu\.com\/(?:explore|discovery\/item)\/[^"']+)["']/gi,
    /href=["'](https?:\/\/www\.xiaohongshu\.com\/(?:explore|discovery\/item)\/[^"']+)["']/gi,
  ];
  for (const pattern of patterns) {
    for (const match of html.matchAll(pattern)) {
      links.add(decodeHtml(match[1]));
      if (links.size >= limit) return [...links];
    }
  }
  return [...links];
}

function parseXhsNote(html: string, url: string): SearchReference | null {
  const title = (metaContent(html, "og:title") || metaContent(html, "twitter:title"))
    .replace(/\s*-\s*小红书\s*$/, "")
    .trim();
  if (!title || title === "小红书") return null;

  const description = metaContent(html, "og:description") || metaContent(html, "description");
  const images = metaContents(html, "og:image")
    .filter((value) => value && !value.includes("picasso-static"))
    .map(normalizeUrl);
  const imageUrl = images[0];
  if (!imageUrl) return null;

  return {
    id: referenceId(url),
    angleIndex: 0,
    title,
    url,
    source: "小红书",
    description: description.slice(0, 1_000),
    imageUrl,
  };
}

async function fetchText(url: string, timeoutMs: number) {
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), timeoutMs);
  try {
    const response = await fetch(url, {
      headers: {
        "User-Agent": USER_AGENT,
        "Accept": "text/html,application/xhtml+xml,application/json;q=0.9,*/*;q=0.8",
        "Accept-Language": "zh-CN,zh;q=0.9,en;q=0.6",
      },
      redirect: "follow",
      signal: controller.signal,
    });
    if (!response.ok) return null;
    return await response.text();
  } catch {
    return null;
  } finally {
    clearTimeout(timer);
  }
}

async function mapWithConcurrency<T, R>(items: T[], limit: number, fn: (item: T, index: number) => Promise<R>) {
  const results: R[] = new Array(items.length);
  let cursor = 0;
  async function worker() {
    while (cursor < items.length) {
      const index = cursor;
      cursor += 1;
      results[index] = await fn(items[index], index);
    }
  }
  await Promise.all(Array.from({ length: Math.min(limit, items.length) }, () => worker()));
  return results;
}

export async function searchXhsNotes(query: string, limit = 6): Promise<SearchReference[]> {
  const encoded = encodeURIComponent(`site:xiaohongshu.com ${query}`);
  const searchHtml = await fetchText(`https://www.so.com/s?q=${encoded}`, SEARCH_TIMEOUT);
  if (!searchHtml) return [];

  let links = extractXhsLinks(searchHtml, Math.max(limit * 2, 8));
  if (!links.length) {
    const fallbackHtml = await fetchText(`https://www.so.com/s?q=${encodeURIComponent(`小红书 ${query}`)}`, SEARCH_TIMEOUT);
    if (fallbackHtml) links = extractXhsLinks(fallbackHtml, Math.max(limit * 2, 8));
  }
  if (!links.length) return [];

  const notes = await mapWithConcurrency(links, 4, async (link) => {
    const html = await fetchText(link, NOTE_TIMEOUT);
    return html ? parseXhsNote(html, link) : null;
  });

  const seen = new Set<string>();
  const results: SearchReference[] = [];
  for (const note of notes) {
    if (!note || seen.has(note.url)) continue;
    seen.add(note.url);
    results.push(note);
    if (results.length >= limit) break;
  }
  return results;
}

async function searchScraperForAngles(
  angles: CreationAngle[],
  topic: string,
  perAngleLimit = 6,
): Promise<SearchReference[]> {
  const results: SearchReference[] = [];
  const usedUrls = new Set<string>();
  const topicQuery = topic.trim().slice(0, 80);
  const candidateLimit = Math.min(perAngleLimit + 2, 10);

  for (let angleIndex = 0; angleIndex < angles.length; angleIndex += 1) {
    const angle = angles[angleIndex];
    const keywords = (angle.searchKeywords ?? []).map((keyword) => keyword.trim()).filter(Boolean);
    const query = keywords.length
      ? keywords.join(" ")
      : `${angle.title} ${topicQuery.slice(0, 40)}`.trim();

    let notes = await searchXhsNotes(query, candidateLimit);
    if (notes.length < 2 && topicQuery) {
      const fallback = await searchXhsNotes(`${query} ${topicQuery.slice(0, 30)}`.trim(), candidateLimit);
      notes = [...notes, ...fallback];
    }

    const ranked = notes
      .map((note) => ({ note, score: relevanceScore(note, angle) }))
      .sort((a, b) => b.score - a.score);

    let assigned = 0;
    for (const { note } of ranked) {
      if (usedUrls.has(note.url)) continue;
      usedUrls.add(note.url);
      results.push({ ...note, angleIndex });
      assigned += 1;
      if (assigned >= perAngleLimit) break;
    }
  }

  return results;
}

async function searchXtikapiAndScraperForAngles(
  angles: CreationAngle[],
  perAngleLimit = 6,
): Promise<SearchReference[]> {
  const results: SearchReference[] = [];
  const usedUrls = new Set<string>();

  for (let angleIndex = 0; angleIndex < angles.length; angleIndex += 1) {
    const angle = angles[angleIndex];
    const keywords = (angle.searchKeywords ?? []).map((keyword) => keyword.trim()).filter(Boolean);
    const query = keywords.length ? keywords.join(" ") : angle.title;

    const [douyinNotes, xhsNotes] = await Promise.all([
      searchDouyinWithXtikapi(query, Math.min(perAngleLimit, 4)).catch(() => []),
      searchXhsNotes(query, Math.min(perAngleLimit, 4)).catch(() => []),
    ]);

    const rank = (notes: SearchReference[]) =>
      notes
        .map((note) => ({ note, score: relevanceScore(note, angle) }))
        .sort((a, b) => b.score - a.score);
    const douyinRanked = rank(douyinNotes);
    const xhsRanked = rank(xhsNotes);
    const selected: SearchReference[] = [];

    const take = (list: Array<{ note: SearchReference; score: number }>, max: number) => {
      let count = 0;
      for (const { note } of list) {
        if (count >= max || selected.length >= perAngleLimit) break;
        if (usedUrls.has(note.url)) continue;
        usedUrls.add(note.url);
        selected.push({ ...note, angleIndex });
        count += 1;
      }
    };

    take(douyinRanked, 3);
    take(xhsRanked, 3);
    if (selected.length < perAngleLimit) {
      take(
        [...douyinRanked, ...xhsRanked].sort((a, b) => b.score - a.score),
        perAngleLimit,
      );
    }
    results.push(...selected);
  }

  return results;
}

export async function searchReferencesForAngles(
  angles: CreationAngle[],
  topic: string,
  perAngleLimit = 6,
): Promise<SearchReference[]> {
  const provider = process.env.REFERENCE_PROVIDER?.trim();
  if (provider === "scrape") return searchScraperForAngles(angles, topic, perAngleLimit);

  if (process.env.XTIKAPI_API_KEY?.trim() && provider !== "tikhub") {
    try {
      const results = await searchXtikapiAndScraperForAngles(angles, perAngleLimit);
      if (results.length) return results;
    } catch (error) {
      console.error("XTikAPI reference search failed:", error instanceof Error ? error.message : "unknown error");
    }
  }

  if (process.env.TIKHUB_API_KEY?.trim() && (provider === "tikhub" || !process.env.XTIKAPI_API_KEY)) {
    try {
      const results = await searchTikHubForAngles(angles, perAngleLimit);
      if (results.length) return results;
    } catch (error) {
      console.error("TikHub reference search failed:", error instanceof Error ? error.message : "unknown error");
    }
  }

  return searchScraperForAngles(angles, topic, perAngleLimit);
}
