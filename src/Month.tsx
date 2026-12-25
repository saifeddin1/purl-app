import { useEffect, useState, type ReactNode } from 'react'
import { COL, afford, billDate, calc, current, dueSoon, num, sorted, story, type Period, uid } from '../shared/logic'
import { app, book, bookId, changeBook, toast, useApp } from './store'
import { comma, dMonthYear, dShort, money, n2, sym, t } from './i18n'
import { Modal, RowMenu, Seg, Tip, Title } from './ui'
import { Owe } from './Owe'
import { nextMonth, removeIn } from './Lasting'
import { BigDays, PullOut, Worth } from './Extras'
import { ByDay } from './purchases'
import { PlanForm } from './Plan'
import { Ask, type AskProps } from './Ask'
import { isLeft } from '../shared/lasting'
import { onRoute, visit } from './route'

type View = 'spending' | 'bills' | 'owe' | 'insights'
const VIEWS: View[] = ['spending', 'bills', 'owe', 'insights']
const fromUrl = () => { const q = new URLSearchParams(location.search), v = q.get('v') as View; return { v: VIEWS.includes(v) ? v : 'spending' as View, m: q.get('m') } }
export function Month() {
  const s = useApp(), b = book(), cur = current(b, s.today), [at, setAt] = useState(fromUrl), [pull, setPull] = useState(false), [plan, setPlan] = useState(false)
  // The Month tab can be tapped while already here, and back and forward move between views.
  useEffect(() => onRoute(() => setAt(fromUrl())), [])
  if (!cur) return <div className="page"><h1>{t('planTitle')}</h1><section className="panel"><PlanForm key={bookId()} /></section></div>
  const list = sorted(b).filter(q => q.start <= s.today).reverse(), p = (at.m && b.periods[at.m]) || cur, i = list.findIndex(q => q.start === p.start)
  const go = (v: View, m: string) => { setAt({ v, m }); visit(`/month?v=${v}${m === cur.start ? '' : '&m=' + m}`, true) }
  const C = calc(p, s.today), live = p.start === cur.start, spent = p.sp.reduce((a, x) => a + x.a, 0), cats = story(p, s.today).cats, m = (n: number) => money(n, b.cur)
  return <div className="page">
    <div className="row between nowrap">
      <div><h1>{dMonthYear(+p.start.slice(8) > 15 ? p.end : p.start)}</h1>{!p.start.endsWith('-01') && <p className="soft small">{dShort(p.start)} – {dShort(p.end)}</p>}</div>
      <div className="row nowrap"><button className="icon" aria-label={t('prevMonth')} disabled={i <= 0} onClick={() => go(at.v, list[i - 1].start)}>‹</button><button className="icon" aria-label={t('nextMonth')} disabled={i >= list.length - 1} onClick={() => go(at.v, list[i + 1].start)}>›</button></div>
    </div>
    <section className="hero-card deep">
      <dl className="totals"><div><dt>{t('spentSoFar')}</dt><dd dir="ltr">{m(spent)}</dd></div><div><dt>{t('leftLabel')}</dt><dd dir="ltr">{m(C.left)}</dd></div></dl>
    </section>
    <Seg label={t('month')} value={at.v} options={[['spending', t('spending')], ['bills', t('billsTab')], ['owe', t('owe')], ['insights', t('insights')]]} pick={v => go(v, p.start)} />
    {at.v === 'spending' && <>{live && <Afford />}<section className="panel" id="every"><h2>{t('every')}</h2><ByDay p={p} key={p.start} /></section>{!!p.ins?.length && <CameIn p={p} />}</>}
    {at.v === 'owe' && <Owe p={cur} />}
    {at.v === 'bills' && <><Bills p={p} edit={<button className="text" id="editplan" onClick={() => setPlan(true)}>{t('editPlan')}</button>} />{live && <BigDays p={cur} />}</>}
    {at.v === 'insights' && <>
      <section className="panel"><h2>{t('where')}</h2>{cats.map(c => <div className="bar" key={c.c}><span>{t(c.c)}</span><span><i style={{ width: c.a / cats[0].a * 100 + '%', background: COL[c.c] }} /></span><b dir="ltr">{m(c.a)}</b></div>)}{!p.sp.length ? <a className="btn line" href="/today">{t('logIt')}</a> : <button className="line" id="pull" onClick={() => setPull(true)}>{t('pull')}</button>}</section>
      <Worth /></>}
    <PullOut p={p} open={pull} onClose={() => setPull(false)} />
    <Modal open={plan} onClose={() => setPlan(false)} title={t('editPlan')}>{plan && <PlanForm startKey={p.start} done={() => setPlan(false)} />}</Modal>
  </div>
}

/** Money that came in, with a way to take a mistake back. */
function CameIn({ p }: { p: Period }) {
  const b = book(), k = p.start, l = p.ins!.filter(i => i.a > 0).reverse(), [ask, setAsk] = useState<AskProps | null>(null); if (!l.length) return null
  // A corrected amount is the person's own number, so it no longer follows last month.
  const fix = (i: { id: string; d: string }) => setAsk({ title: t('changeAmt'), button: t('saveBtn'), go: a => { const id = uid(); changeBook(d => { const z = d.periods[k]; z.ins = z.ins?.map(x => (x.id === i.id ? { id, d: i.d, a } : x)) }) } })
  return <section className="panel" id="camein"><h2>{t('cameIn')}</h2><ul className="rows">{l.map(i => <li className="it" key={i.id}><i style={{ background: '#f0a93a' }} /><span>{isLeft(i.id) ? t('fromLast') : dShort(i.d)}</span><b dir="ltr">{money(i.a, b.cur)}</b>
    <RowMenu title={money(i.a, b.cur)} acts={[{ label: t('changeAmt'), run: () => fix(i) }, { label: t('remove'), danger: true, run: () => { removeIn(k, i.id); toast(t('tTaken', { a: money(i.a, b.cur) }), () => changeBook(d => { (d.periods[k].ins ??= []).push(i) })) } }]} /></li>)}</ul><Ask ask={ask} onClose={() => setAsk(null)} /></section>
}

// ---------- bills ----------
export function billReminders() {
  const s = app(); if (!s.user || !('Notification' in window) || Notification.permission !== 'granted') return
  const p = current(book(), s.today), due = p ? dueSoon(p, s.today) : []; if (!due.length) return
  try { const k = 'purl-bills-' + bookId(); if (localStorage.getItem(k) === s.today) return; localStorage.setItem(k, s.today) } catch { return }
  try { new Notification('Purl: ' + t('billsDue'), { body: due.map(x => [x.n, money(x.a, book().cur), dShort(x.on)].join(comma())).join('\n'), icon: '/icon-192.png' }) } catch { /* Android needs a service worker for this */ navigator.serviceWorker?.ready.then(r => r.showNotification('Purl: ' + t('billsDue'), { body: due.map(x => x.n).join(', '), icon: '/icon-192.png' })) }
}
function Bills({ p, edit }: { p: Period; edit: ReactNode }) {
  const s = useApp(), b = book(), soon = dueSoon(p, s.today), [perm, setPerm] = useState('Notification' in window ? Notification.permission : 'denied')
  const when = (n: number) => (n < 0 ? t('dueLate') : n === 0 ? t('dueToday') : n === 1 ? t('dueTomorrow') : t('dueIn', { n }))
  const pay = (id: string) => { const k = p.start, on = p.paid.includes(id); changeBook(d => { const q = d.periods[k]; q.paid = on ? q.paid.filter(x => x !== id) : [...q.paid, id] }); if (!on) toast(t('paidOk')) }
  const head = <div className="row between nowrap"><h2>{p.bills.length && soon.length ? t('billsDue') : t('allBills')}</h2>{edit}</div>
  if (!p.bills.length) return <section id="bills" className="panel">{head}</section>
  return <section id="bills" className="panel">{head}
    {p.bills.map(x => ({ ...x, on: billDate(p, x) })).sort((x, y) => (x.on < y.on ? -1 : 1)).map(x => { const w = soon.find(z => z.id === x.id), paid = p.paid.includes(x.id); return x.wait ? <div className="check" key={x.id}><span className="soft">{x.n}<small>{t('billWaits', { m: nextMonth(p) })}</small></span><b className="soft" dir="ltr">{money(x.a, b.cur)}</b></div> : <label className="check" key={x.id}><input type="checkbox" checked={paid} onChange={() => pay(x.id)} aria-label={`${t('paid')}: ${x.n}`} /><span className={paid ? 'struck' : ''}>{x.n}<small className={w && w.days <= 0 ? 'late' : ''}>{dShort(x.on)}{w && !paid ? comma() + when(w.days) : ''}</small></span><b dir="ltr">{money(x.a, b.cur)}</b></label> })}
    {perm !== 'granted' && <div className="tiprow"><button className="line" onClick={async () => { const r = 'Notification' in window ? await Notification.requestPermission() : 'denied'; setPerm(r); if (r === 'granted') billReminders(); else toast(t('notifyNo')) }}>{t('notify')}</button><Tip>{t('notifyHint')}</Tip></div>}</section>
}

// ---------- can I afford it ----------
function Afford() {
  const s = useApp(), b = book(), p = current(b, s.today)!, [v, setV] = useState(''), [d, setD] = useState(s.today), a = num(v), m = (n: number) => money(n, b.cur)
  const day = d >= s.today && d <= p.end ? d : s.today, r = a ? afford(p, s.today, a, day) : null
  useEffect(() => setD(s.today), [s.today])
  return <section id="afford" className="panel"><Title tip={t('affordHint')}>{t('afford')}</Title>
    <div className="log"><label>{t('amount')} ({sym(b.cur)})<input id="aff" inputMode="decimal" placeholder={n2(0)} value={v} onChange={e => setV(e.target.value)} /></label><label>{t('onDay')}<input id="affd" type="date" min={s.today} max={p.end} value={day} onChange={e => setD(e.target.value)} /></label></div>
    {r && <div className={'verdict ' + r.kind} aria-live="polite"><p>{r.kind === 'yes' ? t('a_yes') : r.kind === 'no' ? t('a_no', { x: m(r.short) }) : t('a_' + r.kind, { a: m(r.before), b: m(r.after) })}</p>
      {(r.kind === 'no' || r.kind === 'hard') && <>{r.months > 0 && <p>{t('a_goal', { n: r.months })}</p>}<a className="btn line" href={`/goals?t=${a}`}>{t('makeGoal')}</a></>}</div>}</section>
}
