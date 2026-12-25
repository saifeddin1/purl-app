// Makes a demo account with a year of made-up spending, in its own database. Real data is never opened.
// Run it with `npm run demo`, then sign in with the login below.
import { mkdirSync, rmSync } from 'node:fs'
import { addDays, daysBetween, iso, monday, nextOnDay, weekday } from '../shared/dates'
import { feasts } from '../shared/patterns'
import { PIX, askWorth, buy, calc, letGo, newWish, planDay, syncDays, waitingFor, choosePicture, collectQuest, current, makeQuests, openSkein, questState, round, settle, showUp, skeinPrize, slotOf, type Bill, type Book, type Cat, type Period, type Profile } from '../shared/logic'
import { usualPace } from '../shared/lasting'

const LOGIN = { email: 'demo@example.com', password: 'purl-demo-year' }
const DB = 'data/demo/demo.db'
rmSync('data/demo', { recursive: true, force: true }); mkdirSync('data/demo', { recursive: true })
process.env.DB_FILE = DB
const { createUser } = await import('../server/users'), { get, run, tx } = await import('../server/db')

// The same numbers every time, so the demo looks the same on every run.
let seed = 20260101
const rnd = () => { seed = (seed + 0x6d2b79f5) | 0; let t = Math.imul(seed ^ (seed >>> 15), 1 | seed); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296 }
const chance = (p: number) => rnd() < p, pick = <T>(l: T[]) => l[Math.floor(rnd() * l.length)], price = (a: number, b: number) => Math.round((a + rnd() * (b - a)) * 2) / 2
let ids = 0
const id = () => 'demo' + (ids++).toString(36)

const today = iso(new Date()), back = (n: number) => { let y = +today.slice(0, 4), m = +today.slice(5, 7) - n; while (m < 1) { m += 12; y-- } return `${y}-${String(m).padStart(2, '0')}-01` }
const first = back(11)
/** Big or unusual purchases, by month and day. */
const EVENTS: Record<string, [Cat, string, number][]> = {
  '01-14': [['other', 'Winter coat', 129]], '01-27': [['home', 'Heater repair', 65]], '02-14': [['fun', 'Dinner for two', 58]], '02-24': [['other', 'Dentist', 90]],
  '03-08': [['fun', 'Gift for mum', 45]], '03-18': [['food', 'Eid sweets', 62], ['other', 'Eid clothes', 95]], '04-11': [['move', 'Car service', 140]], '04-25': [['fun', 'Concert', 40]],
  '05-09': [['home', 'New desk', 165]], '05-22': [['other', 'Glasses', 110]], '06-13': [['fun', 'Friend’s wedding', 85]], '06-27': [['other', 'Swimwear', 48]],
  '07-04': [['fun', 'Beach weekend', 120]], '07-18': [['home', 'Fan', 79]], '08-01': [['move', 'Train to Sousse', 38], ['fun', 'Hotel, first night', 160]], '08-02': [['fun', 'Hotel, second night', 160], ['food', 'Seafood dinner', 72]], '08-03': [['fun', 'Boat trip', 65]], '08-15': [['move', 'Car tyres', 220]], '08-23': [['other', 'Phone screen', 135]],
  '09-05': [['other', 'Books and pens', 74]], '09-12': [['other', 'Evening course', 120]], '10-10': [['home', 'Curtains', 88]], '10-24': [['fun', 'Birthday dinner', 76]],
  '11-14': [['home', 'Vacuum cleaner', 145]], '11-27': [['other', 'Headphones', 99]], '12-05': [['fun', 'Cinema and pizza', 38]], '12-12': [['other', 'Warm boots', 92]], '12-19': [['fun', 'Gifts', 68]],
}
function shopping(d: string): [Cat, string, number][] {
  const w = weekday(d), m = +d.slice(5, 7), out: [Cat, string, number][] = [], hot = m >= 6 && m <= 8
  if (chance(.1)) return EVENTS[d.slice(5)] ?? [] // a day with nothing, or only the big thing
  if (chance(w < 5 ? .62 : .4)) out.push(chance(.6) ? ['cafe', 'Coffee', 3.5] : ['cafe', pick(['Cappuccino', 'Mint tea', 'Fresh juice', 'Croissant and coffee']), price(3, 8)])
  if (w < 5 && chance(.6)) out.push(chance(.55) ? ['move', 'Metro', 2] : ['move', pick(['Taxi', 'Bolt', 'Louage']), price(5, 13)])
  if (w < 5 && chance(.48)) out.push(['food', pick(['Lunch', 'Sandwich', 'Pizza slice', 'Salad']), price(7, 15)])
  if (w === 1 || w === 5) out.push(['food', pick(['Groceries', 'Market', 'Supermarket']), price(20, 36)])
  if ((w === 4 || w === 5) && chance(.5)) out.push(['fun', pick(['Cinema', 'Bowling', 'Football match', 'Board game night', 'Dinner with friends']), price(12, 28)])
  if (w === 6 && chance(.45)) out.push(['move', 'Fuel', price(25, 40)])
  if (hot && chance(.3)) out.push(['cafe', pick(['Ice cream', 'Lemonade']), price(3, 7)])
  if (chance(.09)) out.push(['home', pick(['Cleaning supplies', 'Light bulbs', 'Kitchen towels', 'Plant pot']), price(6, 24)])
  if (chance(.09)) out.push(['other', pick(['Pharmacy', 'Haircut', 'Stationery', 'Laundry']), price(6, 22)])
  return [...out, ...(EVENTS[d.slice(5)] ?? [])]
}
/** Days nobody opened the app, so the year has real gaps in it. */
const away = (d: string) => { const n = daysBetween(first, d); return (n >= 37 && n <= 39) || (n >= 128 && n <= 132) || [75, 170, 214, 283].includes(n) }

const user = createUser(LOGIN.email, 'Demo', LOGIN.password), row = get('SELECT b.id, b.data, u.profile FROM users u JOIN members m ON m.user=u.id JOIN books b ON b.id=m.book WHERE u.id=?', user)!
const b: Book = JSON.parse(row.data), pr: Profile = JSON.parse(row.profile)
pr.cat = 'Biscuit'; pr.tour = ['plan', 'today', 'scarves', 'goals', 'shop', 'together']
const bills = (m: number): Bill[] => [{ id: id(), n: 'Rent', a: 700, due: 3 }, { id: id(), n: 'Electricity and water', a: m >= 7 && m <= 8 ? 145 : m <= 2 || m === 12 ? 130 : 85, due: 12 }, { id: id(), n: 'Internet', a: 55, due: 15 }, { id: id(), n: 'Phone', a: 30, due: 20 }, { id: id(), n: 'Gym', a: 60, due: 26 }]
const newMonth = (start: string): Period => { const m = +start.slice(5, 7); return { start, end: addDays(nextOnDay(start, 1, true), -1), from: start, income: m === 12 ? 2450 : m >= 7 ? 2250 : 2150, bills: bills(m), save: m === 8 ? 150 : 300, already: 0, sp: [], done: [], mend: [], paid: [], pics: {} } }
b.pins = [{ id: 'coffee|3.5|cafe', n: 'Coffee', a: 3.5, c: 'cafe' }]
b.goals = [{ id: id(), n: 'New laptop', target: 2800, by: addDays(today, 95), c: 'other', adds: [] }, { id: id(), n: 'Summer in Sousse', target: 600, c: 'fun', adds: [] }, { id: id(), n: 'Rainy day money', target: 3000, c: 'home', adds: [] }]
const shop = ['spare', 'steel', 'tassel', 'sea', 'mint', 'gold', 'cactus', 'anchor', 'moon', 'pompom', 'lilac', 'plum']

/** Things that waited in the basket. Those in `keepers` were bought after all. */
const wishes: { on: string; n: string; a: number; c: Cat }[] = ([[11, 'Smart watch', 180, 'other'], [48, 'Second pair of trainers', 95, 'other'], [83, 'Bluetooth speaker', 70, 'fun'], [104, 'Coffee machine', 60, 'home'], [141, 'Console game', 85, 'fun'], [176, 'Sunglasses', 45, 'other'], [221, 'Handbag', 110, 'other'], [262, 'Desk lamp', 28, 'home'], [301, 'Perfume', 75, 'other'], [333, 'Winter scarf', 32, 'other']] as [number, string, number, Cat][]).map(([n, w, a, c]) => ({ on: addDays(first, n), n: w, a, c }))
wishes.push({ on: addDays(today, -2), n: 'Wireless earbuds', a: 65, c: 'fun' }, { on: addDays(today, -1), n: 'Leather jacket', a: 140, c: 'other' })
const keepers = ['Desk lamp', 'Winter scarf']
const eid = feasts(first).find(f => f.kind === 'eidf')!, next = feasts(today)
const big_ = [{ on: addDays(first, 9), n: 'Eid al-Fitr', kind: 'eidf', d: addDays(eid.d, -2), a: 150 }, { on: addDays(today, -40), n: 'Ramadan', kind: 'ramadan', d: next.find(f => f.kind === 'ramadan')!.d, a: 200 }, { on: addDays(today, -12), n: 'Cousin’s wedding', kind: 'own', d: addDays(today, 75), a: 180 }]
for (let d = first; d <= today; d = addDays(d, 1)) {
  if (!current(b, d)) { b.periods[d] = newMonth(d); syncDays(b) }
  const p = current(b, d)!, last = d === today, w = slotOf(p, d).w, wk = monday(d), key = `${row.id}:${wk}`
  for (const x of p.bills) if (+d.slice(8) === x.due && !(last && x.due > 20)) p.paid.push(x.id)
  if (+d.slice(8) === 2) { // money put aside at the start of each month
    const m = +d.slice(5, 7), put = (i: number, a: number) => b.goals[i].adds.push({ id: id(), d, a })
    put(0, 190 + (m % 3) * 15); if (m <= 7) put(1, m === 7 ? 90 : 85); put(2, m === 8 ? 40 : 110)
  }
  for (const h of big_.filter(x => x.on === d)) { (b.days ??= []).push(planDay(h.n, h.kind, h.d, h.a, d)); syncDays(b) }
  for (const w of wishes.filter(x => x.on === d)) (b.basket ??= []).push(newWish(w.n, w.a, w.c, d))
  if (away(d)) continue
  if (!p.pics[w]) p.pics[w] = choosePicture(pr, p, d)
  pr.quests[key] ??= makeQuests(b, wk, user)
  // Someone keeping to a budget puts most things off when the day is already full.
  const big = new Set((EVENTS[d.slice(5)] ?? []).map(x => x[1]))
  for (const [c, n, a] of last ? ([['cafe', 'Coffee', 3.5], ['move', 'Metro', 2], ['food', 'Lunch', 11.5]] as [Cat, string, number][]) : shopping(d)) {
    const x = calc(p, d).at[d]; if (!big.has(n) && x.spent + a > x.allow && !chance(.2)) continue
    p.sp.push({ id: id(), d, a: round(a), c, n, by: user }); showUp(pr, d, true)
  }
  if (!last) {
    p.done.push(d); showUp(pr, d, false)
    const c = calc(p, d); if (c.at[d].over && c.needles > 0) p.mend.push(d)
  }
  for (const w of waitingFor(b)) if (w.ask <= d && !last) { if (keepers.includes(w.n)) { w.got = d; p.sp.push({ id: id(), d, a: w.a, c: w.c, n: w.n, by: user }) } else letGo(b, w.id, d) }
  const ask = last ? null : askWorth(b, d)
  if (ask) { b.asked = d; ask.s.w = chance({ food: .08, cafe: .12, move: .3, home: .1, fun: .38, other: .25 }[ask.s.c]) ? 'n' : chance(.06) ? '-' : 'y' }
  settle(pr, row.id, b, d)
  for (const v of [addDays(wk, -7), wk]) for (const q of pr.quests[`${row.id}:${v}`] ?? []) { const s = questState(q, v, pr, b, d); if (s.ok && !s.collected && !(last || daysBetween(d, today) < 2)) collectQuest(pr, v, q) }
  if (pr.skeins && daysBetween(d, today) > 8) openSkein(pr, d, skeinPrize(pr, rnd(), rnd()))
  if (weekday(d) === 6 && shop.length && buy(pr, shop[0])) shop.shift()
}
// What is owed, a cushion for a hard day, and a goal for someone, all on the way.
const paid = (n: number, a: number) => Array.from({ length: n }, (_, i) => ({ id: id(), d: addDays(today, -30 * (n - i)), a }))
pr.debts = [{ id: id(), n: 'The grocer', a: 120, part: 40, c: 'food', paid: paid(2, 40) }, { id: id(), n: 'My sister', a: 100, part: 50, c: 'other', paid: [] }, { id: id(), n: 'Phone', a: 200, part: 40, c: 'fun', monthly: true, paid: paid(3, 40) }]
{ const c = usualPace(b, current(b, today)!, today); b.cushion = { day: Math.round(c), adds: [2, 1].map(n => ({ id: id(), d: addDays(today, -20 * n), a: Math.round(c) })) } }
b.goals.unshift({ id: id(), n: 'School things', who: 'Yasmine', target: 80, c: 'food', parts: 10, adds: paid(5, 10), notes: ['You can do this a little at a time.', 'Think of the first day of school.', 'You did it. Go and tell her.'], pix: portrait() })
for (const k of Object.keys(pr.quests).sort().slice(0, -20)) delete pr.quests[k]
if (pr.owned.includes('sea')) pr.look.base = 'sea'
if (pr.owned.includes('gold')) pr.look.needle = 'gold'
if (pr.owned.includes('tassel')) pr.look.fringe = 'tassel'

for (const name of ['Lina', 'Yassine']) createUser(`${name.toLowerCase()}@example.com`, name, LOGIN.password)
tx(() => {
  run('UPDATE books SET data=?, rev=2 WHERE id=?', JSON.stringify(b), row.id)
  run('UPDATE users SET profile=?, rev=2, created=? WHERE id=?', JSON.stringify(pr), first + ' 09:00:00', user)
  for (const d of pr.active) run('INSERT OR IGNORE INTO visits VALUES (?,?)', user, d)
  for (const [i, name] of ['Lina', 'Yassine'].entries()) {
    const f = friend(name, i); run('INSERT INTO friends (a,b,ok) VALUES (?,?,1)', user, f)
  }
})
function friend(name: string, i: number) {
  const f = get('SELECT id, profile FROM users WHERE email=?', `${name.toLowerCase()}@example.com`)!, q: Profile = JSON.parse(f.profile)
  for (let n = i ? 4 : 23; n >= i; n--) q.active.push(addDays(today, -n))
  run('UPDATE users SET profile=? WHERE id=?', JSON.stringify(q), f.id); return f.id as string
}
/** A drawn face, standing in for the photo someone would choose. */
function portrait() {
  const p = ['#f3d9a0', '#4a2a1c', '#e0a57c', '#c0392f', '#fff8ef', '#3f97d8', '#a8432f', '#f0a93a'], at = (x: number, y: number) => {
    const e = (cx: number, cy: number, rx: number, ry: number) => ((x - cx) / rx) ** 2 + ((y - cy) / ry) ** 2 <= 1
    if (y >= 10 && y < 11 && (Math.abs(x - 9.2) < .8 || Math.abs(x - 14.2) < .8)) return 1
    if (y >= 13 && y < 14 && x >= 10 && x < 14) return 6
    if (e(4.5, 6.5, 1.6, 1.3) || e(18.5, 6.5, 1.6, 1.3)) return 7
    if (e(11.5, 10.5, 4.8, 5.2) && y > 7) return 2
    if ((e(11.5, 8.5, 7, 6.6) && y < 17) || e(3.5, 11, 2.6, 4.6) || e(19.5, 11, 2.6, 4.6)) return 1
    if (y >= 16 && y < 18 && x >= 10 && x < 14) return 2
    if (y >= 17 && (Math.abs(x - 7.5) < 1 || Math.abs(x - 15.5) < 1)) return 3
    return y >= 17 && Math.abs(x - 11.5) <= Math.min(8.5, (y - 14) * 2) ? (Math.floor(y) % 3 ? 5 : 4) : 0
  }
  return { p, s: Array.from({ length: PIX.w * PIX.h }, (_, i) => at((i % PIX.w + .5) / PIX.w * 24, (Math.floor(i / PIX.w) + .5) / PIX.h * 24).toString(16)).join('') }
}
// Lina's month is a tight one, after a hard stretch she came through.
{ const u = get('SELECT u.id, u.profile, m.book FROM users u JOIN members m ON m.user=u.id WHERE u.email=?', 'lina@example.com')!, q: Profile = JSON.parse(u.profile), l: Book = JSON.parse(get('SELECT data FROM books WHERE id=?', u.book)!.data)
  const month = (start: string, bills: [string, number][]): Period => ({ ...newMonth(start), income: 300, save: 0, bills: bills.map(([n, a], i) => ({ id: id(), n, a, due: 2 + i * 6 })) })
  const old = month(back(1), [['Phone', 40]]), now = month(back(0), [['Rent', 300], ['Grocer', 40], ['Phone', 40], ['Electricity', 60]]), days = daysBetween(old.start, old.end) + 1
  for (let i = 0; i < days; i++) old.sp.push({ id: id(), d: addDays(old.start, i), a: i < days - 6 ? round(238 / (days - 6)) : 3, c: i % 3 ? 'food' : 'move', n: '' })
  now.tight = true; l.periods = { [old.start]: old, [now.start]: now }; q.tour = pr.tour; q.cat = 'Mishmish'
  run('UPDATE books SET data=? WHERE id=?', JSON.stringify(l), u.book); run('UPDATE users SET profile=? WHERE id=?', JSON.stringify(q), u.id) }
const all = Object.values(b.periods), n = all.flatMap(p => p.sp).length
console.log(`Demo year ready: ${first} to ${today}, ${all.length} months, ${n} purchases.\nSign in with ${LOGIN.email} and the password ${LOGIN.password}\nFor a tight month, sign in with lina@example.com and the same password`)
