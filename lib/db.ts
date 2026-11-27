import fs from "node:fs";
import path from "node:path";
import { DatabaseSync } from "node:sqlite";
import { ME, SEED_PROFILES } from "./seed-data";

export type Db = DatabaseSync;

const SCHEMA = `
CREATE TABLE IF NOT EXISTS users (
  id         TEXT PRIMARY KEY,
  name       TEXT NOT NULL,
  age        INTEGER NOT NULL,
  photo      TEXT NOT NULL,
  bio        TEXT NOT NULL,
  college    TEXT NOT NULL,
  city       TEXT NOT NULL,
  interests  TEXT NOT NULL -- JSON array
);

-- One row per (swiper, target). The primary key is what makes
-- "a profile you swiped on never comes back" hold at the storage layer.
CREATE TABLE IF NOT EXISTS swipes (
  swiper_id  TEXT NOT NULL REFERENCES users(id),
  target_id  TEXT NOT NULL REFERENCES users(id),
  direction  TEXT NOT NULL CHECK (direction IN ('like', 'pass')),
  created_at TEXT NOT NULL,
  PRIMARY KEY (swiper_id, target_id),
  CHECK (swiper_id <> target_id)
);

-- A pair is stored once, smaller id first.
CREATE TABLE IF NOT EXISTS matches (
  user_a     TEXT NOT NULL REFERENCES users(id),
  user_b     TEXT NOT NULL REFERENCES users(id),
  created_at TEXT NOT NULL,
  PRIMARY KEY (user_a, user_b),
  CHECK (user_a < user_b)
);
`;

export function photoFor(id: string) {
  return `/avatars/${id}.svg`;
}

/** Wipes everything and writes the demo data again. */
export function seed(db: Db) {
  db.exec("DELETE FROM matches; DELETE FROM swipes; DELETE FROM users;");

  const insertUser = db.prepare(
    `INSERT INTO users (id, name, age, photo, bio, college, city, interests)
     VALUES (?, ?, ?, ?, ?, ?, ?, ?)`,
  );
  const insertSwipe = db.prepare(
    `INSERT INTO swipes (swiper_id, target_id, direction, created_at) VALUES (?, ?, ?, ?)`,
  );

  const seededAt = "2026-11-01T00:00:00.000Z";
  insertUser.run(ME.id, ME.name, ME.age, "", ME.bio, ME.college, ME.city, "[]");
  for (const p of SEED_PROFILES) {
    insertUser.run(p.id, p.name, p.age, photoFor(p.id), p.bio, p.college, p.city, JSON.stringify(p.interests));
    if (p.likedYou) insertSwipe.run(p.id, ME.id, "like", seededAt);
    if (p.passedYou) insertSwipe.run(p.id, ME.id, "pass", seededAt);
  }
}

export function openDb(file: string): Db {
  if (file !== ":memory:") fs.mkdirSync(path.dirname(file), { recursive: true });
  const db = new DatabaseSync(file);
  db.exec("PRAGMA foreign_keys = ON;");
  if (file !== ":memory:") db.exec("PRAGMA journal_mode = WAL;");
  db.exec(SCHEMA);

  const { n } = db.prepare("SELECT COUNT(*) AS n FROM users").get() as { n: number };
  if (n === 0) inTransaction(db, () => seed(db));
  return db;
}

/** Runs `fn` atomically. node:sqlite has no transaction helper of its own. */
export function inTransaction<T>(db: Db, fn: () => T): T {
  db.exec("BEGIN IMMEDIATE");
  try {
    const result = fn();
    db.exec("COMMIT");
    return result;
  } catch (err) {
    db.exec("ROLLBACK");
    throw err;
  }
}

// One connection per server process. Kept on globalThis so Next's dev-mode
// module reloading doesn't open a new handle on every edit.
const g = globalThis as unknown as { __coyDb?: Db };

export function defaultDbPath() {
  return process.env.COY_DB_PATH ?? path.join(process.cwd(), "data", "coy.db");
}

export function getDb(): Db {
  g.__coyDb ??= openDb(defaultDbPath());
  return g.__coyDb;
}

/** Test hook: drop the cached connection so the next getDb() starts fresh. */
export function closeDb() {
  g.__coyDb?.close();
  g.__coyDb = undefined;
}
