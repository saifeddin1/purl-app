import { useEffect, useRef, useState, type ReactNode, type RefObject } from 'react'
import type { Look } from '../shared/logic'
import { pattern } from '../shared/patterns'
import { CREAM, baseColor, paintGrid } from './knit'
import { allCurrencies, sym, t } from './i18n'
import { set, toast, useApp } from './store'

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
export function Modal({ open, onClose, title, children, wide }: { open: boolean; onClose: () => void; title: string; children: ReactNode; wide?: boolean }) {
  const ref = useRef<HTMLDialogElement>(null)
  useEffect(() => { const d = ref.current; if (!d) return; if (open && !d.open) d.showModal(); if (!open && d.open) d.close() }, [open])
  return <dialog ref={ref} className={wide ? 'wide' : ''} onClose={onClose} onClick={e => { if (e.target === ref.current) onClose() }} aria-label={title}>
    {open && <div className="sheet"><div className="row between"><h2>{title}</h2><button className="icon" onClick={onClose} aria-label={t('close')}>×</button></div>{children}</div>}{open && <Toast />}
  </dialog>
}
export function useDraft(ref: RefObject<HTMLInputElement | null>) { return () => { ref.current?.focus(); ref.current?.scrollIntoView({ block: 'center', behavior: 'smooth' }) } }
export async function copy(text: string) { try { await navigator.clipboard.writeText(text); toast(t('copied')) } catch { const a = document.createElement('textarea'); a.value = text; document.body.append(a); a.select(); document.execCommand('copy'); a.remove(); toast(t('copied')) } }
export function saveFile(b: Blob, name: string) { const a = document.createElement('a'); a.href = URL.createObjectURL(b); a.download = name; a.click(); setTimeout(() => URL.revokeObjectURL(a.href), 5000) }
export const LinkBox = ({ url, id }: { url: string; id: string }) => <div className="link"><input id={id} readOnly dir="ltr" value={url} onFocus={e => e.target.select()} aria-label="Link" /><button className="line" onClick={() => copy(url)}>{t('copy')}</button></div>

export const Dots = () => <svg className="ico" viewBox="0 0 24 24" aria-hidden="true"><circle cx="5" cy="12" r="1.2" /><circle cx="12" cy="12" r="1.2" /><circle cx="19" cy="12" r="1.2" /></svg>
export interface Act { label: string; run: () => void; danger?: boolean }
/** Actions for one row, kept out of sight until asked for. */
export function RowMenu({ title, acts }: { title: string; acts: Act[] }) {
  const [open, setOpen] = useState(false)
  return <><button type="button" className="more" aria-label={`${t('moreActions')}: ${title}`} aria-haspopup="dialog" onClick={() => setOpen(true)}><Dots /></button>
    <Modal open={open} onClose={() => setOpen(false)} title={title}><div className="acts">{acts.map(a => <button key={a.label} type="button" className={a.danger ? 'line hot' : 'line'} onClick={() => { setOpen(false); a.run() }}>{a.label}</button>)}</div></Modal></>
}
export function Seg<T extends string>({ label, value, options, pick }: { label: string; value: T; options: [T, ReactNode][]; pick: (v: T) => void }) {
  return <div className="seg" role="radiogroup" aria-label={label}>{options.map(([k, n]) => <button key={k} type="button" role="radio" aria-checked={value === k} onClick={() => pick(k)}>{n}</button>)}</div>
}
/** A tile per currency the admin allows. One somebody already uses stays on offer after it is removed. */
export function CurrencyPick({ value, pick }: { value: string; pick: (code: string) => void }) {
  const codes = [...new Set([...allCurrencies().list.map(c => c.code), value])]
  return <div className={codes.length > 6 ? 'curs many' : 'curs'} role="radiogroup" aria-label={t('currency')}>{codes.map(c => <button key={c} type="button" role="radio" aria-checked={c === value} data-cur={c} onClick={() => pick(c)}><b><bdi>{sym(c)}</bdi></b>{sym(c) !== c && <span>{c}</span>}</button>)}</div>
}
