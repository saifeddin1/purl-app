import { useCallback, useEffect, useRef, useState, type FormEvent, type ReactNode } from 'react'
import { api, me, refresh, toast, useApp } from './store'
import { errText } from './i18n'
import { LinkBox, Modal, Tip, Title, saveFile } from './ui'
import { checkCurrencies, shownAs, withSymbol, type Currencies } from '../shared/currency'
import { FOREVER, hasPlus } from '../shared/plus'
import { addDays } from '../shared/dates'

// The owner's dashboard, in English only. It works with counts and dates: nobody's amounts or notes are ever sent here.
interface Person { id: string; name: string; email: string; role: string; blocked: boolean; created: string; seen: number; devices: number; friends: number; purchases: number; active: number; last: string | null; streak: number; stitches: number; plus_until: string; plus_ask: string; plus_asked: number }
interface Backup { name: string; kind: string; at: number; bytes: number }
interface Data { days: string[]; series: { joined: number[]; active: number[]; buys: number[] }; users: Person[]; tables: { label: string; n: number }[]; bytes: number; uptime: number; memory: number; node: string; version: string; backups: Backup[]; settings: { signups: boolean; sell: boolean; banner: string; keep: number; currencies: Currencies }; audit: { id: number; at: string; who: string; what: string; target: string }[] }
interface Ask { title: string; text: string; go: string; hot?: boolean; run: (password: string) => Promise<unknown> }

const num = (n: number) => n.toLocaleString('en-US'), utc = (s: string) => new Date(s.length > 10 ? s.replace(' ', 'T') + 'Z' : s + 'T12:00:00')
const day = (d: string | number) => (typeof d === 'string' ? utc(d) : new Date(d)).toLocaleDateString('en-GB', { day: 'numeric', month: 'short', year: 'numeric' }), short = (d: string) => utc(d).toLocaleDateString('en-GB', { day: 'numeric', month: 'short' })
const time = (d: string | number) => (typeof d === 'string' ? utc(d) : new Date(d)).toLocaleString('en-GB', { day: 'numeric', month: 'short', hour: '2-digit', minute: '2-digit' })
const size = (b: number) => (b < 1048576 ? `${Math.max(1, Math.round(b / 1024))} KB` : `${(b / 1048576).toFixed(1)} MB`)
const span = (s: number) => (s < 3600 ? `${Math.max(1, Math.floor(s / 60))} min` : s < 172800 ? `${Math.floor(s / 3600)} hours` : `${Math.floor(s / 86400)} days`)

/** One measure over time: columns for totals per day, a line for how many people were there. */
function Chart({ title, days, values, line, unit }: { title: string; days: string[]; values: number[]; line?: boolean; unit: [string, string] }) {
  const box = useRef<HTMLDivElement>(null), [w, setW] = useState(280), [at, setAt] = useState<number | null>(null)
  useEffect(() => { const ro = new ResizeObserver(() => setW(box.current?.clientWidth || 480)); ro.observe(box.current!); return () => ro.disconnect() }, [])
  const H = 190, L = 34, R = 14, T = 22, B = 26, n = days.length, max = Math.max(...values), step = [1, 2, 5].flatMap(k => [k, k * 10, k * 100, k * 1000, k * 10000]).sort((a, b) => a - b).find(k => k * 4 >= max) ?? Math.ceil(max / 4), top = Math.max(step, Math.ceil(max / step) * step)
  const slot = (w - L - R) / n, x = (i: number) => L + slot * (i + .5), y = (v: number) => T + (H - T - B) * (1 - v / top), bw = Math.min(24, Math.max(1, slot - 2)), peak = max ? values.lastIndexOf(max) : -1
  const said = (i: number) => `${num(values[i])} ${unit[values[i] === 1 ? 0 : 1]}`, col = (i: number) => { const h = y(0) - y(values[i]), r = Math.min(4, bw / 2, h), a = x(i) - bw / 2; return `M${a} ${y(0)}v${r - h}q0 ${-r} ${r} ${-r}h${bw - 2 * r}q${r} 0 ${r} ${r}v${h - r}z` }
  const over = (px: number) => setAt(Math.min(n - 1, Math.max(0, Math.floor((px - L) / slot))))
  return <figure className="chart"><figcaption><h3>{title}</h3></figcaption>
    <div ref={box} className="plot"><svg width={w} height={H} role="img" tabIndex={0} aria-label={`${title}. ${at === null ? `${days.length} days, highest ${num(Math.max(0, max))}` : `${day(days[at])}: ${said(at)}`}`}
      onPointerMove={e => over(e.clientX - e.currentTarget.getBoundingClientRect().left)} onPointerLeave={() => setAt(null)} onBlur={() => setAt(null)} onKeyDown={e => { const k = e.key === 'ArrowRight' ? 1 : e.key === 'ArrowLeft' ? -1 : 0; if (k) { e.preventDefault(); setAt(Math.min(n - 1, Math.max(0, (at ?? (k > 0 ? -1 : n)) + k))) } }}>
      {Array.from({ length: Math.round(top / step) + 1 }, (_, k) => k * step).map(v => <g key={v}><line x1={L} x2={w - R} y1={y(v)} y2={y(v)} className="grid" /><text x={L - 8} y={y(v) + 4} textAnchor="end">{num(v)}</text></g>)}
      {[0, Math.floor((n - 1) / 2), n - 1].map((i, k) => <text key={i} x={k === 0 ? L : k === 2 ? w - R : x(i)} y={H - 6} textAnchor={k === 0 ? 'start' : k === 2 ? 'end' : 'middle'}>{short(days[i])}</text>)}
      {at !== null && <line x1={x(at)} x2={x(at)} y1={T} y2={y(0)} className="cross" />}
      {line ? <><path d={`M${values.map((v, i) => `${x(i)} ${y(v)}`).join('L')}`} className="ln" /><circle cx={x(at ?? n - 1)} cy={y(values[at ?? n - 1])} r="5" className="pt" /></> : values.map((v, i) => v > 0 && <path key={i} d={col(i)} className="col" opacity={at === null || at === i ? 1 : .55} />)}
      {peak >= 0 && at === null && <text x={Math.min(w - R - 6, x(peak))} y={y(max) - 8} textAnchor="middle" className="val">{num(max)}</text>}
    </svg>{at !== null && <div className="tip" style={{ left: Math.min(w - 76, Math.max(76, x(at))) }}><b>{said(at)}</b><span>{day(days[at])}</span></div>}</div>
    <details><summary>Show as table</summary><div className="scroll short"><table><thead><tr><th>Day</th><th className="r">{title}</th></tr></thead><tbody>{days.map((d, i) => <tr key={d}><td>{day(d)}</td><td className="r">{num(values[i])}</td></tr>).reverse()}</tbody></table></div></details></figure>
}

const GROUPS = [['all', 'Everyone'], ['week', 'Active this week'], ['quiet', 'Quiet for a week'], ['never', 'Never started'], ['asked', 'Asked for Plus'], ['plus', 'Plus'], ['blocked', 'Blocked'], ['super', 'Superadmins']] as const
export default function Admin() {
  const s = useApp(), [d, setD] = useState<Data | null>(null), [err, setErr] = useState(''), [range, setRange] = useState(30), [find, setFind] = useState(''), [group, setGroup] = useState<string>('all'), [sort, setSort] = useState('created'), [who, setWho] = useState(''), [ask, setAsk] = useState<Ask | null>(null), [adding, setAdding] = useState(false), [pass, setPass] = useState<{ email: string; pass: string } | null>(null), [banner, setBanner] = useState<string | null>(null), [keep, setKeep] = useState<string | null>(null)
  const load = useCallback(() => api<Data>('GET', `/admin?days=${range}&today=${s.today}`).then(x => { setD(x); setErr('') }).catch(e => setErr(errText(e))), [range, s.today])
  useEffect(() => { void load(); const x = setInterval(() => document.visibilityState === 'visible' && load(), 60000); return () => clearInterval(x) }, [load])
  /** Runs one admin action, refreshes the page, and says what happened. */
  const act = async (f: () => Promise<unknown>, done: string) => { try { await f(); toast(done); await load(); return true } catch (e) { toast(errText(e)); return false } }
  if (!d) return <div className="band"><div className="in"><h1>Superadmin</h1><p className="lead">{err || 'Loading…'}</p></div></div>
  const ago = (p: Person) => (p.last ? Math.round((utc(s.today).getTime() - utc(p.last).getTime()) / 864e5) : Infinity), in7 = (p: Person) => ago(p) < 7
  const fits: Record<string, (p: Person) => boolean> = { all: () => true, week: in7, quiet: p => !!p.last && !in7(p), never: p => !p.last, blocked: p => p.blocked, super: p => p.role === 'super', asked: p => !!p.plus_ask, plus: p => hasPlus(p.plus_until, s.today) }
  const order: Record<string, (a: Person, b: Person) => number> = { created: (a, b) => (a.created < b.created ? 1 : -1), name: (a, b) => a.name.localeCompare(b.name), last: (a, b) => ago(a) - ago(b) || 0, purchases: (a, b) => b.purchases - a.purchases, streak: (a, b) => b.streak - a.streak }
  const list = d.users.filter(p => fits[group](p) && (p.name + ' ' + p.email).toLowerCase().includes(find.trim().toLowerCase())).sort(order[sort]), p = d.users.find(x => x.id === who), mine = p?.id === me().id, url = `/admin/users/${who}`
  const setting = (x: object, done: string) => act(() => api('PUT', '/admin/settings', x), done)
  const download = async (b: Backup, password: string) => { const r = await fetch(`/api/admin/backups/${b.name}/download`, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ password }) }); if (!r.ok) throw new Error((await r.json().catch(() => null))?.error ?? 'server'); saveFile(await r.blob(), b.name) }
  return <div className="admin" dir="ltr" lang="en">
    <div className="band"><div className="in"><div className="row between"><h1>Superadmin</h1><div className="row periods" role="group" aria-label="Period">{[7, 30, 90, 365].map(n => <button key={n} className="chipc" aria-pressed={n === range} onClick={() => setRange(n)}>{n === 365 ? '1 year' : `${n} days`}</button>)}</div></div>
      {err && <p className="hot" role="alert">{err}</p>}
      <div className="charts"><Chart title="Active people" days={d.days} values={d.series.active} line unit={['person', 'people']} /><Chart title="New accounts" days={d.days} values={d.series.joined} unit={['account', 'accounts']} /><Chart title="Purchases logged" days={d.days} values={d.series.buys} unit={['purchase', 'purchases']} /></div>
    </div></div>

    <div className="band alt" id="people"><div className="in"><div className="row between"><h2>People</h2><button className="pri" id="addperson" onClick={() => setAdding(true)}>Add account</button></div>
      <div className="filters"><label>Search<input id="find" type="search" placeholder="Name or email" value={find} onChange={e => setFind(e.target.value)} /></label><label>Show<select id="group" value={group} onChange={e => setGroup(e.target.value)}>{GROUPS.map(([k, n]) => <option key={k} value={k}>{n}</option>)}</select></label><label>Sort by<select value={sort} onChange={e => setSort(e.target.value)}><option value="created">Newest</option><option value="last">Last active</option><option value="name">Name</option><option value="purchases">Purchases</option><option value="streak">Streak</option></select></label></div>
      <div className="scroll"><table className="people"><thead><tr><th>Person</th><th>Joined</th><th>Last active</th><th className="r">Streak</th><th className="r">Purchases</th><th className="r">Devices</th><th><span className="sr">Actions</span></th></tr></thead>
        <tbody>{list.map(x => <tr key={x.id} data-email={x.email}><td><b><bdi>{x.name}</bdi></b>{x.role === 'super' && <span className="tag">Superadmin</span>}{x.blocked && <span className="tag bad">Blocked</span>}{hasPlus(x.plus_until, s.today) && <span className="tag">Plus</span>}{x.plus_ask && <span className="tag ask">Asked for Plus</span>}<small className="soft">{x.email}</small></td><td>{day(x.created)}</td><td>{x.last === s.today ? 'Today' : x.last ? day(x.last) : 'Never'}{x.seen > 0 && <small className="soft">{new Date(x.seen).toLocaleTimeString('en-GB', { hour: '2-digit', minute: '2-digit' })}</small>}</td><td className="r">{num(x.streak)}</td><td className="r">{num(x.purchases)}</td><td className="r">{num(x.devices)}</td><td className="r"><button className="line" onClick={() => setWho(x.id)} aria-label={`Manage ${x.name}`}>Manage</button></td></tr>)}</tbody></table>{!list.length && <p className="none">Nobody matches.</p>}</div>
    </div></div>

    <div className="band" id="data"><div className="in cols"><section><Title tip="Purl makes one every day by itself. The newest always stays. They are only on this server, so download one now and then.">Backups</Title>
        <div className="row gap"><button className="line" id="mkbackup" onClick={() => act(() => api('POST', '/admin/backups', {}), 'Backup made.')}>Back up now</button><form className="row" onSubmit={e => { e.preventDefault(); void setting({ keep: +(keep ?? d.settings.keep) }, 'Saved.').then(() => setKeep(null)) }}><label className="keep">Days to keep backups<div className="inline"><input inputMode="numeric" value={keep ?? d.settings.keep} onChange={e => setKeep(e.target.value)} /><button className="line">Save</button></div></label></form></div>
        <ul className="files">{d.backups.map(b => <li key={b.name}><div><b>{time(b.at)}</b><small className="soft">{b.kind === 'daily' ? 'Daily' : b.kind === 'manual' ? 'Made by hand' : b.kind === 'update' ? 'Before an update' : 'Before a restore'}, {size(b.bytes)}</small></div><div className="row">
          <button className="text" onClick={() => setAsk({ title: 'Download backup', text: 'This file holds everyone’s budgets and emails. Keep it somewhere private.', go: 'Download', run: async pw => { await download(b, pw); toast('Downloaded.'); await load() } })}>Download</button>
          <button className="text" onClick={() => setAsk({ title: 'Restore backup', text: `Everyone’s accounts and budgets go back to ${time(b.at)}. Anything added since then is lost for them. A copy of today’s data is saved first.`, go: 'Restore', hot: true, run: async pw => { await api('POST', `/admin/backups/${b.name}/restore`, { password: pw }); toast('Restored.'); await load() } })}>Restore</button>
          <button className="text hot" onClick={() => setAsk({ title: 'Delete backup', text: `The copy from ${time(b.at)} is deleted for good.`, go: 'Delete', hot: true, run: async pw => { await api('POST', `/admin/backups/${b.name}/delete`, { password: pw }); toast('Deleted.'); await load() } })}>Delete</button></div></li>)}{!d.backups.length && <li>No backups yet.</li>}</ul></section>
      <section><h2>What is stored</h2><dl className="facts">{d.tables.map(x => <div key={x.label}><dt className="soft">{x.label}</dt><dd>{num(x.n)}</dd></div>)}</dl>
        <p className="soft">Database {size(d.bytes)}. Server up {span(d.uptime)}, using {size(d.memory)} of memory, Node {d.node.slice(1)}. Purl version {d.version.slice(0, 7)}.</p>
        <div className="row gap"><button className="line" onClick={() => act(() => api('POST', '/admin/compact', {}), 'Database compacted.')}>Compact database</button><button className="line hot" id="outall" onClick={() => setAsk({ title: 'Log everyone out', text: 'Everybody except you has to log in again. No data is lost.', go: 'Log everyone out', hot: true, run: async pw => { await api('POST', '/admin/logout-all', { password: pw }); toast('Everyone is logged out.'); await load() } })}>Log everyone out</button></div></section></div></div>

    <div className="band alt" id="control"><div className="in cols"><section><h2>Site controls</h2>
        <label className="tick"><input id="signups" type="checkbox" checked={d.settings.signups} onChange={e => setting({ signups: e.target.checked }, e.target.checked ? 'Sign-up is open.' : 'Sign-up is closed.')} />New people can sign up</label>
        <div className="tiprow"><label className="tick"><input id="sell" type="checkbox" checked={d.settings.sell} onChange={e => { const v = e.target.checked; void setting({ sell: v }, v ? 'Prices and upgrades are showing.' : 'Prices and upgrades are hidden.').then(refresh) }} />Show prices and upgrades</label><Tip>The pricing table on the front page, and every Purl Plus offer in the app. People who already have Plus keep it either way.</Tip></div>
        <form className="form" onSubmit={e => { e.preventDefault(); void setting({ banner: banner ?? '' }, banner?.trim() ? 'Announcement is live.' : 'Announcement removed.').then(ok => ok && setBanner(null)) }}><label>Announcement<textarea id="banner" rows={2} maxLength={200} placeholder="Shown to everyone at the top of the app" value={banner ?? d.settings.banner} onChange={e => setBanner(e.target.value)} /></label><div><button className="line" disabled={banner === null}>Save announcement</button></div></form>
        <CurrencyCard value={d.settings.currencies} save={(c, done) => setting({ currencies: c }, done)} /></section>
      <section><h2>Admin history</h2><ul className="files history" tabIndex={0} aria-label="Admin history">{d.audit.map(a => <li key={a.id}><div><b>{a.what}</b><small className="soft">{a.target && <>{a.target}<br /></>}{time(a.at)}, by {a.who}</small></div></li>)}{!d.audit.length && <li>Nothing yet. Every action here is written down.</li>}</ul></section></div></div>

    <Modal open={!!p && !ask && !pass} onClose={() => setWho('')} title={p?.name ?? ''}>{p && <Manage key={p.id} p={p} mine={mine} act={act} url={url} ask={setAsk} shown={x => setPass({ email: p.email, pass: x })} load={load} close={() => setWho('')} />}</Modal>
    <Modal open={!!ask} onClose={() => setAsk(null)} title={ask?.title ?? ''}>{ask && <Confirm ask={ask} close={() => setAsk(null)} />}</Modal>
    <Modal open={adding} onClose={() => setAdding(false)} title="Add account"><Add done={x => { setAdding(false); setPass(x); void load() }} /></Modal>
    <Modal open={!!pass} onClose={() => setPass(null)} title="Temporary password">{pass && <><p>For <b>{pass.email}</b>. It is shown only once. Send it privately and ask them to change it in Settings.</p><LinkBox id="temppass" url={pass.pass} /></>}</Modal>
  </div>
}

/** The currencies people can pick in Settings and when they plan a month, in this order. */
function CurrencyCard({ value, save }: { value: Currencies; save: (c: Currencies, done: string) => Promise<boolean> }) {
  const [code, setCode] = useState(''), [sym, setSym] = useState(''), [name, setName] = useState(''), { list, def } = value
  const next: Currencies = { list: [...list, { code: code.trim().toUpperCase(), sym: sym.trim(), name: name.trim() }], def }
  const move = (i: number, by: number) => { const l = [...list]; [l[i], l[i + by]] = [l[i + by], l[i]]; void save({ list: l, def }, 'Order saved.') }
  return <div id="currencies" className="curadmin"><div className="tiprow"><h3>Currencies people can pick</h3><Tip>People already using a currency you remove keep it until they pick another. The default can’t be removed.</Tip></div>
    <ul className="files">{list.map((c, i) => <li key={c.code} data-cur={c.code}><div><b>{c.code}</b><small className="soft">{c.name}. Shows as <bdi>{withSymbol('85.89', shownAs(c.code, c.sym, 'en'))}</bdi>{shownAs(c.code, c.sym, 'en') !== c.sym && <>, and as <bdi>{withSymbol('85.89', c.sym)}</bdi> in Arabic</>}</small></div><div className="row">
      <button type="button" className="text" disabled={!i} onClick={() => move(i, -1)} aria-label={`Move ${c.code} up`}>↑</button><button type="button" className="text" disabled={i === list.length - 1} onClick={() => move(i, 1)} aria-label={`Move ${c.code} down`}>↓</button>
      <label className="tick"><input type="radio" name="curdef" checked={c.code === def} onChange={() => void save({ list, def: c.code }, `${c.code} is the default.`)} />Default</label>
      <button type="button" className="text hot" disabled={c.code === def} onClick={() => void save({ list: list.filter(x => x.code !== c.code), def }, `${c.code} removed.`)}>Remove</button></div></li>)}</ul>
    <form className="curadd" onSubmit={e => { e.preventDefault(); if (!checkCurrencies(next)) return; void save(next, `${next.list.at(-1)!.code} added.`).then(ok => { if (ok) { setCode(''); setSym(''); setName('') } }) }}>
      <label>Code<input id="curcode" maxLength={4} placeholder="SAR" value={code} onChange={e => setCode(e.target.value.toUpperCase())} /></label><label>Symbol<input id="cursym" maxLength={4} placeholder="ر.س" value={sym} onChange={e => setSym(e.target.value)} /></label><label>Name<input id="curname" maxLength={40} placeholder="Saudi riyal" value={name} onChange={e => setName(e.target.value)} /></label>
      <button className="line" disabled={!checkCurrencies(next)}>Add currency</button></form></div>
}
/** Anything that cannot be taken back, or opens someone's data, asks for the admin's own password first. */
function Confirm({ ask, close }: { ask: Ask; close: () => void }) {
  const [pw, setPw] = useState(''), [err, setErr] = useState(''), [busy, setBusy] = useState(false)
  return <form className="form" onSubmit={async (e: FormEvent) => { e.preventDefault(); setBusy(true); setErr(''); try { await ask.run(pw); close() } catch (x) { setErr(errText(x)); setBusy(false) } }}><p>{ask.text}</p><input hidden readOnly autoComplete="username" value={me().email} /><label>Your password<input id="adminpw" type="password" autoComplete="current-password" autoFocus value={pw} onChange={e => setPw(e.target.value)} /></label>{err && <p className="hot" role="alert">{err}</p>}<div className="row"><button className={ask.hot ? 'line hot' : 'pri'} id="confirm" disabled={busy || !pw}>{ask.go}</button><button type="button" className="text" onClick={close}>Cancel</button></div></form>
}
function Add({ done }: { done: (x: { email: string; pass: string }) => void }) {
  const [name, setName] = useState(''), [email, setEmail] = useState(''), [err, setErr] = useState('')
  return <form className="form" noValidate onSubmit={async e => { e.preventDefault(); try { const r = await api('POST', '/admin/users', { name, email }); done({ email: email.trim().toLowerCase(), pass: r.pass }) } catch (x) { setErr(errText(x)) } }}><label>Name<input id="newname" maxLength={40} value={name} onChange={e => setName(e.target.value)} /></label><label>Email<input id="newemail" type="email" value={email} onChange={e => setEmail(e.target.value)} /></label>{err && <p className="hot" role="alert">{err}</p>}<div><button className="pri">Create account</button></div></form>
}
function Manage({ p, mine, act, url, ask, shown, load, close }: { p: Person; mine: boolean; act: (f: () => Promise<unknown>, done: string) => Promise<boolean>; url: string; ask: (a: Ask) => void; shown: (pass: string) => void; load: () => Promise<unknown>; close: () => void }) {
  const [name, setName] = useState(p.name), [email, setEmail] = useState(p.email), [n, setN] = useState(''), facts: [string, ReactNode][] = [['Joined', day(p.created)], ['Last online', p.seen ? time(p.seen) : 'Not yet'], ['Days active', num(p.active)], ['Streak', num(p.streak)], ['Stitches', num(p.stitches)], ['Purchases', num(p.purchases)], ['Friends', num(p.friends)], ['Devices', num(p.devices)]]
  const save = (e: FormEvent) => { e.preventDefault(); if (email.trim().toLowerCase() === p.email) return void act(() => api('PUT', url, { name }), 'Saved.'); ask({ title: 'Change email', text: `${p.name} will log in with ${email.trim()} from now on.`, go: 'Change email', run: async password => { await api('PUT', url, { name, email, password }); toast('Saved.'); await load() } }) }
  const give = (e: FormEvent) => { e.preventDefault(); const k = +n; void act(async () => { await api('POST', url + '/stitches', { n: k }); if (mine) await refresh() }, k < 0 ? 'Stitches taken back.' : `${num(k)} stitches given.`).then(ok => ok && setN('')) }
  return <><dl className="facts">{facts.map(([k, v]) => <div key={k}><dt className="soft">{k}</dt><dd>{v}</dd></div>)}</dl>
    <form className="form" onSubmit={save}><label>Name<input id="mname" maxLength={40} value={name} onChange={e => setName(e.target.value)} /></label><label>Email<input id="memail" type="email" value={email} onChange={e => setEmail(e.target.value)} /></label><div><button className="line" disabled={name === p.name && email === p.email}>Save</button></div></form>
    <PlusCard p={p} url={url} act={act} />
    <form className="form" onSubmit={give}><label className="tiprow"><span>Give stitches</span><Tip>Use a minus sign to take some back. Their level doesn’t change.</Tip><div className="inline"><input id="give" inputMode="text" placeholder="For example 500" value={n} onChange={e => setN(e.target.value.replace(/[^\d-]/g, ''))} /><button className="line" disabled={!+n}>Give</button></div></label></form>
    {mine ? <p className="soft">This is you. Change your password in Settings.</p> : <div className="row gap" id="actions">
      <button className="line" onClick={() => ask({ title: 'Reset password', text: `${p.name} is logged out everywhere and gets a temporary password.`, go: 'Reset password', run: async password => { const r = await api('POST', url + '/password', { password }); await load(); shown(r.pass) } })}>Reset password</button>
      <button className="line" disabled={!p.devices} onClick={() => act(() => api('POST', url + '/logout', {}), 'Logged out on every device.')}>Log out everywhere</button>
      <button className="line" onClick={() => act(() => api('PUT', url, { blocked: !p.blocked }), p.blocked ? 'Unblocked.' : 'Blocked and logged out.')}>{p.blocked ? 'Unblock' : 'Block'}</button>
      <button className="line" onClick={() => ask({ title: p.role ? 'Remove superadmin' : 'Make superadmin', text: p.role ? `${p.name} will no longer see this page.` : `${p.name} will be able to do everything you can do here.`, go: p.role ? 'Remove' : 'Make superadmin', hot: true, run: async password => { await api('PUT', url, { role: p.role ? '' : 'super', password }); toast('Saved.'); await load() } })}>{p.role ? 'Remove superadmin' : 'Make superadmin'}</button>
      <button className="line hot" onClick={() => ask({ title: 'Delete account', text: `${p.name}’s account and budget are deleted for good. Only a backup could bring them back.`, go: 'Delete account', hot: true, run: async password => { await api('POST', url + '/delete', { password }); toast('Deleted.'); close(); await load() } })}>Delete account</button></div>}</>
}

const PLAN_NAME: Record<string, string> = { month: 'monthly', year: 'yearly', founder: 'founder' }
/** Gives Plus by hand once someone has paid. Giving it also answers their request. */
function PlusCard({ p, url, act }: { p: Person; url: string; act: (f: () => Promise<unknown>, done: string) => Promise<boolean> }) {
  const s = useApp(), on = hasPlus(p.plus_until, s.today), [until, setUntil] = useState(on && p.plus_until !== FOREVER ? p.plus_until : '')
  const give = (d: string) => act(async () => { await api('POST', url + '/plus', { until: d }); if (p.id === me().id) await refresh() }, d ? (d === FOREVER ? 'Plus given for life.' : `Plus given until ${day(d)}.`) : 'Plus removed.')
  const from = on && p.plus_until !== FOREVER ? p.plus_until : s.today, months = (n: number) => { const d = new Date(from + 'T12:00:00Z'); d.setUTCMonth(d.getUTCMonth() + n); return d.toISOString().slice(0, 10) }
  return <section className="pluscard"><div className="tiprow"><h3>Purl Plus</h3><Tip>Give Plus once they have paid you. Adding a month or a year counts from the end of the Plus they already have.</Tip></div>
    <p>{p.plus_ask ? <><b>Asked for the {PLAN_NAME[p.plus_ask]} plan</b> on {day(p.plus_asked)}. </> : null}{on ? (p.plus_until === FOREVER ? 'Has Plus for life.' : `Has Plus until ${day(p.plus_until)}.`) : p.plus_until ? `Plus ended on ${day(addDays(p.plus_until, 1))}.` : 'No Plus.'}</p>
    <div className="row gap"><button className="line" onClick={() => give(months(1))}>Add a month</button><button className="line" onClick={() => give(months(12))}>Add a year</button><button className="line" onClick={() => give(FOREVER)}>For life</button></div>
    <form className="row" onSubmit={e => { e.preventDefault(); if (until) void give(until) }}><label>Plus until<div className="inline"><input id="plusuntil" type="date" min={s.today} value={until} onChange={e => setUntil(e.target.value)} /><button className="line" disabled={!until}>Save</button></div></label></form>
    {on && <button className="text hot" onClick={() => give('')}>Remove Plus</button>}</section>
}
