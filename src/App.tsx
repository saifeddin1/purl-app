import { Suspense, lazy, useEffect, useState, type ReactNode } from 'react'
import { calc, level, stitches } from '../shared/logic'
import { api, bookId, changeProfile, enter, plusShown, profile, set, tidyUp, useApp } from './store'
import { LANGS, errText, lang, setGuestLang, t, type Key } from './i18n'
import { ThemeSwitch } from './theme'
import { paintScarf } from './knit'
import { Ball, Knit, Logo, Toast } from './ui'
import { Landing, sample } from './Landing'
import { Today } from './Today'
import { Month, billReminders } from './Month'
import { Scarves } from './Scarves'
import { Goals } from './Goals'
import { Shop } from './Shop'
import { GiftPage, Together, join } from './Together'
import { Tour } from './Tour'
import { CatArt } from './cat'
import { meow } from './meow'
import { onRoute, visit } from './route'
import { isPage } from '../shared/routes'

const where = () => (location.pathname === '/index.html' ? '' : location.pathname.replace(/^\/+|\/+$/g, ''))
const useRoute = () => { const [h, set] = useState(where); useEffect(() => onRoute(() => set(where())), []); useEffect(() => { scrollTo(0, 0) }, [h]); return h.split('/') }
const TABS: [string, Key, ReactNode][] = [
  ['today', 'today', <path d="M4 7h16M4 12h16M4 17h10" />], ['month', 'month', <path d="M4 5h16v15H4zM4 10h16M9 3v4M15 3v4" />],
  ['scarves', 'scarves', <path d="M7 3h10v18l-2.500-2-2.500 2-2.500-2L7 21zM7 9h10M7 14h10" />], ['goals', 'goals', <path d="M6 21V4l12 4-12 4" />], ['together', 'together', <path d="M8 11a3 3 0 100-6 3 3 0 000 6zM16 11a3 3 0 100-6 3 3 0 000 6zM2.500 20q0-6 5.500-6t5.500 6M15 14q6.500-.5 6.500 6" />],
]
const Admin = lazy(() => import('./Admin'))
const Settings = lazy(() => import('./Settings').then(m => ({ default: m.Settings })))
const Report = lazy(() => import('./Report').then(m => ({ default: m.Report })))
export function App() {
  const s = useApp(), [page, arg] = useRoute()
  const l = s.ready ? lang() : 'en', look = s.user ? profile().look.bg : 'mist'
  useEffect(() => { const r = document.documentElement; r.lang = l; r.dir = l === 'ar' ? 'rtl' : 'ltr'; r.dataset.bg = look }, [l, look])
  useEffect(() => { if (s.user) billReminders() }, [s.user?.id, s.today])
  // Once logged in, the front page and the account forms lead inside. A superadmin starts at the dashboard.
  const inward = s.ready && !!s.user && ['', 'login', 'signup'].includes(page), first = s.user?.role === 'super' ? '/admin' : '/today'
  useEffect(() => { if (inward) visit(first, true) }, [inward, first])
  if (!s.ready) return <div className="wait0"><Logo />{s.offline && <p>{t('e_offline')}</p>}</div>
  // Visitors see the landing page; links into the app, gifts and invites go to the account form.
  const inside = TABS.some(x => x[0] === page) || page === 'shop' || page === 'settings' || page === 'admin' || page === 'report', auth = inside || ['signup', 'login'].includes(page) || (['gift', 'join'].includes(page) && !!arg), landing = !s.user && !page, admin = s.user?.role === 'super'
  const missing = !!page && (!isPage(location.pathname) || (page === 'admin' && !!s.user && !admin) || (page === 'report' && !!s.user && !plusShown()))
  const body = missing ? <NotFound /> : landing ? <Landing /> : !s.user ? <Welcome key={['login', 'signup'].includes(page) ? 'account' : page} page={page} old={inside || page === 'login'} gift={page === 'gift' ? arg : ''} invited={page === 'join'} /> : page === 'month' ? <Month /> : page === 'scarves' ? <Scarves /> : page === 'goals' ? <Goals /> : page === 'shop' ? <Shop /> : page === 'together' ? <Together /> : page === 'settings' ? <Suspense fallback={null}><Settings /></Suspense> : page === 'report' ? <Suspense fallback={null}><Report /></Suspense> : page === 'gift' && arg ? <GiftPage code={arg} key={arg} /> : page === 'join' && arg ? <JoinPage code={arg} /> : <Today />
  const boss = admin && page === 'admin', here = missing || !auth ? '' : page
  return <>
    <header className="top"><div className="in"><a className="home" href={s.user ? '/today' : '/'}><Logo short={!!s.user} /></a>
      {s.user ? <><nav aria-label="Purl">{TABS.filter(x => !profile().simple || ['today', 'month', 'goals'].includes(x[0])).map(([k, n, d]) => <a key={k} href={'/' + k} aria-current={here === k ? 'page' : undefined}><i><svg viewBox="0 0 24 24" aria-hidden="true">{d}</svg></i><span>{t(n)}</span></a>)}</nav>
        <div className="me">{s.user.role === 'super' && <a href="/admin" className="adminlink" aria-current={here === 'admin' ? 'page' : undefined}>Admin</a>}{!profile().simple && <a href="/shop" className="purse" aria-current={here === 'shop' ? 'page' : undefined} aria-label={`${stitches(profile())} ${t('stitchesL')}. ${t('shop')}`} title={t('level', { n: level(profile()) + 1 })}><Ball c="#25887b" /><b>{stitches(profile()).toLocaleString('en-US')}</b></a>}<a href="/settings" className="gear" aria-label={t('settings')} aria-current={here === 'settings' ? 'page' : undefined}><svg viewBox="0 0 24 24" aria-hidden="true"><circle cx="12" cy="8" r="4" /><path d="M4 21c1.500-4 4.500-6 8-6s6.500 2 8 6" /></svg></a></div></>
        : landing ? <div className="row"><ThemeSwitch /><a className="btn text" href="/login">{t('login')}</a><a className="btn pri wide-only" href="/signup">{t('l_cta')}</a></div>
        : <div className="row">{LANGS.map(([k, n]) => <button key={k} lang={k} className="text" aria-pressed={lang() === k} onClick={() => { setGuestLang(k); set({}) }}>{n}</button>)}<ThemeSwitch /></div>}</div></header>
    {s.user && s.offline && <p className="offline" role="alert">{t('notSaved')}</p>}
    {s.user && s.banner && <p className="banner" role="status"><bdi>{s.banner}</bdi></p>}
    {s.user && s.info.length > 1 && ['today', 'month', 'goals', 'scarves', 'report'].includes(here) && <BookBar />}
    <main>{boss ? <Suspense fallback={null}><Admin /></Suspense> : body}</main>
    {s.user && !missing && !profile().simple && <Tour page={page} />}
    <Toast />
  </>
}

function Welcome({ gift, invited, old, page }: { gift: string; invited: boolean; old: boolean; page: string }) {
  const s = useApp(), [isNew, setNew] = useState(!old), [name, setName] = useState(''), [email, setEmail] = useState(''), [pw, setPw] = useState(''), [err, setErr] = useState(''), [busy, setBusy] = useState(false), p = sample(s.today)
  useEffect(() => setNew(!old), [old])
  return <>{gift && <GiftPage code={gift} />}<div className={gift ? 'band alt' : 'band'}><div className="in work">
    <div className="side"><h1 className="hero">{t('tagline')}</h1><p className="lead">{invited ? t('joinAsk') + ' ' : ''}{t('pitch')}</p>
      <form className="form" noValidate onSubmit={async e => { e.preventDefault(); setErr(''); setBusy(true); try { enter(await api('POST', isNew ? '/register' : '/login', { name, email, password: pw, lang: lang(), tz: Intl.DateTimeFormat().resolvedOptions().timeZone })) } catch (x) { setErr(errText(x)); setBusy(false) } }}>
        {isNew && <label>{t('name')}<input id="name" autoComplete="given-name" maxLength={40} value={name} onChange={e => setName(e.target.value)} /></label>}
        <label>{t('email')}<input id="email" type="email" dir="ltr" autoComplete="username" value={email} onChange={e => setEmail(e.target.value)} /></label>
        <label>{t('password')}<input id="pw" type="password" dir="ltr" autoComplete={isNew ? 'new-password' : 'current-password'} value={pw} placeholder={isNew ? t('pwHint') : undefined} onChange={e => setPw(e.target.value)} /></label>
        {err && <p className="hot" role="alert" id="err">{err}</p>}
        <div className="row"><button className="pri" id="enter" disabled={busy}>{t(isNew ? 'signup' : 'login')}</button><button type="button" className="text" id="flip" onClick={() => { setErr(''); if (['login', 'signup'].includes(page)) visit(isNew ? '/login' : '/signup'); else setNew(!isNew) }}>{t(isNew ? 'haveAccount' : 'noAccount')}</button></div></form></div>
    <div><p className="soft cap">{t('sampleScarf')}</p><Knit className="scarf" label={t('sampleScarf')} deps={[s.today, lang()]} draw={(cv, w) => { paintScarf(cv, p, calc(p, s.today), { look: { base: 'navy', needle: 'wood', fringe: 'classic', bg: 'mist' }, width: Math.min(w, 470) }) }} /></div>
  </div></div></>
}
function JoinPage({ code }: { code: string }) { const [err, setErr] = useState(''); return <div className="band"><div className="in narrow"><h1>{t('knitTogether')}</h1><p className="lead">{err || t('joinAsk')}</p>{!err && <button className="pri" id="dojoin" onClick={() => join(code).catch(e => setErr(errText(e)))}>{t('join')}</button>}</div></div> }
/** With more than one budget, says which one is open and switches between them. */
function BookBar() {
  const s = useApp()
  return <div className="bookbar"><select aria-label={t('books')} value={bookId()} onChange={e => { const id = e.target.value; changeProfile(p => { p.book = id }); tidyUp() }}>{s.info.map(b => <option key={b.id} value={b.id}>{b.name}</option>)}</select></div>
}
function NotFound() {
  const s = useApp(), [pet, setPet] = useState(false)
  useEffect(() => { if (!pet) return; const x = setTimeout(() => setPet(false), 3000); return () => clearTimeout(x) }, [pet])
  return <div className="band"><div className="in narrow lost"><button className="pet" aria-label={t('theCat')} onClick={() => { setPet(true); meow('touch') }}><CatArt mood={pet ? 'happy' : 'sad'} scarf={null} /></button><p className="num" aria-hidden="true">404</p><h1>{t('lostTitle')}</h1><a className="btn pri cta" href="/">{t(s.user ? 'backToday' : 'lostHome')}</a></div></div>
}
