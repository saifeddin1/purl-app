import { useEffect, useRef, useState } from 'react'
import { COL, calc, sorted, story, type Look, type Period } from '../shared/logic'
import { paintScarf, paintSwatch, setup, type Geo } from './knit'
import { app, book, changeBook, profile, toast, useApp } from './store'
import { comma, dMonth, dMonthYear, dShort, lang, money, t } from './i18n'
import { Ball, Knit, Modal, PatternArt, saveFile } from './ui'
import { deck, current, slotOf, stitches, streak } from '../shared/logic'
import { seasonPatterns } from '../shared/patterns'
import { visit } from './route'
import { PlanForm } from './Plan'
import { PullOut } from './Extras'

const label = (p: Period) => dMonthYear(+p.start.slice(8) > 15 ? p.end : p.start)
const month = (p: Period) => dMonth(+p.start.slice(8) > 15 ? p.end : p.start)
const yearOf = (p: Period) => (+p.start.slice(8) > 15 ? p.end : p.start).slice(0, 4)
const monthNo = (p: Period) => +(+p.start.slice(8) > 15 ? p.end : p.start).slice(5, 7) - 1
const css = (v: string) => getComputedStyle(document.documentElement).getPropertyValue(v).trim()

function paintBlanket(g: CanvasRenderingContext2D, R: number, ps: Period[], today: string, look: Look, x: number, y: number, W: number) {
  const gap = W * .012, s = (W - gap * 5) / 4
  for (let i = 0; i < 12; i++) {
    const X = x + gap + (i % 4) * (s + gap), Y = y + gap + Math.floor(i / 4) * (s + gap), p = ps.find(q => monthNo(q) === i)
    if (p) paintSwatch(g, R, p, today, look, X, Y, s, s)
    else { g.strokeStyle = getComputedStyle(document.body).color; g.globalAlpha = .35; g.lineWidth = Math.max(1.5, s * .012); g.setLineDash([s * .05, s * .04]); g.strokeRect(X + 2, Y + 2, s - 4, s - 4); g.setLineDash([]); g.globalAlpha = 1 }
    if (!p) { g.fillStyle = getComputedStyle(document.body).color; g.globalAlpha = .8; g.font = `600 ${Math.max(12, s * .13)}px Figtree, "Alexandria", sans-serif`; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillText(new Intl.DateTimeFormat(lang(), { month: 'short' }).format(new Date(2027, i, 15)), X + s / 2, Y + s / 2); g.globalAlpha = 1 }
  }
  return gap * 4 + s * 3
}
/** The picture people share. It shows the knitting and no amounts. */
export async function shareImage(kind: 'scarf' | 'blanket', ps: Period[], title: string) {
  await Promise.all([600, 800].flatMap(w => ['"Bricolage Grotesque"', '"Alexandria"'].map(f => document.fonts.load(`${w} 40px ${f}`, title + 'Aa'))).concat(document.fonts.load('600 30px Figtree')))
  const cv = document.createElement('canvas'), W = 1080, H = 1350, today = app().today, look = profile().look, { g, R } = setup(cv, W, H, 1)
  const ink = getComputedStyle(document.body).color; g.fillStyle = css('--bg'); g.fillRect(0, 0, W, H); g.fillStyle = ink; g.textAlign = 'center'; g.direction = lang() === 'ar' ? 'rtl' : 'ltr'
  const font = (n: number, w = 800) => (g.font = `${w} ${n}px "Bricolage Grotesque", "Alexandria", sans-serif`)
  let size = 76; font(size); while (g.measureText(title).width > W - 120) font(--size); g.fillText(title, W / 2, 130)
  if (kind === 'blanket') paintBlanket(g, R, ps, today, look, 90, 300, 900)
  else {
    const c = document.createElement('canvas'), p = ps[0], C = calc(p, today), want = 1000
    let w = 620; paintScarf(c, p, C, { look, width: w, chart: false, labels: false, R: 2 }); const h = c.height / 2
    if (h > want) { w = Math.round(w * want / h); } else if (h < 620) w = Math.min(900, Math.round(w * 620 / h))
    paintScarf(c, p, C, { look, width: w, chart: false, labels: false, R: 2 }); const y = 190 + Math.max(0, (want - c.height / 2) / 2)
    g.drawImage(c, (W - w) / 2, y, w, c.height / 2); const names = [...new Set(C.pics.map(z => t('p_' + z.id)))].join(comma())
    if (names) { font(38, 600); g.fillText(names, W / 2, 1262) }
  }
  font(34, 600); g.globalAlpha = .75; g.fillText(t('madeWith'), W / 2, 1318)
  return new Promise<Blob>(r => cv.toBlob(b => r(b!), 'image/png'))
}
function ShareModal({ make, onClose, name }: { make: (() => Promise<Blob>) | null; onClose: () => void; name: string }) {
  const [img, setImg] = useState<{ url: string; blob: Blob } | null>(null)
  useEffect(() => { if (!make) return; let url = '', dead = false; void make().then(b => { if (dead) return; url = URL.createObjectURL(b); setImg({ url, blob: b }) }); return () => { dead = true; if (url) URL.revokeObjectURL(url); setImg(null) } }, [make])
  const file = img && new File([img.blob], name, { type: 'image/png' }), can = file && navigator.canShare?.({ files: [file] })
  return <Modal open={!!make} onClose={onClose} title={t('share')}><p className="soft">{t('shareHint')}</p>{img && <img className="shot" src={img.url} alt={t('share')} />}<div className="row">{can && <button className="pri" onClick={() => navigator.share({ files: [file!] }).catch(() => {})}>{t('share')}</button>}<button className={can ? 'line' : 'pri'} disabled={!img} onClick={() => saveFile(img!.blob, name)}>{t('download')}</button></div></Modal>
}

const Stat = ({ n, l, id, open }: { n: number; l: string; id?: string; open: () => void }) => <button type="button" className="stat" id={id} onClick={open}><b>{n}</b>{l}</button>
export function Scarves() {
  const s = useApp(), b = book(), pr = profile(), list = sorted(b), years = [...new Set(list.map(yearOf))].sort().reverse()
  const [open, setOpen] = useState<string | null>(null), [tell, setTell] = useState<string | null>(null), [plan, setPlan] = useState<string | null>(null), [sure, setSure] = useState(false), [pull, setPull] = useState<string | null>(null), [share, setShare] = useState<{ make: () => Promise<Blob>; name: string } | null>(null)
  const p = open ? b.periods[open] : null, [info, setInfo] = useState(false)
  const now = current(b, s.today), rest = list.filter(q => q.start !== now?.start)
  return <div className="page scarfpage">
      <h1>{t('drawer')}</h1>
      <div className="stats"><Stat n={streak(pr, s.today)} l={t('streakL')} id="streak" open={() => setInfo(true)} /><Stat n={pr.spares} l={t('sparesL')} open={() => setInfo(true)} /><Stat n={now ? calc(now, s.today).needles : 0} l={t('needlesL')} id="needles" open={() => setInfo(true)} /></div>
      <a className="shopline" href="/shop">{t('shopLine', { n: stitches(pr) })}</a>
      <Modal open={info} onClose={() => setInfo(false)} title={t('howStreaks')}><p>{t('rules')}</p></Modal>
      {!list.length && <p>{t('noScarf')}</p>}
      {now && <Current p={now} onStory={() => setTell(now.start)} onPull={() => setPull(now.start)} onPlan={() => setPlan(now.start)} onShare={() => setShare({ make: () => shareImage('scarf', [now], t('myScarf', { m: month(now) })), name: `purl-${now.start}.png` })} />}
      {rest.length > 0 && <h2>{t('earlier')}</h2>}
      <div className="cards scarves">{rest.map(q => { const C = calc(q, s.today); return <button key={q.start} className="card" onClick={() => { setSure(false); setOpen(q.start) }}><Knit className="swatch" deps={[q, pr.look, s.today]} draw={(cv, w) => { const { g, R } = setup(cv, w, w * 1.15); cv.style.height = w * 1.15 + 'px'; paintSwatch(g, R, q, s.today, pr.look, 0, 0, w, w * 1.15) }} /><span className="cname">{label(q)}</span><small>{t('pictures', { n: C.pics.length })}{comma()}{t('kept', { a: money(C.left, b.cur) })}</small></button> })}</div>
    {years.map(y => { const ps = list.filter(q => yearOf(q) === y); return <section className="blanket panel" key={y}><div><h2>{t('blanket', { y })}</h2><p>{t('blanketHint')}</p><p className="num mid" dir="ltr">{ps.length} / 12</p><button className="line" onClick={() => setShare({ make: () => shareImage('blanket', ps, t('myBlanket', { y })), name: `purl-${y}.png` })}>{t('share')}</button></div>
      <Knit label={t('blanket', { y })} deps={[b, pr.look, s.today, pr.lang]} draw={(cv, w) => { const h = w * .762, { g, R } = setup(cv, w, h); paintBlanket(g, R, ps, s.today, pr.look, 0, 0, w) }} /></section> })}
    <Modal open={!!p && !tell && !share && !plan && !pull} onClose={() => setOpen(null)} title={p ? label(p) : ''}>{p && <><Knit className="scarf" label={label(p)} deps={[p, pr.look]} draw={(cv, w) => { paintScarf(cv, p, calc(p, s.today), { look: pr.look, width: Math.min(w, 420), chart: false }) }} />
      <div className="row"><button className="pri" onClick={() => setTell(p.start)}>{t('story')}</button><button className="line" onClick={() => setShare({ make: () => shareImage('scarf', [p], t('myScarf', { m: month(p) })), name: `purl-${p.start}.png` })}>{t('share')}</button><a className="btn line" href={`/today?d=${p.end < s.today ? p.end : s.today}`}>{t('open')}</a><button className="line" onClick={() => setPlan(p.start)}>{t('editPlan')}</button>{p.sp.length > 0 && <button className="line" onClick={() => setPull(p.start)}>{t('pull')}</button>}
        <button className="text" onClick={() => { if (!sure) return setSure(true); const old = p; setOpen(null); changeBook(d => { delete d.periods[old.start] }); toast(t('unravelled'), () => changeBook(d => { d.periods[old.start] ??= old })) }}>{t(sure ? 'unravelSure' : 'unravel')}</button></div></>}</Modal>
    <Modal open={!!plan} onClose={() => setPlan(null)} title={t('editPlan')}>{plan && <PlanForm startKey={plan} done={() => setPlan(null)} />}</Modal>
    {pull && b.periods[pull] && <PullOut p={b.periods[pull]} open onClose={() => setPull(null)} />}
    <ShareModal make={share?.make ?? null} name={share?.name ?? ''} onClose={() => setShare(null)} />
    {tell && b.periods[tell] && <Story p={b.periods[tell]} onClose={() => setTell(null)} onShare={() => { const q = b.periods[tell]; setTell(null); setShare({ make: () => shareImage('scarf', [q], t('myScarf', { m: month(q) })), name: `purl-${q.start}.png` }) }} />}
  </div>
}

/** The scarf on the needles: tap a row to go to that day. */
function Current({ p, onStory, onShare, onPull, onPlan }: { p: Period; onStory: () => void; onShare: () => void; onPull: () => void; onPlan: () => void }) {
  const s = useApp(), b = book(), pr = profile(), C = calc(p, s.today), geo = useRef<Geo | null>(null), [pics, setPics] = useState(false)
  const slot = slotOf(p, s.today < p.end ? s.today : p.end), picId = p.pics[slot.w], caption = !slot.full ? t('border') : t('knitting', { p: t('p_' + (picId ?? 'star')), n: slot.pos + 1 })
  const canSwap = slot.full && !C.days.slice(slot.w * 7, slot.w * 7 + 7).some(d => d.closed)
  return <section className="panel current">
    <div><h2>{label(p)}</h2><p className="soft small">{t('onNeedles')} · {t('pictures', { n: C.pics.length })}{comma()}{t('kept', { a: money(C.left, b.cur) })}</p></div>
    <p className="soft" id="cap">{caption}{canSwap && <button className="text" id="swap" onClick={() => setPics(true)}>{t('changePic')}</button>}</p>
    <Knit className="scarf" label={caption} deps={[p, s.today, pr.look]} draw={(cv, w) => { geo.current = paintScarf(cv, p, C, { look: pr.look, width: Math.min(w, 470) }) }} onClick={e => { const g = geo.current; if (!g) return; const y = e.nativeEvent.offsetY - g.y0, i = g.top - Math.floor(y / g.dh); if (y >= 0 && i >= 0 && i <= g.top) visit('/today?d=' + g.days[i].d) }} />
    <div className="row"><button className="pri" onClick={onStory}>{t('story')}</button><button className="line" onClick={onShare}>{t('share')}</button><button className="line" onClick={onPlan}>{t('editPlan')}</button>{p.sp.length > 0 && <button className="line" onClick={onPull}>{t('pull')}</button>}</div>
    <Modal open={pics} onClose={() => setPics(false)} title={t('choosePic')} wide><div className="cards">{deck(pr, s.today).map(id => <button key={id} className="card" aria-pressed={id === picId} onClick={() => { const k = p.start, w = slot.w; changeBook(d => { d.periods[k].pics[w] = id }); setPics(false) }}><PatternArt id={id} look={pr.look} /><span className="cname">{t('p_' + id)}</span>{seasonPatterns(s.today).includes(id) && <small>{t('season')}</small>}</button>)}</div></Modal>
  </section>
}

function Story({ p, onClose, onShare }: { p: Period; onClose: () => void; onShare: () => void }) {
  const s = useApp(), b = book(), pr = profile(), S = story(p, s.today), m = (n: number) => money(n, b.cur), [i, setI] = useState(0), ref = useRef<HTMLDialogElement>(null)
  useEffect(() => { ref.current?.showModal() }, [])
  const W = S.bestWeek, slides = !S.tidy && !S.spent && !S.free ? [<p className="big" key="x">{t('noStory')}</p>] : [
    <div key="a"><Knit className="tile" deps={[p]} draw={(cv, w) => { const { g, R } = setup(cv, w, w * .7); paintSwatch(g, R, p, s.today, pr.look, 0, 0, w, w * .7) }} /><h2>{t('s_intro', { m: month(p) })}</h2>{!S.over && <p>{t('s_so')}</p>}</div>,
    <div key="b"><p className="num huge">{S.tidy}</p><p className="big">{t('s_tidy', { n: S.days })}</p><p>{t('s_best', { n: S.best })}</p></div>,
    <div key="c"><p className="num huge">{S.free}</p><p className="big">{t('s_free')}</p></div>,
    W && <div key="d"><p className="big">{t('s_week')}</p><p className="num mid">{dShort(W.from)} – {dShort(W.to)}</p><p>{t('s_weekSub', { t: W.tidy, a: m(W.spent) })}</p></div>,
    S.cats[0] && <div key="e"><div className="ball"><Ball c={COL[S.cats[0].c]} /></div><p className="big">{t('s_top', { c: t(S.cats[0].c) })}</p><p>{t('s_topSub', { a: m(S.cats[0].a), b: m(S.spent) })}</p></div>,
    <div key="f"><p className="big">{S.pics.length ? t('s_pics') : t('s_nopic')}</p><div className={S.pics.length > 1 ? 'mini' : 'mini one'}>{S.pics.map(x => <PatternArt key={x.w} id={x.id} look={pr.look} />)}</div></div>,
    <div key="g"><p className="num mid">{m(S.left)}</p><p className="big">{t(S.over ? 's_left' : 's_leftNow')}</p><button className="line" onClick={onShare}>{t('share')}</button></div>,
  ].filter(Boolean)
  const last = i >= slides.length - 1
  return <dialog ref={ref} className="story" onClose={onClose} aria-label={t('story')} onKeyDown={e => { const f = lang() === 'ar' ? 'ArrowLeft' : 'ArrowRight', k = lang() === 'ar' ? 'ArrowRight' : 'ArrowLeft'; if (e.key === f && !last) setI(i + 1); if (e.key === k && i) setI(i - 1) }}>
    <div className="steps">{slides.map((_, k) => <i key={k} className={k <= i ? 'on' : ''} />)}</div>
    <button className="icon" onClick={onClose} aria-label={t('close')}>×</button>
    <div className="slide" aria-live="polite">{slides[i]}</div>
    <div className="row between"><button className="line" disabled={!i} onClick={() => setI(i - 1)}>{t('back')}</button><button className="pri" autoFocus onClick={() => (last ? onClose() : setI(i + 1))}>{t(last ? 'close' : 'next')}</button></div>
  </dialog>
}
