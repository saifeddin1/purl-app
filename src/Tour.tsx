import { useEffect, useRef, useState } from 'react'
import { current } from '../shared/logic'
import { CatArt } from './cat'
import { t, type Key } from './i18n'
import { book, changeProfile, profile, toast, useApp } from './store'

/** What each page explains the first time it is opened: the thing to point at, and what to say about it. */
const TOURS: Record<string, [target: string, text: Key][]> = {
  plan: [['#inc', 'w_income'], ['.page form fieldset:last-of-type', 'w_bills'], ['#save', 'w_save'], ['#go', 'w_cast']],
  today: [['#can', 'w_lasts'], ['#moneyin', 'w_in'], ['.log', 'w_amount'], ['.yarns', 'w_yarn'], ['#fin', 'w_finish'], ['.scarfcard', 'w_scarf'], ['nav', 'w_nav']],
  scarves: [['#streak', 'w_stats'], ['.current', 'w_drawer'], ['.blanket', 'w_blanket']],
  goals: [['#cushion', 'w_cushion'], ['#addgoal', 'w_goal']],
  shop: [['#balance', 'w_balance'], ['#patterns h1', 'w_patterns']],
  together: [['#invite', 'w_invite'], ['#gifts h2', 'w_gifts']],
}
const HEAD = 76, FOOT = 84, GAP = 14
const calm = () => matchMedia('(prefers-reduced-motion:reduce)').matches

/** Only accounts made since the walkthrough exists have a list here, so nobody already settled in is interrupted. */
export function Tour({ page }: { page: string }) {
  const s = useApp(), seen = profile().tour, id = page === 'today' && !current(book(), s.today) ? 'plan' : page
  return seen && TOURS[id] && !seen.includes(id) ? <Steps key={id} id={id} /> : null
}
const finish = (ids: string[]) => changeProfile(p => { p.tour = [...new Set([...(p.tour ?? []), ...ids])] })

function Steps({ id }: { id: string }) {
  const [steps, setSteps] = useState<[string, Key][]>([]), [i, setI] = useState(0), [at, setAt] = useState<{ x: number; y: number; w: number; h: number; cx: number; cy: number; fixed?: boolean } | null>(null)
  const card = useRef<HTMLDivElement>(null), goal = useRef<number | null>(null), step = steps[i], last = i === steps.length - 1
  const skip = () => { finish(Object.keys(TOURS)); toast(t('w_skipped')) }
  // The page settles first, then only the steps that are really on it are shown.
  useEffect(() => { const x = setTimeout(() => setSteps(TOURS[id].filter(q => document.querySelector(q[0]))), 450); return () => clearTimeout(x) }, [id])
  useEffect(() => {
    if (!step) return
    const place = (move: boolean) => {
      const el = document.querySelector(step[0]), c = card.current; if (!el || !c) return
      const r = el.getBoundingClientRect(), fixed = getComputedStyle(el).position === 'fixed' || !!el.closest('.top'), W = document.documentElement.clientWidth, H = innerHeight, cw = c.offsetWidth, ch = c.offsetHeight
      const x = r.left - 8, w = r.width + 16, h = r.height + 16, cx = Math.max(12, Math.min(W - cw - 12, document.documentElement.dir === 'rtl' ? r.right - cw + 8 : x))
      // The menu does not scroll, so its tip is placed against the window. Everything else is placed on the page.
      if (fixed) { const y = r.top - 8, below = r.top < H / 2; return setAt({ x, y, w, h, cx, cy: below ? y + h + GAP : y - ch - GAP, fixed }) }
      const y = r.top + scrollY - 8, room = H - HEAD - FOOT, all = h + GAP + ch, tall = all > room, top = Math.max(0, y - HEAD - (tall ? 0 : (room - all) / 2))
      setAt({ x, y, w, h, cx, cy: tall ? top + H - FOOT - ch : y + h + GAP })
      if (move) goal.current = top
    }
    place(true); card.current?.focus({ preventScroll: true })
    const again = () => place(false), ro = new ResizeObserver(again)
    ro.observe(document.querySelector('main')!); addEventListener('resize', again)
    return () => { ro.disconnect(); removeEventListener('resize', again) }
  }, [step])
  // Scrolls once the tip is in its new place, because the tip itself can make the page longer.
  useEffect(() => { if (goal.current === null) return; const top = goal.current; goal.current = null; scrollTo({ top, behavior: calm() ? 'auto' : 'smooth' }) }, [at])
  if (!step) return null
  return <>
    {at && <div className="spot" aria-hidden="true" style={{ position: at.fixed ? 'fixed' : 'absolute', left: at.x, top: at.y, width: at.w, height: at.h }} />}
    <div ref={card} id="tour" className="guide" role="dialog" aria-label={t('w_name')} tabIndex={-1} style={at ? { position: at.fixed ? 'fixed' : 'absolute', left: at.cx, top: at.cy } : { left: 12, top: scrollY + HEAD, visibility: 'hidden' }} onKeyDown={e => { if (e.key === 'Escape') skip() }}>
      <div className="guidecat"><CatArt mood={last ? 'happy' : 'idle'} scarf={null} /></div>
      <p aria-live="polite">{t(step[1])}</p>
      {i === 0 && (id === 'plan' || id === 'today') && <button className="text" id="simple" onClick={() => { changeProfile(p => { p.simple = true; p.tour = [...new Set([...(p.tour ?? []), ...Object.keys(TOURS)])] }) }}>{t('justBudget')}</button>}
      <div className="row between"><button className="text" id="tourskip" onClick={skip}>{t('w_skip')}</button>
        <div className="row">{steps.length > 1 && <small>{t('w_of', { a: i + 1, b: steps.length })}</small>}{i > 0 && <button className="line" id="tourback" onClick={() => setI(i - 1)}>{t('w_back')}</button>}
          <button className="pri" id="tournext" onClick={() => (last ? finish(id === 'today' ? ['plan', id] : [id]) : setI(i + 1))}>{t(last ? 'w_done' : 'w_next')}</button></div></div>
    </div>
  </>
}
