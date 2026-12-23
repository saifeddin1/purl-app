import { Suspense, lazy, useEffect, useState, type ReactNode } from 'react'
import { calc, level, stitches } from '../shared/logic'
import { api, enter, profile, set, useApp } from './store'
import { LANGS, errText, lang, setGuestLang, t, type Key } from './i18n'
import { ThemeSwitch } from './theme'
import { paintScarf } from './knit'
import { Knit } from './ui'
import { Landing, sample } from './Landing'
import { Today, billReminders } from './Today'
import { Scarves } from './Scarves'
import { Goals } from './Goals'
import { Shop } from './Shop'
import { GiftPage, Together, join } from './Together'
import { Settings } from './Settings'
import { CatArt } from './cat'
import { meow } from './meow'

// The page lives after the #. Any other path, like /somewhere, is a page that does not exist until a link is followed.
const lost = () => !['/', '/index.html'].includes(location.pathname)
if (lost() && location.hash) history.replaceState(null, '', '/' + location.hash)
const where = () => (lost() ? '404' : location.hash.replace(/^#\/?/, '').split('?')[0])
const useHash = () => { const [h, set] = useState(where); useEffect(() => { const f = () => { if (lost()) history.replaceState(null, '', '/' + location.hash); set(where()) }; addEventListener('hashchange', f); return () => removeEventListener('hashchange', f) }, []); useEffect(() => { scrollTo(0, 0) }, [h]); return h.split('/') }
const TABS: [string, Key, ReactNode][] = [
  ['today', 'today', <path d="M4 6h16M4 11h16M4 16h16M7 20v-2M12 20v-2M17 20v-2" />], ['scarves', 'scarves', <path d="M4 5h16v14H4zM4 12h16M10 8.500h4M10 15.500h4" />], ['goals', 'goals', <path d="M6 21V4l12 4-12 4" />],
  ['shop', 'shop', <path d="M12 4a8 8 0 100 16 8 8 0 000-16zM6 8q8 2 11 10M9 5q8 3 10 9M4.500 13q6-7 13-7" />], ['together', 'together', <path d="M8 11a3 3 0 100-6 3 3 0 000 6zM16 11a3 3 0 100-6 3 3 0 000 6zM2.500 20q0-6 5.500-6t5.500 6M15 14q6.500-.5 6.500 6" />],
]
const Admin = lazy(() => import('./Admin'))
export function App() {
  const s = useApp(), [page, arg] = useHash()
  const l = s.ready ? lang() : 'en', look = s.user ? profile().look.bg : 'mist'
  useEffect(() => { const r = document.documentElement; r.lang = l; r.dir = l === 'ar' ? 'rtl' : 'ltr'; r.dataset.bg = look }, [l, look])
  useEffect(() => { if (s.user) billReminders() }, [s.user?.id, s.today])
  // Once logged in, the front page and the account forms lead inside. A superadmin starts at the dashboard.
  const inward = s.ready && !!s.user && ['', 'login', 'signup'].includes(page), first = s.user?.role === 'super' ? '#/admin' : '#/today'
  useEffect(() => { if (inward) location.replace(first) }, [inward, first])
  if (!s.ready) return <div className="wait0">Purl{s.offline && <p>{t('e_offline')}</p>}</div>
  // Visitors see the landing page; links into the app, gifts and invites go to the account form.
  const inside = TABS.some(x => x[0] === page) || page === 'settings' || page === 'admin', auth = inside || ['signup', 'login'].includes(page) || (['gift', 'join'].includes(page) && !!arg), landing = !s.user && !page, admin = s.user?.role === 'super'
  const missing = !!page && (!auth || (page === 'admin' && !!s.user && !admin))
  const body = missing ? <NotFound /> : landing ? <Landing /> : !s.user ? <Welcome key={['login', 'signup'].includes(page) ? 'account' : page} page={page} old={inside || page === 'login'} gift={page === 'gift' ? arg : ''} invited={page === 'join'} /> : page === 'scarves' ? <Scarves /> : page === 'goals' ? <Goals /> : page === 'shop' ? <Shop /> : page === 'together' ? <Together /> : page === 'settings' ? <Settings /> : page === 'gift' && arg ? <GiftPage code={arg} key={arg} /> : page === 'join' && arg ? <JoinPage code={arg} /> : <Today />
  const boss = admin && page === 'admin', here = missing || !auth ? '' : page
  return <>
    <header className="top"><div className="in"><a className="logo" href={s.user ? '#/today' : '#/'}>Purl</a>
      {s.user ? <><nav aria-label="Purl">{TABS.map(([k, n, d]) => <a key={k} href={'#/' + k} aria-current={here === k ? 'page' : undefined}><svg viewBox="0 0 24 24" aria-hidden="true">{d}</svg><span>{t(n)}</span></a>)}</nav>
        <div className="me">{s.user.role === 'super' && <a href="#/admin" className="adminlink" aria-current={here === 'admin' ? 'page' : undefined}>Admin</a>}<a href="#/shop" className="purse" title={t('level', { n: level(profile()) + 1 })}><b>{stitches(profile())}</b> {t('stitchesL')}</a><ThemeSwitch /><a href="#/settings" className="gear" aria-label={t('settings')} aria-current={here === 'settings' ? 'page' : undefined}><svg viewBox="0 0 24 24" aria-hidden="true"><path d="M4 7h9M17 7h3M4 17h3M11 17h9M15 4.500v5M9 14.500v5" /></svg></a></div></>
        : landing ? <div className="row"><ThemeSwitch /><a className="btn text" href="#/login">{t('login')}</a><a className="btn pri wide-only" href="#/signup">{t('l_cta')}</a></div>
        : <div className="row">{LANGS.map(([k, n]) => <button key={k} lang={k} className="text" aria-pressed={lang() === k} onClick={() => { setGuestLang(k); set({}) }}>{n}</button>)}<ThemeSwitch /></div>}</div></header>
    {s.user && s.offline && <p className="offline" role="alert">{t('notSaved')}</p>}
    {s.user && s.banner && <p className="banner" role="status"><bdi>{s.banner}</bdi></p>}
    <main>{boss ? <Suspense fallback={null}><Admin /></Suspense> : body}</main>
    {s.toast && <div id="toast" role="status" key={s.toast.k}><span>{s.toast.t}</span>{s.toast.undo && <button onClick={() => { const u = s.toast!.undo!; set({ toast: null }); u() }}>{t('undo')}</button>}</div>}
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
        <label>{t('password')}<input id="pw" type="password" dir="ltr" autoComplete={isNew ? 'new-password' : 'current-password'} value={pw} onChange={e => setPw(e.target.value)} />{isNew && <small>{t('pwHint')}</small>}</label>
        {err && <p className="hot" role="alert" id="err">{err}</p>}
        <div className="row"><button className="pri" id="enter" disabled={busy}>{t(isNew ? 'signup' : 'login')}</button><button type="button" className="text" id="flip" onClick={() => { setErr(''); if (['login', 'signup'].includes(page)) location.hash = isNew ? '#/login' : '#/signup'; else setNew(!isNew) }}>{t(isNew ? 'haveAccount' : 'noAccount')}</button></div></form></div>
    <div><p className="soft cap">{t('sampleScarf')}</p><Knit className="scarf" label={t('sampleScarf')} deps={[s.today, lang()]} draw={(cv, w) => { paintScarf(cv, p, calc(p, s.today), { look: { base: 'navy', needle: 'wood', fringe: 'classic', bg: 'mist' }, width: Math.min(w, 470) }) }} /></div>
  </div></div></>
}
function JoinPage({ code }: { code: string }) { const [err, setErr] = useState(''); return <div className="band"><div className="in narrow"><h1>{t('knitTogether')}</h1><p className="lead">{err || t('joinAsk')}</p>{!err && <button className="pri" id="dojoin" onClick={() => join(code).catch(e => setErr(errText(e)))}>{t('join')}</button>}</div></div> }
function NotFound() {
  const s = useApp(), [pet, setPet] = useState(false)
  useEffect(() => { if (!pet) return; const x = setTimeout(() => setPet(false), 3000); return () => clearTimeout(x) }, [pet])
  return <div className="band"><div className="in narrow lost"><button className="pet" aria-label={t('theCat')} onClick={() => { setPet(true); meow('touch') }}><CatArt mood={pet ? 'happy' : 'sad'} scarf={null} /></button><p className="num" aria-hidden="true">404</p><h1>{t('lostTitle')}</h1><p className="lead">{t('lostText')}</p><a className="btn pri cta" href="#/">{t(s.user ? 'lostToday' : 'lostHome')}</a></div></div>
}
