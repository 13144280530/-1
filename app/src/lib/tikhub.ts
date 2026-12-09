import type { CreationAngle } from "@/lib/creation";
import type { SearchReference } from "@/lib/references";
import { firstUrl, normalizeUrl, referenceId, relevanceScore } from "@/lib/reference-utils";

const baseUrl = (process.env.TIKHUB_BASE_URL?.trim() || "https://api.tikhub.io").replace(/\/+$/, "");
const requestTimeout = 20_000;

type Envelope = {
  code?: number;
  message?: string;
  message_zh?: string;
  data?: unknown;
};

async function request(
  path: string,
  options: { method: "GET" | "POST"; query?: Record<string, string>; body?: unknown },
): Promise<unknown> {
  const key = process.env.TIKHUB_API_KEY?.trim();
  if (!key) return null;

  const url = new URL(`${baseUrl}${path}`);
  for (const [name, value] of Object.entries(options.query ?? {})) {
    url.searchParams.set(name, value);
  }

  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), requestTimeout);
  try {
    const response = await fetch(url, {
      method: options.method,
      headers: {
        "Authorization": `Bearer ${key}`,
        "Accept": "application/json",
        ...(options.body ? { "Content-Type": "application/json" } : {}),
      },
      body: options.body ? JSON.stringify(options.body) : undefined,
      signal: controller.signal,
    });
    const text = await response.text();
    if (!response.ok) {
      console.error(`TikHub ${path} failed: ${response.status} ${text.slice(0, 200)}`);
      return null;
    }

    let json: Envelope;
    try {
      json = JSON.parse(text) as Envelope;
    } catch {
      console.error(`TikHub ${path} returned non-JSON`);
      return null;
    }
    if (typeof json.code === "number" && json.code >= 400) {
      console.error(`TikHub ${path} error: ${json.code} ${json.message_zh ?? json.message ?? ""}`);
      return null;
    }
    return json.data ?? null;
  } catch (error) {
    console.error(`TikHub ${path} request failed: ${error instanceof Error ? error.message : "unknown error"}`);
    return null;
  } finally {
    clearTimeout(timer);
  }
}

type DouyinAweme = {
  aweme_id?: string;
  desc?: string;
  share_url?: string;
  video?: {
    cover?: unknown;
    origin_cover?: unknown;
    dynamic_cover?: unknown;
  };
};

async function searchDouyin(query: string, limit: number): Promise<SearchReference[]> {
  const data = await request("/api/v1/douyin/search/fetch_general_search_v1", {
    method: "POST",
    body: {
      keyword: query,
      cursor: 0,
      sort_type: "0",
      publish_time: "0",
      filter_duration: "0",
      content_type: "0",
      search_id: "",
      backtrace: "",
    },
  });

  const entries = (data as { data?: unknown[] } | null)?.data;
  if (!Array.isArray(entries)) return [];

  const references: SearchReference[] = [];
  const seen = new Set<string>();
  for (const entry of entries) {
    const record = entry as Record<string, unknown>;
    const aweme = (record.aweme_info ?? record) as DouyinAweme;
    const title = typeof aweme.desc === "string" ? aweme.desc.trim() : "";
    const awemeId = typeof aweme.aweme_id === "string" ? aweme.aweme_id.trim() : "";
    const cover = firstUrl(aweme.video?.cover)
      ?? firstUrl(aweme.video?.origin_cover)
      ?? firstUrl(aweme.video?.dynamic_cover);
    const url = (typeof aweme.share_url === "string" && aweme.share_url.trim())
      || (awemeId ? `https://www.douyin.com/video/${awemeId}` : "");

    if (!title || !cover || !url || seen.has(url)) continue;
    seen.add(url);
    references.push({
      id: referenceId(url),
      angleIndex: 0,
      title: title.slice(0, 120),
      url,
      source: "抖音",
      description: title.slice(0, 1_000),
      imageUrl: normalizeUrl(cover),
    });
    if (references.length >= limit) break;
  }
  return references;
}

function isXhsNote(value: unknown) {
  if (!value || typeof value !== "object" || Array.isArray(value)) return false;
  const record = value as Record<string, unknown>;
  const card = (record.note_card && typeof record.note_card === "object"
    ? record.note_card
    : record.noteCard && typeof record.noteCard === "object"
      ? record.noteCard
      : undefined) as Record<string, unknown> | undefined;
  const id = record.id ?? record.note_id ?? record.noteId ?? card?.note_id ?? card?.noteId;
  const title = record.display_title ?? record.title ?? record.desc
    ?? card?.display_title ?? card?.title ?? card?.desc;
  const cover = record.cover ?? record.image_list ?? card?.cover ?? card?.image_list;
  return Boolean(id && (title || cover));
}

function collectXhsItems(value: unknown, depth = 0, out: Record<string, unknown>[] = []) {
  if (!value || depth > 8) return out;
  if (Array.isArray(value)) {
    for (const item of value) {
      if (isXhsNote(item)) out.push(item as Record<string, unknown>);
      else collectXhsItems(item, depth + 1, out);
    }
    return out;
  }
  if (typeof value === "object") {
    if (isXhsNote(value)) {
      out.push(value as Record<string, unknown>);
      return out;
    }
    for (const item of Object.values(value as Record<string, unknown>)) {
      collectXhsItems(item, depth + 1, out);
    }
  }
  return out;
}

function parseXhsNote(item: Record<string, unknown>): SearchReference | null {
  const cardCandidate = item.note_card ?? item.noteCard;
  const card = (cardCandidate && typeof cardCandidate === "object" && !Array.isArray(cardCandidate)
    ? cardCandidate
    : item) as Record<string, unknown>;

  const rawId = item.id ?? item.note_id ?? item.noteId ?? card.note_id ?? card.noteId;
  const id = typeof rawId === "string" || typeof rawId === "number" ? String(rawId).trim() : "";
  const rawTitle = card.display_title ?? card.title ?? item.display_title ?? item.title ?? card.desc ?? item.desc;
  const title = typeof rawTitle === "string" ? rawTitle.trim() : "";
  const rawDescription = card.desc ?? item.desc ?? title;
  const description = typeof rawDescription === "string" ? rawDescription.trim() : title;
  const cover = firstUrl(card.cover)
    ?? firstUrl(card.image_list)
    ?? firstUrl(item.cover)
    ?? firstUrl(item.image_list);
  const rawToken = item.xsec_token ?? card.xsec_token;
  const token = typeof rawToken === "string" ? rawToken.trim() : "";

  let url = "";
  const rawUrl = item.share_url ?? item.url ?? card.share_url;
  if (typeof rawUrl === "string" && rawUrl.trim()) url = rawUrl.trim();
  else if (id) url = `https://www.xiaohongshu.com/explore/${id}${token ? `?xsec_token=${encodeURIComponent(token)}&xsec_source=pc_search` : ""}`;
  if (url.startsWith("/")) url = `https://www.xiaohongshu.com${url}`;

  if (!id || !title || !cover || !url) return null;
  return {
    id: referenceId(url),
    angleIndex: 0,
    title: title.slice(0, 120),
    url,
    source: "小红书",
    description: description.slice(0, 1_000),
    imageUrl: cover,
  };
}

async function searchXhs(query: string, limit: number): Promise<SearchReference[]> {
  const data = await request("/api/v1/xiaohongshu/app_v2/search_notes", {
    method: "GET",
    query: {
      keyword: query,
      page: "1",
      sort_type: "general",
      note_type: "不限",
      time_filter: "不限",
    },
  });
  if (!data) return [];

  const references: SearchReference[] = [];
  const seen = new Set<string>();
  for (const item of collectXhsItems(data)) {
    const reference = parseXhsNote(item);
    if (!reference || seen.has(reference.url)) continue;
    seen.add(reference.url);
    references.push(reference);
    if (references.length >= limit) break;
  }
  return references;
}

export async function searchTikHubForAngles(
  angles: CreationAngle[],
  perAngleLimit = 6,
): Promise<SearchReference[]> {
  if (!process.env.TIKHUB_API_KEY?.trim()) return [];

  const results: SearchReference[] = [];
  const usedUrls = new Set<string>();

  for (let angleIndex = 0; angleIndex < angles.length; angleIndex += 1) {
    const angle = angles[angleIndex];
    const keywords = (angle.searchKeywords ?? []).map((keyword) => keyword.trim()).filter(Boolean);
    const query = keywords.length ? keywords.join(" ") : angle.title;

    const [douyinNotes, xhsNotes] = await Promise.all([
      searchDouyin(query, Math.min(perAngleLimit, 4)).catch(() => []),
      searchXhs(query, Math.min(perAngleLimit, 4)).catch(() => []),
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
