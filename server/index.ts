import express, { type NextFunction, type Request, type Response } from 'express'
import { existsSync } from 'node:fs'
import { resolve } from 'node:path'
import { all, checkPass, code, get, hashPass, run, sha, token, tx } from './db'
import { calc, current, newBook, newProfile, streak, uid, type Book, type Profile } from '../shared/logic'
import { iso } from '../shared/dates'
import { PATTERNS } from '../shared/patterns'

const PROD = process.env.NODE_ENV === 'production', PORT = +(process.env.PORT ?? 3001), DAY = 864e5
const app = express()
app.disable('x-powered-by')
if (process.env.TRUST_PROXY) app.set('trust proxy', 1)
app.use((_q, r, n) => { r.set({ 'X-Content-Type-Options': 'nosniff', 'Referrer-Policy': 'no-referrer', 'X-Frame-Options': 'DENY' }); n() })
app.use(express.json({ limit: '2mb' }))

class Fail extends Error { constructor(public status: number, message: string) { super(message) } }
const uidOf = new WeakMap<Request, string>()
const me = (q: Request) => uidOf.get(q)!
const text = (v: unknown, max: number) => (typeof v === 'string' ? v.trim().slice(0, max) : '')
const cookie = (q: Request) => q.headers.cookie?.match(/(?:^|; )purl=([\w-]+)/)?.[1]

// ---------- login ----------
const tries = new Map<string, { n: number; until: number }>()
setInterval(() => { for (const [k, v] of tries) if (v.until < Date.now()) tries.delete(k); run('DELETE FROM sessions WHERE expires < ?', Date.now()) }, 6e5).unref()
function limit(key: string, max: number) {
  const t = tries.get(key)
  if (t && t.until > Date.now() && t.n >= max) throw new Fail(429, 'slow')
  tries.set(key, t && t.until > Date.now() ? { ...t, n: t.n + 1 } : { n: 1, until: Date.now() + 15 * 6e4 })
}
function start(res: Response, user: string) {
  const t = token()
  run('INSERT INTO sessions VALUES (?,?,?)', sha(t), user, Date.now() + 60 * DAY)
  res.cookie('purl', t, { httpOnly: true, sameSite: 'lax', secure: !!process.env.SECURE_COOKIE, maxAge: 60 * DAY, path: '/' })
}
const EMAIL = /^[^\s@]+@[^\s@]+\.[^\s@]+$/
const dummy = hashPass('nobody')

app.post('/api/register', (q, r) => {
  limit('reg:' + q.ip, 20)
  const email = text(q.body?.email, 200).toLowerCase(), name = text(q.body?.name, 40), pass = q.body?.password
  if (!EMAIL.test(email)) throw new Fail(400, 'email')
  if (!name) throw new Fail(400, 'name')
  if (typeof pass !== 'string' || pass.length < 8 || pass.length > 200) throw new Fail(400, 'password')
  if (get('SELECT 1 FROM users WHERE email=?', email)) throw new Fail(409, 'taken')
  const id = uid(), book = uid(), pr = { ...newProfile(['en', 'fr', 'ar'].includes(q.body.lang) ? q.body.lang : 'en', text(q.body.tz, 60) || 'UTC'), book }
  const h = hashPass(pass)
  tx(() => {
    run('INSERT INTO users (id,email,name,pass,code,profile) VALUES (?,?,?,?,?,?)', id, email, name, h, code(), JSON.stringify(pr))
    run('INSERT INTO books (id,name,data) VALUES (?,?,?)', book, name, JSON.stringify(newBook()))
    run('INSERT INTO members VALUES (?,?)', book, id)
  })
  start(r, id); r.json(state(id))
})
app.post('/api/login', (q, r) => {
  const email = text(q.body?.email, 200).toLowerCase()
  limit('in:' + q.ip, 60); limit('in:' + email, 10)
  const u = get('SELECT id,pass FROM users WHERE email=?', email), ok = checkPass(String(q.body?.password ?? '').slice(0, 200), u?.pass ?? dummy)
  if (!u || !ok) throw new Fail(401, 'login')
  tries.delete('in:' + email); start(r, u.id); r.json(state(u.id))
})
app.post('/api/logout', (q, r) => { const t = cookie(q); if (t) run('DELETE FROM sessions WHERE token=?', sha(t)); r.clearCookie('purl', { path: '/' }); r.json({}) })

// Open links: a gift before you have an account, and the phone widget.
app.get('/api/gifts/:code', (q, r) => {
  const g = get('SELECT pattern, taker, name FROM gifts JOIN users ON users.id=sender WHERE gifts.code=?', q.params.code)
  if (!g) throw new Fail(404, 'gift')
  r.json({ pattern: g.pattern, from: g.name, taken: !!g.taker })
})
function widget(tok: string) {
  const u = get('SELECT profile FROM users WHERE widget=?', tok)
  if (!u) throw new Fail(404, 'widget')
  const pr: Profile = JSON.parse(u.profile), b = get('SELECT data FROM books WHERE id=?', pr.book), book: Book | null = b ? JSON.parse(b.data) : null
  let today = iso(new Date()); try { today = new Intl.DateTimeFormat('en-CA', { timeZone: pr.tz }).format(new Date()) } catch { /* unknown zone: server date */ }
  const p = book && current(book, today), c = p && calc(p, today), d = c?.at[today]
  return { ready: !!d, left: d ? Math.round((d.allow - d.spent) * 100) / 100 : 0, cur: book?.cur ?? '', done: !!d?.closed, streak: streak(pr, today), month: c ? Math.round(c.left * 100) / 100 : 0, lang: pr.lang }
}
app.get('/api/widget/:token', (q, r) => { r.set('Cache-Control', 'no-store').json(widget(q.params.token)) })
app.get('/w/:token', (q, r) => {
  const w = widget(q.params.token), T = ({ en: ['Left today', 'Days in a row', 'Open Purl to plan this month'], fr: ['Reste aujourd’hui', 'Jours d’affilée', 'Ouvrez Purl pour planifier ce mois'], ar: ['المتبقي اليوم', 'أيام متتالية', 'افتح Purl لتخطيط هذا الشهر'] } as Record<string, string[]>)[w.lang] ?? []
  const n = w.left.toLocaleString('en-US'), cur = w.cur.replace(/[^\w]/g, '')
  r.set('Cache-Control', 'no-store').send(`<!DOCTYPE html><html lang="${w.lang === 'ar' ? 'ar" dir="rtl' : w.lang === 'fr' ? 'fr' : 'en'}"><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><meta http-equiv="refresh" content="60"><meta name="robots" content="noindex"><title>Purl</title><style>body{margin:0;min-height:100vh;display:grid;place-content:center;text-align:center;background:#d5e1ec;color:#14233d;font:18px/1.4 system-ui,sans-serif}b{display:block;font-size:min(26vw,110px);line-height:1}i{display:block;height:26px;margin:18px auto;width:min(80vw,320px);background:repeating-linear-gradient(90deg,#1f2f66 0 9px,#2c4083 9px 12px);border-radius:4px}@media(prefers-color-scheme:dark){body{background:#131c2c;color:#e6edf8}}</style>${w.ready ? `${T[0]}<b>${n}</b>${cur}<i></i>${T[1]}: ${w.streak}` : T[2]}</html>`)
})

// ---------- everything below needs a session ----------
app.use('/api', (q: Request, _r: Response, next: NextFunction) => {
  const t = cookie(q), s = t && get('SELECT user FROM sessions WHERE token=? AND expires>?', sha(t), Date.now())
  if (!s) throw new Fail(401, 'session')
  uidOf.set(q, s.user); next()
})
const people = (b: string) => all('SELECT users.id, name FROM members JOIN users ON users.id=members.user WHERE book=?', b)
const books = (u: string) => all('SELECT books.* FROM books JOIN members ON members.book=books.id WHERE user=?', u).map(b => ({ id: b.id, name: b.name, code: b.code, rev: b.rev, data: JSON.parse(b.data), members: people(b.id) }))
function state(id: string) {
  const u = get('SELECT * FROM users WHERE id=?', id)!
  return { user: { id, email: u.email, name: u.name, code: u.code, widget: u.widget }, profile: { rev: u.rev, data: JSON.parse(u.profile) }, books: books(id) }
}
const mine = (q: Request) => { const b = get('SELECT books.* FROM books JOIN members ON members.book=books.id WHERE books.id=? AND user=?', q.params.id, me(q)); if (!b) throw new Fail(404, 'book'); return b }

app.get('/api/me', (q, r) => { r.json(state(me(q))) })
// Saves carry the revision they started from. A stale one gets the newest copy back, and the app replays its change on top.
app.put('/api/profile', (q, r) => {
  const d = q.body?.data
  if (!d || typeof d !== 'object' || !Array.isArray(d.active) || !d.claims || !d.look) throw new Fail(400, 'data')
  if (run('UPDATE users SET profile=?, rev=rev+1 WHERE id=? AND rev=?', JSON.stringify(d), me(q), +q.body.rev).changes) return void r.json({ rev: +q.body.rev + 1 })
  const u = get('SELECT profile,rev FROM users WHERE id=?', me(q))!
  r.status(409).json({ rev: u.rev, data: JSON.parse(u.profile) })
})
app.put('/api/books/:id', (q, r) => {
  const b = mine(q), d = q.body?.data
  if (!d || typeof d !== 'object' || !d.periods || !Array.isArray(d.goals) || !Array.isArray(d.pins)) throw new Fail(400, 'data')
  if (run('UPDATE books SET data=?, rev=rev+1 WHERE id=? AND rev=?', JSON.stringify(d), b.id, +q.body.rev).changes) return void r.json({ rev: +q.body.rev + 1 })
  r.status(409).json({ rev: b.rev, data: JSON.parse(b.data) })
})
app.post('/api/books', (q, r) => {
  if (books(me(q)).length >= 10) throw new Fail(400, 'many')
  const id = uid(), b = newBook(text(q.body?.cur, 4) || 'TND')
  tx(() => { run('INSERT INTO books (id,name,data) VALUES (?,?,?)', id, text(q.body?.name, 40) || 'Purl', JSON.stringify(b)); run('INSERT INTO members VALUES (?,?)', id, me(q)) })
  r.json({ id, books: books(me(q)) })
})
app.post('/api/books/:id/invite', (q, r) => { const b = mine(q), c = b.code ?? code(); if (!b.code) run('UPDATE books SET code=? WHERE id=?', c, b.id); r.json({ code: c }) })
app.delete('/api/books/:id/invite', (q, r) => { run('UPDATE books SET code=NULL WHERE id=?', mine(q).id); r.json({}) })
app.post('/api/join', (q, r) => {
  limit('join:' + me(q), 20)
  const b = get('SELECT id FROM books WHERE code=?', text(q.body?.code, 20).toUpperCase())
  if (!b) throw new Fail(404, 'invite')
  if (people(b.id).length >= 6) throw new Fail(400, 'full')
  run('INSERT OR IGNORE INTO members VALUES (?,?)', b.id, me(q)); r.json({ id: b.id, books: books(me(q)) })
})
const orphans = () => run('DELETE FROM books WHERE id NOT IN (SELECT book FROM members)')
app.post('/api/books/:id/leave', (q, r) => {
  const b = mine(q)
  if (books(me(q)).length < 2) throw new Fail(400, 'last')
  tx(() => { run('DELETE FROM members WHERE book=? AND user=?', b.id, me(q)); orphans() }); r.json({ books: books(me(q)) })
})

// ---------- friends: they see that you showed up, never what you spent ----------
const day = (q: Request) => (/^\d{4}-\d\d-\d\d$/.test(String(q.query.today)) ? String(q.query.today) : iso(new Date()))
app.get('/api/friends', (q, r) => {
  const today = day(q), mineP: Profile = JSON.parse(get('SELECT profile FROM users WHERE id=?', me(q))!.profile)
  const rows = all('SELECT f.ok, f.a, u.id, u.name, u.profile FROM friends f JOIN users u ON u.id = CASE WHEN f.a=? THEN f.b ELSE f.a END WHERE f.a=? OR f.b=?', me(q), me(q), me(q))
  const both = (x: Profile) => { const a = new Set(mineP.active), i = new Set([...mineP.active, ...mineP.frozen]), j = new Set([...x.active, ...x.frozen]); return { active: x.active.filter(d => a.has(d)), frozen: [...i].filter(d => j.has(d)) } }
  r.json(rows.map(f => { const p: Profile = JSON.parse(f.profile); return f.ok ? { id: f.id, name: f.name, state: 'friend', today: p.active.includes(today), streak: streak(p, today), together: streak(both(p), today) } : { id: f.id, name: f.name, state: f.a === me(q) ? 'sent' : 'asked' } }))
})
app.post('/api/friends', (q, r) => {
  limit('friend:' + me(q), 30)
  const u = get('SELECT id FROM users WHERE code=?', text(q.body?.code, 20).toUpperCase())
  if (!u) throw new Fail(404, 'friend')
  if (u.id === me(q)) throw new Fail(400, 'self')
  const f = get('SELECT * FROM friends WHERE (a=? AND b=?) OR (a=? AND b=?)', me(q), u.id, u.id, me(q))
  if (f && f.a === u.id) run('UPDATE friends SET ok=1 WHERE a=? AND b=?', f.a, f.b)
  else if (!f) run('INSERT INTO friends (a,b) VALUES (?,?)', me(q), u.id)
  r.json({})
})
app.post('/api/friends/:id/accept', (q, r) => { if (!run('UPDATE friends SET ok=1 WHERE a=? AND b=?', q.params.id, me(q)).changes) throw new Fail(404, 'friend'); r.json({}) })
app.delete('/api/friends/:id', (q, r) => { run('DELETE FROM friends WHERE (a=? AND b=?) OR (a=? AND b=?)', me(q), q.params.id, q.params.id, me(q)); r.json({}) })

// ---------- gifts ----------
app.post('/api/gifts', (q, r) => {
  const id = text(q.body?.pattern, 20)
  if (!PATTERNS.some(p => p.id === id)) throw new Fail(400, 'gift')
  const c = code(10); run('INSERT INTO gifts (code,sender,pattern) VALUES (?,?,?)', c, me(q), id); r.json({ code: c })
})
app.post('/api/gifts/:code/claim', (q, r) => {
  const g = get('SELECT * FROM gifts WHERE code=?', q.params.code)
  if (!g) throw new Fail(404, 'gift')
  if (g.sender === me(q)) throw new Fail(400, 'own')
  if (g.taker !== me(q) && !run('UPDATE gifts SET taker=? WHERE code=? AND taker IS NULL', me(q), g.code).changes) throw new Fail(410, 'taken_gift')
  r.json({ pattern: g.pattern })
})

// ---------- account ----------
app.post('/api/widget', (q, r) => { const t = token(); run('UPDATE users SET widget=? WHERE id=?', t, me(q)); r.json({ widget: t }) })
app.delete('/api/widget', (q, r) => { run('UPDATE users SET widget=NULL WHERE id=?', me(q)); r.json({}) })
const confirm = (q: Request) => { limit('pw:' + me(q), 10); if (!checkPass(String(q.body?.password ?? '').slice(0, 200), get('SELECT pass FROM users WHERE id=?', me(q))!.pass)) throw new Fail(403, 'wrong') }
app.post('/api/password', (q, r) => {
  confirm(q); const p = q.body?.next
  if (typeof p !== 'string' || p.length < 8 || p.length > 200) throw new Fail(400, 'password')
  run('UPDATE users SET pass=? WHERE id=?', hashPass(p), me(q)); run('DELETE FROM sessions WHERE user=?', me(q)); start(r, me(q)); r.json({})
})
app.post('/api/delete-account', (q, r) => { confirm(q); tx(() => { run('DELETE FROM users WHERE id=?', me(q)); orphans() }); r.clearCookie('purl', { path: '/' }); r.json({}) })
app.use('/api', () => { throw new Fail(404, 'route') })

// ---------- receipt reader files and the built app ----------
const mod = (p: string) => express.static(resolve('node_modules', p), { maxAge: '7d', index: false })
app.use('/ocr/core', mod('tesseract.js-core')); app.use('/ocr/worker', mod('tesseract.js/dist'))
app.use('/ocr/lang', mod('@tesseract.js-data/eng/4.0.0_best_int'), mod('@tesseract.js-data/fra/4.0.0_best_int'))
if (PROD && existsSync('dist')) { app.use(express.static('dist')); app.use((q, r, n) => (q.method === 'GET' ? r.sendFile(resolve('dist/index.html')) : n())) }

app.use((e: any, _q: Request, r: Response, _n: NextFunction) => {
  const status = e instanceof Fail ? e.status : typeof e.status === 'number' ? e.status : 500
  if (status === 500) console.error(e)
  r.status(status).json({ error: e instanceof Fail ? e.message : 'server' })
})
app.listen(PORT, () => console.log(`Purl ${PROD ? 'app' : 'API'} on http://localhost:${PORT}`))
