import Database from "better-sqlite3";
import { randomUUID } from "node:crypto";

const dbPath = process.env.AUTH_DATABASE_PATH ?? "./data/auth.sqlite";
const database = new Database(dbPath);
const phone = process.env.ADMIN_PHONE?.trim();
const user = phone
  ? database.prepare('SELECT id FROM "user" WHERE phoneNumber = ?').get(phone)
  : database.prepare('SELECT id FROM "user" LIMIT 1').get();

if (!user) {
  console.error("找不到测试用户。");
  process.exit(1);
}

const recordId = randomUUID();
const now = new Date().toISOString();
database.prepare(
  `INSERT INTO creation_records
    (id, userId, title, originalIdea, clarificationsJson, confirmedSummary, platform, format,
     anglesJson, referencesJson, searchText, createdAt, updatedAt, referencesCheckedAt)
   VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
).run(
  recordId,
  user.id,
  "缓存测试",
  "缓存测试",
  "[]",
  "缓存测试",
  "抖音",
  "视频",
  "[]",
  "[]",
  "缓存测试",
  now,
  now,
  now,
);

const targets = await (await fetch("http://127.0.0.1:9222/json")).json();
const page = targets.find((target) => target.type === "page" && target.url.includes("localhost:3000"));
if (!page) {
  console.error("找不到调试页面。");
  database.prepare("DELETE FROM creation_records WHERE id = ?").run(recordId);
  process.exit(1);
}

const socket = new WebSocket(page.webSocketDebuggerUrl);
await new Promise((resolve, reject) => {
  socket.onopen = resolve;
  socket.onerror = reject;
});

let nextId = 0;
const pending = new Map();
socket.onmessage = (event) => {
  const message = JSON.parse(event.data);
  if (message.id && pending.has(message.id)) {
    pending.get(message.id)(message);
    pending.delete(message.id);
  }
};

function send(method, params = {}) {
  return new Promise((resolve) => {
    const id = ++nextId;
    pending.set(id, resolve);
    socket.send(JSON.stringify({ id, method, params }));
  });
}

const startedAt = Date.now();
const result = await send("Runtime.evaluate", {
  expression: `(async () => {
    const response = await fetch("/api/references", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ recordId: ${JSON.stringify(recordId)} })
    });
    return JSON.stringify({ status: response.status, body: await response.json() });
  })()`,
  returnByValue: true,
  awaitPromise: true,
});

const elapsedMs = Date.now() - startedAt;
const parsed = JSON.parse(result.result.result.value);
console.log("status=" + parsed.status);
console.log("elapsedMs=" + elapsedMs);
console.log("notice=" + JSON.stringify(parsed.body.notice));
console.log("references=" + (parsed.body.references?.length ?? 0));

socket.close();
database.prepare("DELETE FROM creation_records WHERE id = ?").run(recordId);
database.close();
