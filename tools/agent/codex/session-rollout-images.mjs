// @ai-dotfiles agent-dev-runtime managed
// rust-v0.180.0 state/src/sqlite/rollout_images.rs. The CLI deletes by thread,
// including earlier session IDs, even with rollout_image_blobs disabled.
import { lstatSync, readdirSync } from 'node:fs';
import { join } from 'node:path';
import { exists, regularFile, reject, UUID } from './session-export-storage.mjs';

const file = 'images_1.sqlite';
const identity = stat => `${stat.dev}:${stat.ino}:${stat.birthtimeMs}`;
const canonical = id => typeof id === 'string' && UUID.test(id) && id === id.toLowerCase();

export function rolloutImageInventory(home) {
  const dir = join(home, 'rollout-images');
  if (!exists(dir)) return null;
  const stat = lstatSync(dir);
  if (!stat.isDirectory() || stat.isSymbolicLink()) reject('Invalid rollout image directory.');
  const names = readdirSync(dir);
  let database;
  for (const name of names) {
    if (![file, file + '-wal', file + '-shm', file + '-journal'].includes(name)) reject('Unknown rollout image storage.');
    const stat = regularFile(join(dir, name), home);
    if (name === file) database = stat;
  }
  if (!names.length) return null;
  if (!database) reject('Missing rollout image database.');
  return { name: 'rollout-images/' + file, identity: identity(database) };
}

function inspectOwners(db) {
  const schema = db.prepare("SELECT name, type FROM sqlite_schema WHERE type != 'index'").all();
  if (schema.some(({ name, type }) => type === 'trigger' ? name !== 'delete_unowned_image'
    : type !== 'table' || !['images', 'image_owners', '_sqlx_migrations', 'sqlite_sequence'].includes(name))) {
    reject('Unsupported rollout image schema.');
  }
  for (const [table, columns] of [['image_owners', ['thread_id', 'session_id', 'digest']], ['images', ['digest', 'bytes']]]) {
    const info = db.prepare(`PRAGMA table_xinfo(${table})`).all();
    if (info.length !== columns.length || info.some((c, i) => c.name !== columns[i] || !c.notnull || c.hidden
      || c.type.toUpperCase() !== (c.name === 'bytes' ? 'BLOB' : 'TEXT') || c.pk !== (c.name === 'bytes' ? 0 : i + 1))) {
      reject('Unsupported rollout image columns.');
    }
  }
  const owners = new Set();
  for (const { thread_id, session_id, digest, valid } of db.prepare(`SELECT thread_id, session_id, o.digest,
    typeof(i.bytes)='blob' AND length(i.bytes) BETWEEN 1 AND 67108864 AS valid
    FROM image_owners o LEFT JOIN images i ON i.digest=o.digest`).iterate()) {
    if (!canonical(thread_id) || !canonical(session_id) || typeof digest !== 'string' || !/^[a-f0-9]{64}$/.test(digest) || !valid) {
      reject('Invalid rollout image ownership or missing payload.');
    }
    owners.add(thread_id);
  }
  return owners;
}

export async function openRolloutImages(home) {
  const before = rolloutImageInventory(home);
  let db, version;
  try {
    if (before) {
      const { DatabaseSync } = await import('node:sqlite');
      db = new DatabaseSync(join(home, before.name), { readOnly: true });
      version = db.prepare('PRAGMA data_version').get().data_version;
      db.exec('BEGIN');
    }
    const owners = db ? inspectOwners(db) : new Set();
    return {
      owners,
      // Copy opaque payloads. Neither an image pointer nor a digest is a path.
      // This does not attest BLAKE3 or bind each typed slot to a referenced blob.
      *lines(id) {
        if (!owners.has(id)) return;
        for (const { session_id, digest, bytes } of db.prepare(`SELECT session_id, o.digest, bytes
          FROM image_owners o JOIN images USING (digest) WHERE thread_id=? COLLATE BINARY
          ORDER BY session_id COLLATE BINARY, o.digest COLLATE BINARY`).iterate(id)) {
          yield JSON.stringify({ thread_id: id, session_id, digest, base64: Buffer.from(bytes).toString('base64') }) + '\n';
        }
      },
      check() {
        db?.exec('COMMIT');
        if (rolloutImageInventory(home)?.identity !== before?.identity || (db && db.prepare('PRAGMA data_version').get().data_version !== version)) {
          reject('Rollout image storage changed during operation.');
        }
      },
      close() { db?.close(); },
    };
  } catch (error) { db?.close(); throw error; }
}
