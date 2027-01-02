// ร้านค้า (หน้าแรก): แท็บไอเทม และแท็บแลกเหรียญทอง — ยอดเหรียญและการหักเหรียญอยู่บนเซิร์ฟเวอร์ทั้งหมด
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
  // popup กลางจอ: มีรูปกับชื่อตัวละคร คืน true เมื่อกดปุ่มหลัก
  function popup(c, { title, name, note, ok, cancel }) {
    return new Promise((done) => {
      const back = document.body.appendChild(el('div', 'position:fixed;inset:0;z-index:210;display:flex;align-items:center;justify-content:center;padding:16px;background:rgba(0,0,0,.75);color:#fff;font:700 14px Kanit,sans-serif;text-align:center'));
      back.id = 'coinPopup';
      const card = back.appendChild(el('div', 'width:min(100%,300px);display:flex;flex-direction:column;align-items:center;gap:10px;padding:18px;border-radius:18px;border:2px solid #facc15;background:#0f172a;box-shadow:0 0 24px #facc1588'));
      card.appendChild(el('div', 'font-size:17px;color:#fde047', title));
      const img = card.appendChild(el('img', 'width:150px;height:150px;object-fit:contain;border-radius:16px;border:2px solid #f59e0b;background:#1e293b'));
      img.src = c.sprites?.portrait || c.portrait || '';
      img.alt = '';
      card.appendChild(el('div', 'font-size:20px', name));
      if (note) card.appendChild(note);
      const row = card.appendChild(el('div', 'display:flex;gap:10px;width:100%'));
      const button = (text, bg, color, value) => {
        const b = row.appendChild(el('button', `flex:1;padding:10px;border-radius:12px;font:800 15px Kanit,sans-serif;background:${bg};color:${color}`, text));
        b.onclick = () => { back.remove(); done(value); };
      };
      if (cancel) button(cancel, '#475569', '#fff', false);
      button(ok, '#facc15', '#0f172a', true);
    });
  }
  // Mr. Satan พร้อมฟองคำพูด หางฟองชี้ไปที่ปาก
  function satanSays(panel, text) {
    const promo = panel.appendChild(el('div', 'display:flex;align-items:flex-end;gap:12px;flex-shrink:0'));
    const bubble = promo.appendChild(el('div', 'position:relative;flex:1;min-width:0;align-self:center;padding:9px 12px;border-radius:16px;background:#fff;color:#0f172a;font-size:13px;line-height:1.5;text-align:center', text));
    bubble.appendChild(el('span', 'position:absolute;right:-11px;bottom:12px;border-style:solid;border-width:7px 0 7px 12px;border-color:transparent transparent transparent #fff'));
    const satan = promo.appendChild(el('img', 'display:block;width:96px;height:96px;flex-shrink:0;object-fit:contain;image-rendering:pixelated'));
    satan.src = 'assets/gacha/mr_satan.png';
    satan.alt = 'Mr. Satan';
  }
  window.openCoinShop = async () => {
    document.getElementById('coinShop')?.remove();
    busy = false;
    const wrap = document.body.appendChild(el('div', 'position:fixed;inset:0;z-index:200;display:flex;align-items:center;justify-content:center;padding:12px;background:rgba(2,6,23,.9);color:#fff;font:700 13px Kanit,sans-serif'));
    wrap.id = 'coinShop';
    const box = wrap.appendChild(el('div', 'width:min(100%,420px);height:min(88vh,760px);display:flex;flex-direction:column;gap:8px;padding:14px;border-radius:18px;border:2px solid #facc15;background:#0f172a'));
    const head = box.appendChild(el('div', 'display:flex;justify-content:space-between;align-items:center'));
    head.appendChild(el('div', 'font-size:18px;color:#fde047', 'ร้านค้า / SHOP'));
    const close = head.appendChild(el('button', 'padding:2px 10px;border-radius:8px;background:#334155', '✕'));
    close.onclick = () => wrap.remove();
    // แท็บ
    const tabs = box.appendChild(el('div', 'display:flex;gap:8px;flex-shrink:0'));
    const panelCss = 'flex:1;min-height:0;flex-direction:column;gap:8px';
    const panels = ['ไอเทม', 'แลกเหรียญทอง'].map((label) => {
      const tab = tabs.appendChild(el('button', '', label));
      tab.type = 'button';
      return { tab, body: el('div', panelCss) };
    });
    const show = (n) => panels.forEach(({ tab, body }, i) => {
      tab.style.cssText = `flex:1;padding:9px;border-radius:12px;font:800 14px Kanit,sans-serif;border:2px solid ${i === n ? '#facc15' : '#334155'};background:${i === n ? '#facc15' : '#1e293b'};color:${i === n ? '#0f172a' : '#cbd5e1'}`;
      tab.setAttribute('aria-selected', String(i === n));
      body.style.display = i === n ? 'flex' : 'none';
    });
    panels.forEach(({ tab, body }, i) => { tab.onclick = () => show(i); box.appendChild(body); });
    const [itemsPanel, coinPanel] = panels.map((x) => x.body);
    // แท็บไอเทม: ยังไม่มีสินค้า
    satanSays(itemsPanel, 'เทคนิคพิเศษ? ไม่ต้องใช้! แค่มีของชิ้นนี้ไว้ในมือ คุณก็ดูเหนือกว่าคนทั้งโลกแล้ว');
    // ของในแท็บนี้ซื้อด้วย Zeni ของไอดี (ยอดเดียวกับที่แสดงบนหน้าแรก)
    const zeni = document.getElementById('zeniCountDisplay')?.textContent || '0';
    itemsPanel.appendChild(el('div', 'flex-shrink:0;color:#fde68a', `Zeni ของคุณ: ${zeni} Z`));
    itemsPanel.appendChild(el('div', 'margin:auto;opacity:.6;font-size:15px;text-align:center', 'ยังไม่มีไอเทมวางขาย'));
    show(0);
    satanSays(coinPanel, 'ใครว่าของชิ้นนี้ธรรมดา แชมป์โลกอย่างฉันรับประกันเองว่าของจริง 100%');
    const balance = coinPanel.appendChild(el('div', 'display:flex;align-items:center;gap:6px;flex-shrink:0', 'กำลังโหลด...'));
    coinPanel.appendChild(el('div', 'opacity:.7;font-size:11px', 'สุ่ม 10 ครั้ง ได้ 1 เหรียญทอง (สุ่มทีละครั้งไม่ได้เหรียญ)'));
    const list = coinPanel.appendChild(el('div', 'flex:1;min-height:0;overflow-y:auto;display:flex;flex-direction:column;gap:6px'));

    const draw = async () => {
      const [shop, db] = await Promise.all([cloud.call('get_coin_shop'), characters()]);
      balance.replaceChildren(coin(30), `เหรียญทองของคุณ: ${shop.coins}`);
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
        const btn = row.appendChild(el('button', `display:flex;align-items:center;gap:5px;flex-shrink:0;padding:7px 10px;border-radius:10px;color:#0f172a;background:${can ? '#facc15' : '#64748b'}`, ` ${shop.price}`));
        btn.textContent = String(shop.price);
        btn.prepend(coin(24));
        btn.disabled = !can;
        btn.onclick = async () => {
          if (busy) return;
          busy = true;
          const cost = el('div', 'display:flex;align-items:center;gap:6px;color:#fde047', `ใช้ ${shop.price} `);
          cost.appendChild(coin(22));
          if (!await popup(c, { title: 'ยืนยันแลกรับตัวนี้?', name: c.name, note: cost, ok: 'ยืนยัน', cancel: 'ยกเลิก' })) { busy = false; return; }
          try {
            await cloud.call('buy_legend', { p_char: item.id });
            cloud.start(window.syncFromAccount || (() => {})); // ดึงตัวละครล่าสุดจากเซิร์ฟเวอร์
            await draw();
            await popup(c, { title: 'ได้รับตัวละคร!', name: `${c.name} +1`, ok: 'ตกลง' });
          } catch (e) { alert(e.message); }
          busy = false;
        };
        return row;
      }));
    };
    try { await draw(); } catch (e) { balance.textContent = 'เปิดร้านไม่ได้: ' + e.message; }
  };
})();
