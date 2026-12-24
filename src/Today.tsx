import { onRoute, visit } from './route'
import { useEffect, useRef, useState } from 'react'
import { addDays, daysBetween, isDate, monday } from '../shared/dates'
import { CATS, COL, afford, calc, collectQuest, current, deck, dueSoon, billDate, guessCat, level, makeQuests, num, openSkein, paceOf, parseEntry, parseReceipt, questState, repeats, skeinPrize, slotOf, sorted, stitches, story, streak, uid, type Book, type Cat, type Period, type Pin, type Quest, type Spend } from '../shared/logic'
import { seasonPatterns } from '../shared/patterns'
import { cells, baseColor, paintRow, paintScarf, type Anim, type Geo } from './knit'
import { act, app, book, bookId, changeBook, changeProfile, me, profile, set, toast, useApp } from './store'
import { dLong, dMonth, dShort, money, n2, t } from './i18n'
import { CatArt } from './cat'
import { meow } from './meow'
import { Ball, Knit, Modal, PatternArt } from './ui'
import { PlanForm } from './Plan'
import { Basket, BigDays, CatSays, PullOut, Worth, letWait, outOnCard } from './Extras'

const dayInUrl = () => { const d = new URLSearchParams(location.search).get('d'); return isDate(d) ? d : null }
export function Today() {
  const s = useApp(), b = book(), pr = profile(), cur = current(b, s.today)
  const [at, setAt] = useState(dayInUrl), sel = at ?? s.today, [amt, setAmt] = useState(''), [note, setNote] = useState(''), [editId, setEdit] = useState<string | null>(null), [hint, setHint] = useState<Cat | null>(null), [entry, setEntry] = useState(0), [pull, setPull] = useState(false), [, hush] = useState(0)
  const [plan, setPlan] = useState(false), [pics, setPics] = useState(false), [anim, setAnim] = useState<Anim | null>(null)
  const input = useRef<HTMLInputElement>(null), geo = useRef<Geo | null>(null), raf = useRef(0)
  // The day being looked at is part of the address, so back, forward, reload and links all work. No day means today.
  useEffect(() => { const f = () => { const d = dayInUrl(); setAt(d); setEdit(id => (Object.values(book().periods).some(q => q.sp.some(i => i.id === id && i.d === (d ?? app().today))) ? id : null)) }; return onRoute(f) }, [])
  useEffect(() => { setEdit(null); setAmt('') }, [bookId()])
  useEffect(() => () => cancelAnimationFrame(raf.current), [])
  // The day being looked at decides the month, so yesterday stays reachable after a new month starts.
  const p = cur && (Object.values(b.periods).find(q => q.from <= sel && sel <= q.end) ?? cur)
  if (!p) return <div className="band"><div className="in narrow"><h1>{t('planTitle')}</h1><p className="lead">{t('pitch')}</p><PlanForm key={bookId()} /></div></div>

  const C = calc(p, s.today), edge = s.today < p.end ? s.today : p.end, day = sel < p.from ? p.from : sel > edge ? edge : sel, before = sorted(b).find(q => q.end < p.from), after = sorted(b).filter(q => q.from > p.end && q.from <= s.today).at(-1), x = C.at[day] ?? C.days[0], isToday = day === s.today, a = num(amt), m = (n: number) => money(n, b.cur)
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
  const log = (c: Cat, av = a, nv = note.trim()) => {
    if (!av) return input.current?.focus()
    if (editId) { const id = editId, old = p.sp.find(i => i.id === id)!; change(q => { const i = q.sp.find(i => i.id === id); if (i) Object.assign(i, { a: av, c, n: nv, d: day }) }, t('tChanged'), q => { const i = q.sp.find(i => i.id === id); if (i) Object.assign(i, old) }) }
    else { const sp: Spend = { id: uid(), d: day, a: av, c, n: nv, by: me().id }; change(q => void q.sp.push(sp), t('tLogged', { a: m(av) }), q => { q.sp = q.sp.filter(i => i.id !== sp.id) }, true) }
    setAmt(''); setNote(''); setEdit(null); setHint(null); setEntry(n => n + 1)
  }
  const fill = (e: { a: number; c: Cat; n: string } | null, done: boolean) => {
    setAmt(e?.a ? String(e.a) : ''); setNote(e?.n ?? ''); setHint(e?.a ? e.c : null)
    if (!done || !e) return
    if (e.a) document.querySelector<HTMLElement>(`.yarns [data-c=${e.c}]`)?.focus(); else { toast(t('readNo')); input.current?.focus() }
  }
  const open = (d: string) => { visit(d === s.today ? '/today' : '/today?d=' + d) }, go = (d: string) => { open(d); setEdit(null) }

  const say = G ? (() => { const y = G.at[day], l = y.allow - y.spent, nx = rest ? Math.max(0, y.after / rest) : 0; return l >= -.005 ? t('sayLeaves', { a: m(Math.max(0, l)) }) : t('sayOver', { a: m(-l), b: m(nx) }) })()
    : x.mended ? t('sayMended') : x.over ? t('sayWasOver', { a: m(-left), b: m(rest ? Math.max(0, x.after / rest) : 0) }) : x.closed ? (rest ? t('sayDone', { a: m(Math.max(0, x.after / rest)) }) : t('sayEnd', { a: m(C.left) })) : x.spent ? t('saySpent', { a: m(x.spent), b: m(x.allow) }) : t('sayFresh')
  const warn = G ? G.at[day].over : x.over && !x.mended
  const pace = isToday && p === cur && !G && !warn ? paceOf(b, p, s.today) : null
  const paceLine = !pace ? '' : pace.kind === 'ok' ? t('paceOk', { e: dShort(p.end) }) : pace.kind === 'learn' ? t('paceLearn') : outOnCard(b, p, s.today) ? '' : t('paceOut', { d: dShort(pace.d) })
  const caption = !slot.full ? t('border') : t('knitting', { p: t('p_' + (picId ?? 'star')), n: slot.pos + 1 })
  const canSwap = p === cur && slot.full && !C.days.slice(slot.w * 7, slot.w * 7 + 7).some(d => d.closed)
  const quick: (Pin & { pinned?: boolean })[] = [...b.pins.map(q => ({ ...q, pinned: true })), ...repeats(b, s.today)]

  return <>
    <div className="band"><div className="in work">
      <div className="side">
        <div className="row days"><button className="icon" aria-label={t('prevDay')} disabled={day <= p.from && !before} onClick={() => go(day > p.from ? addDays(day, -1) : before!.end)}>‹</button><strong id="dname">{isToday ? t('today') + ', ' : ''}{dLong(day)}</strong><button className="icon" aria-label={t('nextDay')} disabled={day >= edge && !after} onClick={() => go(day < edge ? addDays(day, 1) : after!.from)}>›</button></div>
        <p>{left < -.005 ? t('overBy') : isToday ? (x.closed ? t('leftToday') : t('canSpend')) : t('leftThat')}</p>
        <p id="can" className={'num' + (left < -.005 && !x.mended ? ' hot' : '')} dir="ltr">{n2(Math.abs(left))}<small>{b.cur}</small></p>
        <p id="say" className={warn ? 'hot' : ''} aria-live="polite">{say}{paceLine && <span id="pace" className={pace?.kind === 'out' ? 'hot' : ''}>{paceLine}</span>}</p>
        <Knit className="strip" deps={[p, day, s.today, ghost?.join(), anim?.t, pr.look.base]} draw={(cv, w) => paintRow(cv, w, p, x, pr.look, ghost, anim)} />
        {isToday && p === cur && <CatSays key={bookId()} p={p} change={change} onHush={() => hush(n => n + 1)} />}
        {quick.length > 0 ? <div className="quick" aria-label={t('quick')}>{quick.map(q => <span key={q.id} className="chip"><button onClick={() => log(q.c, q.a, q.n)}><i style={{ background: COL[q.c] }} />{q.n || t(q.c)} <b>{n2(q.a)}</b></button><button className="pin" title={t(q.pinned ? 'unpin' : 'pin')} aria-label={`${t(q.pinned ? 'unpin' : 'pin')} ${q.n || t(q.c)}`} aria-pressed={!!q.pinned} onClick={() => changeBook(d => { if (q.pinned) d.pins = d.pins.filter(z => z.id !== q.id); else if (!d.pins.some(z => z.id === q.id)) d.pins.push({ id: q.id, n: q.n, a: q.a, c: q.c }) })}><Pinned on={!!q.pinned} /></button></span>)}</div> : <p className="soft small">{t('quickHint')}</p>}
        <div className="log"><label>{t('amount')}<input id="amt" ref={input} inputMode="decimal" autoComplete="off" placeholder="0" value={amt} onChange={e => setAmt(e.target.value)} /></label><label>{t('note')}<input id="note" maxLength={40} autoComplete="off" value={note} onChange={e => setNote(e.target.value)} /></label></div>
        <p className="soft">{hint && a ? t('readOk', { c: t(hint) }) : editId ? t('pickEdit') : t('pickWool')}</p>
        <div className="yarns">{CATS.map(c => <button key={c} data-c={c} className={hint === c ? 'hint' : ''} onClick={() => log(c)}><Ball c={COL[c]} />{t(c)}</button>)}</div>
        {a > 0 && !editId && isToday && <button className="text" id="notyet" onClick={() => { letWait(note, a, hint ?? guessCat(note)); setAmt(''); setNote(''); setHint(null); setEntry(n => n + 1) }}>{t('xNotYet')}</button>}
        <SayIt key={entry} onRead={fill} />
        <div className="row">{!x.closed && <button id="fin" className="pri" onClick={() => change(q => { if (!q.done.includes(day)) q.done.push(day) }, t('tFinished'), q => { q.done = q.done.filter(d => d !== day) })}>{t(x.spent ? 'finish' : isToday ? 'finishFree' : 'finishFreeThat')}</button>}
          {x.over && x.closed && !x.mended && C.needles > 0 && <button id="mend" className="line" onClick={() => change(q => { if (!q.mend.includes(day)) q.mend.push(day) }, t('tMended'), q => { q.mend = q.mend.filter(d => d !== day) })}>{t('mend')}</button>}</div>
        {!x.closed && <p className="soft small finhint">{t('finishHint')}</p>}
        {waiting.length > 0 && <div className="wait"><p>{t('waiting', { n: waiting.length })}</p><div className="row">{waiting.slice(-5).map(d => <button key={d.d} className="line" onClick={() => { go(d.d); input.current?.focus() }}>{dShort(d.d)}</button>)}<button id="none" className="line" onClick={() => { const l = waiting.map(d => d.d); change(q => { q.done = [...new Set([...q.done, ...l])] }, t('caughtUp'), q => { q.done = q.done.filter(d => !l.includes(d)) }) }}>{t('noneSpent')}</button></div></div>}
        <div className="stats"><Stat n={m(C.left)} l={t('leftMonth')} /><Stat n={streak(pr, s.today)} l={t('streakL')} id="streak" /><Stat n={pr.spares} l={t('sparesL')} /><Stat n={C.needles} l={t('needlesL')} id="needles" /></div>
        <p className="soft small">{t('rules')}</p>
      </div>
      <div>
        <CatCorner done={!!C.at[s.today]?.closed} />
        <div className="row between cap"><p className="soft" id="cap">{caption}</p>{canSwap && <button className="text" id="swap" onClick={() => setPics(true)}>{t('changePic')}</button>}</div>
        <Knit className="scarf" label={caption} deps={[p, day, s.today, ghost?.join(), anim?.t, pr.look.base, pr.look.needle, pr.look.fringe]} draw={(cv, w) => { geo.current = paintScarf(cv, p, C, { look: pr.look, width: Math.min(w, 470), sel: day, ghost: ghost && { d: day, cells: ghost }, anim }) }} onClick={e => { const g = geo.current; if (!g) return; const y = e.nativeEvent.offsetY - g.y0, i = g.top - Math.floor(y / g.dh); if (y >= 0 && i >= 0 && i <= g.top) go(g.days[i].d) }} />
        <button className="line" id="editplan" onClick={() => setPlan(true)}>{t('editPlan')}</button>
      </div>
    </div></div>
    <div className="band deep"><div className="in cols">
      <div className="stack"><Quests /><Basket change={change} />
      <section><h2>{t('where')}</h2>{story(p, s.today).cats.map((c, _, l) => <div className="bar" key={c.c}><span>{t(c.c)}</span><span><i style={{ width: c.a / l[0].a * 100 + '%', background: COL[c.c] }} /></span><b>{m(c.a)}</b></div>)}{!p.sp.length ? <p>{t('firstBuy')}</p> : <button className="line" id="pull" onClick={() => setPull(true)}>{t('pull')}</button>}</section><Worth /></div>
      <div className="stack"><Bills /><BigDays p={cur} /><Afford />
      <section id="every"><h2>{t('every')}</h2><div className="list" tabIndex={p.sp.length > 9 ? 0 : undefined}>{[...p.sp].sort((x, y) => (x.d === y.d ? (y.id > x.id ? 1 : -1) : y.d > x.d ? 1 : -1)).map(i => <div className="it" key={i.id}><i style={{ background: COL[i.c] }} /><span>{i.n || t(i.c)}<small>{dShort(i.d)}</small></span><b dir="ltr">{n2(i.a)}</b><button className="text" onClick={() => { setEdit(i.id); open(i.d); setAmt(String(i.a)); setNote(i.n ?? ''); setHint(null); setEntry(n => n + 1); input.current?.focus() }}>{t('edit')}</button><button className="text" onClick={() => { if (editId === i.id) { setEdit(null); setAmt('') } const k = p.start; changeBook(d => { const q = d.periods[k]; if (q) q.sp = q.sp.filter(z => z.id !== i.id) }); toast(t('tRemoved'), () => changeBook(d => { d.periods[k]?.sp.push(i) })) }}>{t('remove')}</button></div>)}{!p.sp.length && <p>{t('firstBuy')}</p>}</div></section></div>
    </div></div>
    <PullOut p={p} open={pull} onClose={() => setPull(false)} />
    <Modal open={plan} onClose={() => setPlan(false)} title={t('editPlan')}><PlanForm done={() => setPlan(false)} /></Modal>
    <Modal open={pics} onClose={() => setPics(false)} title={t('choosePic')} wide><div className="cards">{deck(pr, s.today).map(id => <button key={id} className="card" aria-pressed={id === picId} onClick={() => { const k = p.start, w = slot.w; changeBook(d => { d.periods[k].pics[w] = id }); setPics(false) }}><PatternArt id={id} look={pr.look} /><span className="cname">{t('p_' + id)}</span>{seasonPatterns(s.today).includes(id) && <small>{t('season')}</small>}</button>)}</div></Modal>
  </>
}
const Pinned = ({ on }: { on: boolean }) => <svg viewBox="0 0 20 20" width="18" height="18" aria-hidden="true"><path d="M7 2h6l-1 6 3 3v2H5v-2l3-3zM10 13v5" fill={on ? 'currentColor' : 'none'} stroke="currentColor" strokeWidth="1.7" strokeLinejoin="round" strokeLinecap="round" /></svg>
const Stat = ({ n, l, id }: { n: string | number; l: string; id?: string }) => <span id={id}><b>{n}</b>{l}</span>

// ---------- say it, type it, scan it ----------
function SayIt({ onRead }: { onRead: (e: { a: number; c: Cat; n: string } | null, done: boolean) => void }) {
  const [text, setText] = useState(''), [busy, setBusy] = useState<'' | 'mic' | 'ocr'>(''), file = useRef<HTMLInputElement>(null), rec = useRef<any>(null), pr = profile()
  // Starting over drops what the last sentence filled in, but not an amount typed by hand.
  const clear = () => { if (text) { setText(''); onRead(null, false) } }
  const mic = () => {
    const Rec = (window as any).SpeechRecognition ?? (window as any).webkitSpeechRecognition
    if (!Rec) return toast(t('noMic'))
    const r = new Rec(); let said = ''; rec.current = r
    r.lang = { en: 'en-US', fr: 'fr-FR', ar: 'ar-TN' }[pr.lang] ?? 'en-US'; r.interimResults = true
    r.onresult = (e: any) => { if (rec.current !== r) return; said = [...e.results].map((x: any) => x[0].transcript).join(' ').trim(); setText(said); onRead(said ? parseEntry(said) : null, false) }
    r.onerror = (e: any) => { if (rec.current === r && e.error !== 'aborted' && e.error !== 'no-speech') toast(t('noMic')) }
    // However it ends, by itself or with the stop button, what was heard so far is kept.
    r.onend = () => { if (rec.current !== r) return; rec.current = null; setBusy(''); if (said) onRead(parseEntry(said), true) }
    clear(); setBusy('mic'); try { r.start() } catch { rec.current = null; setBusy('') }
  }
  /** Some browsers are slow to say they have stopped, so the button lets go after a moment whatever they do. */
  const stop = () => { const r = rec.current; if (!r) return; r.stop(); setTimeout(() => { if (rec.current === r) { r.onend(); r.abort() } }, 1500) }
  useEffect(() => () => { const r = rec.current; rec.current = null; r?.abort() }, [])
  const scan = async (f: File) => {
    setBusy('ocr'); clear()
    try {
      const { createWorker } = await import('tesseract.js'), o = location.origin
      const w = await createWorker(['eng', 'fra'], 1, { workerPath: o + '/ocr/worker/worker.min.js', corePath: o + '/ocr/core', langPath: o + '/ocr/lang', workerBlobURL: false })
      try { onRead(parseReceipt((await w.recognize(f)).data.text), true) } finally { await w.terminate() }
    } catch (e) { console.error(e); toast(t('readNo')) } finally { setBusy('') }
  }
  // Typing fills the amount, the note and the wool right away. Enter then moves to the suggested wool, which saves it.
  return <form className="sayit" onSubmit={e => { e.preventDefault(); if (text.trim()) onRead(parseEntry(text), true) }}>
    <label htmlFor="sayit" aria-live="polite">{busy === 'mic' ? t('listening') : busy === 'ocr' ? t('scanning') : t('sayIt')}</label>
    <div><input id="sayit" value={text} placeholder={t('sayPh')} autoComplete="off" enterKeyHint="next" onChange={e => { setText(e.target.value); onRead(e.target.value.trim() ? parseEntry(e.target.value) : null, false) }} />
      <button type="button" id="mic" className={busy === 'mic' ? 'stop' : ''} aria-label={t(busy === 'mic' ? 'stopMic' : 'speak')} title={t(busy === 'mic' ? 'stopMic' : 'speak')} onClick={busy === 'mic' ? stop : mic} disabled={busy === 'ocr'}><svg viewBox="0 0 24 24" aria-hidden="true">{busy === 'mic' ? <rect x="5" y="5" width="14" height="14" rx="3" /> : <><rect x="9" y="3" width="6" height="11" rx="3" /><path d="M5.500 11.500a6.500 6.500 0 0013 0M12 18v3M9 21h6" /></>}</svg></button>
      <button type="button" id="scan" className={busy === 'ocr' ? 'on' : ''} aria-label={t('scan')} title={t('scan')} onClick={() => file.current?.click()} disabled={!!busy}><svg viewBox="0 0 24 24" aria-hidden="true"><path d="M3.500 8V5.500a2 2 0 012-2H8M16 3.500h2.500a2 2 0 012 2V8M20.500 16v2.500a2 2 0 01-2 2H16M8 20.500H5.500a2 2 0 01-2-2V16M8 9h8M8 12h8M8 15h5" /></svg></button></div>
    <input ref={file} id="receipt" type="file" accept="image/*" hidden onChange={e => { const f = e.target.files?.[0]; e.target.value = ''; if (f) void scan(f) }} />
  </form>
}

// ---------- cat ----------
function CatCorner({ done }: { done: boolean }) {
  const s = useApp(), pr = profile(), [pet, setPet] = useState(0), [, tick] = useState(0), hour = new Date().getHours()
  const last = sorted(book()).find(p => p.end < s.today && p.sp.length), scarf = last ? story(last, s.today).cats.slice(0, 3).map(c => c.c) : null
  useEffect(() => { const x = setTimeout(() => tick(n => n + 1), 5200); return () => clearTimeout(x) }, [s.play, pet])
  const now = Date.now(), petted = now - pet < 3000 && pet > s.play, mood = petted ? 'happy' : now - s.play < 5000 ? s.feel : hour >= 23 || hour < 6 ? 'sleep' : 'idle'
  const line = petted ? 'catPet' : mood === 'play' ? 'catPlay' : mood === 'sad' ? 'catSad' : mood === 'sleep' ? 'catSleep' : done ? 'catDone' : 'catHi'
  return <div className="cat"><button aria-label={pr.cat || t('theCat')} onClick={() => { setPet(Date.now()); meow('touch') }}><CatArt mood={mood} scarf={scarf} /></button><div>{pr.cat ? <strong>{pr.cat}</strong> : <CatName />}<p>{t(line)}{line === 'catHi' && last ? ' ' + t('catScarf', { m: dMonth(last.start) }) : ''}</p></div></div>
}
export function CatName() { const [v, set] = useState(profile().cat); return <form className="inline" onSubmit={e => { e.preventDefault(); const n = v.trim().slice(0, 20); if (n) changeProfile(p => { p.cat = n }) }}><input id="catname" aria-label={t('catName')} placeholder={t('catName')} maxLength={20} value={v} onChange={e => set(e.target.value)} /><button className="line">{t('saveBtn')}</button></form> }

// ---------- quests and skeins ----------
function Quests() {
  const s = useApp(), pr = profile(), b = book(), id = bookId(), wk = monday(s.today), key = `${id}:${wk}`, [prize, setPrize] = useState<ReturnType<typeof skeinPrize> | null>(null)
  useEffect(() => { if (!profile().quests[key]) { const q = makeQuests(book(), wk, me().id); changeProfile(p => { p.quests[key] ??= q; const old = Object.keys(p.quests).sort((x, y) => (x.slice(-10) < y.slice(-10) ? -1 : 1)); for (const k of old.slice(0, -20)) delete p.quests[k] }) } }, [key])
  const lastWk = addDays(wk, -7), open = (w: string) => (pr.quests[`${id}:${w}`] ?? []).map(q => ({ q, w, st: questState(q, w, pr, b, s.today) }))
  const old = open(lastWk).filter(x => x.st.ok && !x.st.collected), days = [0, 1, 2, 3, 4, 5, 6].filter(i => pr.active.includes(addDays(wk, i))).length
  const row = ({ q, w, st }: { q: Quest; w: string; st: ReturnType<typeof questState> }) => <div className="quest" key={w + q.id}>
    <div><b>{t('q_' + q.kind, { g: q.kind === 'cap' ? money(q.goal, b.cur) : q.goal, c: q.cat ? t(q.cat) : '' })}</b>
      <span className="meter"><i style={{ width: Math.min(100, st.n / q.goal * 100) + '%' }} className={st.failed ? 'bad' : ''} /></span><small>{q.kind === 'cap' ? `${money(st.n, b.cur)}. ${t('q_capHint')}` : <bdi dir="ltr">{Math.min(st.n, q.goal)} / {q.goal}</bdi>}</small></div>
    {st.collected ? <small>{t('collected')}</small> : st.failed ? <small>{t('missed')}</small> : <button className="pri" disabled={!st.ok} onClick={() => { changeProfile(p => void collectQuest(p, w, q)); toast(t('tCollect', { n: q.pay })) }}>{t('collect', { n: q.pay })}</button>}</div>
  return <section id="quests"><h2>{t('quests')}</h2>{open(wk).map(row)}{old.length > 0 && <><h3>{t('lastQuests')}</h3>{old.map(row)}</>}
    <h3>{t('skein')}</h3><p>{pr.skeins ? t('skeinReady', { n: pr.skeins }) : t('skeinDays', { n: days })}</p><p className="small dimt">{t('skeinHint')}</p>
    {pr.skeins > 0 && <button id="skein" className="pri" onClick={() => { const z = skeinPrize(profile()), d = s.today; changeProfile(p => openSkein(p, d, z)); setPrize(z) }}>{t('openIt')}</button>}
    <Modal open={!!prize} onClose={() => setPrize(null)} title={t('skein')}>{prize && <div className="prize">{prize.kind === 'pattern' ? <PatternArt id={prize.value} look={pr.look} /> : <div className="ball"><Ball c={prize.kind === 'spare' ? '#25887b' : '#3f97d8'} /></div>}<p className="big">{prize.kind === 'pattern' ? t('gotPattern', { p: t('p_' + prize.value) }) : prize.kind === 'spare' ? t('gotSpare') : t('gotStitches', { n: prize.value })}</p><button className="pri" onClick={() => setPrize(null)}>{t('nice')}</button></div>}</Modal>
  </section>
}

// ---------- bills ----------
export function billReminders() {
  const s = app(); if (!s.user || !('Notification' in window) || Notification.permission !== 'granted') return
  const p = current(book(), s.today), due = p ? dueSoon(p, s.today) : []; if (!due.length) return
  try { const k = 'purl-bills-' + bookId(); if (localStorage.getItem(k) === s.today) return; localStorage.setItem(k, s.today) } catch { return }
  try { new Notification('Purl: ' + t('billsDue'), { body: due.map(x => `${x.n}, ${n2(x.a)} ${book().cur}, ${dShort(x.on)}`).join('\n'), icon: '/icon-192.png' }) } catch { /* Android needs a service worker for this */ navigator.serviceWorker?.ready.then(r => r.showNotification('Purl: ' + t('billsDue'), { body: due.map(x => x.n).join(', '), icon: '/icon-192.png' })) }
}
function Bills() {
  const s = useApp(), b = book(), p = current(b, s.today)!, soon = dueSoon(p, s.today), [perm, setPerm] = useState('Notification' in window ? Notification.permission : 'denied')
  const when = (n: number) => (n < 0 ? t('dueLate') : n === 0 ? t('dueToday') : n === 1 ? t('dueTomorrow') : t('dueIn', { n }))
  const pay = (id: string) => { const k = p.start, on = p.paid.includes(id); changeBook(d => { const q = d.periods[k]; q.paid = on ? q.paid.filter(x => x !== id) : [...q.paid, id] }); if (!on) toast(t('paidOk')) }
  if (!p.bills.length) return null
  return <section id="bills"><h2>{soon.length ? t('billsDue') : t('allBills')}</h2>
    {p.bills.map(x => ({ ...x, on: billDate(p, x) })).sort((x, y) => (x.on < y.on ? -1 : 1)).map(x => { const w = soon.find(z => z.id === x.id), paid = p.paid.includes(x.id); return <label className="check" key={x.id}><input type="checkbox" checked={paid} onChange={() => pay(x.id)} aria-label={`${t('paid')}: ${x.n}`} /><span className={paid ? 'struck' : ''}>{x.n}<small className={w && w.days <= 0 ? 'late' : ''}>{dShort(x.on)}{w && !paid ? ', ' + when(w.days) : ''}</small></span><b>{money(x.a, b.cur)}</b></label> })}
    {perm === 'granted' ? <p className="small dimt">{t('notifyOn')}</p> : <button className="line" onClick={async () => { const r = 'Notification' in window ? await Notification.requestPermission() : 'denied'; setPerm(r); if (r === 'granted') billReminders(); else toast(t('notifyNo')) }}>{t('notify')}</button>}
    <p className="small dimt">{t('notifyHint')}</p></section>
}

// ---------- can I afford it ----------
function Afford() {
  const s = useApp(), b = book(), p = current(b, s.today)!, [v, setV] = useState(''), [d, setD] = useState(s.today), a = num(v), m = (n: number) => money(n, b.cur)
  const day = d >= s.today && d <= p.end ? d : s.today, r = a ? afford(p, s.today, a, day) : null
  return <section id="afford"><h2>{t('afford')}</h2><p className="dimt">{t('affordHint')}</p>
    <div className="log"><label>{t('amount')}<input id="aff" inputMode="decimal" placeholder="0" value={v} onChange={e => setV(e.target.value)} /></label><label>{t('onDay')}<input id="affd" type="date" min={s.today} max={p.end} value={day} onChange={e => setD(e.target.value)} /></label></div>
    {r && <div className={'verdict ' + r.kind} aria-live="polite"><p>{r.kind === 'yes' ? t('a_yes') : r.kind === 'no' ? t('a_no', { x: m(r.short) }) : t('a_' + r.kind, { a: m(r.before), b: m(r.after) })}</p>
      {(r.kind === 'no' || r.kind === 'hard') && <>{r.months > 0 && <p>{t('a_goal', { n: r.months })}</p>}<a className="btn line" href={`/goals?t=${a}`}>{t('makeGoal')}</a></>}</div>}</section>
}
