// Dates are plain 'YYYY-MM-DD' strings in the user's own calendar. Arithmetic runs in UTC so DST never shifts a day.
export const iso = (d: Date) => `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`
const ms = (s: string) => Date.UTC(+s.slice(0, 4), +s.slice(5, 7) - 1, +s.slice(8, 10))
const back = (n: number) => new Date(n).toISOString().slice(0, 10)
export const addDays = (s: string, n: number) => back(ms(s) + n * 864e5)
export const daysBetween = (a: string, b: string) => Math.round((ms(b) - ms(a)) / 864e5)
export const weekday = (s: string) => (new Date(ms(s)).getUTCDay() + 6) % 7 // Monday = 0
export const monday = (s: string) => addDays(s, -weekday(s))
export const range = (a: string, b: string) => Array.from({ length: Math.max(0, daysBetween(a, b) + 1) }, (_, i) => addDays(a, i))
export const isDate = (s: unknown): s is string => typeof s === 'string' && /^\d{4}-\d\d-\d\d$/.test(s) && addDays(s, 0) === s
/** The first date on or after `from` (or strictly after it) whose day of the month is `day` (1 to 28). */
export function nextOnDay(from: string, day: number, strict = false) {
  let d = strict ? addDays(from, 1) : from
  while (+d.slice(8) !== day) d = addDays(d, 1)
  return d
}
export function lastOnDay(from: string, day: number) {
  let d = from
  while (+d.slice(8) !== day) d = addDays(d, -1)
  return d
}
