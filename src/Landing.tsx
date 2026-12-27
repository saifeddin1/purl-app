import { useState } from 'react'
import { addDays } from '../shared/dates'
import { CATS, COL, calc, type Cat, type Period } from '../shared/logic'
import { set, useApp } from './store'
import { LANGS, lang, allCurrencies, money, setGuestLang, t } from './i18n'
import { sayExample } from '../shared/currency'
import { baseColor, cells, paintRow, paintScarf } from './knit'
import { CatArt } from './cat'
import { meow } from './meow'
import { Ball, Knit } from './ui'
import { PLANS, PRICES, priceIn } from '../shared/plus'
import { PLUS_FEATURES } from './Plus'

const LOOK = { base: 'navy', needle: 'wood', fringe: 'classic', bg: 'mist' }
const blank = (from: string, days: number, income: number): Period => ({ start: from, end: addDays(from, days - 1), from, income, bills: [], save: 0, already: 0, sp: [], done: [], mend: [], paid: [], pics: {} })

export function sample(today: string): Period {
  const from = addDays(today, -15), cats: Cat[] = ['food', 'cafe', 'move', 'home', 'fun', 'other'], p: Period = { ...blank(from, 28, 700), pics: { 0: 'butterfly', 1: 'house', 2: 'cat' } }
  for (let i = 0; i < 16; i++) { const d = addDays(from, i); p.done.push(d); if (i === 3 || i === 10) continue; p.sp.push({ id: 'a' + i, d, a: 7 + (i * 7) % 11, c: cats[(i * 5) % 6] }); if (i % 2) p.sp.push({ id: 'b' + i, d, a: 4 + (i * 3) % 6, c: cats[(i * 3 + 1) % 6] }) }
  p.sp.push({ id: 'z', d: addDays(from, 14), a: 44, c: 'fun' }); return p
}
/** One finished week with an overspent fourth day, before and after mending. */
function week(today: string, mended: boolean): Period {
  const p = blank(addDays(today, -6), 7, 210), sp: [number, Cat][] = [[12, 'food'], [18, 'move'], [9, 'cafe'], [70, 'fun'], [14, 'home'], [20, 'food'], [8, 'cafe']]
  sp.forEach(([a, c], i) => { const d = addDays(p.from, i); p.sp.push({ id: 'w' + i, d, a, c }); p.done.push(d) })
  if (mended) p.mend.push(addDays(p.from, 3))
  p.pics[0] = 'heart'; return p
}

const PRICE: Record<Cat, number> = { food: 8, cafe: 3, move: 5, home: 12, fun: 10, other: 4 }
function TryIt({ today }: { today: string }) {
  const [buys, setBuys] = useState<Cat[]>(['cafe']), from = addDays(today, -3)
  // Income is 30 a day; the three earlier days spent exactly their share.
  const p: Period = { ...blank(from, 7, 210), pics: { 0: 'heart' } }
  for (let i = 0; i < 3; i++) p.sp.push({ id: 'p' + i, d: addDays(from, i), a: 30, c: 'food' })
  buys.forEach((c, i) => p.sp.push({ id: 'b' + i, d: today, a: PRICE[c], c }))
  const x = calc(p, today).at[today], done = { ...p, done: [today] }, left = x.allow - x.spent
  return <div className="try" id="try">
    <p className="soft">{t(x.over ? 'overBy' : 'canSpend')}</p><p className={x.over ? 'num mid hot' : 'num mid'} aria-live="polite">{money(Math.abs(left), allCurrencies().def)}</p>
    <Knit deps={[buys, today]} label={t('l_tryRow')} draw={(cv, w) => paintRow(cv, w, p, x, LOOK, x.over ? null : cells(done, calc(done, today).at[today], baseColor(LOOK.base)))} />
    <p className="trysay">{t(x.over ? 'l_tryOver' : 'l_trySay')}</p>
    <div className="yarns">{CATS.map(c => <button key={c} data-try={c} disabled={x.over} onClick={() => setBuys([...buys, c])}><Ball c={COL[c]} /><span>{t(c)} <bdi>{PRICE[c]}</bdi></span></button>)}</div>
    <button className="text" id="tryagain" onClick={() => setBuys([])}>{t('l_tryAgain')}</button>
  </div>
}

/** Free and Plus side by side, priced in the site's main currency. */
function Pricing() {
  const def = allCurrencies().def, { cur, p } = priceIn(def), usd = PRICES.USD
  return <section className="band alt" id="pricing"><div className="in"><h2>{t('l_price')}</h2>
    <div className="prices">
      <div className="price"><h3>{t('l_free')}</h3><ul className="ticks">{[1, 2, 3, 4].map(i => <li key={i}>{t('ff_' + i)}</li>)}</ul></div>
      <div className="price plus"><h3>Purl Plus</h3><div className="plans">{PLANS.map(k => <p key={k}><span>{t('p_' + k)}</span><b>{t('pr_' + k, { a: money(p[k], cur) })}</b></p>)}</div>
        <p>{t('l_plusP')}</p><ul className="ticks">{PLUS_FEATURES.map(k => <li key={k}>{t(k)}</li>)}</ul>
        {cur === 'TND' && <p className="soft small">{t('l_abroad', { m: money(usd.month, 'USD'), y: money(usd.year, 'USD'), f: money(usd.founder, 'USD') })}</p>}</div>
    </div><p className="soft">{t('l_upLater')}</p></div></section>
}

const Start = () => <a className="btn pri cta" href="/signup">{t('l_cta')}</a>
export function Landing() {
  const s = useApp(), p = sample(s.today)
  return <div className="landing">
    <section className="band"><div className="in intro">
      <div className="pitch"><h1 className="hero">{t('tagline')}</h1><p className="lead">{t('l_sub')}</p>
        <div className="row"><Start /><button className="text" onClick={() => document.getElementById('how')?.scrollIntoView({ behavior: matchMedia('(prefers-reduced-motion:reduce)').matches ? 'auto' : 'smooth' })}>{t('l_see')}</button></div></div>
      <Knit className="hang" label={t('sampleScarf')} deps={[s.today, lang()]} draw={(cv, w) => { paintScarf(cv, p, calc(p, s.today), { look: LOOK, width: Math.min(w, 470) }) }} />
    </div></section>

    <section className="band alt" id="how"><div className="in split">
      <div><h2>{t('l_how')}</h2><ol className="how">{[1, 2, 3].map(i => <li key={i}><h3>{t('l_h' + i)}</h3><p>{t('l_h' + i + 't')}</p></li>)}</ol></div>
      <TryIt today={s.today} />
    </div></section>

    <section className="band"><div className="in split">
      <div><h2>{t('l_mend')}</h2><p className="lead">{t('l_mendT')}</p></div>
      <div className="before">{[false, true].map(m => { const w = week(s.today, m); return <figure key={String(m)}><Knit deps={[s.today, m]} label={t(m ? 'l_after' : 'l_before')} draw={(cv, width) => { paintScarf(cv, w, calc(w, s.today), { look: { ...LOOK, needle: m ? 'gold' : 'wood' }, width, labels: false, chart: false }) }} /><figcaption>{t(m ? 'l_after' : 'l_before')}</figcaption></figure> })}</div>
    </div></section>

    <section className="band deep" id="features"><div className="in"><h2>{t('l_feat')}</h2>
      <div className="feats">{[1, 2, 3, 4, 5, 6].map(i => <div key={i}><h3>{t('l_f' + i)}</h3><p>{t('l_f' + i + 't', { x: sayExample(allCurrencies().def, lang()) })}</p></div>)}</div></div></section>

    {s.sell && <Pricing />}

    <section className="band" id="faq"><div className="in faq"><h2>{t('l_faq')}</h2>
      <div>{[1, 2, 3, 4, 5].map(i => <details key={i}><summary>{t('l_q' + i)}</summary><p>{t('l_a' + i)}</p></details>)}</div></div></section>

    <section className="band alt"><div className="in last"><button className="pet" aria-label={t('theCat')} onClick={() => meow('touch')}><CatArt mood="idle" scarf={['food', 'cafe', 'move']} /></button><div><h2>{t('l_endT')}</h2><Start /></div></div></section>

    <footer className="band foot"><div className="in row between"><span className="logo">Purl</span>
      <div className="row">{LANGS.map(([k, n]) => <button key={k} lang={k} className="text" aria-pressed={lang() === k} onClick={() => { setGuestLang(k); set({}) }}>{n}</button>)}</div>
      <a className="btn text" href="/login">{t('login')}</a></div></footer>
  </div>
}
