CREATE TABLE user_entitlements (
  userId TEXT PRIMARY KEY NOT NULL REFERENCES "user" (id) ON DELETE CASCADE,
  freeTrialUsed INTEGER NOT NULL DEFAULT 0,
  creditBalance INTEGER NOT NULL DEFAULT 0,
  updatedAt TEXT NOT NULL
);

CREATE TABLE usage_ledger (
  id TEXT PRIMARY KEY NOT NULL,
  userId TEXT NOT NULL REFERENCES "user" (id) ON DELETE CASCADE,
  kind TEXT NOT NULL,
  credits INTEGER NOT NULL,
  recordId TEXT,
  note TEXT,
  createdAt TEXT NOT NULL
);

CREATE INDEX usage_ledger_user_created_idx ON usage_ledger (userId, createdAt DESC);

CREATE TABLE redemption_codes (
  code TEXT PRIMARY KEY NOT NULL,
  credits INTEGER NOT NULL,
  createdAt TEXT NOT NULL,
  usedAt TEXT,
  usedBy TEXT REFERENCES "user" (id) ON DELETE SET NULL
);

CREATE INDEX redemption_codes_used_idx ON redemption_codes (usedAt);

ALTER TABLE creation_records ADD COLUMN referencesCheckedAt TEXT;
