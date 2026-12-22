import { useCallback, useEffect, useState } from 'react'
import { GIFT_PRICE, stitches } from '../shared/logic'
import { pattern } from '../shared/patterns'
import { api, app, set, book, bookId, changeProfile, me, profile, takeBooks, tidyUp, toast, useApp } from './store'
import { errText, t } from './i18n'
import { LinkBox, PatternArt, copy } from './ui'

const link = (p: string) => `${location.origin}/#/${p}`
export const openBook = (id: string) => { changeProfile(p => { p.book = id }); tidyUp() }
export async function join(code: string) { const r = await api('POST', '/join', { code }); takeBooks(r.books); openBook(r.id); toast(t('joined')); location.hash = '#/today' }

interface Friend { id: string; name: string; state: 'friend' | 'sent' | 'asked'; today?: boolean; streak?: number; together?: number }
export function Together() {
  const s = useApp(), pr = profile(), [name, setName] = useState(''), [code, setCode] = useState(''), [fc, setFc] = useState(''), [sure, setSure] = useState(''), [show, setShow] = useState(''), [friends, setFriends] = useState<Friend[] | null>(null), [gift, setGift] = useState(''), [url, setUrl] = useState('')
  const run = (f: () => Promise<unknown>) => (e?: { preventDefault(): void }) => { e?.preventDefault(); f().catch(x => toast(errText(x))) }
  const load = useCallback(() => api('GET', '/friends?today=' + s.today).then(setFriends).catch(() => {}), [s.today])
  useEffect(() => { void load(); const x = setInterval(load, 15000); return () => clearInterval(x) }, [load, pr.active.length])
  const giftable = pr.owned.filter(id => pattern(id).id === id && pattern(id).rarity !== 'common')
  return <>
    <div className="band"><div className="in"><h1>{t('knitTogether')}</h1><p className="lead">{t('knitHint')}</p>
      <h2>{t('yourBooks')}</h2>
      <div className="books">{s.info.map(b => { const on = b.id === bookId(); return <article key={b.id} data-book={b.name}><div className="row between"><div><b>{b.name}</b><p className="soft">{b.members.length > 1 ? b.members.map(x => x.name).join(', ') : t('justYou')}</p></div>
        <div className="row">{on ? <span className="soft">{t('opened')}</span> : <button className="pri" onClick={() => { openBook(b.id); location.hash = '#/today' }}>{t('switchTo')}</button>}<button className="line" onClick={run(async () => { const r = await api('POST', `/books/${b.id}/invite`, {}); takeInvite(b.id, r.code); setShow(b.id) })}>{t('invite')}</button>
          {s.info.length > 1 && <button className="text" onClick={run(async () => { if (sure !== b.id) return setSure(b.id); setSure(''); const r = await api('POST', `/books/${b.id}/leave`, {}); takeBooks(r.books); openBook(bookId()) })}>{t(sure === b.id ? 'leaveSure' : 'leave')}</button>}</div></div>
        {show === b.id && b.code && <div className="invite"><p>{t('inviteHint')}</p><LinkBox id="invite" url={link('join/' + b.code)} /><button className="text" onClick={run(async () => { await api('DELETE', `/books/${b.id}/invite`); takeInvite(b.id, null); setShow('') })}>{t('stopInvite')}</button></div>}</article> })}</div>
      <div className="pair"><form onSubmit={run(async () => { if (!name.trim()) return; const r = await api('POST', '/books', { name, cur: book().cur }); takeBooks(r.books); setName(''); openBook(r.id); setShow(r.id); const i = await api('POST', `/books/${r.id}/invite`, {}); takeInvite(r.id, i.code) })}><label>{t('newBook')}<div className="inline"><input id="bname" placeholder={t('bookName')} maxLength={40} value={name} onChange={e => setName(e.target.value)} /><button className="pri">{t('create')}</button></div></label></form>
        <form onSubmit={run(async () => { const c = code.trim().split('/').pop()!; if (c) await join(c) })}><label>{t('joinCode')}<div className="inline"><input id="jcode" dir="ltr" value={code} onChange={e => setCode(e.target.value)} /><button className="line">{t('join')}</button></div></label></form></div>
    </div></div>
    <div className="band alt" id="friends"><div className="in"><h1>{t('friends')}</h1><p className="lead">{t('friendsHint')}</p>
      <div className="pair"><div><b>{t('yourCode')}</b><div className="inline"><span className="code" id="mycode" dir="ltr">{me().code}</span><button className="line" onClick={() => copy(me().code)}>{t('copy')}</button></div></div>
        <form onSubmit={run(async () => { if (!fc.trim()) return; await api('POST', '/friends', { code: fc }); setFc(''); await load() })}><label>{t('addFriend')}<div className="inline"><input id="fcode" dir="ltr" value={fc} onChange={e => setFc(e.target.value)} /><button className="pri">{t('add')}</button></div></label></form></div>
      {friends && !friends.length && <p>{t('noFriends')}</p>}
      <div className="books">{friends?.map(f => <article key={f.id} data-friend={f.name}><div className="row between"><div><b>{f.name}</b><p className="soft">{f.state === 'asked' ? t('asked') : f.state === 'sent' ? t('sent') : `${t(f.today ? 'hereToday' : 'notToday')}. ${t('theirs', { n: f.streak! })}`}</p></div>
        <div className="row">{f.state === 'friend' && <strong className="num duo">{t('togetherN', { n: f.together! })}</strong>}{f.state === 'asked' && <button className="pri" onClick={run(async () => { await api('POST', `/friends/${f.id}/accept`, {}); await load() })}>{t('accept')}</button>}<button className="text" onClick={run(async () => { await api('DELETE', '/friends/' + f.id); await load() })}>{t('remove')}</button></div></div></article>)}</div>
    </div></div>
    <div className="band" id="gifts"><div className="in"><h1>{t('gifts')}</h1><p className="lead">{t('giftHint', { n: GIFT_PRICE })}</p>
      {!giftable.length ? <p>{t('noGiftable')}</p> : <div className="cards">{giftable.map(id => <button key={id} className="card" aria-pressed={gift === id} onClick={() => { setGift(id); setUrl('') }}><PatternArt id={id} look={pr.look} /><span className="cname">{t('p_' + id)}</span></button>)}</div>}
      {gift && !url && <div className="row"><button className="pri" disabled={stitches(pr) < GIFT_PRICE} onClick={run(async () => { const r = await api('POST', '/gifts', { pattern: gift }); changeProfile(p => { p.spent += GIFT_PRICE }); setUrl(link('gift/' + r.code)) })}>{t('wrap')}: {t('p_' + gift)}</button>{stitches(pr) < GIFT_PRICE && <span className="soft">{t('short', { n: GIFT_PRICE - stitches(pr) })}</span>}</div>}
      {url && <div className="invite"><p>{t('giftLink')}</p><LinkBox id="giftlink" url={url} /></div>}
    </div></div>
  </>
}
const takeInvite = (id: string, code: string | null) => set({ info: app().info.map(b => (b.id === id ? { ...b, code } : b)) })

export function GiftPage({ code }: { code: string }) {
  const s = useApp(), [g, setG] = useState<{ pattern: string; from: string; taken: boolean } | null>(null), [err, setErr] = useState('')
  useEffect(() => { api('GET', '/gifts/' + encodeURIComponent(code)).then(setG).catch(e => setErr(errText(e))) }, [code])
  const look = s.user ? profile().look : { base: 'navy', needle: 'wood', fringe: 'classic', bg: 'mist' }
  return <div className="band"><div className="in narrow giftpage">{err ? <p className="big">{err}</p> : g && <><h1>{t('giftFrom', { w: g.from })}</h1><PatternArt id={g.pattern} look={look} /><p className="big">{t('p_' + g.pattern)}</p>
    {!s.user ? <p>{t('giftLogin')}</p> : <button className="pri" id="keep" onClick={async () => { try { const r = await api('POST', `/gifts/${encodeURIComponent(code)}/claim`, {}), had = profile().owned.includes(r.pattern); if (!had) changeProfile(p => { if (!p.owned.includes(r.pattern)) p.owned.push(r.pattern) }); toast(had ? t('hadIt') : t('gotPattern', { p: t('p_' + r.pattern) })); location.hash = '#/shop' } catch (e) { setErr(errText(e)) } }}>{t('keepIt')}</button>}</>}</div></div>
}
