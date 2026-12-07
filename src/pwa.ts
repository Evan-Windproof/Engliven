import { button, element } from './ui'

export function registerPwa(prepareReload: () => Promise<boolean>) {
  if (!import.meta.env.PROD || !('serviceWorker' in navigator)) return
  const service = navigator.serviceWorker
  let controller = service.controller
  let candidate: ServiceWorker | null = null
  let accepted: { worker: ServiceWorker; reload: () => Promise<void> } | null = null
  let banner: HTMLElement | undefined
  let dismissed: ServiceWorker | null = null
  let timeout = 0
  let reloading = false

  function announce(worker: ServiceWorker) {
    if (candidate === worker && banner?.isConnected) return
    candidate = worker
    banner?.remove()
    if (dismissed === worker) return compact(worker)

    const panel = element('aside', 'update-banner')
    panel.setAttribute('aria-label', 'Engliven update')
    const status = element('span', '', 'An Engliven update is ready.')
    status.setAttribute('aria-live', 'polite')
    const update = button('Update and reload', async () => {
      if (reloading || accepted) return
      update.disabled = true
      later.disabled = true
      if (service.controller === worker) {
        await reload()
        return
      }
      accepted = { worker, reload }
      status.textContent = 'Applying the update…'
      function activationFailed() {
        if (accepted?.worker !== worker) return
        accepted = null
        status.textContent = 'The update could not be started. Try again.'
        update.disabled = false
        later.disabled = false
      }
      try {
        worker.postMessage({ type: 'activate-update' })
        timeout = window.setTimeout(activationFailed, 12_000)
      } catch {
        activationFailed()
      }
    }, 'standard')
    const later = button('Later', () => {
      dismissed = worker
      compact(worker)
    }, 'standard')
    panel.append(status, update, later)
    banner = panel
    document.body.append(panel)

    async function reload() {
      reloading = true
      clearTimeout(timeout)
      status.textContent = 'Finishing local saves…'
      try {
        if (await prepareReload()) {
          location.reload()
          return
        }
      } catch {
        // An unsuccessful save leaves the current page open.
      }
      reloading = false
      status.textContent = 'Game progress could not be saved. Export a backup in Settings before reloading.'
      update.disabled = false
      later.disabled = false
    }

    if (service.controller !== worker) {
      worker.addEventListener('statechange', () => {
        if (worker.state !== 'redundant') return
        if (candidate !== worker) return
        clearTimeout(timeout)
        accepted = null
        candidate = null
        banner?.remove()
      })
    }
  }

  function compact(worker: ServiceWorker) {
    banner?.remove()
    const panel = element('aside', 'update-banner')
    panel.append(button('Update available', () => {
      dismissed = null
      panel.remove()
      announce(worker)
    }, 'standard'))
    banner = panel
    document.body.append(panel)
  }

  service.addEventListener('controllerchange', () => {
    const next = service.controller
    const previous = controller
    controller = next
    if (!next || !previous || next === previous) return
    clearTimeout(timeout)
    const choice = accepted
    accepted = null
    if (choice?.worker === next) void choice.reload()
    else announce(next)
  })

  const worker = new URL('./sw.js', document.baseURI)
  void service.register(worker, { updateViaCache: 'none' }).then(registration => {
    function showWaiting() {
      if (registration.waiting && service.controller) announce(registration.waiting)
    }

    function watchInstallation() {
      const installing = registration.installing
      if (!installing) return
      installing.addEventListener('statechange', () => {
        if (installing.state === 'installed') showWaiting()
      })
    }

    let checking: Promise<ServiceWorkerRegistration> | undefined
    let checkedAt = 0
    function check(force = false) {
      if (checking || (!force && Date.now() - checkedAt < 60_000)) return
      checkedAt = Date.now()
      checking = registration.update()
      void checking.then(showWaiting, () => {
        // An interrupted or offline check leaves the active build in place.
      }).finally(() => { checking = undefined })
    }

    showWaiting()
    watchInstallation()
    registration.addEventListener('updatefound', watchInstallation)
    window.addEventListener('online', () => check(true))
    document.addEventListener('visibilitychange', () => {
      if (document.visibilityState === 'visible') check()
    })
    window.setInterval(() => {
      if (document.visibilityState === 'visible') check()
    }, 60_000)
  }).catch(error => console.warn('Engliven offline setup could not start.', error))
}
