// Network first, so a new version always wins. The last page seen still opens without a connection.
addEventListener('install', () => skipWaiting())
addEventListener('activate', e => e.waitUntil(clients.claim()))
addEventListener('fetch', e => {
  const u = new URL(e.request.url)
  if (e.request.method !== 'GET' || u.origin !== location.origin || /^\/(api|w|ocr)\//.test(u.pathname)) return
  const page = e.request.mode === 'navigate' && !/\.\w+$/.test(u.pathname) // every page is the same file, so one copy opens them all offline
  e.respondWith(fetch(e.request).then(r => { if (r.ok) { const c = r.clone(); caches.open('purl').then(x => x.put(page ? '/' : e.request, c)) } return r }).catch(async () => (await caches.match(page ? '/' : e.request)) ?? Response.error()))
})
