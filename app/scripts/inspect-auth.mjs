import Database from "better-sqlite3";

const database = new Database(process.env.AUTH_DATABASE_PATH ?? "./data/auth.sqlite");
const users = database.prepare(
  'SELECT id, name, email, emailVerified, phoneNumber, phoneNumberVerified FROM "user"',
).all();
console.log("users=" + JSON.stringify(users.map((user) => ({
  id: user.id.slice(0, 8),
  name: user.name,
  email: String(user.email).replace(/^(.{2}).*@/, "$1***@"),
  emailVerified: user.emailVerified,
  phoneTail: user.phoneNumber ? String(user.phoneNumber).slice(-4) : null,
  phoneVerified: user.phoneNumberVerified,
}))));

const accounts = database.prepare(
  "SELECT accountId, providerId, userId, length(password) AS passwordLength FROM account",
).all();
console.log("accounts=" + JSON.stringify(accounts.map((account) => ({
  accountId: String(account.accountId).slice(0, 8),
  providerId: account.providerId,
  userId: String(account.userId).slice(0, 8),
  passwordLength: account.passwordLength,
}))));
database.close();
