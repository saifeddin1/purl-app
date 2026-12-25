import { useState } from 'react'
import { addDays, daysBetween, nextOnDay } from '../shared/dates'
import { bounds, heldFor, syncDays, current, free, num, setPayday, round, uid, type Bill, type Period, type Plan as P } from '../shared/logic'
import { oweFor, promised, shortBy } from '../shared/lasting'
import { app, book, changeBook, profile, toast } from './store'
import { dMonth, dShort, money, t } from './i18n'
import { CurrencyPick } from './ui'

type Row = { id: string; n: string; a: string; due: string; wait?: boolean; once?: boolean }
/** Next month's bills: the usual ones, and the ones that waited, which come over once. */
const carried = (p?: Period): Bill[] => (p ? [...p.bills.filter(x => !x.once).map(({ wait: _, ...x }) => x), ...p.bills.filter(x => x.wait).map(({ wait: _, ...x }) => ({ ...x, id: uid(), n: `${x.n} (${dMonth(p.start)})`.slice(0, 40), once: true }))] : [])

/** Month plan: used to start a month and to edit the one that is open. */
export function PlanForm({ done, startKey }: { done?: () => void; startKey?: string }) {
  const b = book(), today = app().today, own = startKey ? b.periods[startKey] : current(b, today)
  const src: P | undefined = own ?? Object.values(b.periods).sort((x, y) => (x.start < y.start ? 1 : -1))[0]
  const [inc, setInc] = useState(src?.income ? String(src.income) : ''), [cur, setCur] = useState(b.cur), freed = own ? 0 : round((b.freed ?? []).reduce((s, x) => s + x.a, 0)), [save, setSave] = useState(() => { const n = round((src?.save ?? 0) + freed); return n ? String(n) : '' })
  const [already, setAlready] = useState(own?.already ? String(own.already) : ''), [pay, setPay] = useState(String(b.payday))
  const [bills, setBills] = useState(() => { const l = (own ? own.bills : carried(src as Period | undefined)).map(x => ({ ...x, a: String(x.a), due: String(x.due) })); return l.length ? l : [{ id: uid(), n: '', a: '', due: '1' } as Row] })
  const day = Math.min(28, Math.max(1, Math.round(+pay) || 1)), live = !own || (own.start <= today && today <= own.end)
  const span = own ? { start: own.start, end: live && day !== b.payday ? addDays(nextOnDay(today, day, true), -1) : own.end } : bounds({ ...b, payday: day }, today)
  const from = own?.from ?? today, plan: P = { income: num(inc), save: num(save), already: from > span.start ? num(already) : 0, bills: bills.filter(x => num(x.a)).map(x => ({ id: x.id, n: x.n.trim().slice(0, 40) || t('billName'), a: num(x.a), due: Math.min(28, Math.max(1, Math.round(+x.due) || 1)), ...(x.wait ? { wait: true } : {}), ...(x.once ? { once: true } : {}) })) }
  // Bills bigger than the income don't block the plan: they make it a tight month. No income at all is fine too.
  const over = plan.income > 0 ? shortBy({ ...plan, ins: own?.ins }) : 0, tight = over > 0 || (!!own?.tight && plan.bills.some(x => x.wait)), debts = profile().debts ?? [], owe = own ? own.owe : tight ? undefined : oweFor(debts)
  const F = round(free({ ...plan, owe, tight }) + (own?.ins ?? []).reduce((s, x) => s + x.a, 0)), n = daysBetween(from, span.end) + 1, ok = !plan.income || tight || F > 0, held = heldFor(b, { from, end: span.end }), kept = own || tight ? 0 : promised(debts)
  const edit = (i: number, k: 'n' | 'a' | 'due', v: string) => setBills(bills.map((x, j) => (j === i ? { ...x, [k]: v } : x)))
  return <form className="form" onSubmit={e => {
    e.preventDefault(); if (!ok) return
    changeBook(d => {
      d.cur = cur
      if (own) { if (live && day !== d.payday) setPayday(d, day, today); const p = d.periods[own.start]; if (p) { Object.assign(p, plan); if (tight) p.tight = true; else delete p.tight } }
      else { d.payday = day; delete d.freed; d.periods[span.start] ??= { ...plan, ...(tight ? { tight } : {}), ...(owe && Object.keys(owe).length ? { owe } : {}), start: span.start, end: span.end, from, sp: [], done: [], mend: [], paid: [], pics: {} } }
      syncDays(d)
    })
    toast(t('planSaved')); done?.(); if (!own) scrollTo({ top: 0 })
  }}>
    <label>{t('income')}<input id="inc" inputMode="decimal" placeholder="0" value={inc} onChange={e => setInc(e.target.value)} /><small>{t('incomeHint')}</small></label>
    <fieldset><legend>{t('currency')}</legend><CurrencyPick value={cur} pick={setCur} /></fieldset>
    {live && <label>{t('paydayQ')}<input id="payday" inputMode="numeric" value={pay} onChange={e => setPay(e.target.value)} /><small>{t('paydayHint')} {t('monthRange', { a: dShort(span.start), b: dShort(span.end) })}</small></label>}
    <fieldset><legend>{t('billsQ')}</legend>
      <div className="bill heads" aria-hidden="true"><span>{t('billName')}</span><span>{t('amount')}</span><span>{t('dueDay')}</span><span /></div>
      {bills.map((x, i) => <div className="bill" key={x.id}><input aria-label={t('billName')} value={x.n} maxLength={40} onChange={e => edit(i, 'n', e.target.value)} /><input aria-label={t('amount')} inputMode="decimal" placeholder="0" value={x.a} onChange={e => edit(i, 'a', e.target.value)} /><input aria-label={t('dueDay')} inputMode="numeric" value={x.due} onChange={e => edit(i, 'due', e.target.value)} /><button type="button" className="icon" aria-label={t('remove')} onClick={() => setBills(bills.filter((_, j) => j !== i))}>×</button></div>)}
      <button type="button" className="line" onClick={() => setBills([...bills, { id: uid(), n: '', a: '', due: '1' }])}>{t('addBill')}</button></fieldset>
    <label>{t('save')}<input id="save" inputMode="decimal" placeholder="0" value={save} onChange={e => setSave(e.target.value)} />{freed > 0 && <small>{t('freedPlan', { a: money(freed, cur) })}</small>}</label>
    {from > span.start && <label>{t('already')}<input id="already" inputMode="decimal" placeholder="0" value={already} onChange={e => setAlready(e.target.value)} /></label>}
    <p id="leaves" aria-live="polite">{!plan.income ? t(plan.bills.length ? 'noWoolHint' : 'enterIncome') : tight ? (over > 0 ? t('tightPlan', { a: money(over, cur) }) : t('fitsNow')) : F <= 0 ? t('tooMuch', { x: money(-F, cur) }) : t('leaves', { f: money(F, cur), d: money(Math.max(0, F - held) / n, cur), n }) + (held > 0 ? ' ' + t('bigTake', { h: money(held, cur) }) : '') + (kept > 0 ? ' ' + t('owePlan', { a: money(kept, cur) }) : '')}</p>
    <div className="row"><button className="pri" id="go" disabled={!ok}>{own ? t('savePlan') : t('castOn')}</button>{done && <button type="button" className="line" onClick={done}>{t('cancel')}</button>}</div>
  </form>
}
