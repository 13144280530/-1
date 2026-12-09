import Database from "better-sqlite3";

const database = new Database(process.env.AUTH_DATABASE_PATH ?? "./data/auth.sqlite");
const user = database.prepare('SELECT id FROM "user" LIMIT 1').get();
if (!user) {
  console.error("找不到测试用户。");
  process.exit(1);
}

const targets = await (await fetch("http://127.0.0.1:9222/json")).json();
const page = targets.find((target) => target.type === "page" && target.url.includes("localhost:3000"));
if (!page) {
  console.error("找不到调试页面。");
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

function send(method, params = {}, timeoutMs = 30000) {
  return new Promise((resolve, reject) => {
    const id = ++nextId;
    const timer = setTimeout(() => {
      pending.delete(id);
      reject(new Error("CDP timeout: " + method));
    }, timeoutMs);
    pending.set(id, (message) => {
      clearTimeout(timer);
      resolve(message);
    });
    socket.send(JSON.stringify({ id, method, params }));
  });
}

async function evaluate(expression, timeoutMs = 30000) {
  const result = await send("Runtime.evaluate", { expression, returnByValue: true, awaitPromise: true }, timeoutMs);
  if (result.result?.exceptionDetails) {
    throw new Error(result.result.exceptionDetails.exception?.description ?? result.result.exceptionDetails.text);
  }
  return result.result?.result?.value;
}

const sleep = (ms) => new Promise((resolve) => setTimeout(resolve, ms));

async function waitFor(predicate, timeoutMs = 30000) {
  const deadline = Date.now() + timeoutMs;
  while (Date.now() < deadline) {
    if (await predicate()) return true;
    await sleep(500);
  }
  return false;
}

function setTextarea(id, value) {
  return evaluate(`(() => {
    const textarea = document.getElementById(${JSON.stringify(id)});
    if (!textarea) return "missing";
    const setter = Object.getOwnPropertyDescriptor(HTMLTextAreaElement.prototype, "value").set;
    setter.call(textarea, ${JSON.stringify(value)});
    textarea.dispatchEvent(new Event("input", { bubbles: true }));
    return "ok";
  })()`);
}

function clickButton(text) {
  return evaluate(`(() => {
    const button = [...document.querySelectorAll("button")].find((item) => item.textContent.includes(${JSON.stringify(text)}));
    if (!button) return "missing:" + ${JSON.stringify(text)};
    button.click();
    return "clicked";
  })()`);
}

async function setupMocks() {
  await evaluate(`(() => {
    window.__realFetch = window.fetch.bind(window);
    window.__generateStatuses = [];
    window.fetch = async (url, options) => {
      const target = String(url);
      if (target.includes("/api/ideation/clarify")) {
        return new Response(JSON.stringify({
          status: "summary",
          question: "",
          summary: "分享第一次独自旅行的经历，重点呈现出发前的犹豫和到达后的感受。"
        }), { status: 200, headers: { "Content-Type": "application/json" } });
      }
      if (target.includes("/api/references")) {
        return new Response(JSON.stringify({ references: [], notice: "测试已关闭参考检索。" }), {
          status: 200,
          headers: { "Content-Type": "application/json" }
        });
      }
      if (target.includes("/api/ideation/generate")) {
        const response = await window.__realFetch(url, options);
        window.__generateStatuses.push(response.status);
        return response;
      }
      return window.__realFetch(url, options);
    };
    return "mocked";
  })()`);
}

async function runPlan() {
  await send("Page.navigate", { url: "http://localhost:3000/" });
  await sleep(1500);
  await setupMocks();
  await setTextarea("idea", "我想分享第一次独自旅行的经验，但不知道从哪里讲起。");
  await clickButton("开始梳理");
  await waitFor(async () => evaluate('Boolean(document.getElementById("summary"))'), 10000);
  await clickButton("确认并继续");
  await waitFor(async () => (await evaluate("document.body.innerText")).includes("需求已确认"), 10000);
  await clickButton("抖音");
  await clickButton("视频");
  await clickButton("生成方案");
}

function entitlement() {
  return database.prepare("SELECT freeTrialUsed, creditBalance FROM user_entitlements WHERE userId = ?").get(user.id);
}

await send("Page.enable");
await send("Network.enable").catch(() => null);
await send("Network.deleteCookies", { name: "lg_device", url: "http://localhost:3000/" }).catch(() => null);

database.prepare("UPDATE user_entitlements SET freeTrialUsed = 0, creditBalance = 0 WHERE userId = ?").run(user.id);
database.prepare("DELETE FROM device_trials").run();
console.log("entitlementStart=" + JSON.stringify(entitlement()));
console.log("deviceTrialsStart=" + database.prepare("SELECT COUNT(*) AS count FROM device_trials").get().count);

// Plan 1: free trial on a new device.
await runPlan();
const firstReady = await waitFor(async () => evaluate('Boolean(document.getElementById("result"))'), 90000);
const firstStatuses = await evaluate("JSON.stringify(window.__generateStatuses)");
console.log("plan1Ready=" + firstReady + " statuses=" + firstStatuses);
console.log("entitlementAfterPlan1=" + JSON.stringify(entitlement()));
console.log("deviceTrialsAfterPlan1=" + database.prepare("SELECT COUNT(*) AS count FROM device_trials").get().count);

// Simulate a new account on the same device by resetting the account's trial.
database.prepare("UPDATE user_entitlements SET freeTrialUsed = 0, creditBalance = 0 WHERE userId = ?").run(user.id);
console.log("entitlementReset=" + JSON.stringify(entitlement()));

// Plan 2: account trial reset, but the device already consumed a trial.
await runPlan();
const deviceBlocked = await waitFor(async () => (await evaluate("document.body.innerText")).includes("该设备"), 20000);
const secondStatuses = await evaluate("JSON.stringify(window.__generateStatuses)");
console.log("plan2DeviceBlocked=" + deviceBlocked + " statuses=" + secondStatuses);
console.log("entitlementAfterPlan2=" + JSON.stringify(entitlement()));
console.log("deviceTrialsAfterPlan2=" + database.prepare("SELECT COUNT(*) AS count FROM device_trials").get().count);

const history = JSON.parse(await evaluate('(async () => JSON.stringify(await (await fetch("/api/history", { cache: "no-store" })).json()))()'));
const testRecords = (history.records ?? []).filter((record) => record.originalIdea === "我想分享第一次独自旅行的经验，但不知道从哪里讲起。");
for (const record of testRecords) {
  await evaluate(`fetch("/api/history/${record.id}", { method: "DELETE" })`);
}
console.log("testRecordsDeleted=" + testRecords.length);

socket.close();
database.close();
