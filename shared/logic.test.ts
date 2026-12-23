import { isPage } from './routes'
import test from 'node:test'
import assert from 'node:assert/strict'
import * as L from './logic'
import { addDays, monday, range } from './dates'
import { seasonOf } from './patterns'

const period = (o: Partial<L.Period> = {}): L.Period => ({ start: '2027-01-01', end: '2027-01-31', from: '2027-01-01', income: 1000, bills: [], save: 70, already: 0, sp: [], done: [], mend: [], paid: [], pics: { 0: 'star' }, ...o })
const book = (p: L.Period): L.Book => ({ ...L.newBook(), periods: { [p.start]: p } })
const s = (d: string, a: number, c: L.Cat = 'food', n = ''): L.Spend => ({ id: L.uid(), d, a, c, n })

test('daily allowance spreads what is left', () => {
  assert.equal(L.calc(period(), '2027-01-01').days[0].allow, 30)
  const c = L.calc(period({ sp: [s('2027-01-01', 60)] }), '2027-01-01')
  assert.ok(c.days[0].over); assert.equal(c.days[1].allow, 29)
  assert.equal(c.left, 870)
})
test('past days with spending close themselves, empty ones wait', () => {
  const c = L.calc(period({ sp: [s('2027-01-01', 5)] }), '2027-01-03')
  assert.ok(c.days[0].closed); assert.ok(c.days[1].waiting); assert.ok(!c.days[2].waiting)
})
test('four tidy days earn a needle and mending uses it', () => {
  const done = range('2027-01-01', '2027-01-04'), p = period({ done, sp: [s('2027-01-05', 500)] })
  assert.equal(L.calc(p, '2027-01-06').needles, 1)
  p.mend.push('2027-01-05'); const c = L.calc(p, '2027-01-06')
  assert.equal(c.needles, 0); assert.ok(c.at['2027-01-05'].show)
})
test('months follow payday and never overlap', () => {
  const b = L.newBook(); b.payday = 25
  assert.deepEqual(L.bounds(b, '2026-12-22'), { start: '2026-11-25', end: '2026-12-24' })
  assert.deepEqual(L.bounds(b, '2026-12-25'), { start: '2026-12-25', end: '2027-01-24' })
  const c = book(period()); L.setPayday(c, 25, '2027-01-10')
  assert.equal(c.periods['2027-01-01'].end, '2027-01-24')
  L.setPayday(c, 5, '2027-01-10'); assert.equal(c.periods['2027-01-01'].end, '2027-02-04')
  assert.deepEqual(L.bounds(c, '2027-02-05'), { start: '2027-02-05', end: '2027-03-04' })
})
test('rewards are paid once and never depend on the amount', () => {
  const small = L.newProfile(), big = L.newProfile()
  for (const [pr, a] of [[small, 1], [big, 25]] as const) {
    const b = book(period({ sp: [s('2027-01-01', a)], done: ['2027-01-01'] }))
    L.showUp(pr, '2027-01-01', true); L.settle(pr, 'b', b, '2027-01-01'); L.settle(pr, 'b', b, '2027-01-01')
  }
  assert.equal(L.xp(small), 20); assert.equal(L.xp(big), 20)
  for (let i = 0; i < 9; i++) L.showUp(small, '2027-01-01', true)
  assert.equal(L.xp(small), 30)
})
test('finishing a picture pays and collects it, imported history does not pay', () => {
  const b = book(period({ done: range('2027-01-01', '2027-01-07') })), pr = L.newProfile()
  L.settle(pr, 'b', b, '2027-01-07'); assert.equal(L.xp(pr), 7 * 15 + 50); assert.deepEqual(Object.values(pr.knit), ['star'])
  const old = L.newProfile(); L.settle(old, 'b', b, '2027-06-01'); assert.equal(L.xp(old), 0); assert.equal(Object.keys(old.knit).length, 1)
})
test('streak survives a missed day with spare yarn only', () => {
  const pr = L.newProfile(); for (const d of ['2027-01-01', '2027-01-02']) L.showUp(pr, d, true)
  L.showUp(pr, '2027-01-04', true); assert.equal(L.streak(pr, '2027-01-04'), 3); assert.equal(pr.spares, 0)
  L.showUp(pr, '2027-01-06', true); assert.equal(L.streak(pr, '2027-01-06'), 1)
})
test('seven active days give spare yarn and a full week gives a skein', () => {
  const pr = L.newProfile(); for (const d of range('2027-01-04', '2027-01-10')) L.showUp(pr, d, true)
  assert.equal(pr.spares, 2); assert.equal(pr.skeins, 1)
  L.openSkein(pr, '2027-01-10', L.skeinPrize(pr, .9, 0)); assert.equal(pr.skeins, 0); assert.ok(pr.owned.includes('tulip'))
})
test('shop refuses what you cannot pay for or already own', () => {
  const pr = L.newProfile(); assert.ok(!L.buy(pr, 'plum')); pr.claims.x = 100
  assert.ok(L.buy(pr, 'plum')); assert.ok(!L.buy(pr, 'plum')); assert.equal(L.stitches(pr), 20)
  assert.ok(!L.buy(pr, 'owl')); assert.equal(L.xp(pr), 100)
})
test('quests: caps only count once the week is over', () => {
  const w = monday('2027-01-13'), b = book(period({ sp: [s('2027-01-05', 20, 'cafe'), s(w, 4, 'cafe')] })), pr = L.newProfile()
  const q = L.makeQuests(b, w, 'u').find(x => x.kind === 'cap')!; assert.equal(q.cat, 'cafe'); assert.ok(q.goal > 0)
  pr.active = range(w, addDays(w, 4))
  assert.ok(!L.questState(q, w, pr, b, addDays(w, 5)).ok); assert.ok(L.questState(q, w, pr, b, addDays(w, 7)).ok)
})
test('afford', () => {
  const p = period()
  assert.equal(L.afford(p, '2027-01-01', 20, '2027-01-01').kind, 'yes')
  assert.equal(L.afford(p, '2027-01-01', 200, '2027-01-01').kind, 'tight')
  assert.equal(L.afford(p, '2027-01-01', 800, '2027-01-01').kind, 'hard')
  const n = L.afford(p, '2027-01-01', 1200, '2027-01-01'); assert.equal(n.kind, 'no'); assert.equal(n.short, 270)
})
test('entries in three languages', () => {
  assert.deepEqual(L.parseEntry('12 dinars taxi'), { a: 12, c: 'move', n: 'taxi' })
  assert.deepEqual(L.parseEntry('café 3,5 dt'), { a: 3.5, c: 'cafe', n: 'café' })
  assert.deepEqual(L.parseEntry('قهوة ٣٫٥ دينار'), { a: 3.5, c: 'cafe', n: 'قهوة' })
  assert.equal(L.parseReceipt('MONOPRIX TUNIS\nLait 1,350\nPain 0,600\nTOTAL 1,950\nEspeces 5,000').a, 1.95)
  assert.equal(L.parseReceipt('Shop\nA 10.00\nTOTAL 1,234.50').a, 1234.5)
})
test('backup round trip, old Purl data and rubbish', () => {
  const b = book(period({ sp: [s('2027-01-01', 5)] })), r = L.readBackup(JSON.stringify({ purl: 1, book: b }))
  assert.deepEqual(r!.book.periods, b.periods)
  const old = L.readBackup('{"2026-12":{"income":2000,"cur":"TND","bills":[{"n":"Rent","a":900}],"save":0,"already":0,"start":22,"sp":[{"id":"a","d":22,"a":5,"c":"food","n":""}],"done":[22],"mend":[]}}')
  assert.equal(old!.book.periods['2026-12-01'].sp[0].d, '2026-12-22'); assert.equal(old!.book.periods['2026-12-01'].end, '2026-12-31')
  for (const x of ['', '{}', '[]', 'null', '{"purl":1,"book":{"periods":{"a":{}}}}']) assert.equal(L.readBackup(x), null)
})
test('seasons', () => { assert.equal(seasonOf('2027-02-15'), 'ramadan'); assert.equal(seasonOf('2027-03-10'), 'eid'); assert.equal(seasonOf('2027-07-10'), 'summer'); assert.equal(seasonOf('2027-04-20'), '') })

test('repeated purchases are offered even when the amount changes', () => {
  const at = (...sp: L.Spend[]) => L.repeats(book(period({ sp })), '2027-01-20').map(x => [x.n, x.a, x.c])
  assert.deepEqual(at(s('2027-01-05', 3, 'cafe')), [])
  assert.deepEqual(at(s('2027-01-05', 3, 'cafe'), s('2027-01-05', 4.5, 'cafe')), [['', 4.5, 'cafe']])
  assert.deepEqual(at(s('2027-01-02', 2, 'cafe', 'Latte'), s('2027-01-03', 2, 'cafe', 'latte '), s('2027-01-04', 9, 'cafe', 'Latte')), [['latte ', 2, 'cafe']])
  assert.deepEqual(at(s('2027-01-02', 2, 'cafe', 'Latte'), s('2027-01-03', 2, 'food', 'Latte')), [])
  const p = book(period({ sp: [s('2027-01-02', 2, 'cafe'), s('2027-01-03', 2, 'cafe')] })); p.pins.push({ id: 'x', n: '', a: 2, c: 'cafe' })
  assert.deepEqual(L.repeats(p, '2027-01-20'), [])
})

test('real pages are known and anything else is not', () => {
  for (const p of ['/', '/index.html', '/today', '/today/', '/admin', '/gift/abc', '/join/abc']) assert.equal(isPage(p), true, p)
  for (const p of ['/nonsense', '/today/x', '/gift', '/join/', '/gift/a/b', '//today', '/Today']) assert.equal(isPage(p), false, p)
})
