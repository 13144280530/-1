import { mkdir, readFile, readdir, rm, stat, unlink, writeFile } from "node:fs/promises";
import { join } from "node:path";
import { detectImageType, type AvatarExtension } from "@/lib/avatars";

const mediaRoot = join(process.cwd(), "data", "reference-media");
const maxBytes = 3 * 1024 * 1024;
const userAgent = "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/131.0.0.0 Safari/537.36";

const contentTypes: Record<AvatarExtension, string> = {
  jpg: "image/jpeg",
  png: "image/png",
  webp: "image/webp",
};

function safeSegment(value: string) {
  return /^[A-Za-z0-9_-]+$/.test(value) ? value : "";
}

function recordDirectory(recordId: string) {
  return join(mediaRoot, safeSegment(recordId));
}

function mediaPath(recordId: string, referenceId: string, extension: AvatarExtension) {
  return join(recordDirectory(recordId), `${safeSegment(referenceId)}.${extension}`);
}

export async function saveReferenceMedia(recordId: string, referenceId: string, sourceUrl: string) {
  const safeRecord = safeSegment(recordId);
  const safeReference = safeSegment(referenceId);
  if (!safeRecord || !safeReference) return null;

  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), 15_000);
  try {
    const response = await fetch(sourceUrl, {
      headers: { "User-Agent": userAgent, "Accept": "image/*" },
      redirect: "follow",
      signal: controller.signal,
    });
    if (!response.ok) return null;

    const bytes = Buffer.from(await response.arrayBuffer());
    if (!bytes.length || bytes.length > maxBytes) return null;

    const extension = detectImageType(bytes);
    if (!extension) return null;

    await mkdir(recordDirectory(safeRecord), { recursive: true });
    await removeReferenceMediaFile(safeRecord, safeReference);
    await writeFile(mediaPath(safeRecord, safeReference, extension), bytes);

    const capturedAt = new Date();
    const expiresAt = new Date(capturedAt);
    expiresAt.setFullYear(expiresAt.getFullYear() + 1);

    return {
      mediaUrl: `/api/references/media/${safeRecord}/${safeReference}`,
      imageSourceUrl: sourceUrl,
      mediaCapturedAt: capturedAt.toISOString(),
      mediaExpiresAt: expiresAt.toISOString(),
    };
  } catch {
    return null;
  } finally {
    clearTimeout(timer);
  }
}

export async function findReferenceMedia(recordId: string, referenceId: string) {
  const safeRecord = safeSegment(recordId);
  const safeReference = safeSegment(referenceId);
  if (!safeRecord || !safeReference) return null;

  for (const extension of Object.keys(contentTypes) as AvatarExtension[]) {
    try {
      const data = await readFile(mediaPath(safeRecord, safeReference, extension));
      return { data, contentType: contentTypes[extension] };
    } catch {
      // Try the next supported extension.
    }
  }
  return null;
}

export async function removeReferenceMediaFile(recordId: string, referenceId: string) {
  const safeRecord = safeSegment(recordId);
  const safeReference = safeSegment(referenceId);
  if (!safeRecord || !safeReference) return;

  for (const extension of Object.keys(contentTypes) as AvatarExtension[]) {
    try {
      await unlink(mediaPath(safeRecord, safeReference, extension));
    } catch {
      // Missing files are fine.
    }
  }
}

export async function removeRecordMedia(recordId: string) {
  const safeRecord = safeSegment(recordId);
  if (!safeRecord) return;
  await rm(recordDirectory(safeRecord), { recursive: true, force: true }).catch(() => undefined);
}

export async function cleanupExpiredReferenceMedia(maxAgeMs = 365 * 24 * 60 * 60 * 1_000) {
  const directories = await readdir(mediaRoot, { withFileTypes: true }).catch(() => []);
  let removed = 0;

  for (const directory of directories) {
    if (!directory.isDirectory()) continue;
    const directoryPath = join(mediaRoot, directory.name);
    const files = await readdir(directoryPath).catch(() => []);

    for (const file of files) {
      const filePath = join(directoryPath, file);
      const info = await stat(filePath).catch(() => null);
      if (info && Date.now() - info.mtimeMs > maxAgeMs) {
        await unlink(filePath).catch(() => undefined);
        removed += 1;
      }
    }

    const remaining = await readdir(directoryPath).catch(() => []);
    if (!remaining.length) await rm(directoryPath, { recursive: true, force: true }).catch(() => undefined);
  }

  return removed;
}
