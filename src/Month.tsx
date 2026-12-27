import { useEffect, useState, type ReactNode } from 'react'
import { CATS, COL, FIX, afford, billDate, calc, current, dueSoon, isFix, num, round, sorted, type Period, uid } from '../shared/logic'
import { app, book, bookId, canPlan, changeBook, me, plusShown, profile, toast, useApp } from './store'
import { comma, signed, dDow, dLong, dMon, dMonth, dMonthYear, dShort, money, n2, sym, t } from './i18n'
import { Modal, RowMenu, Seg, Split, Tip, Title } from './ui'
import { Owe } from './Owe'
import { nextMonth, removeIn } from './Lasting'
import { BigDays, PullOut, Worth } from './Extras'
import { ByDay, Search } from './purchases'
import { PlanForm } from './Plan'
import { Ask, type AskProps } from './Ask'
import { NO_CHANGE, comesBack, isLeft, leftByHand, markFix, monthSums, quarterTrend, vsLast, whatIf, yearView } from '../shared/lasting'
import { hasPlus } from '../shared/plus'
import { UpgradeButton } from './Plus'
import { liveWools, wool } from './wools'
import { addDays, monday, range, weekday } from '../shared/dates'
import { BeforeAfter, Columns, Heat, Lines, Ring } from './charts'
import { onRoute, visit } from './route'

type View = 'spending' | 'bills' | 'owe' | 'insights'
const VIEWS: View[] = ['spending', 'bills', 'owe', 'insights']
const fromUrl = () => { const q = new URLSearchParams(location.search), v = q.get('v') as View; return { v: VIEWS.includes(v) ? v : 'spending' as View, m: q.get('m') } }
export function Month() {
  const s = useApp(), b = book(), cur = current(b, s.today), [at, setAt] = useState(fromUrl), [pull, setPull] = useState(false), [plan, setPlan] = useState(false), [lim, setLim] = useState(false)
  // The Month tab can be tapped while already here, and back and forward move between views.
  useEffect(() => onRoute(() => setAt(fromUrl())), [])
  if (!cur) return <div className="page"><h1>{t('planTitle')}</h1><section className="panel"><PlanForm key={bookId()} /></section></div>
  const list = sorted(b).filter(q => q.start <= s.today).reverse(), p = (at.m && b.periods[at.m]) || cur, i = list.findIndex(q => q.start === p.start)
  const go = (v: View, m: string) => { setAt({ v, m }); visit(`/month?v=${v}${m === cur.start ? '' : '&m=' + m}`, true) }
  const C = calc(p, s.today), live = p.start === cur.start, spent = p.sp.reduce((a, x) => a + x.a, 0), m = (n: number) => money(n, b.cur)
  return <div className="page wide2">
    <div className="row between nowrap">
      <div><h1>{dMonthYear(monthDay(p))}</h1>{!p.start.endsWith('-01') && <p className="soft small">{dShort(p.start)} – {dShort(p.end)}</p>}</div>
      <div className="row nowrap"><button className="icon" aria-label={t('prevMonth')} disabled={i <= 0} onClick={() => go(at.v, list[i - 1].start)}>‹</button><button className="icon" aria-label={t('nextMonth')} disabled={i >= list.length - 1} onClick={() => go(at.v, list[i + 1].start)}>›</button></div>
    </div>
    <section className="hero-card deep">
      <dl className="totals"><div><dt>{t('spentSoFar')}</dt><dd dir="ltr">{m(spent)}</dd></div><div><dt>{t('leftLabel')}</dt><dd dir="ltr">{m(C.left)}</dd></div></dl>
    </section>
    <Seg label={t('month')} value={at.v} options={[['spending', t('spending')], ['bills', t('billsTab')], ['owe', t('owe')], ['insights', t('insights')]]} pick={v => go(v, p.start)} />
    {at.v === 'spending' && <Split stay a={<section className="panel" id="every"><h2>{t('every')}</h2>{Object.values(b.periods).some(q => q.sp.length) ? <Search><ByDay p={p} key={p.start} /></Search> : <ByDay p={p} key={p.start} />}</section>} b={<>{live && <Afford />}{!!p.ins?.length && <CameIn p={p} />}</>} />}
    {at.v === 'owe' && <Owe p={cur} />}
    {at.v === 'bills' && <Split even a={<Bills p={p} edit={canPlan() && <button className="text" id="editplan" onClick={() => setPlan(true)}>{t('editPlan')}</button>} />} b={live && <><BigDays p={cur} />{hasPlus(me().plus, s.today) && <WhatIf />}</>} />}
    {at.v === 'insights' && <>
      <Split even a={<><ByMonth p={p} list={list} />
      <section className="panel" id="where"><div className="row between nowrap"><Title tip={t('limitsHint')}>{t('where')}</Title><button className="text" id="limits" onClick={() => setLim(true)}>{t('limitsBtn')}</button></div>
        <Where p={p} />
        <div className="row">{!p.sp.length ? <a className="btn line" href="/today">{t('logIt')}</a> : <button className="line" id="pull" onClick={() => setPull(true)}>{t('pull')}</button>}{live && plusShown() && <a className="btn text" id="toreport" href="/report">{t('report')}</a>}</div></section></>} b={<><DayHeat p={p} /><Worth /></>} />
      {live && <LongView />}</>}
    <PullOut p={p} open={pull} onClose={() => setPull(false)} />
    <Modal open={lim} onClose={() => setLim(false)} title={t('limitsBtn')} tip={t('limitsHint')}>{lim && <Limits done={() => setLim(false)} />}</Modal>
    <Modal open={plan} onClose={() => setPlan(false)} title={t('editPlan')}>{plan && <PlanForm startKey={p.start} done={() => setPlan(false)} />}</Modal>
  </div>
}

/** This month's spending as it adds up, against the month before, then the last six months side by side. */
function ByMonth({ p, list }: { p: Period; list: Period[] }) {
  const s = useApp(), b = book(), m = (n: number) => money(n, b.cur), v = vsLast(b, p, s.today), x = monthSums(p, s.today)
  const months = list.filter(q => q.start <= p.start).slice(-6).map(q => ({ q, a: monthSums(q, s.today).spent }))
  const name = (q: Period) => dMonth(monthDay(q)), run = (q: Period) => { let a = 0; return range(q.from, q.end < s.today ? q.end : s.today).map(d => (a = round(a + q.sp.reduce((z, i) => z + (i.d === d ? i.a : 0), 0)))) }
  const line = !v ? null : Math.abs(v.diff) < Math.max(1, v.was * .03) ? t('vsSame') : t((v.diff < 0 ? 'vsLess' : 'vsMore') + (v.live ? '' : 'All'), { a: m(Math.abs(v.diff)) })
  const now = run(p), was = v ? run(v.prev) : [], n = Math.max(now.length, was.length)
  return <section className="panel" id="bymonth"><h2>{t('byMonth')}</h2>{line && <p>{line}</p>}
    {n > 1 && <Lines label={line ?? t('byMonth')} lines={[{ name: name(p), values: now, main: true }, ...(v ? [{ name: name(v.prev), values: was }] : [])]} ticks={[0, Math.floor((n - 1) / 2), n - 1].map(i => ({ i, t: String(i + 1) }))}
      tip={i => <><small>{t('dayN', { n: i + 1 })}</small>{i < now.length && <span>{name(p)} <b dir="ltr">{m(now[i])}</b></span>}{i < was.length && <span>{name(v!.prev)} <b dir="ltr">{m(was[i])}</b></span>}</>} />}
    {months.length > 1 && <Columns label={months.map(z => `${name(z.q)} ${m(z.a)}`).join(comma())} bars={months.map(({ q, a }) => ({ key: q.start, name: dMon(monthDay(q)), a, on: q.start === p.start }))} />}
    <dl className="sums"><div><dt>{t('moneyInL')}</dt><dd dir="ltr">{m(x.in)}</dd></div><div><dt>{t('moneyOutL')}</dt><dd dir="ltr">{m(x.out)}</dd></div>{x.saved > 0 && <div><dt>{t('savedL')}</dt><dd dir="ltr">{m(x.saved)}</dd></div>}</dl></section>
}
/** Plus: try changes to the plan and see the next twelve months, without touching the real one. */
function WhatIf() {
  const s = useApp(), b = book(), m = (n: number) => money(n, b.cur), [ch, setCh] = useState<Record<keyof typeof NO_CHANGE, string>>({ income: '', bills: '', spend: '', save: '', debt: '' }), [name, setName] = useState('')
  const c = Object.fromEntries(Object.entries(ch).map(([k, v]) => [k, Number(v.replace(',', '.')) || 0])) as unknown as typeof NO_CHANGE, debts = profile().debts ?? []
  const now = whatIf(b, debts, s.today, NO_CHANGE), then = whatIf(b, debts, s.today, c); if (!now || !then) return null
  const free = (x: NonNullable<typeof now>) => (x.debtFree === 0 ? t('wNoDebt') : x.debtFree === null ? t('wNotYet') : t('wMonths', { n: x.debtFree }))
  const field = (k: keyof typeof NO_CHANGE, label: string) => <label key={k}>{label}<input id={'wi-' + k} inputMode="decimal" placeholder="0" value={ch[k]} onChange={e => setCh({ ...ch, [k]: e.target.value.replace(/[^\d.,-]/g, '') })} /></label>
  return <section className="panel" id="whatif"><Title tip={t('whatIfHint', { a: m(now.spend) })}>{t('whatIf')}</Title>
    {(b.scenarios ?? []).length > 0 && <div className="row">{b.scenarios!.map(x => <span key={x.id} className="chip"><button onClick={() => setCh(Object.fromEntries(Object.entries(x.ch).map(([k, v]) => [k, v ? String(v) : ''])) as typeof ch)}>{x.n}</button><button className="pin" aria-label={`${t('remove')} ${x.n}`} onClick={() => changeBook(d => { d.scenarios = d.scenarios?.filter(z => z.id !== x.id) })}>×</button></span>)}</div>}
    <div className="two eq">{field('income', `${t('wIncome')} (${sym(b.cur)})`)}{field('bills', `${t('wBills')} (${sym(b.cur)})`)}{field('spend', t('wSpend'))}{field('save', `${t('wSave')} (${sym(b.cur)})`)}{debts.some(d => d.a > 0) && field('debt', `${t('wDebt')} (${sym(b.cur)})`)}</div>
    <table className="wt"><thead><tr><th /><th className="r">{t('wNow')}</th><th className="r">{t('wThen')}</th></tr></thead><tbody>
      <tr><td>{t('wSaved')}</td><td className="r" dir="ltr">{m(now.saved)}</td><td className="r" dir="ltr">{m(then.saved)}</td></tr>
      <tr><td>{t('wLeft')}</td><td className={'r' + (now.left < 0 ? ' hot' : '')} dir="ltr">{m(now.left)}</td><td className={'r' + (then.left < 0 ? ' hot' : '')} dir="ltr">{m(then.left)}</td></tr>
      {debts.some(d => d.a > 0) && <tr><td>{t('wFree')}</td><td className="r">{free(now)}</td><td className="r">{free(then)}</td></tr>}</tbody></table>
    <form className="row inline" onSubmit={e => { e.preventDefault(); const n = name.trim().slice(0, 30); if (!n) return; const x = { id: uid(), n, ch: c }; changeBook(d => void (d.scenarios ??= []).push(x)); setName(''); toast(t('wSavedT')) }}><input aria-label={t('wName')} placeholder={t('wName')} maxLength={30} value={name} onChange={e => setName(e.target.value)} /><button className="line" disabled={!name.trim()}>{t('saveBtn')}</button></form>
  </section>
}
/** Plus: three months against three, the last year, and purchases that keep coming back. */
function LongView() {
  const s = useApp(), b = book(), m = (n: number) => money(n, b.cur), [open, setOpen] = useState('')
  if (!plusShown()) return null
  if (!hasPlus(me().plus, s.today)) return <section className="panel" id="longview"><h2>{t('longView')}</h2><div className="row tiprow"><p className="soft">{t('longPlus')}</p><UpgradeButton /></div></section>
  const q = quarterTrend(b, s.today), y = yearView(b, s.today), back = comesBack(b, s.today), name = (k: string) => wool({ c: (CATS as readonly string[]).includes(k) ? k as never : 'other', k: (CATS as readonly string[]).includes(k) ? undefined : k })
  if (!q && !y && !back.length) return null
  return <section className="panel" id="longview"><h2>{t('longView')}</h2><Split even a={
    q && <><h3>{t('q3', { a: dShort(q.from), b: dShort(q.to) })}</h3><p>{Math.abs(q.now.all - q.was.all) < Math.max(10, q.was.all * .03) ? t('q3same', { a: m(q.now.all) }) : t(q.now.all < q.was.all ? 'q3less' : 'q3more', { a: m(q.now.all), d: m(Math.abs(round(q.now.all - q.was.all))) })}</p>
      {q.moves.length > 0 && <BeforeAfter before={t('chBefore')} now={t('chNow')} rows={q.moves.slice(0, 5).map(x => { const w = name(x.k); return { key: x.k, name: w.name, color: w.color, was: x.was, now: x.now, diff: signed(x.diff, b.cur) } })} />}</>} b={back.length > 0 && <><div className="tiprow"><h3>{t('comesBack')}</h3><Tip>{t('comesBackHint')}</Tip></div><ul className="rows">{back.slice(0, 5).map(x => { const w = wool(x); return <li key={x.n}><button type="button" className="open it" aria-expanded={open === x.n} onClick={() => setOpen(open === x.n ? '' : x.n)}><i style={{ background: w.color }} /><span>{x.n}<small>{t('inMonths', { n: x.months })}</small></span><b dir="ltr">{t('pr_month', { a: m(x.perMonth) })}</b></button>
      {open === x.n && <ul className="sub">{x.items.slice(0, 12).map((z, i) => <li key={i}><span>{dShort(z.d)}</span><b dir="ltr">{m(z.a)}</b></li>)}</ul>}</li> })}</ul></>} c={y && <><h3>{t('y12', { n: y.months })}</h3><p>{t('y12t', { a: m(y.all), b: m(y.avg), m: dMonth(monthDay(y.top.p)), c: m(y.top.a) })}</p>
      <Lines area label={t('y12', { n: y.months })} lines={[{ name: '', values: y.each.map(z => z.a), main: true }]} avg={{ v: y.avg, t: t('chAvg', { a: m(y.avg) }) }} ticks={[0, Math.floor((y.each.length - 1) / 2), y.each.length - 1].map(i => ({ i, t: dMon(monthDay(y.each[i].p)) }))} tip={i => <><small>{dMonthYear(monthDay(y.each[i].p))}</small><b dir="ltr">{m(y.each[i].a)}</b></>} /></>} /></section>
}
/** Which day stands for a month, whatever day it starts on. */
const monthDay = (q: Period) => (+q.start.slice(8) > 15 ? q.end : q.start)
/** Where the money went, as a ring. The rows name every part, with its limit if it has one. */
function Where({ p }: { p: Period }) {
  const b = book(), m = (n: number) => money(n, b.cur), [at, setAt] = useState<string | null>(null), l = byWool(p).filter(x => x.a > 0 || x.l), parts = l.filter(x => x.a > 0), total = round(parts.reduce((z, x) => z + x.a, 0))
  if (!l.length) return null
  return <div className="where1">{total > 0 && <Ring parts={parts} at={at} setAt={setAt} total={total} name={t('r_spent')} label={parts.map(x => `${x.name} ${m(x.a)}`).join(comma())} money={m} />}
    <ul>{l.map(x => <li key={x.key} className={at === x.key ? 'on' : ''} onPointerEnter={() => setAt(x.a > 0 ? x.key : null)} onPointerLeave={e => { if (e.pointerType === 'mouse') setAt(null) }}><i style={{ background: x.color }} /><span>{x.name}</span><b dir="ltr" className={x.l && x.a > x.l + .005 ? 'hot' : ''}>{x.l ? t('ofLimit', { a: m(x.a), b: m(x.l) }) : m(x.a)}</b></li>)}</ul></div>
}
/** Every day of the month, stronger where more was spent. */
function DayHeat({ p }: { p: Period }) {
  const s = useApp(), b = book(); if (!p.sp.length) return null
  const days = range(p.from, p.end).map(d => ({ d, a: round(p.sp.reduce((z, i) => z + (i.d === d ? i.a : 0), 0)), off: d > s.today })), mon = monday(p.from)
  return <section className="panel" id="heat"><h2>{t('r_days')}</h2><Heat days={days} lead={weekday(p.from)} heads={range(mon, addDays(mon, 6)).map(dDow)} label={t('r_days')} say={x => `${dLong(x.d)}${comma()}${money(x.a, b.cur)}`} /></section>
}
/** What each wool took this month, the person's own wools apart from the six, with any limit. */
function byWool(p: Period) {
  const b = book(), g = new Map<string, { key: string; name: string; color: string; a: number; l?: number }>()
  for (const c of CATS) g.set(c, { key: c, name: t(c), color: COL[c], a: 0 })
  for (const w of liveWools()) g.set(w.id, { key: w.id, name: w.n, color: w.color, a: 0 })
  for (const i of p.sp) { const w = wool(i), x = g.get(w.key) ?? { ...w, a: 0 }; x.a = round(x.a + i.a); g.set(w.key, x) }
  return [...g.values()].map(x => ({ ...x, l: b.limits?.[x.key] })).sort((x, y) => y.a - x.a)
}
/** Optional limits per wool. An empty field means no limit. */
function Limits({ done }: { done: () => void }) {
  const b = book(), keys: [string, string][] = [...CATS.map(c => [c, t(c)] as [string, string]), ...liveWools().map(w => [w.id, w.n] as [string, string])], [v, setV] = useState<Record<string, string>>(() => Object.fromEntries(keys.map(([k]) => [k, b.limits?.[k] ? String(b.limits[k]) : ''])))
  return <form className="form" onSubmit={e => { e.preventDefault(); const l: Record<string, number> = {}; for (const [k] of keys) { const a = round(num(v[k])); if (a > 0) l[k] = a } changeBook(d => { if (Object.keys(l).length) d.limits = l; else delete d.limits }); toast(t('tLimits')); done() }}>
    <div className="two eq">{keys.map(([k, n]) => <label key={k}>{n} ({sym(b.cur)})<input id={'lim-' + k} inputMode="decimal" placeholder={t('noLimit')} value={v[k]} onChange={e => setV({ ...v, [k]: e.target.value })} /></label>)}</div>
    <button className="pri wide">{t('saveBtn')}</button></form>
}

/** Money that came in and corrections, each with a way to take a mistake back. */
function CameIn({ p }: { p: Period }) {
  const b = book(), k = p.start, all = p.ins!.filter(i => i.a).reverse(), [ask, setAsk] = useState<AskProps | null>(null), [came, fixes] = [all.filter(i => !isFix(i.id)), all.filter(i => isFix(i.id))]
  // A corrected amount is the person's own number, so it no longer follows last month.
  const change = (i: In) => setAsk({ title: t('changeAmt'), button: t('saveBtn'), go: a => { const id = isLeft(i.id) ? leftByHand() : uid(); changeBook(d => { const z = d.periods[k]; z.ins = z.ins?.map(x => (x.id === i.id ? { id, d: i.d, a } : x)) }) } })
  const mark = (i: In, on: boolean) => { changeBook(d => markFix(d.periods[k], i.id, on)); toast(t(on ? 'tNotIncome' : 'tIsIncome'), () => changeBook(d => { d.periods[k].ins = d.periods[k].ins?.map(x => (x.id === (on ? FIX + i.id : i.id.slice(FIX.length)) ? i : x)) })) }
  const row = (i: In) => { const f = isFix(i.id), a = f ? signed(i.a, b.cur) : money(i.a, b.cur)
    return <li className="it" key={i.id}><i style={{ background: f ? 'var(--soft)' : '#f0a93a' }} /><span>{isLeft(i.id) ? t('fromLast') : dShort(i.d)}</span><b dir="ltr">{a}</b>
      <RowMenu title={a} acts={[...(f ? [] : [{ label: t('changeAmt'), run: () => change(i) }]), ...(isLeft(i.id) || i.a < 0 ? [] : [{ label: t(f ? 'isIncome' : 'notIncome'), run: () => mark(i, !f) }]), { label: t('remove'), danger: true, run: () => { removeIn(k, i.id); toast(t(f ? 'tFixGone' : 'tTaken', { a }), () => changeBook(d => { (d.periods[k].ins ??= []).push(i) })) } }]} /></li> }
  return <>{came.length > 0 && <section className="panel" id="camein"><h2>{t('cameIn')}</h2><ul className="rows">{came.map(row)}</ul></section>}
    {fixes.length > 0 && <section className="panel" id="fixes"><Title tip={t('fixHint')}>{t('fixes')}</Title><ul className="rows">{fixes.map(row)}</ul></section>}<Ask ask={ask} onClose={() => setAsk(null)} /></>
}
type In = NonNullable<Period['ins']>[number]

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
