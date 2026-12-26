import test from 'node:test'
import assert from 'node:assert/strict'
import * as L from './logic'
import * as W from './lasting'
import { range } from './dates'

const period = (o: Partial<L.Period> = {}): L.Period => ({ start: '2027-01-01', end: '2027-01-31', from: '2027-01-01', income: 310, bills: [], save: 0, already: 0, sp: [], done: [], mend: [], paid: [], pics: {}, ...o })
const book = (...l: L.Period[]): L.Book => ({ ...L.newBook(), periods: Object.fromEntries(l.map(p => [p.start, p])) })
const s = (d: string, a: number, c: L.Cat = 'other'): L.Spend => ({ id: L.uid(), d, a, c, n: '' })
const D = '2027-01-01'
const debt = (o: Partial<L.Debt> = {}): L.Debt => ({ id: 'x', n: 'Grocer', a: 120, part: 40, c: 'food', paid: [], ...o })

test('a new plan lasts exactly until its last day, and today counts as a usual day', () => {
  const p = period(), w = W.lasts(book(p), p, D); assert.equal(w.until, '2027-01-31'); assert.equal(w.pace, 10); assert.equal(w.left, 310)
  p.sp.push(s(D, 6)); assert.equal(W.lasts(book(p), p, D).until, '2027-01-31'); assert.ok(!W.lasts(book(p), p, D).moved)
  p.sp.push(s(D, 20)); const x = W.lasts(book(p), p, D); assert.equal(x.until, '2027-01-29'); assert.ok(x.moved)
})
test('days are won by finishing cheaper days, one each at most, and a splurge costs one at most', () => {
  const p = period({ done: range(D, '2027-01-04'), sp: [s('2027-01-01', 5), s('2027-01-02', 5), s('2027-01-04', 200)] })
  assert.equal(W.daysWon(book(p), p, '2027-01-03'), 2); assert.equal(W.daysWon(book(p), p, '2027-01-04'), 1)
})
test('money needs no salary, and more money means more days', () => {
  const p = period({ income: 0 }), b = book(p); assert.equal(W.lasts(b, p, '2027-01-10').until, null)
  const one = W.withMoney(b, p, '2027-01-10', 220); assert.equal(one.now.until, '2027-01-31'); assert.equal(one.more, 22)
  assert.equal(p.ins, undefined, 'looking changes nothing'); W.moneyIn(p, '2027-01-10', 220)
  const two = W.withMoney(b, p, '2027-01-10', 30); assert.equal(two.more, 3); assert.equal(two.now.until, '2027-02-03')
})
test('money that arrives never changes the days before it', () => {
  const p = period({ sp: [s('2027-01-02', 9)] }), was = L.calc(p, '2027-01-05').at['2027-01-02'].allow; W.moneyIn(p, '2027-01-05', 270)
  const c = L.calc(p, '2027-01-05'); assert.equal(c.at['2027-01-02'].allow, was); assert.equal(c.left, 571)
})
test('eating less is never something to cheer for', () => {
  const days = range('2027-01-01', '2027-01-28'), make = (c: L.Cat) => { const p = period({ sp: days.flatMap(d => [s(d, 6, 'food'), s(d, d > '2027-01-21' && c === 'cafe' ? 1 : 4, 'cafe')]) }); if (c === 'food') p.sp = p.sp.map(x => (x.c === 'food' && x.d > '2027-01-21' ? { ...x, a: 2 } : x)); return p }
  const cafe = make('cafe'), food = make('food')
  assert.deepEqual(W.wonBy(book(cafe), '2027-01-29'), { c: 'cafe', n: 2 }); assert.equal(W.wonBy(book(food), '2027-01-29'), null)
})
test('a tight month: bills can wait, no row goes over, savings rest and the streak is safe', () => {
  const bills = [{ id: 'r', n: 'Rent', a: 300, due: 1 }, { id: 'g', n: 'Grocer', a: 40, due: 5 }, { id: 'e', n: 'Power', a: 100, due: 9 }] as L.Bill[]
  const p = period({ income: 300, bills, save: 50, tight: true }); assert.equal(W.shortBy(p), 140); assert.equal(W.firstBill(p)?.id, 'r')
  bills[1].wait = bills[2].wait = true; assert.equal(W.shortBy(p), 0); assert.equal(L.free(p), 0); assert.equal(L.dueSoon(p, '2027-01-08').length, 1)
  p.sp.push(s('2027-01-02', 9)); assert.ok(L.calc(p, '2027-01-03').at['2027-01-02'].tidy)
  const pr = L.newProfile(), b = book(p), safe = L.safeDays(b); L.showUp(pr, '2027-01-02', true, safe); L.showUp(pr, '2027-01-09', true, safe)
  assert.equal(L.streak(pr, '2027-01-09'), 2); assert.equal(pr.spares, 1)
  L.settle(pr, 'b', b, '2027-02-02'); L.settle(pr, 'b', b, '2027-02-02'); assert.equal(pr.claims['tight:b:2027-01-01'], 50)
})
test('the cat remembers a hard stretch the person came through', () => {
  const p = period({ done: range(D, '2027-01-31'), sp: [s('2027-01-02', 288)] }), h = W.hardTime(book(p), '2027-02-05')!
  assert.equal(h.start, D); assert.ok(h.left === 22 && h.days >= 3 && h.days <= 12)
  p.sp.push(s('2027-01-30', 100)); assert.equal(W.hardTime(book(p), '2027-02-05'), null)
})
test('deposits use savings first, then the days, and give it back', () => {
  const p = period({ save: 20 }), b = book(p); b.goals.push({ id: 'g', n: 'Bag', target: 80, c: 'fun', adds: [], parts: 5 })
  W.deposit(b, D, D, 15, 'g'); assert.equal(p.moved, undefined)
  const id = W.deposit(b, D, D, 15); assert.equal(p.moved![0].a, 10); assert.equal(b.cushion!.adds[0].a, 15)
  W.undoMove(b, D, id); assert.equal(p.moved!.length, 0); assert.equal(b.cushion!.adds.length, 0)
  W.deposit(b, D, D, 25, 'g'); assert.equal(L.calc(p, D).left, 270); W.takeOut(b, D, D, 30, 'g'); assert.equal(L.calc(p, D).left, 290); assert.equal(W.partsOf(b.goals[0]).have, 10)
})
test('the cushion counts in days and using it leaves the days alone', () => {
  const p = period(), b = book(p); W.deposit(b, D, D, 20); let c = W.cushionOf(b, 10); assert.deepEqual([c.days, c.goal, c.target, c.day], [2, 3, 30, 10])
  const left = L.calc(p, D).left; W.useCushion(b, D, 20, 'Pharmacy'); assert.equal(L.calc(p, D).left, left); c = W.cushionOf(b, 14); assert.deepEqual([c.have, c.days, c.goal, c.day], [0, 0, 1, 14])
})
test('debts: knots, what is promised, and payments', () => {
  const d = debt(); assert.deepEqual(W.knots(d), { n: 3, done: 0 }); d.paid.push({ id: 'a', d: D, a: 80 }); assert.deepEqual(W.knots(d), { n: 3, done: 2 })
  assert.equal(W.promised([d, debt({ monthly: true, a: 100 })]), 40); assert.equal(W.knots(debt({ a: 1000, part: 1 })).n, 12)
  const m = debt({ monthly: true, a: 60, paid: [{ id: 'q', d: D, a: 40 }] }), p = period({ owe: { x: { a: 40, used: 0 } } }); assert.equal(L.calc(p, D).left, 270)
  W.payFrom(p, m, D, 20, 'z'); assert.equal(p.moved, undefined); assert.equal(L.calc(p, D).left, 290, 'the rest of what was kept comes back')
  const q = period(); W.payFrom(q, debt(), D, 25, 'z'); assert.equal(L.calc(q, D).left, 285)
})
test('removing an unfinished debt gives back what was paid this month', () => {
  const p = period({ owe: { x: { a: 40, used: 0 }, y: { a: 10, used: 0 } } }), d = debt({ monthly: true }), was = L.calc(period({ owe: { y: { a: 10, used: 0 } } }), D).left
  W.payFrom(p, d, D, 55, 'z'); d.paid.push({ id: 'z', d: D, a: 55 }); W.payFrom(p, debt({ id: 'w' }), D, 5, 'other')
  assert.equal(W.dropFrom(p, d), 55); assert.equal(L.calc(p, D).left, was - 5, 'other debts keep theirs')
  const q = period(), e = debt(); W.payFrom(q, e, D, 25, 'a'); e.paid.push({ id: 'a', d: D, a: 25 }, { id: 'old', d: '2026-12-20', a: 30 })
  assert.equal(W.dropFrom(q, e), 25, 'an older month is left alone'); assert.equal(L.calc(q, D).left, 310)
})
test('a goal is knitted in parts and its notes open on the way', () => {
  const g: L.Goal = { id: 'g', n: 'Bag', target: 80, c: 'fun', adds: [], parts: 10, notes: ['one', '', 'two'] }
  assert.equal(W.partsOf(g).next, 8); assert.equal(W.openNote(g), null)
  g.adds.push({ id: 'a', d: D, a: 41 }); assert.equal(W.partsOf(g).done, 5); assert.equal(W.partsOf(g).next, 7); assert.deepEqual(W.openNote(g), { text: 'one', last: false })
  g.adds.push({ id: 'b', d: D, a: 39 }); assert.equal(W.partsOf(g).done, 10); assert.deepEqual(W.openNote(g), { text: 'two', last: true })
})
test('everything new survives a backup', () => {
  const p = period({ tight: true, ins: [{ id: 'i', d: D, a: 5 }], owe: { x: { a: 40, used: 10 } }, moved: [{ id: 'm', d: D, a: -3 }], bills: [{ id: 'r', n: 'Rent', a: 300, due: 1, wait: true }] }), b = book(p), pix = { p: ['#ffffff'], s: '0'.repeat(L.PIX.w * L.PIX.h) }
  b.cushion = { day: 10, adds: [{ id: 'c', d: D, a: 20 }, { id: 'e', d: D, a: -5, n: 'Bus' }] }; b.freed = [{ to: 'cushion', a: 40 }]
  b.goals.push({ id: 'g', n: 'Bag', target: 80, c: 'fun', adds: [], who: 'Y', parts: 5, notes: ['hi'], pix })
  const r = L.readBackup(JSON.stringify({ purl: 1, book: b, debts: [debt()] }))!; assert.deepEqual(r.book.periods, b.periods); assert.deepEqual(r.book.cushion, b.cushion); assert.deepEqual(r.book.freed, b.freed); assert.deepEqual(r.book.goals, b.goals); assert.deepEqual(r.debts, [debt()])
  assert.ok(!L.okPix({ p: ['#ffffff'], s: 'z' }))
})
test('caring actions pay once a day each', () => {
  const pr = L.newProfile(); L.care(pr, 'knot', D); L.care(pr, 'knot', D); L.care(pr, 'part', D); assert.equal(L.xp(pr), 20)
})
const nm = (d: string) => 'M' + +d.slice(5, 7), all = range('2027-01-01', '2027-01-31')
test('a new month starts on the same plan, and what was left joins its days', () => {
  const p = period({ income: 410, save: 20, bills: [{ id: 'r', n: 'Rent', a: 80, due: 1 }, { id: 'g', n: 'Grocer', a: 30, due: 5, wait: true }], done: all, sp: [s('2027-01-02', 210)] }), b = book(p)
  assert.equal(W.nextPeriod(b, '2027-01-31', [], nm), null, 'not before the month is over')
  const n = W.nextPeriod(b, '2027-02-03', [], nm)!; assert.deepEqual([n.start, n.from, n.end, n.income, n.save], ['2027-02-01', '2027-02-01', '2027-02-28', 410, 20])
  assert.deepEqual(n.bills.map(x => [x.n, x.a, !!x.once]), [['Rent', 80, false], ['Grocer', 30, false], ['Grocer (M1)', 30, true]])
  assert.deepEqual(n.news, ['plan', 'left']); assert.equal(n.ins![0].a, 100); assert.equal(L.calc(n, '2027-02-03').left, 350)
  b.periods[n.start] = n; assert.equal(W.nextPeriod(b, '2027-02-03', [], nm), null); assert.equal(W.leftNow(b, n, '2027-02-03'), null)
  p.sp.push(s('2027-01-31', 15)); assert.equal(W.leftNow(b, n, '2027-02-03')!.a, 85, 'a late purchase comes off what was left')
  p.sp.push(s('2027-01-31', 500)); assert.equal(W.leftNow(b, n, '2027-02-03')!.a, 0, 'overspending is not carried over')
  W.saveFromDays(b, n.start, '2027-02-03', 40); assert.equal(L.calc(n, '2027-02-03').left, 310); assert.equal(b.cushion!.adds[0].a, 40, 'saving the leftover never uses up the planned savings')
})
test('a month that was barely filled in is asked about, and an old one is not continued', () => {
  const b = book(period({ sp: [s('2027-01-02', 20)] })), n = W.nextPeriod(b, '2027-02-01', [], nm)!; assert.equal(n.ins, undefined); assert.deepEqual(n.news, ['plan', 'count'])
  assert.equal(W.nextPeriod(b, '2027-03-02', [], nm), null); assert.equal(W.nextPeriod(L.newBook(), '2027-03-02', [], nm), null)
  assert.equal(W.nextPeriod(book(period({ income: 0, done: all, ins: [{ id: 'i', d: D, a: 50 }] })), '2027-02-01', [], nm)!.ins![0].a, 50, 'no salary needed')
})
test('money kept for a debt and not paid stays kept, and a plan that stops fitting is not started', () => {
  const d = debt({ monthly: true }), n = W.nextPeriod(book(period({ done: all, owe: { x: { a: 40, used: 0 } } })), '2027-02-01', [d], nm)!
  assert.equal(n.owe!.x.a, 80); assert.equal(n.ins![0].a, 310); assert.equal(L.calc(n, '2027-02-01').left, 540)
  assert.equal(W.nextPeriod(book(period({ done: all, save: 300, sp: [s(D, 10)] })), '2027-02-01', [debt({ monthly: true, a: 500, part: 100 })], nm), null)
  const t = W.nextPeriod(book(period({ done: all, sp: [s(D, 10)], bills: [{ id: 'r', n: 'Rent', a: 300, due: 1 }, { id: 'w', n: 'Phone', a: 50, due: 1, wait: true }] })), '2027-02-01', [], nm)!; assert.equal(t.tight, true)
})

test('a goal with a date says what each month left needs', () => {
  const g = { id: 'g', n: 'Bag', target: 300, c: 'fun' as const, by: '2027-02-10', adds: [{ id: 'a', d: '2026-12-01', a: 60 }] }
  assert.deepEqual(W.goalPlan(g, '2026-12-25', 1), { late: false, left: 240, months: 3, each: 80 }) // December, January, February
  assert.deepEqual(W.goalPlan(g, '2026-12-25', 25), { late: false, left: 240, months: 2, each: 120 }) // from 25 Dec and from 25 Jan
  assert.equal(W.goalPlan({ ...g, by: undefined }, '2026-12-25', 1), null)
  assert.equal(W.goalPlan({ ...g, adds: [{ id: 'a', d: '2026-12-01', a: 300 }] }, '2026-12-25', 1), null)
  assert.equal(W.goalPlan(g, '2027-03-01', 1)!.late, true)
})

test('a wish says how long it would push back the goal being saved for', () => {
  const b = L.newBook()
  b.goals = [{ id: 'g', n: 'Laptop', target: 900, c: 'other', adds: [{ id: 'a', d: '2026-11-01', a: 90 }, { id: 'b', d: '2026-12-01', a: 90 }] }]
  assert.deepEqual(W.goalDelay(b, 30, '2026-12-25'), { g: b.goals[0], days: 15 }) // 180 in 90 days is 2 a day
  b.goals[0].adds.pop(); assert.equal(W.goalDelay(b, 30, '2026-12-25'), null)
})

test('a month under way is compared with the same days of the month before', () => {
  const b = L.newBook(), mk = (start: string, end: string, sp: [string, number][]) => ({ start, end, from: start, income: 1000, bills: [{ id: 'r', n: 'Rent', a: 300, due: 1 }], save: 50, already: 0, sp: sp.map(([d, a], i) => ({ id: start + i, d, a, c: 'food' as const })), done: [], mend: [], paid: [], pics: {}, ins: [{ id: 'left:x', d: start, a: 80 }, { id: 'gift', d: start, a: 20 }] })
  b.periods['2026-11-01'] = mk('2026-11-01', '2026-11-30', [['2026-11-03', 40], ['2026-11-20', 100]])
  b.periods['2026-12-01'] = mk('2026-12-01', '2026-12-31', [['2026-12-02', 25]])
  const r = W.vsLast(b, b.periods['2026-12-01'], '2026-12-05')!
  assert.deepEqual([r.was, r.now, r.diff, r.live], [40, 25, -15, true])
  assert.deepEqual(W.monthSums(b.periods['2026-11-01'], '2026-12-05'), { in: 1020, out: 440, saved: 50, spent: 140 })
  assert.equal(W.vsLast(b, b.periods['2026-11-01'], '2026-12-05'), null)
})

test('a goal says where it is heading at the pace of the last 90 days', () => {
  const g = { id: 'g', n: 'Bike', target: 400, c: 'fun' as const, by: '2027-01-24', adds: [{ id: 'a', d: '2026-11-01', a: 90 }, { id: 'b', d: '2026-12-01', a: 90 }] }
  const r = W.goalPace(g, '2026-12-25')! // 220 left at 2 a day
  assert.deepEqual(r, { finish: '2027-04-14', week: 51.333, late: true })
  assert.equal(W.goalPace({ ...g, adds: [g.adds[0]] }, '2026-12-25')!.finish, null)
})

test('the longer view needs enough months, and finds what comes back', () => {
  const b = L.newBook(), mk = (m: number, sp: [string, number, string][]) => { const start = `2026-${String(m).padStart(2, '0')}-01`, end = `2026-${String(m).padStart(2, '0')}-28`; b.periods[start] = { start, end, from: start, income: 900, bills: [], save: 0, already: 0, done: [], mend: [], paid: [], pics: {}, sp: sp.map(([n, a, c], i) => ({ id: start + i, d: start, a, c: c as L.Cat, n })) } }
  for (let m = 1; m <= 5; m++) mk(m, [['Netflix', 30, 'fun'], ['Groceries', 100, 'food']])
  assert.equal(W.quarterTrend(b, '2026-06-15'), null)
  mk(6, [['Netflix', 30, 'fun'], ['Groceries', 160, 'food']]); mk(7, [['Netflix', 31, 'fun'], ['Groceries', 160, 'food']])
  const q = W.quarterTrend(b, '2026-08-15')!
  assert.deepEqual(q.moves.map(x => [x.k, x.diff]), [['food', 120]])
  assert.deepEqual(W.comesBack(b, '2026-08-15').map(x => [x.n, x.months, x.steady]), [['Groceries', 6, false], ['Netflix', 6, true]].sort((x, y) => (x[0] === 'Groceries' ? -1 : 1)))
  assert.equal(W.yearView(b, '2026-08-15')!.months, 7)
})

test('what if: plain arithmetic, twelve months ahead, never touching the real plan', () => {
  const b = L.newBook(), mk = (start: string, end: string, sp: number) => ({ start, end, from: start, income: 1000, bills: [{ id: 'r', n: 'Rent', a: 400, due: 1 }], save: 100, already: 0, sp: sp ? [{ id: start, d: start, a: sp, c: 'food' as const }] : [], done: [], mend: [], paid: [], pics: {} })
  b.periods['2026-11-01'] = mk('2026-11-01', '2026-11-30', 300); b.periods['2026-12-01'] = mk('2026-12-01', '2026-12-31', 0)
  const debts = [{ id: 'd', n: 'Shop', a: 120, part: 40, c: 'food' as const, paid: [] }], before = JSON.stringify(b)
  const now = W.whatIf(b, debts, '2026-12-10', W.NO_CHANGE)!
  assert.deepEqual([now.saved, now.debtFree, now.months[0].left, now.months[3].left], [1200, 3, 160, 200])
  const fast = W.whatIf(b, debts, '2026-12-10', { ...W.NO_CHANGE, debt: 40, save: 50 })!
  assert.deepEqual([fast.saved, fast.debtFree], [1800, 2])
  assert.equal(JSON.stringify(b), before)
})

test('a correction changes what is left, and is never income, spending or a row gone over', () => {
  const p = period({ sp: [s(D, 8)], done: [D] }), b = book(p), was = W.monthSums(p, D), rows = L.calc(p, D).at[D].tidy
  assert.ok(rows); assert.equal(W.correct(p, D, 40), -262); assert.equal(L.calc(p, D).left, 40); assert.deepEqual(W.monthSums(p, D), was); assert.equal(L.calc(p, D).at[D].tidy, true)
  assert.equal(W.correct(p, D, 40), 0, 'already right'); assert.equal(p.ins!.length, 1)
  W.correct(p, D, 400); assert.equal(L.calc(p, D).left, 400); W.correct(p, D, 0); assert.equal(L.calc(p, D).left, 0); assert.deepEqual(W.monthSums(p, D), was)
  assert.equal(W.lasts(b, p, D).until, null)
  const q = period(), id = W.moneyIn(q, D, 50); assert.equal(W.incomeOf(q), 360); W.markFix(q, id, true); assert.equal(W.incomeOf(q), 310); assert.equal(L.calc(q, D).left, 360); W.markFix(q, L.FIX + id, false); assert.equal(q.ins![0].id, id)
  const r = period({ ins: [{ id: W.leftByHand(), d: D, a: 30 }] }); assert.equal(W.incomeOf(r), 310); assert.equal(W.leftNow(book(r), r, D), null)
  assert.deepEqual(L.readBackup(JSON.stringify({ purl: 1, book: b }))!.book.periods[p.start].ins, p.ins)
})
