import Database from "better-sqlite3";
import nextEnv from "@next/env";
import { mkdirSync, readdirSync, readFileSync } from "node:fs";
import { dirname, join, resolve } from "node:path";
import { fileURLToPath } from "node:url";

const appRoot = resolve(dirname(fileURLToPath(import.meta.url)), "..");
nextEnv.loadEnvConfig(appRoot);
const databasePath = resolve(appRoot, process.env.AUTH_DATABASE_PATH ?? "./data/auth.sqlite");
mkdirSync(dirname(databasePath), { recursive: true });
const database = new Database(databasePath);
database.pragma("journal_mode = WAL");
database.exec("CREATE TABLE IF NOT EXISTS schema_migrations (name TEXT PRIMARY KEY, appliedAt TEXT NOT NULL)");

const migrationRoot = join(appRoot, "migrations");
const migrations = readdirSync(migrationRoot).filter((name) => name.endsWith(".sql")).sort();
for (const name of migrations) {
  const applied = database.prepare("SELECT 1 FROM schema_migrations WHERE name = ?").get(name);
  if (applied) continue;
  const sql = readFileSync(join(migrationRoot, name), "utf8");
  const applyMigration = database.transaction(() => {
    database.exec(sql);
    database.prepare("INSERT INTO schema_migrations (name, appliedAt) VALUES (?, ?)").run(name, new Date().toISOString());
  });
  applyMigration();
  process.stdout.write(`Applied ${name}\n`);
}
database.close();
