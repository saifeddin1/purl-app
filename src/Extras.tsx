import { useEffect, useMemo, useRef, useState } from 'react'
import { addDays } from '../shared/dates'
import { feasts } from '../shared/patterns'
import { COL, WAIT, askWorth, calc, endDay, guessCat, firstAsk, keptBy, letGo, newWish, num, planDay, pullOut, putAside, round, spare, story, syncDays, uid, waitingFor, warning, worth, type BigDay, type Book, type Cat, type Period, type Spend, type Wish } from '../shared/logic'
import { paintScarf } from './knit'
import { act, app, book, changeBook, profile, set, toast, useApp } from './store'
import { dDay, dMonth, dShort, money, sym, t, tn } from './i18n'
import { hardTime, wonBy } from '../shared/lasting'
import { CatArt, type Mood } from './cat'
import { meow } from './meow'
import { isDark } from './theme'
import { Ball, Knit, Modal, RowMenu } from './ui'

export type Change = (f: (q: Period, d: Book) => void, msg: string, undo?: (q: Period, d: Book) => void, logged?: boolean) => void
const wishName = (w: { n: string; c: Cat }) => w.n || t(w.c)

// ---------- what the cat has to say: one thing at a time ----------
const HUSH = 'purl-hush'
const hushed = (k: string) => { try { return localStorage.getItem(HUSH + k) === app().today } catch { return false } }
export function CatSays({ p, change, onHush, idle, mood }: { p: Period; change: Change; onHush: () => void; idle: React.ReactNode; mood: Mood }) {
  const s = useApp(), b = book(), pr = profile(), m = (n: number) => money(n, b.cur), [kept, setKept] = useState<Wish | null>(null)
  const hush = (k: string) => { try { localStorage.setItem(HUSH + k, s.today) } catch { /* private mode */ } onHush() }
  const ok = (k: string) => <button className="line" onClick={() => hush(k)}>{t('ok')}</button>
  const card = (text: string, buttons: React.ReactNode, key?: string) => <div className="says panel" id="says"><span className="face"><CatArt mood={mood === 'sleep' ? 'idle' : mood} scarf={null} /></span><div><p><b>{pr.cat || t('theCat')}</b> {text}</p><div className="row">{buttons}</div></div>{key && <button className="more" aria-label={t('dismiss')} title={t('dismiss')} onClick={() => hush(key)}>×</button>}</div>

  const goals = b.goals.filter(g => g.adds.reduce((x, y) => x + y.a, 0) < g.target).slice(0, 3), room = kept ? Math.min(kept.a, spare(p, s.today)) : 0
  if (kept && goals.length && room > 0) return card(t('keptAsk', { a: m(room) }), <>{goals.map(g => <button key={g.id} className="line" onClick={() => {
    const id = uid(), k = p.start, d = s.today
    act(q => { q.goals.find(x => x.id === g.id)?.adds.push({ id, d, a: room }); (q.periods[k].moved ??= []).push({ id, d, a: room }) }); setKept(null)
    toast(t('tAdded', { a: m(room) }), () => changeBook(q => { const z = q.goals.find(x => x.id === g.id); if (z) z.adds = z.adds.filter(x => x.id !== id); const o = q.periods[k]; if (o?.moved) o.moved = o.moved.filter(x => x.id !== id) }))
  }}>{g.n}</button>)}<button className="text" onClick={() => setKept(null)}>{t('xKeepIt')}</button></>)

  const big = p.big?.find(h => h.d === s.today && !h.off && h.a > 0)
  if (big && !hushed('big')) return card(t(big.spread ? 'bigSpread' : 'bigToday', { n: big.n, a: m(big.a) }), ok('big'))

  // In a tight month the cat only stays close: no questions about past purchases, no warnings.
  if (p.tight) {
    if (hushed('tight')) return <>{idle}</>
    const h = hardTime(b, s.today); return card(h ? t('hardTime', { m: dMonth(+h.start.slice(8) > 15 ? addDays(h.start, 20) : h.start), a: m(h.left), n: h.days }) : t('tightCat'), ok('tight'))
  }

  const q = hushed('worth') ? null : askWorth(b, s.today)
  if (q) {
    const say = (v: NonNullable<Spend['w']>) => { const k = q.p.start, id = q.s.id, d = s.today; changeBook(x => { x.asked = d; const i = x.periods[k]?.sp.find(z => z.id === id); if (i) i.w = v }); toast(t(v === 'y' ? 'worthYes' : v === 'n' ? 'worthNo' : 'worthMaybe')) }
    return card(t('worthAsk', { n: wishName({ n: q.s.n ?? '', c: q.s.c }), a: m(q.s.a), d: dShort(q.s.d) }), <><button className="line" onClick={() => say('y')}>{t('yes')}</button><button className="line" onClick={() => say('n')}>{t('no')}</button><button className="text" onClick={() => say('-')}>{t('notSure')}</button></>, 'worth')
  }
  const w = waitingFor(b).find(x => x.ask <= s.today)
  if (w) return card(t('wishAsk', { n: wishName(w), a: m(w.a) }), <WishButtons w={w} change={change} onKept={setKept} later />)
  const warn = warning(b, p, s.today), won = wonBy(b, s.today)
  if (warn?.kind === 'day' && !hushed('day')) return card(t('warnDay', { d: dDay(s.today), u: m(warn.usual), a: m(warn.allow) }), ok('day'))
  if (won && !hushed('won')) return card(tn('catWon', won.n, { c: t(won.c) }), ok('won'))
  if (pr.skeins > 0 && !hushed('skein')) return card(t('skeinNudge'), <a className="btn pri" href="/shop">{t('toShop')}</a>, 'skein')
  return <>{idle}</>
}
function WishButtons({ w, change, onKept, later, quiet }: { w: Wish; change: Change; quiet?: boolean; onKept?: (w: Wish | null) => void; later?: boolean }) {
  const s = useApp(), b = book(), m = (n: number) => money(n, b.cur), at = (d: Book) => d.basket?.find(x => x.id === w.id)
  return <><button className={quiet ? 'text' : 'pri'} onClick={() => {
    const had = book().basket?.some(x => x.out === s.today); change((_, d) => letGo(d, w.id, s.today), t('tLetGo', { a: m(w.a) }), (q, d) => { const x = at(d); if (x) delete x.out; if (!had) q.gold = q.gold?.filter(z => z !== s.today); onKept?.(null) })
    set({ feel: 'happy' }); meow('happy'); onKept?.(w)
  }}>{t('letGo')}</button>
    <button className={quiet ? 'text' : 'line'} onClick={() => { const id = uid(); change((q, d) => { const x = at(d); if (x) x.got = s.today; q.sp.push({ id, d: s.today, a: w.a, c: w.c, n: w.n, by: s.user!.id }) }, t('tLogged', { a: m(w.a) }), (q, d) => { const x = at(d); if (x) delete x.got; q.sp = q.sp.filter(i => i.id !== id) }, true) }}>{t('boughtIt')}</button>
    {later && <button className="text" onClick={() => changeBook(d => { const x = at(d); if (x) x.ask = addDays(s.today, WAIT) })}>{t('askLater')}</button>}</>
}

// ---------- the waiting basket ----------
export const letWait = (n: string, a: number, c: Cat) => { const w = newWish(n, a, c, app().today); changeBook(d => { (d.basket ??= []).push(w) }); toast(t('tWaits', { d: dShort(w.ask) }), () => changeBook(d => { d.basket = d.basket?.filter(x => x.id !== w.id) })) }
export function Basket({ change }: { change: Change }) {
  const s = useApp(), b = book(), [add, setAdd] = useState(false), [n, setN] = useState(''), [v, setV] = useState(''), a = num(v), l = waitingFor(b), kept = keptBy(b, s.today)
  return <section id="basket" className="panel"><h2>{t('basket')}</h2>
    {kept.n > 0 && <p className="kept"><span className="num mid">{money(kept.a, b.cur)}</span>{t('keptYear', { n: kept.n })}</p>}
    {!l.length && <p className="dimt">{t('basketHint')}</p>}
    {l.map(w => <div className="wish" key={w.id}><span className="wool"><Ball c={COL[w.c]} /></span><span>{wishName(w)}<small>{w.ask <= s.today ? t('askNow') : t('askOn', { d: dShort(w.ask) })}</small></span><b>{money(w.a, b.cur)}</b><div className="row"><WishButtons w={w} change={change} quiet={w.ask > s.today} /></div></div>)}
    {!add ? <button className="line" id="addwish" onClick={() => setAdd(true)}>{t('addWish')}</button> : <form className="log" onSubmit={e => { e.preventDefault(); if (!a || !n.trim()) return; setAdd(false); letWait(n, a, guessCat(n)); setN(''); setV('') }}>
      <label>{t('tempting')}<input id="wishn" autoFocus maxLength={40} autoComplete="off" value={n} onChange={e => setN(e.target.value)} /></label><label>{t('price')}<input id="wisha" inputMode="decimal" placeholder="0" value={v} onChange={e => setV(e.target.value)} /></label>
      <button className="line" disabled={!a || !n.trim()}>{t('letWait')}</button></form>}</section>
}

// ---------- was it worth it ----------
export function Worth() {
  const s = useApp(), b = book(), w = worth(b), top = w.cats[0]
  if (!w.n) { const d = firstAsk(b, s.today); return <section id="worth" className="panel"><h2>{t('worthTitle')}</h2><p className="dimt">{!d ? t('worthNone') : d > s.today ? t('worthFirst', { d: dShort(d) }) : t('worthNow')}</p></section> }
  return <section id="worth" className="panel"><h2>{t('worthTitle')}</h2>
    {!top ? <p>{t('worthSoon')}</p> : <><p className="big">{top.no / (top.yes + top.no) >= .25 ? t('worthTop', { n: top.no, m: top.yes + top.no, c: t(top.c) }) : t('worthGood')}</p><p className="dimt">{t('worthKey')}</p>
      {w.cats.map(x => <div className="bar" key={x.c}><span>{t(x.c)}</span><span><i style={{ width: x.yes / (x.yes + x.no) * 100 + '%', background: COL[x.c] }} /></span><b>{t('worthOf', { n: x.yes, m: x.yes + x.no })}</b></div>)}
      {w.lost > 0 && <p className="dimt">{t('worthLost', { a: money(w.lost, b.cur) })}</p>}</>}</section>
}

// ---------- pulling out a colour ----------
export function PullOut({ p, open, onClose }: { p: Period; open: boolean; onClose: () => void }) { return <Modal open={open} onClose={onClose} title={t('pull')}><Pull p={p} /></Modal> }
function Pull({ p }: { p: Period }) {
  const s = useApp(), b = book(), pr = profile(), cats = story(p, s.today).cats.map(x => x.c), [c, setC] = useState<Cat | null>(null), [cut, setCut] = useState(1), [at, setAt] = useState(0), raf = useRef(0), m = (n: number) => money(n, b.cur)
  const r = useMemo(() => (c ? pullOut(b, p, s.today, c, cut) : null), [b, p, s.today, c, cut])
  const both = useRef<{ k: string; a: HTMLCanvasElement; b: HTMLCanvasElement | null }>(null)
  useEffect(() => {
    if (!c) return
    if (matchMedia('(prefers-reduced-motion:reduce)').matches) return setAt(1)
    const t0 = performance.now(), step = (now: number) => { const v = Math.min(1, (now - t0) / 1100); setAt(v); if (v < 1) raf.current = requestAnimationFrame(step) }
    setAt(0); raf.current = requestAnimationFrame(step); return () => cancelAnimationFrame(raf.current)
  }, [c, cut])
  return <><p className="soft">{t('pullHint')}</p>
    <div className="row" role="group" aria-label={t('wool')}>{cats.map(k => <button key={k} className="chipc" aria-pressed={c === k} onClick={() => setC(k)}><i style={{ background: COL[k] }} />{t(k)}</button>)}</div>
    {r && c && <><div className="row"><button className={cut === 1 ? 'pri' : 'line'} aria-pressed={cut === 1} onClick={() => setCut(1)}>{t('pullAll')}</button><button className={cut === 1 ? 'line' : 'pri'} aria-pressed={cut !== 1} onClick={() => setCut(.5)}>{t('pullHalf')}</button></div>
      <div aria-live="polite" id="pulled"><p className="num mid">{m(r.saved)}</p><p>{t('pullMore')}</p>
        <ul>{r.tidy > 0 && <li>{t('pullTidy', { n: r.tidy })}</li>}{r.pics > 0 && <li>{t('pullPics', { n: r.pics })}</li>}{r.year > 0 && <li>{t('pullYear', { a: m(r.year) })}</li>}{r.goal && r.goal.sooner > 0 && <li>{t('pullGoal', { g: r.goal.n, n: r.goal.sooner })}</li>}</ul></div></>}
    <Knit className="scarf still" label={t('pull')} deps={[p, r, at, pr.look]} draw={(cv, w) => {
      const W = Math.min(w, 340), k = [W, c, cut, isDark(), p.start].join(), o = { look: pr.look, width: W, chart: false }
      if (both.current?.k !== k) { const x = document.createElement('canvas'), y = r ? document.createElement('canvas') : null; paintScarf(x, p, calc(p, s.today), o); if (y && r) paintScarf(y, r.q, calc(r.q, s.today), o); both.current = { k, a: x, b: y } }
      const { a, b: z } = both.current, cx = cv; cx.width = a.width; cx.height = a.height; cx.style.height = a.style.height; cx.style.width = W + 'px'
      const g = cx.getContext('2d')!, y = z ? Math.round(a.height * at) : 0; if (y < a.height) g.drawImage(a, 0, y, a.width, a.height - y, 0, y, a.width, a.height - y); if (z && y) g.drawImage(z, 0, 0, a.width, y, 0, 0, a.width, y)
    }} /></>
}

// ---------- big days ahead ----------
export function BigDays({ p }: { p: Period }) {
  const s = useApp(), b = book(), [add, setAdd] = useState(false), l = (b.days ?? []).filter(h => h.d > s.today).sort((x, y) => (x.d < y.d ? -1 : 1))
  const end = (h: BigDay, drop: boolean) => { const old = structuredClone(book().days), got = putAside(book(), h, s.today); changeBook(d => endDay(d, h.id, s.today, drop)); toast(t(drop ? 'tDropped' : 'tUseNow', { a: money(got, b.cur) }), () => changeBook(d => { d.days = old; syncDays(d) })) }
  return <section id="bigdays" className="panel"><h2>{t('bigDays')}</h2>
    {!l.length && <p className="dimt">{t('bigHint')}</p>}
    {l.map(h => { const got = putAside(b, h, s.today); return <div className="big1" key={h.id}><div className="row between head"><b>{h.n}</b><span className="soft">{dShort(h.d)}</span><RowMenu title={h.n} acts={[...(got > 0 ? [{ label: t('useNow'), run: () => end(h, false) }] : []), { label: t('dropIt'), run: () => end(h, true), danger: true }]} /></div><span className="meter"><i style={{ width: Math.min(100, got / h.a * 100) + '%' }} /></span>
      <p className="soft small">{t('bigGot', { a: money(got, b.cur), b: money(h.a, b.cur), p: money(h.per, b.cur) })}</p></div> })}
    <button className="line" id="addbig" onClick={() => setAdd(true)}>{t('addBig')}</button>
    <Modal open={add} onClose={() => setAdd(false)} title={t('addBig')}><BigForm p={p} done={() => setAdd(false)} /></Modal></section>
}
function BigForm({ p, done }: { p: Period; done: () => void }) {
  const s = useApp(), b = book(), m = (n: number) => money(n, b.cur), list = useMemo(() => feasts(s.today).sort((x, y) => (x.d < y.d ? -1 : 1)), [s.today]), [kind, setKind] = useState('own'), [n, setN] = useState(''), [d, setD] = useState(''), [v, setV] = useState(''), a = num(v)
  const first = addDays(s.today, 2), ready = a > 0 && d >= first && !!n.trim(), next = addDays(s.today, 1), h = ready ? planDay(n, kind, d, a, s.today) : null
  // The effect on tomorrow is worked out with the same sums the app uses every day.
  const was = calc(p, s.today).at[next]?.allow, now = h && was !== undefined ? (() => { const c = structuredClone(b); (c.days ??= []).push(h); syncDays(c); return calc(c.periods[p.start], s.today).at[next].allow })() : undefined, tight = now !== undefined && now <= .005
  return <form className="form" onSubmit={e => { e.preventDefault(); if (!h || tight) return; changeBook(x => { (x.days ??= []).push(h); syncDays(x) }); toast(t('tBig', { p: m(h.per) })); done() }}>
    <div className="row">{list.map(f => <button type="button" key={f.kind} className="chipc" aria-pressed={kind === f.kind} onClick={() => { setKind(f.kind); setN(t('f_' + f.kind)); setD(f.d) }}>{t('f_' + f.kind)}</button>)}</div>
    <label>{t('bigName')}<input id="bign" maxLength={40} placeholder={t('bigPh')} value={n} onChange={e => { setN(e.target.value) }} /></label>
    <div className="two eq"><label>{t('bigDate')}<input id="bigd" type="date" min={first} value={d} onChange={e => setD(e.target.value)} /></label><label>{t('bigCost')} ({sym(b.cur)})<input id="biga" inputMode="decimal" placeholder="0" value={v} onChange={e => setV(e.target.value)} /></label></div>
    {['ramadan', 'eidf', 'eida'].includes(kind) && <small>{t('moon')}</small>}
    <p aria-live="polite" id="bigsay">{h ? <>{t('bigPer', { p: m(h.per) })} {tight ? t('bigTight') : now !== undefined ? t('bigFrom', { a: m(was!), b: m(now) }) : ''}</> : t('bigNeed')}</p>
    <button className="pri" disabled={!ready || tight}>{t('startSaving')}</button></form>
}
