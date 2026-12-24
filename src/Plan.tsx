import { useState } from 'react'
import { addDays, daysBetween, nextOnDay } from '../shared/dates'
import { bounds, heldFor, syncDays, current, free, num, setPayday, uid, type Plan as P } from '../shared/logic'
import { app, book, changeBook, toast } from './store'
import { dShort, money, t } from './i18n'

export const CURS = ['TND', 'EUR', 'USD', 'SAR', 'GBP', 'AED', 'MAD', 'DZD', 'EGP', 'CAD', 'CHF']
/** Month plan: used to start a month and to edit the one that is open. */
export function PlanForm({ done, startKey }: { done?: () => void; startKey?: string }) {
  const b = book(), today = app().today, own = startKey ? b.periods[startKey] : current(b, today)
  const src: P | undefined = own ?? Object.values(b.periods).sort((x, y) => (x.start < y.start ? 1 : -1))[0]
  const [inc, setInc] = useState(src?.income ? String(src.income) : ''), [cur, setCur] = useState(b.cur), [save, setSave] = useState(src?.save ? String(src.save) : '')
  const [already, setAlready] = useState(own?.already ? String(own.already) : ''), [pay, setPay] = useState(String(b.payday))
  const [bills, setBills] = useState(() => { const l = (src?.bills ?? []).map(x => ({ id: x.id, n: x.n, a: String(x.a), due: String(x.due) })); return l.length ? l : [{ id: uid(), n: '', a: '', due: '1' }] })
  const day = Math.min(28, Math.max(1, Math.round(+pay) || 1)), live = !own || (own.start <= today && today <= own.end)
  const span = own ? { start: own.start, end: live && day !== b.payday ? addDays(nextOnDay(today, day, true), -1) : own.end } : bounds({ ...b, payday: day }, today)
  const from = own?.from ?? today, plan: P = { income: num(inc), save: num(save), already: from > span.start ? num(already) : 0, bills: bills.filter(x => num(x.a)).map(x => ({ id: x.id, n: x.n.trim().slice(0, 40) || t('billName'), a: num(x.a), due: Math.min(28, Math.max(1, Math.round(+x.due) || 1)) })) }
  const F = free(plan), n = daysBetween(from, span.end) + 1, ok = plan.income > 0 && F > 0, held = heldFor(b, { from, end: span.end })
  const edit = (i: number, k: 'n' | 'a' | 'due', v: string) => setBills(bills.map((x, j) => (j === i ? { ...x, [k]: v } : x)))
  return <form className="form" onSubmit={e => {
    e.preventDefault(); if (!ok) return
    changeBook(d => {
      d.cur = cur
      if (own) { if (live && day !== d.payday) setPayday(d, day, today); const p = d.periods[own.start]; if (p) Object.assign(p, plan) }
      else { d.payday = day; d.periods[span.start] ??= { ...plan, start: span.start, end: span.end, from, sp: [], done: [], mend: [], paid: [], pics: {} } }
      syncDays(d)
    })
    toast(t('planSaved')); done?.(); if (!own) scrollTo({ top: 0 })
  }}>
    <div className="two"><label>{t('income')}<input id="inc" inputMode="decimal" placeholder="0" value={inc} onChange={e => setInc(e.target.value)} /></label>
      <label>{t('currency')}<select id="cur" value={cur} onChange={e => setCur(e.target.value)}>{[...new Set([...CURS, cur])].map(c => <option key={c}>{c}</option>)}</select></label></div>
    {live && <label>{t('paydayQ')}<input id="payday" inputMode="numeric" value={pay} onChange={e => setPay(e.target.value)} /><small>{t('paydayHint')} {t('monthRange', { a: dShort(span.start), b: dShort(span.end) })}</small></label>}
    <fieldset><legend>{t('billsQ')}</legend>
      <div className="bill heads" aria-hidden="true"><span>{t('billName')}</span><span>{t('amount')}</span><span>{t('dueDay')}</span><span /></div>
      {bills.map((x, i) => <div className="bill" key={x.id}><input aria-label={t('billName')} value={x.n} maxLength={40} onChange={e => edit(i, 'n', e.target.value)} /><input aria-label={t('amount')} inputMode="decimal" placeholder="0" value={x.a} onChange={e => edit(i, 'a', e.target.value)} /><input aria-label={t('dueDay')} inputMode="numeric" value={x.due} onChange={e => edit(i, 'due', e.target.value)} /><button type="button" className="icon" aria-label={t('remove')} onClick={() => setBills(bills.filter((_, j) => j !== i))}>×</button></div>)}
      <button type="button" className="line" onClick={() => setBills([...bills, { id: uid(), n: '', a: '', due: '1' }])}>{t('addBill')}</button></fieldset>
    <label>{t('save')}<input id="save" inputMode="decimal" placeholder="0" value={save} onChange={e => setSave(e.target.value)} /></label>
    {from > span.start && <label>{t('already')}<input id="already" inputMode="decimal" placeholder="0" value={already} onChange={e => setAlready(e.target.value)} /></label>}
    <p id="leaves" aria-live="polite">{!plan.income ? t('enterIncome') : F <= 0 ? t('tooMuch', { x: money(-F, cur) }) : t('leaves', { f: money(F, cur), d: money(Math.max(0, F - held) / n, cur), n }) + (held > 0 ? ' ' + t('bigTake', { h: money(held, cur) }) : '')}</p>
    <div className="row"><button className="pri" id="go" disabled={!ok}>{own ? t('savePlan') : t('castOn')}</button>{done && <button type="button" className="line" onClick={done}>{t('cancel')}</button>}</div>
  </form>
}
