import { createHash } from "node:crypto";
import type { CreationAngle } from "@/lib/creation";
import type { SearchReference } from "@/lib/references";

export function normalizeUrl(value: string) {
  const trimmed = value.trim();
  if (trimmed.startsWith("//")) return `https:${trimmed}`;
  if (trimmed.startsWith("http://")) return trimmed.replace(/^http:\/\//, "https://");
  return trimmed;
}

export function firstUrl(value: unknown): string | undefined {
  if (typeof value === "string") {
    return /^https?:\/\//i.test(value.trim()) ? normalizeUrl(value) : undefined;
  }
  if (Array.isArray(value)) {
    for (const item of value) {
      const url = firstUrl(item);
      if (url) return url;
    }
    return undefined;
  }
  if (value && typeof value === "object") {
    for (const item of Object.values(value as Record<string, unknown>)) {
      const url = firstUrl(item);
      if (url) return url;
    }
  }
  return undefined;
}

export function referenceId(url: string) {
  return createHash("sha256").update(url).digest("hex").slice(0, 16);
}

export function relevanceScore(reference: SearchReference, angle: CreationAngle) {
  const text = `${reference.title} ${reference.description}`.toLowerCase();
  const keywords = (angle.searchKeywords ?? [])
    .map((keyword) => keyword.trim().toLowerCase())
    .filter(Boolean);
  return keywords.reduce((score, keyword) => score + (text.includes(keyword) ? 1 : 0), 0);
}

export async function mapWithConcurrency<T, R>(
  items: T[],
  limit: number,
  fn: (item: T, index: number) => Promise<R>,
) {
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
