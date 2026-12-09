import { randomBytes, randomUUID } from "node:crypto";
import { database } from "@/lib/auth";
import type { DeviceInfo } from "@/lib/device";
import { normalizePhone } from "@/lib/phone";

export type Reservation =
  | { kind: "admin" }
  | { kind: "trial"; deviceId: string }
  | { kind: "credit" };

const CLARIFY_DAILY_LIMIT = 40;

export function isAdminUser(user: { phoneNumber?: string | null } | null | undefined) {
  const adminPhone = process.env.ADMIN_PHONE?.trim();
  if (!adminPhone) return false;
  const normalizedAdmin = normalizePhone(adminPhone);
  const normalizedUser = normalizePhone(user?.phoneNumber ?? "");
  return Boolean(normalizedAdmin && normalizedUser && normalizedAdmin === normalizedUser);
}

function ensureEntitlement(userId: string) {
  database.prepare(
    `INSERT OR IGNORE INTO user_entitlements (userId, freeTrialUsed, creditBalance, updatedAt)
     VALUES (?, 0, 0, ?)`,
  ).run(userId, new Date().toISOString());
}

export function getEntitlement(userId: string, admin: boolean) {
  ensureEntitlement(userId);
  const row = database.prepare(
    "SELECT freeTrialUsed, creditBalance FROM user_entitlements WHERE userId = ?",
  ).get(userId) as { freeTrialUsed: number; creditBalance: number };

  return {
    isAdmin: admin,
    freeTrialUsed: Boolean(row.freeTrialUsed),
    creditBalance: row.creditBalance,
  };
}

export function reserveGeneration(userId: string, admin: boolean, device: DeviceInfo): Reservation | null {
  ensureEntitlement(userId);
  if (admin) return { kind: "admin" };

  const reserve = database.transaction(() => {
    const row = database.prepare(
      "SELECT freeTrialUsed, creditBalance FROM user_entitlements WHERE userId = ?",
    ).get(userId) as { freeTrialUsed: number; creditBalance: number };
    const now = new Date().toISOString();

    if (!row.freeTrialUsed) {
      const usedDevice = database.prepare(
        "SELECT deviceId FROM device_trials WHERE deviceId = ? OR (ipUaHash = ? AND ipUaHash IS NOT NULL) LIMIT 1",
      ).get(device.id, device.ipUaHash);

      if (!usedDevice) {
        database.prepare(
          "INSERT INTO device_trials (deviceId, userId, ipUaHash, usedAt) VALUES (?, ?, ?, ?)",
        ).run(device.id, userId, device.ipUaHash, now);
        database.prepare(
          "UPDATE user_entitlements SET freeTrialUsed = 1, updatedAt = ? WHERE userId = ?",
        ).run(now, userId);
        return { kind: "trial" as const, deviceId: device.id };
      }
    }

    if (row.creditBalance > 0) {
      database.prepare(
        "UPDATE user_entitlements SET creditBalance = creditBalance - 1, updatedAt = ? WHERE userId = ?",
      ).run(now, userId);
      return { kind: "credit" as const };
    }
    return null;
  });

  return reserve();
}

export function refundGeneration(userId: string, reservation: Reservation) {
  const now = new Date().toISOString();
  if (reservation.kind === "trial") {
    database.prepare(
      "UPDATE user_entitlements SET freeTrialUsed = 0, updatedAt = ? WHERE userId = ?",
    ).run(now, userId);
    database.prepare(
      "DELETE FROM device_trials WHERE deviceId = ? AND userId = ?",
    ).run(reservation.deviceId, userId);
    recordUsage(userId, "trial_refund", 0, null, "generation_failed");
  } else if (reservation.kind === "credit") {
    database.prepare(
      "UPDATE user_entitlements SET creditBalance = creditBalance + 1, updatedAt = ? WHERE userId = ?",
    ).run(now, userId);
    recordUsage(userId, "credit_refund", 1, null, "generation_failed");
  }
}

export function recordUsage(
  userId: string,
  kind: string,
  credits: number,
  recordId?: string | null,
  note?: string | null,
) {
  database.prepare(
    `INSERT INTO usage_ledger (id, userId, kind, credits, recordId, note, createdAt)
     VALUES (?, ?, ?, ?, ?, ?, ?)`,
  ).run(randomUUID(), userId, kind, credits, recordId ?? null, note ?? null, new Date().toISOString());
}

export function redeemCode(userId: string, rawCode: string) {
  const code = rawCode.trim().toUpperCase();
  if (!code) return { ok: false as const, message: "请输入兑换码。" };

  const redeem = database.transaction(() => {
    const row = database.prepare(
      "SELECT code, credits, usedAt FROM redemption_codes WHERE code = ?",
    ).get(code) as { code: string; credits: number; usedAt: string | null } | undefined;
    if (!row) return { ok: false as const, message: "兑换码无效。" };
    if (row.usedAt) return { ok: false as const, message: "兑换码已被使用。" };

    const now = new Date().toISOString();
    const update = database.prepare(
      "UPDATE redemption_codes SET usedAt = ?, usedBy = ? WHERE code = ? AND usedAt IS NULL",
    ).run(now, userId, code);
    if (update.changes === 0) return { ok: false as const, message: "兑换码已被使用。" };

    ensureEntitlement(userId);
    database.prepare(
      "UPDATE user_entitlements SET creditBalance = creditBalance + ?, updatedAt = ? WHERE userId = ?",
    ).run(row.credits, now, userId);
    recordUsage(userId, "redeem", row.credits, null, code);

    const balance = database.prepare(
      "SELECT creditBalance FROM user_entitlements WHERE userId = ?",
    ).get(userId) as { creditBalance: number };
    return { ok: true as const, credits: row.credits, creditBalance: balance.creditBalance };
  });

  return redeem();
}

function clarifyCountToday(userId: string) {
  const start = new Date();
  start.setHours(0, 0, 0, 0);
  const row = database.prepare(
    "SELECT COUNT(*) AS count FROM usage_ledger WHERE userId = ? AND kind = 'clarify' AND createdAt >= ?",
  ).get(userId, start.toISOString()) as { count: number };
  return row.count;
}

export function canClarify(userId: string, admin: boolean) {
  return admin || clarifyCountToday(userId) < CLARIFY_DAILY_LIMIT;
}

export function recordClarify(userId: string) {
  recordUsage(userId, "clarify", 0);
}

export function createRedemptionCodes(credits: number, count: number) {
  const alphabet = "ABCDEFGHJKLMNPQRSTUVWXYZ23456789";
  const insert = database.prepare(
    "INSERT INTO redemption_codes (code, credits, createdAt) VALUES (?, ?, ?)",
  );
  const codes: string[] = [];

  for (let index = 0; index < count; index += 1) {
    let code = "";
    do {
      const bytes = randomBytes(12);
      const chars = Array.from(bytes, (byte) => alphabet[byte % alphabet.length]).join("");
      code = `LG-${chars.slice(0, 4)}-${chars.slice(4, 8)}-${chars.slice(8, 12)}`;
    } while (database.prepare("SELECT 1 FROM redemption_codes WHERE code = ?").get(code));

    insert.run(code, credits, new Date().toISOString());
    codes.push(code);
  }
  return codes;
}
