import { useState } from 'react'
import { addDays, daysBetween, nextOnDay } from '../shared/dates'
import { FIX, calc, free, num, round, uid, type Book, type Calc, type Day, type Period } from '../shared/logic'
import { correct, daysWon, firstBill, lasts, moneyIn, quickAmounts, shortBy, usualPace, withMoney, type Lasts } from '../shared/lasting'
import { app, book, changeBook, toast, useApp } from './store'
import { dMonth, dShort, dUntil, money, n2, signed, t, tn } from './i18n'
import { Amount } from './Ask'
import { Ball, Modal, Tip, copy } from './ui'

const WOOL = '#f0a93a'
export const untilText = (w: Lasts) => dUntil(w.until!, w.n)
/** The money of the month as a ball of wool: it gets smaller as it is used. */
function WoolBall({ part, size = 116 }: { part: number; size?: number }) { return <div className="woolball" style={{ width: size, height: size }} role="img" aria-label={t('ballLabel')}><div style={{ width: `${Math.round(42 + 58 * Math.max(0, Math.min(1, part)))}%` }}><Ball c={WOOL} /></div></div> }

/** What to say under the date. It never suggests more than the row can hold, so following it always keeps the row tidy. */
function lineFor(w: Lasts, p: Period, x: Day, rest: number, m: (n: number) => string) {
  if (!w.until) return shortBy(p) > 0 && !p.tight ? t('billsNeed', { a: m(shortBy(p)) }) : w.left < -.005 ? t('pastIt', { a: m(-w.left) }) : t('noWoolHint')
  if (x.mended) return t('sayMended')
  const room = round(w.ref - w.spent)
  if (x.closed && room >= 0) return rest ? t('sayDone', { a: m(Math.max(0, x.after / rest)) }) : t('sayEnd', { a: m(w.left) })
  if (!w.spent) { const a = m(w.ref >= 10 ? Math.floor(w.ref) : w.ref); return w.ref < w.pace - .005 && w.until < p.end ? t('spendReach', { a, d: dShort(p.end) }) : t('spendAbout', { a }) }
  if (room >= 0) return t('moreToday', { a: m(room) })
  if (w.moved) return t('bigMoved')
  return x.over ? t('sayWasOver', { a: m(x.spent - x.allow), b: m(rest ? Math.max(0, x.after / rest) : 0) }) : t('bigFine')
}

/** `C` already holds the amount being typed, so the date answers before anything is saved. */
export function Hero({ p, C, extra, children }: { p: Period; C: Calc; extra?: Parameters<typeof lasts>[3]; children?: React.ReactNode }) {
  const s = useApp(), b = book(), m = (n: number) => money(n, b.cur), [add, setAdd] = useState(false), [sort, setSort] = useState(false), [fix, setFix] = useState(false)
  const w = lasts(b, p, s.today, extra), x = C.at[s.today], won = daysWon(b, p, s.today), all = Math.max(1, free(p) + (p.ins ?? []).reduce((a, i) => a + i.a, 0)), waits = p.tight ? p.bills.some(z => z.wait) : false
  const text = w.until ? untilText(w) : t('noWool')
  // The sheets stay mounted when sorting the bills turns the tight card back into the usual one.
  return <>{p.tight && shortBy(p) > 0 ? <TightCard p={p} sort={() => setSort(true)} add={() => setAdd(true)} /> : <section className="hero-card deep o1 lasts">
    {p.tight && <button className="tag" onClick={() => setSort(true)}>{t(waits ? 'sortAgain' : 'tight')} <bdi aria-hidden="true">›</bdi></button>}
    <div className="lastrow"><div><p className="soft">{t(w.until ? 'lastsUntil' : 'noWoolL')}</p><h1 id="can" className={text.length > 11 || !w.until ? 'long' : text.length > 7 ? 'mid' : ''}>{text}</h1><button className="soft inhand" id="fixit" title={t('fixTitle')} onClick={() => setFix(true)}>{t('inHand', { a: m(Math.max(0, w.left)) })}<Pencil /></button></div><WoolBall part={w.left / all} /></div>
    <p id="say" className="note" aria-live="polite">{lineFor(w, p, x, C.N - 1 - daysBetween(p.from, s.today), m)}</p>
    {children}
    <div className="row between nowrap">{won > 0 ? <span className="tiprow won" id="won">{tn('won', won)}<Tip>{t('wonHow', { a: m(w.pace) })}</Tip></span> : <span />}<button className="pri" id="moneyin" onClick={() => setAdd(true)}>{t('cameInBtn')}</button></div>
    {!w.until && !p.tight && shortBy(p) > 0 && p.bills.length > 0 && <button className="text" onClick={() => setSort(true)}>{t('sortIt')}</button>}
  </section>}
    {/* Outside the dark card, so the sheets keep the page's own colours. */}
    <MoneyIn p={p} open={add} onClose={() => setAdd(false)} /><Sort p={p} open={sort} onClose={() => setSort(false)} />
    <Modal open={fix} onClose={() => setFix(false)} title={t('fixTitle')} tip={t('fixHint')}>{fix && <FixForm p={p} done={() => setFix(false)} />}</Modal></>
}

// ---------- money came in ----------
function MoneyIn({ p, open, onClose }: { p: Period; open: boolean; onClose: () => void }) { return <Modal open={open} onClose={onClose} title={t('cameInBtn')} tip={p.income > 0 && t('cameInPlan', { a: money(p.income, book().cur) })}><MoneyForm p={p} done={onClose} /></Modal> }
function MoneyForm({ p, done }: { p: Period; done: () => void }) {
  const s = useApp(), b = book(), quick = quickAmounts(usualPace(b, p, s.today)), [v, setV] = useState(String(quick[2])), typed = !quick.map(String).includes(v), a = num(v), m = (n: number) => money(n, b.cur)
  const { now, more } = withMoney(b, p, s.today, a), was = lasts(b, p, s.today)
  return <form className="form" onSubmit={e => {
    e.preventDefault(); if (!a) return
    const id = uid(), k = p.start, d = s.today; changeBook(q => { const z = q.periods[k]; if (z) moneyIn(z, d, a, id) }); done()
    toast(t('tAdded', { a: m(a) }), () => removeIn(k, id))
  }}>
    <div className="opts">{quick.map(n => <button key={n} type="button" aria-pressed={v === String(n)} onClick={() => setV(String(n))}>{n2(n)}</button>)}</div>
    <Amount id="inamt" value={typed ? v : ''} set={setV} label={t('otherAmount')} />
    <section className="hero-card deep centre" aria-live="polite"><WoolBall size={120} part={now.left > 0 ? .45 + .55 * (now.left - Math.max(0, was.left)) / now.left : 0} />
      {now.until ? <><p className="soft">{t('nowLasts')}</p><p className="big">{untilText(now)}</p>{more > 0 && <p className="gain">{tn('covered', more)}</p>}</> : <p>{shortBy({ ...p, ins: [...(p.ins ?? []), { a }] }) > 0 ? t('billsNeed', { a: m(shortBy({ ...p, ins: [...(p.ins ?? []), { a }] })) }) : t('inHand', { a: m(Math.max(0, now.left)) })}</p>}</section>
    <button className="pri wide" id="addwool" disabled={!a}>{a ? t('addN', { a: m(a) }) : t('cameInBtn')}</button></form>
}
const Pencil = () => <svg viewBox="0 0 20 20" width="18" height="18" role="img" aria-label={t('fixTitle')}><path d="M4 16l.8-3.600L13.200 4a1.800 1.800 0 012.800 2.800L7.600 15.200zM11.600 5.600l2.800 2.800" fill="none" stroke="currentColor" strokeWidth="1.7" strokeLinejoin="round" strokeLinecap="round" /></svg>
/** The numbers went wrong somewhere: the person says what is really left, and only the difference is kept. */
function FixForm({ p, done }: { p: Period; done: () => void }) {
  const s = useApp(), b = book(), m = (n: number) => money(n, b.cur), [v, setV] = useState(''), a = num(v), ok = a > 0 || /^[\s.,٫]*[0٠][0٠\s.,٫]*$/.test(v), left = calc(p, s.today).left, diff = round(a - left)
  return <form className="form" onSubmit={e => {
    e.preventDefault(); if (!ok) return
    const id = uid(), k = p.start, d = s.today; changeBook(q => { const z = q.periods[k]; if (z) correct(z, d, a, id) }); done()
    toast(t('tFixed', { a: m(a) }), () => removeIn(k, FIX + id))
  }}>
    <p>{t('fixAsk')}</p><Amount id="fixamt" value={v} set={setV} label={t('fixTitle')} big />
    <p className="soft" aria-live="polite">{ok && Math.abs(diff) >= .005 ? t('fixDiff', { a: m(left), d: signed(diff, b.cur) }) : t('fixNow', { a: m(left) })}</p>
    <button className="pri wide" disabled={!ok || Math.abs(diff) < .005}>{t('fixSave')}</button></form>
}
export const removeIn = (key: string, id: string) => changeBook(q => { const z = q.periods[key]; if (z?.ins) z.ins = z.ins.filter(i => i.id !== id) })

// ---------- a tight month ----------
function TightCard({ p, sort, add }: { p: Period; sort: () => void; add: () => void }) {
  const b = book(), m = (n: number) => money(n, b.cur)
  return <section className="panel o1 tightcard"><span className="tag">{t('tight')}</span><div className="tiprow"><h1>{t('tightShort', { a: m(shortBy(p)) })}</h1><Tip>{t('tightWhy', { b: m(p.bills.reduce((s, x) => s + (x.wait ? 0 : x.a), p.already)), i: m(p.income + (p.ins ?? []).reduce((s, x) => s + x.a, 0)) })}</Tip></div>
    <button className="pri wide" id="sortit" onClick={sort}>{t('sortIt')}</button><button className="text" id="moneyin" onClick={add}>{t('cameInBtn')}</button></section>
}
export const nextMonth = (p: Period) => dMonth(+p.start.slice(8) > 15 ? addDays(p.end, 20) : addDays(p.end, 1))
function Sort({ p, open, onClose }: { p: Period; open: boolean; onClose: () => void }) { return <Modal open={open} onClose={onClose} title={t('tight')}><SortForm p={p} done={onClose} /></Modal> }
function SortForm({ p, done }: { p: Period; done: () => void }) {
  const b = book(), m = (n: number) => money(n, b.cur), first = firstBill(p), list = p.bills.filter(x => x.id !== first?.id && !p.paid.includes(x.id)), [last, setLast] = useState('')
  const left = shortBy(p), who = list.find(x => x.id === last && x.wait) ?? list.find(x => x.wait)
  const flip = (id: string) => { setLast(id); const k = p.start; changeBook(d => { const q = d.periods[k], x = q?.bills.find(z => z.id === id); if (!x) return; if (x.wait) delete x.wait; else x.wait = true; q.tight = true }) }
  // The new day is the bill's own day, once this month is over.
  const msg = who && t('msgText', { a: m(who.a), d: dShort(nextOnDay(addDays(p.end, 1), who.due)) })
  return <><div aria-live="polite"><p className="big">{left > 0 ? t('toFind', { a: m(left) }) : t('fitsNow')}</p><p className="soft">{left > 0 ? t('couldWait') : t('fitsSub', { m: nextMonth(p) })}</p></div>
    <div className="panel sort">{first && <div><span>{first.n}<small>{t('payFirst')}</small></span><b dir="ltr">{m(first.a)}</b></div>}
      {list.map(x => <div key={x.id}><span>{x.n}<small>{m(x.a)}</small></span><button type="button" className={x.wait ? 'asked' : 'quiet'} aria-pressed={!!x.wait} onClick={() => flip(x.id)}>{t(x.wait ? 'willAsk' : 'askWait')}</button></div>)}</div>
    {msg && who && <section className="bubble"><b className="small soft">{t('msgFor', { who: who.n })}</b><p id="msg">{msg}</p><button className="quiet" onClick={() => copy(msg.replace(/[\u2066\u2067\u2069\u200e]/g, ''))}>{t('copyMsg')}</button></section>}
    <button className="pri wide" onClick={done}>{t('sortDone')}</button></>
}
/** Says no when an amount is more than there is, so the days never go below zero because of a deposit. */
export function canSpare(b: Book, p: Period | undefined, a: number) {
  if (!p || a <= Math.max(0, lasts(b, p, app().today).left) + .005) return true
  toast(t('notInHand')); return false
}
