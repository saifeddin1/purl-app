import { useState } from 'react'
import { PLANS, FOREVER, hasPlus, priceIn, type Plan } from '../shared/plus'
import { api, book, changeBook, me, refresh, toast, useApp } from './store'
import { dShort, errText, money, t } from './i18n'
import { Modal, RowMenu, Seg, Tip } from './ui'
import { CATS, COL, uid, type Cat } from '../shared/logic'
import { MAX_WOOLS, PALETTE, liveWools } from './wools'

export const PLUS_FEATURES = ['f_cats', 'f_insights', 'f_goals', 'f_pdf', 'f_books', 'f_whatif']
/** A plan's price in the given currency, as words: "6.9 TND a month". */
export const priceText = (plan: Plan, currency: string) => { const { cur, p } = priceIn(currency); return t('pr_' + plan, { a: money(p[plan], cur) }) }

/** A button that opens the Plus sheet, for places where a Plus feature is offered. */
export function UpgradeButton() {
  const [open, setOpen] = useState(false)
  return <><button className="line" onClick={() => setOpen(true)}>{t('upgrade')}</button><Modal open={open} onClose={() => setOpen(false)} title="Purl Plus">{open && <Upgrade />}</Modal></>
}

/** The person's own categories. Removing one hides it, so past purchases keep their name and colour. */
export function MyWools() {
  const s = useApp(), on = hasPlus(me().plus, s.today), l = liveWools(), [n, setN] = useState(''), [base, setBase] = useState<Cat>('other'), [color, setColor] = useState(PALETTE[0]), [edit, setEdit] = useState<{ id: string; n: string } | null>(null)
  if (!on) return <div className="row tiprow"><p className="soft">{t('woolsPlus')}</p><UpgradeButton /></div>
  const add = () => { const w = { id: uid(), n: n.trim().slice(0, 24), color, base }; if (!w.n) return; changeBook(d => void (d.wools ??= []).push(w)); setN(''); setColor(PALETTE[(PALETTE.indexOf(color) + 1) % PALETTE.length]) }
  const off = (id: string) => { changeBook(d => { const w = d.wools?.find(x => x.id === id); if (w) w.off = true }); toast(t('woolOff'), () => changeBook(d => { const w = d.wools?.find(x => x.id === id); if (w) delete w.off })) }
  return <div className="mywools">
    {l.length > 0 && <ul className="rows">{l.map(w => <li className="it" key={w.id}><i style={{ background: w.color }} />{edit?.id === w.id ? <form className="inline" onSubmit={e => { e.preventDefault(); const v = edit.n.trim().slice(0, 24); if (v) changeBook(d => { const x = d.wools?.find(z => z.id === w.id); if (x) x.n = v }); setEdit(null) }}><input autoFocus aria-label={t('woolName')} value={edit.n} onChange={e => setEdit({ id: w.id, n: e.target.value })} /><button className="line">{t('saveBtn')}</button></form>
      : <span>{w.n}<small>{t('woolLike', { c: t(w.base) })}</small></span>}<RowMenu title={w.n} acts={[{ label: t('rename'), run: () => setEdit({ id: w.id, n: w.n }) }, { label: t('remove'), danger: true, run: () => off(w.id) }]} /></li>)}</ul>}
    {l.length < MAX_WOOLS && <form className="form" onSubmit={e => { e.preventDefault(); add() }}>
      <label>{t('woolName')}<input id="woolname" maxLength={24} autoComplete="off" placeholder={t('woolPh')} value={n} onChange={e => setN(e.target.value)} /></label>
      <fieldset><legend>{t('colour')}</legend><div className="row">{PALETTE.map(c => <button type="button" key={c} className="dot" style={{ background: c }} aria-label={c} aria-pressed={color === c} onClick={() => setColor(c)} />)}</div></fieldset>
      <fieldset><legend className="tiprow">{t('woolBase')}<Tip>{t('woolBaseHint')}</Tip></legend><div className="row">{CATS.map(c => <button type="button" key={c} className="chipc" aria-pressed={base === c} onClick={() => setBase(c)}><i style={{ background: COL[c] }} />{t(c)}</button>)}</div></fieldset>
      <div><button className="line" id="addwool" disabled={!n.trim()}>{t('addWool')}</button></div></form>}
  </div>
}

/** The Plus row in Settings: what you have, or a way to ask for it. */
export function PlusRow() {
  const s = useApp(), u = me(), on = hasPlus(u.plus, s.today), [open, setOpen] = useState(false)
  return <section className="panel prefs plusrow"><div className="pref"><span><b>Purl Plus</b><small className="soft">{on ? (u.plus === FOREVER ? t('plusLife') : t('plusUntil', { d: u.plus.slice(0, 4) === s.today.slice(0, 4) ? dShort(u.plus) : `${dShort(u.plus)} ${u.plus.slice(0, 4)}` })) : u.ask ? t('tAsked') : t('plusFree')}</small></span>
    {!on && <button className="line" id="upgrade" onClick={() => setOpen(true)}>{t('upgrade')}</button>}</div>
    <Modal open={open} onClose={() => setOpen(false)} title="Purl Plus">{open && <Upgrade />}</Modal></section>
}

function Upgrade() {
  const u = me(), cur = book().cur, [plan, setPlan] = useState<Plan>('year'), [busy, setBusy] = useState(false)
  const ask = (p: Plan | '') => { setBusy(true); api('POST', '/plus/ask', { plan: p }).then(refresh).then(() => toast(t(p ? 'tAsked' : 'tUnasked'))).catch(e => toast(errText(e))).finally(() => setBusy(false)) }
  return <div className="upgrade">
    <div className="tiprow"><h3>{t('plusAdds')}</h3><Tip>{t('plusSoon')}</Tip></div>
    <ul className="ticks">{PLUS_FEATURES.map(k => <li key={k}>{t(k)}</li>)}</ul>
    {u.ask ? <><p>{t('asked', { p: t('p_' + u.ask.plan), d: dShort(new Date(u.ask.at).toISOString().slice(0, 10)), e: u.email })}</p><button className="text" disabled={busy} onClick={() => ask('')}>{t('cancelAsk')}</button></>
      : <><Seg label="Purl Plus" value={plan} options={PLANS.map(p => [p, t('p_' + p)])} pick={setPlan} />
        <p className="big" id="price">{priceText(plan, cur)}</p>
        <button className="pri wide" id="askplus" disabled={busy} onClick={() => ask(plan)}>{t('askPlus')}</button>
        <p className="soft small">{t('askHow', { e: u.email })}</p></>}
  </div>
}
