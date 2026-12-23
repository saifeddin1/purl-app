/** Moves between pages without reloading. Everything that shows a page listens through onRoute. */
const MOVED = 'purl:route', OUTSIDE = /^\/(api|w|ocr|assets)\//
export function visit(to: string, replace = false) {
  history[replace || to === location.pathname + location.search ? 'replaceState' : 'pushState'](null, '', to)
  dispatchEvent(new Event(MOVED))
}
export function onRoute(f: () => void) {
  addEventListener('popstate', f); addEventListener(MOVED, f)
  return () => { removeEventListener('popstate', f); removeEventListener(MOVED, f) }
}
/** Addresses used to look like /#/today. Those bookmarks, invites and gifts still open the right page. */
const upgrade = () => { if (/^#\//.test(location.hash)) visit('/' + location.hash.replace(/^#[\\/]+/, ''), true) }
upgrade(); addEventListener('hashchange', upgrade)
/** Ordinary links work as links: only a plain click on one of our own pages is handled here. */
document.addEventListener('click', e => {
  if (e.defaultPrevented || e.button || e.metaKey || e.ctrlKey || e.shiftKey || e.altKey) return
  const a = (e.target as Element).closest?.('a')
  if (!a?.href || a.target || a.hasAttribute('download') || a.origin !== location.origin || OUTSIDE.test(a.pathname)) return
  e.preventDefault(); visit(a.pathname + a.search)
})
