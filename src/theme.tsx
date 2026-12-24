import { useEffect, useState } from 'react'
import { t } from './i18n'

const root = document.documentElement, system = matchMedia('(prefers-color-scheme:dark)')
export const isDark = () => (root.dataset.theme ? root.dataset.theme === 'dark' : system.matches)

export type Theme = 'light' | 'dark' | 'auto'
export const theme = (): Theme => (root.dataset.theme as Theme | undefined) ?? 'auto'
/** `auto` follows the device. The other two are remembered in this browser. */
export function setTheme(v: Theme) {
  if (v === 'auto') delete root.dataset.theme; else root.dataset.theme = v
  try { if (v === 'auto') localStorage.removeItem('purl-theme'); else localStorage.setItem('purl-theme', v) } catch { /* private mode: lasts until reload */ }
  dispatchEvent(new Event('purl-theme'))
}

/** Follows the device until it is tapped, then remembers the choice in this browser. */
export function ThemeSwitch() {
  const [dark, set] = useState(isDark)
  useEffect(() => { const f = () => set(isDark()); system.addEventListener('change', f); return () => system.removeEventListener('change', f) }, [])
  const flip = () => {
    set(!dark); setTheme(dark ? 'light' : 'dark')
  }
  return <button className="theme" id="theme" role="switch" aria-checked={dark} aria-label={t('darkMode')} title={t('darkMode')} onClick={flip}><span><svg viewBox="0 0 24 24" aria-hidden="true">{dark ? <path d="M19 14.500A8 8 0 019.500 5 8 8 0 1019 14.500z" /> : <><circle cx="12" cy="12" r="4" /><path d="M12 3v2M12 19v2M3 12h2M19 12h2M5.600 5.600L7 7M17 17l1.400 1.400M5.600 18.400L7 17M17 7l1.400-1.400" /></>}</svg></span></button>
}
