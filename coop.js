// Co-op ตีบอส: คนละ 3 ตัว ลงทีละตัว สลับเทิร์น P1 → บอส → P2 → บอส
// เครื่องเจ้าของห้องคำนวณผลทั้งหมด เครื่องเพื่อนส่งท่าและรับสถานะกลับมาแสดง
(() => {
  const read = (k, d) => { try { return JSON.parse(localStorage.getItem(k)) ?? d; } catch { return d; } };
  const stage = read('db_rpg_active_stage', null);
  const C = stage?.id === 'coop' ? stage.coop : null;
  if (!C?.room || !window.cloud) return;

  const TURN_MS = 30000;
  const me = C.host ? 0 : 1;
  const SPOT = [{ x: 0.31, y: 0.66, bobOffset: 0 }, { x: 0.14, y: 0.85, bobOffset: 1.8 }];
  const NAMES = C.players.map((p) => String(p.name || 'ผู้เล่น'));
  const STATE_KEYS = ['atk', 'def', 'critRatePct', 'dodgePct', 'hp', 'maxHp', 'ki', 'maxKi', 'actedThisTurn', 'stunTurns',
    '_charge', '_itemHit', '_itemGuard', '_itemDodge', '_tAtk', '_tHp', '_tCrit', '_tDodge', '_tagInit'];
  let units = null, api = null, owner = 0, used = [false, false], charge = null, bossTurns = 0;
  let joined = false, over = false, acting = false, deadline = 0, seq = 0, turnKey = '', uiKey = '';
  let lastSeen = Date.now(), fxQueue = [], consumed = false, left = 0;

  const E = () => window.PvpEngine;
  const S = () => E().state;
  const channel = cloud.sb.channel('coop:' + C.room, { config: { broadcast: { self: false } } });
  const send = (data) => channel.send({ type: 'broadcast', event: 'm', payload: data });
  const el = (tag, css, text) => {
    const n = document.createElement(tag);
    if (css) n.style.cssText = css;
    if (text != null) n.textContent = text;
    return n;
  };
  const say = (unit, text) => E()?.float(unit, text);
  const itemOf = (p) => window.Items?.CATALOG.find((i) => i.id === C.players[p].item);

  // ---------- ตัวละครในสนาม / ตัวสำรอง ----------
  function place(unit, p) {
    unit.pos = { x: SPOT[p].x, y: SPOT[p].y };
    unit.homePos = { ...unit.pos };
    unit.bobOffset = SPOT[p].bobOffset;
  }
  function swapIn(p, i) {
    const unit = units[p][i];
    place(unit, p);
    S().party[p] = unit;
    api.bind();
  }
  function refill() {
    if (!units || !C.host) return;
    [0, 1].forEach((p) => {
      if (S().party[p]?.hp > 0) return;
      const i = units[p].findIndex((u) => u.hp > 0);
      if (i < 0) return;
      swapIn(p, i);
      units[p][i].actedThisTurn = p !== owner;
      say(units[p][i], 'ลงสนาม!');
    });
  }
  function newTurn() {
    if (!units) return;
    refill();
    if (units[1 - owner].some((u) => u.hp > 0)) owner = 1 - owner;
    [0, 1].forEach((p) => { if (S().party[p]) S().party[p].actedThisTurn = false; });
    const idle = S().party[1 - owner];
    if (idle) idle.actedThisTurn = true;
    deadline = 0;
  }

  // ตาบอสหลังผู้เล่นคนแรก = ยังไม่ครบรอบ
  const midRound = () => owner === 0 && Boolean(units?.[1].some((u) => u.hp > 0));

  // ---------- บอส ----------
  // รูปลิงยักษ์: แผ่นเดียว 11 ช่อง (200px) และลำแสง 10 แถว (476x99)
  let beam = [];
  const load = (src) => new Promise((done, fail) => { const i = new Image(); i.onload = () => done(i); i.onerror = () => fail(new Error('โหลดรูปไม่ได้: ' + src)); i.src = src; });
  function slice(sheet, x, y, w, h) {
    const c = document.createElement('canvas');
    c.width = w;
    c.height = h;
    c.getContext('2d').drawImage(sheet, x, y, w, h, 0, 0, w, h);
    return load(c.toDataURL());
  }
  async function loadApe() {
    const [body, rays] = await Promise.all([load('assets/ui/ape_body.png'), load('assets/ui/ape_beam.png')]);
    const f = await Promise.all(Array.from({ length: 11 }, (_, i) => slice(body, i * 200, 0, 200, 200)));
    beam = await Promise.all(Array.from({ length: 10 }, (_, i) => slice(rays, 0, i * 99, 476, 99)));
    const [idle1, idle2, atk1, atk2, atk3, hurt, c1, c2, c3, c4, shoot] = f;
    animFrameCache.boss_ape = {
      idle: [idle1, idle2], normal_atk: [atk1, atk2, atk3, atk3], hurt: [hurt], dodge: [hurt],
      charge: [c2, c3, c4], super_atk: [c1, c2, shoot, shoot, shoot, shoot], ultra_super: [c1, c2, c3, c4, c2, c3, c4, shoot, shoot, shoot, shoot, shoot]
    };
    CHARACTERS_DB.boss_ape = { id: 'boss_ape', name: 'ลิงยักษ์ เบจิต้า', animations: {
      idle: { fps: 3, loop: true }, normal_atk: { fps: 8 }, hurt: { fps: 4 }, dodge: { fps: 4 },
      charge: { fps: 7, loop: true }, super_atk: { fps: 7 }, ultra_super: { fps: 9 } } };
  }
  // ลำแสงจากปากไปถึงเป้า: พุ่งออก → เต็มลำ → จาง
  function projectile(attacker, target, type, canvas) {
    if (attacker.dbId !== 'boss_ape' || !String(type).startsWith('ape_')) return null;
    const big = type === 'ape_cannon', ms = big ? 900 : 650, born = performance.now();
    const w = canvas.width, h = canvas.height;
    const tall = h * (attacker.maxDraw || 0.5);
    const from = { x: attacker.pos.x * w - tall * 0.3, y: attacker.pos.y * h + 28 - tall * 0.68 };
    const to = { x: target.pos.x * w - 10, y: target.pos.y * h };
    const dist = Math.hypot(to.x - from.x, to.y - from.y), angle = Math.atan2(to.y - from.y, to.x - from.x);
    const thick = h * (big ? 0.34 : 0.2);
    return {
      ms,
      draw(ctx) {
        const t = Math.min(1, (performance.now() - born) / ms);
        const flip = Math.floor(performance.now() / 70) % 2;
        const length = dist * Math.min(1, t / 0.3) + 24;
        ctx.save();
        ctx.translate(from.x, from.y);
        ctx.rotate(angle);
        ctx.globalAlpha = t > 0.85 ? Math.max(0, (1 - t) / 0.15) : 1;
        const paint = (index, cropW, height) => ctx.drawImage(beam[index], 0, 0, cropW, 99, 0, -height / 2, length, height);
        if (t < 0.3) paint(2 + flip, 180, thick);
        else {
          if (big) paint(4 + flip, 476, thick * 1.35);
          paint(t > 0.85 ? 6 + flip : 8 + flip, t > 0.85 ? 463 : 476, thick);
        }
        ctx.drawImage(beam[flip], 0, 0, 36, 23, -thick * 0.45, -thick * 0.35, thick * 1.1, thick * 0.7); // ลูกพลังที่ปาก
        ctx.restore();
      }
    };
  }

  function setupBoss(team) {
    const boss = S().enemies[0];
    const avg = (k) => team.reduce((s, u) => s + u[k], 0) / team.length;
    const mult = [0.7, 1, 1.4][C.diff - 1] || 1;
    boss.maxHp = boss.hp = boss.currentHp = Math.round(avg('atk') * 45 * mult);
    boss.atk = Math.round(avg('maxHp') * 0.22 * mult);
    boss.dbId = 'boss_ape';
    boss.name = boss.baseName = 'ลิงยักษ์ เบจิต้า';
    boss.statusCfg = { hurt: { ki_gain_on_hit: 45 } };
    boss.dodgePct = 0;
    boss.animState = 'idle';
    boss._spriteSizeMemory = {};
    boss.maxKi = boss.ki = 600;
    boss.special_skills = [];
    boss.scale = 0.8;
    boss.maxDraw = 0.5; // สูงครึ่งฉาก
    boss.pos = { x: 0.72, y: 0.84 };
    boss.homePos = { x: 0.72, y: 0.84 };
    boss.attacks = {
      normal: { name: 'กำปั้นยักษ์', kiCost: 0, multiplier: 1.0, vfxType: 'punch' },
      super: { name: 'ลำแสงจากปาก', kiCost: 150, multiplier: 1.5, vfxType: 'ape_beam' },
      ultra: { name: 'Galick Cannon', kiCost: 450, multiplier: 2.0, vfxType: 'ape_cannon', cutscene: { enabled: false } }
    };
  }
  // ทุกตาที่ 5 ชาร์จท่าใหญ่: ผู้เล่นทั้งสองมีคนละ 1 ตาทำดาเมจให้ถึงเป้าเพื่อขัดจังหวะ
  function bossAction(boss) {
    if (!units) return null;
    if (charge) {
      if (charge.hp - boss.hp >= charge.need) { charge = null; say(boss, 'ขัดจังหวะสำเร็จ!'); return { skip: true }; }
      if (--charge.left > 0) { say(boss, 'กำลังชาร์จ...'); return { skip: true }; }
      charge = null;
      return { tier: 'ultra', all: true, targetChar: S().party.find((u) => u.hp > 0), cfg: { name: 'Galick Cannon เต็มพลัง', multiplier: 1.6, vfxType: 'ape_cannon', cutscene: { enabled: false } } };
    }
    if (++bossTurns % 5 !== 3) return null;
    charge = { hp: boss.hp, need: Math.round(boss.maxHp * 0.1), left: 2 };
    say(boss, '⚠️ เริ่มชาร์จท่าใหญ่!');
    return { skip: true };
  }

  // ---------- ท่าของผู้เล่น (คำนวณที่เครื่องเจ้าของห้อง) ----------
  const ready = (p) => !over && joined && owner === p && S().phase === 'PLAYER_TURN' && !S().busy;

  function allow(slot, tier) {
    if (over || !joined) return false;
    if (C.host) return acting || (slot === me && owner === me);
    if (slot === me && owner === me && S().phase === 'PLAYER_TURN') send({ t: 'move', a: 'atk', tier, seq });
    return false;
  }

  function useItem(p) {
    const item = itemOf(p);
    const b = S();
    if (!item || used[p]) return false;
    const targets = (item.all ? b.party : [b.party[p]]).filter((u) => u?.hp > 0);
    const span = (n) => ({ from: b.turnNumber, to: b.turnNumber + n + (item.hit ? 1 : 0) }); // ยาแม่นยำเริ่มมีผลตาถัดไป
    targets.forEach((u) => {
      if (item.heal) u.hp = u.currentHp = Math.min(u.maxHp, u.hp + Math.round(u.maxHp * item.heal / 100));
      if (item.kiPct) u.ki = Math.min(u.maxKi, u.ki + Math.round(u.maxKi * item.kiPct / 100));
      if (item.hit) u._itemHit = span(item.hit);
      if (item.guard) u._itemGuard = span(item.guard);
      if (item.dodge) u._itemDodge = span(item.dodge);
      if (item.clean) { u.stunTurns = 0; u.poison = null; }
      say(u, `${item.icon} ${item.desc}`);
    });
    used[p] = true;
    return true;
  }

  function perform(p, action) {
    if (!ready(p)) return;
    const b = S();
    if (action.a === 'atk') {
      acting = true;
      E().attack(p, action.tier); // engine เช็ค allow() ทันทีก่อน await
      acting = false;
      return;
    }
    const mine = b.party[p];
    if (action.a === 'swap') {
      const next = units[p][action.i];
      if (!next || next === mine || !(next.hp > 0)) return;
      swapIn(p, action.i);
      say(next, 'เปลี่ยนตัว!');
    } else if (action.a === 'item') {
      if (!useItem(p)) return;
    } else if (action.a === 'give') {
      const friend = b.party[1 - p];
      if (!(friend?.hp > 0)) return;
      friend.ki = Math.min(friend.maxKi, friend.ki + Math.round(friend.maxKi * 0.4));
      say(friend, '✨ ได้รับพลัง KI');
    } else return;
    b.party[p].actedThisTurn = true;
    deadline = 0;
    api.endTurn();
  }
  const choose = (action) => (C.host ? perform(me, action) : ready(me) && send({ t: 'move', ...action, seq }));

  // ---------- ส่งสถานะ / รับสถานะ ----------
  const pack = (u) => ({
    ...Object.fromEntries(STATE_KEYS.map((k) => [k, u[k] ?? null])),
    form: u.dbId,
    buffs: JSON.parse(JSON.stringify({ _sk3Buffs: u._sk3Buffs || [], activeSkillEffects: u.activeSkillEffects || [] }, (k, v) => (v === Infinity ? 1e9 : v)))
  });
  function unpack(u, v) {
    if (!u) return;
    if (v.form && v.form !== u.dbId) window.transformUnitToCharacter?.(u, v.form);
    STATE_KEYS.forEach((k) => { u[k] = v[k] ?? undefined; });
    Object.assign(u, v.buffs, { currentHp: v.hp });
  }
  function snapshot() {
    const b = S();
    return {
      t: 'state', seq, turn: b.turnNumber, owner, used, dmg: b.totalDamage, left,
      phase: b.phase === 'PLAYER_TURN' && !b.busy ? 'PLAYER_TURN' : b.phase === 'ENDED' ? 'ENDED' : 'ENEMY_TURN',
      idx: [0, 1].map((p) => units[p].indexOf(b.party[p])),
      u: units.map((list) => list.map(pack)), boss: pack(b.enemies[0]),
      charge: charge && { need: charge.need, done: Math.max(0, charge.hp - b.enemies[0].hp) }
    };
  }
  function applyState(d) {
    const b = S();
    joined = true;
    ({ seq, owner, used, left } = d);
    units.forEach((list, p) => list.forEach((u, i) => unpack(u, d.u[p][i])));
    unpack(b.enemies[0], d.boss);
    [0, 1].forEach((p) => {
      const u = units[p][d.idx[p]];
      if (u && b.party[p] !== u) swapIn(p, d.idx[p]);
    });
    charge = d.charge && { need: d.charge.need, done: d.charge.done };
    b.turnNumber = d.turn;
    b.totalDamage = d.dmg;
    if (b.phase !== 'ENDED') b.phase = d.phase;
    b.busy = b.isAnimating = b.attackLock = false;
    const key = JSON.stringify({ ...d, left: 0 });
    if (key !== turnKey) { turnKey = key; b.selectedSlotIndex = me; E().render(); }
  }

  // ---------- หน้าจอ ----------
  function buildUi() {
    const arena = document.getElementById('topArena');
    ['autoBattleBtn', 'bagBtn'].forEach((id) => document.getElementById(id)?.setAttribute('hidden', ''));
    const top = arena.appendChild(el('div', 'position:absolute;left:50%;top:46px;transform:translateX(-50%);z-index:27;width:min(72%,340px);pointer-events:none;color:#fff;font:800 11px Kanit,sans-serif;text-align:center;text-shadow:0 1px 3px #000'));
    top.id = 'coopTop';
    // ปุ่ม co-op อยู่ใต้ฉาก ไม่บังตัวละคร
    const row = el('div', 'flex:none;display:flex;gap:6px;align-items:center;justify-content:center;flex-wrap:wrap;padding:6px;font:800 12px Kanit,sans-serif;color:#fff');
    row.id = 'coopActions';
    document.getElementById('partySlotsContainer').before(row);
    document.head.appendChild(el('style', '', '#stageWaveHudBadge,#turnBadge,#pvpTurnPop,#farmBtn,.total-banner{display:none!important}'));
  }
  const bar = (pct, color, height) => {
    const track = el('div', `height:${height}px;border-radius:99px;background:rgba(15,23,42,.9);border:1px solid #fff;overflow:hidden`);
    track.appendChild(el('div', `height:100%;width:${Math.max(0, Math.min(100, pct))}%;background:${color};transition:width .3s`));
    return track;
  };
  function drawUi() {
    const b = S(), boss = b.enemies[0];
    if (!units || !boss) return;
    if (charge && boss.animState === 'idle') window.setCharacterAnim?.(boss, 'charge'); // ท่าชาร์จค้างไว้จนปล่อยหรือถูกขัด
    if (!charge && boss.animState === 'charge') window.setCharacterAnim?.(boss, 'idle');
    // การ์ดด้านล่างเป็นตัวของเราเสมอ
    if (b.phase !== 'ENDED' && !b.busy && b.selectedSlotIndex !== me && b.party[me]?.hp > 0) { b.selectedSlotIndex = me; E().render(); }
    const mine = owner === me && b.phase === 'PLAYER_TURN' && !b.busy;
    const key = JSON.stringify([boss.hp, owner, b.phase, b.busy, left, used, charge && (charge.done ?? boss.hp), units.map((l) => l.map((u) => [u.hp > 0, b.party.includes(u)])), joined]);
    if (key === uiKey) return;
    uiKey = key;

    const top = document.getElementById('coopTop');
    top.replaceChildren();
    top.append(el('div', '', `${boss.name}  ${Math.max(0, boss.hp).toLocaleString()} / ${boss.maxHp.toLocaleString()}`), bar(boss.hp / boss.maxHp * 100, '#ef4444', 11));
    if (charge) {
      const done = charge.done ?? Math.max(0, charge.hp - boss.hp);
      top.append(el('div', 'color:#fde047;margin-top:3px', `⚠️ บอสชาร์จ! ตีรวมให้ถึง ${done.toLocaleString()} / ${charge.need.toLocaleString()}`), bar(done / charge.need * 100, '#facc15', 7));
    }
    const label = owner === me ? `🟢 เทิร์นของคุณ` : `🔵 เทิร์นของ ${NAMES[owner]}`;
    top.append(el('div', `display:inline-block;margin-top:4px;padding:1px 12px;border-radius:99px;border:1px solid #fff;background:${owner === me ? '#15803d' : '#1d4ed8'}`, left ? `${label} • ⏱ ${left}` : label));

    const actions = document.getElementById('coopActions');
    actions.replaceChildren();
    if (b.phase === 'ENDED') return;
    const button = (text, color, enabled, run) => {
      const n = actions.appendChild(el('button', `padding:5px 10px;border-radius:10px;border:1px solid rgba(255,255,255,.7);background:${color};color:#fff;font:inherit;opacity:${enabled ? 1 : .4}`, text));
      n.type = 'button';
      n.disabled = !enabled;
      n.onclick = run;
      return n;
    };
    const item = itemOf(me);
    if (item) button(used[me] ? '🧪 ใช้ยาแล้ว' : `🧪 ${item.name.split(' •')[0]}`, '#b45309', mine && !used[me], () => choose({ a: 'item' }));
    button('✨ ส่งพลังให้เพื่อน', '#7c3aed', mine && b.party[1 - me]?.hp > 0, () => choose({ a: 'give' }));
    const row = actions.appendChild(el('div', 'display:flex;gap:4px'));
    row.appendChild(el('span', 'align-self:center;opacity:.7;font-size:11px', '🔄'));
    units[me].forEach((u, i) => {
      if (u === b.party[me]) return;
      const n = row.appendChild(el('button', `width:40px;height:40px;padding:0;border-radius:10px;overflow:hidden;border:2px solid #38bdf8;background:#0f172a;opacity:${mine && u.hp > 0 ? 1 : .4}`));
      n.type = 'button';
      n.title = `เปลี่ยนเป็น ${u.name}`;
      n.disabled = !(mine && u.hp > 0);
      n.onclick = () => choose({ a: 'swap', i });
      const img = n.appendChild(el('img', `display:block;width:100%;height:100%;object-fit:contain;filter:${u.hp > 0 ? 'none' : 'grayscale(1)'}`));
      img.src = u.customPortrait || '';
      img.alt = u.name;
    });
  }

  const wait = document.body.appendChild(el('div', 'position:fixed;inset:0;z-index:300;display:flex;align-items:center;justify-content:center;background:rgba(2,6,23,.92);color:#fff;font:800 16px Kanit,sans-serif;text-align:center;padding:20px', 'กำลังรอเพื่อนเข้าสนาม...'));

  // ---------- จบเกมและรางวัล ----------
  async function applyReward(reward) {
    await cloud.flush();
    const id = localStorage.getItem('rpg_uid');
    const accKey = 'db_rpg_account_data_' + id;
    const a = read(accKey, {});
    const total = Math.max(0, Number(a.coins ?? a.zeni) || 0) + reward.zeni;
    for (const k of [accKey, 'db_rpg_account', 'db_rpg_save']) localStorage.setItem(k, JSON.stringify({ ...read(k, {}), coins: total, zeni: total }));
    if (reward.item) window.Items?.setQty(reward.item, (window.Items.inv()[reward.item] || 0) + 1);
    await cloud.flush();
  }

  function result(win, reason) {
    wait.remove();
    const back = document.body.appendChild(el('div', 'position:fixed;inset:0;z-index:310;display:flex;align-items:center;justify-content:center;padding:16px;background:rgba(2,6,23,.9);color:#fff;font:700 14px Kanit,sans-serif;text-align:center'));
    back.id = 'coopResult';
    const card = back.appendChild(el('div', 'width:min(100%,320px);display:flex;flex-direction:column;gap:10px;padding:18px;border-radius:18px;border:2px solid #facc15;background:#0f172a'));
    card.appendChild(el('div', `font-size:26px;font-weight:900;color:${win ? '#fde047' : '#fca5a5'}`, win ? 'VICTORY!' : 'DEFEAT'));
    card.appendChild(el('div', 'opacity:.8', reason));
    const info = card.appendChild(el('div', 'line-height:1.9'));
    const home = card.appendChild(el('button', 'padding:11px;border-radius:12px;background:#facc15;color:#0f172a;font:800 15px Kanit,sans-serif', 'กลับหน้าแรก'));
    home.onclick = () => { location.href = 'firstpage.html'; };
    if (!win) return;
    info.textContent = 'กำลังรับรางวัล...';
    home.disabled = true;
    cloud.call('coop_claim', { p_room: C.room }).then(async (r) => {
      if (r.limit) { info.textContent = 'วันนี้รับรางวัล Co-op ครบ 3 ครั้งแล้ว'; return; }
      await applyReward(r.reward);
      info.replaceChildren();
      const gem = info.appendChild(el('img', 'display:inline-block;width:24px;height:24px;vertical-align:-6px'));
      gem.src = 'assets/ui/gem.png';
      gem.alt = 'เพชร';
      info.append(` +${r.reward.gems}`, el('div', 'color:#fde68a', `+${r.reward.zeni.toLocaleString()} Zeni`));
      if (r.reward.shards) {
        const row = info.appendChild(el('div', 'color:#fdba74'));
        const piece = row.appendChild(el('img', 'display:inline-block;width:30px;height:30px;vertical-align:-9px;margin-right:4px'));
        piece.src = 'assets/ui/shard_goku.png';
        piece.alt = '';
        row.append(`ชิ้นส่วน Goku (Kid) +${r.reward.shards} (${r.shards}/300)`);
      }
      const item = window.Items?.CATALOG.find((i) => i.id === r.reward.item);
      if (item) info.append(el('div', '', `${item.name} +1`));
      if (r.reward.coins) info.append(el('div', 'color:#fde047', `เหรียญทอง +${r.reward.coins}`));
      info.append(el('div', 'font-size:11px;opacity:.6', `วันนี้รับรางวัลได้อีก ${r.left} ครั้ง`));
    }).catch((e) => { info.textContent = 'รับรางวัลไม่สำเร็จ: ' + e.message; })
      .finally(() => { home.disabled = false; });
  }

  // engine เรียกเมื่อรู้ผล: เครื่องเจ้าของห้องเป็นคนตัดสิน
  async function end(win, reason) {
    if (over || !C.host) return;
    over = true;
    uiKey = '';
    const text = win ? 'โค่นลิงยักษ์สำเร็จ!' : 'ทีมของทั้งสองคนพ่ายแพ้';
    try { await cloud.call('coop_finish', { p_room: C.room, p_win: win }); } catch (e) { console.warn('[coop]', e); }
    const message = { t: 'end', win, text, state: units && snapshot() };
    send(message);
    let n = 0;
    const again = setInterval(() => { send(message); if (++n >= 8) clearInterval(again); }, 700);
    result(win, reason && !win && !units ? reason : text);
  }
  function guestEnd(win, text) {
    if (over) return;
    over = true;
    S().phase = 'ENDED';
    S().battleEnded = S().isBattleOver = S()._victoryModalShown = true;
    result(win, text);
  }

  // ---------- เริ่มต้น ----------
  let started;
  const bothIn = new Promise((done) => { started = done; });

  async function setup(engine) {
    api = engine;
    await loadApe();
    const built = C.players.map((p, i) => {
      const list = engine.build(p.team);
      list.forEach((u) => place(u, i));
      return list;
    });
    units = built;
    setupBoss(units.flat());
    S().party = [units[0][0], units[1][0]];
    S().party[1].actedThisTurn = true;
    S().selectedSlotIndex = me;
    engine.bind();
    buildUi();
    await bothIn;
    wait.remove();
    lastSeen = Date.now();
  }

  channel.on('broadcast', { event: 'm' }, ({ payload: d }) => {
    if (!E() || !units) return;
    lastSeen = Date.now();
    if (C.host) {
      if (d.t === 'hello' && !joined) { joined = true; started(); }
      if (d.t === 'move' && d.seq === seq) perform(1, d);
      return;
    }
    if (over) return;
    if (d.t === 'state') { if (!joined) started(); applyState(d); }
    else if (d.t === 'fx' && joined) d.list.forEach((e) => E().fx(e));
    else if (d.t === 'end') { if (d.state) applyState(d.state); guestEnd(d.win, d.text); }
  }).subscribe();

  const since = Date.now();
  setInterval(() => {
    if (over || !E()) return;
    if (!C.host) {
      if (units) send({ t: joined ? 'ping' : 'hello' });
      if (Date.now() - (joined ? lastSeen : since) > (joined ? 30000 : 60000)) guestEnd(false, 'เจ้าของห้องหลุดการเชื่อมต่อ');
      return;
    }
    if (!joined) {
      if (Date.now() - since > 60000) { over = true; result(false, 'เพื่อนไม่ได้เข้าสนาม'); }
      return;
    }
    const b = S();
    // หมดเวลาแล้วตีปกติให้ (รวมกรณีเพื่อนหลุด)
    if (b.phase === 'PLAYER_TURN' && !b.busy) {
      if (!deadline) { deadline = Date.now() + TURN_MS; seq += 1; }
      left = Math.max(0, Math.ceil((deadline - Date.now()) / 1000));
      if (!left) { deadline = 0; perform(owner, { a: 'atk', tier: 'normal' }); }
    } else { deadline = 0; left = 0; }
    send(snapshot());
  }, 600);

  setInterval(() => {
    if (!E() || !units) return;
    if (C.host && fxQueue.length && joined) send({ t: 'fx', list: fxQueue.splice(0) });
    // ยาหักจากกระเป๋าของเจ้าของเมื่อใช้จริง
    if (used[me] && !consumed) {
      consumed = true;
      const id = C.players[me].item;
      window.Items?.setQty(id, (window.Items.inv()[id] || 0) - 1);
    }
    drawUi();
  }, 200);

  window.Coop = {
    host: C.host, projectile, setup, allow, refill, newTurn, bossAction, end, midRound,
    turnOf: (i) => i === owner,
    mine: (i) => i === me && owner === me,
    hasReserve: () => Boolean(units?.some((list) => list.some((u) => u.hp > 0))),
    all: () => units?.flat(),
    fx: (e) => { if (joined && !over) fxQueue.push(e); }
  };
})();
