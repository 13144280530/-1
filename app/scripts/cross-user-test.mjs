import { hashPassword } from "better-auth/crypto";
import Database from "better-sqlite3";
import { randomUUID } from "node:crypto";
import { mkdir, rm, stat, writeFile } from "node:fs/promises";
import { dirname, join, resolve } from "node:path";
import { fileURLToPath } from "node:url";

const appRoot = resolve(dirname(fileURLToPath(import.meta.url)), "..");
const database = new Database(process.env.AUTH_DATABASE_PATH ?? "./data/auth.sqlite");
const baseUrl = "http://localhost:3000";
const password = "TestPass123!";
const passwordHash = await hashPassword(password);
const now = new Date().toISOString();
const future = new Date(Date.now() + 30 * 24 * 60 * 60 * 1_000).toISOString();

function createUser(phoneNumber, email, name) {
  const id = randomUUID();
  database.prepare(
    'INSERT INTO "user" (id, name, email, emailVerified, image, createdAt, updatedAt, phoneNumber, phoneNumberVerified) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)',
  ).run(id, name, email, 1, null, now, now, phoneNumber, 1);
  database.prepare(
    "INSERT INTO account (id, accountId, providerId, userId, password, createdAt, updatedAt) VALUES (?, ?, ?, ?, ?, ?, ?)",
  ).run(randomUUID(), id, "credential", id, passwordHash, now, now);
  return id;
}

function insertRecord(userId, title, references = []) {
  const id = randomUUID();
  database.prepare(
    `INSERT INTO creation_records
      (id, userId, title, originalIdea, clarificationsJson, confirmedSummary, platform, format,
       anglesJson, referencesJson, searchText, createdAt, updatedAt)
     VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
  ).run(id, userId, title, title, "[]", title, "抖音", "视频", "[]", JSON.stringify(references), title.toLowerCase(), now, now);
  return id;
}

async function signIn(phoneNumber) {
  const response = await fetch(`${baseUrl}/api/auth/sign-in/phone-number`, {
    method: "POST",
    headers: { "Content-Type": "application/json", "Origin": baseUrl },
    body: JSON.stringify({ phoneNumber, password }),
  });
  const body = await response.text();
  const cookies = response.headers.getSetCookie?.() ?? [];
  return { status: response.status, body, cookie: cookies.map((cookie) => cookie.split(";")[0]).join("; ") };
}

async function api(cookie, path, options = {}) {
  const response = await fetch(`${baseUrl}${path}`, {
    ...options,
    headers: { "Cookie": cookie, ...(options.headers ?? {}) },
  });
  const text = await response.text();
  return { status: response.status, text };
}

const owner = database.prepare(
  'SELECT id FROM "user" WHERE phoneNumber = ?',
).get(process.env.ADMIN_PHONE?.trim() ?? "");

const targets = await (await fetch("http://127.0.0.1:9222/json")).json();
const page = targets.find((target) => target.type === "page" && target.url.includes("localhost:3000"));
if (!page || !owner) {
  console.error("找不到调试页面或主账号。");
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
async function cdpJson(url) {
  return JSON.parse(await evaluate(`(async () => {
    const response = await fetch(${JSON.stringify(url)}, { cache: "no-store" });
    return JSON.stringify({ status: response.status, body: await response.text() });
  })()`));
}
async function cdpStatus(url) {
  return evaluate(`(async () => {
    const response = await fetch(${JSON.stringify(url)}, { cache: "no-store" });
    const blob = await response.blob();
    return response.status + " " + (response.headers.get("content-type") ?? "") + " " + blob.size;
  })()`);
}
async function cdpDelete(url) {
  return JSON.parse(await evaluate(`(async () => {
    const response = await fetch(${JSON.stringify(url)}, { method: "DELETE", cache: "no-store" });
    return JSON.stringify({ status: response.status, body: await response.text() });
  })()`));
}

const userB = createUser("+8613900000001", "cross-b@example.test", "测试用户B");
const userC = createUser("+8613900000002", "cross-c@example.test", "测试用户C");
const aRecord = randomUUID();
const aReferenceId = randomUUID().replace(/-/g, "").slice(0, 16);
const aReferences = [{
  id: aReferenceId,
  angleIndex: 0,
  title: "A 的参考",
  url: "https://example.com/a",
  source: "小红书",
  description: "A",
  takeaway: "A",
  imageUrl: `/api/references/media/${aRecord}/${aReferenceId}`,
  imageSourceUrl: "https://example.com/a.jpg",
  mediaCapturedAt: now,
  mediaExpiresAt: future,
}];
const aDirectory = join(appRoot, "data", "reference-media", aRecord);
await mkdir(aDirectory, { recursive: true });
await writeFile(join(aDirectory, `${aReferenceId}.webp`), Buffer.from([0x52, 0x49, 0x46, 0x46, 0, 0, 0, 0, 0x57, 0x45, 0x42, 0x50]));
database.prepare(
  `INSERT INTO creation_records
    (id, userId, title, originalIdea, clarificationsJson, confirmedSummary, platform, format,
     anglesJson, referencesJson, searchText, createdAt, updatedAt)
   VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
).run(aRecord, owner.id, "A-私有记录", "A-私有记录", "[]", "A", "抖音", "视频", "[]", JSON.stringify(aReferences), "a-私有记录", now, now);
const bRecord = insertRecord(userB, "B-私有记录");

await send("Page.enable");
await send("Page.navigate", { url: `${baseUrl}/account` });
await new Promise((resolve) => setTimeout(resolve, 1200));

const ownerHistory = await cdpJson("/api/history");
const ownerRecords = JSON.parse(ownerHistory.body).records ?? [];
console.log("ownerSeesOwn=" + ownerRecords.some((record) => record.id === aRecord));
console.log("ownerDoesNotSeeB=" + !ownerRecords.some((record) => record.id === bRecord));
console.log("ownerMediaStatus=" + await cdpStatus(`/api/references/media/${aRecord}/${aReferenceId}`));

const bSession = await signIn("+8613900000001");
console.log("bSignIn=" + bSession.status + " hasCookie=" + Boolean(bSession.cookie));
if (bSession.status !== 200 || !bSession.cookie) {
  console.error(bSession.body);
  process.exit(1);
}

const bHistory = await api(bSession.cookie, "/api/history");
const bRecords = JSON.parse(bHistory.text).records ?? [];
console.log("bSeesOwn=" + bRecords.some((record) => record.id === bRecord));
console.log("bDoesNotSeeA=" + !bRecords.some((record) => record.id === aRecord));

const bSearchA = await api(bSession.cookie, `/api/history?q=${encodeURIComponent("A-私有")}`);
console.log("bSearchACount=" + (JSON.parse(bSearchA.text).records ?? []).length);
const bSearchB = await api(bSession.cookie, `/api/history?q=${encodeURIComponent("B-私有")}`);
console.log("bSearchBCount=" + (JSON.parse(bSearchB.text).records ?? []).length);

const bExport = await api(bSession.cookie, "/api/history/export?format=json");
const bExportJson = JSON.parse(bExport.text);
console.log("bExportCount=" + bExportJson.count + " onlyB=" + bExportJson.records.every((record) => record.id === bRecord));

const bStats = await api(bSession.cookie, "/api/history/stats");
console.log("bStats=" + bStats.text);

const bDeleteA = await api(bSession.cookie, `/api/history/${aRecord}`, { method: "DELETE" });
console.log("bDeleteA=" + bDeleteA.status);
console.log("bMediaA=" + (await api(bSession.cookie, `/api/references/media/${aRecord}/${aReferenceId}`)).status);

const ownerDeleteB = await cdpDelete(`/api/history/${bRecord}`);
console.log("ownerDeleteB=" + ownerDeleteB.status);

const bDeleteB = await api(bSession.cookie, `/api/history/${bRecord}`, { method: "DELETE" });
console.log("bDeleteOwn=" + bDeleteB.status);
console.log("aRecordStillExists=" + Boolean(database.prepare("SELECT 1 FROM creation_records WHERE id = ?").get(aRecord)));

const ownerDeleteA = await cdpDelete(`/api/history/${aRecord}`);
console.log("ownerDeleteA=" + ownerDeleteA.status);
console.log("aMediaDirRemoved=" + !(await stat(aDirectory).then(() => true).catch(() => false)));

const cRecord = insertRecord(userC, "C-私有记录");
const cDirectory = join(appRoot, "data", "reference-media", cRecord);
await mkdir(cDirectory, { recursive: true });
await writeFile(join(cDirectory, "file.webp"), Buffer.from([0x52, 0x49, 0x46, 0x46, 0, 0, 0, 0, 0x57, 0x45, 0x42, 0x50]));
const cSession = await signIn("+8613900000002");
console.log("cSignIn=" + cSession.status);
const cDelete = await api(cSession.cookie, "/api/account/delete", {
  method: "POST",
  headers: { "Content-Type": "application/json" },
  body: JSON.stringify({ password, confirmation: "注销" }),
});
console.log("cDeleteAccount=" + cDelete.status);
console.log("cUserGone=" + !database.prepare('SELECT 1 FROM "user" WHERE id = ?').get(userC));
console.log("cRecordsGone=" + !database.prepare("SELECT 1 FROM creation_records WHERE userId = ?").get(userC));
console.log("cMediaDirRemoved=" + !(await stat(cDirectory).then(() => true).catch(() => false)));
const cSignInAgain = await signIn("+8613900000002");
console.log("cSignInAfterDelete=" + cSignInAgain.status);

database.prepare('DELETE FROM "user" WHERE id = ?').run(userB);
database.prepare("DELETE FROM creation_records WHERE id = ?").run(aRecord);
await rm(aDirectory, { recursive: true, force: true });
await rm(cDirectory, { recursive: true, force: true });

socket.close();
database.close();
