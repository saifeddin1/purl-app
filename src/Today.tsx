import { onRoute, visit } from './route'
import { useEffect, useRef, useState } from 'react'
import { addDays, daysBetween, isDate } from '../shared/dates'
import { CATS, COL, calc, current, guessCat, level, num, paceOf, parseEntry, parseReceipt, repeats, slotOf, sorted, story, streak, uid, type Book, type Cat, type Period, type Pin, type Spend } from '../shared/logic'
import { isPrefix, sayExample } from '../shared/currency'
import { cells, baseColor, paintRow, paintSwatch, setup, type Anim } from './knit'
import { act, app, book, bookId, changeBook, changeProfile, me, profile, set, toast, useApp } from './store'
import { dLong, dMonth, dShort, money, n2, sym, t } from './i18n'
import { CatArt, type Mood } from './cat'
import { meow } from './meow'
import { Ball, Knit, Modal } from './ui'
import { PlanForm } from './Plan'
import { CatSays, letWait, outOnCard } from './Extras'
import { useWeekQuests } from './Quests'
import { SpendRow, newestFirst, removeSpend } from './purchases'

const dayInUrl = () => { const d = new URLSearchParams(location.search).get('d'); return isDate(d) ? d : null }
type Read = { a: number; c: Cat; n: string } | null
export function Today() {
  const s = useApp(), b = book(), pr = profile(), cur = current(b, s.today)
  const [at, setAt] = useState(dayInUrl), sel = at ?? s.today, [amt, setAmt] = useState(''), [note, setNote] = useState(''), [read, setRead] = useState<Read>(null), [editId, setEdit] = useState<string | null>(null), [busy, setBusy] = useState<'' | 'mic' | 'ocr'>(''), [info, setInfo] = useState(false), [, hush] = useState(0)
  const [anim, setAnim] = useState<Anim | null>(null), input = useRef<HTMLInputElement>(null), raf = useRef(0)
  const mood = useMood()
  useWeekQuests()
  // The day being looked at is part of the address, so back, forward, reload and links all work. No day means today.
  useEffect(() => { const f = () => { const d = dayInUrl(); setAt(d); setEdit(id => (Object.values(book().periods).some(q => q.sp.some(i => i.id === id && i.d === (d ?? app().today))) ? id : null)) }; return onRoute(f) }, [])
  useEffect(() => { setEdit(null); setAmt('') }, [bookId()])
  useEffect(() => () => cancelAnimationFrame(raf.current), [])
  // Asked to edit a purchase from another page: put it back in the boxes.
  useEffect(() => {
    const id = new URLSearchParams(location.search).get('edit'); if (!id) return
    const i = Object.values(book().periods).flatMap(q => q.sp).find(x => x.id === id)
    if (i) { fillFrom(i); visit('/today?d=' + i.d, true) }
  }, [location.search])
  // The day being looked at decides the month, so yesterday stays reachable after a new month starts.
  const p = cur && (Object.values(b.periods).find(q => q.from <= sel && sel <= q.end) ?? cur)
  if (!p) return <div className="page"><h1>{t('planTitle')}</h1><p>{t('pitch')}</p><section className="panel"><PlanForm key={bookId()} /></section></div>

  const C = calc(p, s.today), edge = s.today < p.end ? s.today : p.end, day = sel < p.from ? p.from : sel > edge ? edge : sel, before = sorted(b).find(q => q.end < p.from), after = sorted(b).filter(q => q.from > p.end && q.from <= s.today).at(-1), x = C.at[day] ?? C.days[0], isToday = day === s.today
  // An amount typed by hand wins over one read from a sentence in the note.
  const a = amt ? num(amt) : read?.a ?? 0, noteText = !amt && read ? read.n : note.trim(), hint = !amt && read?.a ? read.c : null
  const m = (n: number) => money(n, b.cur)
  const gp = editId ? { ...p, sp: p.sp.filter(i => i.id !== editId) } : p, G = a ? calc(gp, s.today, { d: day, a, c: 'other' }) : null, base = baseColor(pr.look.base)
  const ghost = G && !anim ? (() => { const g = cells(p, G.at[day], base, true), n = cells(p, x, base, true), c = cells(p, x, base); return g.map((v, i) => (v !== n[i] ? 'x' : c[i])) })() : null
  const rest = C.N - 1 - daysBetween(p.from, day), left = x.allow - x.spent, waiting = C.days.filter(d => d.waiting), slot = slotOf(p, edge), picId = p.pics[slot.w]

  /** Runs a change on this month, plays the knitting, and says what was earned. */
  const change = (f: (q: Period, d: Book) => void, msg: string, undo?: (q: Period, d: Book) => void, logged = false) => {
    const was = cells(p, x, base), lv = level(pr), sk = pr.skeins, st = streak(pr, s.today), key = p.start
    act(d => { const q = d.periods[key]; if (q) f(q, d) }, logged)
    const q = book().periods[key], C1 = calc(q, s.today), pr1 = profile(), st1 = streak(pr1, s.today), fresh = C1.pics.find(z => !C.pics.some(o => o.w === z.w))
    // Overspending upsets the cat, whether by a purchase or by closing an overspent row. Closing or mending a row pleases it.
    const y = C1.at[day], closed = q.done.length > p.done.length
    if (y.over && !y.mended && (y.spent > x.spent || !x.over || closed)) { set({ feel: 'sad' }); meow('upset') }
    else if (closed || q.mend.length > p.mend.length) { set({ feel: 'happy' }); meow('happy') }
    toast(fresh ? t('tPicture', { p: t('p_' + fresh.id) }) : level(pr1) > lv ? t('tLevel', { l: t('l' + level(pr1)) }) : pr1.skeins > sk ? t('tSkein') : C1.needles > C.needles ? t('tNeedle') : st1 > st && st1 % 7 === 0 ? t('tStreak', { n: st1 }) : msg, undo && (() => changeBook(d => { const q = d.periods[key]; if (q) undo(q, d) })))
    if (matchMedia('(prefers-reduced-motion:reduce)').matches) return
    cancelAnimationFrame(raf.current); const t0 = performance.now(), step = (now: number) => { const v = (now - t0) / 800; if (v >= 1.12) return setAnim(null); setAnim({ d: day, was, t: Math.max(0, v) }); raf.current = requestAnimationFrame(step) }
    setAnim({ d: day, was, t: 0 }); raf.current = requestAnimationFrame(step)
  }
  const clear = () => { setAmt(''); setNote(''); setRead(null); setEdit(null) }
  function fillFrom(i: Spend) { setEdit(i.id); setAmt(String(i.a)); setNote(i.n ?? ''); setRead(null); input.current?.focus() }
  const log = (c: Cat, av = a, nv = noteText) => {
    if (!av) return input.current?.focus()
    if (editId) { const id = editId, old = p.sp.find(i => i.id === id)!; change(q => { const i = q.sp.find(i => i.id === id); if (i) Object.assign(i, { a: av, c, n: nv, d: day }) }, t('tChanged'), q => { const i = q.sp.find(i => i.id === id); if (i) Object.assign(i, old) }) }
    else { const sp: Spend = { id: uid(), d: day, a: av, c, n: nv, by: me().id }; change(q => void q.sp.push(sp), t('tLogged', { a: m(av) }), q => { q.sp = q.sp.filter(i => i.id !== sp.id) }, true) }
    clear()
  }
  // Typing fills the amount and the wool right away. Enter then moves to the suggested wool, which saves it.
  const sentence = (text: string) => { setNote(text); const e = text.trim() ? parseEntry(text) : null; setRead(e?.a ? e : null) }
  const finishRead = (e: Read) => { if (!e) return; if (e.a) document.querySelector<HTMLElement>(`.yarns [data-c=${e.c}]`)?.focus(); else { toast(t('readNo')); input.current?.focus() } }
  const go = (d: string) => { visit(d === s.today ? '/today' : '/today?d=' + d); setEdit(null) }

  const say = G ? (() => { const y = G.at[day], l = y.allow - y.spent, nx = rest ? Math.max(0, y.after / rest) : 0; return l >= -.005 ? t('sayLeaves', { a: m(Math.max(0, l)) }) : t('sayOver', { a: m(-l), b: m(nx) }) })()
    : x.mended ? t('sayMended') : x.over ? t('sayWasOver', { a: m(-left), b: m(rest ? Math.max(0, x.after / rest) : 0) }) : x.closed ? (rest ? t('sayDone', { a: m(Math.max(0, x.after / rest)) }) : t('sayEnd', { a: m(C.left) })) : x.spent ? t('saySpent', { a: m(x.spent), b: m(x.allow) }) : t('sayFresh')
  const warn = G ? G.at[day].over : x.over && !x.mended
  const pace = isToday && p === cur && !G && !warn ? paceOf(b, p, s.today) : null
  const paceLine = !pace ? '' : pace.kind === 'ok' ? t('paceOk', { e: dShort(p.end) }) : pace.kind === 'learn' ? t('paceLearn') : outOnCard(p, s.today) ? '' : t('paceOut', { d: dShort(pace.d) })
  const caption = !slot.full ? t('border') : t('knitting', { p: t('p_' + (picId ?? 'star')), n: slot.pos + 1 })
  const quick: (Pin & { pinned?: boolean })[] = [...b.pins.map(q => ({ ...q, pinned: true })), ...repeats(b, s.today)]
  const recent = newestFirst(p).slice(0, 3)
  const corner = <CatCorner done={!!C.at[s.today]?.closed} mood={mood} />

  return <div className="page today">
    <div className="main">
      <div className="row days"><button className="icon" aria-label={t('prevDay')} disabled={day <= p.from && !before} onClick={() => go(day > p.from ? addDays(day, -1) : before!.end)}>‹</button><strong id="dname">{isToday ? t('today') + ', ' : ''}{dLong(day)}</strong><button className="icon" aria-label={t('nextDay')} disabled={day >= edge && !after} onClick={() => go(day < edge ? addDays(day, 1) : after!.from)}>›</button></div>

      <section className="hero-card deep o1">
        <p className="soft">{left < -.005 ? t('overBy') : isToday ? (x.closed ? t('leftToday') : t('canSpend')) : t('leftThat')}</p>
        <p id="can" className={'num' + (left < -.005 && !x.mended ? ' hot' : '')} dir="ltr">{isPrefix(sym(b.cur)) && <small className="pre">{sym(b.cur)}</small>}{n2(Math.abs(left))}{!isPrefix(sym(b.cur)) && <small>{sym(b.cur)}</small>}</p>
        <p id="say" className={warn ? 'hot' : ''} aria-live="polite">{say}{paceLine && <span id="pace" className={pace?.kind === 'out' ? 'hot' : ''}> {paceLine}</span>}</p>
        <Knit className="strip" deps={[p, day, s.today, ghost?.join(), anim?.t, pr.look.base]} draw={(cv, w) => paintRow(cv, w, p, x, pr.look, ghost, anim)} />
        <p className="small soft"><b dir="ltr">{m(C.left)}</b> {t('leftMonth')}</p>
      </section>

      <section className="panel o3 composer">
        <div className="row between"><h2>{t('logIt')}</h2><span className="soft small">{t(isToday ? 'knitsToday' : 'knitsThat')}</span></div>
        {quick.length > 0 ? <div className="quick" aria-label={t('quick')}>{quick.map(q => <span key={q.id} className="chip"><button onClick={() => log(q.c, q.a, q.n)}><i style={{ background: COL[q.c] }} />{q.n || t(q.c)} <b>{n2(q.a)}</b></button><button className="pin" title={t(q.pinned ? 'unpin' : 'pin')} aria-label={`${t(q.pinned ? 'unpin' : 'pin')} ${q.n || t(q.c)}`} aria-pressed={!!q.pinned} onClick={() => changeBook(d => { if (q.pinned) d.pins = d.pins.filter(z => z.id !== q.id); else if (!d.pins.some(z => z.id === q.id)) d.pins.push({ id: q.id, n: q.n, a: q.a, c: q.c }) })}><Pinned on={!!q.pinned} /></button></span>)}</div> : <p className="soft small">{t('quickHint')}</p>}
        <div className="log">
          <div className="amount">{isPrefix(sym(b.cur)) && <span className="unit">{sym(b.cur)}</span>}<input id="amt" ref={input} inputMode="decimal" autoComplete="off" aria-label={t('amount')} placeholder={!amt && read?.a ? String(read.a) : '0'} className={!amt && read?.a ? 'read' : ''} value={amt} onChange={e => setAmt(e.target.value)} />{!isPrefix(sym(b.cur)) && <span className="unit">{sym(b.cur)}</span>}
            <SayIt busy={busy} setBusy={setBusy} onText={(text, done) => { setAmt(''); sentence(text); if (done) finishRead(parseEntry(text)) }} onScan={e => { setAmt(e.a ? String(e.a) : ''); setRead(null); setNote(e.n); finishRead(e) }} /></div>
          <form onSubmit={e => { e.preventDefault(); if (note.trim() && !amt) finishRead(parseEntry(note)); else document.querySelector<HTMLElement>('.yarns button')?.focus() }}><input id="note" maxLength={80} autoComplete="off" enterKeyHint="next" aria-label={t('note')} placeholder={busy === 'mic' ? t('listening') : busy === 'ocr' ? t('scanning') : t('noteOr', { x: sayExample(b.cur, pr.lang) })} value={note} onChange={e => sentence(e.target.value)} /></form>
        </div>
        <p className="soft small" aria-live="polite">{hint ? t('readOk', { c: t(hint) }) : editId ? t('pickEdit') : t('tapWool')}</p>
        <div className="yarns">{CATS.map(c => <button key={c} data-c={c} className={hint === c ? 'hint' : ''} onClick={() => log(c)}><Ball c={COL[c]} />{t(c)}</button>)}</div>
        {a > 0 && !editId && isToday && <button className="text" id="notyet" onClick={() => { letWait(noteText, a, hint ?? guessCat(noteText)); clear() }}>{t('xNotYet')}</button>}
        <div className="row">{!x.closed && <button id="fin" className="line" onClick={() => change(q => { if (!q.done.includes(day)) q.done.push(day) }, t('tFinished'), q => { q.done = q.done.filter(d => d !== day) })}>{t(x.spent ? 'finish' : isToday ? 'finishFree' : 'finishFreeThat')}</button>}
          {x.over && x.closed && !x.mended && C.needles > 0 && <button id="mend" className="pri" onClick={() => change(q => { if (!q.mend.includes(day)) q.mend.push(day) }, t('tMended'), q => { q.mend = q.mend.filter(d => d !== day) })}>{t('mend')}</button>}</div>
        {!x.closed && <p className="soft small">{t('finishHint')}</p>}
        {waiting.length > 0 && <div className="wait"><p>{t('waiting', { n: waiting.length })}</p><div className="row">{waiting.slice(-5).map(d => <button key={d.d} className="line" onClick={() => { go(d.d); input.current?.focus() }}>{dShort(d.d)}</button>)}<button id="none" className="line" onClick={() => { const l = waiting.map(d => d.d); change(q => { q.done = [...new Set([...q.done, ...l])] }, t('caughtUp'), q => { q.done = q.done.filter(d => !l.includes(d)) }) }}>{t('noneSpent')}</button></div></div>}
      </section>
    </div>

    <div className="aside">
      <div className="o2">{isToday && p === cur ? <CatSays key={bookId()} p={p} change={change} mood={mood} idle={corner} onHush={() => hush(n => n + 1)} /> : corner}</div>
      <div className="stats o4"><Stat n={streak(pr, s.today)} l={t('streakL')} id="streak" open={() => setInfo(true)} /><Stat n={pr.spares} l={t('sparesL')} open={() => setInfo(true)} /><Stat n={C.needles} l={t('needlesL')} id="needles" open={() => setInfo(true)} /></div>
      <section className="panel scarfcard o5">
        <Knit className="scarf" label={caption} deps={[p, s.today, anim?.t, pr.look.base]} draw={(cv, w) => { const h = w * 1.25, { g, R } = setup(cv, w, h); cv.style.height = h + 'px'; paintSwatch(g, R, p, s.today, pr.look, 0, 0, w, h) }} />
        <div><p className="soft small">{dMonth(+p.start.slice(8) > 15 ? p.end : p.start)}</p><p className="big" id="cap">{caption}</p><a href="/scarves">{t('openScarf')}</a></div>
      </section>
      <section className="panel o6"><div className="row between"><h2>{t('recent')}</h2><a href="/month">{t('seeAll')}</a></div>
        {recent.length ? <ul className="rows">{recent.map(i => <SpendRow key={i.id} p={p} i={i} date onEdit={i => { go(i.d); fillFrom(i) }} onRemove={i => { if (editId === i.id) clear(); removeSpend(p.start, i) }} />)}</ul> : <p className="soft">{t('firstBuy')}</p>}</section>
    </div>
    <Modal open={info} onClose={() => setInfo(false)} title={t('howStreaks')}><p>{t('rules')}</p></Modal>
  </div>
}
const Pinned = ({ on }: { on: boolean }) => <svg viewBox="0 0 20 20" width="18" height="18" aria-hidden="true"><path d="M7 2h6l-1 6 3 3v2H5v-2l3-3zM10 13v5" fill={on ? 'currentColor' : 'none'} stroke="currentColor" strokeWidth="1.7" strokeLinejoin="round" strokeLinecap="round" /></svg>
const Stat = ({ n, l, id, open }: { n: number; l: string; id?: string; open: () => void }) => <button type="button" className="stat" id={id} onClick={open}><b>{n}</b>{l}</button>

// ---------- say it or scan it ----------
function SayIt({ busy, setBusy, onText, onScan }: { busy: '' | 'mic' | 'ocr'; setBusy: (b: '' | 'mic' | 'ocr') => void; onText: (text: string, done: boolean) => void; onScan: (e: { a: number; c: Cat; n: string }) => void }) {
  const file = useRef<HTMLInputElement>(null), rec = useRef<any>(null), pr = profile()
  const mic = () => {
    const Rec = (window as any).SpeechRecognition ?? (window as any).webkitSpeechRecognition
    if (!Rec) return toast(t('noMic'))
    const r = new Rec(); let said = ''; rec.current = r
    r.lang = { en: 'en-US', fr: 'fr-FR', ar: 'ar-TN' }[pr.lang] ?? 'en-US'; r.interimResults = true
    r.onresult = (e: any) => { if (rec.current !== r) return; said = [...e.results].map((x: any) => x[0].transcript).join(' ').trim(); onText(said, false) }
    r.onerror = (e: any) => { if (rec.current === r && e.error !== 'aborted' && e.error !== 'no-speech') toast(t('noMic')) }
    // However it ends, by itself or with the stop button, what was heard so far is kept.
    r.onend = () => { if (rec.current !== r) return; rec.current = null; setBusy(''); if (said) onText(said, true) }
    onText('', false); setBusy('mic'); try { r.start() } catch { rec.current = null; setBusy('') }
  }
  /** Some browsers are slow to say they have stopped, so the button lets go after a moment whatever they do. */
  const stop = () => { const r = rec.current; if (!r) return; r.stop(); setTimeout(() => { if (rec.current === r) { r.onend(); r.abort() } }, 1500) }
  useEffect(() => () => { const r = rec.current; rec.current = null; r?.abort() }, [])
  const scan = async (f: File) => {
    setBusy('ocr')
    try {
      const { createWorker } = await import('tesseract.js'), o = location.origin
      const w = await createWorker(['eng', 'fra'], 1, { workerPath: o + '/ocr/worker/worker.min.js', corePath: o + '/ocr/core', langPath: o + '/ocr/lang', workerBlobURL: false })
      try { onScan(parseReceipt((await w.recognize(f)).data.text)) } finally { await w.terminate() }
    } catch (e) { console.error(e); toast(t('readNo')) } finally { setBusy('') }
  }
  return <span className="sayit">
    <button type="button" id="mic" className={busy === 'mic' ? 'stop' : ''} aria-label={t(busy === 'mic' ? 'stopMic' : 'speak')} title={t(busy === 'mic' ? 'stopMic' : 'speak')} onClick={busy === 'mic' ? stop : mic} disabled={busy === 'ocr'}><svg viewBox="0 0 24 24" aria-hidden="true">{busy === 'mic' ? <rect x="5" y="5" width="14" height="14" rx="3" /> : <><rect x="9" y="3" width="6" height="11" rx="3" /><path d="M5.500 11.500a6.500 6.500 0 0013 0M12 18v3M9 21h6" /></>}</svg></button>
    <button type="button" id="scan" className={busy === 'ocr' ? 'on' : ''} aria-label={t('scan')} title={t('scan')} onClick={() => file.current?.click()} disabled={!!busy}><svg viewBox="0 0 24 24" aria-hidden="true"><path d="M3.500 8V5.500a2 2 0 012-2H8M16 3.500h2.500a2 2 0 012 2V8M20.500 16v2.500a2 2 0 01-2 2H16M8 20.500H5.500a2 2 0 01-2-2V16M8 9h8M8 12h8M8 15h5" /></svg></button>
    <input ref={file} id="receipt" type="file" accept="image/*" hidden onChange={e => { const f = e.target.files?.[0]; e.target.value = ''; if (f) void scan(f) }} />
  </span>
}

// ---------- cat ----------
export function useMood(): Mood {
  const s = useApp(), [, tick] = useState(0), hour = new Date().getHours()
  useEffect(() => { const x = setTimeout(() => tick(n => n + 1), 5200); return () => clearTimeout(x) }, [s.play])
  return Date.now() - s.play < 5000 ? s.feel : hour >= 23 || hour < 6 ? 'sleep' : 'idle'
}
function CatCorner({ done, mood: m }: { done: boolean; mood: Mood }) {
  const s = useApp(), pr = profile(), [pet, setPet] = useState(0), [, tick] = useState(0)
  const last = sorted(book()).find(p => p.end < s.today && p.sp.length), scarf = last ? story(last, s.today).cats.slice(0, 3).map(c => c.c) : null
  useEffect(() => { const x = setTimeout(() => tick(n => n + 1), 3100); return () => clearTimeout(x) }, [pet])
  const petted = Date.now() - pet < 3000 && pet > s.play, mood = petted ? 'happy' : m
  const line = petted ? 'catPet' : mood === 'play' ? 'catPlay' : mood === 'sad' ? 'catSad' : mood === 'sleep' ? 'catSleep' : done ? 'catDone' : 'catHi'
  return <div className="cat panel"><button aria-label={pr.cat || t('theCat')} onClick={() => { setPet(Date.now()); meow('touch') }}><CatArt mood={mood} scarf={scarf} /></button><div>{pr.cat ? <strong>{pr.cat}</strong> : <CatName />}<p>{t(line)}{line === 'catHi' && last ? ' ' + t('catScarf', { m: dMonth(last.start) }) : ''}</p></div></div>
}
export function CatName() { const [v, set] = useState(profile().cat); return <form className="inline" onSubmit={e => { e.preventDefault(); const n = v.trim().slice(0, 20); if (n) changeProfile(p => { p.cat = n }) }}><input id="catname" aria-label={t('catName')} placeholder={t('catName')} maxLength={20} value={v} onChange={e => set(e.target.value)} /><button className="line">{t('saveBtn')}</button></form> }
