// PWA & Push Messaging Service Worker - منصة كرة المنار
self.addEventListener('install', () => self.skipWaiting());
self.addEventListener('activate', event => event.waitUntil(self.clients.claim()));

// معالج الجلب لتلبية معايير PWA القياسية
self.addEventListener('fetch', () => {});

// استقبال إشعارات الهاتف
self.addEventListener('push', event => {
  let data;
  try { data = event.data?.json(); } catch { return; }
  if (!data || typeof data.title !== 'string' || typeof data.body !== 'string') return;
  event.waitUntil(self.registration.showNotification(data.title, {
    body: data.body,
    icon: '/icon-192.png',
    badge: '/icon-192.png',
    tag: data.tag,
    dir: 'rtl',
    lang: 'ar',
    data: { href: data.href || '/notifications' },
  }));
});

// النقر على الإشعار وفتح التطبيق
self.addEventListener('notificationclick', event => {
  event.notification.close();
  const url = new URL(event.notification.data?.href || '/notifications', self.location.origin);
  if (url.origin !== self.location.origin) return;
  event.waitUntil((async () => {
    const windows = await self.clients.matchAll({ type: 'window', includeUncontrolled: true });
    const client = windows.find(w => new URL(w.url).origin === url.origin);
    if (client) { await client.navigate(url.href); return client.focus(); }
    return self.clients.openWindow(url.href);
  })());
});
