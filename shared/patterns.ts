// Pictures are 27 stitches wide and 21 rows tall. dx is the signed distance from the centre column, y runs from the top.
export type Rarity = 'common' | 'uncommon' | 'rare' | 'season'
export interface Pattern { id: string; rarity: Rarity; season?: string; at: (dx: number, y: number) => boolean }
type Fn = (x: number, y: number, dx: number) => unknown

const has = (s: string) => { const k = new Set(s.split(' ').filter(Boolean)); return (a: number, b: number) => k.has(`${a},${b}`) }
/** Mirrored shape from half-widths per row, minus holes, plus extra stitches. */
const shape = (w: number[], holes = '', plus = ''): Fn => { const h = has(holes), p = has(plus); return (x, y) => p(x, y) || (x <= (w[y] ?? -1) && !h(x, y)) }
const ring = (cx: number, cy: number, r: number, t = 0.7): Fn => (x, y) => Math.abs(Math.hypot(x - cx, y - cy) - r) < t
const pine = [0, 1, 2, 3, 1, 3, 4, 5, 2, 4, 6, 7, 3, 5, 7, 9]
const _ = -1

const list: [string, Rarity, Fn, string?][] = [
  ['star', 'common', (x, y) => { const v = Math.abs(y - 10), a = Math.max(x, v), b = Math.min(x, v); return b > 0 && b < 5 && a > b && a <= b + 5 }],
  ['cat', 'common', (x, y) => { if (y < 3 || y > 17) return 0; if (y < 7) return x <= 8 && x >= 8 - (y - 3) * 1.6; const w = y < 14 ? 9 : 9 - (y - 13) * 1.5; return x <= w && !((x == 4 || x == 5) && (y == 9 || y == 10)) && !(x == 0 && y == 12) && !(x == 1 && y == 13) && !(x == 2 && y == 14) && !(x >= 6 && x <= 8 && y == 12) }],
  ['house', 'common', (x, y) => { if (y < 2 || y > 18) return 0; if (y < 9) return x <= (y - 1) * 1.35; return x <= 7 && !(x <= 1 && y > 13) && !(x >= 4 && x <= 5 && y >= 11 && y <= 13) }],
  ['fish', 'common', (x, y) => { if (y < 1 || y > 19) return 0; if (y < 14) return x <= 6.4 * Math.sin(Math.PI * (y + .5) / 15) && !(x == 2 && y == 5) && !(y > 7 && (x + y) % 3 == 0); return x <= (y - 13) * 1.4 + 1 && !(y > 17 && x < y - 16) }],
  ['heart', 'common', (x, y) => { const u = x / 8.6, v = (11 - y) / 8.6; return Math.pow(u * u + v * v - .8, 3) - u * u * v * v * v <= 0 && !(y > 7 && y < 11 && (x == 2 || x == 3) && (x + y) % 2) }],
  ['pine', 'common', (x, y) => y > 0 && y < 17 ? x <= pine[y - 1] && !((x + y * 2) % 7 == 0 && x > 0) : y > 16 && y < 20 && x <= 1],
  ['butterfly', 'common', (x, y) => { if (x == 0) return y > 4 && y < 17; if (y < 5) return y > 1 && x == 5 - y; const up = ((x - 5.5) / 4.6) ** 2 + ((y - 8) / 3.7) ** 2 <= 1, lo = ((x - 4) / 3.3) ** 2 + ((y - 14.5) / 3.2) ** 2 <= 1; return (up || lo) && !(x > 4 && x < 7 && y > 6 && y < 10) && !(x == 4 && y == 15) }],

  ['tulip', 'uncommon', shape([_, _, 6, 6, 6, 6, 6, 6, 5, 4, 2, 0, 0, 0, 0, 0, 0, 0, 0, 0], '2,2 3,2 2,3 3,3 0,2 3,5 3,6 3,7', '1,18 1,17 2,17 2,16 3,16 3,15 4,15 4,14 5,14 5,13 6,12 6,13 5,15 4,16 3,17')],
  ['mushroom', 'uncommon', shape([_, 3, 5, 7, 8, 9, 10, 10, 10, 10, 9, 3, 3, 3, 3, 3, 4, 4, 4], '0,3 1,3 0,4 1,4 0,5 1,5 5,5 6,5 5,6 6,6 5,7 6,7 1,8 2,8 1,9 2,9 9,8 2,13 2,14 0,15')],
  ['teapot', 'uncommon', (x, y, dx) => {
    if (y == 2) return x == 0; if (y == 3) return x <= 1; if (y == 4) return x <= 4
    if (y > 5 && y < 17 && x <= 7 * Math.sqrt(Math.max(0, 1 - ((y - 11) / 6.2) ** 2)) + .4) return !((x + y) % 4 == 0 && y > 8 && y < 14)
    if (y == 18) return x <= 6
    return dx < 0 ? has('8,11 9,10 9,9 10,8 10,7 11,6 9,11 10,9 11,7')(x, y) : has('8,8 9,8 10,9 10,10 10,11 9,12 8,13')(x, y) }],
  ['anchor', 'uncommon', (x, y) => ring(0, 3, 2)(x, y, x) || (x == 0 && y > 4 && y < 19) || (x <= 5 && y == 7) || (y > 12 && y < 20 && Math.abs(Math.hypot(x, y - 10) - 8.4) < .95) || has('9,11 10,12 8,12 9,12 7,12')(x, y)],
  ['moon', 'uncommon', (_x, y, dx) => ((dx + 1) ** 2 + (y - 10) ** 2 <= 84 && (dx - 3.4) ** 2 + (y - 8.4) ** 2 > 52) || Math.abs(dx - 5) + Math.abs(y - 8) <= 2 || has('9,3 2,4 9,14')(dx, y)],

  ['owl', 'rare', (x, y) => { if (y < 1 || y > 19) return 0; if (y == 1) return x > 5 && x < 9; if (y == 2) return x > 3 && x < 10; if (y > 17) return x > 1 && x < 5; const w = y < 12 ? 9 : 9 - (y - 11) * .75, e = Math.hypot(x - 4, y - 7); return x <= w && !(e > 1.7 && e < 3) && !(e < .8) && !(x == 0 && (y == 9 || y == 10)) && !(x == 1 && y == 9) && !(y > 11 && (x + y) % 3 == 0 && x < 5) }],
  ['cactus', 'rare', (x, y, dx) => { if (y > 15) return y < 20 && x <= 6 - (y > 17 ? 1 : 0) && y != 17; if (y == 0) return 0; if (x <= 2) return y > 1 || x < 2 ? !(x == 1 && y % 3 == 2) : 0; const o = dx < 0 ? 0 : 3; return ((x == 6 || x == 7) && y >= 4 + o && y <= 9 + o) || (x > 2 && x < 8 && (y == 9 + o || y == 8 + o)) }],
  ['rocket', 'rare', shape([0, 1, 1, 2, 3, 3, 4, 4, 4, 4, 4, 4, 4, 5, 6, 7, 7, 2, 1, 1, 0], '0,6 1,6 0,7 1,7 0,8 1,8 5,16 6,16 3,16 3,13 3,14 3,15 0,17 0,12 1,12 2,12 3,12')],
  ['khomsa', 'rare', (x, y) => { const f = (x <= 1 && y >= 1) || (x >= 3 && x <= 4 && y >= 3); if (y < 10) return (f && y < 10) || (x >= 8 && x <= 9 && y >= 7); const w = [7, 9, 9, 8, 7, 6, 4, 3, 1][y - 10] ?? -1, e = Math.abs(x) / 4 + Math.abs(y - 13) / 2.6; return x <= w && !(e > .55 && e <= 1) && !(x == 7 && y == 10) }],
  ['palm', 'rare', (x, y, dx) => { if (y > 18) return y < 21 && x <= 7; if (y > 7 && dx >= -1 + (y < 12 ? 1 : 0) && dx <= 0 + (y < 12 ? 1 : 0)) return y % 3 != 1 || dx != 0; const d = has('0,3 0,4 0,5 0,6 0,7 1,6 1,5 2,4 3,3 4,3 5,2 6,2 7,3 8,4 2,5 3,4 4,4 5,3 6,3 2,6 3,6 4,6 5,6 6,6 7,7 8,8 9,10 8,9 3,7 4,7 5,7 6,7 7,8 2,7 2,8 3,9 4,10 4,11 3,8 1,2 1,1 0,2 1,3')(x, y); return d }],
  ['crown', 'rare', shape([_, _, _, 0, 1, 1, 2, 2, 3, 9, 9, 9, 9, 9, 9, 9, 9], '4,9 0,12 1,12 0,11 0,13 5,12 6,12 7,9 9,15 8,15 7,15 6,15 5,15 4,15 3,15 2,15 1,15 0,15 5,9 6,9', '9,4 9,5 8,6 9,6 8,7 9,7 7,8 8,8 9,8 5,8 4,8 6,8 10,4 10,3 9,3')],

  ['lantern', 'season', shape([0, 0, 1, 3, 5, 1, 5, 6, 6, 6, 6, 6, 6, 6, 5, 4, 5, 3, 0, 0, 1], '0,8 0,9 1,9 0,10 1,10 0,11 1,11 0,12 4,8 4,9 4,10 4,11 4,12 4,13 2,16 0,16', ''), 'ramadan'],
  ['crescent', 'season', (_x, y, dx) => (dx ** 2 + (y - 11) ** 2 <= 86 && dx ** 2 + (y - 8) ** 2 > 50) || (Math.abs(dx) + Math.abs(y - 6) <= 3 && !(dx == 0 && y == 6)), 'ramadan'],
  ['sheep', 'season', (x, y, dx) => { const wool = Math.hypot((dx + 1) / 9.5, (y - 9) / 6.2) <= 1 + .09 * Math.cos(Math.atan2(y - 9, dx + 1) * 11); const face = Math.hypot((dx - 8) / 3.4, (y - 9) / 3.6); if (face <= 1) return face > .72 || (dx == 9 && y == 8); if (y > 14 && y < 19) return dx == -7 || dx == -6 || dx == -2 || dx == 2 || dx == 3; return wool && !((dx + y * 2) % 6 == 0 && x < 7) }, 'eid'],
  ['sun', 'season', (x, y) => { const v = Math.abs(y - 10), r = Math.hypot(x, v); if (r <= 4.6) return !(x == 2 && y == 9) && !(x <= 1 && y == 12) && !(x == 2 && y == 11); const a = Math.atan2(v, x) / (Math.PI / 8); return r > 6 && r < 10.2 && Math.abs(a - Math.round(a)) * r * Math.PI / 8 < (Math.round(a) % 2 ? .75 : .95) && (Math.round(a) % 2 ? r < 9 : 1) }, 'summer'],
  ['pencil', 'season', shape([_, 3, 3, 3, _, 3, 3, 3, 3, 3, 3, 3, 3, 3, 3, 3, 2, 2, 1, 0, 0], '1,5 1,6 1,7 1,8 1,9 1,10 1,11 1,12 1,13 1,14 0,16 1,16'), 'school'],
  ['snowflake', 'season', (x, y) => { const v = Math.abs(y - 10), a = Math.max(x, v), b = Math.min(x, v); return (b == 0 && a < 10) || (a == b && a < 7) || (a == 7 && b <= 2 && b > 0) || (a == 8 && b == 2) || (a == 5 && b == 1) || (a == 6 && b == 2) || (a == 6 && b == 5) || (a == 6 && b == 4) }, 'winter'],
]
export const PATTERNS: Pattern[] = list.map(([id, rarity, f, season]) => ({ id, rarity, season, at: (dx, y) => !!f(Math.abs(dx), y, dx) }))
export const pattern = (id: string) => PATTERNS.find(p => p.id === id) ?? PATTERNS[0]
export const STARTERS = PATTERNS.filter(p => p.rarity === 'common').map(p => p.id)

const hijri = (d: string) => {
  const p = new Intl.DateTimeFormat('en-u-ca-islamic-umalqura-nu-latn', { month: 'numeric', day: 'numeric', timeZone: 'UTC' }).formatToParts(new Date(d + 'T12:00:00Z'))
  const g = (t: string) => +(p.find(x => x.type === t)?.value ?? 0)
  return { m: g('month'), d: g('day') }
}
export function seasonOf(date: string): string {
  const h = hijri(date), m = +date.slice(5, 7)
  if (h.m === 9) return 'ramadan'
  if ((h.m === 10 && h.d <= 7) || (h.m === 12 && h.d >= 4 && h.d <= 14)) return 'eid'
  if (m === 9) return 'school'
  if (m >= 6 && m <= 8) return 'summer'
  if (m === 12 || m <= 2) return 'winter'
  return ''
}
export type Feast = 'ramadan' | 'eidf' | 'eida' | 'school' | 'gifts'
/** The next date of each big day of the year. Moon months can start a day earlier or later than calculated. */
export function feasts(today: string): { kind: Feast; d: string }[] {
  const out = new Map<Feast, string>(), t = Date.parse(today + 'T12:00:00Z')
  for (let i = 2; i < 400 && out.size < 5; i++) {
    const d = new Date(t + i * 864e5).toISOString().slice(0, 10), h = hijri(d), md = d.slice(5)
    const k: Feast | null = md === '09-01' ? 'school' : md === '12-20' ? 'gifts' : h.d === 1 && h.m === 9 ? 'ramadan' : h.d === 1 && h.m === 10 ? 'eidf' : h.d === 10 && h.m === 12 ? 'eida' : null
    if (k && !out.has(k)) out.set(k, d)
  }
  return [...out].map(([kind, d]) => ({ kind, d }))
}
export const seasonPatterns = (date: string) => { const s = seasonOf(date); return s ? PATTERNS.filter(p => p.season === s).map(p => p.id) : [] }
