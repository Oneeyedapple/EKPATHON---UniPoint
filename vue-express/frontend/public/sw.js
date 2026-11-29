// Service worker του UniPoint: ΜΟΝΟ για ειδοποιήσεις push όσων ακολουθούν ένα σημείο.
// Δεν αποθηκεύει σελίδες (καμία κρυφή μνήμη), ώστε να μη βλέπει κανείς παλιά κατάσταση.
self.addEventListener('install', () => self.skipWaiting());
self.addEventListener('activate', (e) => e.waitUntil(self.clients.claim()));

self.addEventListener('push', (event) => {
  let data = {};
  try {
    data = event.data ? event.data.json() : {};
  } catch {
    data = { title: 'UniPoint', body: event.data?.text() ?? '' };
  }
  event.waitUntil(
    self.registration.showNotification(data.title || 'UniPoint', {
      body: data.body || '',
      lang: data.lang || 'el',
      tag: data.tag, // νεότερη ειδοποίηση για το ίδιο σημείο αντικαθιστά την παλιά
      renotify: Boolean(data.tag),
      icon: '/icons/icon-192.png',
      badge: '/icons/icon-192.png',
      data: { url: data.url || '/' },
    }),
  );
});

self.addEventListener('notificationclick', (event) => {
  event.notification.close();
  const url = new URL(event.notification.data?.url || '/', self.location.origin);
  // Μόνο σελίδες του δικού μας origin.
  if (url.origin !== self.location.origin) return;
  event.waitUntil(
    self.clients.matchAll({ type: 'window', includeUncontrolled: true }).then((wins) => {
      for (const w of wins) {
        if ('focus' in w && new URL(w.url).origin === url.origin) {
          w.navigate(url.href);
          return w.focus();
        }
      }
      return self.clients.openWindow(url.href);
    }),
  );
});
