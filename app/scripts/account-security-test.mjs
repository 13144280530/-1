import { hashPassword } from "better-auth/crypto";
import Database from "better-sqlite3";
import { randomUUID } from "node:crypto";

const database = new Database(process.env.AUTH_DATABASE_PATH ?? "./data/auth.sqlite");
const baseUrl = "http://localhost:3000";
const initialPassword = "InitPass123!";
const newPassword = "NewPass456!";
const now = new Date().toISOString();

async function signIn(phoneNumber, password) {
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
    headers: { "Cookie": cookie, "Origin": baseUrl, ...(options.headers ?? {}) },
  });
  return {
    status: response.status,
    text: await response.text(),
    setCookies: response.headers.getSetCookie?.() ?? [],
  };
}

const userId = randomUUID();
database.prepare(
  'INSERT INTO "user" (id, name, email, emailVerified, image, createdAt, updatedAt, phoneNumber, phoneNumberVerified) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)',
).run(userId, "安全测试账号", "security-test@example.test", 1, null, now, now, "+8613900000003", 1);
database.prepare(
  "INSERT INTO account (id, accountId, providerId, userId, password, createdAt, updatedAt) VALUES (?, ?, ?, ?, ?, ?, ?)",
).run(randomUUID(), userId, "credential", userId, await hashPassword(initialPassword), now, now);

const session1 = await signIn("+8613900000003", initialPassword);
const session2 = await signIn("+8613900000003", initialPassword);
console.log("signIn1=" + session1.status + " signIn2=" + session2.status);

const change = await api(session1.cookie, "/api/auth/change-password", {
  method: "POST",
  headers: { "Content-Type": "application/json" },
  body: JSON.stringify({
    currentPassword: initialPassword,
    newPassword,
    revokeOtherSessions: true,
  }),
});
const currentCookie = change.setCookies.map((cookie) => cookie.split(";")[0]).join("; ");
console.log("changePassword=" + change.status + " newSessionCookie=" + Boolean(currentCookie));

const oldLogin = await signIn("+8613900000003", initialPassword);
const newLogin = await signIn("+8613900000003", newPassword);
console.log("oldPasswordLogin=" + oldLogin.status + " newPasswordLogin=" + newLogin.status);
console.log("currentSessionAfterChange=" + (await api(currentCookie, "/api/history")).status);
console.log("oldSession1AfterChange=" + (await api(session1.cookie, "/api/history")).status);
console.log("oldSession2AfterChange=" + (await api(session2.cookie, "/api/history")).status);

const session3 = await signIn("+8613900000003", newPassword);
console.log("session3SignIn=" + session3.status);
const revokeOthers = await api(currentCookie, "/api/auth/revoke-other-sessions", {
  method: "POST",
  headers: { "Content-Type": "application/json" },
  body: "{}",
});
console.log("revokeOtherSessions=" + revokeOthers.status);
console.log("currentAfterRevokeOthers=" + (await api(currentCookie, "/api/history")).status);
console.log("session3AfterRevokeOthers=" + (await api(session3.cookie, "/api/history")).status);

const session4 = await signIn("+8613900000003", newPassword);
console.log("session4SignIn=" + session4.status);
const revokeAll = await api(currentCookie, "/api/auth/revoke-sessions", {
  method: "POST",
  headers: { "Content-Type": "application/json" },
  body: "{}",
});
console.log("revokeAllSessions=" + revokeAll.status);
console.log("currentAfterRevokeAll=" + (await api(currentCookie, "/api/history")).status);
console.log("session4AfterRevokeAll=" + (await api(session4.cookie, "/api/history")).status);

database.prepare('DELETE FROM "user" WHERE id = ?').run(userId);
console.log("testUserDeleted=" + !database.prepare('SELECT 1 FROM "user" WHERE id = ?').get(userId));
database.close();
