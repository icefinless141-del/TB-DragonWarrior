// ตรวจอัปเดตทุกครั้งที่เปิดเกม แล้วโหลดเฉพาะรูปใหม่หรือรูปที่เปลี่ยน
(async () => {
  if (!('serviceWorker' in navigator) || !window.caches) return;
  navigator.serviceWorker.register('sw.js');
  const TREE = 'https://api.github.com/repos/icefinless141-del/TB-DragonWarrior/git/trees/main?recursive=1';
  const cache = await caches.open('tbdw-assets-v1');
  // เคยโหลดครบ และเบราว์เซอร์ยังไม่ได้ลบทิ้ง
  const ready = localStorage.getItem('tbdw_ready') === '1' && (await cache.keys()).length > 0;

  async function download(progress) {
    const r = await fetch(TREE);
    if (!r.ok) throw new Error('list');
    const files = (await r.json()).tree.filter(f => f.type === 'blob' && /^assets\/.+\.(png|jpe?g|webp|gif|svg)$/i.test(f.path));
    let saved = {};
    try { saved = JSON.parse(localStorage.getItem('tbdw_files')) || {}; } catch {}
    const path = f => new URL(f.path.split('/').map(encodeURIComponent).join('/'), location.href).pathname;
    const have = new Set((await cache.keys()).map(k => new URL(k.url).pathname));
    const todo = files.filter(f => saved[f.path] !== f.sha || !have.has(path(f)));
    let done = 0, failed = 0, next = 0;
    const worker = async () => {
      while (next < todo.length) {
        const f = todo[next++];
        try {
          // ?v=sha กันได้ไฟล์เก่าที่ยังค้างอยู่ในแคชของเซิร์ฟเวอร์
          const res = await fetch(`${path(f)}?v=${f.sha}`, { cache: 'reload' });
          if (!res.ok) throw new Error(res.status);
          await cache.put(path(f), res);
          saved[f.path] = f.sha;
        } catch { failed++; }
        progress(++done, todo.length);
      }
    };
    await Promise.all(Array.from({ length: 6 }, worker));
    localStorage.setItem('tbdw_files', JSON.stringify(saved));
    if (failed) throw new Error(`ขาด ${failed} ไฟล์`);
    localStorage.setItem('tbdw_ready', '1');
  }

  // ตรวจครั้งเดียวต่อการเปิดเกมหนึ่งครั้ง (สลับหน้าไปมาไม่ตรวจซ้ำ)
  if (ready && sessionStorage.getItem('tbdw_checked')) return;

  const box = document.body.appendChild(document.createElement('div'));
  box.style.cssText = 'position:fixed;inset:0;z-index:1000;background:#0b1430;color:#f8fafc;display:flex;flex-direction:column;align-items:center;justify-content:center;gap:14px;padding:24px;text-align:center;font:600 15px Kanit,sans-serif';
  box.innerHTML = `<div style="font-size:20px;font-weight:800">โหลดทรัพยากร</div>
    <div style="width:min(80vw,300px);height:14px;border-radius:99px;background:#1e293b;overflow:hidden"><div data-bar style="height:100%;width:0;background:#f59e0b"></div></div>
    <div data-pct style="font-size:34px;font-weight:800;color:#fbbf24">0%</div>
    <div data-text>กำลังตรวจสอบอัปเดต...</div>
    <div style="font-size:12px;color:#94a3b8">${ready ? 'อย่าปิดหน้านี้' : 'ครั้งแรกประมาณ 117 MB แนะนำให้ใช้ Wi-Fi และอย่าปิดหน้านี้'}</div>
    <button data-retry hidden style="padding:10px 18px;border-radius:10px;border:0;background:#f59e0b;color:#111827;font:inherit">ลองใหม่</button>
    <button data-skip hidden style="background:none;border:0;color:#94a3b8;font:inherit;text-decoration:underline">เข้าเกมก่อน (รูปอาจโหลดช้า)</button>`;
  const $ = k => box.querySelector(`[data-${k}]`);
  async function run() {
    $('retry').hidden = $('skip').hidden = true;
    try {
      navigator.storage?.persist?.().catch(() => {});
      await download((n, all) => {
        const pct = Math.floor(n / all * 100);
        $('bar').style.width = pct + '%';
        $('pct').textContent = pct + '%';
        $('text').textContent = `${n}/${all} ไฟล์`;
      });
      sessionStorage.setItem('tbdw_checked', '1');
      $('bar').style.width = '100%';
      $('pct').textContent = '100%';
      $('text').textContent = 'ข้อมูลเป็นปัจจุบันแล้ว';
      setTimeout(() => box.remove(), 800);
    } catch (e) {
      // ตรวจอัปเดตไม่ได้แต่มีข้อมูลเดิมครบ ให้เข้าเกมเลย
      if (ready && !String(e.message).startsWith('ขาด')) return box.remove();
      // กันผู้เล่นติดค้างเมื่อเน็ตหลุดหรือเครื่องเต็ม
      $('text').textContent = 'โหลดไม่ครบ ตรวจอินเทอร์เน็ตหรือพื้นที่ในเครื่อง';
      $('retry').hidden = $('skip').hidden = false;
    }
  }
  $('retry').onclick = run;
  $('skip').onclick = () => box.remove();
  run();
})();
