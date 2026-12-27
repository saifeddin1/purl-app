import { visit } from './route'
import { useSyncExternalStore } from 'react'
import { iso } from '../shared/dates'
import { dMonth, setCurrencies } from './i18n'
import type { Currencies } from '../shared/currency'
import { choosePicture, current, safeDays, settle, showUp, slotOf, syncDays, type Book, type Profile } from '../shared/logic'
import { leftNow, nextPeriod } from '../shared/lasting'
import { landed, type Sent } from '../shared/sync'
import { hasPlus } from '../shared/plus'

export interface User { id: string; email: string; name: string; code: string; widget: string | null; role: string; plus: string; ask: { plan: string; at: number } | null }
export interface BookInfo { id: string; name: string; role: string; code: string | null; people: { id: string; name: string; role: string }[] }
export class ApiError extends Error { constructor(public status: number, message: string, public body?: any) { super(message) } }
export async function api<T = any>(method: string, path: string, body?: unknown): Promise<T> {
  let r: Response
  try { r = await fetch('/api' + path, { method, headers: body === undefined ? {} : { 'Content-Type': 'application/json' }, body: body === undefined ? undefined : JSON.stringify(body) }) }
  catch { throw new ApiError(0, 'offline') }
  const j = await r.json().catch(() => null)
  if (!r.ok) throw new ApiError(r.status, j?.error ?? (r.status >= 500 ? 'offline' : 'server'), j)
  return j
}

type Fn<T> = (d: T) => void
/** One saved document. Changes show at once, save in order, and replay on top of anyone else's newer copy. */
class Doc<T> {
  queue: Fn<T>[] = []; saving = false
  constructor(public path: string, public data: T, public rev: number) {}
  change(f: Fn<T>) { const d = structuredClone(this.data); f(d); this.data = d; this.queue.push(f); void this.flush() }
  replay(base: T) { const d = structuredClone(base); for (const f of this.queue) f(d); this.data = d }
  take(data: T, rev: number) { if (rev > this.rev && !this.queue.length) { this.data = data; this.rev = rev; return true } return false }
  async flush() {
    if (this.saving) return
    this.saving = true
    let sent: Sent[] = [] // saves that may have landed though their answer was lost
    while (this.queue.length) {
      const n = this.queue.length, json = JSON.stringify(this.data)
      try { const r = await api('PUT', this.path, { rev: this.rev, data: this.data }); this.rev = r.rev; this.queue.splice(0, n); sent = []; set({ offline: false }) }
      catch (e) {
        const x = e as ApiError
        if (x.status === 409) { const got = sent.find(z => landed(z, x.body)); if (got) this.queue.splice(0, got.n); sent = []; this.rev = x.body.rev; this.replay(x.body.data) }
        else if (x.status === 401) { this.queue = []; set({ user: null, ready: true }) }
        else if (x.status === 404 || x.status === 402) { this.queue = []; this.saving = false; return void refresh() } // gone, or needs Plus: take the server's copy
        else { sent.push({ rev: this.rev, json, n }); set({ offline: true }); await new Promise(r => setTimeout(r, 4000)) }
      }
    }
    this.saving = false; set({})
  }
}

interface State { ready: boolean; user: User | null; offline: boolean; today: string; info: BookInfo[]; banner: string; sell: boolean; toast: { t: string; undo?: () => void; k: number } | null; play: number; feel: 'play' | 'happy' | 'sad' }
let s: State = { ready: false, user: null, offline: false, today: iso(new Date()), info: [], banner: '', sell: false, toast: null, play: 0, feel: 'play' }
let prof: Doc<Profile>, docs: Record<string, Doc<Book>> = {}
const subs = new Set<() => void>()
export function set(x: Partial<State>) { s = { ...s, ...x }; subs.forEach(f => f()) }
export const useApp = () => useSyncExternalStore(f => { subs.add(f); return () => subs.delete(f) }, () => s)
export const app = () => s
export const profile = () => prof.data
export const bookId = () => (docs[prof.data.book] ? prof.data.book : Object.keys(docs)[0])
export const book = () => docs[bookId()].data
export const info = () => s.info.find(b => b.id === bookId())!
/** Someone a budget is shared with logs purchases but leaves the plan to its owner. */
export const canPlan = () => info()?.role !== 'member'
/** Plus parts show to people who have Plus, and to everyone else only while the admin has prices and upgrades switched on. */
export const plusShown = () => s.sell || hasPlus(me().plus, s.today)
export const allBooks = () => Object.entries(docs).map(([id, d]) => ({ id, book: d.data }))
export const pending = () => !!prof && (prof.queue.length > 0 || Object.values(docs).some(d => d.queue.length > 0))

type Server = { user: User; banner: string; sell: boolean; currencies: Currencies; profile: { rev: number; data: Profile }; books: (BookInfo & { rev: number; data: Book })[] }
export function takeBooks(list: Server['books']) {
  const next: typeof docs = {}
  for (const b of list) { const o = docs[b.id]; if (o) { o.take(b.data, b.rev); next[b.id] = o } else next[b.id] = new Doc('/books/' + b.id, b.data, b.rev) }
  docs = next; set({ info: list.map(({ id, name, role, code, people }) => ({ id, name, role, code, people })) })
}
export function enter(d: Server) {
  setCurrencies(d.currencies); prof = new Doc('/profile', d.profile.data, d.profile.rev); docs = {}; takeBooks(d.books); set({ user: d.user, banner: d.banner, sell: d.sell, ready: true }); tidyUp()
}
export async function refresh() {
  try { const d = await api<Server>('GET', '/me'); if (!s.user) return enter(d); prof.take(d.profile.data, d.profile.rev); takeBooks(d.books); setCurrencies(d.currencies); set({ user: d.user, banner: d.banner, sell: d.sell, offline: false }); tidyUp() }
  catch (e) { const x = e as ApiError; if (x.status === 401) { set({ user: null, ready: true }); api('GET', '/site').then(x => set({ sell: x.sell })).catch(() => {}) } else { set({ offline: true }); if (!s.ready) setTimeout(refresh, 3000) } }
}
export async function logout() { await api('POST', '/logout', {}).catch(() => {}); set({ user: null }); visit('/') }

export const changeProfile = (f: Fn<Profile>) => { prof.change(f); set({}) }
/** After any change: start the new month if the last one is over, choose this week's picture if it has none, then pay out what has been earned. */
export function tidyUp() {
  if (!s.user) return
  const id = bookId(), d = docs[id], t0 = s.today, next = nextPeriod(d.data, t0, prof.data.debts ?? [], dMonth)
  if (next) d.change(b => { if (current(b, t0)) return; b.periods[next.start] = structuredClone(next); delete b.freed; syncDays(b) })
  const p = current(d.data, t0), left = p && leftNow(d.data, p, t0)
  if (left) { const k = p.start; d.change(b => { const i = b.periods[k]?.ins?.find(x => x.id === left.id); if (i) i.a = left.a }) }
  if (p && s.today >= p.from) {
    const w = slotOf(p, s.today).w
    if (!p.pics[w]) { const pic = choosePicture(prof.data, p, s.today), k = p.start; d.change(b => { const q = b.periods[k]; if (q && !q.pics[w]) q.pics[w] = pic }) }
  }
  const probe = structuredClone(prof.data)
  if (settle(probe, id, d.data, s.today)) { const b = d.data, t = s.today; prof.change(pr => void settle(pr, id, b, t)) }
  if (prof.data.tz !== zone) prof.change(pr => { pr.tz = zone })
  set({})
}
const zone = Intl.DateTimeFormat().resolvedOptions().timeZone || 'UTC'
export function changeBook(f: Fn<Book>) { docs[bookId()].change(f); tidyUp() }
/** A change that counts as showing up today, which keeps the logging streak alive. */
export function act(f: Fn<Book>, logged = false) {
  const t = s.today
  docs[bookId()].change(f); const safe = safeDays(book()); prof.change(p => showUp(p, t, logged, safe)); tidyUp(); set({ play: Date.now(), feel: 'play' })
}
let timer: ReturnType<typeof setTimeout>
export function toast(t: string, undo?: () => void) { clearTimeout(timer); set({ toast: { t, undo, k: Date.now() } }); timer = setTimeout(() => set({ toast: null }), 7000) }
export const me = () => s.user!

setInterval(() => { const t = iso(new Date()); if (t !== s.today) { set({ today: t }); if (s.user) tidyUp() } }, 20000)
addEventListener('focus', () => { if (s.user) void refresh() })
addEventListener('beforeunload', e => { if (s.user && pending()) e.preventDefault() })
