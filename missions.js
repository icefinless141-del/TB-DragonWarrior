// ภารกิจประจำวัน (ปุ่มเควสหน้าแรก) ความคืบหน้าและการแจกเพชรอยู่บนเซิร์ฟเวอร์
(() => {
  let busy = false;
  const el = (tag, css, text) => {
    const n = document.createElement(tag);
    if (css) n.style.cssText = css;
    if (text != null) n.textContent = text;
    return n;
  };
  const ready = (m) => !m.claimed && m.progress >= m.target;
  const load = async () => {
    await cloud.flushMissions(); // ส่งผลการเล่นที่ค้างอยู่ก่อน
    return cloud.call('get_missions');
  };
  function badge(list) {
    const btn = document.getElementById('questButton');
    if (!btn) return;
    document.getElementById('questBadge')?.remove();
    const n = list.filter(ready).length;
    if (!n) return;
    const b = btn.appendChild(el('span', 'position:absolute;top:-6px;right:-6px;min-width:20px;height:20px;padding:0 5px;border-radius:10px;background:#f43f5e;color:#fff;font:900 11px/20px Kanit,sans-serif;text-align:center', String(n)));
    b.id = 'questBadge';
  }
  window.openMissions = async () => {
    document.getElementById('missionBox')?.remove();
    const wrap = document.body.appendChild(el('div', 'position:fixed;inset:0;z-index:200;display:flex;align-items:center;justify-content:center;padding:12px;background:rgba(2,6,23,.9);color:#fff;font:700 13px Kanit,sans-serif'));
    wrap.id = 'missionBox';
    const box = wrap.appendChild(el('div', 'width:min(100%,420px);max-height:88vh;display:flex;flex-direction:column;gap:8px;padding:14px;border-radius:18px;border:2px solid #38bdf8;background:#0f172a'));
    const head = box.appendChild(el('div', 'display:flex;justify-content:space-between;align-items:center'));
    head.appendChild(el('div', 'font-size:18px;color:#7dd3fc', 'ภารกิจประจำวัน'));
    const close = head.appendChild(el('button', 'padding:2px 10px;border-radius:8px;background:#334155', '✕'));
    close.onclick = () => wrap.remove();
    // ป้าบาบะ พร้อมฟองคำพูดนับถอยหลังถึงเที่ยงคืนเวลาไทย
    const promo = box.appendChild(el('div', 'display:flex;align-items:flex-start;justify-content:flex-end;gap:12px;flex-shrink:0;margin-top:-6px'));
    const bubble = promo.appendChild(el('div', 'position:relative;margin-top:20px;padding:8px 14px;border-radius:16px;background:#fff;color:#0f172a;font-size:14px;text-align:center;font-variant-numeric:tabular-nums'));
    const words = bubble.appendChild(el('span'));
    bubble.appendChild(el('span', 'position:absolute;right:-11px;top:50%;margin-top:-7px;border-style:solid;border-width:7px 0 7px 12px;border-color:transparent transparent transparent #fff'));
    const baba = promo.appendChild(el('img', 'display:block;width:52px;height:96px;flex-shrink:0;object-fit:contain;image-rendering:pixelated'));
    baba.src = 'assets/ui/baba.png';
    baba.alt = 'ป้าบาบะ';
    const DAY = 86400000;
    const dayNo = () => Math.floor((Date.now() + 7 * 3600000) / DAY); // ไทย = UTC+7
    let day = dayNo(), redraw = null;
    const tick = () => {
      if (!wrap.isConnected) return clearInterval(timer);
      const left = Math.ceil((DAY - ((Date.now() + 7 * 3600000) % DAY)) / 1000);
      words.textContent = `เรามีเวลา ${[left / 3600, (left / 60) % 60, left % 60].map((v) => String(Math.floor(v)).padStart(2, '0')).join(':')} นะจ๊ะ`;
      if (day !== dayNo()) { day = dayNo(); redraw?.().catch(() => {}); } // ข้ามเที่ยงคืน: โหลดภารกิจใหม่
    };
    const timer = setInterval(tick, 1000);
    tick();
    const login = box.appendChild(el('button', 'flex-shrink:0;padding:8px;border-radius:10px;border:1px solid #facc15;background:#3b2f0b;color:#fde047;font:800 13px Kanit,sans-serif', '🎁 ดูรางวัลล็อกอินต่อเนื่อง'));
    login.onclick = () => window.openLoginReward?.();
    const summary = box.appendChild(el('div', '', 'กำลังโหลด...'));
    box.appendChild(el('div', 'opacity:.7;font-size:11px', 'รีเซ็ตทุกวันเวลา 00:00 น. ภารกิจที่ทำเสร็จต้องกดรับก่อนรีเซ็ต'));
    const rows = box.appendChild(el('div', 'overflow-y:auto;min-height:0;display:flex;flex-direction:column;gap:6px'));

    const draw = async () => {
      const list = await load();
      badge(list);
      const got = list.reduce((s, m) => s + (m.claimed ? m.gems : 0), 0);
      const total = list.reduce((s, m) => s + m.gems, 0);
      summary.innerHTML = `วันนี้รับแล้ว ${got.toLocaleString()} / ${total.toLocaleString()} <img src="assets/ui/gem.png" alt="เพชร" style="display:inline-block;width:1.6em;height:1.6em;vertical-align:-0.3em">`;
      rows.replaceChildren(...list.map((m) => {
        const row = el('div', `display:flex;align-items:center;gap:10px;padding:9px;border-radius:12px;background:#1e293b;flex-shrink:0;opacity:${m.claimed ? 0.55 : 1}`);
        const info = row.appendChild(el('div', 'flex:1;min-width:0'));
        info.appendChild(el('div', '', m.title));
        const track = info.appendChild(el('div', 'height:6px;margin:5px 0 3px;border-radius:3px;background:#334155;overflow:hidden'));
        track.appendChild(el('div', `height:100%;width:${Math.round((m.progress / m.target) * 100)}%;background:${m.progress >= m.target ? '#34d399' : '#38bdf8'}`));
        const sub = info.appendChild(el('div', 'font-size:11px;opacity:.7'));
        sub.innerHTML = `${Number(m.progress)}/${Number(m.target)}  •  <img src="assets/ui/gem.png" alt="เพชร" style="display:inline-block;width:1.6em;height:1.6em;vertical-align:-0.3em"> ${Number(m.gems)}`;
        const can = ready(m);
        const btn = row.appendChild(el('button', `flex-shrink:0;min-width:76px;padding:9px 10px;border-radius:10px;font:800 13px Kanit,sans-serif;color:${can ? '#022c22' : '#e2e8f0'};background:${can ? '#34d399' : '#475569'}`, m.claimed ? 'รับแล้ว' : can ? 'รับ' : 'ยังไม่ครบ'));
        btn.disabled = !can;
        btn.onclick = async () => {
          if (busy) return;
          busy = true;
          try {
            const r = await cloud.call('claim_mission', { p_mission: m.id });
            window.persistGemsToAccount?.(r.gems);
            const gem = document.getElementById('gemCountDisplay');
            if (gem) gem.textContent = r.gems;
            await draw();
          } catch (e) { alert(e.message); }
          busy = false;
        };
        return row;
      }));
    };
    busy = false;
    redraw = draw;
    try { await draw(); } catch (e) { summary.textContent = 'เปิดภารกิจไม่ได้: ' + e.message; }
  };
  load().then(badge).catch(() => {}); // จุดแจ้งเตือนตอนเปิดหน้า
})();
