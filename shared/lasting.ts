import { addDays, daysBetween, nextOnDay } from './dates'
import { FIX, billsOf, bounds, calc, current, free, heldFor, isFix, round, sorted, uid, type Bill, type Book, type Cat, type Change, type Day, type Debt, type Goal, type Period } from './logic'

const EPS = 1e-6, sum = (l: { a: number }[]) => l.reduce((s, x) => s + x.a, 0)
/** A friendly amount near `x`, such as 5, 20 or 60. */
export function nice(x: number) {
  if (!(x > 0)) return 0
  const m = 10 ** Math.floor(Math.log10(x)), f = x / m
  return round([1, 2, 3, 4, 5, 6, 8, 10].reduce((a, b) => (Math.abs(b - f) < Math.abs(a - f) ? b : a)) * m)
}

// ---------- how long the money lasts ----------
/** Every finished day of the book before today, oldest first. */
const history = (b: Book, today: string) => sorted(b).reverse().flatMap(p => calc(p, today).days).filter(x => x.closed && x.d < today)
/** What a day had when the month, or its first money, came in. It stays put, so later money adds days instead of bigger days. */
function basePace(p: Period) {
  let have = free(p), from = p.from
  for (const i of [...(p.ins ?? [])].sort((x, y) => (x.d < y.d ? -1 : 1))) { if (have > 0) break; have += i.a; from = i.d }
  return have > 0 ? have / (daysBetween(from, p.end) + 1) : 0
}
/** Usual spending over the last four weeks. The most expensive day is left out, so one big purchase never sets the pace. */
function paceAt(hist: Day[], p: Period, day: string) {
  const l = hist.filter(x => x.d < day && daysBetween(x.d, day) <= 28).map(x => x.spent).sort((x, y) => x - y).slice(0, -1)
  const m = l.length >= 4 ? l.reduce((s, x) => s + x, 0) / l.length : 0
  return m > 0 ? m : basePace(p)
}
export const usualPace = (b: Book, p: Period, today: string) => round(paceAt(history(b, today), p, today))

export interface Lasts { until: string | null; n: number; left: number; pace: number; ref: number; spent: number; moved: boolean }
/** The last day the money reaches at the usual pace. Today counts as a usual day until it is finished or turns out bigger. */
export function lasts(b: Book, p: Period, today: string, extra?: { d: string; a: number; c: Cat }): Lasts {
  const c = calc(p, today, extra), x = c.at[today], pace = usualPace(b, p, today), spent = x?.spent ?? 0, left = round(c.left), start = left + spent
  const reach = (used: number) => Math.max(0, Math.min(400, Math.floor((start - used) / pace + EPS)))
  const none = left <= .005 || pace <= 0, n = none ? 0 : reach(x?.closed ? spent : Math.max(spent, pace))
  return { until: none ? null : addDays(today, n), n, left, pace, ref: Math.min(pace, x?.allow ?? pace), spent, moved: !none && n < reach(pace) }
}
/** Days gained this month by spending less than usual. One day never wins or costs more than one. */
export function daysWon(b: Book, p: Period, today: string) {
  const c = calc(p, today), hist = history(b, today)
  const n = c.days.filter(x => x.closed && x.d <= today).reduce((s, x) => { const u = paceAt(hist, p, x.d); return u > 0 ? s + Math.max(-1, (u - x.spent) / u) : s }, 0)
  return Math.max(0, Math.floor(n + EPS))
}
/** The wool that won days this past week. Eating less, or paying less for the home, is never something to cheer for. */
export function wonBy(b: Book, today: string): { c: Cat; n: number } | null {
  const h = history(b, today), now = h.filter(x => daysBetween(x.d, today) <= 7), old = h.filter(x => { const n = daysBetween(x.d, today); return n > 7 && n <= 28 })
  if (now.length < 5 || old.length < 10) return null
  const avg = (l: Day[], c?: Cat) => l.reduce((s, x) => s + sum(x.items.filter(i => !c || i.c === c)), 0) / l.length, pace = avg(old)
  if (!pace || avg(now) >= pace || avg(now, 'food') < avg(old, 'food') * .85) return null
  const top = (['cafe', 'fun', 'move'] as Cat[]).map(c => ({ c, n: Math.floor((avg(old, c) - avg(now, c)) * 7 / pace + EPS) })).sort((x, y) => y.n - x.n)[0]
  return top.n > 0 ? top : null
}

// ---------- money came in ----------
export const moneyIn = (p: Period, today: string, a: number, id = uid()) => { (p.ins ??= []).push({ id, d: today, a: round(a) }); return id }
/** Makes what is left match what the person really has. Says how much that changed, or 0 when it was already right. */
export function correct(p: Period, today: string, have: number, id = uid()) {
  const a = round(have - calc(p, today).left); if (Math.abs(a) < .005) return 0
  ;(p.ins ??= []).push({ id: FIX + id, d: today, a }); return a
}
/** Marks money that came in as a correction, or back as income. */
export const markFix = (p: Period, id: string, on: boolean) => { const i = p.ins?.find(x => x.id === id); if (i) i.id = on ? FIX + id : id.slice(FIX.length) }
/** What the date becomes, and how many days that adds. */
export function withMoney(b: Book, p: Period, today: string, a: number) {
  const q = structuredClone(p), c: Book = { ...b, periods: { ...b.periods, [p.start]: q } }, was = lasts(b, p, today); moneyIn(q, today, a)
  const now = lasts(c, q, today); return { now, more: !now.until ? 0 : was.until ? now.n - was.n : now.n + 1 }
}
export function quickAmounts(pace: number) { const l = pace > 0 ? [...new Set([1.5, 3, 4, 7].map(k => nice(pace * k)))] : []; return l.length === 4 ? l : [20, 40, 60, 100] }

// ---------- a tight month ----------
/** What the bills need beyond the money there is. Bills that wait are out of the sum. */
export const shortBy = (p: Pick<Period, 'income' | 'bills' | 'already'> & { ins?: { a: number }[] }) => round(Math.max(0, billsOf(p) + p.already - p.income - sum(p.ins ?? [])))
/** The biggest unpaid bill is the one to protect, as long as the money covers it. */
export function firstBill(p: Period) { const b = p.bills.filter(x => !p.paid.includes(x.id)).sort((x, y) => y.a - x.a)[0]; return b && !b.wait && b.a <= p.income + sum(p.ins ?? []) + EPS ? b : null }
/** An earlier stretch with very little left that the person came through. */
export function hardTime(b: Book, today: string): { start: string; left: number; days: number } | null {
  let best: { start: string; left: number; days: number; r: number } | null = null
  for (const p of sorted(b).filter(p => p.end < today && p.sp.length)) {
    const c = calc(p, today), plan = basePace(p); if (c.left < 0 || !plan) continue
    c.days.forEach((x, i) => { const days = c.N - 1 - i, r = x.after / days / plan; if (days >= 3 && days <= 12 && x.after > 0 && r < .6 && (!best || r < best.r)) best = { start: p.start, left: round(x.after), days, r } })
  }
  return best
}

// ---------- savings, and where a deposit comes from ----------
/** Savings of this month that no goal or cushion has taken yet. */
function savingsLeft(b: Book, p: Period) {
  const l = [...b.goals.flatMap(g => g.adds), ...(b.cushion?.adds ?? []).filter(x => x.a > 0)].filter(x => x.d >= p.start && x.d <= p.end), ids = new Set(l.map(x => x.id))
  return Math.max(0, (p.tight ? 0 : p.save) - sum(l) + sum((p.moved ?? []).filter(m => ids.has(m.id))))
}
/** The part of a deposit that this month's savings don't cover, so it comes off the days. */
export const fromDays = (b: Book, p: Period, a: number) => round(Math.max(0, a - savingsLeft(b, p)))
/** Puts money into a goal, or into the cushion when there is no goal id. */
export function deposit(b: Book, key: string, today: string, a: number, goal?: string, id = uid()) {
  const p = b.periods[key], m = p ? fromDays(b, p, a) : 0
  if (goal) b.goals.find(g => g.id === goal)?.adds.push({ id, d: today, a: round(a) })
  else { const u = p ? usualPace(b, p, today) : 0; b.cushion ??= { day: 0, adds: [] }; if (sum(b.cushion.adds) <= .005 || !b.cushion.day) b.cushion.day = dayPrice(u || a); b.cushion.adds.push({ id, d: today, a: round(a) }) }
  if (m > 0) (p.moved ??= []).push({ id, d: today, a: m })
  return id
}
/** Takes money out of a goal. What had come off the days this month goes back to them. */
export function takeOut(b: Book, key: string, today: string, a: number, goal: string, id = uid()) {
  const g = b.goals.find(x => x.id === goal), p = b.periods[key]; if (!g) return id
  const ids = new Set(g.adds.map(x => x.id)), back = round(Math.min(a, Math.max(0, sum((p?.moved ?? []).filter(m => ids.has(m.id))))))
  g.adds.push({ id, d: today, a: -round(a) }); if (back > 0) (p.moved ??= []).push({ id, d: today, a: -back })
  return id
}
/** Undoes a deposit, a withdrawal, or a use of the cushion. */
export function undoMove(b: Book, key: string, id: string) {
  for (const g of b.goals) g.adds = g.adds.filter(x => x.id !== id)
  if (b.cushion) b.cushion.adds = b.cushion.adds.filter(x => x.id !== id)
  const p = b.periods[key]; if (p?.moved) p.moved = p.moved.filter(x => x.id !== id)
}

// ---------- a new month ----------
const LEFT = 'left:', GAPS = 3
export const isLeft = (id: string) => id.startsWith(LEFT)
/** An amount from last month given by hand. No month has this id, so it never follows one. */
export const leftByHand = () => LEFT + uid()
const notPaid = (p: Period) => Object.fromEntries(p.tight ? [] : Object.entries(p.owe ?? {}).map(([k, o]) => [k, round(Math.max(0, o.a - o.used))]))
/** What a finished month really left, with what was kept for debts and never paid. Overspending is not carried over. */
const leftOf = (p: Period, today: string) => round(Math.max(0, calc(p, today).left + Object.values(notPaid(p)).reduce((s, a) => s + a, 0)))
/** What the month that starts on `start` gets from the one right before it. With too many days never filled in, nobody knows what is left, so it has to be asked. */
export function carryOver(b: Book, start: string, from: string, today: string): { ins: NonNullable<Period['ins']>; more: Record<string, number>; news: NonNullable<Period['news']> } {
  const p = Object.values(b.periods).find(x => x.end < start && addDays(x.end, 1) === start); if (!p) return { ins: [], more: {}, news: [] }
  if (calc(p, today).days.filter(x => x.waiting).length > GAPS) return { ins: [], more: {}, news: ['count'] }
  const a = leftOf(p, today); return a > 0 ? { ins: [{ id: LEFT + p.start, d: from, a }], more: notPaid(p), news: ['left'] } : { ins: [], more: {}, news: [] }
}
/** Next month's bills: the usual ones, and the ones that waited, which come over once. */
export const carried = (p: Period | undefined, month: (d: string) => string): Bill[] => (p ? [...p.bills.filter(x => !x.once).map(({ wait: _, ...x }) => x), ...p.bills.filter(x => x.wait).map(({ wait: _, ...x }) => ({ ...x, id: uid(), n: `${x.n} (${month(p.start)})`.slice(0, 40), once: true }))] : [])
/** The next month on the same plan. Null when there is no month right before it, or when the plan no longer fits and has to be looked at. */
export function nextPeriod(b: Book, today: string, debts: Debt[], month: (d: string) => string): Period | null {
  if (current(b, today)) return null
  const { start, end } = bounds(b, today), last = sorted(b)[0]; if (!last || addDays(last.end, 1) !== start) return null
  const { ins, more, news } = carryOver(b, start, start, today), plan = { income: last.income, save: round(last.save + sum(b.freed ?? [])), already: 0, bills: carried(last, month) }
  const tight = plan.income > 0 && shortBy({ ...plan, ins }) > 0, owe = tight ? {} : oweFor(debts, more)!
  if (plan.income > 0 && !tight && free({ ...plan, owe }) + sum(ins) - heldFor(b, { from: start, end }) <= 0) return null
  return { ...plan, ...(tight ? { tight } : {}), ...(Object.keys(owe).length ? { owe } : {}), ...(ins.length ? { ins } : {}), start, end, from: start, sp: [], done: [], mend: [], paid: [], pics: {}, news: ['plan', ...news] }
}
/** A purchase added late to last month changes what it left. Returns the new amount, or null when nothing changed. */
export function leftNow(b: Book, p: Period, today: string): { id: string; a: number } | null {
  const i = p.ins?.find(x => isLeft(x.id)), was = i && b.periods[i.id.slice(LEFT.length)]; if (!i || !was) return null
  const a = leftOf(was, today); return Math.abs(a - i.a) > .004 ? { id: i.id, a } : null
}
/** Moves money that is already in the days into a goal, or into the cushion. */
export function saveFromDays(b: Book, key: string, today: string, a: number, goal?: string, id = uid()) {
  deposit(b, key, today, a, goal, id); const p = b.periods[key]
  if (p) p.moved = [...(p.moved ?? []).filter(x => x.id !== id), { id, d: today, a: round(a) }]
}

// ---------- the cushion ----------
const STAGES = [1, 3, 7]
const dayPrice = (pace: number) => Math.max(.5, pace >= 10 ? Math.round(pace) : Math.round(pace * 2) / 2)
export function cushionOf(b: Book, pace: number) {
  const have = round(sum(b.cushion?.adds ?? [])), day = (have > .005 && b.cushion?.day) || dayPrice(pace || 5), days = Math.floor(have / day + EPS), goal = STAGES.find(g => g > days) ?? 7
  return { have, day, days, goal, target: round(goal * day), full: days >= 7, step: Math.max(.5, nice(day / 3)) }
}
export const useCushion = (b: Book, today: string, a: number, n: string, id = uid()) => { b.cushion?.adds.push({ id, d: today, a: -round(a), ...(n ? { n } : {}) }); return id }

// ---------- untangling what is owed ----------
export const paidOf = (d: Debt) => round(sum(d.paid))
export const oweLeft = (d: Debt) => round(Math.max(0, d.a - paidOf(d)))
/** A long debt gets bigger knots, so there are never more than 12. */
export function knots(d: Debt) { const n = Math.min(12, Math.max(1, Math.ceil(d.a / d.part - EPS))); return { n, done: oweLeft(d) <= .005 ? n : Math.min(n - 1, Math.floor(paidOf(d) / d.a * n + EPS)) } }
export const promised = (l: Debt[]) => round(l.filter(d => d.monthly).reduce((s, d) => s + Math.min(d.part, oweLeft(d)), 0))
/** `more` is what last month kept for a debt and didn't pay: it stays kept. */
export const oweFor = (l: Debt[], more: Record<string, number> = {}): Period['owe'] => Object.fromEntries(l.filter(d => d.monthly && oweLeft(d) > 0).map(d => [d.id, { a: round(Math.min(d.part + (more[d.id] ?? 0), oweLeft(d))), used: 0 }]))
/** How a payment touches the month: first what was kept for it, then the days ahead. */
export function payFrom(p: Period, d: Debt, today: string, a: number, id: string) {
  const o = p.tight ? undefined : p.owe?.[d.id], take = o ? Math.min(a, o.a - o.used) : 0, rest = round(a - take)
  if (o) o.used = round(o.used + take)
  if (rest > 0) (p.moved ??= []).push({ id, d: today, a: rest })
  // Nothing more is owed, so what was kept beyond the last payment goes back to the days.
  if (o && a >= oweLeft(d) - .005) o.a = o.used
}
/** Removing a debt that is not finished: this month's payments and what was kept for it return to the days. Says how much of it was already paid. */
export function dropFrom(p: Period, d: Debt) {
  const mine = (p.moved ?? []).filter(x => d.paid.some(y => y.id === x.id)), back = round(sum(mine) + (p.owe?.[d.id]?.used ?? 0))
  if (mine.length) p.moved = p.moved!.filter(x => !mine.includes(x))
  if (p.owe) delete p.owe[d.id]
  return back
}

// ---------- who it is for ----------
export const partsOf = (g: Goal) => { const n = g.parts ?? 10, have = round(sum(g.adds)), part = g.target / n, done = have >= g.target - .005 ? n : Math.max(0, Math.min(n - 1, Math.floor(have / part + EPS))); return { n, done, have, next: done < n ? round(Math.min(g.target - have, part * (done + 1) - have)) : 0 } }
/** The newest note that is open. Notes are spread over the parts, and the last one waits for the end. */
export function openNote(g: Goal) {
  const l = (g.notes ?? []).filter(Boolean), { n, done } = partsOf(g), i = l.reduce((k, _, j) => (done >= Math.ceil((j + 1) * n / l.length) ? j : k), -1)
  return i < 0 ? null : { text: l[i], last: i === l.length - 1 }
}
/**
 * What a goal with a date needs from each month that is left, counting the month under way.
 * Months begin on payday, so a goal due just after the next payday spreads over two months.
 */
export function goalPlan(g: Goal, today: string, payday: number) {
  const left = round(g.target - partsOf(g).have)
  if (!g.by || left <= .005) return null
  if (g.by < today) return { late: true, left, months: 0, each: left }
  let months = 1; for (let d = nextOnDay(today, payday, true); d <= g.by; d = nextOnDay(d, payday, true)) months++
  return { late: false, left, months, each: round(left / months) }
}
/**
 * How many days buying something for `a` pushes back the goal that money has been going to lately.
 * Says nothing without two deposits in the last 90 days, since there is no pace to measure yet.
 */
export function goalDelay(b: Book, a: number, today: string) {
  const since = addDays(today, -90), recent = (g: Goal) => g.adds.filter(x => x.a > 0 && x.d > since && x.d <= today)
  const g = b.goals.filter(g => partsOf(g).have < g.target - .005).map(g => ({ g, l: recent(g) })).sort((x, y) => sum(y.l) - sum(x.l))[0]
  if (!g || g.l.length < 2 || !(a > 0)) return null
  const days = Math.round(a / (sum(g.l) / 90))
  return days >= 1 && days <= 365 ? { g: g.g, days } : null
}

// ---------- month by month ----------
/** What was really earned in a month: not what was carried over from the month before, and not corrections. */
export const incomeOf = (p: Period) => round(p.income + sum((p.ins ?? []).filter(i => !isLeft(i.id) && !isFix(i.id))))
/** Money in, money out and money put aside in one month. */
export function monthSums(p: Period, today: string) {
  const spent = round(sum(p.sp.filter(s => s.d <= today)))
  return { in: incomeOf(p), out: round(spent + billsOf(p) + p.already), saved: p.tight ? 0 : p.save, spent }
}
/**
 * Spending this month against the month before. A month under way is compared with the same
 * number of days of the month before, so half a month is never set against a whole one.
 */
export function vsLast(b: Book, p: Period, today: string) {
  const prev = sorted(b).find(q => q.end < p.from); if (!prev) return null
  const live = today <= p.end, n = live ? daysBetween(p.from, today) : Infinity
  const was = round(sum(prev.sp.filter(s => daysBetween(prev.from, s.d) <= n))), now = monthSums(p, today).spent
  return { prev, was, now, diff: round(now - was), live }
}
/**
 * Where a goal is heading at the pace money has gone into it over the last 90 days (Plus).
 * Needs two deposits in that time. `week` is what each week until the date would need.
 */
export function goalPace(g: Goal, today: string) {
  const left = round(g.target - partsOf(g).have); if (left <= .005) return null
  const since = addDays(today, -90), l = g.adds.filter(x => x.a > 0 && x.d > since && x.d <= today), perDay = sum(l) / 90
  const finish = l.length >= 2 && perDay > 0 ? addDays(today, Math.ceil(left / perDay)) : null
  const weeks = g.by && g.by > today ? Math.max(1, daysBetween(today, g.by) / 7) : 0
  return { finish, week: weeks ? round(left / weeks) : 0, late: !!(finish && g.by && finish > g.by) }
}

// ---------- the longer view (Plus) ----------
const done_ = (b: Book, today: string) => sorted(b).filter(q => q.end < today).reverse() // finished months, oldest first
const keyOf = (s: { c: Cat; k?: string }) => s.k ?? s.c
/** Spending by wool over some months. */
export function spanSums(l: Period[]) {
  const by: Record<string, number> = {}; let all = 0
  for (const p of l) for (const s of p.sp) { by[keyOf(s)] = round((by[keyOf(s)] ?? 0) + s.a); all += s.a }
  return { all: round(all), by, months: l.length }
}
/**
 * The last three finished months against the three before, wool by wool. Needs six finished months,
 * and leaves out small changes, so a thin history never says something it can't back up.
 */
export function quarterTrend(b: Book, today: string) {
  const l = done_(b, today); if (l.length < 6) return null
  const now = spanSums(l.slice(-3)), was = spanSums(l.slice(-6, -3))
  const keys = [...new Set([...Object.keys(now.by), ...Object.keys(was.by)])]
  const moves = keys.map(k => ({ k, now: now.by[k] ?? 0, was: was.by[k] ?? 0 })).map(x => ({ ...x, diff: round(x.now - x.was) })).filter(x => Math.abs(x.diff) >= Math.max(10, x.was * .1)).sort((x, y) => Math.abs(y.diff) - Math.abs(x.diff))
  return { now, was, moves, from: l.at(-3)!.start, to: l.at(-1)!.end, wasFrom: l.at(-6)!.start, wasTo: l.at(-4)!.end }
}
/** The last twelve finished months: the total, the monthly average and the dearest month. */
export function yearView(b: Book, today: string) {
  const l = done_(b, today).slice(-12); if (l.length < 3) return null
  const months = l.map(p => ({ p, a: round(sum(p.sp)) })), s = spanSums(l)
  return { ...s, each: months, avg: round(s.all / l.length), top: months.reduce((x, y) => (y.a > x.a ? y : x)), from: l[0].start, to: l.at(-1)!.end }
}
/**
 * Purchases that come back: the same note in at least three of the last six months, at much the same price.
 * These are often subscriptions or habits worth a look.
 */
export function comesBack(b: Book, today: string) {
  const l = sorted(b).filter(q => q.from <= today).slice(0, 6), g = new Map<string, { n: string; c: Cat; k?: string; months: Set<string>; a: number[]; items: { d: string; a: number }[] }>()
  for (const p of l) for (const s of p.sp) {
    const n = (s.n ?? '').trim(); if (!n) continue
    const key = n.toLowerCase(), x = g.get(key) ?? { n, c: s.c, k: s.k, months: new Set(), a: [], items: [] }
    x.months.add(p.start); x.a.push(s.a); x.items.push({ d: s.d, a: s.a }); g.set(key, x)
  }
  return [...g.values()].filter(x => x.months.size >= 3).map(x => {
    const a = [...x.a].sort((p, q) => p - q), mid = a[Math.floor(a.length / 2)], steady = a.every(v => Math.abs(v - mid) <= Math.max(1, mid * .2))
    return { n: x.n, c: x.c, k: x.k, months: x.months.size, perMonth: round(sum(x.items) / x.months.size), steady, items: x.items.sort((p, q) => (p.d < q.d ? 1 : -1)) }
  }).filter(x => x.steady || x.items.length <= x.months * 2).sort((p, q) => q.perMonth - p.perMonth).slice(0, 8)
}

// ---------- what if (Plus) ----------
export const NO_CHANGE: Change = { income: 0, bills: 0, spend: 0, save: 0, debt: 0 }
/**
 * Twelve months ahead from the plan as it is, with some changes tried on top. Everything is plain
 * arithmetic: no interest, no growth, and spending is the average of the last three finished months.
 * `spend` is a change in percent. `debt` is extra paid towards debts each month, oldest first.
 */
export function whatIf(b: Book, debts: Debt[], today: string, ch: Change) {
  const p = current(b, today); if (!p) return null
  const done = sorted(b).filter(q => q.end < today).slice(0, 3), usual = done.length ? sum(done.flatMap(q => q.sp)) / done.length : Math.max(0, free(p))
  const income = p.income + ch.income, bills = billsOf(p) + ch.bills, spend = usual * (1 + ch.spend / 100), save = Math.max(0, p.save + ch.save)
  let owed = debts.map(d => ({ left: oweLeft(d), part: d.part })).filter(d => d.left > 0), saved = 0, debtFree: number | null = owed.length ? null : 0
  const months = Array.from({ length: 12 }, (_, i) => {
    let pay = 0, extra = ch.debt
    for (const d of owed) { const a = Math.min(d.left, d.part + extra); extra = Math.max(0, extra - (a - Math.min(d.left, d.part))); d.left = round(d.left - a); pay += a }
    owed = owed.filter(d => d.left > .005); if (debtFree === null && !owed.length) debtFree = i + 1
    saved += save
    return { left: round(income - bills - spend - save - pay), saved: round(saved), owed: round(sum(owed.map(d => ({ a: d.left })))) }
  })
  return { months, saved: round(saved), left: round(months.reduce((s, m) => s + m.left, 0) / 12), debtFree, spend: round(spend) }
}
