// Only notifications. shortcut: no offline cache, so the app needs internet like the website does.
self.addEventListener('install', () => self.skipWaiting())
self.addEventListener('activate', (e) => e.waitUntil(self.clients.claim()))

self.addEventListener('push', (e) => {
  let m = {}
  try { m = e.data.json() } catch {}
  e.waitUntil(self.registration.showNotification(m.title || 'Bazzimar', {
    body: m.body || '',
    icon: '/images/brand/icon-192.png',
    badge: '/images/brand/favicon.png',
    data: { url: m.url || '/' },
  }))
})

self.addEventListener('notificationclick', (e) => {
  e.notification.close()
  const url = new URL(e.notification.data?.url || '/', self.location.origin)
  if (url.origin === self.location.origin) e.waitUntil(self.clients.openWindow(url.href))
})
