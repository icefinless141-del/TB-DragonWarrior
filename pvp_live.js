// PVP สู้สด: เครื่อง host คำนวณผลทั้งหมด เครื่อง guest ส่งท่าและรับสถานะกลับมาแสดง
(() => {
  let live = null;
  try { const s = JSON.parse(localStorage.getItem('db_rpg_active_stage')); if (s?.id === 'pvp') live = s.live; } catch {}
  if (!live?.id || !window.cloud) return;

  const TURN_MS = 25000, LOST_MS = 20000;
  const STATS = ['maxHp', 'hp', 'atk', 'def', 'ki', 'maxKi', 'critRatePct', 'critDmgMult', 'dodgePct', '_tAtk', '_tHp', '_tCrit', '_tDodge', '_tagInit'];
  let joined = false, over = false, lastSeen = Date.now(), pending = null, running = false, seq = 0, turnKey = '';
  let myReady = false, otherReady = false, loadStarted = false, introShown = false, waiting = false, swapBusy = false, deadline = 0, hostDeadline = 0, fxQueue = [];
  const E = () => window.PvpEngine;
  const channel = cloud.sb.channel('pvp:' + live.id, { config: { broadcast: { self: false } } });
  const send = (data) => channel.send({ type: 'broadcast', event: 'm', payload: data });
  const unit = (u, acted) => ({ youFool: window.getYouFoolCountdown?.(u) ?? null, atk: u.atk, def: u.def, critRatePct: u.critRatePct, dodgePct: u.dodgePct, hp: u.hp, maxHp: u.maxHp, ki: u.ki, maxKi: u.maxKi, stunTurns: u.stunTurns || 0, acted: !!acted, form: u.dbId || u.charId, tagUsed: !!u._tagUsed,
    tagBack: u._tagBack ? u._tagBack.snap.baseName || u._tagBack.snap.name : '', charge: u._charge || 0, ...buffsOf(u) });
  // ป้ายบัฟ: บัฟถาวรมีอายุเป็น Infinity ซึ่ง JSON ส่งไม่ได้ จึงแปลงเป็นเลขใหญ่
  const buffsOf = (u) => JSON.parse(JSON.stringify(
    { _sk3Buffs: u._sk3Buffs || [], activeSkillEffects: u.activeSkillEffects || [] },
    (k, v) => (v === Infinity ? 1e9 : v)));

  // ---------- host ----------
  function snapshot() {
    const s = E().state;
    return { t: 'state', seq, q: E().preview(), calc: s.pvp?.open ? s.pvp.calc : null,
      h: s.party.map((u) => unit(u, u.actedThisTurn)),
      g: s.enemies.map((u) => unit(u, u.pvpActed)),
      turn: s.turnNumber, guestTurn: waiting,
      hostTurn: s.phase === 'PLAYER_TURN' && !s.busy,
      left: Math.max(0, Math.ceil(((waiting ? deadline : hostDeadline) - Date.now()) / 1000)), ended: s.phase === 'ENDED' };
  }
  // รอท่าจาก guest ถ้าหมดเวลาให้ตีปกติ
  async function guestChoice() {
    seq += 1; pending = null; waiting = true;
    const s = E().state;
    let end = Date.now() + TURN_MS;
    try {
    for (;;) {
      if (cutting() || swapBusy) end += 200;
      deadline = end;
      if (!joined) end = Date.now() + TURN_MS; // ยังไม่เริ่มจับเวลาจนกว่าคู่แข่งจะเข้าสนาม
      const p = pending, enemy = p && s.enemies[p.slot], cfg = enemy?.attacks?.[p.tier];
      if (!swapBusy && p?.seq === seq && enemy?.hp > 0 && !enemy.pvpActed && cfg && enemy.ki >= Number(cfg.kiCost || 0)) {
        const target = s.party[p.target]?.hp > 0 ? s.party[p.target] : s.party.find((m) => m.hp > 0);
        return { enemy, decision: { tier: p.tier, cfg, targetChar: target } };
      }
      if (Date.now() > end || over) {
        const auto = s.enemies.find((u) => u.hp > 0 && !u.pvpActed);
        return { enemy: auto, decision: { tier: 'normal', cfg: auto?.attacks?.normal || { name: 'Attack', multiplier: 1 }, targetChar: s.party.find((m) => m.hp > 0) } };
      }
      await new Promise((r) => setTimeout(r, 200));
    }
    } finally { waiting = false; }
  }

  // ---------- คัตซีน: ต้องกดข้ามทั้งสองฝ่าย และหยุดเวลาระหว่างเล่น ----------
  let myVote = null, peerVote = null, peerCut = false;
  const showing = () => ['ultraCutsceneOverlay', 'postCutsceneOverlay']
    .some((id) => { const el = document.getElementById(id); return el && !el.classList.contains('hidden'); });
  const cutting = () => peerCut || showing();
  const cutKey = () => document.getElementById('cutsceneAttackTitle')?.textContent.trim() || '';
  document.addEventListener('click', (e) => {
    const btn = e.target.closest?.('#cutsceneSkipBtn');
    if (!btn || btn.dataset.go || over || !joined) return;
    e.stopImmediatePropagation();
    e.preventDefault();
    myVote = cutKey();
    send({ t: 'skip', key: myVote });
  }, true);
  setInterval(() => {
    const btn = document.getElementById('cutsceneSkipBtn');
    if (!btn) { myVote = null; return; }
    const key = cutKey(), peer = peerVote?.key === key && Date.now() - peerVote.at < 8000;
    if (myVote === key && peer) {
      myVote = peerVote = null;
      btn.dataset.go = '1';
      btn.click();
    } else if (joined && !over) {
      btn.textContent = myVote === key ? 'รออีกฝ่าย (1/2)' : peer ? 'ข้ามฉาก (1/2)' : 'ข้ามฉาก';
    }
  }, 150);

  // ---------- เวลานับถอยหลัง ----------
  function clock(mine, left) {
    let el = document.getElementById('pvpClock');
    if (!el) {
      el = document.createElement('div');
      el.id = 'pvpClock';
      el.style.cssText = 'position:absolute;top:8px;left:50%;transform:translateX(-50%);z-index:27;pointer-events:none;min-width:54px;text-align:center;padding:2px 10px;border:2px solid #fff;border-radius:999px;color:#fff;font-weight:800;font-size:22px';
      document.getElementById('topArena')?.appendChild(el);
    }
    el.hidden = left == null;
    el.textContent = `⏱ ${left}`;
    el.style.background = left <= 5 ? '#b91c1c' : mine ? '#15803d' : '#334155';
  }

  // ---------- guest ----------
  function apply(d) {
    const s = E().state;
    const set = (u, v, mine) => {
      if (!u) return;
      // แปลงร่าง/สลับร่าง: เปลี่ยนภาพ ชื่อ และท่าให้ตรงกับเครื่องคำนวณ
      const { acted, form, tagUsed, tagBack, youFool, charge, ...state } = v;
      u._charge = Number(charge) || 0; // ตัวนับชาร์จมาจากเครื่องคำนวณ (เครื่องนี้ไม่ได้คำนวณเอง)
      u._remoteYouFool = youFool; // เครื่องรับไม่ได้คำนวณสกิล จึงใช้ตัวนับจากเครื่องคำนวณ
      u._tagUsed = tagUsed;
      u._tagBack = tagBack ? { snap: { baseName: tagBack } } : undefined;
      if (form && form !== (u.dbId || u.charId)) {
        delete u._transformedFromDbId;
        window.transformUnitToCharacter?.(u, form);
      }
      Object.assign(u, state, { currentHp: v.hp, _tHp: v.maxHp, _tAtk: v.atk, _tCrit: v.critRatePct, _tDodge: v.dodgePct, _tagInit: true }); // ค่าจากเครื่องคำนวณรวมบัฟแท็กแล้ว
      if (mine) u.actedThisTurn = acted;
    };
    d.g.forEach((v, i) => set(s.party[i], v, true));
    d.h.forEach((v, i) => set(s.enemies[i], v, false));
    seq = d.seq; joined = true;
    const swap = { P: 'E', E: 'P', p: 'e', e: 'p' };
    s.pvpQ = (d.q || []).map((x) => swap[x] || x);
    if (d.calc && !introShown) { // แสดงแต้มชุดเดียวกับเครื่องหลัก (กลับฝั่ง)
      introShown = true;
      s.pvpScreen?.close();
      const c = d.calc, shown = E().intro({ p: c.e, e: c.p, first: swap[c.first], rows: c.rows.map((r) => ({ a: r.b, b: r.a, p: r.e, e: r.p })) });
      E().queueCut(() => shown);
    }
    s.turnNumber = d.turn;
    s.pvp = s.pvp || { order: [], i: 0 };
    if (d.ended) {
      finish(d.h.every((v) => v.hp <= 0), 'จบการแข่งขัน');
      return;
    }
    s.phase = d.guestTurn ? 'PLAYER_TURN' : 'ENEMY_TURN';
    s.busy = s.isAnimating = s.attackLock = false;
    const sel = s.party[s.selectedSlotIndex];
    // การ์ดต้องอยู่ที่ตัวที่ยังตีได้
    if (!(sel?.hp > 0) || (d.guestTurn && sel.actedThisTurn)) {
      const next = s.party.findIndex((m) => m.hp > 0 && !m.actedThisTurn);
      if (next >= 0) { s.selectedSlotIndex = next; turnKey = ''; }
    }
    clock(d.guestTurn, d.guestTurn || d.hostTurn ? d.left : null);
    const key = JSON.stringify({ ...d, left: 0 });
    if (key !== turnKey) { turnKey = key; E().render(); }
  }

  function finish(win, reason) {
    if (over) return;
    over = true;
    clock(false, null);
    E().end(win ? 'VICTORY!' : 'DEFEAT', reason);
  }

  channel.on('broadcast', { event: 'm' }, ({ payload: d }) => {
    if (!E() || over) return;
    lastSeen = Date.now();
    if (d.t === 'ready') { otherReady = true; return; }
    if (d.t === 'skip') { peerVote = { key: d.key, at: Date.now() }; return; }
    if (d.t === 'cutting') { peerCut = d.on; return; }
    const s = E().state;
    if (live.host) {
      if (d.t === 'hello' && !joined && s.enemies.length) {
        d.team.forEach((stats, i) => s.enemies[i] && Object.assign(s.enemies[i], stats, { currentHp: stats.hp }));
        joined = true;
      }
      if (d.t === 'move') pending = d;
      // คู่แข่งกดสลับตัว: ทำได้เฉพาะในเทิร์นของเขา และเฉพาะตัวในทีมเขา
      if (d.t === 'swap' && waiting && !swapBusy && d.seq === seq) {
        swapBusy = true;
        const busy = s.busy;
        Promise.resolve(window.SkillAddon?.swapForRival(s.enemies[d.slot]))
          .finally(() => { s.busy = busy; swapBusy = false; });
      }
    } else if (d.t === 'fx') { if (joined) d.list.forEach((e) => E().fx(e)); }
    else if (d.t === 'state' && s.party.length && s.enemies.length) apply(d);
  }).subscribe();

  // ส่งภาพเคลื่อนไหวเป็นชุด ไม่ให้เกินโควตาข้อความของ Realtime
  if (live.host) setInterval(() => { if (joined && fxQueue.length) send({ t: 'fx', list: fxQueue.splice(0) }); }, 200);

  // host: นับเวลาเทิร์นตัวเอง หมดเวลาแล้วตีปกติให้
  if (live.host) setInterval(() => {
    if (!E() || over || !joined) return;
    const s = E().state;
    const mine = s.phase === 'PLAYER_TURN' && !s.busy && E().next() === 'P';
    if (cutting() && hostDeadline) hostDeadline += 300;
    if (!mine) { hostDeadline = 0; if (!waiting) clock(false, null); else clock(false, Math.max(0, Math.ceil((deadline - Date.now()) / 1000))); return; }
    if (!hostDeadline) {
      hostDeadline = Date.now() + TURN_MS;
      const sel = s.party[s.selectedSlotIndex];
      if (!(sel?.hp > 0) || sel.actedThisTurn) { s.selectedSlotIndex = s.party.findIndex((m) => m.hp > 0 && !m.actedThisTurn); E().render(); }
    }
    const left = Math.max(0, Math.ceil((hostDeadline - Date.now()) / 1000));
    clock(true, left);
    if (!left) { hostDeadline = 0; E().attack(s.party.findIndex((m) => m.hp > 0 && !m.actedThisTurn), 'normal'); }
  }, 300);

  // บอกอีกเครื่องว่าเรากำลังดูคัตซีนอยู่หรือไม่
  let wasShowing = false;
  setInterval(() => {
    if (!joined || over || showing() === wasShowing) return;
    wasShowing = !wasShowing;
    send({ t: 'cutting', on: wasShowing });
  }, 250);

  const started = Date.now();
  setInterval(() => {
    if (!E() || over) return;
    const s = E().state;
    if (!live.host && !loadStarted) { loadStarted = true; E().guestLoad(() => { myReady = true; }); }
    if (live.host) {
      if (joined) {
        send(snapshot());
        if (s.phase === 'ENDED') over = true;
        else if (!running && !s.busy && s.pvp && s.phase === 'PLAYER_TURN' && E().next() !== 'P') {
          running = true; E().enemyTurn().finally(() => { running = false; });
        }
      }
    } else if (!joined && s.party.length) {
      send({ t: 'hello', team: s.party.map((u) => Object.fromEntries(STATS.filter((k) => u[k] != null).map((k) => [k, u[k]]))) });
    } else send({ t: myReady ? 'ready' : 'ping' });
    if (Date.now() - (joined ? lastSeen : started) > (joined ? LOST_MS : 40000)) finish(true, 'คู่แข่งหลุดการเชื่อมต่อ');
  }, 700);

  window.PvpLive = {
    host: live.host,
    joined: () => joined,
    peerReady: () => otherReady,
    seed: [...String(live.id)].reduce((n, c) => (n * 31 + c.charCodeAt(0)) >>> 0, 0),
    fx: (e) => { if (joined && !over) fxQueue.push(e); },
    guestChoice,
    swap(slot) { if (E().state.phase === 'PLAYER_TURN') send({ t: 'swap', seq, slot }); },
    move(slot, tier) {
      if (E().state.phase === 'PLAYER_TURN') send({ t: 'move', seq, slot, tier, target: E().state.selectedEnemyIndex });
    }
  };
})();
