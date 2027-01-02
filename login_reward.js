// รางวัลล็อกอินต่อเนื่อง 7 วัน (หน้าแรก) วันและรางวัลกำหนดบนเซิร์ฟเวอร์
(() => {
  const GEMS = { 1: 100, 3: 200, 6: 350, 7: 500 };
  const APPLIED = 'GAME_LOGIN_APPLIED'; // วันที่ที่ใส่ Zeni/ไอเทมลงเซฟแล้ว กันได้ซ้ำหรือตกหล่น
  let busy = false;
  const read = (k, d) => { try { return JSON.parse(localStorage.getItem(k)) ?? d; } catch { return d; } };
  const el = (tag, css, text) => {
    const n = document.createElement(tag);
    if (css) n.style.cssText = css;
    if (text != null) n.textContent = text;
    return n;
  };
  const accKey = () => 'db_rpg_account_data_' + localStorage.getItem('rpg_uid');
  const itemInfo = (id) => window.Items?.CATALOG.find((i) => i.id === id);

  // Zeni และไอเทมเก็บในเซฟของเกม จึงใส่ฝั่งเครื่องหลังเซิร์ฟเวอร์บันทึกการรับแล้ว
  async function apply(date, reward) {
    if (!reward?.item || read(APPLIED, '') === date || !window.Items) return;
    if (await cloud.flush()) { location.reload(); return; } // มีเซฟใหม่กว่า: โหลดก่อน
    if (read(APPLIED, '') === date) return;
    const a = read(accKey(), {});
    const total = Math.max(0, Number(a.coins ?? a.zeni) || 0) + reward.zeni;
    for (const k of [accKey(), 'db_rpg_account', 'db_rpg_save']) {
      const d = read(k, {});
      if (d.currencies) d.currencies.zeni = total;
      localStorage.setItem(k, JSON.stringify({ ...d, coins: total, zeni: total }));
    }
    const z = document.getElementById('zeniCountDisplay');
    if (z) z.textContent = total.toLocaleString();
    window.Items.setQty(reward.item, (window.Items.inv()[reward.item] || 0) + 1);
    localStorage.setItem(APPLIED, JSON.stringify(date));
    await cloud.flush();
    cloud.start(window.syncFromAccount || (() => {}));
  }

  const overlay = (id, z) => {
    document.getElementById(id)?.remove();
    const wrap = document.body.appendChild(el('div', `position:fixed;inset:0;z-index:${z};display:flex;align-items:center;justify-content:center;padding:12px;background:rgba(2,6,23,.9);color:#fff;font:700 13px Kanit,sans-serif;text-align:center`));
    wrap.id = id;
    return wrap;
  };
  const coinImg = (size) => {
    const i = el('img', `display:inline-block;width:${size}px;height:${size}px;vertical-align:middle`);
    i.src = 'assets/gacha/gold_coin.png';
    i.alt = 'เหรียญทอง';
    return i;
  };

  // ---- หน้าตา ----
  const STYLE = `
  #loginBoard .panel{position:relative;width:min(100%,400px);margin-top:18px;padding:32px 12px 16px;border-radius:18px;border:2px solid #b8913f;background:linear-gradient(180deg,#123049,#0b1c30);box-shadow:0 0 0 4px #0b1c30,0 0 0 5px #6b5526,0 18px 50px rgba(0,0,0,.6)}
  #loginBoard .title{position:absolute;top:-22px;left:50%;transform:translateX(-50%);white-space:nowrap;padding:6px 22px;font-size:19px;font-weight:900;color:#ffe9a8;text-shadow:0 2px 0 #5b3d06;background:linear-gradient(180deg,#1d4a66,#0f2a42);border:2px solid #e2b857;border-radius:6px 6px 18px 18px;box-shadow:0 0 16px rgba(250,204,21,.35)}
  #loginBoard .x{position:absolute;top:8px;right:8px;width:30px;height:30px;border-radius:50%;background:#1e3a55;border:2px solid #7c9cb8;font-weight:900;line-height:1}
  #loginBoard .scroll{max-height:calc(100vh - 130px);overflow-y:auto;display:flex;flex-direction:column;gap:10px;padding:2px}
  #loginBoard .grid{display:grid;grid-template-columns:repeat(3,1fr);gap:8px}
  #loginBoard .cell{position:relative;min-width:0;min-height:108px;display:flex;flex-direction:column;align-items:center;justify-content:center;gap:2px;padding:6px 2px;border-radius:12px;border:2px solid #2f5d7c;background:linear-gradient(180deg,#1b4260,#11293f);box-shadow:inset 0 0 14px rgba(0,0,0,.35)}
  #loginBoard .cell.done{border-color:#2fa58a;background:linear-gradient(180deg,#1c5558,#133a40)}
  #loginBoard .cell.done .art{opacity:.45}
  #loginBoard .cell.today{border-color:#ffd45e;background:linear-gradient(180deg,#4a3d18,#231f17);animation:lrGlow 1.4s ease-in-out infinite}
  #loginBoard .cell.big{grid-column:1/-1;min-height:118px;border-color:#c9992f;background:linear-gradient(180deg,#4b4128,#1f2430)}
  #loginBoard .cell.big.today{border-color:#ffd45e}
  #loginBoard .day{font-size:13px;color:#8fd3f4}
  #loginBoard .cell.today .day,#loginBoard .cell.big .day{color:#ffe9a8}
  #loginBoard .tick{position:absolute;top:2px;right:7px;font-size:20px;font-weight:900;color:#4ade80}
  #loginBoard .tag{position:absolute;top:0;left:0;padding:1px 10px;font-size:10px;color:#3b2a05;background:linear-gradient(90deg,#ffe9a8,#e2b857);border-radius:9px 0 10px 0}
  #loginBoard .art{height:46px;display:flex;align-items:center;justify-content:center;gap:10px}
  #loginBoard .claim{position:relative;overflow:hidden;align-self:center;width:82%;padding:12px;border-radius:10px;border:2px solid #fff0b8;font:900 17px Kanit,sans-serif;color:#3b2a05;background:linear-gradient(180deg,#ffe58a,#e0a92b);box-shadow:0 0 18px rgba(250,204,21,.45);flex-shrink:0}
  #loginBoard .claim:disabled{border-color:#5b6b7f;color:#cbd5e1;background:#33455c;box-shadow:none}
  #loginBoard .claim:not(:disabled)::after{content:'';position:absolute;top:0;bottom:0;width:40px;left:-60px;transform:skewX(-20deg);background:rgba(255,255,255,.55);animation:lrShine 2.2s infinite}
  #loginToast{position:fixed;left:50%;bottom:14px;transform:translateX(-50%);z-index:230;width:min(calc(100% - 24px),380px);display:flex;align-items:center;gap:12px;padding:12px 14px;border-radius:16px;border:2px solid #e2b857;background:linear-gradient(180deg,#1b4260,#0f2438);color:#fff;font:700 13px Kanit,sans-serif;text-align:left;box-shadow:0 0 26px rgba(250,204,21,.45);animation:lrUp .35s ease-out;cursor:pointer}
  @keyframes lrShake{0%,100%{transform:rotate(0)}25%{transform:rotate(-5deg)}75%{transform:rotate(5deg)}}
  @keyframes lrPop{from{opacity:.3;transform:scale(1.18)}}
  @keyframes lrRise{from{opacity:0;transform:translateY(120px) scale(.3)}}
  @keyframes lrGlow{50%{box-shadow:0 0 18px 3px rgba(250,204,21,.6)}}
  @keyframes lrShine{60%,100%{left:120%}}
  @keyframes lrUp{from{opacity:0;transform:translate(-50%,40px)}}`;
  const gem = (size) => {
    const i = el('img', `display:inline-block;width:${size}px;height:${size}px`);
    i.src = 'assets/ui/gem.png';
    i.alt = 'เพชร';
    return i;
  };
  const BOX = 'assets/ui/gift_closed.png', BOX_OPEN = 'assets/ui/gift_open.png';
  const pic = (src, css) => {
    const i = el('img', css);
    i.src = src;
    i.alt = '';
    return i;
  };
  const gift = (size) => pic(BOX, `display:inline-block;width:${size}px;height:${size}px`);
  const wait = (ms) => new Promise((done) => setTimeout(done, ms));

  // เปิดกล่อง: กล่องปิดสั่น → กล่องเปิด → ไอเทมที่ได้ลอยขึ้นมา (แตะเพื่อข้าม)
  async function openBox(reward) {
    const back = overlay('loginOpen', 225);
    const stage = back.appendChild(el('div', 'position:relative;width:260px;height:360px'));
    const box = stage.appendChild(pic(BOX, 'position:absolute;left:0;bottom:30px;width:260px;height:260px;animation:lrShake .45s ease-in-out infinite'));
    let skip;
    const skipped = new Promise((done) => { skip = done; });
    back.onclick = () => skip();
    const run = async () => {
      await wait(900);
      box.src = BOX_OPEN;
      box.style.animation = 'lrPop .35s ease-out';
      await wait(450);
      const item = itemInfo(reward.item);
      if (item) {
        const prize = stage.appendChild(el('div', 'position:absolute;left:0;right:0;top:0;display:flex;flex-direction:column;align-items:center;gap:2px;animation:lrRise .5s ease-out'));
        const icon = prize.appendChild(window.Items.iconEl(item, 120));
        icon.style.filter = 'drop-shadow(0 0 14px #fde047)';
        const name = stage.appendChild(el('div', 'position:absolute;left:-30px;right:-30px;bottom:0;font-size:16px;color:#ffe9a8', `${item.name} +1`));
        name.style.animation = 'lrPop .35s ease-out';
      }
      await wait(1800);
    };
    await Promise.race([run(), skipped]);
    back.remove();
  }

  function toast(day, reward) {
    document.getElementById('loginToast')?.remove();
    const box = document.body.appendChild(el('div'));
    box.id = 'loginToast';
    const art = box.appendChild(el('div', 'flex-shrink:0;width:66px;display:flex;flex-direction:column;align-items:center;gap:4px'));
    const text = box.appendChild(el('div', 'min-width:0'));
    text.appendChild(el('div', 'font-size:17px;color:#ffe9a8', `ได้รับรางวัลวันที่ ${day}!`));
    if (reward.item) {
      const item = itemInfo(reward.item);
      if (item) art.appendChild(window.Items.iconEl(item, 66));
      text.appendChild(el('div', 'font-size:18px;color:#fde047', `+${reward.zeni.toLocaleString()} Zeni`));
      text.appendChild(el('div', '', `${item?.name || reward.item} +1`));
    } else {
      art.appendChild(gem(60));
      if (reward.coins) art.appendChild(coinImg(40));
      text.appendChild(el('div', 'font-size:18px;color:#fde047', `+${reward.gems} เพชร`));
      if (reward.coins) text.appendChild(el('div', '', `เหรียญทอง +${reward.coins}`));
    }
    text.appendChild(el('div', 'font-size:10px;opacity:.55', 'แตะเพื่อปิด'));
    box.onclick = () => box.remove();
    setTimeout(() => box.remove(), 8000);
  }

  function board(state) {
    if (!document.getElementById('loginStyle')) {
      const style = document.head.appendChild(el('style', '', STYLE));
      style.id = 'loginStyle';
    }
    new Image().src = BOX_OPEN; // โหลดรูปกล่องเปิดไว้ก่อน จะได้ไม่กระตุกตอนเปิด
    const wrap = overlay('loginBoard', 210);
    const panel = wrap.appendChild(el('div'));
    panel.className = 'panel';
    const add = (parent, tag, cls, text) => {
      const n = parent.appendChild(el(tag, '', text));
      n.className = cls;
      return n;
    };
    add(panel, 'div', 'title', 'รางวัลล็อกอินต่อเนื่อง');
    add(panel, 'button', 'x', '✕').onclick = () => wrap.remove();
    const box = add(panel, 'div', 'scroll');
    box.appendChild(el('div', 'font-size:12px;opacity:.85;padding:0 26px', 'เข้าเกมทุกวันเพื่อรับรางวัลต่อเนื่อง ขาดวันไหนเริ่มนับวันที่ 1 ใหม่ (เปลี่ยนวันเวลา 00:00 น.)'));
    const grid = add(box, 'div', 'grid');
    for (let day = 1; day <= 7; day++) {
      const done = day < state.day || (day === state.day && state.claimed);
      const today = day === state.day && !state.claimed;
      const cell = add(grid, 'div', `cell${done ? ' done' : ''}${today ? ' today' : ''}${day === 7 ? ' big' : ''}`);
      if (day === 7) add(cell, 'span', 'tag', 'GRAND REWARD');
      if (done) add(cell, 'span', 'tick', '✓');
      add(cell, 'div', 'day', `วันที่ ${day}`);
      const art = add(cell, 'div', 'art');
      if (day === 7) {
        art.append(gem(50), el('span', 'font-size:22px;color:#ffe9a8', '+'), coinImg(46));
        add(cell, 'div', '', '500 เพชร + 1 เหรียญ');
      } else if (GEMS[day]) {
        art.appendChild(gem(46));
        add(cell, 'div', '', `${GEMS[day]} เพชร`);
      } else {
        const got = day === state.day && state.claimed && itemInfo(state.reward?.item);
        art.appendChild(got ? window.Items.iconEl(got, 46) : gift(52));
        add(cell, 'div', '', 'ไอเทมสุ่ม');
        cell.appendChild(el('div', 'font-size:11px;color:#fde68a', 'Zeni 20k-50k'));
      }
    }
    const btn = add(box, 'button', 'claim', state.claimed ? 'รับของวันนี้แล้ว พรุ่งนี้มาใหม่นะ' : `รับรางวัลวันที่ ${state.day}`);
    btn.disabled = state.claimed;
    btn.onclick = async () => {
      if (busy) return;
      busy = true;
      btn.disabled = true;
      btn.textContent = 'กำลังรับ...';
      try {
        const r = await cloud.call('claim_login');
        if (r.reward.gems) {
          window.persistGemsToAccount?.(r.gems);
          const count = document.getElementById('gemCountDisplay');
          if (count) count.textContent = r.gems;
        }
        await apply(r.date, r.reward);
        if (r.reward.item) await openBox(r.reward);
        board({ day: r.day, claimed: true, reward: r.reward });
        toast(r.day, r.reward);
      } catch (e) {
        alert(e.message);
        wrap.remove();
      }
      busy = false;
    };
  }

  window.openLoginReward = async () => {
    try { board(await cloud.call('get_login')); } catch (e) { alert('เปิดรางวัลล็อกอินไม่ได้: ' + e.message); }
  };

  // เปิดหน้าแรก: ใส่รางวัลที่ค้าง และเด้งหน้าต่างเองวันละครั้งถ้ายังไม่ได้รับ
  setTimeout(async () => {
    try {
      const state = await cloud.call('get_login');
      if (state.claimed) await apply(state.date, state.reward);
      else if (localStorage.getItem('rpg_login_seen') !== state.date) {
        localStorage.setItem('rpg_login_seen', state.date);
        board(state);
      }
    } catch (e) { console.warn('[login]', e.message); }
  }, 2000);
})();
