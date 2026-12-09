CREATE TABLE device_trials (
  deviceId TEXT PRIMARY KEY NOT NULL,
  userId TEXT NOT NULL,
  ipUaHash TEXT,
  usedAt TEXT NOT NULL
);

CREATE INDEX device_trials_ipua_idx ON device_trials (ipUaHash);
