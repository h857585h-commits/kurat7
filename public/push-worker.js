// PWA & Push Messaging Service Worker - منصة كرة المنار (Offline Supported)
const CACHE_NAME = 'manar-pwa-v3';
const STATIC_ASSETS = [
  '/',
  '/manifest.webmanifest',
  '/icon-192.png',
  '/icon-512.png',
  '/favicon.ico',
];

// التثبيت وتخزين الملفات الأساسية مسبقاً
self.addEventListener('install', event => {
  event.waitUntil(
    caches.open(CACHE_NAME).then(cache => cache.addAll(STATIC_ASSETS)).catch(() => {})
  );
  self.skipWaiting();
});

// التفعيل ومسح الإصدارات القديمة من الكاش
self.addEventListener('activate', event => {
  event.waitUntil(
    caches.keys().then(keys =>
      Promise.all(keys.filter(k => k.startsWith('manar-pwa-') && k !== CACHE_NAME).map(k => caches.delete(k)))
    ).then(() => self.clients.claim())
  );
});

// معالج الجلب الذكي: جلب من الإنترنت مع حفظ بالكاش، والرجوع للكاش عند انقطاع النت
self.addEventListener('fetch', event => {
  const req = event.request;
  // دعم طلبات GET فقط للكاش (تجنب POST والخدمات الخارجية)
  if (req.method !== 'GET' || !req.url.startsWith(self.location.origin)) return;
  const url = new URL(req.url);
  // API responses and authenticated media must never enter the shared cache.
  if (url.pathname.startsWith('/api/') || url.pathname.startsWith('/_serverFn/')) return;

  event.respondWith(
    fetch(req)
      .then(res => {
        if (res.status === 200) {
          const clone = res.clone();
          caches.open(CACHE_NAME).then(cache => cache.put(req, clone)).catch(() => {});
        }
        return res;
      })
      .catch(async () => {
        const cached = await caches.match(req);
        if (cached) return cached;
        // إذا كان التنقل بين الصفحات والنت فاصل، نرجع الصفحة الرئيسية المخزنة
        if (req.mode === 'navigate') {
          return caches.match('/') || caches.match('/index.html');
        }
        return new Response('Offline', { status: 503, statusText: 'Offline' });
      })
  );
});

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
