import { DatabaseSync } from 'node:sqlite'
import { mkdirSync } from 'node:fs'
import { dirname } from 'node:path'
import { createHash, randomBytes, scryptSync, timingSafeEqual } from 'node:crypto'

const file = process.env.DB_FILE ?? 'data/purl.db'
if (file !== ':memory:') mkdirSync(dirname(file), { recursive: true })
const db = new DatabaseSync(file)
db.exec(`
PRAGMA journal_mode = WAL; PRAGMA foreign_keys = ON; PRAGMA busy_timeout = 4000;
CREATE TABLE IF NOT EXISTS users (id TEXT PRIMARY KEY, email TEXT UNIQUE NOT NULL, name TEXT NOT NULL, pass TEXT NOT NULL, code TEXT UNIQUE NOT NULL, widget TEXT UNIQUE, profile TEXT NOT NULL, rev INTEGER NOT NULL DEFAULT 1, created TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP);
CREATE TABLE IF NOT EXISTS sessions (token TEXT PRIMARY KEY, user TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE, expires INTEGER NOT NULL);
CREATE TABLE IF NOT EXISTS books (id TEXT PRIMARY KEY, name TEXT NOT NULL, code TEXT UNIQUE, data TEXT NOT NULL, rev INTEGER NOT NULL DEFAULT 1);
CREATE TABLE IF NOT EXISTS members (book TEXT NOT NULL REFERENCES books(id) ON DELETE CASCADE, user TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE, PRIMARY KEY (book, user));
CREATE TABLE IF NOT EXISTS friends (a TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE, b TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE, ok INTEGER NOT NULL DEFAULT 0, PRIMARY KEY (a, b));
CREATE TABLE IF NOT EXISTS gifts (code TEXT PRIMARY KEY, sender TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE, pattern TEXT NOT NULL, taker TEXT);
`)
type Row = Record<string, any>
export const get = (sql: string, ...a: any[]) => db.prepare(sql).get(...a) as Row | undefined
export const all = (sql: string, ...a: any[]) => db.prepare(sql).all(...a) as Row[]
export const run = (sql: string, ...a: any[]) => db.prepare(sql).run(...a)
export function tx<T>(f: () => T): T { db.exec('BEGIN IMMEDIATE'); try { const r = f(); db.exec('COMMIT'); return r } catch (e) { db.exec('ROLLBACK'); throw e } }

export const token = () => randomBytes(24).toString('base64url')
export const sha = (s: string) => createHash('sha256').update(s).digest('hex')
/** Short codes people can read out loud: no 0/O or 1/I. */
export const code = (n = 8) => [...randomBytes(n)].map(b => 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789'[b % 32]).join('')
export const hashPass = (p: string) => { const salt = randomBytes(16); return salt.toString('hex') + ':' + scryptSync(p, salt, 64).toString('hex') }
export const checkPass = (p: string, h: string) => { const [s, k] = h.split(':'); return timingSafeEqual(scryptSync(p, Buffer.from(s, 'hex'), 64), Buffer.from(k, 'hex')) }
