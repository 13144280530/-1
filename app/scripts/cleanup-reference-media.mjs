import { readdir, rmdir, stat, unlink } from "node:fs/promises";
import { dirname, join, resolve } from "node:path";
import { fileURLToPath } from "node:url";

const appRoot = resolve(dirname(fileURLToPath(import.meta.url)), "..");
const mediaRoot = join(appRoot, "data", "reference-media");
const maxAgeMs = 365 * 24 * 60 * 60 * 1_000;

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
  if (!remaining.length) await rmdir(directoryPath).catch(() => undefined);
}

console.log(`removed ${removed} expired reference media file(s)`);
