import { createHash } from "node:crypto";
import { mkdir, readFile, unlink, writeFile } from "node:fs/promises";
import { join } from "node:path";

const avatarDirectory = join(process.cwd(), "data", "avatars");

const contentTypes = {
  jpg: "image/jpeg",
  png: "image/png",
  webp: "image/webp",
} as const;

export type AvatarExtension = keyof typeof contentTypes;

function avatarPath(userId: string, extension: AvatarExtension) {
  const fileName = createHash("sha256").update(userId).digest("hex");
  return join(avatarDirectory, `${fileName}.${extension}`);
}

export function detectImageType(bytes: Buffer): AvatarExtension | null {
  if (bytes.length >= 3 && bytes[0] === 0xff && bytes[1] === 0xd8 && bytes[2] === 0xff) {
    return "jpg";
  }
  if (
    bytes.length >= 8 &&
    bytes[0] === 0x89 && bytes[1] === 0x50 && bytes[2] === 0x4e && bytes[3] === 0x47 &&
    bytes[4] === 0x0d && bytes[5] === 0x0a && bytes[6] === 0x1a && bytes[7] === 0x0a
  ) {
    return "png";
  }
  if (
    bytes.length >= 12 &&
    bytes.toString("ascii", 0, 4) === "RIFF" &&
    bytes.toString("ascii", 8, 12) === "WEBP"
  ) {
    return "webp";
  }
  return null;
}

export async function saveAvatar(userId: string, bytes: Buffer, extension: AvatarExtension) {
  await mkdir(avatarDirectory, { recursive: true });
  await writeFile(avatarPath(userId, extension), bytes);
  await removeAvatarFiles(userId, extension);
}

export async function findAvatar(userId: string) {
  for (const extension of Object.keys(contentTypes) as AvatarExtension[]) {
    try {
      const data = await readFile(avatarPath(userId, extension));
      return { data, contentType: contentTypes[extension] };
    } catch {
      // Try the next supported extension.
    }
  }
  return null;
}

export async function removeAvatarFiles(userId: string, keep?: AvatarExtension) {
  for (const extension of Object.keys(contentTypes) as AvatarExtension[]) {
    if (extension === keep) continue;
    try {
      await unlink(avatarPath(userId, extension));
    } catch {
      // Missing files are fine.
    }
  }
}
