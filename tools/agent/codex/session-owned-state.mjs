// @ai-dotfiles agent-dev-runtime managed
// openai/codex rust-v0.177.3 state/migrations/0060, 0061 and 0063.
// These rows disappear by cascade or explicit DELETE. Preserve their SQLite
// storage classes, including opaque Guardian records and zero-length text.
import { UUID, reject, SESSION_STATE_TABLES } from './session-export-storage.mjs';

const definitions = {
  guardian_review_feedback: {
    columns: { id: 'TEXT', thread_id: 'TEXT', record: 'BLOB' },
    key: ['id'], cascade: true,
  },
  thread_read_receipts: {
    columns: { thread_id: 'TEXT', first_unread_turn: 'TEXT', revision: 'TEXT', last_published_turn: 'TEXT' },
    key: ['thread_id'], nullable: ['first_unread_turn', 'last_published_turn'],
  },
  session_model_ids: {
    columns: { session_id: 'TEXT', kind: 'TEXT', external_key: 'TEXT', ordinal: 'INTEGER', initial_state: 'TEXT' },
    key: ['session_id', 'kind', 'external_key'], nullable: ['initial_state'],
  },
};

const decoder = new TextDecoder('utf-8', { fatal: true, ignoreBOM: true });
function ownerId(id) {
  if (typeof id !== 'string' || !UUID.test(id) || id !== id.toLowerCase()) reject('Invalid session state owner.');
  return id;
}

function prepareTable(db, name) {
  const { columns, key, nullable = [], cascade } = definitions[name];
  const fields = Object.keys(columns);
  const info = db.prepare(`PRAGMA table_xinfo(${name})`).all();
  if (info.length !== fields.length || info.some((c, i) => c.name !== fields[i] || c.hidden
    || c.type.toUpperCase() !== columns[c.name] || c.pk !== key.indexOf(c.name) + 1
    || c.notnull !== Number(!nullable.includes(c.name)))) reject(`Unsupported session state columns in ${name}.`);
  const refs = db.prepare(`PRAGMA foreign_key_list(${name})`).all();
  if (cascade ? refs.length !== 1 || refs[0].table !== 'threads' || refs[0].from !== 'thread_id'
    || refs[0].to !== 'id' || refs[0].on_delete !== 'CASCADE' : refs.length !== 0) {
    reject(`Unsupported session state ownership in ${name}.`);
  }
  const owner = columns.session_id ? 'session_id' : 'thread_id';
  const owners = db.prepare(`SELECT DISTINCT CASE WHEN typeof(${owner})='text' AND length(CAST(${owner} AS BLOB))=36 THEN ${owner} END AS id FROM ${name}`);
  // Text through node:sqlite would silently replace malformed UTF-8 or truncate at NUL.
  const select = fields.map(f => columns[f] === 'TEXT'
    ? `CASE WHEN ${f} IS NULL THEN NULL WHEN typeof(${f})='text' THEN CAST(${f} AS BLOB) ELSE 0 END AS ${f}` : f);
  const query = db.prepare(`SELECT ${select.join(',')} FROM ${name} WHERE ${owner} = ? COLLATE BINARY ORDER BY ${key.join(',')}`);
  query.setReadBigInts(true);
  return { name, owners, *lines(id) {
    for (const row of query.iterate(id)) {
      for (const f of fields) {
        const value = row[f];
        if (nullable.includes(f) && value === null) continue;
        if (columns[f] === 'INTEGER') {
          if (typeof value !== 'bigint' || value < 0n) reject('Invalid session state integer.');
          row[f] = { $integer: String(value) };
        } else {
          if (!(value instanceof Uint8Array)) reject('Invalid session state value type.');
          if (columns[f] === 'BLOB') row[f] = { $base64: Buffer.from(value).toString('base64') };
          else {
            try { row[f] = decoder.decode(value); } catch { reject('Invalid UTF-8 in session state.'); }
          }
        }
      }
      if (row[owner] !== id) reject('Session state owner mismatch.');
      yield JSON.stringify({ table: name, row }) + '\n';
    }
  } };
}

// Share the state DB transaction and file/data_version checks with dynamic tools.
export function sessionStateReader(db, schema) {
  const tables = [];
  for (const name of SESSION_STATE_TABLES) {
    const entry = schema.find(r => r.name.toLowerCase() === name);
    if (!entry) continue;
    if (entry.name !== name || entry.type !== 'table' || db.prepare('PRAGMA encoding').get().encoding !== 'UTF-8'
      || schema.some(r => r.tbl_name === name && r.type === 'trigger')) reject(`Unsupported session state schema in ${name}.`);
    tables.push(prepareTable(db, name));
  }
  return {
    tables: tables.map(t => t.name),
    owners() {
      const result = new Set();
      for (const t of tables) for (const { id } of t.owners.iterate()) result.add(ownerId(id));
      return result;
    },
    *lines(id) {
      ownerId(id);
      for (const t of tables) yield* t.lines(id);
    },
  };
}
