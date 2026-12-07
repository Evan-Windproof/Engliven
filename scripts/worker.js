const scope = self.registration.scope
const prefix = 'engliven:' + scope + ':'
const version = prefix + '__VERSION__'
const entries = __ENTRIES__
const url = path => new URL(path, scope).href
const shell = url('index.html')
const recovery = url('recover.html')
const recoveryScript = url('recover.js')
const internal = url('.__engliven_pwa__/')
const catalogKey = internal + 'release'
const activeKey = internal + 'active'
const fallbackKey = internal + 'fallback'
const leaseKey = id => internal + 'leases/' + encodeURIComponent(id)
const metadata = prefix + 'metadata'
const match = (cache, path) => cache.match(path, { ignoreVary: true })

function isRelease(name) {
  return typeof name === 'string' && name.startsWith(prefix) && /^[0-9a-f]{16}$/.test(name.slice(prefix.length))
}

async function releaseNames() {
  return (await caches.keys()).filter(isRelease)
}

async function verified(path, digest) {
  const response = await fetch(path === './index.html' ? scope : url(path), { cache: 'no-store', redirect: 'error' })
  if (!response.ok) throw new Error('HTTP ' + response.status + ' for ' + path)
  const bytes = await response.clone().arrayBuffer()
  const hash = await crypto.subtle.digest('SHA-256', bytes)
  const actual = Array.from(new Uint8Array(hash), value => value.toString(16).padStart(2, '0')).join('')
  if (actual !== digest || !validType(response, url(path))) throw new Error('Unexpected deployment resource: ' + path)
  return response
}

function validType(response, path) {
  const type = (response.headers.get('content-type') ?? '').toLowerCase()
  const pathname = new URL(path).pathname
  if (pathname.endsWith('.html')) return type.includes('text/html')
  if (pathname.endsWith('.js')) return /javascript|ecmascript/.test(type)
  if (pathname.endsWith('.css')) return type.includes('text/css')
  if (/\.(webp|png|svg|ico|jpe?g|avif)$/.test(pathname)) return type.startsWith('image/')
  if (pathname.endsWith('.webmanifest')) return /json|manifest/.test(type)
  return !type.includes('text/html')
}

self.addEventListener('install', event => {
  event.waitUntil((async () => {
    try {
      const cache = await caches.open(version)
      const resources = await Promise.all(Object.entries(entries).map(async ([path, digest]) => [
        url(path), await verified(path, digest),
      ]))
      await Promise.all(resources.map(([path, response]) => cache.put(path, response)))
      await cache.put(catalogKey, new Response(JSON.stringify(entries)))
    } catch (error) {
      await caches.delete(version).catch(() => {})
      console.warn('Engliven update could not be cached.', error)
      throw error
    }
  })())
})

self.addEventListener('activate', event => {
  event.waitUntil((async () => {
    // Claim on fresh installation too. Cleanup failures must not reject activation.
    await self.clients.claim()
    try {
      const names = await releaseNames()
      const installedAt = names.indexOf(version)
      const older = installedAt < 0 ? [] : names.slice(0, installedAt)
      const meta = await caches.open(metadata)
      const former = await (await match(meta, activeKey))?.text()
      const previous = former !== version && names.includes(former) ? former : older.at(-1)
      const clients = await self.clients.matchAll({ type: 'window' })
      const live = new Set(clients.map(client => leaseKey(client.id)))
      const retained = new Set([version, previous])
      for (const key of await meta.keys()) {
        if (key.url.startsWith(internal + 'leases/') && !live.has(key.url)) await meta.delete(key)
      }
      for (const key of live) {
        const pinned = await (await match(meta, key))?.text()
        if (names.includes(pinned)) retained.add(pinned)
        else if (previous) await meta.put(key, new Response(previous))
      }
      if (previous) await meta.put(fallbackKey, new Response(previous))
      else await meta.delete(fallbackKey)
      await meta.put(activeKey, new Response(version))
      await Promise.all(older.filter(name => !retained.has(name)).map(name => caches.delete(name)))
    } catch (error) {
      console.warn('Engliven cache maintenance will retry on a later activation.', error)
    }
  })())
})

self.addEventListener('message', event => {
  if (event.data?.type !== 'activate-update' && event.data !== 'activate-update') return
  if (event.source?.type !== 'window' || !event.source.url.startsWith(scope)) return
  event.waitUntil((async () => {
    if (!(await readyShell(version).catch(() => undefined))) await recoverCurrentShell()
    if (await readyShell(version)) await self.skipWaiting()
  })().catch(error => console.warn('Engliven could not activate the update.', error)))
})

async function openRelease(name) {
  if (!isRelease(name) || !(await caches.has(name))) return
  const cache = await caches.open(name)
  return cache
}

async function readyShell(name) {
  const cache = await openRelease(name)
  if (!cache) return
  const catalog = name === version ? entries : await (await match(cache, catalogKey))?.json()
  if (!catalog) return
  const cached = new Set((await cache.keys()).map(request => request.url))
  for (const [path, digest] of Object.entries(catalog)) {
    const target = url(path)
    if (cached.has(target)) {
      if (!/\.(?:html|js|css)$/.test(path)) continue
      const response = await match(cache, target)
      if (response?.ok && validType(response, target)) continue
    }
    if (name !== version) return
    await cache.put(target, await verified(path, digest))
  }
  const response = await match(cache, shell)
  if (response && validType(response, shell)) return response
}

async function recoverCurrentShell() {
  // Recover an evicted release as a whole. If storage is unavailable, the
  // verified online shell and its exact assets can still be served.
  const shellResponse = await verified('./index.html', entries['./index.html'])
  const resources = await Promise.all(Object.entries(entries).map(async ([path, hash]) => [
    url(path), path === './index.html' ? shellResponse.clone() : await verified(path, hash),
  ]))
  try {
    const cache = await caches.open(version)
    await Promise.all(resources.map(([path, response]) => cache.put(path, response)))
    await cache.put(catalogKey, new Response(JSON.stringify(entries)))
  } catch {
    // A healthy online release can run even if Cache Storage is blocked.
  }
  return shellResponse
}

async function navigate(event) {
  const meta = await caches.open(metadata).catch(() => undefined)
  const clientId = event.resultingClientId
  async function pin(name) {
    if (clientId) await meta?.put(leaseKey(clientId), new Response(name))
  }

  const current = await readyShell(version).catch(() => undefined) ??
    await recoverCurrentShell().catch(() => undefined)
  if (current) {
    await pin(version).catch(() => {})
    return current
  }

  if (meta) {
    try {
      const fallback = await (await match(meta, fallbackKey))?.text()
      const response = await readyShell(fallback)
      if (response) {
        await pin(fallback)
        return response
      }
    } catch {
      // A failed Cache Storage operation must not become a navigation error.
    }
  }

  return new Response(`<!doctype html><html lang="en"><meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<title>Engliven could not load</title><main><h1>Engliven could not load.</h1>
<p>Please check your connection and try again.</p>
<p><a href="${scope}">Retry</a> · <a href="${recovery}">Repair offline files</a></p></main></html>`, {
    status: 503,
    headers: { 'Content-Type': 'text/html; charset=utf-8', 'Cache-Control': 'no-store' },
  })
}

function unavailable(status) {
  return new Response(null, { status, headers: { 'Cache-Control': 'no-store' } })
}

async function asset(event, path) {
  let pinned
  try {
    const meta = await caches.open(metadata)
    if (event.clientId) pinned = await (await match(meta, leaseKey(event.clientId)))?.text()
  } catch {
    // Cache Storage may be unavailable. Try the exact deployed version below.
  }
  const names = [isRelease(pinned) ? pinned : version]
  const immutable = /^\.\/assets\/.+-[\w-]{8,}\.[^/]+$/.test(path)
  // Older games can still request exact, immutable Vite asset names after takeover.
  if (immutable && (!isRelease(pinned) || pinned !== version)) {
    names.push(...(await releaseNames().catch(() => [])).filter(name => name !== names[0]).reverse())
  }
  for (const name of names) {
    try {
      const cache = await openRelease(name)
      const response = cache && await match(cache, url(path))
      if (response && validType(response, url(path))) return response
    } catch {
      // A missing or unreadable cache entry may be recoverable from the network.
    }
  }
  const expected = names[0] === version ? entries[path] : undefined
  if (expected) {
    try {
      const response = await verified(path, expected)
      try { await (await caches.open(version)).put(url(path), response.clone()) } catch { /* Storage may be unavailable. */ }
      return response
    } catch {
      return unavailable(503)
    }
  }
  if (isRelease(pinned) && pinned !== version && !immutable) return unavailable(404)
  try {
    const response = await fetch(event.request)
    if (!response.ok) return unavailable(response.status)
    return validType(response, url(path)) ? response : unavailable(404)
  } catch {
    return unavailable(503)
  }
}

self.addEventListener('fetch', event => {
  const { request } = event
  if (request.method !== 'GET' || !request.url.startsWith(scope)) return
  const target = new URL(request.url)
  target.search = ''
  if (target.href === recovery || target.href === url('recover') || target.href === recoveryScript || target.href === url('sw.js')) return
  if (request.mode === 'navigate') {
    if (target.href === scope || target.href === shell) event.respondWith(navigate(event))
  } else {
    const path = './' + target.href.slice(scope.length)
    event.respondWith(asset(event, path))
  }
})
