CREATE TABLE creation_records (
  id TEXT PRIMARY KEY NOT NULL,
  userId TEXT NOT NULL REFERENCES "user" (id) ON DELETE CASCADE,
  title TEXT NOT NULL,
  originalIdea TEXT NOT NULL,
  clarificationsJson TEXT NOT NULL,
  confirmedSummary TEXT NOT NULL,
  platform TEXT NOT NULL,
  format TEXT NOT NULL,
  anglesJson TEXT NOT NULL,
  referencesJson TEXT NOT NULL,
  searchText TEXT NOT NULL,
  publishedAt TEXT,
  createdAt TEXT NOT NULL,
  updatedAt TEXT NOT NULL
);

CREATE INDEX creation_records_owner_created_idx ON creation_records (userId, createdAt DESC);
