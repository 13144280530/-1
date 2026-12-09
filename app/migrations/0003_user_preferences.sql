CREATE TABLE user_preferences (
  userId TEXT PRIMARY KEY NOT NULL REFERENCES "user" (id) ON DELETE CASCADE,
  defaultPlatform TEXT,
  defaultFormat TEXT,
  tone TEXT,
  audience TEXT,
  updatedAt TEXT NOT NULL
);
