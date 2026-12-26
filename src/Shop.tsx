import { ITEMS, LEVELS, SPARE_PRICE, buy, level, levelGift, patternPrice, stitches, xp, type Look } from '../shared/logic'
import { PATTERNS, seasonPatterns, type Rarity } from '../shared/patterns'
import { CREAM, baseColor, itemColor, paintGrid, paintScarf } from './knit'
import { changeProfile, profile, toast, useApp } from './store'
import { t } from './i18n'
import { Knit, PatternArt, Split, Tip, Title } from './ui'
import { calc, type Period } from '../shared/logic'
import { Quests } from './Quests'

const demo: Period = { start: '2027-01-01', end: '2027-01-28', from: '2027-01-01', income: 1, bills: [], save: 0, already: 0, sp: [], done: ['2027-01-01', '2027-01-02', '2027-01-03'], mend: [], paid: [], pics: {} }
const DC = calc(demo, '2027-01-03')
export function Shop() {
  const s = useApp(), pr = profile(), have = stitches(pr), lv = level(pr), x = xp(pr), next = LEVELS[lv + 1], season = seasonPatterns(s.today)
  const get = (id: string, name: string) => { if (!buy(structuredClone(profile()), id)) return; changeProfile(p => void buy(p, id)); toast(t('bought', { x: name })) }
  const Buy = ({ id, price, name }: { id: string; price: number; name: string }) => have >= price ? <button className="line" onClick={() => get(id, name)}>{price} {t('stitchesL')}</button> : <button className="line" disabled title={t('short', { n: price - have })}>{price} {t('stitchesL')}</button>
  return <div className="page wide2 shopping">
      <div className="row nowrap"><a className="more" href="/today" aria-label={t('shopBack')}><bdi>‹</bdi></a><h1>{t('shop')}</h1></div>
      <Split stay b={<><section className="hero-card deep"><div className="tiprow"><p id="balance" className="num mid">{have.toLocaleString('en-US')}<small> {t('stitchesL')}</small></p><Tip>{t('shopHint')}</Tip></div>
      <div className="level" id="level"><b>{t('level', { n: lv + 1 })}: {t('l' + lv)}</b>{next ? <><span className="meter"><i style={{ width: (x - LEVELS[lv]) / (next - LEVELS[lv]) * 100 + '%' }} /></span><span>{t('toNext', { n: next - x, l: t('l' + (lv + 1)) })}.{levelGift(lv + 1) ? ' ' + t('unlocks', { p: t('p_' + levelGift(lv + 1)) }) + '.' : ''}</span></> : <span>{t('topLevel')}</span>}</div></section>
      <Quests />
      <section className="panel"><div className="buyline"><div className="tiprow"><h2>{t('spareItem')}</h2><Tip>{t('spareHint')}</Tip></div>{pr.spares >= 2 ? <span className="soft">{t('full')}</span> : <Buy id="spare" price={SPARE_PRICE} name={t('spareItem')} />}</div></section></>} a={<>
      {(['base', 'needle', 'fringe', 'bg'] as (keyof Look)[]).map(k => <section key={k} className="shelf panel"><h2>{t(k)}</h2><div className="cards">{ITEMS.filter(i => i.kind === k).map(i => { const own = pr.owned.includes(i.id), on = pr.look[k] === i.id, name = t('i_' + i.id); return <div className="card" key={i.id} data-item={i.id}>
        {k === 'base' ? <Knit deps={[i.id]} draw={(cv, w) => { const b = baseColor(i.id); paintGrid(cv, w, 12, 9, (c, r) => ((c + r) % 6 === 0 ? CREAM : b)) }} /> : k === 'bg' ? <div className="sw" style={{ background: itemColor(i.id) }} /> : <Knit deps={[i.id, pr.look.base]} draw={(cv, w) => { paintScarf(cv, demo, DC, { look: { ...pr.look, [k]: i.id }, width: w, labels: false, chart: false }) }} />}
        <span className="cname">{name}</span>{on ? <span className="soft">{t('inUse')}</span> : own ? <button className="line" onClick={() => changeProfile(p => { p.look[k] = i.id })}>{t('use')}</button> : <Buy id={i.id} price={i.price} name={name} />}</div> })}</div></section>)}
    <div id="patterns"><h1>{t('patterns')}</h1></div>
      {(['common', 'uncommon', 'rare', 'season'] as Rarity[]).map(r => { const l = PATTERNS.filter(p => p.rarity === r); return <section key={r} className="shelf panel"><Title tip={r === 'rare' && t('rareHow')}>{t(r)}</Title><div className="cards">{l.map(p => { const mine = pr.owned.includes(p.id); return <div className="card" key={p.id} data-pattern={p.id}><PatternArt id={p.id} look={pr.look} dim={!mine} /><span className="cname">{t('p_' + p.id)}</span>
        {mine || r === 'rare' ? null : r === 'uncommon' ? <Buy id={p.id} price={patternPrice(p.id)} name={t('p_' + p.id)} /> : <small>{season.includes(p.id) ? t('nowSeason') : t('when_' + p.season)}</small>}</div> })}</div></section> })}</>} />
  </div>
}
