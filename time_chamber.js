// ห้องกาลเวลา (หน้าแรก): ฝากตัวละครรับ EXP เวลานับบนเซิร์ฟเวอร์ ส่วนเลเวลและ Zeni เก็บในเซฟของเกมเหมือนเดิม
(() => {
  const FEE = 15000;          // Zeni ต่อการเข้า 1 ครั้ง (เอาออกก่อนเวลาไม่คืน)
  const RATE = 3500;         // EXP ต่อชั่วโมง (ต้องตรงกับ time_chamber.sql)
  const MAX_SEC = 8 * 3600;
  const MAX_LV = 50;
  const LOCK_KEY = 'GAME_TRAINING';
  let busy = false;

  const read = (k, d) => { try { return JSON.parse(localStorage.getItem(k)) ?? d; } catch { return d; } };
  const put = (k, v) => localStorage.setItem(k, JSON.stringify(v));
  const el = (tag, css, text) => {
    const n = document.createElement(tag);
    if (css) n.style.cssText = css;
    if (text != null) n.textContent = text;
    return n;
  };
  const idOf = (c) => (typeof c === 'string' ? c : c?.charId || c?.dbId || c?.id);
  const accKey = () => 'db_rpg_account_data_' + localStorage.getItem('rpg_uid');
  const roster = () => read(accKey(), {}).characters || read('db_rpg_account', {}).characters || [];
  const need = (lv) => Math.round(100 * Math.pow(lv, 1.35) + (lv - 1) * 50); // สูตรเดียวกับหน้าต่อสู้
  const clock = (s) => [s / 3600, (s / 60) % 60, s % 60].map((v) => String(Math.floor(v)).padStart(2, '0')).join(':');
  const wallet = () => { const a = read(accKey(), {}); return Math.max(0, Number(a.coins ?? a.zeni) || 0); };

  function progressOf(id) {
    let best = { lv: 1, exp: 0 };
    for (const c of roster().filter((x) => idOf(x) === id)) {
      const p = { lv: Math.max(1, Math.floor(Number(c.lv ?? c.level) || 1)), exp: Math.max(0, Number(c.exp) || 0) };
      if (p.lv > best.lv || (p.lv === best.lv && p.exp > best.exp)) best = p;
    }
    return best;
  }
  function afterExp({ lv, exp }, gain) {
    exp += gain;
    while (lv < MAX_LV && exp >= need(lv)) { exp -= need(lv); lv++; }
    if (lv >= MAX_LV) { lv = MAX_LV; exp = 0; }
    return { lv, exp };
  }

  // แก้ทุกสำเนาของรายชื่อตัวละคร/ทีมในเครื่อง
  function editSaves(fn) {
    for (const k of [accKey(), 'db_rpg_account', 'db_rpg_save', 'db_rpg_owned_roster', 'db_rpg_team']) {
      const data = read(k, null);
      if (!data) continue;
      if (Array.isArray(data)) { put(k, fn(data, k === 'db_rpg_team')); continue; }
      for (const f of ['characters', 'ownedCharacters', 'team']) if (Array.isArray(data[f])) data[f] = fn(data[f], f === 'team');
      put(k, data);
    }
  }
  function setLocked(ids) {
    put(LOCK_KEY, ids);
    editSaves((list, isTeam) => (isTeam ? list.map((m) => (m && ids.includes(idOf(m)) ? null : m)) : list));
  }
  function grantExp(id, gain) {
    const from = progressOf(id);
    const to = afterExp(from, gain);
    editSaves((list) => list.map((c) => {
      if (!c || typeof c !== 'object' || idOf(c) !== id) return c;
      const growth = 1 + 0.06 * Math.max(0, to.lv - (Number(c.lv ?? c.level) || from.lv));
      const next = { ...c, lv: to.lv, level: to.lv, exp: to.exp, nextExp: need(to.lv), maxExp: need(to.lv), expPct: Math.min(100, (to.exp / need(to.lv)) * 100) };
      for (const s of ['maxHp', 'atk', 'def']) if (Number(c[s]) > 0) next[s] = Math.round(c[s] * growth);
      if (c.hp !== undefined && next.maxHp) next.hp = next.maxHp;
      return next;
    }));
    return { from, to };
  }
  function addZeni(amount) {
    const total = Math.max(0, wallet() + amount);
    for (const k of [accKey(), 'db_rpg_account', 'db_rpg_save']) {
      const d = read(k, {});
      if (d.currencies) d.currencies.zeni = total;
      put(k, { ...d, coins: total, zeni: total });
    }
    const z = document.getElementById('zeniCountDisplay');
    if (z) z.textContent = total.toLocaleString();
  }
  const refreshPage = () => { window.cloud.start(window.syncFromAccount || (() => {})); };

  let dbCache = null;
  async function characters() {
    if (!dbCache) {
      const j = await (await fetch('characters_db.json', { cache: 'no-store' })).json();
      dbCache = Object.fromEntries(Object.values(j.characters || j).map((c) => [c.id, c]));
    }
    return dbCache;
  }
  // อัปเดตรายการในเครื่องทันที แล้วค่อยเซฟขึ้นเซิร์ฟเวอร์เบื้องหลัง
  function keep(next) {
    slots = next.sort((a, b) => a.slot - b.slot);
    slotsAt = Date.now();
    setLocked(slots.map((t) => t.char));
    badge();
  }
  const current = () => slots.map((t) => ({ ...t, seconds: Math.min(MAX_SEC, t.seconds + Math.floor((Date.now() - slotsAt) / 1000)) }));
  const saveLater = () => cloud.flush().then((newer) => (newer ? location.reload() : refreshPage()));
  // ตัวเลขบนปุ่ม: จำนวนตัวที่ฝึกครบเวลาแล้ว
  let slots = [], slotsAt = 0;
  function badge() {
    const btn = document.getElementById('chamberButton');
    if (!btn) return;
    const n = slots.filter((t) => t.seconds + (Date.now() - slotsAt) / 1000 >= MAX_SEC).length;
    let b = document.getElementById('chamberBadge');
    if (!n) return b?.remove();
    b ||= btn.appendChild(el('span', 'position:absolute;top:-6px;right:-6px;min-width:20px;height:20px;padding:0 5px;border-radius:10px;background:#f43f5e;color:#fff;font:900 11px/20px Kanit,sans-serif;text-align:center'));
    b.id = 'chamberBadge';
    b.textContent = n;
  }
  setInterval(badge, 1000);
  async function load() {
    const list = await cloud.call('get_training');
    slots = list;
    slotsAt = Date.now();
    setLocked(list.map((t) => t.char));
    badge();
    return list;
  }

  const overlay = (id, z) => {
    document.getElementById(id)?.remove();
    const wrap = document.body.appendChild(el('div', `position:fixed;inset:0;z-index:${z};display:flex;align-items:center;justify-content:center;padding:12px;background:rgba(2,6,23,.9);color:#fff;font:700 13px Kanit,sans-serif`));
    wrap.id = id;
    return wrap;
  };
  const portrait = (c, size) => {
    const img = el('img', `display:block;width:${size}px;height:${size}px;flex-shrink:0;object-fit:contain;border-radius:10px;border:2px solid #a78bfa;background:#0f172a`);
    img.src = c?.sprites?.portrait || c?.portrait || '';
    img.alt = '';
    return img;
  };
  function popup(c, { title, lines, ok, cancel, blocked }) {
    return new Promise((done) => {
      const back = overlay('chamberPopup', 220);
      const card = back.appendChild(el('div', 'width:min(100%,300px);display:flex;flex-direction:column;align-items:center;gap:10px;padding:18px;border-radius:18px;border:2px solid #a78bfa;background:#0f172a;text-align:center'));
      card.appendChild(el('div', 'font-size:17px;color:#c4b5fd', title));
      card.appendChild(portrait(c, 130));
      card.appendChild(el('div', 'font-size:19px', c?.name || ''));
      for (const line of lines) card.appendChild(typeof line === 'string' ? el('div', 'opacity:.85', line) : line);
      const row = card.appendChild(el('div', 'display:flex;gap:10px;width:100%'));
      const button = (text, bg, color, value) => {
        const b = row.appendChild(el('button', `flex:1;padding:10px;border-radius:12px;font:800 15px Kanit,sans-serif;background:${bg};color:${color}`, text));
        b.onclick = () => { back.remove(); done(value); };
        return b;
      };
      if (cancel) button(cancel, '#475569', '#fff', false);
      const yes = button(ok, '#a78bfa', '#1e1b4b', true);
      if (blocked) { yes.disabled = true; yes.style.opacity = '.4'; }
    });
  }

  window.openTimeChamber = async () => {
    const wrap = overlay('timeChamber', 200);
    const box = wrap.appendChild(el('div', 'width:min(100%,420px);max-height:88vh;display:flex;flex-direction:column;gap:8px;padding:14px;border-radius:18px;border:2px solid #a78bfa;background:#111033'));
    // ภาพวิหารเป็นหัวหน้าต่าง ไล่สีเข้มด้านบนให้อ่านตัวหนังสือได้
    const banner = box.appendChild(el('div', 'display:flex;flex-direction:column;gap:8px;flex-shrink:0;height:170px;margin:-14px -14px 0;padding:14px;border-radius:16px 16px 0 0;text-shadow:0 1px 3px #000,0 0 6px #000;background:linear-gradient(180deg,rgba(17,16,51,.6),rgba(17,16,51,0) 50%,rgba(17,16,51,0) 85%,#111033),url("assets/ui/time_room.png") center 85%/cover no-repeat'));
    const head = banner.appendChild(el('div', 'display:flex;justify-content:space-between;align-items:center'));
    const title = head.appendChild(el('div', 'font-size:18px;color:#c4b5fd', 'ห้องกาลเวลา'));
    const close = head.appendChild(el('button', 'padding:2px 10px;border-radius:8px;background:#334155', '✕'));
    close.onclick = () => wrap.remove();
    const money = banner.appendChild(el('div', 'color:#fde68a', 'กำลังโหลด...'));
    box.appendChild(el('div', 'opacity:.75;font-size:11px;flex-shrink:0', `ได้ ${RATE.toLocaleString()} EXP ต่อชั่วโมง สูงสุด 8 ชั่วโมง • ค่าเข้า ${FEE.toLocaleString()} Zeni ต่อตัว (ไม่คืน) • ตัวที่อยู่ในห้องใช้ต่อสู้ไม่ได้`));
    const body = box.appendChild(el('div', 'overflow-y:auto;min-height:0;display:flex;flex-direction:column;gap:8px'));
    let ticks = [];
    const timer = setInterval(() => { if (!wrap.isConnected) return clearInterval(timer); ticks.forEach((t) => t()); }, 1000);

    const run = async (job) => {
      if (busy) return;
      busy = true;
      try { await job(); } catch (e) { alert(e.message); }
      busy = false;
    };

    async function draw() {
      const [, db] = await Promise.all([load(), characters()]);
      render(db);
    }

    function render(db) {
      const list = current();
      const fetched = Date.now();
      ticks = [];
      title.textContent = 'ห้องกาลเวลา';
      money.textContent = `Zeni ของคุณ: ${wallet().toLocaleString()}`;
      body.replaceChildren(...[1, 2, 3].map((slot) => {
        const t = list.find((x) => x.slot === slot);
        const row = el('div', 'display:flex;align-items:center;gap:10px;padding:9px;border-radius:12px;background:#1e1b4b;flex-shrink:0;min-height:84px');
        if (!t) {
          const add = row.appendChild(el('button', 'width:100%;min-height:64px;border-radius:10px;border:2px dashed #6366f1;color:#c7d2fe;font:800 14px Kanit,sans-serif', '+ เลือกตัวละครเข้าฝึก'));
          add.onclick = () => pick(slot, list, db);
          return row;
        }
        const c = db[t.char];
        row.appendChild(portrait(c, 58));
        const info = row.appendChild(el('div', 'flex:1;min-width:0'));
        info.appendChild(el('div', '', c?.name || t.char));
        const level = info.appendChild(el('div', 'font-size:11px;color:#c4b5fd'));
        const time = info.appendChild(el('div', 'font-size:11px;opacity:.8;font-variant-numeric:tabular-nums'));
        const track = info.appendChild(el('div', 'height:6px;margin-top:4px;border-radius:3px;background:#312e81;overflow:hidden'));
        const bar = track.appendChild(el('div', 'height:100%'));
        const out = row.appendChild(el('button', 'flex-shrink:0;padding:9px 10px;border-radius:10px;font:800 12px Kanit,sans-serif;background:#a78bfa;color:#1e1b4b', 'เอาออก'));
        const seconds = () => Math.min(MAX_SEC, t.seconds + Math.floor((Date.now() - fetched) / 1000));
        const tick = () => {
          const s = seconds(), gain = Math.floor((s * RATE) / 3600), from = progressOf(t.char), to = afterExp(from, gain);
          level.textContent = `LV ${from.lv}${to.lv > from.lv ? ` → ${to.lv}` : ''} • +${gain.toLocaleString()} EXP`;
          time.textContent = s >= MAX_SEC ? 'ครบ 8 ชั่วโมงแล้ว' : `${clock(s)} / 08:00:00`;
          bar.style.cssText = `height:100%;width:${(s / MAX_SEC) * 100}%;background:${s >= MAX_SEC ? '#34d399' : '#a78bfa'}`;
        };
        tick();
        ticks.push(tick);
        out.onclick = () => run(async () => {
          const s = seconds();
          const lines = [`ได้ประมาณ ${Math.floor((s * RATE) / 3600).toLocaleString()} EXP`];
          if (s < MAX_SEC) lines.push(`ยังไม่ครบเวลา (เหลือ ${clock(MAX_SEC - s)})`);
          const fresh = cloud.flush(); // เช็คเซฟระหว่างที่รอผู้เล่นกดยืนยัน
          if (!await popup(c, { title: 'เอาออกจากห้อง?', lines, ok: 'ยืนยัน', cancel: 'ยกเลิก' })) return;
          title.textContent = 'กำลังเอาออก...';
          if (await fresh) { location.reload(); return; } // มีเซฟใหม่กว่า: โหลดก่อนค่อยรับ EXP
          const r = await cloud.call('end_training', { p_slot: slot });
          const { from, to } = grantExp(r.char, r.exp);
          keep(current().filter((x) => x.slot !== slot));
          render(db);
          saveLater();
          await popup(c, { title: 'ฝึกเสร็จแล้ว!', lines: [`+${r.exp.toLocaleString()} EXP`, `LV ${from.lv} → ${to.lv}`], ok: 'ตกลง' });
        });
        return row;
      }));
    }

    function pick(slot, list, db) {
      ticks = [];
      title.textContent = 'เลือกตัวละคร';
      const inside = list.map((t) => t.char);
      const seen = new Set();
      const own = roster().filter((c) => db[idOf(c)] && !seen.has(idOf(c)) && seen.add(idOf(c)))
        .filter((c) => !inside.includes(idOf(c)))
        .sort((a, b) => progressOf(idOf(b)).lv - progressOf(idOf(a)).lv);
      const back = el('button', 'flex-shrink:0;padding:8px;border-radius:10px;background:#334155;font:800 13px Kanit,sans-serif', '← กลับ');
      back.onclick = () => run(draw);
      const grid = el('div', 'display:grid;grid-template-columns:repeat(3,1fr);gap:6px;flex-shrink:0');
      for (const owned of own) {
        const id = idOf(owned), c = db[id], { lv } = progressOf(id), max = lv >= MAX_LV;
        const card = grid.appendChild(el('button', `display:flex;flex-direction:column;align-items:center;gap:3px;min-width:0;padding:6px;border-radius:10px;background:#1e1b4b;font:700 11px Kanit,sans-serif;color:#fff;opacity:${max ? 0.4 : 1}`));
        card.appendChild(portrait(c, 56));
        card.appendChild(el('span', '', c.name));
        card.appendChild(el('span', 'color:#c4b5fd', max ? 'LV MAX' : `LV ${lv}`));
        card.disabled = max;
        card.onclick = () => run(async () => {
          // ยอดหลังหักค่าเข้า: พอ = เขียว, ไม่พอ = แดง
          const have = wallet(), short = FEE - have;
          const after = el('div', 'font-size:15px;font-variant-numeric:tabular-nums', `มี ${have.toLocaleString()} → `);
          after.appendChild(el('span', `color:${short > 0 ? '#f87171' : '#4ade80'}`, short > 0 ? `ขาดอีก ${short.toLocaleString()}` : `เหลือ ${(-short).toLocaleString()}`));
          const lines = [`LV ${lv} • ค่าเข้า ${FEE.toLocaleString()} Zeni`, after, 'ระหว่างฝึกจะถูกเอาออกจากทีม'];
          const fresh = cloud.flush();
          if (!await popup(c, { title: 'ส่งเข้าห้องกาลเวลา?', lines, ok: 'ยืนยัน', cancel: 'ยกเลิก', blocked: short > 0 })) return;
          title.textContent = 'กำลังส่งเข้าห้อง...';
          if (await fresh) { location.reload(); return; }
          try { await cloud.call('start_training', { p_slot: slot, p_char: id }); } catch (e) { await draw(); throw e; }
          addZeni(-FEE);
          keep([...current(), { slot, char: id, seconds: 0 }]);
          render(db);
          saveLater();
        });
      }
      if (!own.length) grid.appendChild(el('div', 'grid-column:1/-1;opacity:.6;text-align:center;padding:20px', 'ไม่มีตัวละครที่ส่งเข้าได้'));
      body.replaceChildren(back, grid);
    }

    busy = false;
    try { await draw(); } catch (e) { money.textContent = 'เปิดห้องไม่ได้: ' + e.message; }
  };
  // เปิดหน้าแรก: อัปเดตรายชื่อตัวที่อยู่ในห้องจากเซิร์ฟเวอร์
  setTimeout(() => load().catch(() => {}), 1500);
})();
