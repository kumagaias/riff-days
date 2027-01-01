// Caches static assets and the offline viewer only. API and auth responses are never cached.
const CACHE = 'riffdays-v2'
self.addEventListener('install', (event) => {
  event.waitUntil((async () => {
    const cache = await caches.open(CACHE)
    const page = await fetch('/offline', { cache: 'reload' })
    const assets = [...(await page.clone().text()).matchAll(/\/_next\/static\/[^"'\\\s)]+/g)].map((m) => m[0])
    await cache.put('/offline', page)
    await cache.addAll([...new Set(assets), '/icon.svg'])
    await self.skipWaiting()
  })())
})
self.addEventListener('activate', (event) => {
  event.waitUntil((async () => {
    for (const key of await caches.keys()) if (key !== CACHE) await caches.delete(key)
    await self.clients.claim()
  })())
})
self.addEventListener('fetch', (event) => {
  const url = new URL(event.request.url)
  if (event.request.method !== 'GET' || url.origin !== location.origin) return
  if (url.pathname.startsWith('/_next/static/')) {
    event.respondWith(caches.match(event.request).then((hit) => hit ?? fetch(event.request).then((res) => {
      const copy = res.clone()
      if (res.ok) caches.open(CACHE).then((c) => c.put(event.request, copy))
      return res
    })))
  } else if (event.request.mode === 'navigate') {
    event.respondWith(fetch(event.request).catch(() => caches.match('/offline')))
  }
})
