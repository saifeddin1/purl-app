import { useState } from 'react'
import { COL, care, CATS, num, round, uid, type Debt, type Period } from '../shared/logic'
import { dropFrom, knots, nice, oweLeft, payFrom, promised, usualPace, cushionOf, partsOf } from '../shared/lasting'
import { book, changeBook, changeProfile, profile, toast, useApp, set } from './store'
import { dMonth, dMonthYear, money, t, tn } from './i18n'
import { Amount, Ask, type AskProps } from './Ask'
import { Ball, Modal, RowMenu, Seg, Title } from './ui'

/** A string with one knot per payment. The ones already paid are straight. */
function Strand({ d }: { d: Debt }) {
  const { n, done } = knots(d), w = 290 / n, k = Math.min(1, w / 72); let p = 'M4 34'
  for (let i = 0; i < n; i++) {
    const a = 4 + i * w, c = a + w / 2, x = (v: number) => (c + v * k).toFixed(1)
    p += i < done ? ` L${(a + w).toFixed(1)} 34` : ` L${x(-6)} 34 C${x(30)} 34 ${x(20)} 4 ${x(0)} 8 C${x(-22)} 12 ${x(-16)} 46 ${x(4)} 44 C${x(24)} 42 ${x(14)} 14 ${x(-4)} 20 C${x(-16)} 26 ${x(-4)} 34 ${x(10)} 34 L${(a + w).toFixed(1)} 34`
  }
  return <svg className="strand" viewBox="0 0 298 52" role="img" aria-label={t('knotsL', { a: done, n })}><path d={p} stroke={COL[d.c]} strokeWidth={n > 6 ? 5 : 7} /><path d={p} stroke="#fff" strokeOpacity=".4" strokeWidth="1.6" strokeDasharray="4 5" /></svg>
}
const inMonths = (d: string, n: number) => { const m = +d.slice(0, 4) * 12 + +d.slice(5, 7) - 1 + n; return `${Math.floor(m / 12)}-${String(m % 12 + 1).padStart(2, '0')}-01` }

export function Owe({ p }: { p: Period }) {
  const s = useApp(), b = book(), m = (n: number) => money(n, b.cur), debts = profile().debts ?? [], open = debts.filter(d => oweLeft(d) > 0), over = debts.filter(d => oweLeft(d) <= 0), next = promised(open)
  const [ask, setAsk] = useState<AskProps | null>(null), [add, setAdd] = useState(false), [out, setOut] = useState<Debt | null>(null)
  const pay = (d: Debt, amount: number) => {
    const a = round(Math.min(amount, oweLeft(d))), id = uid(), k = p.start, day = s.today, was = { owe: structuredClone(p.owe), moved: structuredClone(p.moved) }, before = knots(d).done
    changeBook(q => { const z = q.periods[k]; if (z) payFrom(z, d, day, a, id) })
    changeProfile(q => { q.debts?.find(x => x.id === d.id)?.paid.push({ id, d: day, a }); care(q, 'knot', day) })
    const now = profile().debts!.find(x => x.id === d.id)!
    if (oweLeft(now) <= 0) { set({ toast: null }); return setOut(now) } // an older payment's Undo must not sit on this one
    toast(knots(now).done > before ? t('tKnot') : t('tPaid', { a: m(a) }), () => { changeProfile(q => { const x = q.debts?.find(z => z.id === d.id); if (x) x.paid = x.paid.filter(z => z.id !== id) }); changeBook(q => { const z = q.periods[k]; if (z) { z.owe = was.owe; z.moved = was.moved } }) })
  }
  const some = (d: Debt) => setAsk({ title: d.n, button: t('iPaidSome'), go: a => pay(d, a) })
  const undoLast = (d: Debt) => { const l = d.paid.at(-1); if (!l) return; changeProfile(q => { const x = q.debts?.find(z => z.id === d.id); if (x) x.paid = x.paid.filter(z => z.id !== l.id) }); changeBook(q => { for (const z of Object.values(q.periods)) { const o = z.owe?.[d.id], back = z.moved?.find(i => i.id === l.id)?.a ?? 0; if (l.d < z.start || l.d > z.end) continue; if (z.moved) z.moved = z.moved.filter(i => i.id !== l.id); if (o) { o.used = round(Math.max(0, o.used - (l.a - back))); o.a = Math.max(o.a, round(l.a - back)) } } }) }
  // A finished debt was really paid, so removing it from the list gives nothing back.
  const drop = (d: Debt) => {
    const k = p.start, o = structuredClone(p.owe?.[d.id]), mine = structuredClone((p.moved ?? []).filter(x => d.paid.some(y => y.id === x.id))), undone = oweLeft(d) > 0, back = undone ? dropFrom(structuredClone(p), d) : 0
    changeProfile(q => { q.debts = q.debts?.filter(x => x.id !== d.id) })
    if (undone) changeBook(q => { const z = q.periods[k]; if (z) dropFrom(z, d) })
    toast(back > 0 ? t('oweBack', { a: m(back) }) : t('oweGone'), () => {
      changeProfile(q => void (q.debts ??= []).push(d))
      if (undone) changeBook(q => { const z = q.periods[k]; if (!z) return; if (o) (z.owe ??= {})[d.id] = o; if (mine.length) (z.moved ??= []).push(...mine) })
    })
  }
  const menu = (d: Debt) => <RowMenu title={d.n} acts={[...(oweLeft(d) > 0 ? [{ label: t('otherAmount'), run: () => some(d) }] : []), ...(d.paid.length ? [{ label: t('undoPay'), run: () => undoLast(d) }] : []), { label: t('oweDelete'), run: () => drop(d), danger: true }]} />
  return <div id="owe" className="stack">
    {open.length > 0 ? <div className="lead0"><Title tip={t('oweHint')}>{next > 0 ? t('promised', { a: m(next) }) : t('promisedNo')}</Title></div> : <section className="panel"><p>{t('oweEmpty')}</p><button className="pri" onClick={() => setAdd(true)}>{t('oweFirst')}</button></section>}
    {open.map(d => { const left = oweLeft(d), { n, done } = knots(d), last = done === n - 1, a = last ? left : Math.min(d.part, left), one = !!d.monthly || last
      return <section className="panel debt" key={d.id}><div className="row between nowrap"><h2>{d.n}</h2><b dir="ltr">{m(left)}</b>{menu(d)}</div><Strand d={d} />
        <div className="row between nowrap"><p className="soft small">{last ? t('lastKnot') : d.monthly ? t('monthlyUntil', { a: m(d.part), m: ((until: string) => (until.slice(0, 4) === s.today.slice(0, 4) || until < inMonths(s.today, 11) ? dMonth(until) : dMonthYear(until)))(inMonths(s.today, Math.ceil(left / d.part - 1e-6))) }) : t('whenCan')}</p><button className="quiet" onClick={() => (one ? pay(d, a) : some(d))}>{one ? t('iPaid', { a: m(a) }) : t('iPaidSome')}</button></div></section> })}
    {over.length > 0 && <section className="panel"><h2>{t('oweDone')}</h2>{over.map(d => <div className="row between nowrap" key={d.id}><span className="struck">{d.n}</span>{menu(d)}</div>)}</section>}
    {open.length > 0 && <button className="text" id="addowe" onClick={() => setAdd(true)}>{t('oweAdd')}</button>}
    <Ask ask={ask} onClose={() => setAsk(null)} /><Modal open={add} onClose={() => setAdd(false)} title={t('oweFirst')}><OweForm done={() => setAdd(false)} /></Modal>
    <Free d={out} p={p} onClose={() => setOut(null)} /></div>
}
function OweForm({ done }: { done: () => void }) {
  const b = book(), [n, setN] = useState(''), [v, setV] = useState(''), [how, setHow] = useState<'can' | 'month'>('can'), [part, setPart] = useState(''), a = num(v), guess = nice(a / 4), each = Math.min(a, num(part) || guess)
  return <form className="form" onSubmit={e => { e.preventDefault(); if (!a || !n.trim()) return; const d: Debt = { id: uid(), n: n.trim().slice(0, 40), a, part: each, c: CATS[(profile().debts?.length ?? 0) * 2 % 5], paid: [], ...(how === 'month' ? { monthly: true } : {}) }; changeProfile(q => void (q.debts ??= []).push(d)); toast(t('tOwe')); done() }}>
    <label>{t('oweWho')}<input id="owen" maxLength={40} autoComplete="off" placeholder={t('owePh')} value={n} onChange={e => setN(e.target.value)} /></label>
    <fieldset><legend>{t('oweTotal')}</legend><Amount id="owea" value={v} set={setV} label={t('oweTotal')} big /></fieldset>
    <fieldset><legend>{t('oweHow')}</legend><Seg label={t('oweHow')} value={how} options={[['can', t('oweFree')], ['month', t('oweMonthly')]]} pick={setHow} /></fieldset>
    <label>{t('owePart')}<input id="owep" inputMode="decimal" placeholder={guess ? money(guess, b.cur) : '0'} value={part} onChange={e => setPart(e.target.value)} /></label>
    <button className="pri" disabled={!a || !n.trim()}>{t('oweSave')}</button></form>
}
/** The last knot. Only a monthly payment leaves wool to give somewhere else. */
function Free({ d, p, onClose }: { d: Debt | null; p: Period; onClose: () => void }) {
  const s = useApp(), b = book(), m = (n: number) => money(n, b.cur); if (!d) return null
  const pace = usualPace(b, p, s.today), cu = cushionOf(b, pace), more = pace > 0 ? Math.round(d.part / pace) : 0, goals = b.goals.filter(g => partsOf(g).done < partsOf(g).n).slice(0, 2)
  const give = (to: string) => { const f = { to, a: d.part }; changeBook(q => void (q.freed ??= []).push(f)); onClose(); toast(t('tFreed', { a: m(d.part) }), () => changeBook(q => { const i = q.freed?.findIndex(x => x.to === f.to && x.a === f.a) ?? -1; if (i >= 0) q.freed!.splice(i, 1) })) }
  const pick = (c: string, name: string, sub: string, run: () => void) => <button className="pick" onClick={run}><span><Ball c={c} /></span><span><b>{name}</b><small>{sub}</small></span></button>
  return <Modal open onClose={onClose} title={t('oweDone')}><div className="hero-card deep centre free"><div className="bigball"><Ball c={COL[d.c]} /></div><p className="soft">{t('knotOut', { n: d.n })}</p><p className="big">{d.monthly ? t('yoursAgain', { a: m(d.part) }) : t('youreFree')}</p></div>
    {d.monthly ? <><h3>{t('woolWhere')}</h3>{pick('#f0a93a', t('longerDays'), more > 0 ? tn('moreDays', more) : t('perMonthMore', { a: m(d.part) }), () => { onClose(); toast(t('tLonger')) })}
      {!cu.full && pick('#25887b', t('cushion'), cu.have + d.part >= cu.target ? t('fillsIt') : t('perMonthMore', { a: m(d.part) }), () => give('cushion'))}
      {goals.map(g => <div key={g.id}>{pick(COL[g.c], g.who ? t('forWho', { w: g.who }) : g.n, d.part >= g.target - partsOf(g).have ? t('finishesIt') : t('perMonthMore', { a: m(d.part) }), () => give(g.id))}</div>)}
      <button className="text" onClick={onClose}>{t('decideLater')}</button></> : <button className="pri wide" onClick={onClose}>{t('close')}</button>}</Modal>
}
