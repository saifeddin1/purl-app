import { useEffect, useRef, type ReactNode, type RefObject } from 'react'
import type { Look } from '../shared/logic'
import { pattern } from '../shared/patterns'
import { CREAM, baseColor, paintGrid } from './knit'
import { t } from './i18n'
import { toast } from './store'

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

export function Modal({ open, onClose, title, children, wide }: { open: boolean; onClose: () => void; title: string; children: ReactNode; wide?: boolean }) {
  const ref = useRef<HTMLDialogElement>(null)
  useEffect(() => { const d = ref.current; if (!d) return; if (open && !d.open) d.showModal(); if (!open && d.open) d.close() }, [open])
  return <dialog ref={ref} className={wide ? 'wide' : ''} onClose={onClose} onClick={e => { if (e.target === ref.current) onClose() }} aria-label={title}>
    {open && <div className="sheet"><div className="row between"><h2>{title}</h2><button className="icon" onClick={onClose} aria-label={t('close')}>×</button></div>{children}</div>}
  </dialog>
}
export function useDraft(ref: RefObject<HTMLInputElement | null>) { return () => { ref.current?.focus(); ref.current?.scrollIntoView({ block: 'center', behavior: 'smooth' }) } }
export async function copy(text: string) { try { await navigator.clipboard.writeText(text); toast(t('copied')) } catch { const a = document.createElement('textarea'); a.value = text; document.body.append(a); a.select(); document.execCommand('copy'); a.remove(); toast(t('copied')) } }
export function saveFile(b: Blob, name: string) { const a = document.createElement('a'); a.href = URL.createObjectURL(b); a.download = name; a.click(); setTimeout(() => URL.revokeObjectURL(a.href), 5000) }
export const LinkBox = ({ url, id }: { url: string; id: string }) => <div className="link"><input id={id} readOnly dir="ltr" value={url} onFocus={e => e.target.select()} aria-label="Link" /><button className="line" onClick={() => copy(url)}>{t('copy')}</button></div>
