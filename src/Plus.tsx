import { useState } from 'react'
import { PLANS, FOREVER, hasPlus, priceIn, type Plan } from '../shared/plus'
import { api, book, me, refresh, toast, useApp } from './store'
import { dShort, errText, money, t } from './i18n'
import { Modal, Seg, Tip } from './ui'

export const PLUS_FEATURES = ['f_cats', 'f_insights', 'f_goals', 'f_pdf', 'f_books', 'f_whatif']
/** A plan's price in the given currency, as words: "6.9 TND a month". */
export const priceText = (plan: Plan, currency: string) => { const { cur, p } = priceIn(currency); return t('pr_' + plan, { a: money(p[plan], cur) }) }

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
