import { useState } from 'react'
import { addDays } from '../shared/dates'
import { billsOf, round, sorted, type Period } from '../shared/logic'
import { oweLeft, partsOf } from '../shared/lasting'
import { hasPlus } from '../shared/plus'
import { book, info, me, profile, useApp } from './store'
import { dMonth, dShort, money, t } from './i18n'
import { Seg } from './ui'
import { UpgradeButton } from './Plus'
import { wool } from './wools'

type Span = 'month' | 'three' | 'year'
const LEFT = 'left:'
/** Plus: a plain report for a month, three months or the last year, made to be saved as a PDF from the print window. */
export function Report() {
  const s = useApp(), b = book(), [span, setSpan] = useState<Span>('month'), m = (n: number) => money(n, b.cur)
  if (!hasPlus(me().plus, s.today)) return <div className="page"><h1>{t('report')}</h1><section className="panel"><div className="row tiprow"><p className="soft">{t('reportPlus')}</p><UpgradeButton /></div></section></div>
  const all = sorted(b).filter(q => q.from <= s.today), n = span === 'month' ? 1 : span === 'three' ? 3 : 12, l: Period[] = all.slice(0, n).reverse()
  if (!l.length) return null
  const upto = (p: Period) => p.sp.filter(x => x.d <= s.today), spent = round(l.reduce((a, p) => a + upto(p).reduce((z, x) => z + x.a, 0), 0))
  const income = round(l.reduce((a, p) => a + p.income + (p.ins ?? []).filter(i => !i.id.startsWith(LEFT)).reduce((z, i) => z + i.a, 0), 0))
  const bills = round(l.reduce((a, p) => a + billsOf(p) + p.already, 0)), saved = round(l.reduce((a, p) => a + (p.tight ? 0 : p.save), 0)), out = round(spent + bills)
  const by = new Map<string, { name: string; color: string; a: number }>()
  for (const p of l) for (const x of upto(p)) { const w = wool(x), g = by.get(w.key) ?? { ...w, a: 0 }; g.a = round(g.a + x.a); by.set(w.key, g) }
  const rows = [...by.values()].sort((x, y) => y.a - x.a), top = Math.max(1, ...rows.map(r => r.a))
  const name = (p: Period) => dMonth(+p.start.slice(8) > 15 ? p.end : p.start), end = l.at(-1)!.end < s.today ? l.at(-1)!.end : s.today
  const debts = (profile().debts ?? []).filter(d => oweLeft(d) > 0)
  return <div className="page report">
    <div className="row between noprint"><Seg label={t('report')} value={span} options={[['month', t('r_month')], ['three', t('r_three')], ['year', t('r_year')]]} pick={setSpan} /><button className="pri" id="print" onClick={() => print()}>{t('savePdf')}</button></div>
    <header className="rhead"><h1>{t('report')}</h1><p>{info().name}, {dShort(l[0].from)} {l[0].from.slice(0, 4)} – {dShort(end)} {end.slice(0, 4)}</p></header>
    <section><h2>{t('r_summary')}</h2><dl className="sums">
      <div><dt>{t('moneyInL')}</dt><dd dir="ltr">{m(income)}</dd></div><div><dt>{t('r_bills')}</dt><dd dir="ltr">{m(bills)}</dd></div><div><dt>{t('r_spent')}</dt><dd dir="ltr">{m(spent)}</dd></div>
      <div><dt>{t('moneyOutL')}</dt><dd dir="ltr">{m(out)}</dd></div><div><dt>{t('savedL')}</dt><dd dir="ltr">{m(saved)}</dd></div>{income > 0 && <div><dt>{t('r_rate')}</dt><dd>{Math.round(saved / income * 100)}%</dd></div>}</dl></section>
    {rows.length > 0 && <section><h2>{t('where')}</h2>{rows.map(r => <div className="bar" key={r.name}><span>{r.name}</span><span><i style={{ width: r.a / top * 100 + '%', background: r.color }} /></span><b dir="ltr">{m(r.a)}</b></div>)}</section>}
    {l.length > 1 && <section><h2>{t('byMonth')}</h2><table><thead><tr><th>{t('month')}</th><th className="r">{t('moneyInL')}</th><th className="r">{t('r_spent')}</th><th className="r">{t('r_bills')}</th></tr></thead>
      <tbody>{l.map(p => <tr key={p.start}><td>{name(p)}</td><td className="r" dir="ltr">{m(p.income)}</td><td className="r" dir="ltr">{m(round(upto(p).reduce((z, x) => z + x.a, 0)))}</td><td className="r" dir="ltr">{m(billsOf(p))}</td></tr>)}</tbody></table></section>}
    {l.length === 1 && <section><h2>{t('r_days')}</h2><table><tbody>{Array.from({ length: Math.min(31, Math.round((Date.parse(end) - Date.parse(l[0].from)) / 864e5) + 1) }, (_, i) => addDays(l[0].from, i)).map(d => { const a = round(upto(l[0]).filter(x => x.d === d).reduce((z, x) => z + x.a, 0)); return <tr key={d}><td>{dShort(d)}</td><td className="r" dir="ltr">{a ? m(a) : '–'}</td></tr> })}</tbody></table></section>}
    {l.at(-1)!.bills.length > 0 && <section><h2>{t('billsTab')}</h2><table><tbody>{l.at(-1)!.bills.map(x => <tr key={x.id}><td>{x.n}</td><td>{l.at(-1)!.paid.includes(x.id) ? t('paid') : ''}</td><td className="r" dir="ltr">{m(x.a)}</td></tr>)}</tbody></table></section>}
    {debts.length > 0 && <section><h2>{t('owe')}</h2><table><tbody>{debts.map(d => <tr key={d.id}><td>{d.n}</td><td className="r" dir="ltr">{m(oweLeft(d))}</td></tr>)}</tbody></table></section>}
    {b.goals.length > 0 && <section><h2>{t('goals')}</h2><table><tbody>{b.goals.map(g => <tr key={g.id}><td>{g.who ? t('forWho', { w: g.who }) : g.n}</td><td className="r">{t('saved', { a: m(partsOf(g).have), b: m(g.target) })}</td></tr>)}</tbody></table></section>}
    <p className="soft small">{t('madeWith')}</p>
  </div>
}
