import { useState } from 'react'
import { COL, type Period, type Spend } from '../shared/logic'
import { changeBook, toast } from './store'
import { dLong, dShort, n2, t } from './i18n'
import { RowMenu } from './ui'
import { visit } from './route'

export const newestFirst = (p: Period) => [...p.sp].sort((x, y) => (x.d === y.d ? (y.id > x.id ? 1 : -1) : y.d > x.d ? 1 : -1))
/** Editing happens on Today, in the same boxes a purchase is typed into. */
export const editSpend = (i: Spend) => visit(`/today?d=${i.d}&edit=${i.id}`)
export function removeSpend(key: string, i: Spend) {
  changeBook(d => { const q = d.periods[key]; if (q) q.sp = q.sp.filter(z => z.id !== i.id) })
  toast(t('tRemoved'), () => changeBook(d => { d.periods[key]?.sp.push(i) }))
}

export function SpendRow({ p, i, date, onEdit = editSpend, onRemove }: { p: Period; i: Spend; date?: boolean; onEdit?: (i: Spend) => void; onRemove?: (i: Spend) => void }) {
  const name = i.n || t(i.c)
  return <li className="it"><button type="button" className="open" onClick={() => onEdit(i)}><i style={{ background: COL[i.c] }} /><span>{name}{(date || i.n) && <small>{date ? dShort(i.d) : t(i.c)}</small>}</span><b dir="ltr">{n2(i.a)}</b></button>
    <RowMenu title={name} acts={[{ label: t('edit'), run: () => onEdit(i) }, { label: t('remove'), run: () => (onRemove ? onRemove(i) : removeSpend(p.start, i)), danger: true }]} /></li>
}
/** Every purchase of a month, under the day it was made. */
export function ByDay({ p }: { p: Period }) {
  const days = [...new Set(newestFirst(p).map(i => i.d))], [all, setAll] = useState(false)
  if (!days.length) return <a className="btn line" href="/today">{t('logIt')}</a>
  return <>{(all ? days : days.slice(0, 5)).map(d => { const l = newestFirst(p).filter(i => i.d === d); return <div key={d}><h3 className="dayhead"><span>{dLong(d)}</span><span dir="ltr">{n2(l.reduce((a, i) => a + i.a, 0))}</span></h3><ul className="rows">{l.map(i => <SpendRow key={i.id} p={p} i={i} />)}</ul></div> })}{!all && days.length > 5 && <button className="text" onClick={() => setAll(true)}>{t('showMore')}</button>}</>
}
