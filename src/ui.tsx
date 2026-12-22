import { useEffect, useRef, type ReactNode, type RefObject } from 'react'
import { COL, type Cat, type Look } from '../shared/logic'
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
    ro.observe(box.current!); const m = matchMedia('(prefers-color-scheme:dark)'); m.addEventListener('change', go); void document.fonts.ready.then(go)
    return () => { ro.disconnect(); m.removeEventListener('change', go) }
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

export function CatArt({ mood, scarf }: { mood: 'idle' | 'play' | 'sleep' | 'happy'; scarf: Cat[] | null }) {
  const f = '#e8963f', d = '#b96a1f', ink = '#3a1a12', shut = mood === 'sleep' || mood === 'happy', s = scarf?.map(c => COL[c])
  return <svg viewBox="0 0 200 150" className={'catart ' + mood} aria-hidden="true">
    <ellipse cx="100" cy="141" rx="82" ry="7" fill="#3c002826" />
    <path className="tail" d="M146 128q34 2 32-26q-1-16-14-16" fill="none" stroke={f} strokeWidth="13" strokeLinecap="round" />
    <path d="M58 140q-6-52 42-54q50 2 46 54z" fill={f} /><path d="M78 140q0-30 22-30t22 30z" fill="#fbe3c3" />
    <path d="M132 100l12 4M134 112l11 3M66 100l-11 4M65 112l-10 3" stroke={d} strokeWidth="5" strokeLinecap="round" />
    <g className="head"><path d="M58 40l-3-31 25 15zM142 40l3-31-25 15z" fill={f} /><path d="M62 31l-2-14 12 8zM138 31l2-14-12 8z" fill="#f3b7a4" />
      <ellipse cx="100" cy="54" rx="46" ry="37" fill={f} /><path d="M100 18v13M88 20l2 11M112 20l-2 11" stroke={d} strokeWidth="5" strokeLinecap="round" /><ellipse cx="100" cy="68" rx="20" ry="15" fill="#fbe3c3" />
      {shut ? <path d="M72 53q8 8 16 0M112 53q8 8 16 0" fill="none" stroke={ink} strokeWidth="3.5" strokeLinecap="round" /> : <><ellipse cx="80" cy="52" rx={mood === 'play' ? 8 : 6} ry="8" fill={ink} /><ellipse cx="120" cy="52" rx={mood === 'play' ? 8 : 6} ry="8" fill={ink} /><circle cx="82.500" cy="48.500" r="2.500" fill="#fff" /><circle cx="122.500" cy="48.500" r="2.500" fill="#fff" /></>}
      <path d="M95 62h10l-5 6z" fill="#d2566a" /><path d="M100 68q-1 7-9 6M100 68q1 7 9 6" fill="none" stroke={ink} strokeWidth="2.500" strokeLinecap="round" /><path d="M58 64l-17-3M58 71l-16 3M142 64l17-3M142 71l16 3" stroke={d} strokeWidth="2" strokeLinecap="round" /></g>
    {s && <g><path d="M60 82q40 22 80 0l3 13q-43 22-86 0z" fill={s[0]} /><path d="M66 90q34 16 68 0" fill="none" stroke={s[1] ?? CREAM} strokeWidth="4" /><path d="M118 98l15-5 8 36-17 3z" fill={s[0]} /><path d="M121 110l16-4M123 120l16-4" stroke={s[1] ?? CREAM} strokeWidth="4" /><path d="M125 132v7M131 131v7M138 129v7" stroke={s[2] ?? s[0]} strokeWidth="2.500" strokeLinecap="round" /></g>}
    <g className="yarn"><circle cx="38" cy="122" r="17" fill={s?.[0] ?? '#db5592'} /><path d="M24 116q14 2 20 20M30 109q15 5 19 22M22 126q10-15 28-15" fill="none" stroke="#fff" strokeOpacity=".5" strokeWidth="2" /></g>
    <path className="paw" d="M70 132q-10 0-12 8h22q-1-8-10-8" fill="#fbe3c3" /><path d="M130 132q10 0 12 8h-22q1-8 10-8" fill="#fbe3c3" />
    {mood === 'sleep' && <text x="150" y="28" fontSize="20" fontWeight="800" fill="currentColor" fontFamily="Grandstander">z z</text>}
  </svg>
}
