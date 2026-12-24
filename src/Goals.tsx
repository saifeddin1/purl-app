import { visit } from './route'
import { useState } from 'react'
import { daysBetween } from '../shared/dates'
import { CATS, COL, current, num, round, uid, type Cat, type Goal } from '../shared/logic'
import { CREAM, baseColor, paintGrid } from './knit'
import { act, book, changeBook, profile, toast, useApp } from './store'
import { Basket, type Change } from './Extras'
import { dShort, money, sym, t } from './i18n'
import { Knit, RowMenu } from './ui'

const sum = (g: Goal) => round(g.adds.reduce((s, x) => s + x.a, 0))
export function Goals() {
  const s = useApp(), b = book(), p = current(b, s.today), preset = new URLSearchParams(location.search).get('t') ?? ''
  const [n, setN] = useState(''), [target, setT] = useState(preset), [by, setBy] = useState(''), [c, setC] = useState<Cat>('fun'), [show, setShow] = useState(!!preset || !b.goals.length)
  const month = p ? round(b.goals.flatMap(g => g.adds).filter(x => x.d >= p.start && x.d <= p.end).reduce((a, x) => a + x.a, 0)) : 0
  // The basket lives here now, so a purchase made from it goes into the open month without Today's animation.
  const change: Change = (f, msg, undo, logged) => {
    const key = p!.start; act(d => { const q = d.periods[key]; if (q) f(q, d) }, logged)
    toast(msg, undo && (() => changeBook(d => { const q = d.periods[key]; if (q) undo(q, d) })))
  }
  return <div className="page">
      <div className="row between nowrap"><h1>{t('goalsTitle')}</h1>{!show && <button className="pri" onClick={() => setShow(true)}>{t('newGoal')}</button>}</div>
      <p className="soft small">{t('goalsHint')}</p>
      {p && p.save > 0 && b.goals.length > 0 && <p><b>{t('monthSave', { a: money(month, b.cur), b: money(p.save, b.cur) })}</b></p>}
      {b.goals.map(g => <GoalCard key={g.id} g={g} />)}
    {show && <section className="panel" id="newgoal"><h2>{t('newGoal')}</h2><form className="form" onSubmit={e => {
      e.preventDefault(); const a = num(target); if (!a || !n.trim()) return
      const g: Goal = { id: uid(), n: n.trim().slice(0, 40), target: a, c, adds: [], ...(by ? { by } : {}) }; changeBook(d => void d.goals.push(g)); setN(''); setT(''); setBy(''); setShow(false); if (preset) visit('/goals', true)
    }}><label>{t('goalName')}<input id="gname" maxLength={40} placeholder={t('goalPh')} value={n} onChange={e => setN(e.target.value)} /></label>
      <div className="two eq"><label>{t('target')} ({sym(b.cur)})<input id="gtarget" inputMode="decimal" placeholder="0" value={target} onChange={e => setT(e.target.value)} /></label><label>{t('by')}<input id="gby" type="date" min={s.today} value={by} onChange={e => setBy(e.target.value)} /></label></div>
      <fieldset><legend>{t('wool')}</legend><div className="row">{CATS.map(k => <button type="button" key={k} className="dot" style={{ background: COL[k] }} aria-label={t(k)} aria-pressed={c === k} onClick={() => setC(k)} />)}</div></fieldset>
      <div className="row"><button className="pri" disabled={!num(target) || !n.trim()}>{t('startGoal')}</button>{b.goals.length > 0 && <button type="button" className="line" onClick={() => setShow(false)}>{t('cancel')}</button>}</div></form></section>}
    {p && <Basket change={change} />}
  </div>
}
function GoalCard({ g }: { g: Goal }) {
  const s = useApp(), b = book(), pr = profile(), [v, setV] = useState(''), have = sum(g), f = Math.min(1, have / g.target), done = have >= g.target, left = round(g.target - have), m = (n: number) => money(n, b.cur)
  const days = g.by ? daysBetween(s.today, g.by) : 0, move = (k: 1 | -1) => {
    const a = Math.min(num(v), k < 0 ? have : 1e9); if (!a) return
    const add = { id: uid(), d: s.today, a: a * k }, undo = () => changeBook(d => { const q = d.goals.find(x => x.id === g.id); if (q) q.adds = q.adds.filter(x => x.id !== add.id) })
    act(d => void d.goals.find(x => x.id === g.id)?.adds.push(add)); setV(''); toast(t(k > 0 ? 'tAdded' : 'tTaken', { a: m(a) }), undo)
  }
  return <article className="goal panel"><Knit label={`${g.n}: ${Math.floor(f * 100)}%`} deps={[f, g.c, pr.look.base]} draw={(cv, w) => { const C = 36, Rw = 26, n = Math.round(C * Rw * f), base = baseColor(pr.look.base); paintGrid(cv, w, C, Rw, (c, r) => { const i = (Rw - 1 - r) * C + c, edge = r < 1 || r > Rw - 2 || c < 1 || c > C - 2; return i < n ? ((c + r) % 12 === 0 || (c - r + 48) % 12 === 0 ? CREAM : edge ? base : COL[g.c]) : null }) }} />
    <div><div className="row between nowrap"><h2>{g.n}</h2><RowMenu title={g.n} acts={[{ label: t('deleteGoal'), danger: true, run: () => { changeBook(d => { d.goals = d.goals.filter(x => x.id !== g.id) }); toast(t('goalGone'), () => changeBook(d => void d.goals.push(g))) } }]} /></div><p className="num mid" dir="ltr">{Math.floor(f * 100)}%</p><p>{t('saved', { a: m(have), b: m(g.target) })}</p>
      <p className="soft">{done ? t('goalDone') : g.by ? (days <= 0 ? t('goalLate', { a: m(left) }) : t('perMonth', { a: m(left / Math.max(1, days / 30.4)), d: dShort(g.by) })) : ''}</p>
      <div className="inline"><input inputMode="decimal" placeholder="0" aria-label={`${t('amount')}: ${g.n}`} value={v} onChange={e => setV(e.target.value)} /><button className="pri" onClick={() => move(1)}>{t('add')}</button><button className="line" onClick={() => move(-1)}>{t('takeOut')}</button></div></div></article>
}
