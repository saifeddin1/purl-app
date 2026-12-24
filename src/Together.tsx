import { visit } from './route'
import { useCallback, useEffect, useState } from 'react'
import { GIFT_PRICE, stitches } from '../shared/logic'
import { pattern } from '../shared/patterns'
import { api, changeProfile, me, profile, toast, useApp } from './store'
import { errText, t } from './i18n'
import { LinkBox, PatternArt, RowMenu } from './ui'

const link = (p: string) => `${location.origin}/${p}`
export async function join(code: string) { await api('POST', '/friends', { code }); toast(t('joined')); visit('/together') }

interface Friend { id: string; name: string; today: boolean; streak: number; together: number }
export function Together() {
  const s = useApp(), pr = profile(), [fc, setFc] = useState(''), [friends, setFriends] = useState<Friend[] | null>(null), [gift, setGift] = useState(''), [url, setUrl] = useState('')
  const run = (f: () => Promise<unknown>) => (e?: { preventDefault(): void }) => { e?.preventDefault(); f().catch(x => toast(errText(x))) }
  const load = useCallback(() => api('GET', '/friends?today=' + s.today).then(setFriends).catch(() => {}), [s.today])
  useEffect(() => { void load(); const x = setInterval(load, 15000); return () => clearInterval(x) }, [load, pr.active.length])
  const giftable = pr.owned.filter(id => pattern(id).id === id && pattern(id).rarity !== 'common')
  return <div className="page">
    <h1>{t('knitTogether')}</h1><p className="soft small">{t('friendsHint')}</p>
    <section className="panel" id="friends">
      <div className="invite"><p>{t('inviteHint')}</p><LinkBox id="invite" url={link('join/' + me().code)} /></div>
      <form onSubmit={run(async () => { const c = fc.trim().split('/').pop()!; if (!c) return; await api('POST', '/friends', { code: c }); setFc(''); await load() })}><label>{t('addFriend')}<div className="inline"><input id="fcode" dir="ltr" value={fc} onChange={e => setFc(e.target.value)} /><button className="pri">{t('add')}</button></div></label></form>
      {friends && !friends.length && <p>{t('noFriends')}</p>}
      {!!friends?.length && <div className="books">{friends.map(f => <article key={f.id} data-friend={f.name}><div className="row between nowrap"><div><b>{f.name}</b><p className="soft small">{t(f.today ? 'hereToday' : 'notToday')}. {t('theirs', { n: f.streak })}</p><strong className="num duo">{t('togetherN', { n: f.together })}</strong></div>
        <RowMenu title={f.name} acts={[{ label: t('remove'), danger: true, run: () => void run(async () => { await api('DELETE', '/friends/' + f.id); await load() })() }]} /></div></article>)}</div>}
    </section>
    <section className="panel" id="gifts"><h1>{t('gifts')}</h1><p className="soft small">{t('giftHint', { n: GIFT_PRICE })}</p>
      {!giftable.length ? <p>{t('noGiftable')}</p> : <div className="cards">{giftable.map(id => <button key={id} className="card" aria-pressed={gift === id} onClick={() => { setGift(id); setUrl('') }}><PatternArt id={id} look={pr.look} /><span className="cname">{t('p_' + id)}</span></button>)}</div>}
      {gift && !url && <div className="row"><button className="pri" disabled={stitches(pr) < GIFT_PRICE} onClick={run(async () => { const r = await api('POST', '/gifts', { pattern: gift }); changeProfile(p => { p.spent += GIFT_PRICE }); setUrl(link('gift/' + r.code)) })}>{t('wrap')}: {t('p_' + gift)}</button>{stitches(pr) < GIFT_PRICE && <span className="soft">{t('short', { n: GIFT_PRICE - stitches(pr) })}</span>}</div>}
      {url && <div className="invite"><p>{t('giftLink')}</p><LinkBox id="giftlink" url={url} /></div>}
    </section>
  </div>
}
export function GiftPage({ code }: { code: string }) {
  const s = useApp(), [g, setG] = useState<{ pattern: string; from: string; taken: boolean } | null>(null), [err, setErr] = useState('')
  useEffect(() => { api('GET', '/gifts/' + encodeURIComponent(code)).then(setG).catch(e => setErr(errText(e))) }, [code])
  const look = s.user ? profile().look : { base: 'navy', needle: 'wood', fringe: 'classic', bg: 'mist' }
  return <div className="band"><div className="in narrow giftpage">{err ? <p className="big">{err}</p> : g && <><h1>{t('giftFrom', { w: g.from })}</h1><PatternArt id={g.pattern} look={look} /><p className="big">{t('p_' + g.pattern)}</p>
    {!s.user ? <p>{t('giftLogin')}</p> : <button className="pri" id="keep" onClick={async () => { try { const r = await api('POST', `/gifts/${encodeURIComponent(code)}/claim`, {}), had = profile().owned.includes(r.pattern); if (!had) changeProfile(p => { if (!p.owned.includes(r.pattern)) p.owned.push(r.pattern) }); toast(had ? t('hadIt') : t('gotPattern', { p: t('p_' + r.pattern) })); visit('/shop') } catch (e) { setErr(errText(e)) } }}>{t('keepIt')}</button>}</>}</div></div>
}
