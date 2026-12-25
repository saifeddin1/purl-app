import { useEffect, useRef, useState, type ReactNode } from 'react'
import { lang, n2 } from './i18n'

// Small charts for Insights. In Arabic, time runs from right to left, like the text around it.
const rtl = () => lang() === 'ar'
function useWidth() {
  const ref = useRef<HTMLDivElement>(null), [w, setW] = useState(0)
  useEffect(() => { const ro = new ResizeObserver(() => setW(ref.current?.clientWidth ?? 0)); ro.observe(ref.current!); return () => ro.disconnect() }, [])
  return [ref, w] as const
}
/** A round number at or above the highest value, so the scale is easy to read. */
const ceil = (v: number) => { const m = 10 ** Math.floor(Math.log10(Math.max(1, v))); return [1, 1.5, 2, 3, 4, 5, 6, 8, 10].map(k => k * m).find(k => k >= v)! }

export interface Line { name: string; values: number[]; main?: boolean }
/** One or two lines over time. The main one is strong, the other is there to compare with. Point, touch or use the arrow keys to read a value. */
export function Lines({ lines, ticks, label, tip, area, avg }: { lines: Line[]; ticks: { i: number; t: string }[]; label: string; tip: (i: number) => ReactNode; area?: boolean; avg?: { v: number; t: string } }) {
  const [ref, w] = useWidth(), [at, setAt] = useState<number | null>(null), n = Math.max(...lines.map(l => l.values.length)), H = 190, T = 14, B = 26, L = 44, R = 12
  const top = ceil(Math.max(1, ...lines.flatMap(l => l.values))), flip = (x: number) => (rtl() ? w - x : x), x = (i: number) => flip(L + (w - L - R) * (n > 1 ? i / (n - 1) : .5)), y = (v: number) => T + (H - T - B) * (1 - v / top)
  const pick = (px: number) => setAt(Math.min(n - 1, Math.max(0, Math.round((flip(px) - L) / (w - L - R) * (n - 1)))))
  const path = (v: number[]) => 'M' + v.map((a, i) => `${x(i).toFixed(1)} ${y(a).toFixed(1)}`).join('L')
  return <div className="chart1">
    {lines.length > 1 && <div className="keys">{lines.map(l => <span key={l.name}><i className={l.main ? 'main' : ''} />{l.name}</span>)}</div>}
    <div ref={ref} className="plot1">{w > 0 && <svg className="ch" width={w} height={H} role="img" tabIndex={0} aria-label={label} onPointerMove={e => pick(e.clientX - e.currentTarget.getBoundingClientRect().left)} onPointerDown={e => pick(e.clientX - e.currentTarget.getBoundingClientRect().left)} onPointerLeave={e => { if (e.pointerType === 'mouse') setAt(null) }} onBlur={() => setAt(null)}
      onKeyDown={e => { const k = (e.key === 'ArrowRight' ? 1 : e.key === 'ArrowLeft' ? -1 : 0) * (rtl() ? -1 : 1); if (k) { e.preventDefault(); setAt(Math.min(n - 1, Math.max(0, (at ?? (k > 0 ? -1 : n)) + k))) } }}>
      {[0, top / 2, top].map(v => <g key={v}><line x1={flip(L)} x2={flip(w - R)} y1={y(v)} y2={y(v)} className="grid1" /><text x={flip(L - 8)} y={y(v) + 4} textAnchor={rtl() ? 'start' : 'end'}>{n2(v)}</text></g>)}
      {ticks.map(k => <text key={k.i} x={x(k.i)} y={H - 6} textAnchor={k.i === 0 ? (rtl() ? 'end' : 'start') : k.i === n - 1 ? (rtl() ? 'start' : 'end') : 'middle'}>{k.t}</text>)}
      {area && <path d={`${path(lines[0].values)}L${x(lines[0].values.length - 1)} ${y(0)}L${x(0)} ${y(0)}Z`} className="fill1" />}
      {avg && <line x1={flip(L)} x2={flip(w - R)} y1={y(avg.v)} y2={y(avg.v)} className="avg1" />}
      {at !== null && <line x1={x(at)} x2={x(at)} y1={T} y2={y(0)} className="cross1" />}
      {[...lines].reverse().map(l => { const i = Math.min(at ?? l.values.length - 1, l.values.length - 1); return <g key={l.name} className={l.main ? 'main' : 'other'}><path d={path(l.values)} className="ln1" />{(l.main || at !== null) && (at === null || at < l.values.length) && <circle cx={x(i)} cy={y(l.values[i])} r="5" />}</g> })}
    </svg>}
      {at !== null && <div className="tip1" style={{ left: Math.min(w - 84, Math.max(84, x(at))) }}>{tip(at)}</div>}</div>
    {avg && <p className="soft small">{avg.t}</p>}
  </div>
}

/** A few months side by side, each with its amount on top. */
export function Columns({ bars, label }: { bars: { key: string; name: string; a: number; on?: boolean }[]; label: string }) {
  const top = Math.max(1, ...bars.map(b => b.a))
  return <div className="cols1" role="img" aria-label={label}>{bars.map(b => <div key={b.key} className={b.on ? 'on' : ''}><span><b>{n2(Math.round(b.a))}</b><i style={{ height: b.a / top * 84 }} /></span><small>{b.name}</small></div>)}</div>
}

/** Parts of a whole. The middle names the part being pointed at; the rows under it carry every name and amount. */
export function Ring({ parts, at, setAt, total, name, label, money }: { parts: { key: string; name: string; color: string; a: number }[]; at: string | null; setAt: (k: string | null) => void; total: number; name: string; label: string; money: (n: number) => string }) {
  const r = 70, len = 2 * Math.PI * r, gap = parts.length > 1 ? 3 : 0, on = parts.find(p => p.key === at); let run = 0
  return <div className="ring1"><svg viewBox="0 0 180 180" role="img" aria-label={label}><g transform={`rotate(-90 90 90)${rtl() ? ' translate(0 180) scale(1 -1)' : ''}`}>
    {parts.map(p => { const l = p.a / total * len, from = run; run += l; return <circle key={p.key} cx="90" cy="90" r={r} fill="none" stroke={p.color} strokeWidth={on?.key === p.key ? 30 : 24} strokeDasharray={`${Math.max(1.5, l - gap)} ${len}`} strokeDashoffset={-from} opacity={on && on.key !== p.key ? .35 : 1} onPointerEnter={() => setAt(p.key)} onPointerDown={() => setAt(p.key)} onPointerLeave={e => { if (e.pointerType === 'mouse') setAt(null) }} /> })}
  </g></svg><div className="mid1" aria-live="polite"><small>{on?.name ?? name}</small><b dir="ltr">{money(on?.a ?? total)}</b>{on && <small>{Math.round(on.a / total * 100)}%</small>}</div></div>
}

/** A month as a calendar: the more was spent, the stronger the day. */
export function Heat({ days, lead, heads, label, say }: { days: { d: string; a: number; off?: boolean }[]; lead: number; heads: string[]; label: string; say: (d: { d: string; a: number }) => string }) {
  const top = Math.max(1, ...days.map(d => d.a)), [at, setAt] = useState<string | null>(null), dear = days.reduce((x, y) => (y.a > x.a ? y : x)), on = days.find(d => d.d === at) ?? dear
  return <div className="heat1" role="group" aria-label={label}><p aria-live="polite">{say(on)}</p>
    <div className="grid7">{heads.map((h, i) => <small key={i} aria-hidden="true">{h}</small>)}{Array.from({ length: lead }, (_, i) => <span key={'e' + i} />)}
      {days.map(d => { const v = d.a ? 14 + 86 * Math.sqrt(d.a / top) : 0; return <button type="button" key={d.d} disabled={d.off} aria-label={say(d)} aria-pressed={on.d === d.d} className={v > 55 ? 'strong' : ''} style={{ background: v ? `color-mix(in srgb, var(--heat) ${v.toFixed(0)}%, var(--surface-2))` : undefined }} onClick={() => setAt(d.d)} onPointerEnter={e => { if (e.pointerType === 'mouse') setAt(d.d) }} onPointerLeave={e => { if (e.pointerType === 'mouse') setAt(null) }}>{+d.d.slice(8)}</button> })}</div></div>
}

/** Before and after on one scale: a hollow dot for before, a full one for now. */
export function BeforeAfter({ rows, before, now }: { rows: { key: string; name: string; color: string; was: number; now: number; diff: string }[]; before: string; now: string }) {
  const top = Math.max(1, ...rows.flatMap(r => [r.was, r.now]))
  return <div className="ba1"><div className="keys"><span><i className="o" />{before}</span><span><i className="f" />{now}</span></div>
    {rows.map(r => { const a = r.was / top * 100, b = r.now / top * 100; return <div className="ba" key={r.key}><span>{r.name}</span><div style={{ color: r.color }}><i className="ln" style={{ insetInlineStart: Math.min(a, b) + '%', width: Math.abs(a - b) + '%' }} /><i className="o" style={{ insetInlineStart: a + '%' }} /><i className="f" style={{ insetInlineStart: b + '%' }} /></div><b dir="ltr">{r.diff}</b></div> })}</div>
}
/** A share out of ten, as dots. All ten light up only when it really is all of them. */
export const Tenths = ({ v, color }: { v: number; color: string }) => <span className="tenths" aria-hidden="true">{Array.from({ length: 10 }, (_, i) => <i key={i} style={i < (v >= 1 ? 10 : Math.min(9, Math.round(v * 10))) ? { background: color } : undefined} />)}</span>
