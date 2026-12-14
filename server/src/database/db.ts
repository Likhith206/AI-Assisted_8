import { mkdirSync } from 'node:fs';
import { dirname } from 'node:path';
import { DatabaseSync } from 'node:sqlite';

/**
 * Opens (or creates) the SQLite database and applies the schema.
 *
 * We use Node's built-in `node:sqlite` driver: it is synchronous (ideal for a
 * single-process API where every query takes microseconds) and needs no native
 * compilation step, which keeps installation painless on every platform.
 *
 * Pass ':memory:' for an isolated, throw-away database (used by the tests).
 */
export function openDatabase(filePath: string): DatabaseSync {
  if (filePath !== ':memory:') {
    mkdirSync(dirname(filePath), { recursive: true });
  }

  const db = new DatabaseSync(filePath);

  // WAL gives better concurrency and crash-safety for a file-backed database.
  if (filePath !== ':memory:') {
    db.exec('PRAGMA journal_mode = WAL;');
  }
  db.exec('PRAGMA foreign_keys = ON;');

  migrate(db);
  return db;
}

function migrate(db: DatabaseSync): void {
  // Tags are stored as a JSON array. SQLite's json_each() lets us filter on
  // them in SQL without the extra complexity of a join table for this scale.
  db.exec(`
    CREATE TABLE IF NOT EXISTS notes (
      id         TEXT PRIMARY KEY,
      title      TEXT NOT NULL CHECK (length(trim(title)) > 0),
      content    TEXT NOT NULL DEFAULT '',
      tags       TEXT NOT NULL DEFAULT '[]' CHECK (json_valid(tags)),
      colour     TEXT NOT NULL DEFAULT 'default',
      pinned     INTEGER NOT NULL DEFAULT 0 CHECK (pinned IN (0, 1)),
      created_at TEXT NOT NULL,
      updated_at TEXT NOT NULL
    );

    CREATE INDEX IF NOT EXISTS idx_notes_pinned_updated ON notes (pinned DESC, updated_at DESC);
  `);
}
