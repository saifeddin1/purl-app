import { COL, calc, slotOf, type Calc, type Day, type Look, type Period } from '../shared/logic'
import { ITEMS } from '../shared/logic'
import { isDark as dark } from './theme'
import { wool } from './wools'
import { pattern } from '../shared/patterns'

export const CREAM = '#fff8ef', GOLD = '#ffd34d'
/** A tight month is knitted on golden wool, whatever the usual base is. */
export const woolOf = (p: Period, base: string) => (p.tight ? '#dd9a1f' : baseColor(base))
export const itemColor = (id: string) => ITEMS.find(i => i.id === id)?.color ?? '#1f2f66'
/** In dark mode the base wool is lifted so it stays visible on a dark ground. */
export function baseColor(id: string) {
  const c = itemColor(id)
  if (!dark()) return c
  const n = [1, 3, 5].map(i => parseInt(c.slice(i, i + 2), 16))
  return `rgb(${n.map(v => Math.min(255, Math.round(v * 1.12 + 20))).join(',')})`
}
const css = (v: string) => getComputedStyle(document.documentElement).getPropertyValue(v).trim()
const inkColor = () => getComputedStyle(document.body).color

const sprites = new Map<string, HTMLCanvasElement>()
function sprite(col: string, w: number, h: number, R: number) {
  const id = `${col}|${w.toFixed(2)}|${R}`, hit = sprites.get(id)
  if (hit) return hit
  if (sprites.size > 400) sprites.clear()
  const c = document.createElement('canvas'), H = h * 1.5
  c.width = Math.ceil(w * R); c.height = Math.ceil(H * R)
  const g = c.getContext('2d')!; g.scale(R, R)
  for (const side of [0, 1]) {
    g.save(); if (side) { g.translate(w, 0); g.scale(-1, 1) }
    g.beginPath(); g.moveTo(w * .05, h * .05); g.bezierCurveTo(w * .34, 0, w * .5, H * .45, w * .5, H * .98); g.bezierCurveTo(w * .2, H * .9, -w * .02, H * .5, w * .05, h * .05)
    g.fillStyle = col; g.fill(); if (side) { g.fillStyle = 'rgba(0,0,0,.16)'; g.fill() }
    g.lineWidth = Math.min(.7, w * .06); g.strokeStyle = 'rgba(0,0,0,.28)'; g.stroke()
    g.beginPath(); g.moveTo(w * .16, h * .3); g.quadraticCurveTo(w * .34, H * .4, w * .42, H * .75); g.strokeStyle = 'rgba(255,255,255,.28)'; g.lineWidth = w * .07; g.stroke(); g.restore()
  }
  sprites.set(id, c); return c
}
export function setup(cv: HTMLCanvasElement, W: number, H: number, R = Math.min(devicePixelRatio || 1, 2)) {
  cv.width = Math.round(W * R); cv.height = Math.round(H * R)
  const g = cv.getContext('2d')!; g.scale(R, R); return { g, R }
}

/** The 81 stitches of a day, column by column. Spending fills from the left, the picture sits on top. */
export function cells(p: Period, x: Day, base: string, plain = false): string[] {
  const fill: string[] = [], out: string[] = [], gold = p.gold?.includes(x.d)
  if (x.spent > 0) {
    const n = x.over ? 81 : Math.max(3, Math.min(81, Math.round(81 * x.spent / x.allow))); let acc = 0
    for (const i of x.items) { acc += i.a; const to = Math.round(n * acc / x.spent); while (fill.length < to) fill.push(wool(i).color) }
  }
  for (let c = 0; c < 27; c++) for (let r = 0; r < 3; r++) out.push(x.show && !plain && lit(p, x.d, r, c) ? (x.mended ? GOLD : CREAM) : gold && r === 1 && c % 2 === 0 ? GOLD : fill[c * 3 + r] ?? base)
  return out
}
function lit(p: Period, d: string, r: number, c: number) {
  const q = slotOf(p, d), y = 20 - (q.pos * 3 + (2 - r))
  if (q.full) return pattern(p.pics[q.w] ?? 'star').at(c - 13, y)
  const x = Math.abs(c - 13); return (x + y + 24) % 6 < 2
}
export interface Anim { d: string; was: string[]; t: number }
export interface PaintOpts { look: Look; width: number; sel?: string; ghost?: { d: string; cells: string[] } | null; anim?: Anim | null; chart?: boolean; labels?: boolean; R?: number }
export interface Geo { y0: number; dh: number; top: number; days: Day[] }

/** Draws the whole scarf: pattern still to come, needle, rows from newest to oldest, fringe. */
export function paintScarf(cv: HTMLCanvasElement, p: Period, C: Calc, o: PaintOpts): Geo {
  const base = woolOf(p, o.look.base), ink = inkColor(), soft = css('--soft'), hot = css('--hot')
  const gl = o.labels === false ? 33 : 36, gr = 30, w = (o.width - gl - gr) / 27, h = w * .8, dh = h * 3
  const top = Math.max(0, Math.min(C.N - 1, C.T)), q = slotOf(p, C.days[top].d), live = C.T >= 0 && C.T < C.N && o.chart !== false
  const ahead = live ? Math.min(C.N - 1, q.w * 7 + 6) - top : 0, chart = ahead * dh, ny = chart + (chart ? 16 : 6), y0 = ny + 20, rows = top + 1
  const H = y0 + rows * dh + h + 50, { g, R } = setup(cv, o.width, H, o.R), X = gl, fw = w * 27
  if (o.R === undefined) cv.style.height = H + 'px'
  g.direction = 'ltr'
  for (let a = 1; a <= ahead; a++) for (let r = 0; r < 3; r++) for (let c = 0; c < 27; c++) {
    const on = lit(p, C.days[top + a].d, r, c); g.globalAlpha = on ? .42 : .14; g.fillStyle = ink
    g.beginPath(); g.arc(X + c * w + w / 2, chart - a * dh + r * h + h / 2, on ? w * .32 : w * .1, 0, 7); g.fill()
  }
  g.globalAlpha = 1
  g.fillStyle = 'rgba(20,35,61,.16)'; g.fillRect(X + 9, y0 + 8, fw, rows * dh + h * .5)
  fringe(g, o.look.fringe, X, y0 + rows * dh + h * .3, w, base)
  const st = (col: string, x: number, y: number, s = 1) => g.drawImage(sprite(col, w, h, R), x - (s - 1) * w / 2, y - (s - 1) * h / 2, w * s, h * 1.5 * s)
  for (let i = 0; i <= top; i++) {
    const x = C.days[i], y = y0 + (top - i) * dh
    if (x.waiting) g.globalAlpha = .3
    g.fillStyle = base; g.fillRect(X, y, fw, dh + h * .3)
    const cs = cells(p, x, base), a = o.anim?.d === x.d ? o.anim : null
    for (let c = 0; c < 27; c++) for (let r = 0; r < 3; r++) { const k = c * 3 + r, on = !a || c < a.t * 27; st(on ? cs[k] : a!.was[k], X + c * w, y + r * h, a && on && c > a.t * 27 - 3 && cs[k] !== a.was[k] ? 1.5 : 1) }
    if (o.ghost?.d === x.d) { g.globalAlpha = .62; for (let k = 0; k < 81; k++) if (o.ghost.cells[k] !== cs[k]) st(CREAM, X + Math.floor(k / 3) * w, y + (k % 3) * h) }
    g.globalAlpha = 1
    if (x.over && !x.mended) {
      const e = X + fw - 2, cy = y + dh / 2; g.strokeStyle = COL[x.items.at(-1)?.c ?? 'other']; g.lineWidth = Math.max(2.4, w * .2); g.lineCap = 'round'
      g.beginPath(); g.moveTo(e, cy - 4); g.bezierCurveTo(e + 34, cy - 18, e + 30, cy + 16, e + 10, cy + 6); g.bezierCurveTo(e + 2, cy - 4, e + 24, cy + 6, e + 17, cy + 26); g.stroke()
    }
    const on = x.d === o.sel
    if (o.labels !== false) { g.fillStyle = x.waiting ? hot : on ? ink : soft; g.font = `${on ? 700 : 600} 14px Figtree, sans-serif`; g.textAlign = 'right'; g.textBaseline = 'middle'; g.fillText(String(+x.d.slice(8)), X - 9, y + dh / 2 + 2) }
    if (on) { g.strokeStyle = ink; g.lineWidth = 2; g.strokeRect(X - 2, y + 1, fw + 4, dh + 2) }
  }
  needle(g, o.look.needle, X, fw, ny, w, base)
  return { y0, dh, top, days: C.days }
}
function needle(g: CanvasRenderingContext2D, id: string, X: number, fw: number, ny: number, w: number, base: string) {
  const a = X - 20, b = X + fw + 22, col = itemColor(id); g.lineCap = 'round'
  g.strokeStyle = 'rgba(20,35,61,.16)'; g.lineWidth = 11; g.beginPath(); g.moveTo(a + 8, ny + 16); g.lineTo(b + 2, ny + 16); g.stroke()
  g.strokeStyle = col; g.beginPath(); g.moveTo(a, ny + 9); g.lineTo(b - 8, ny + 9); g.stroke()
  g.fillStyle = col; g.beginPath(); g.moveTo(b - 9, ny + 3.5); g.lineTo(b + 7, ny + 9); g.lineTo(b - 9, ny + 14.5); g.fill()
  g.strokeStyle = 'rgba(255,255,255,.5)'; g.lineWidth = 2.5; g.beginPath(); g.moveTo(a, ny + 6); g.lineTo(b - 8, ny + 6); g.stroke()
  g.fillStyle = id === 'gold' ? '#25887b' : '#e2452f'; g.beginPath(); g.arc(a, ny + 9, 11, 0, 7); g.fill(); g.fillStyle = 'rgba(255,255,255,.4)'; g.beginPath(); g.arc(a - 3, ny + 5, 3, 0, 7); g.fill()
  g.strokeStyle = base; g.lineWidth = w * .34
  for (let c = 0; c < 27; c++) { const x = X + c * w + w / 2; g.beginPath(); g.moveTo(x - w * .16, ny + 22); g.quadraticCurveTo(x - w * .2, ny, x + w * .12, ny + 1); g.quadraticCurveTo(x + w * .3, ny + 4, x + w * .2, ny + 20); g.stroke() }
}
function fringe(g: CanvasRenderingContext2D, id: string, X: number, y: number, w: number, base: string) {
  g.lineCap = 'round'
  if (id === 'pompom') for (let c = 1; c < 27; c += 4) {
    const x = X + c * w + w / 2 + w * .5, r = w * 1.35, col = (c - 1) % 8 ? base : CREAM; g.strokeStyle = base; g.lineWidth = 2; g.beginPath(); g.moveTo(x, y); g.lineTo(x, y + 14); g.stroke()
    g.fillStyle = col; g.strokeStyle = col; g.lineWidth = 2
    for (let k = 0; k < 22; k++) { const a = k / 22 * 6.283; g.beginPath(); g.moveTo(x, y + 14 + r); g.lineTo(x + Math.cos(a) * r * (k % 2 ? 1.08 : .92), y + 14 + r + Math.sin(a) * r * (k % 2 ? 1.08 : .92)); g.stroke() }
    g.beginPath(); g.arc(x, y + 14 + r, r * .85, 0, 7); g.fill(); g.fillStyle = 'rgba(255,255,255,.2)'; g.beginPath(); g.arc(x - r * .3, y + 14 + r * .7, r * .35, 0, 7); g.fill()
  }
  else if (id === 'tassel') for (let c = 1; c < 27; c += 3) {
    const x = X + c * w + w / 2, col = (c - 1) % 6 ? base : CREAM; g.strokeStyle = col; g.lineWidth = Math.max(1.5, w * .16)
    for (let k = -3; k <= 3; k++) { g.beginPath(); g.moveTo(x, y + 6); g.quadraticCurveTo(x + k * w * .22, y + 18, x + k * w * .3, y + 38 - Math.abs(k) * 1.5); g.stroke() }
    g.fillStyle = col; g.beginPath(); g.arc(x, y + 7, w * .42, 0, 7); g.fill(); g.fillStyle = 'rgba(0,0,0,.25)'; g.fillRect(x - w * .36, y + 12, w * .72, 2.5)
  }
  else { g.lineWidth = Math.max(1.6, w * .16); for (let c = 0; c < 27; c++) { const x = X + c * w + w / 2, s = ((c * 7) % 5 - 2) * 1.6; g.strokeStyle = c % 3 ? base : CREAM; g.beginPath(); g.moveTo(x, y); g.bezierCurveTo(x - s, y + 14, x + s, y + 22, x + s * .8, y + 34 + (c * 5) % 7); g.stroke() } }
}
/** A flat piece of knitting filling the box, newest row first unless `fold` is set. */
export function paintSwatch(g: CanvasRenderingContext2D, R: number, p: Period, today: string, look: Look, x0: number, y0: number, W: number, H: number) {
  const C = calc(p, today), base = woolOf(p, look.base), w = W / 27, h = w * .8; g.save(); g.beginPath(); g.rect(x0, y0, W, H); g.clip(); g.fillStyle = base; g.fillRect(x0, y0, W, H)
  const days = C.days.filter(x => x.d <= today); let y = y0 + H - h * 3
  for (const x of days) { if (y < y0 - h * 3) break; const cs = cells(p, x, base); for (let k = 0; k < 81; k++) g.drawImage(sprite(cs[k], w, h, R), x0 + Math.floor(k / 3) * w, y + (k % 3) * h, w, h * 1.5); y -= h * 3 }
  g.restore()
}
/** One row on its own, shown beside the amount box on phones. */
export function paintRow(cv: HTMLCanvasElement, W: number, p: Period, x: Day, look: Look, ghost?: string[] | null, anim?: Anim | null) {
  const w = W / 27, h = w * .8, { g, R } = setup(cv, W, h * 3.4), base = woolOf(p, look.base); g.fillStyle = base; g.fillRect(0, 0, W, h * 3.3)
  const cs = cells(p, x, base), a = anim?.d === x.d ? anim : null
  for (let k = 0; k < 81; k++) { const c = Math.floor(k / 3), X = c * w, y = (k % 3) * h; g.drawImage(sprite(a && c >= a.t * 27 ? a.was[k] : cs[k], w, h, R), X, y, w, h * 1.5); if (ghost && ghost[k] !== cs[k]) { g.globalAlpha = .62; g.drawImage(sprite(CREAM, w, h, R), X, y, w, h * 1.5); g.globalAlpha = 1 } }
}
/** Any grid of stitches: pattern cards, goal blankets. */
export function paintGrid(cv: HTMLCanvasElement, W: number, cols: number, rows: number, color: (c: number, r: number) => string | null) {
  const w = W / cols, h = w * .8, { g, R } = setup(cv, W, h * rows + h * .4)
  for (let r = 0; r < rows; r++) for (let c = 0; c < cols; c++) { const col = color(c, r); if (col) g.drawImage(sprite(col, w, h, R), c * w, r * h, w, h * 1.5) }
}
