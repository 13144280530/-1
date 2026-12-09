import { hashPassword } from "better-auth/crypto";
import Database from "better-sqlite3";
import { randomUUID } from "node:crypto";

const database = new Database(process.env.AUTH_DATABASE_PATH ?? "./data/auth.sqlite");
const baseUrl = "http://localhost:3000";
const phoneNumber = "+8613900000004";
const password = "InitPass123!";
const now = new Date().toISOString();

async function signIn() {
  const response = await fetch(`${baseUrl}/api/auth/sign-in/phone-number`, {
    method: "POST",
    headers: { "Content-Type": "application/json", "Origin": baseUrl },
    body: JSON.stringify({ phoneNumber, password }),
  });
  const body = await response.text();
  const cookies = response.headers.getSetCookie?.() ?? [];
  return { status: response.status, body, cookie: cookies.map((cookie) => cookie.split(";")[0]).join("; ") };
}

async function createMailbox() {
  const domains = await (await fetch("https://api.mail.tm/domains")).json();
  const domain = domains["hydra:member"]?.[0]?.domain;
  if (!domain) throw new Error("没有可用临时邮箱域名");
  const address = `lgtest${Date.now()}${Math.floor(Math.random() * 1000)}@${domain}`;
  const mailPassword = "MailPass123!";
  const accountResponse = await fetch("https://api.mail.tm/accounts", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ address, password: mailPassword }),
  });
  const account = await accountResponse.json();
  if (!accountResponse.ok) throw new Error("创建临时邮箱失败: " + JSON.stringify(account));
  const tokenResponse = await fetch("https://api.mail.tm/token", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ address, password: mailPassword }),
  });
  const tokenBody = await tokenResponse.json();
  if (!tokenResponse.ok) throw new Error("获取临时邮箱 token 失败");
  return { address, password: mailPassword, id: account.id, token: tokenBody.token };
}

async function pollVerification(mailbox, timeoutMs = 120000) {
  const deadline = Date.now() + timeoutMs;
  while (Date.now() < deadline) {
    const response = await fetch("https://api.mail.tm/messages", {
      headers: { "Authorization": `Bearer ${mailbox.token}` },
    });
    const data = await response.json();
    const messages = data["hydra:member"] ?? [];
    for (const message of messages) {
      const to = (message.to ?? []).map((item) => item.address?.toLowerCase());
      if (!to.includes(mailbox.address.toLowerCase())) continue;
      const detailResponse = await fetch(`https://api.mail.tm/messages/${message.id}`, {
        headers: { "Authorization": `Bearer ${mailbox.token}` },
      });
      const detail = await detailResponse.json();
      const text = [detail.text, ...(detail.html ?? [])].filter(Boolean).join("\n");
      return { subject: message.subject, text };
    }
    await new Promise((resolve) => setTimeout(resolve, 3000));
  }
  return null;
}

const userId = randomUUID();
const oldEmail = `old-${Date.now()}@example.test`;
database.prepare(
  'INSERT INTO "user" (id, name, email, emailVerified, image, createdAt, updatedAt, phoneNumber, phoneNumberVerified) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)',
).run(userId, "邮箱测试账号", oldEmail, 1, null, now, now, phoneNumber, 1);
database.prepare(
  "INSERT INTO account (id, accountId, providerId, userId, password, createdAt, updatedAt) VALUES (?, ?, ?, ?, ?, ?, ?)",
).run(randomUUID(), userId, "credential", userId, await hashPassword(password), now, now);

const mailbox = await createMailbox();
console.log("mailbox=" + mailbox.address);

const session = await signIn();
console.log("signIn=" + session.status);
const changeResponse = await fetch(`${baseUrl}/api/auth/change-email`, {
  method: "POST",
  headers: { "Content-Type": "application/json", "Origin": baseUrl, "Cookie": session.cookie },
  body: JSON.stringify({ newEmail: mailbox.address, callbackURL: "/account" }),
});
const changeBody = await changeResponse.text();
console.log("changeEmail=" + changeResponse.status + " " + changeBody.slice(0, 120));

const mail = await pollVerification(mailbox);
console.log("mailReceived=" + Boolean(mail) + " subject=" + (mail?.subject ?? ""));
const linkMatch = mail?.text.match(/https?:\/\/localhost:3000\/api\/auth\/verify-email[^\s<>"']+/i);
const link = linkMatch?.[0]?.replace(/&amp;/g, "&");
console.log("linkFound=" + Boolean(link));

if (link) {
  const verify = await fetch(link, { redirect: "manual" });
  console.log("verifyStatus=" + verify.status);
  const user = database.prepare('SELECT email, emailVerified FROM "user" WHERE id = ?').get(userId);
  console.log("emailUpdated=" + (user?.email?.toLowerCase() === mailbox.address.toLowerCase()) + " emailVerified=" + user?.emailVerified);
  const login = await signIn();
  console.log("phoneLoginAfterChange=" + login.status);
}

database.prepare('DELETE FROM "user" WHERE id = ?').run(userId);
await fetch(`https://api.mail.tm/accounts/${mailbox.id}`, {
  method: "DELETE",
  headers: { "Authorization": `Bearer ${mailbox.token}` },
}).catch(() => undefined);
console.log("testUserDeleted=" + !database.prepare('SELECT 1 FROM "user" WHERE id = ?').get(userId));
database.close();
