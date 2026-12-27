import type { Express, NextFunction, Request, Response } from 'express'
import { chmodSync, existsSync, mkdirSync, readdirSync, rmSync, statSync } from 'node:fs'
import { dirname, join, resolve } from 'node:path'
import { all, db, file, get, hashPass, run, setting, token, tx } from './db'
import { EMAIL, createUser, ensureSuper } from './users'
import { stitches, streak, type Book, type Profile } from '../shared/logic'
import { addDays, isDate, iso, range } from '../shared/dates'
import { DEFAULT_CURRENCIES, checkCurrencies } from '../shared/currency'
import { FOREVER } from '../shared/plus'

// ---------- backups ----------
const dir = file === ':memory:' ? '' : join(dirname(file), 'backups'), NAME = /^purl-\d{8}-\d{6}-(daily|manual|before|update)\.db$/
const size = (f: string) => (existsSync(f) ? statSync(f).size : 0)
const backups = () => (dir && existsSync(dir) ? readdirSync(dir).filter(f => NAME.test(f)).map(f => { const s = statSync(join(dir, f)); return { name: f, kind: f.match(NAME)![1], at: s.mtimeMs, bytes: s.size } }).sort((a, b) => b.at - a.at) : [])
function backup(kind: 'daily' | 'manual' | 'before') {
  mkdirSync(dir, { recursive: true, mode: 0o700 })
  const name = `purl-${new Date().toISOString().slice(0, 19).replace(/[-:]/g, '').replace('T', '-')}-${kind}.db`, to = join(dir, name)
  if (!existsSync(to)) { run('VACUUM INTO ?', to); chmodSync(to, 0o600) }
  return name
}
/** One copy a day while the server runs. Backups of every kind are deleted once they are too old, but the newest always stays. */
export function dailyBackup() {
  if (!dir) return
  try {
    const daily = backups().filter(b => b.kind === 'daily')
    if (!daily.length || Date.now() - daily[0].at > 23.5 * 36e5) backup('daily')
    for (const b of backups().slice(1)) if (Date.now() - b.at > setting('keep', 7) * 864e5) rmSync(join(dir, b.name))
  } catch (e) { console.error('Daily backup failed:', e) }
}
const TABLES = ['users', 'books', 'members', 'friends', 'gifts']
/** Puts people and budgets back as they were. The admin doing it keeps their login, and open apps are told to reload. */
function restore(from: string, admin: string) {
  const keep = get('SELECT * FROM users WHERE id=?', admin)!, own = all('SELECT b.* FROM books b JOIN members m ON m.book=b.id WHERE m.user=?', admin)
  const add = (t: string, r: Record<string, any>) => run(`INSERT INTO ${t} (${Object.keys(r).join(',')}) VALUES (${Object.keys(r).map(() => '?').join(',')})`, ...Object.values(r))
  const top = (t: string) => +(get(`SELECT MAX(rev) n FROM ${t}`)?.n ?? 0), rev = Math.max(top('users'), top('books'))
  run('ATTACH ? AS old', from); db.exec('PRAGMA foreign_keys=OFF')
  try {
    tx(() => {
      for (const t of TABLES) {
        const was = new Set(all(`SELECT name FROM pragma_table_info('${t}','old')`).map(c => c.name)), cols = all(`SELECT name FROM pragma_table_info('${t}','main')`).map(c => c.name).filter(c => was.has(c)).join(',')
        if (!cols) throw new Error('not a Purl backup')
        db.exec(`DELETE FROM main.${t}; INSERT INTO main.${t} (${cols}) SELECT ${cols} FROM old.${t}`)
      }
      if (get('SELECT 1 FROM users WHERE id=?', admin)) run("UPDATE users SET email=?, pass=?, role='super', blocked=0 WHERE id=?", keep.email, keep.pass, admin)
      else { add('users', keep); for (const b of own) { add('books', b); add('members', { book: b.id, user: admin }) } }
      run('UPDATE users SET rev=rev+?', rev + 1); run('UPDATE books SET rev=rev+?', rev + 1)
      db.exec('DELETE FROM sessions WHERE user NOT IN (SELECT id FROM users); DELETE FROM visits WHERE user NOT IN (SELECT id FROM users)')
      if (all('PRAGMA main.foreign_key_check').length) throw new Error('that backup is damaged')
    })
  } finally { db.exec('PRAGMA foreign_keys=ON'); db.exec('DETACH old') }
}

// ---------- the dashboard: counts and dates, never what anyone spends ----------
interface Tools { app: Express; me: (q: Request) => string; confirm: (q: Request) => void; Fail: new (status: number, message: string) => Error; text: (v: unknown, max: number) => string; orphans: () => void }
export function adminRoutes({ app, me, confirm, Fail, text, orphans }: Tools) {
  app.use('/api/admin', (q: Request, r: Response, next: NextFunction) => { if (get('SELECT role FROM users WHERE id=?', me(q))?.role !== 'super') throw new Fail(403, 'admin'); r.set('Cache-Control', 'no-store'); next() })
  const log = (q: Request, what: string, target = '') => { run('INSERT INTO audit (who,what,target) VALUES (?,?,?)', get('SELECT email FROM users WHERE id=?', me(q))!.email, what, target); run('DELETE FROM audit WHERE id <= (SELECT MAX(id) FROM audit) - 1000') }
  const user = (q: Request) => { const u = get('SELECT * FROM users WHERE id=?', q.params.id); if (!u) throw new Fail(404, 'nouser'); return u }
  /** Nobody can lock everyone out: you cannot block, demote or delete yourself, so one superadmin always remains. */
  const other = (q: Request) => { const u = user(q); if (u.id === me(q)) throw new Fail(400, 'self_admin'); return u }
  const pick = (q: Request) => { const n = String(q.params.name); if (!NAME.test(n) || !dir || !existsSync(join(dir, n))) throw new Fail(404, 'backup'); return n }
  const mail = (v: unknown, id = '') => { const e = text(v, 200).toLowerCase(); if (!EMAIL.test(e)) throw new Fail(400, 'email'); if (get('SELECT 1 FROM users WHERE email=? AND id<>?', e, id)) throw new Fail(409, 'taken'); return e }

  app.get('/api/admin', (q, r) => {
    const today = isDate(q.query.today) ? q.query.today : iso(new Date()), n = [7, 30, 90, 365].includes(+q.query.days!) ? +q.query.days! : 30, days = range(addDays(today, 1 - n), today), at = new Map(days.map((d, i) => [d, i]))
    const joined = days.map(() => 0), active = days.map(() => 0), buys = days.map(() => 0), bump = (a: number[], d: string) => { const i = at.get(d); if (i !== undefined) a[i]++ }
    const spends = new Map<string, number>()
    for (const b of all('SELECT m.user, b.data FROM books b JOIN members m ON m.book=b.id')) for (const p of Object.values((JSON.parse(b.data) as Book).periods)) { spends.set(b.user, (spends.get(b.user) ?? 0) + p.sp.length); for (const s of p.sp) bump(buys, s.d) }
    const visits = new Map<string, string[]>()
    for (const v of all('SELECT * FROM visits')) visits.set(v.user, [...(visits.get(v.user) ?? []), v.day])
    const users = all('SELECT id,name,email,role,blocked,created,seen,profile,plus_until,plus_ask,plus_asked,(SELECT COUNT(*) FROM sessions WHERE user=users.id AND expires>?) devices,(SELECT COUNT(*) FROM friends WHERE ok=1 AND (a=users.id OR b=users.id)) friends FROM users ORDER BY created DESC', Date.now()).map(({ profile, ...u }) => {
      const p: Profile = JSON.parse(profile), act = [...new Set([...p.active, ...(visits.get(u.id) ?? [])])].filter(d => d <= today).sort()
      bump(joined, u.created.slice(0, 10)); for (const d of act) bump(active, d)
      return { ...u, blocked: !!u.blocked, lang: p.lang, purchases: spends.get(u.id) ?? 0, active: act.length, last: act.at(-1) ?? null, streak: streak(p, today), stitches: stitches(p) }
    })
    r.json({
      days, series: { joined, active, buys }, users,
      tables: [['Accounts', 'users'], ['Budgets', 'books'], ['Friendships', 'friends'], ['Gifts', 'gifts'], ['Logged-in devices', 'sessions'], ['Admin actions', 'audit']].map(([label, t]) => ({ label, n: get(`SELECT COUNT(*) n FROM ${t}`)!.n })).concat({ label: 'Purchases', n: [...spends.values()].reduce((a, b) => a + b, 0) }),
      bytes: size(file) + size(file + '-wal'), uptime: process.uptime(), memory: process.memoryUsage().rss, node: process.version,
      version: process.env.PURL_VERSION ?? 'dev', backups: backups(), settings: { signups: setting('signups', true), sell: setting('sell', false), banner: setting('banner', ''), keep: setting('keep', 7), currencies: setting('currencies', DEFAULT_CURRENCIES) }, audit: all('SELECT * FROM audit ORDER BY id DESC LIMIT 50'),
    })
  })

  app.post('/api/admin/users', (q, r) => {
    const email = mail(q.body?.email), name = text(q.body?.name, 40); if (!name) throw new Fail(400, 'name')
    const pass = token().slice(0, 14); createUser(email, name, pass); log(q, 'Created account', email); r.json({ pass })
  })
  app.put('/api/admin/users/:id', (q, r) => {
    const u = user(q), b = q.body ?? {}
    if (b.role !== undefined) { confirm(q); other(q); const role = b.role === 'super' ? 'super' : ''; run('UPDATE users SET role=? WHERE id=?', role, u.id); log(q, role ? 'Made superadmin' : 'Removed superadmin', u.email) }
    if (b.blocked !== undefined) { other(q); run('UPDATE users SET blocked=? WHERE id=?', b.blocked ? 1 : 0, u.id); if (b.blocked) run('DELETE FROM sessions WHERE user=?', u.id); log(q, b.blocked ? 'Blocked account' : 'Unblocked account', u.email) }
    if (b.email !== undefined || b.name !== undefined) {
      const email = b.email === undefined ? u.email : mail(b.email, u.id), name = b.name === undefined ? u.name : text(b.name, 40); if (!name) throw new Fail(400, 'name')
      if (email !== u.email) confirm(q) // whoever controls the address controls the account
      run('UPDATE users SET email=?, name=? WHERE id=?', email, name, u.id); log(q, 'Edited account', email === u.email ? email : `${u.email} → ${email}`)
    }
    r.json({})
  })
  app.post('/api/admin/users/:id/password', (q, r) => { confirm(q); const u = other(q), pass = token().slice(0, 14); run('UPDATE users SET pass=? WHERE id=?', hashPass(pass), u.id); run('DELETE FROM sessions WHERE user=?', u.id); log(q, 'Reset password', u.email); r.json({ pass }) })
  // Given stitches can be spent, but don't raise the level: that still has to be knitted.
  app.post('/api/admin/users/:id/stitches', (q, r) => {
    const u = user(q), n = Math.trunc(+q.body?.n), p: Profile = JSON.parse(u.profile), now = stitches(p)
    if (!n || Math.abs(n) > 1e6 || now + n > 1e9) throw new Fail(400, 'stitches')
    const by = Math.max(n, -Math.max(0, now)); p.spent -= by
    run('UPDATE users SET profile=?, rev=rev+1 WHERE id=?', JSON.stringify(p), u.id); log(q, by < 0 ? `Took ${-by} stitches` : `Gave ${by} stitches`, u.email); r.json({ stitches: now + by })
  })
  // Plus is given by hand after the person has paid. Giving it answers their request.
  app.post('/api/admin/users/:id/plus', (q, r) => {
    const u = user(q), until = q.body?.until
    if (until !== '' && !isDate(until)) throw new Fail(400, 'date')
    run("UPDATE users SET plus_until=?, plus_ask='', plus_asked=0 WHERE id=?", until, u.id)
    log(q, until ? (until === FOREVER ? 'Gave Plus for life' : `Gave Plus until ${until}`) : 'Removed Plus', u.email); r.json({})
  })
  app.post('/api/admin/users/:id/logout', (q, r) => { const u = other(q); run('DELETE FROM sessions WHERE user=?', u.id); log(q, 'Logged out every device', u.email); r.json({}) })
  app.post('/api/admin/users/:id/delete', (q, r) => { confirm(q); const u = other(q); tx(() => { run('DELETE FROM users WHERE id=?', u.id); orphans() }); log(q, 'Deleted account', u.email); r.json({}) })

  app.put('/api/admin/settings', (q, r) => {
    const b = q.body ?? {}, save = (k: string, v: unknown) => run('INSERT INTO settings VALUES (?,?) ON CONFLICT(key) DO UPDATE SET value=excluded.value', k, JSON.stringify(v))
    if (typeof b.signups === 'boolean') { save('signups', b.signups); log(q, b.signups ? 'Opened sign-up' : 'Closed sign-up') }
    if (typeof b.sell === 'boolean') { save('sell', b.sell); log(q, b.sell ? 'Showed prices and upgrades' : 'Hid prices and upgrades') }
    if (typeof b.banner === 'string') { const v = text(b.banner, 200); save('banner', v); log(q, v ? 'Set announcement' : 'Removed announcement', v) }
    if (b.currencies !== undefined) { const v = checkCurrencies(b.currencies); if (!v) throw new Fail(400, 'currencies'); save('currencies', v); log(q, 'Changed currencies', `${v.list.map(c => c.code).join(', ')} (default ${v.def})`) }
    if (b.keep !== undefined) { const v = Math.min(90, Math.max(1, Math.round(+b.keep) || 7)); save('keep', v); log(q, 'Days to keep backups', String(v)) }
    r.json({})
  })
  app.post('/api/admin/logout-all', (q, r) => { confirm(q); run('DELETE FROM sessions WHERE user<>?', me(q)); log(q, 'Logged everyone out'); r.json({}) })
  app.post('/api/admin/compact', (q, r) => { db.exec('PRAGMA wal_checkpoint(TRUNCATE); VACUUM; PRAGMA wal_checkpoint(TRUNCATE)'); log(q, 'Compacted database'); r.json({}) })

  app.post('/api/admin/backups', (q, r) => { const name = backup('manual'); log(q, 'Made backup', name); r.json({ name }) })
  app.post('/api/admin/backups/:name/download', (q, r) => { confirm(q); const n = pick(q); log(q, 'Downloaded backup', n); r.download(resolve(dir, n)) })
  app.post('/api/admin/backups/:name/restore', (q, r) => { confirm(q); const n = pick(q), safe = backup('before'); restore(resolve(dir, n), me(q)); ensureSuper(); log(q, 'Restored backup', n); r.json({ safe }) })
  app.post('/api/admin/backups/:name/delete', (q, r) => { confirm(q); const n = pick(q); rmSync(join(dir, n)); log(q, 'Deleted backup', n); r.json({}) })
}
