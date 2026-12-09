// Ditambahkan ke service worker buatan vite-plugin-pwa (workbox.importScripts).
// Menampilkan notifikasi dari server dan membuka aplikasi saat notifikasi diketuk.

self.addEventListener('push', event => {
  let d = {}
  try {
    d = event.data ? event.data.json() : {}
  } catch {
    d = { body: event.data && event.data.text() }
  }
  event.waitUntil(
    self.registration.showNotification(d.title || 'Keuangan Kita', {
      body: d.body || '',
      tag: d.tag,
      icon: '/icon-192.png',
      badge: '/badge-96.png',
      data: { url: d.url || '/' },
      requireInteraction: !!d.penting, // peringatan tetap tampil sampai disentuh
      renotify: !!d.penting
    })
  )
})

self.addEventListener('notificationclick', event => {
  event.notification.close()
  const url = new URL((event.notification.data && event.notification.data.url) || '/', self.location.origin).href
  event.waitUntil(
    self.clients.matchAll({ type: 'window', includeUncontrolled: true }).then(list => {
      const buka = list.find(c => c.url.startsWith(self.location.origin))
      return buka ? buka.focus() : self.clients.openWindow(url)
    })
  )
})
