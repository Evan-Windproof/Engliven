const repair = document.querySelector('#repair')
const status = document.querySelector('#repair-status')
const scope = new URL('./', location.href).href

repair.addEventListener('click', async () => {
  repair.disabled = true
  status.textContent = 'Checking the connection…'
  try {
    const response = await fetch(new URL('sw.js', scope), { cache: 'no-store' })
    if (!response.ok || !/javascript|ecmascript/.test(response.headers.get('content-type') ?? '')) {
      throw new Error('The game is not available online.')
    }
    const registration = await navigator.serviceWorker.getRegistration(scope)
    if (registration?.scope === scope) await registration.unregister()
    const prefix = 'engliven:' + scope + ':'
    for (const key of await caches.keys()) {
      if (key.startsWith(prefix) && /^(?:[0-9a-f]{16}|metadata)$/.test(key.slice(prefix.length))) {
        await caches.delete(key)
      }
    }
    location.replace(scope)
  } catch {
    status.textContent = 'Repair could not finish. Check your connection and try again.'
    repair.disabled = false
  }
})
