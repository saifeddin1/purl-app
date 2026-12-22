import { useEffect, useState } from 'react'
import { t } from './i18n'

const root = document.documentElement, system = matchMedia('(prefers-color-scheme:dark)')
export const isDark = () => (root.dataset.theme ? root.dataset.theme === 'dark' : system.matches)

/** Follows the device until it is tapped, then remembers the choice in this browser. */
export function ThemeSwitch() {
  const [dark, set] = useState(isDark)
  useEffect(() => { const f = () => set(isDark()); system.addEventListener('change', f); return () => system.removeEventListener('change', f) }, [])
  const flip = () => {
    const v = dark ? 'light' : 'dark'
    root.dataset.theme = v; try { localStorage.setItem('purl-theme', v) } catch { /* private mode: lasts until reload */ }
    set(!dark); dispatchEvent(new Event('purl-theme'))
  }
  return <button className="theme" id="theme" role="switch" aria-checked={dark} aria-label={t('darkMode')} title={t('darkMode')} onClick={flip}><span><svg viewBox="0 0 24 24" aria-hidden="true">{dark ? <path d="M19 14.500A8 8 0 019.500 5 8 8 0 1019 14.500z" /> : <><circle cx="12" cy="12" r="4" /><path d="M12 3v2M12 19v2M3 12h2M19 12h2M5.600 5.600L7 7M17 17l1.400 1.400M5.600 18.400L7 17M17 7l1.400-1.400" /></>}</svg></span></button>
}
