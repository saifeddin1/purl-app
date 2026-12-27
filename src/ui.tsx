import { useEffect, useId, useRef, useState, type ReactNode, type RefObject } from 'react'
import type { Look } from '../shared/logic'
import { pattern } from '../shared/patterns'
import { CREAM, baseColor, paintGrid } from './knit'
import { allCurrencies, sym, t } from './i18n'
import { set, toast, useApp } from './store'

/** The logo: the P is a scarf. It takes the text color around it; only the stripes keep their own. `short` is the P alone. */
export const Logo = ({ short }: { short?: boolean }) => <svg className={short ? 'logo short' : 'logo'} role="img" aria-label="Purl" viewBox={short ? '-14 -682 571 766' : '-14 -722 1894 806'} fill="currentColor">
  <path d="M80 -40V-500A100 100 0 0 1 180 -600H330A145 145 0 0 1 330 -310H184" fill="none" stroke="currentColor" strokeWidth="160" />
  <path d="M0 -190H160V-140H0z" fill="#e2452f" /><path d="M0 -115H160V-65H0z" fill="#f2b233" />
  <path d="M14 -46L2 64M58 -46L53 68M102 -46L107 68M146 -46L158 64" stroke="currentColor" strokeWidth="28" strokeLinecap="round" />
  {!short && <>
    <path transform="translate(578 0) scale(1 -1)" d="M243 -14Q149 -14 101.5 49.5Q54 113 54 243V528H216V264Q216 190 238 153.5Q260 117 305 117Q332 117 351.5 130.5Q371 144 384.5 168.5Q398 193 404.5 225Q411 257 411 295V528H572V0H444L441 163H421Q406 101 383.5 61.5Q361 22 327 4Q293 -14 243 -14Z" />
    <path transform="translate(1212 0) scale(1 -1)" d="M62 0V528H194L197 349H217Q224 419 243.5 460.5Q263 502 299.5 521Q336 540 390 540Q398 540 408 539.5Q418 539 431 537L425 365Q409 373 390.5 375.5Q372 378 358 378Q319 378 290.5 363Q262 348 245.5 317Q229 286 224 239V0Z" /><path d="M1720 0V-720H1878V0z" />
  </>}
</svg>

/** A canvas that repaints when its box, the theme, the fonts or `deps` change. */
export function Knit({ draw, deps, label, className, onClick }: { draw: (cv: HTMLCanvasElement, w: number) => void; deps: unknown[]; label?: string; className?: string; onClick?: (e: React.MouseEvent<HTMLCanvasElement>) => void }) {
  const ref = useRef<HTMLCanvasElement>(null), box = useRef<HTMLDivElement>(null), f = useRef(draw); f.current = draw
  const go = () => { const w = box.current?.clientWidth; if (w && ref.current) f.current(ref.current, w) }
  useEffect(go, deps)
  useEffect(() => {
    let last = 0; const ro = new ResizeObserver(() => { const w = box.current?.clientWidth ?? 0; if (w !== last) { last = w; go() } })
    ro.observe(box.current!); const m = matchMedia('(prefers-color-scheme:dark)'); m.addEventListener('change', go); addEventListener('purl-theme', go); void document.fonts.ready.then(go)
    return () => { ro.disconnect(); m.removeEventListener('change', go); removeEventListener('purl-theme', go) }
  }, [])
  return <div ref={box} className={className}><canvas ref={ref} role={label ? 'img' : undefined} aria-label={label} aria-hidden={label ? undefined : true} onClick={onClick} /></div>
}
export function PatternArt({ id, look, dim }: { id: string; look: Look; dim?: boolean }) {
  const p = pattern(id)
  return <Knit className={dim ? 'art dim' : 'art'} deps={[id, look.base, dim]} draw={(cv, w) => { const b = baseColor(look.base); paintGrid(cv, w, 27, 21, (c, r) => (p.at(c - 13, r) ? CREAM : b)) }} />
}
export const Ball = ({ c }: { c: string }) => <svg viewBox="0 0 52 52" aria-hidden="true"><path d="M40 42q9 6 11-2" fill="none" stroke={c} strokeWidth="3" strokeLinecap="round" /><circle cx="25" cy="26" r="20" fill={c} /><path d="M8 17q15 3 24 28M14 10q17 6 24 31M23 6q15 6 21 24M6 30q12-17 32-19M9 37q12-18 34-16M16 43q12-15 28-14" fill="none" stroke="#fff" strokeOpacity=".42" strokeWidth="1.8" strokeLinecap="round" /></svg>

/** The last thing that happened, with a way back. An open sheet covers the page, so it shows its own copy. */
export function Toast() {
  const { toast: x } = useApp()
  return x && <div className="toast" role="status" key={x.k}><span>{x.t}</span>{x.undo && <button type="button" onClick={() => { set({ toast: null }); x.undo!() }}>{t('undo')}</button>}</div>
}
/** Closes a small popup when something else is pressed, or with Escape. */
function useAway(ref: RefObject<HTMLElement | null>, on: boolean, close: () => void) {
  useEffect(() => {
    if (!on) return
    const away = (e: Event) => { if (!ref.current?.contains(e.target as Node)) close() }, esc = (e: KeyboardEvent) => { if (e.key === 'Escape') { e.preventDefault(); close() } }
    document.addEventListener('pointerdown', away); document.addEventListener('focusin', away); document.addEventListener('keydown', esc)
    return () => { document.removeEventListener('pointerdown', away); document.removeEventListener('focusin', away); document.removeEventListener('keydown', esc) }
  }, [on])
}
/** An explanation that stays out of the way until asked for. It opens under the line it sits on. */
export function Tip({ children }: { children: ReactNode }) {
  const [on, set] = useState(false), ref = useRef<HTMLSpanElement>(null), id = useId()
  useAway(ref, on, () => set(false))
  return <span className="help" ref={ref} onPointerEnter={e => { if (e.pointerType === 'mouse') set(true) }} onPointerLeave={e => { if (e.pointerType === 'mouse') set(false) }}><button type="button" aria-label={t('moreInfo')} aria-expanded={on} aria-describedby={on ? id : undefined} onClick={e => { e.preventDefault(); set(true) }}>?</button>{on && <span role="tooltip" id={id}>{children}</span>}</span>
}
export const Title = ({ children, tip }: { children: ReactNode; tip?: ReactNode }) => <div className="tiprow"><h2>{children}</h2>{tip && <Tip>{tip}</Tip>}</div>
export function Modal({ open, onClose, title, children, wide, tip }: { open: boolean; onClose: () => void; title: string; children: ReactNode; wide?: boolean; tip?: ReactNode }) {
  const ref = useRef<HTMLDialogElement>(null)
  useEffect(() => { const d = ref.current; if (!d) return; if (open && !d.open) d.showModal(); if (!open && d.open) d.close() }, [open])
  return <dialog ref={ref} className={wide ? 'wide' : ''} onClose={onClose} onClick={e => { if (e.target === ref.current) onClose() }} aria-label={title}>
    {open && <div className="sheet"><div className="row between"><Title tip={tip}>{title}</Title><button className="icon" onClick={onClose} aria-label={t('close')}>×</button></div>{children}</div>}{open && <Toast />}
  </dialog>
}
export function useDraft(ref: RefObject<HTMLInputElement | null>) { return () => { ref.current?.focus(); ref.current?.scrollIntoView({ block: 'center', behavior: 'smooth' }) } }
export async function copy(text: string) { try { await navigator.clipboard.writeText(text); toast(t('copied')) } catch { const a = document.createElement('textarea'); a.value = text; document.body.append(a); a.select(); document.execCommand('copy'); a.remove(); toast(t('copied')) } }
export function saveFile(b: Blob, name: string) { const a = document.createElement('a'); a.href = URL.createObjectURL(b); a.download = name; a.click(); setTimeout(() => URL.revokeObjectURL(a.href), 5000) }
export const LinkBox = ({ url, id }: { url: string; id: string }) => <div className="link"><input id={id} readOnly dir="ltr" value={url} onFocus={e => e.target.select()} aria-label="Link" /><button className="line" onClick={() => copy(url)}>{t('copy')}</button></div>

/** Two columns on a wide screen, one after the other on a phone. `even` makes them the same width. An empty side leaves the room to the other. `stay` keeps a short side in view next to a long list, and `c` goes under both. */
export const Split = ({ a, b, c, even, stay }: { a: ReactNode; b: ReactNode; c?: ReactNode; even?: boolean; stay?: boolean }) => <div className={'split2' + (even ? ' even' : '') + (stay ? ' stay' : '')}><div>{a}</div><div>{b}</div>{c && <div>{c}</div>}</div>

export const Dots = () => <svg className="ico" viewBox="0 0 24 24" aria-hidden="true"><circle cx="5" cy="12" r="1.2" /><circle cx="12" cy="12" r="1.2" /><circle cx="19" cy="12" r="1.2" /></svg>
export interface Act { label: string; run: () => void; danger?: boolean }
/** Actions for one row, kept out of sight until asked for. */
export function RowMenu({ title, acts }: { title: string; acts: Act[] }) {
  const [open, setOpen] = useState<'' | 'down' | 'up'>(''), ref = useRef<HTMLSpanElement>(null)
  useAway(ref, !!open, () => setOpen(''))
  useEffect(() => { if (open) ref.current?.querySelector<HTMLElement>('[role=menuitem]')?.focus() }, [open])
  return <span className="menu" ref={ref}><button type="button" className="more" aria-label={`${t('moreActions')}: ${title}`} aria-haspopup="menu" aria-expanded={!!open} onClick={() => setOpen(open ? '' : ref.current!.getBoundingClientRect().bottom + acts.length * 48 + 100 > innerHeight ? 'up' : 'down')}><Dots /></button>
    {open && <span role="menu" className={open}>{acts.map(a => <button key={a.label} type="button" role="menuitem" className={a.danger ? 'hot' : ''} onClick={() => { setOpen(''); a.run() }}>{a.label}</button>)}</span>}</span>
}
export function Seg<T extends string>({ label, value, options, pick }: { label: string; value: T; options: [T, ReactNode][]; pick: (v: T) => void }) {
  return <div className="seg" role="radiogroup" aria-label={label}>{options.map(([k, n]) => <button key={k} type="button" role="radio" aria-checked={value === k} onClick={() => pick(k)}>{n}</button>)}</div>
}
/** A tile per currency the admin allows. One somebody already uses stays on offer after it is removed. */
export function CurrencyPick({ value, pick }: { value: string; pick: (code: string) => void }) {
  const codes = [...new Set([...allCurrencies().list.map(c => c.code), value])]
  return <div className={codes.length > 6 ? 'curs many' : 'curs'} role="radiogroup" aria-label={t('currency')}>{codes.map(c => <button key={c} type="button" role="radio" aria-checked={c === value} data-cur={c} onClick={() => pick(c)}><b><bdi>{sym(c)}</bdi></b>{sym(c) !== c && <span>{c}</span>}</button>)}</div>
}
