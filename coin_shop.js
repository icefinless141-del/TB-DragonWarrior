// ร้านแลกเหรียญทอง (หน้าแรก) ยอดเหรียญและการหักเหรียญอยู่บนเซิร์ฟเวอร์ทั้งหมด
(() => {
  let busy = false;
  const el = (tag, css, text) => {
    const n = document.createElement(tag);
    if (css) n.style.cssText = css;
    if (text != null) n.textContent = text;
    return n;
  };
  const coin = (size) => {
    const i = el('img', `width:${size}px;height:${size}px;vertical-align:middle`);
    i.src = 'assets/gacha/gold_coin.png';
    i.alt = 'เหรียญทอง';
    return i;
  };
  async function characters() {
    const j = await (await fetch('characters_db.json', { cache: 'no-store' })).json();
    return Object.fromEntries(Object.values(j.characters || j).map((c) => [c.id, c]));
  }
  window.openCoinShop = async () => {
    document.getElementById('coinShop')?.remove();
    const wrap = document.body.appendChild(el('div', 'position:fixed;inset:0;z-index:200;display:flex;align-items:center;justify-content:center;padding:12px;background:rgba(2,6,23,.9);color:#fff;font:700 13px Kanit,sans-serif'));
    wrap.id = 'coinShop';
    const box = wrap.appendChild(el('div', 'width:min(100%,420px);max-height:88vh;display:flex;flex-direction:column;gap:8px;padding:14px;border-radius:18px;border:2px solid #facc15;background:#0f172a'));
    const head = box.appendChild(el('div', 'display:flex;justify-content:space-between;align-items:center'));
    head.appendChild(el('div', 'font-size:18px;color:#fde047', 'ร้านแลกเหรียญทอง'));
    const close = head.appendChild(el('button', 'padding:2px 10px;border-radius:8px;background:#334155', '✕'));
    close.onclick = () => wrap.remove();
    const balance = box.appendChild(el('div', '', 'กำลังโหลด...'));
    box.appendChild(el('div', 'opacity:.7;font-size:11px', 'สุ่ม 10 ครั้ง ได้ 1 เหรียญทอง (สุ่มทีละครั้งไม่ได้เหรียญ)'));
    const list = box.appendChild(el('div', 'overflow-y:auto;display:flex;flex-direction:column;gap:6px'));

    const draw = async () => {
      const [shop, db] = await Promise.all([cloud.call('get_coin_shop'), characters()]);
      balance.replaceChildren(coin(30), ` เหรียญทองของคุณ: ${shop.coins}`);
      list.replaceChildren(...shop.items.filter((i) => db[i.id]).map((item) => {
        const c = db[item.id];
        const row = el('div', 'display:flex;align-items:center;gap:10px;padding:6px;border-radius:12px;background:#1e293b');
        const img = row.appendChild(el('img', 'width:52px;height:52px;object-fit:cover;border-radius:10px;border:2px solid #f59e0b'));
        img.src = c.sprites?.portrait || c.portrait || '';
        img.alt = '';
        const info = row.appendChild(el('div', 'flex:1;min-width:0'));
        info.appendChild(el('div', '', c.name));
        info.appendChild(el('div', 'opacity:.6;font-size:11px', `${c.title || ''}${item.count ? ` • มีแล้ว ${item.count}` : ''}`));
        const can = shop.coins >= shop.price;
        const btn = row.appendChild(el('button', `padding:7px 10px;border-radius:10px;color:#0f172a;background:${can ? '#facc15' : '#64748b'}`, ` ${shop.price}`));
        btn.prepend(coin(24));
        btn.disabled = !can;
        btn.onclick = async () => {
          if (busy || !confirm(`ใช้ ${shop.price} เหรียญทอง แลก ${c.name} ?`)) return;
          busy = true;
          try {
            await cloud.call('buy_legend', { p_char: item.id });
            alert(`ได้รับ ${c.name} แล้ว`);
            cloud.start(window.syncFromAccount || (() => {})); // ดึงตัวละครล่าสุดจากเซิร์ฟเวอร์
            await draw();
          } catch (e) { alert(e.message); }
          busy = false;
        };
        return row;
      }));
    };
    try { await draw(); } catch (e) { balance.textContent = 'เปิดร้านไม่ได้: ' + e.message; }
  };
})();
