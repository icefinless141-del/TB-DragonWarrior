// ปุ่มดาวน์โหลดรูปทั้งเกมลงเครื่อง
(() => {
  if (!('serviceWorker' in navigator) || !window.caches) return;
  navigator.serviceWorker.register('sw.js');
  const TREE = 'https://api.github.com/repos/icefinless141-del/TB-DragonWarrior/git/trees/main?recursive=1';
  const b = document.createElement('button');
  b.type = 'button';
  b.textContent = '⬇️ โหลดเกม';
  b.style.cssText = 'position:fixed;top:calc(8px + env(safe-area-inset-top,0px));left:50%;transform:translateX(-50%);z-index:90;padding:6px 10px;border-radius:999px;border:1px solid #38bdf8;background:rgba(2,6,23,.9);color:#e0f2fe;font:700 11px Kanit,sans-serif;white-space:nowrap';
  document.body.appendChild(b);
  b.onclick = async () => {
    b.disabled = true;
    try {
      b.textContent = 'กำลังตรวจไฟล์...';
      const r = await fetch(TREE);
      if (!r.ok) throw new Error('list');
      const files = (await r.json()).tree.filter(f => f.type === 'blob' && /^assets\/.+\.(png|jpe?g|webp|gif|svg)$/i.test(f.path));
      const cache = await caches.open('tbdw-assets-v1');
      let saved = {};
      try { saved = JSON.parse(localStorage.getItem('tbdw_files')) || {}; } catch {}
      navigator.storage?.persist?.();
      let done = 0, failed = 0, next = 0;
      const worker = async () => {
        while (next < files.length) {
          const f = files[next++];
          const url = new URL(f.path.split('/').map(encodeURIComponent).join('/'), location.href).pathname;
          try {
            if (saved[f.path] !== f.sha || !(await cache.match(url))) {
              const res = await fetch(url, { cache: 'reload' });
              if (!res.ok) throw new Error(res.status);
              await cache.put(url, res);
              saved[f.path] = f.sha;
            }
          } catch { failed++; }
          b.textContent = `กำลังโหลด ${Math.floor(++done / files.length * 100)}%`;
        }
      };
      await Promise.all(Array.from({ length: 6 }, worker));
      localStorage.setItem('tbdw_files', JSON.stringify(saved));
      b.textContent = failed ? `ขาด ${failed} ไฟล์ กดซ้ำ` : '✅ โหลดครบแล้ว';
    } catch {
      b.textContent = 'โหลดไม่ได้ ลองใหม่';
    }
    b.disabled = false;
  };
})();
