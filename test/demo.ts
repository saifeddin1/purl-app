// Makes a demo account with a year of made-up spending, in its own database. Real data is never opened.
// Run it with `npm run demo`, then sign in with the login below.
import { mkdirSync, rmSync } from 'node:fs'
import { addDays, daysBetween, iso } from '../shared/dates'
import { round, type Book, type Period, type Profile } from '../shared/logic'

const LOGIN = { email: 'demo@example.com', password: 'purl-demo-year' }
const DB = 'data/demo/demo.db'
rmSync('data/demo', { recursive: true, force: true }); mkdirSync('data/demo', { recursive: true })
process.env.DB_FILE = DB
const { createUser } = await import('../server/users'), { get, run } = await import('../server/db'), { fillDemo } = await import('../server/demo')

const today = iso(new Date()), user = createUser(LOGIN.email, 'Demo', LOGIN.password), { b, pr, first, back, newMonth, id } = fillDemo(user)
for (const name of ['Lina', 'Yassine']) createUser(`${name.toLowerCase()}@example.com`, name, LOGIN.password)
for (const [i, name] of ['Lina', 'Yassine'].entries()) run('INSERT INTO friends (a,b,ok) VALUES (?,?,1)', user, friend(name, i))
function friend(name: string, i: number) {
  const f = get('SELECT id, profile FROM users WHERE email=?', `${name.toLowerCase()}@example.com`)!, q: Profile = JSON.parse(f.profile)
  for (let n = i ? 4 : 23; n >= i; n--) q.active.push(addDays(today, -n))
  run('UPDATE users SET profile=? WHERE id=?', JSON.stringify(q), f.id); return f.id as string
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
