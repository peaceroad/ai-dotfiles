// Synthetic subset of rust-v0.180.0 state/rollout_images_migrations/0001_images.sql.
import { mkdirSync } from 'node:fs';
import { join } from 'node:path';
import { DatabaseSync } from 'node:sqlite';

export function rolloutImagesFixture(home) {
  const dir = join(home, 'rollout-images');
  mkdirSync(dir, { recursive: true, mode: 0o700 });
  const path = join(dir, 'images_1.sqlite');
  function query(sql, ...args) {
    const db = new DatabaseSync(path, { enableForeignKeyConstraints: false });
    try { return db.prepare(sql).all(...args); } finally { db.close(); }
  }
  query('CREATE TABLE images(digest TEXT PRIMARY KEY NOT NULL, bytes BLOB NOT NULL)');
  query(`CREATE TABLE image_owners(thread_id TEXT NOT NULL, session_id TEXT NOT NULL,
    digest TEXT NOT NULL REFERENCES images(digest), PRIMARY KEY(thread_id, session_id, digest)) WITHOUT ROWID`);
  query('CREATE INDEX image_owners_by_digest ON image_owners(digest)');
  query(`CREATE TRIGGER delete_unowned_image AFTER DELETE ON image_owners
    WHEN NOT EXISTS (SELECT 1 FROM image_owners WHERE digest = OLD.digest)
    BEGIN DELETE FROM images WHERE digest = OLD.digest; END`);
  return { path, query, put(thread, session = thread, digest = 'a'.repeat(64)) {
    query('INSERT OR IGNORE INTO images VALUES (?, ?)', digest, Buffer.from([0, 255, 11]));
    query('INSERT INTO image_owners VALUES (?, ?, ?)', thread, session, digest);
  } };
}
