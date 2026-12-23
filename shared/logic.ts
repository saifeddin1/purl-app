import { addDays, daysBetween, lastOnDay, monday, nextOnDay, range } from './dates'
import { PATTERNS, STARTERS, seasonPatterns } from './patterns'

// ---------- data ----------
export const CATS = ['food', 'cafe', 'move', 'home', 'fun', 'other'] as const
export type Cat = (typeof CATS)[number]
export const COL: Record<Cat, string> = { food: '#e2452f', cafe: '#94552f', move: '#d98a0c', home: '#25887b', fun: '#3f97d8', other: '#8860c8' }
export interface Spend { id: string; d: string; a: number; c: Cat; n?: string; by?: string }
export interface Bill { id: string; n: string; a: number; due: number }
export interface Plan { income: number; bills: Bill[]; save: number; already: number }
export interface Period extends Plan { start: string; end: string; from: string; sp: Spend[]; done: string[]; mend: string[]; paid: string[]; pics: Record<string, string> }
export interface Goal { id: string; n: string; target: number; by?: string; c: Cat; adds: { id: string; d: string; a: number }[] }
export interface Pin { id: string; n: string; a: number; c: Cat }
export interface Book { cur: string; payday: number; periods: Record<string, Period>; goals: Goal[]; pins: Pin[] }

export interface Quest { id: string; kind: 'log' | 'free' | 'tidy' | 'cap' | 'close'; goal: number; cat?: Cat; pay: number }
export interface Look { base: string; needle: string; fringe: string; bg: string }
export interface Profile {
  lang: string; tz: string; cat: string; book: string
  active: string[]; frozen: string[]; spares: number
  claims: Record<string, number>; spent: number
  owned: string[]; look: Look
  knit: Record<string, string>
  skeins: number; opened: { d: string; kind: string; value: string }[]
  quests: Record<string, Quest[]>
  /** Pages whose walkthrough is done. Accounts from before the walkthrough have no list. */
  tour?: string[]
}
export const newBook = (cur = 'TND'): Book => ({ cur, payday: 1, periods: {}, goals: [], pins: [] })
export const newProfile = (lang = 'en', tz = 'UTC'): Profile => ({
  lang, tz, cat: '', book: '', active: [], frozen: [], spares: 1, claims: {}, spent: 0,
  owned: [...STARTERS, 'navy', 'wood', 'classic', 'mist'], look: { base: 'navy', needle: 'wood', fringe: 'classic', bg: 'mist' },
  knit: {}, skeins: 0, opened: [], quests: {}, tour: [],
})
export const uid = () => Date.now().toString(36) + Math.random().toString(36).slice(2, 7)
export const round = (n: number) => Math.round(n * 1000) / 1000
export function num(v: unknown): number {
  let s = String(v ?? '').replace(/[٠-٩]/g, c => String(c.charCodeAt(0) - 1632)).replace(/٫/g, '.').replace(/[\s٬']/g, '')
  if (s.includes(',') && s.includes('.')) s = s.lastIndexOf(',') > s.lastIndexOf('.') ? s.replace(/\./g, '').replace(',', '.') : s.replace(/,/g, '')
  else s = s.replace(',', '.')
  const n = Number(s)
  return Number.isFinite(n) && n > 0 && n < 1e9 ? round(n) : 0
}
const hash = (s: string) => { let h = 2166136261; for (const c of s) h = Math.imul(h ^ c.charCodeAt(0), 16777619); return h >>> 0 }

// ---------- budget months, which start on payday ----------
export const free = (p: Plan) => round(p.income - p.bills.reduce((s, b) => s + b.a, 0) - p.save - p.already)
export const current = (b: Book, today: string) => Object.values(b.periods).find(p => p.start <= today && today <= p.end)
export const sorted = (b: Book) => Object.values(b.periods).sort((x, y) => (x.start < y.start ? 1 : -1))
export function bounds(b: Book, today: string) {
  const last = sorted(b).filter(p => p.end < today)[0]
  let start = lastOnDay(today, b.payday)
  if (last && last.end >= start) start = addDays(last.end, 1)
  return { start, end: addDays(nextOnDay(today, b.payday, true), -1) }
}
/** A new payday moves the end of the month in progress, never its past days. */
export function setPayday(b: Book, day: number, today: string) {
  b.payday = day
  const p = current(b, today)
  if (p) p.end = addDays(nextOnDay(today, day, true), -1)
}
export interface Day { d: string; items: Spend[]; spent: number; allow: number; over: boolean; closed: boolean; waiting: boolean; mended: boolean; tidy: boolean; show: boolean; after: number }
export interface Calc { days: Day[]; at: Record<string, Day>; N: number; T: number; free: number; left: number; run: number; needles: number; pics: { w: number; id: string }[] }
/** T is today's index in the month: -1 before it starts, N after it ends. */
export function calc(p: Period, today: string, extra?: { d: string; a: number; c: Cat }): Calc {
  const dates = range(p.from, p.end), N = dates.length, T = today < p.from ? -1 : Math.min(N, daysBetween(p.from, today))
  const by: Record<string, Spend[]> = {}
  for (const s of p.sp) (by[s.d] ??= []).push(s)
  const F = free(p), done = new Set(p.done), mend = new Set(p.mend), days: Day[] = [], at: Record<string, Day> = {}
  let cum = 0, run = 0, earned = 0
  dates.forEach((d, i) => {
    const items = [...(by[d] ?? [])]
    if (extra?.d === d) items.push({ id: '+', ...extra })
    const spent = items.reduce((s, x) => s + x.a, 0), allow = Math.max(0, (F - cum) / (N - i)), over = spent > allow + .005
    const past = i < T, closed = done.has(d) || (past && spent > 0), mended = over && mend.has(d), tidy = closed && !over
    cum += spent
    if (past || (i === T && closed)) { run = tidy ? run + 1 : 0; if (tidy && run % 4 === 0) earned++ }
    days.push(at[d] = { d, items, spent, allow, over, closed, waiting: past && !closed, mended, tidy, show: closed && (!over || mended), after: F - cum })
  })
  const pics: Calc['pics'] = []
  for (let w = 0; w * 7 + 6 < N; w++) if (days.slice(w * 7, w * 7 + 7).every(x => x.show)) pics.push({ w, id: p.pics[w] ?? 'star' })
  return { days, at, N, T, free: F, left: F - cum, run, needles: Math.max(0, earned - days.filter(x => x.mended).length), pics }
}
export const slotOf = (p: Period, d: string) => { const i = daysBetween(p.from, d), w = Math.floor(i / 7); return { w, pos: i % 7, full: w * 7 + 6 <= daysBetween(p.from, p.end) } }

// ---------- pictures ----------
export const deck = (pr: Profile, date: string) => [...new Set([...PATTERNS.filter(x => pr.owned.includes(x.id)).map(x => x.id), ...seasonPatterns(date)])]
export function choosePicture(pr: Profile, p: Period, today: string): string {
  const used = Object.values(p.pics), knit = Object.values(pr.knit), season = seasonPatterns(today).filter(id => !used.includes(id) && !knit.includes(id))
  if (season.length) return season[0]
  const score = (id: string) => used.filter(x => x === id).length * 100 + knit.filter(x => x === id).length + (hash(p.start + id) % 100) / 100
  return deck(pr, today).sort((a, b) => score(a) - score(b))[0]
}

// ---------- streak ----------
export function streak(pr: Pick<Profile, 'active' | 'frozen'>, today: string) {
  const act = new Set(pr.active), ice = new Set(pr.frozen)
  let d = act.has(today) ? today : addDays(today, -1), n = 0
  while (act.has(d) || ice.has(d)) { if (act.has(d)) n++; d = addDays(d, -1) }
  return n
}
/** Fills missed days with spare yarn, but only if there is enough to reach the last active day. */
export function useSpares(pr: Profile, today: string) {
  const seen = [...pr.active, ...pr.frozen].filter(d => d < today).sort().at(-1)
  if (!seen) return 0
  const gap = daysBetween(seen, today) - 1
  if (gap < 1 || gap > pr.spares) return 0
  for (let i = 1; i <= gap; i++) pr.frozen.push(addDays(seen, i))
  pr.spares -= gap
  return gap
}

// ---------- stitches: earned for showing up, never for the size of a purchase ----------
export const PAY = { log: 5, row: 10, tidy: 5, picture: 50, skein: 0 }
const claim = (pr: Profile, k: string, n: number) => { if (k in pr.claims) return false; pr.claims[k] = n; return true }
export const xp = (pr: Profile) => Object.values(pr.claims).reduce((s, n) => s + n, 0)
export const stitches = (pr: Profile) => xp(pr) - pr.spent
export const LEVELS = [0, 150, 400, 800, 1400, 2200, 3200]
const GIFTS: Record<number, string> = { 1: 'tulip', 2: 'teapot', 3: 'owl', 4: 'khomsa', 5: 'rocket', 6: 'crown' }
export const level = (pr: Profile) => { const x = xp(pr); let l = 0; while (l + 1 < LEVELS.length && x >= LEVELS[l + 1]) l++; return l }
export const levelGift = (l: number) => GIFTS[l]

/** Marks today as active, pays for up to three purchases a day, and hands out spare yarn and skeins. */
export function showUp(pr: Profile, today: string, logged: boolean) {
  useSpares(pr, today)
  if (logged) for (let i = 1; i <= 3; i++) if (claim(pr, `log:${today}:${i}`, PAY.log)) break
  if (pr.active.includes(today)) return
  pr.active.push(today)
  if (streak(pr, today) % 7 === 0 && claim(pr, `spare:${today}`, 0)) pr.spares = Math.min(2, pr.spares + 1)
  const w = monday(today)
  if (range(w, addDays(w, 6)).every(d => pr.active.includes(d)) && claim(pr, `skein:${w}`, 0)) pr.skeins++
}
/** Pays for everything a scarf has earned. Safe to run any number of times. */
export function settle(pr: Profile, bookId: string, b: Book, today: string): boolean {
  const before = Object.keys(pr.claims).length + Object.keys(pr.knit).length + pr.owned.length
  for (const p of Object.values(b.periods)) {
    const c = calc(p, today)
    for (const x of c.days) if (x.closed && x.d <= today && daysBetween(x.d, today) <= 14) {
      claim(pr, `row:${bookId}:${x.d}`, PAY.row)
      if (x.tidy) claim(pr, `tidy:${bookId}:${x.d}`, PAY.tidy)
    }
    for (const { w, id } of c.pics) {
      const k = `${bookId}:${p.start}:${w}`
      if (!pr.knit[k]) { pr.knit[k] = id; claim(pr, 'pic:' + k, daysBetween(addDays(p.from, w * 7 + 6), today) <= 14 ? PAY.picture : 0) }
      if (!pr.owned.includes(id)) pr.owned.push(id)
    }
  }
  if (!pr.owned.includes('mist')) pr.owned.push('mist') // replaced the old pink background
  if (!ITEMS.some(i => i.id === pr.look.bg)) pr.look.bg = 'mist'
  for (let l = 1; l <= level(pr); l++) if (GIFTS[l] && !pr.owned.includes(GIFTS[l])) pr.owned.push(GIFTS[l])
  return before !== Object.keys(pr.claims).length + Object.keys(pr.knit).length + pr.owned.length
}

// ---------- shop ----------
export interface Item { id: string; kind: keyof Look; price: number; color: string }
export const ITEMS: Item[] = [
  { id: 'navy', kind: 'base', price: 0, color: '#1f2f66' }, { id: 'plum', kind: 'base', price: 80, color: '#5b1f52' }, { id: 'forest', kind: 'base', price: 80, color: '#1d4a3a' },
  { id: 'coal', kind: 'base', price: 100, color: '#2f2f38' }, { id: 'brick', kind: 'base', price: 100, color: '#7d2a22' }, { id: 'sea', kind: 'base', price: 150, color: '#0f5f7a' },
  { id: 'wood', kind: 'needle', price: 0, color: '#c98a3c' }, { id: 'steel', kind: 'needle', price: 60, color: '#8b95a5' }, { id: 'coral', kind: 'needle', price: 60, color: '#ee5b4a' }, { id: 'gold', kind: 'needle', price: 200, color: '#e3b11c' },
  { id: 'classic', kind: 'fringe', price: 0, color: '' }, { id: 'tassel', kind: 'fringe', price: 90, color: '' }, { id: 'pompom', kind: 'fringe', price: 140, color: '' },
  { id: 'mist', kind: 'bg', price: 0, color: '#d5e1ec' }, { id: 'butter', kind: 'bg', price: 120, color: '#f7d774' }, { id: 'mint', kind: 'bg', price: 120, color: '#a5dcc3' }, { id: 'sky', kind: 'bg', price: 120, color: '#a9d2f5' }, { id: 'lilac', kind: 'bg', price: 160, color: '#cdbcf4' },
]
export const SPARE_PRICE = 60, GIFT_PRICE = 40
export const patternPrice = (id: string) => PATTERNS.find(p => p.id === id)?.rarity === 'uncommon' ? 120 : 0
export function buy(pr: Profile, id: string): boolean {
  const price = id === 'spare' ? SPARE_PRICE : ITEMS.find(i => i.id === id)?.price || patternPrice(id)
  if (!price || stitches(pr) < price || (id === 'spare' ? pr.spares >= 2 : pr.owned.includes(id))) return false
  pr.spent += price
  if (id === 'spare') pr.spares++
  else pr.owned.push(id)
  return true
}
/** Odds shown to the user: 60% stitches, 20% spare yarn, 20% a pattern. */
export function skeinPrize(pr: Profile, r1 = Math.random(), r2 = Math.random()): { kind: 'stitches' | 'spare' | 'pattern'; value: string } {
  const pool = PATTERNS.filter(p => (p.rarity === 'rare' || p.rarity === 'uncommon') && !pr.owned.includes(p.id))
  if (r1 >= .8 && pool.length) return { kind: 'pattern', value: pool[Math.floor(r2 * pool.length)].id }
  if (r1 >= .6 && r1 < .8 && pr.spares < 2) return { kind: 'spare', value: '1' }
  return { kind: 'stitches', value: String(20 + Math.floor(r2 * 5) * 10) }
}
export function openSkein(pr: Profile, today: string, prize: ReturnType<typeof skeinPrize>) {
  if (pr.skeins < 1) return
  pr.skeins--
  if (prize.kind === 'pattern') { if (!pr.owned.includes(prize.value)) pr.owned.push(prize.value) }
  else if (prize.kind === 'spare') pr.spares = Math.min(2, pr.spares + 1)
  else claim(pr, `open:${today}:${pr.opened.length}`, +prize.value)
  pr.opened.push({ d: today, ...prize })
}

// ---------- weekly quests ----------
const allDays = (b: Book, today: string) => { const m: Record<string, Day> = {}; for (const p of Object.values(b.periods)) for (const x of calc(p, today).days) if (x.d <= today) m[x.d] = x; return m }
export function makeQuests(b: Book, week: string, seed: string): Quest[] {
  const h = hash(seed + week), past = Object.values(b.periods).flatMap(p => p.sp).filter(s => s.d < week && s.d >= addDays(week, -28))
  const by = CATS.map(c => [c, past.filter(s => s.c === c).reduce((a, s) => a + s.a, 0)] as const).filter(x => x[1] > 0 && x[0] !== 'home').sort((x, y) => y[1] - x[1])
  const weeks = Math.max(1, Math.ceil((past.length ? daysBetween(past.map(s => s.d).sort()[0], week) : 7) / 7))
  const p = sorted(b)[0], daily = p ? Math.max(0, free(p)) / (daysBetween(p.from, p.end) + 1) : 0
  const pick = by.length ? by[h % Math.min(3, by.length)] : null
  const cat: Cat = pick?.[0] ?? (['cafe', 'fun', 'food'] as Cat[])[h % 3]
  const raw = pick ? pick[1] / weeks * .85 : daily * 2, cap = raw >= 10 ? Math.round(raw / 5) * 5 : Math.max(1, Math.ceil(raw))
  return [
    h % 2 ? { id: 'a', kind: 'log', goal: 5, pay: 30 } : { id: 'a', kind: 'close', goal: 6, pay: 30 },
    h % 3 ? { id: 'b', kind: 'free', goal: 2, pay: 40 } : { id: 'b', kind: 'tidy', goal: 5, pay: 40 },
    { id: 'c', kind: 'cap', goal: cap, cat, pay: 50 },
  ]
}
export function questState(q: Quest, week: string, pr: Profile, b: Book, today: string) {
  const end = addDays(week, 6), over = today > end, days = allDays(b, today), wk = range(week, end)
  const active = wk.filter(d => pr.active.includes(d)).length, inWeek = wk.map(d => days[d]).filter(Boolean)
  let n = 0, ok = false
  if (q.kind === 'log') n = active
  if (q.kind === 'close') n = inWeek.filter(x => x.closed).length
  if (q.kind === 'free') n = inWeek.filter(x => x.closed && !x.spent).length
  if (q.kind === 'tidy') n = inWeek.filter(x => x.tidy).length
  if (q.kind === 'cap') { n = inWeek.flatMap(x => x.items).filter(s => s.c === q.cat).reduce((s, x) => s + x.a, 0); ok = over && active >= 4 && n <= q.goal }
  else ok = n >= q.goal
  return { n, ok, over, failed: q.kind === 'cap' ? n > q.goal || (over && !ok) : over && !ok, collected: `quest:${week}:${q.id}` in pr.claims }
}
export const collectQuest = (pr: Profile, week: string, q: Quest) => claim(pr, `quest:${week}:${q.id}`, q.pay)

// ---------- quick add ----------
/** The same note and wool twice in 45 days is a repeat, whatever it cost. It offers the usual amount, or the latest when none stands out. */
export function repeats(b: Book, today: string): Pin[] {
  const m = new Map<string, Spend[]>()
  for (const p of sorted(b)) for (const s of p.sp) if (daysBetween(s.d, today) <= 45) {
    const key = [(s.n ?? '').trim().toLowerCase(), s.c].join('|')
    m.set(key, [...(m.get(key) ?? []), s])
  }
  const id = (x: { n: string; a: number; c: Cat }) => [x.n.trim().toLowerCase(), x.a, x.c].join('|'), pinned = new Set(b.pins.map(id))
  return [...m.values()].filter(v => v.length >= 2).sort((x, y) => y.length - x.length).map(v => {
    const late = v.map((s, i) => ({ s, i })).sort((x, y) => (x.s.d === y.s.d ? y.i - x.i : x.s.d < y.s.d ? 1 : -1)).map(x => x.s), times = (a: number) => v.filter(s => s.a === a).length
    const { n = '', a, c } = late.reduce((x, y) => (times(y.a) > times(x.a) ? y : x))
    return { id: id({ n, a, c }), n, a, c }
  }).filter(v => !pinned.has(v.id)).slice(0, 4)
}

// ---------- bills ----------
export function billDate(p: Period, bill: Bill) { const d = range(p.start, p.end).find(x => +x.slice(8) === bill.due); return d ?? p.end }
export const dueSoon = (p: Period, today: string) => p.bills.filter(x => !p.paid.includes(x.id)).map(x => ({ ...x, on: billDate(p, x) })).map(x => ({ ...x, days: daysBetween(today, x.on) })).filter(x => x.days <= 3 && x.on >= p.from).sort((x, y) => x.days - y.days)

// ---------- can I afford it ----------
export function afford(p: Period, today: string, a: number, d: string) {
  const c0 = calc(p, today), c1 = calc(p, today, { d, a, c: 'other' }), x = c1.at[d], rest = c1.N - 1 - daysBetween(p.from, d)
  const before = rest ? Math.max(0, c0.at[d].after / rest) : 0, after = rest ? Math.max(0, x.after / rest) : 0
  const kind = x.spent <= x.allow + .005 ? 'yes' : x.after >= 0 && (rest === 0 || after >= before * .6) ? 'tight' : x.after >= 0 ? 'hard' : 'no'
  return { kind: kind as 'yes' | 'tight' | 'hard' | 'no', before, after, short: Math.max(0, -x.after), rest, months: p.save > 0 ? Math.ceil(a / p.save) : 0 }
}

// ---------- monthly story ----------
export function story(p: Period, today: string) {
  const c = calc(p, today), seen = c.days.filter(x => x.d <= today), wk: Record<string, number> = {}
  let best = 0, run = 0
  for (const x of seen) { run = x.tidy ? run + 1 : 0; best = Math.max(best, run) }
  const weeks = Array.from({ length: Math.floor(seen.length / 7) }, (_, w) => seen.slice(w * 7, w * 7 + 7))
  const bestWeek = weeks.map((w, i) => ({ i, tidy: w.filter(x => x.tidy).length, spent: w.reduce((s, x) => s + x.spent, 0), from: w[0].d, to: w[6].d })).sort((x, y) => y.tidy - x.tidy || x.spent - y.spent)[0]
  for (const s of p.sp) wk[s.c] = (wk[s.c] ?? 0) + s.a
  const cats = CATS.map(k => ({ c: k, a: round(wk[k] ?? 0) })).filter(x => x.a > 0).sort((x, y) => y.a - x.a)
  return { free: seen.filter(x => x.closed && !x.spent).length, tidy: seen.filter(x => x.tidy).length, days: seen.length, best, bestWeek, cats, pics: c.pics, spent: round(p.sp.reduce((s, x) => s + x.a, 0)), left: c.left, over: today > p.end }
}

// ---------- backup ----------
const arr = (x: unknown): any[] => (Array.isArray(x) ? x : [])
const str = (x: unknown, n = 60) => String(x ?? '').slice(0, n)
const cat = (c: unknown): Cat => (CATS.includes(c as Cat) ? (c as Cat) : 'other')
const DATE = /^\d{4}-\d\d-\d\d$/
/** Reads a Purl backup, or the data saved by the first one-page Purl. Returns null when it is neither. */
export function readBackup(text: string): { book: Book; profile?: Partial<Profile> } | null {
  let j: any
  try { j = JSON.parse(text); if (typeof j === 'string') j = JSON.parse(j) } catch { return null }
  if (!j || typeof j !== 'object') return null
  const b = newBook()
  if (j.purl === 1 && j.book?.periods) {
    b.cur = str(j.book.cur, 4) || 'TND'
    b.payday = Math.min(28, Math.max(1, Math.round(+j.book.payday) || 1))
    for (const p of Object.values<any>(j.book.periods)) {
      if (!p || !DATE.test(p.start) || !DATE.test(p.end) || !DATE.test(p.from) || p.from < p.start || p.end < p.from || daysBetween(p.start, p.end) > 70) return null
      b.periods[p.start] = {
        start: p.start, end: p.end, from: p.from, income: num(p.income), save: num(p.save), already: num(p.already),
        bills: arr(p.bills).map(x => ({ id: str(x.id) || uid(), n: str(x.n, 40), a: num(x.a), due: Math.min(28, Math.max(1, +x.due || 1)) })),
        sp: arr(p.sp).filter(s => DATE.test(s?.d) && num(s.a)).map(s => ({ id: str(s.id) || uid(), d: s.d, a: num(s.a), c: cat(s.c), n: str(s.n, 40), ...(s.by ? { by: str(s.by) } : {}) })),
        done: arr(p.done).filter(d => DATE.test(d)), mend: arr(p.mend).filter(d => DATE.test(d)), paid: arr(p.paid).map(x => str(x)),
        pics: Object.fromEntries(Object.entries(p.pics ?? {}).filter(([k, v]) => /^\d$/.test(k) && PATTERNS.some(x => x.id === v))) as Record<string, string>,
      }
    }
    b.goals = arr(j.book.goals).filter(g => num(g?.target)).map(g => ({ id: str(g.id) || uid(), n: str(g.n, 40), target: num(g.target), c: cat(g.c), ...(DATE.test(g.by) ? { by: g.by } : {}), adds: arr(g.adds).filter(a => DATE.test(a?.d) && Number.isFinite(+a.a)).map(a => ({ id: str(a.id) || uid(), d: a.d, a: round(+a.a) })) }))
    b.pins = arr(j.book.pins).filter(x => num(x?.a)).map(x => ({ id: str(x.id) || uid(), n: str(x.n, 40), a: num(x.a), c: cat(x.c) }))
    return { book: b }
  }
  const months = Object.entries<any>(j).filter(([k, m]) => /^\d{4}-\d\d$/.test(k) && m && Array.isArray(m.sp))
  if (!months.length) return null
  const old = ['star', 'cat', 'house', 'fish', 'heart', 'pine', 'butterfly']
  for (const [k, m] of months) {
    const day = (d: number) => `${k}-${String(d).padStart(2, '0')}`, start = day(1), end = addDays(nextOnDay(start, 1, true), -1), from = day(Math.max(1, +m.start || 1))
    b.cur = str(m.cur, 4) || 'TND'
    const pics: Record<string, string> = {}
    for (let w = 0; w < 5; w++) pics[w] = old[(+k.slice(0, 4) * 12 + +k.slice(5) + w * 2 + 1) % 7]
    b.periods[start] = { start, end, from, income: num(m.income), save: num(m.save), already: num(m.already), bills: arr(m.bills).map(x => ({ id: uid(), n: str(x.n, 40), a: num(x.a), due: 1 })), sp: m.sp.filter((s: any) => num(s.a)).map((s: any) => ({ id: str(s.id) || uid(), d: day(+s.d), a: num(s.a), c: cat(s.c), n: str(s.n, 40) })), done: arr(m.done).map(day), mend: arr(m.mend).map(day), paid: [], pics }
  }
  return { book: b }
}

// ---------- typed, spoken or scanned entries ----------
const WORDS: Record<Cat, string> = {
  food: 'grocery groceries supermarket market lunch dinner breakfast pizza sandwich burger restaurant food bread courses supermarché marché déjeuner dîner resto pain épicerie carrefour monoprix aziza طعام أكل اكل غداء عشاء فطور خبز سوبرماركت مطعم ماكلة خضار خضرة عطار',
  cafe: 'coffee café cafe cappuccino espresso express tea thé latte juice jus قهوة قهاوي كافي شاي عصير تاي',
  move: 'taxi bus train metro métro louage fuel petrol gas parking uber bolt essence carburant péage تاكسي حافلة كار قطار ميترو لواج بنزين وقود ايسونس',
  home: 'rent electricity water internet furniture cleaning loyer électricité eau meuble steg sonede كراء كهرباء ماء انترنت أثاث ضوء',
  fun: 'cinema movie game concert party gift netflix ciné film jeu fête cadeau سينما لعبة حفلة هدية فيلم',
  other: '',
}
const norm = (s: string) => s.toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, '').replace(/[أإآ]/g, 'ا')
export function guessCat(text: string): Cat {
  const w = norm(text).split(/[^\p{L}]+/u)
  for (const c of CATS) if (WORDS[c].split(' ').some(k => k && w.some(x => x === norm(k) || x === 'ال' + norm(k)))) return c
  return 'other'
}
const MONEY = /(?<![\p{L}])(dinars?|dt|tnd|eur|euros?|usd|dollars?|€|\$|£|sar|riyals?|دينار|دنانير|دينارات|دت|ريال|يورو)(?![\p{L}])/giu
export function parseEntry(text: string): { a: number; c: Cat; n: string } {
  const s = text.replace(/[٠-٩]/g, c => String(c.charCodeAt(0) - 1632)).replace(/٫/g, '.'), m = s.match(/\d+(?:[.,]\d+)?/)
  const n = s.replace(m?.[0] ?? '', ' ').replace(MONEY, ' ').replace(/(?<![\p{L}])(for|on|at|pour|de|a|في|على|متاع)(?![\p{L}])/giu, ' ').replace(/\s+/g, ' ').trim()
  return { a: m ? num(m[0]) : 0, c: guessCat(n), n: n.slice(0, 40) }
}
export function parseReceipt(text: string): { a: number; c: Cat; n: string } {
  const lines = text.split('\n').map(l => l.trim()).filter(Boolean)
  const sums = (l: string) => [...l.matchAll(/\d{1,3}(?:[ ,.]\d{3})*[.,]\d{2,3}|\d+[.,]\d{2,3}/g)].map(m => { const s = m[0].replace(/ /g, ''), i = Math.max(s.lastIndexOf('.'), s.lastIndexOf(',')); return round(+(s.slice(0, i).replace(/[.,]/g, '') + '.' + s.slice(i + 1))) }).filter(n => n > 0 && n < 1e6)
  const total = lines.filter(l => /total|a payer|à payer|montant|net|المجموع|الجملة/i.test(l) && !/sub|sous|ht\b|tva|tax/i.test(l)).flatMap(sums)
  const pool = total.length ? total : lines.filter(l => !/cash|change|especes|espèces|rendu/i.test(l)).flatMap(sums)
  const name = lines.find(l => (l.match(/\p{L}/gu)?.length ?? 0) >= 4) ?? ''
  return { a: pool.length ? Math.max(...pool) : 0, c: guessCat(text), n: name.replace(/[^\p{L}\p{N} '&-]/gu, '').trim().slice(0, 40) }
}
