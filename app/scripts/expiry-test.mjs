import Database from "better-sqlite3";
import { randomUUID } from "node:crypto";
import { mkdir, readdir, rm, stat, writeFile } from "node:fs/promises";
import { dirname, join, resolve } from "node:path";
import { fileURLToPath } from "node:url";

const appRoot = resolve(dirname(fileURLToPath(import.meta.url)), "..");
const database = new Database(process.env.AUTH_DATABASE_PATH ?? "./data/auth.sqlite");
const user = database.prepare('SELECT id FROM "user" LIMIT 1').get();
if (!user) {
  console.error("找不到测试用户。");
  process.exit(1);
}

const recordId = randomUUID();
const referenceId = randomUUID().replace(/-/g, "").slice(0, 16);
const now = new Date().toISOString();
const old = new Date(Date.now() - 60_000).toISOString();
const directory = join(appRoot, "data", "reference-media", recordId);
await mkdir(directory, { recursive: true });
await writeFile(join(directory, `${referenceId}.webp`), Buffer.from([0x52, 0x49, 0x46, 0x46, 0, 0, 0, 0, 0x57, 0x45, 0x42, 0x50]));

const references = [{
  id: referenceId,
  angleIndex: 0,
  title: "到期测试参考",
  url: "https://www.xiaohongshu.com/explore/test",
  source: "小红书",
  description: "到期测试",
  takeaway: "文字保留测试",
  imageUrl: `/api/references/media/${recordId}/${referenceId}`,
  imageSourceUrl: "https://example.com/test.jpg",
  mediaCapturedAt: old,
  mediaExpiresAt: old,
}];

database.prepare(
  `INSERT INTO creation_records
    (id, userId, title, originalIdea, clarificationsJson, confirmedSummary, platform, format,
     anglesJson, referencesJson, searchText, createdAt, updatedAt, referencesCheckedAt)
   VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
).run(
  recordId,
  user.id,
  "到期测试",
  "到期测试",
  "[]",
  "到期测试",
  "抖音",
  "视频",
  "[]",
  JSON.stringify(references),
  "到期测试",
  now,
  now,
  now,
);

const targets = await (await fetch("http://127.0.0.1:9222/json")).json();
const page = targets.find((target) => target.type === "page" && target.url.includes("localhost:3000"));
if (!page) {
  console.error("找不到调试页面。");
  database.prepare("DELETE FROM creation_records WHERE id = ?").run(recordId);
  await rm(directory, { recursive: true, force: true });
  process.exit(1);
}

const socket = new WebSocket(page.webSocketDebuggerUrl);
await new Promise((resolve, reject) => { socket.onopen = resolve; socket.onerror = reject; });
let nextId = 0;
const pending = new Map();
socket.onmessage = (event) => {
  const message = JSON.parse(event.data);
  if (message.id && pending.has(message.id)) { pending.get(message.id)(message); pending.delete(message.id); }
};
function send(method, params = {}, timeoutMs = 30000) {
  return new Promise((resolve, reject) => {
    const id = ++nextId;
    const timer = setTimeout(() => { pending.delete(id); reject(new Error("CDP timeout: " + method)); }, timeoutMs);
    pending.set(id, (message) => { clearTimeout(timer); resolve(message); });
    socket.send(JSON.stringify({ id, method, params }));
  });
}
async function evaluate(expression, timeoutMs = 30000) {
  const result = await send("Runtime.evaluate", { expression, returnByValue: true, awaitPromise: true }, timeoutMs);
  if (result.result?.exceptionDetails) throw new Error(result.result.exceptionDetails.text);
  return result.result?.result?.value;
}

await send("Page.enable");
await send("Page.navigate", { url: "http://localhost:3000/account" });
await new Promise((resolve) => setTimeout(resolve, 1200));

const mediaStatus = await evaluate(`(async () => {
  const response = await fetch(${JSON.stringify(`/api/references/media/${recordId}/${referenceId}`)}, { cache: "no-store" });
  return response.status;
})()`);
console.log("mediaStatusAfterExpiry=" + mediaStatus);

const filesAfter = await readdir(directory).catch(() => []);
console.log("expiredFileRemoved=" + !filesAfter.some((file) => file.startsWith(referenceId)));

const history = JSON.parse(await evaluate('(async () => JSON.stringify(await (await fetch("/api/history", { cache: "no-store" })).json()))()'));
const record = history.records.find((item) => item.id === recordId);
const reference = record?.references?.find((item) => item.id === referenceId);
console.log("textRetained=" + Boolean(reference?.title === "到期测试参考" && reference?.takeaway === "文字保留测试"));

const deleteStatus = await evaluate(`fetch("/api/history/${recordId}", { method: "DELETE" }).then((r) => r.status)`);
console.log("deleteRecord=" + deleteStatus);
const directoryExists = await stat(directory).then(() => true).catch(() => false);
console.log("mediaDirectoryRemoved=" + !directoryExists);

socket.close();
database.close();
