import { useState } from 'react'
import { hasPlus } from '../shared/plus'
import { api, bookId, changeProfile, me, plusShown, refresh, tidyUp, toast, useApp } from './store'
import { errText, t } from './i18n'
import { LinkBox, RowMenu, Tip } from './ui'
import { UpgradeButton } from './Plus'

export const switchBook = (id: string) => { changeProfile(p => { p.book = id }); tidyUp() }
/** Settings: every budget you have, a new one (Plus), sharing the open one with your household (Plus), and joining one. */
export function Books() {
  const s = useApp(), plus = hasPlus(me().plus, s.today), open = s.info.find(b => b.id === bookId()), [name, setName] = useState(''), [code, setCode] = useState(''), [sure, setSure] = useState(false)
  const run = (f: () => Promise<unknown>, done?: string) => f().then(refresh).then(() => { if (done) toast(done) }).catch(e => toast(errText(e)))
  const who = (b: typeof s.info[number]) => (b.role === 'member' ? t('sharedWithYou') : b.people.length > 1 ? t('sharedWith', { n: b.people.length - 1 }) : '')
  return <div className="books">
    {s.info.length > 1 && <div className="booklist" role="radiogroup" aria-label={t('books')}>{s.info.map(b => <button type="button" key={b.id} role="radio" aria-checked={b.id === open?.id} onClick={() => switchBook(b.id)}><i /><span>{b.name}{who(b) && <small>{who(b)}</small>}</span></button>)}</div>}
    {plus ? <form className="row inline" onSubmit={e => { e.preventDefault(); const n = name.trim(); if (!n) return; void run(async () => { const r = await api('POST', '/books', { name: n }); setName(''); await refresh(); switchBook(r.id) }, t('bookMade')) }}><input id="bookname" maxLength={40} autoComplete="off" aria-label={t('newBook')} placeholder={t('newBookPh')} value={name} onChange={e => setName(e.target.value)} /><button className="line" disabled={!name.trim()}>{t('newBook')}</button></form>
      : s.sell && <div className="row tiprow"><p className="soft">{t('booksPlus')}</p><UpgradeButton /></div>}

    {open && open.role === 'owner' && (plusShown() || open.code || open.people.length > 1) && <section className="share"><div className="tiprow"><h3>{t('shareBook', { b: open.name })}</h3><Tip>{t('shareHint')}</Tip></div>
      {open.people.length > 1 && <ul className="rows">{open.people.map(p => <li className="it" key={p.id}><i /><span>{p.name}<small>{t(p.role === 'owner' ? 'roleOwner' : 'roleMember')}</small></span>{p.role === 'member' && <RowMenu title={p.name} acts={[{ label: t('remove'), danger: true, run: () => void run(() => api('POST', `/books/${open.id}/remove`, { user: p.id }), t('removedPerson')) }]} />}</li>)}</ul>}
      {open.code ? <><LinkBox id="bookcode" url={open.code} /><button className="text" onClick={() => void run(() => api('DELETE', `/books/${open.id}/invite`), t('shareStopped'))}>{t('stopShare')}</button></>
        : plus ? <button className="line" id="sharebook" onClick={() => void run(() => api('POST', `/books/${open.id}/invite`, {}))}>{t('makeCode')}</button> : s.sell && <div className="row tiprow"><p className="soft">{t('sharePlus')}</p><UpgradeButton /></div>}</section>}

    <form className="row inline" onSubmit={e => { e.preventDefault(); const c = code.trim(); if (!c) return; void run(async () => { const r = await api('POST', '/books/join', { code: c }); setCode(''); await refresh(); switchBook(r.id) }, t('joinedBook')) }}><input id="joincode" autoComplete="off" dir="ltr" aria-label={t('joinBook')} placeholder={t('joinBookPh')} value={code} onChange={e => setCode(e.target.value)} /><button className="line" disabled={!code.trim()}>{t('joinBook')}</button></form>

    {open && s.info.length > 1 && (sure ? <div className="row"><button className="line hot" id="leavebook" onClick={() => void run(async () => { await api('POST', `/books/${open.id}/leave`, {}); setSure(false); await refresh(); switchBook(s.info.find(b => b.id !== open.id)!.id) })}>{t(open.role === 'owner' ? 'deleteBookSure' : 'leaveBookSure', { b: open.name })}</button><button className="text" onClick={() => setSure(false)}>{t('cancel')}</button></div>
      : <button className="text hot" onClick={() => setSure(true)}>{t(open.role === 'owner' ? 'deleteBook' : 'leaveBook')}</button>)}
  </div>
}
