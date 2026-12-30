// เก็บรูปใน assets/ ไว้ในเครื่อง: มีแล้วใช้ของในเครื่อง ไม่มีค่อยโหลดแล้วเก็บ
const CACHE = 'tbdw-assets-v1';
self.addEventListener('install', () => self.skipWaiting());
self.addEventListener('activate', e => e.waitUntil(self.clients.claim()));
self.addEventListener('fetch', e => {
  const url = new URL(e.request.url);
  if (e.request.method !== 'GET' || url.origin !== location.origin) return;
  if (url.searchParams.has('v')) return; // ตัวอัปเดตต้องได้ไฟล์ใหม่จากเซิร์ฟเวอร์
  if (!/\/assets\/.+\.(png|jpe?g|webp|gif|svg)$/i.test(url.pathname)) return;
  e.respondWith(caches.open(CACHE).then(async c => {
    const hit = await c.match(e.request, { ignoreSearch: true });
    if (hit) return hit;
    const res = await fetch(e.request);
    if (res.ok) c.put(url.pathname, res.clone()).catch(() => {});
    return res;
  }));
});
