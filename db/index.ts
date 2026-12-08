import { DatabaseSync } from "node:sqlite";
import { mkdirSync } from "node:fs";
import { dirname, resolve } from "node:path";
const path = resolve(process.env.DATABASE_PATH || "./data/clearday.sqlite");
mkdirSync(dirname(path), { recursive: true });
export const database = new DatabaseSync(path);
database.exec("PRAGMA busy_timeout = 10000; PRAGMA journal_mode = WAL; PRAGMA foreign_keys = ON;");
database.exec(`CREATE TABLE IF NOT EXISTS tasks (
  id TEXT PRIMARY KEY, user_id TEXT NOT NULL, run_id TEXT NOT NULL, payload TEXT NOT NULL,
  status TEXT NOT NULL CHECK(status IN ('open','completed')), created_at TEXT NOT NULL
);
CREATE INDEX IF NOT EXISTS tasks_user ON tasks(user_id);
CREATE TABLE IF NOT EXISTS analysis_runs (
  id TEXT PRIMARY KEY, user_id TEXT NOT NULL, briefing TEXT NOT NULL,
  mode TEXT NOT NULL CHECK(mode IN ('live','demo')), created_at TEXT NOT NULL
);`);
