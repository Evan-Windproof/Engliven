const prefix = 'engliven:' + self.registration.scope + ':'
const version = prefix + '__VERSION__'
const shell = new URL('./index.html', self.registration.scope).href
const files = __FILES__

self.addEventListener('install', event => {
  event.waitUntil(caches.open(version).then(cache => cache.addAll(files)))
})

self.addEventListener('activate', event => {
  event.waitUntil((async () => {
    for (const key of await caches.keys()) {
      if (key.startsWith(prefix) && key !== version) await caches.delete(key)
    }
    await self.clients.claim()
  })())
})

self.addEventListener('message', event => {
  if (event.data === 'activate-update') self.skipWaiting()
})

self.addEventListener('fetch', event => {
  const { request } = event
  if (request.method !== 'GET' || !request.url.startsWith(self.registration.scope)) return
  event.respondWith((async () => {
    const cache = await caches.open(version)
    const cached = await cache.match(request.mode === 'navigate' ? shell : request.url, { ignoreVary: true })
    return cached ?? fetch(request)
  })())
})
