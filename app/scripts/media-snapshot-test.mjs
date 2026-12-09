import Database from "better-sqlite3";
import { readdir, stat } from "node:fs/promises";
import { dirname, join, resolve } from "node:path";
import { fileURLToPath } from "node:url";

const appRoot = resolve(dirname(fileURLToPath(import.meta.url)), "..");
const database = new Database(process.env.AUTH_DATABASE_PATH ?? "./data/auth.sqlite");
const mediaRoot = join(appRoot, "data", "reference-media");

const targets = await (await fetch("http://127.0.0.1:9222/json")).json();
const page = targets.find((target) => target.type === "page" && target.url.includes("localhost:3000"));
if (!page) {
  console.error("找不到调试页面。");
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
function send(method, params = {}, timeoutMs = 180000) {
  return new Promise((resolve, reject) => {
    const id = ++nextId;
    const timer = setTimeout(() => { pending.delete(id); reject(new Error("CDP timeout: " + method)); }, timeoutMs);
    pending.set(id, (message) => { clearTimeout(timer); resolve(message); });
    socket.send(JSON.stringify({ id, method, params }));
  });
}
async function evaluate(expression, timeoutMs = 180000) {
  const result = await send("Runtime.evaluate", { expression, returnByValue: true, awaitPromise: true }, timeoutMs);
  if (result.result?.exceptionDetails) {
    throw new Error(result.result.exceptionDetails.exception?.description ?? result.result.exceptionDetails.text);
  }
  return result.result?.result?.value;
}

async function browserFetch(url, options = {}) {
  return JSON.parse(await evaluate(`(async () => {
    const response = await fetch(${JSON.stringify(url)}, ${JSON.stringify(options)});
    const text = await response.text();
    return JSON.stringify({ status: response.status, type: response.headers.get("content-type"), body: text });
  })()`));
}

async function browserStatus(url) {
  return JSON.parse(await evaluate(`(async () => {
    const response = await fetch(${JSON.stringify(url)});
    const blob = await response.blob();
    return JSON.stringify({ status: response.status, type: response.headers.get("content-type"), size: blob.size });
  })()`));
}

const payload = {
  title: "媒体快照测试",
  originalIdea: "我想分享第一次独自旅行的经验，但不知道从哪里讲起。",
  confirmedSummary: "分享第一次独自旅行的经历，重点呈现出发前的犹豫和到达后的感受。",
  platform: "抖音",
  format: "视频",
  clarifications: [],
  angles: [
    { title: "出发前一晚，我把行李箱开了三次", opening: "你第一次独自旅行前，是不是也把行李打开又合上？", structure: ["开场：行李箱前的犹豫", "中段：反复检查证件与路线", "结尾：先出发再说"], draft: "脚本 A", materials: ["行李箱特写", "车票照片"], platformAdvice: "前 3 秒用问句制造共鸣", searchKeywords: ["第一次独自旅行", "出发前焦虑", "行李箱", "一个人旅行"] },
    { title: "我在便利店门口站了十分钟", opening: "独自旅行最紧张的时刻，可能只是走进一家便利店。", structure: ["开场：陌生街道", "中段：站在门口", "结尾：推门之后"], draft: "脚本 B", materials: ["便利店夜景", "手部特写"], platformAdvice: "具体场景代替抽象感受", searchKeywords: ["独自旅行紧张", "一个人出门", "社恐旅行", "旅行初体验"] },
    { title: "我差点退票，是三个小瞬间把我留下的", opening: "出发前我差点退票。", structure: ["开场：退票页面", "中段：三个瞬间", "结尾：先出发再勇敢"], draft: "脚本 C", materials: ["退票录屏", "车站广播"], platformAdvice: "三个瞬间递进", searchKeywords: ["独自旅行犹豫", "出发前准备", "情绪向vlog", "一个人旅行"] },
  ],
  references: [],
};

await send("Page.enable");
await send("Page.navigate", { url: "http://localhost:3000/account" });
await new Promise((resolve) => setTimeout(resolve, 1500));

const created = await browserFetch("/api/history", {
  method: "POST",
  headers: { "Content-Type": "application/json" },
  body: JSON.stringify(payload),
});
console.log("createRecord=" + created.status);
if (created.status !== 201) process.exit(1);
const recordId = JSON.parse(created.body).id;

const referenceResult = await browserFetch("/api/references", {
  method: "POST",
  headers: { "Content-Type": "application/json" },
  body: JSON.stringify({ recordId }),
});
console.log("referenceStatus=" + referenceResult.status);
const references = JSON.parse(referenceResult.body).references ?? [];
const local = references.filter((item) => item.imageUrl?.startsWith("/api/references/media/"));
console.log("referenceCount=" + references.length);
console.log("localSnapshots=" + local.length);
console.log("sample=" + JSON.stringify(local.slice(0, 2).map((item) => ({
  title: item.title.slice(0, 40),
  imageUrl: item.imageUrl,
  hasSource: Boolean(item.imageSourceUrl),
  expires: item.mediaExpiresAt,
}))));

const directory = join(mediaRoot, recordId);
const filesBefore = await readdir(directory).catch(() => []);
console.log("mediaFiles=" + filesBefore.length);

if (local[0]) {
  const media = await browserStatus(local[0].imageUrl);
  console.log("mediaFetch=" + media.status + " " + media.type + " " + media.size + "b");
  const target = local[0];
  const row = database.prepare("SELECT referencesJson FROM creation_records WHERE id = ?").get(recordId);
  const stored = JSON.parse(row.referencesJson);
  const expired = stored.find((item) => item.id === target.id);
  expired.mediaExpiresAt = new Date(Date.now() - 86_400_000).toISOString();
  database.prepare("UPDATE creation_records SET referencesJson = ? WHERE id = ?").run(JSON.stringify(stored), recordId);

  const expiredFetch = await browserStatus(target.imageUrl);
  console.log("expiredFetch=" + expiredFetch.status);
  const filesAfter = await readdir(directory).catch(() => []);
  console.log("expiredFileRemoved=" + !filesAfter.some((file) => file.startsWith(target.id)));

  const history = await browserFetch("/api/history");
  const record = JSON.parse(history.body).records.find((item) => item.id === recordId);
  const remaining = record?.references?.find((item) => item.id === target.id);
  console.log("textRetained=" + Boolean(remaining?.title && remaining?.takeaway));
}

const deleted = await browserFetch(`/api/history/${recordId}`, { method: "DELETE" });
console.log("deleteRecord=" + deleted.status);
const directoryExists = await stat(directory).then(() => true).catch(() => false);
console.log("mediaDirectoryRemoved=" + !directoryExists);

socket.close();
database.close();
