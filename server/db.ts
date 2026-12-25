import { DatabaseSync } from 'node:sqlite'
import { mkdirSync } from 'node:fs'
import { dirname } from 'node:path'
import { createHash, randomBytes, scryptSync, timingSafeEqual } from 'node:crypto'

export const file = process.env.DB_FILE ?? 'data/purl.db'
if (file !== ':memory:') mkdirSync(dirname(file), { recursive: true })
export const db = new DatabaseSync(file)
db.exec(`
PRAGMA journal_mode = WAL; PRAGMA foreign_keys = ON; PRAGMA busy_timeout = 4000;
CREATE TABLE IF NOT EXISTS users (id TEXT PRIMARY KEY, email TEXT UNIQUE NOT NULL, name TEXT NOT NULL, pass TEXT NOT NULL, code TEXT UNIQUE NOT NULL, widget TEXT UNIQUE, profile TEXT NOT NULL, rev INTEGER NOT NULL DEFAULT 1, created TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP);
CREATE TABLE IF NOT EXISTS sessions (token TEXT PRIMARY KEY, user TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE, expires INTEGER NOT NULL);
CREATE TABLE IF NOT EXISTS books (id TEXT PRIMARY KEY, name TEXT NOT NULL, code TEXT UNIQUE, data TEXT NOT NULL, rev INTEGER NOT NULL DEFAULT 1);
CREATE TABLE IF NOT EXISTS members (book TEXT NOT NULL REFERENCES books(id) ON DELETE CASCADE, user TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE, PRIMARY KEY (book, user));
CREATE TABLE IF NOT EXISTS friends (a TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE, b TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE, ok INTEGER NOT NULL DEFAULT 0, PRIMARY KEY (a, b));
CREATE TABLE IF NOT EXISTS gifts (code TEXT PRIMARY KEY, sender TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE, pattern TEXT NOT NULL, taker TEXT);
CREATE TABLE IF NOT EXISTS visits (user TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE, day TEXT NOT NULL, PRIMARY KEY (user, day)) WITHOUT ROWID;
CREATE TABLE IF NOT EXISTS settings (key TEXT PRIMARY KEY, value TEXT NOT NULL);
CREATE TABLE IF NOT EXISTS audit (id INTEGER PRIMARY KEY, at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP, who TEXT NOT NULL, what TEXT NOT NULL, target TEXT NOT NULL DEFAULT '');
`)
// Columns added after the first release.
const has = new Set(db.prepare("SELECT name FROM pragma_table_info('users')").all().map((c: any) => c.name))
// The dinar sign used to be saved without its dot.
db.exec(`UPDATE settings SET value=replace(value,'"sym":"دت"','"sym":"د.ت"') WHERE key='currencies'`)
for (const [c, type] of [['role', "TEXT NOT NULL DEFAULT ''"], ['blocked', 'INTEGER NOT NULL DEFAULT 0'], ['seen', 'INTEGER NOT NULL DEFAULT 0'], ['plus_until', "TEXT NOT NULL DEFAULT ''"], ['plus_ask', "TEXT NOT NULL DEFAULT ''"], ['plus_asked', 'INTEGER NOT NULL DEFAULT 0']]) if (!has.has(c)) db.exec(`ALTER TABLE users ADD COLUMN ${c} ${type}`)
if (!db.prepare("SELECT name FROM pragma_table_info('members')").all().some((c: any) => c.name === 'role')) db.exec("ALTER TABLE members ADD COLUMN role TEXT NOT NULL DEFAULT 'owner'")
db.exec("INSERT OR IGNORE INTO visits SELECT id, date(seen/1000,'unixepoch') FROM users WHERE seen>0") // visits from before they were kept per day
type Row = Record<string, any>
export const get = (sql: string, ...a: any[]) => db.prepare(sql).get(...a) as Row | undefined
export const all = (sql: string, ...a: any[]) => db.prepare(sql).all(...a) as Row[]
export const run = (sql: string, ...a: any[]) => db.prepare(sql).run(...a)
export function setting<T>(key: string, or: T): T { const v = get('SELECT value FROM settings WHERE key=?', key); return v ? JSON.parse(v.value) : or }
export function tx<T>(f: () => T): T { db.exec('BEGIN IMMEDIATE'); try { const r = f(); db.exec('COMMIT'); return r } catch (e) { db.exec('ROLLBACK'); throw e } }

export const token = () => randomBytes(24).toString('base64url')
export const sha = (s: string) => createHash('sha256').update(s).digest('hex')
/** Short codes people can read out loud: no 0/O or 1/I. */
export const code = (n = 8) => [...randomBytes(n)].map(b => 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789'[b % 32]).join('')
export const hashPass = (p: string) => { const salt = randomBytes(16); return salt.toString('hex') + ':' + scryptSync(p, salt, 64).toString('hex') }
export const checkPass = (p: string, h: string) => { const [s, k] = h.split(':'); return timingSafeEqual(scryptSync(p, Buffer.from(s, 'hex'), 64), Buffer.from(k, 'hex')) }
