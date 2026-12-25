import type { Book, Spend } from './logic'

const cell = (v: string | number) => { const s = typeof v === 'string' && /^[=+\-@\t\r]/.test(v) ? "'" + v : String(v); return /[",\n\r]/.test(s) ? `"${s.replace(/"/g, '""')}"` : s }
/**
 * Every purchase as a spreadsheet, oldest first. It starts with a byte order mark so Excel reads Arabic
 * correctly, and a note starting with = or + gets a leading ' so it is never run as a formula.
 */
export function toCsv(b: Book, head: [string, string, string, string, string], wool: (s: Spend) => string) {
  const rows = Object.values(b.periods).flatMap(p => p.sp).sort((x, y) => (x.d === y.d ? (x.id < y.id ? -1 : 1) : x.d < y.d ? -1 : 1))
  return '\uFEFF' + [head, ...rows.map(s => [s.d, s.a.toFixed(2), b.cur, wool(s), s.n ?? ''])].map(r => r.map(cell).join(',')).join('\r\n') + '\r\n'
}
