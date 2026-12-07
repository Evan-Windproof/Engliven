import { button, element } from './ui'

export function registerPwa() {
  if (!import.meta.env.PROD || !('serviceWorker' in navigator)) return
  let reloadOnControl = false
  navigator.serviceWorker.addEventListener('controllerchange', () => {
    if (reloadOnControl) location.reload()
  })
  const worker = new URL('./sw.js', document.baseURI)
  void navigator.serviceWorker.register(worker).then(registration => {
    function showUpdate() {
      if (!registration.waiting || !navigator.serviceWorker.controller || document.querySelector('.update-banner')) return
      const banner = element('aside', 'update-banner', 'An Engliven update is ready.')
      banner.append(button('Reload', () => {
        reloadOnControl = true
        registration.waiting?.postMessage('activate-update')
      }, 'standard'), button('Later', () => banner.remove(), 'standard'))
      document.body.append(banner)
    }
    showUpdate()
    registration.addEventListener('updatefound', () => {
      const installing = registration.installing
      installing?.addEventListener('statechange', () => {
        if (installing.state === 'installed') showUpdate()
      })
    })
  }).catch(error => console.warn('Offline setup failed.', error))
}
