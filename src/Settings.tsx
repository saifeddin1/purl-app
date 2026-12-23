import { visit } from './route'
import { useEffect, useRef, useState } from 'react'
import { current, readBackup, setPayday } from '../shared/logic'
import { api, book, changeBook, changeProfile, info, logout, me, profile, set, toast, useApp } from './store'
import { LANGS, dShort, errText, t } from './i18n'
import { CatName } from './Today'
import { meow, quiet, setQuiet } from './meow'
import { LinkBox, copy, saveFile } from './ui'
import { CURS } from './Plan'

let install: any = null
addEventListener('beforeinstallprompt', e => { e.preventDefault(); install = e; set({}) })
const script = (u: string) => `// Purl widget for Scriptable (iPhone)
const w = new ListWidget(); w.backgroundColor = new Color("#d5e1ec"); w.refreshAfterDate = new Date(Date.now() + 15 * 60000)
const ink = new Color("#14233d"), text = (s, f) => { const x = w.addText(String(s)); x.font = f; x.textColor = ink; x.minimumScaleFactor = 0.5; x.lineLimit = 1 }
try {
  const d = await new Request("${u}").loadJSON()
  text("Purl", Font.semiboldSystemFont(13)); w.addSpacer()
  text(d.ready ? d.left : "–", Font.heavyRoundedSystemFont(40)); text(d.cur, Font.semiboldSystemFont(14)); w.addSpacer()
  text("Streak " + d.streak, Font.systemFont(13))
} catch (e) { text("Purl can't reach your server", Font.systemFont(13)) }
Script.setWidget(w); if (!config.runsInWidget) await w.presentSmall(); Script.complete()`

export function Settings() {
  const s = useApp(), pr = profile(), b = book(), file = useRef<HTMLInputElement>(null), [text, setText] = useState(''), [ready, setReady] = useState<ReturnType<typeof readBackup>>(null), [pay, setPay] = useState(String(b.payday)), [old, setOld] = useState(''), [nw, setNw] = useState(''), [del, setDel] = useState(''), [sound, setSound] = useState(() => !quiet())
  useEffect(() => setPay(String(book().payday)), [b.payday])
  const run = (f: () => Promise<unknown>) => (e?: { preventDefault(): void }) => { e?.preventDefault(); f().catch(x => toast(errText(x))) }
  const load = (v: string) => { const r = readBackup(v); if (!r) return toast(t('importBad')); setReady(r) }
  const u = me().widget, apiUrl = `${location.origin}/api/widget/${u}`
  return <div className="band"><div className="in settings"><h1>{t('settings')}</h1>
    <section><h2>{t('language')}</h2><div className="row">{LANGS.map(([k, n]) => <button key={k} className={pr.lang === k ? 'pri' : 'line'} aria-pressed={pr.lang === k} lang={k} onClick={() => changeProfile(p => { p.lang = k })}>{n}</button>)}</div></section>
    <section><h2>{t('budgetSet')}</h2><form className="two eq" onSubmit={e => { e.preventDefault(); const d = Math.min(28, Math.max(1, Math.round(+pay) || 1)), today = s.today; changeBook(x => setPayday(x, d, today)); const p = current(book(), today); toast(p ? t('paydaySaved', { d: dShort(p.end) }) : t('planSaved')) }}><label>{t('paydayQ')}<div className="inline"><input id="spay" inputMode="numeric" value={pay} onChange={e => setPay(e.target.value)} /><button className="line">{t('saveBtn')}</button></div><small>{t('paydayHint')}</small></label>
      <label>{t('currency')}<select value={b.cur} onChange={e => { const c = e.target.value; changeBook(d => { d.cur = c }) }}>{[...new Set([...CURS, b.cur])].map(c => <option key={c}>{c}</option>)}</select></label></form></section>
    <section><h2>{t('theCat')}</h2><CatName key={pr.cat} /><label className="tick"><input id="catsound" type="checkbox" checked={sound} onChange={e => { setQuiet(!e.target.checked); setSound(e.target.checked); if (e.target.checked) meow('happy') }} />{t('catSounds')}</label></section>
    <section><h2>{t('w_name')}</h2><p className="soft">{t('w_again')}</p><button className="line" id="replay" onClick={() => { changeProfile(p => { p.tour = [] }); visit('/today') }}>{t('w_show')}</button></section>
    <section><h2>{t('backup')}</h2><p className="soft">{t('backupHint')}</p><div className="row"><button className="pri" id="export" onClick={() => saveFile(new Blob([JSON.stringify({ purl: 1, name: info().name, book: b }, null, 1)], { type: 'application/json' }), `purl-${s.today}.json`)}>{t('export')}</button><button className="line" onClick={() => file.current?.click()}>{t('import')}</button><input ref={file} id="ifile" type="file" accept="application/json,.json" hidden onChange={async e => { const f = e.target.files?.[0]; e.target.value = ''; if (f) load(await f.text()) }} /></div>
      <label>{t('pasteOld')}<textarea id="paste" rows={2} dir="ltr" value={text} onChange={e => { setText(e.target.value); setReady(null) }} /></label>
      {ready ? <div className="invite"><p>{t('importSure', { b: info().name })}</p><button className="pri" id="doimport" onClick={() => { const x = ready.book; changeBook(d => { Object.assign(d, structuredClone(x)) }); setReady(null); setText(''); toast(t('imported', { n: Object.keys(x.periods).length })) }}>{t('importIt')}</button></div> : text.trim() && <button className="line" id="readpaste" onClick={() => load(text)}>{t('importIt')}</button>}</section>
    <section id="widget"><h2>{t('widget')}</h2><p className="soft">{t('widgetHint')}</p>{u ? <><LinkBox id="widgetlink" url={`${location.origin}/w/${u}`} /><p>{t('widgetHow')}</p><div className="row"><button className="line" onClick={() => copy(script(apiUrl))}>{t('widgetScript')}</button><button className="text" onClick={run(async () => { await api('DELETE', '/widget'); set({ user: { ...me(), widget: null } }) })}>{t('widgetOff')}</button></div></> : <button className="pri" id="widgeton" onClick={run(async () => { const r = await api('POST', '/widget', {}); set({ user: { ...me(), widget: r.widget } }) })}>{t('widgetOn')}</button>}
      {install && <button className="line" onClick={() => { install.prompt(); install = null; set({}) }}>{t('installApp')}</button>}</section>
    <section><h2>{t('account')}</h2><p><bdi>{me().email}</bdi></p><button className="line" id="logout" onClick={() => logout()}>{t('logout')}</button>
      <details><summary>{t('changePw')}</summary><form className="form" onSubmit={run(async () => { await api('POST', '/password', { password: old, next: nw }); setOld(''); setNw(''); toast(t('pwChanged')) })}><input hidden readOnly autoComplete="username" value={me().email} /><label>{t('oldPw')}<input id="oldpw" type="password" autoComplete="current-password" value={old} onChange={e => setOld(e.target.value)} /></label><label>{t('newPw')}<input id="newpw" type="password" autoComplete="new-password" value={nw} onChange={e => setNw(e.target.value)} /><small>{t('pwHint')}</small></label><div><button className="pri">{t('changePw')}</button></div></form></details>
      <details><summary>{t('deleteAcc')}</summary><form className="form" onSubmit={run(async () => { await api('POST', '/delete-account', { password: del }); set({ user: null }); visit('/') })}><p>{t('deleteHint')}</p><label>{t('password')}<input id="delpw" type="password" autoComplete="current-password" value={del} onChange={e => setDel(e.target.value)} /></label><div><button className="line hot">{t('deleteAcc')}</button></div></form></details></section>
  </div></div>
}
