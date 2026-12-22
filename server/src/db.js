import Database from 'better-sqlite3';
import path from 'node:path';
import fs from 'node:fs';
import { fileURLToPath } from 'node:url';

const dir = path.join(path.dirname(fileURLToPath(import.meta.url)), '..', 'data');
const file = process.env.DB_FILE || (fs.mkdirSync(dir, { recursive: true }), path.join(dir, 'weather.db'));

const db = new Database(file);
db.pragma('journal_mode = WAL');
db.pragma('foreign_keys = ON');
db.exec(`
CREATE TABLE IF NOT EXISTS records (
  id            INTEGER PRIMARY KEY AUTOINCREMENT,
  query         TEXT NOT NULL,
  location_name TEXT NOT NULL,
  country       TEXT NOT NULL DEFAULT '',
  latitude      REAL NOT NULL CHECK (latitude BETWEEN -90 AND 90),
  longitude     REAL NOT NULL CHECK (longitude BETWEEN -180 AND 180),
  start_date    TEXT NOT NULL,
  end_date      TEXT NOT NULL CHECK (end_date >= start_date),
  notes         TEXT NOT NULL DEFAULT '',
  created_at    TEXT NOT NULL DEFAULT (datetime('now')),
  updated_at    TEXT NOT NULL DEFAULT (datetime('now'))
);
CREATE TABLE IF NOT EXISTS daily_temps (
  record_id     INTEGER NOT NULL REFERENCES records(id) ON DELETE CASCADE,
  date          TEXT NOT NULL,
  temp_max      REAL, temp_min REAL, temp_mean REAL, precipitation REAL,
  weather_code  INTEGER,
  kind          TEXT NOT NULL DEFAULT 'observed',
  PRIMARY KEY (record_id, date)
);
CREATE INDEX IF NOT EXISTS idx_records_created ON records(created_at DESC);
`);
export default db;
