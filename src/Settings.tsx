import { visit } from './route'
import { useRef, useState } from 'react'
import { ITEMS, current, readBackup, setPayday } from '../shared/logic'
import { api, book, changeBook, changeProfile, info, logout, me, plusShown, profile, set, toast, useApp } from './store'
import { LANGS, allCurrencies, dShort, errText, sym, t } from './i18n'
import { CatName } from './Today'
import { toCsv } from '../shared/csv'
import { MyWools, PlusRow } from './Plus'
import { Books } from './Books'
import { wool } from './wools'
import { meow, quiet, setQuiet } from './meow'
import { LinkBox, Seg, Split, Tip, copy, saveFile } from './ui'
import { setTheme, theme, type Theme } from './theme'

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
  const s = useApp(), pr = profile(), b = book(), file = useRef<HTMLInputElement>(null), [text, setText] = useState(''), [ready, setReady] = useState<ReturnType<typeof readBackup>>(null), [old, setOld] = useState(''), [nw, setNw] = useState(''), [del, setDel] = useState(''), [sound, setSound] = useState(() => !quiet()), [look, setLook] = useState<Theme>(theme)
  const run = (f: () => Promise<unknown>) => (e?: { preventDefault(): void }) => { e?.preventDefault(); f().catch(x => toast(errText(x))) }
  const load = (v: string) => { const r = readBackup(v); if (!r) return toast(t('importBad')); setReady(r) }
  const u = me().widget, apiUrl = `${location.origin}/api/widget/${u}`
  const payday = (d: number) => { const day = Math.min(28, Math.max(1, d)), today = s.today; if (day === b.payday) return; changeBook(x => setPayday(x, day, today)); const p = current(book(), today); toast(p ? t('paydaySaved', { d: dShort(p.end) }) : t('planSaved')) }
  const owned = ITEMS.filter(i => i.kind === 'bg' && pr.owned.includes(i.id))
  const codes = [...new Set([...allCurrencies().list.map(c => c.code), b.cur])]
  return <div className="page wide2 settings">
    <h1>{t('settings')}</h1>
    {plusShown() && <PlusRow />}
    <Split even a={<section className="panel prefs">
      <div className="pref"><span>{t('themeGroup')}</span>
        <Seg label={t('themeGroup')} value={look} options={[['light', t('themeL')], ['dark', t('themeD')], ['auto', t('themeA')]]} pick={v => { setLook(v); setTheme(v) }} /></div>
      <div className="pref"><span>{t('language')}</span>
        <Seg label={t('language')} value={pr.lang} options={LANGS.map(([k, n]) => [k, <span lang={k}>{n}</span>])} pick={k => changeProfile(p => { p.lang = k })} /></div>
      <div className="pref" id="money"><span>{t('currency')}</span>
        {codes.length > 4 ? <select aria-label={t('currency')} value={b.cur} onChange={e => { const c = e.target.value; changeBook(d => { d.cur = c }) }}>{codes.map(c => <option key={c} value={c}>{sym(c) === c ? c : `${c} ${sym(c)}`}</option>)}</select>
          : <Seg label={t('currency')} value={b.cur} options={codes.map(c => [c, <bdi data-cur={c} title={c}>{sym(c)}</bdi>])} pick={c => changeBook(d => { d.cur = c })} />}</div>
      <div className="pref"><span>{t('bg')}</span>
        <div className="swatches"><div role="radiogroup" aria-label={t('bg')}>{owned.map(i => <button key={i.id} type="button" role="radio" className="dot" aria-checked={pr.look.bg === i.id} aria-label={t('i_' + i.id)} title={t('i_' + i.id)} style={{ background: i.color }} onClick={() => changeProfile(p => { p.look.bg = i.id })} />)}</div>
          {!pr.simple && owned.length < ITEMS.filter(i => i.kind === 'bg').length && <a className="dot add" href="/shop" aria-label={t('moreColours')} title={t('moreColours')}>+</a>}</div></div>
      <div className="pref"><span>{t('paydayQ')}</span>
        <div className="stepper"><button type="button" aria-label={t('dayMinus')} disabled={b.payday <= 1} onClick={() => payday(b.payday - 1)}>−</button><output id="spay">{b.payday}</output><button type="button" aria-label={t('dayPlus')} disabled={b.payday >= 28} onClick={() => payday(b.payday + 1)}>+</button></div></div>
      <label className="pref"><span className="tiprow">{t('simpleMode')}<Tip>{t('simpleHint')}</Tip></span><input id="simplemode" type="checkbox" checked={!!pr.simple} onChange={e => { const v = e.target.checked; changeProfile(p => { p.simple = v }) }} /></label>
      <label className="pref"><span>{t('catSounds')}</span><input id="catsound" type="checkbox" checked={sound} onChange={e => { setQuiet(!e.target.checked); setSound(e.target.checked); if (e.target.checked) meow('happy') }} /></label>
    </section>} b={<section className="panel list-rows">
      <details id="books"><summary>{t('books')}</summary><Books /></details>
      {plusShown() && <details id="mywools"><summary>{t('myWools')}</summary><MyWools /></details>}
      <details><summary>{t('theCat')}</summary><CatName key={pr.cat} /></details>
      <details><summary>{t('w_name')}</summary><button className="line" id="replay" onClick={() => { changeProfile(p => { p.tour = [] }); visit('/today') }}>{t('w_show')}</button></details>
      <details id="widget"><summary>{t('widget')}</summary><p className="soft">{t('widgetHint')}</p>{u ? <><LinkBox id="widgetlink" url={`${location.origin}/w/${u}`} /><p>{t('widgetHow')}</p><div className="row"><button className="line" onClick={() => copy(script(apiUrl))}>{t('widgetScript')}</button><button className="text" onClick={run(async () => { await api('DELETE', '/widget'); set({ user: { ...me(), widget: null } }) })}>{t('widgetOff')}</button></div></> : <button className="line" id="widgeton" onClick={run(async () => { const r = await api('POST', '/widget', {}); set({ user: { ...me(), widget: r.widget } }) })}>{t('widgetOn')}</button>}
        {install && <button className="line" onClick={() => { install.prompt(); install = null; set({}) }}>{t('installApp')}</button>}</details>
      <details><summary>{t('backup')}</summary><div className="row tiprow"><button className="line" id="export" onClick={() => saveFile(new Blob([JSON.stringify({ purl: 1, name: info().name, book: b, debts: pr.debts ?? [] }, null, 1)], { type: 'application/json' }), `purl-${s.today}.json`)}>{t('export')}</button><button className="line" onClick={() => file.current?.click()}>{t('import')}</button><button className="line" id="csv" onClick={() => saveFile(new Blob([toCsv(b, [t('dateL'), t('amount'), t('currency'), t('wool'), t('noteL')], s => wool(s).name)], { type: 'text/csv;charset=utf-8' }), `purl-${s.today}.csv`)}>{t('exportCsv')}</button><input ref={file} id="ifile" type="file" accept="application/json,.json" hidden onChange={async e => { const f = e.target.files?.[0]; e.target.value = ''; if (f) load(await f.text()) }} /><Tip>{t('backupHint')}</Tip></div>
        <label>{t('pasteOld')}<textarea id="paste" rows={2} dir="ltr" value={text} onChange={e => { setText(e.target.value); setReady(null) }} /></label>
        {ready ? <div className="invite"><p>{t('importSure', { b: info().name })}</p><button className="pri" id="doimport" onClick={() => { const x = ready.book; const l = ready.debts; changeBook(d => { for (const k of ['basket', 'days', 'asked', 'cushion', 'freed'] as const) delete d[k]; Object.assign(d, structuredClone(x)) }); if (l) changeProfile(q => { q.debts = structuredClone(l) }); setReady(null); setText(''); toast(t('imported', { n: Object.keys(x.periods).length })) }}>{t('importIt')}</button></div> : text.trim() && <button className="line" id="readpaste" onClick={() => load(text)}>{t('importIt')}</button>}</details>
      <details><summary>{t('changePw')}</summary><form className="form" onSubmit={run(async () => { await api('POST', '/password', { password: old, next: nw }); setOld(''); setNw(''); toast(t('pwChanged')) })}><input hidden readOnly autoComplete="username" value={me().email} /><label>{t('oldPw')}<input id="oldpw" type="password" autoComplete="current-password" value={old} onChange={e => setOld(e.target.value)} /></label><label>{t('newPw')}<input id="newpw" type="password" autoComplete="new-password" value={nw} onChange={e => setNw(e.target.value)} placeholder={t('pwHint')} /></label><div><button className="line">{t('changePw')}</button></div></form></details>
      <details><summary className="hot">{t('deleteAcc')}</summary><form className="form" onSubmit={run(async () => { await api('POST', '/delete-account', { password: del }); set({ user: null }); visit('/') })}><p>{t('deleteHint')}</p><label>{t('password')}<input id="delpw" type="password" autoComplete="current-password" value={del} onChange={e => setDel(e.target.value)} /></label><div><button className="line hot">{t('deleteAcc')}</button></div></form></details>
    </section>} />
    <div className="row between nowrap account"><bdi className="soft small">{me().email}</bdi><button className="line" id="logout" onClick={() => logout()}>{t('logout')}</button></div>
  </div>
}
