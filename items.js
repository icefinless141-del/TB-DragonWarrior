// ===== ไอเทมใช้งาน: แคตตาล็อก กระเป๋า และผลในสนาม =====
(() => {
if (window.Items) return;
// price = ราคา Zeni แบบคนเดียว (แบบทั้งทีมคูณ TEAM_PRICE)
const KINDS = [
  {k:'hp_s', img:'hp_s', icon:'❤️', name:'ยาเพิ่มเลือด (S)', heal:30, price:5000, desc:'ฟื้น HP 30%'},
  {k:'hp_m', img:'hp_m', icon:'💖', name:'ยาเพิ่มเลือด (M)', heal:60, price:12000, desc:'ฟื้น HP 60%'},
  {k:'hp_l', img:'hp_l', icon:'💗', name:'ยาเพิ่มเลือด (L)', heal:100, price:25000, desc:'ฟื้น HP 100%'},
  {k:'ki', img:'ki', icon:'⚡', name:'ยาเพิ่ม KI', kiPct:50, price:15000, desc:'เติม KI ครึ่งหลอด'},
  {k:'hit3', img:'hit', icon:'🎯', name:'ยาแม่นยำ 3 เทิร์น', hit:3, price:20000, desc:'โจมตีโดน 90%'},
  {k:'guard1', img:'guard', turns:1, icon:'🛡️', name:'ยาป้องกัน 1 เทิร์น', guard:1, price:10000, desc:'ป้องกันทุกครั้ง โดนดาเมจเหลือ 1/5'},
  {k:'guard3', img:'guard', turns:3, icon:'🛡️', name:'ยาป้องกัน 3 เทิร์น', guard:3, price:25000, desc:'ป้องกันทุกครั้ง โดนดาเมจเหลือ 1/5'},
  {k:'dodge1', img:'dodge', turns:1, icon:'💨', name:'ยาหลบหลีก 1 เทิร์น', dodge:1, price:10000, desc:'โอกาสหลบ 80%'},
  {k:'dodge3', img:'dodge', turns:3, icon:'💨', name:'ยาหลบหลีก 3 เทิร์น', dodge:3, price:25000, desc:'โอกาสหลบ 80%'},
  {k:'clean', img:'clean', icon:'✨', name:'ยาล้างดีบัพ', clean:true, price:8000, desc:'ล้างสตั๊น พิษ'},
  {k:'senzu', img:'senzu', icon:'🫘', name:'ถั่วเซียน', revive:true, coopOnly:true, price:150000, desc:'ชุบตัวที่ตาย 1 ตัว HP เต็ม (เฉพาะศึกบอส)'}
];
const TEAM_PRICE = 2.5;
// รูปแคปซูลของไอเทม (ยาแบบหลายเทิร์นมีป้ายจำนวนเทิร์นกำกับ)
function iconEl(item, size) {
  const box = document.createElement('span');
  box.style.cssText = `position:relative;display:inline-block;flex-shrink:0;width:${size}px;height:${size}px`;
  const img = box.appendChild(new Image());
  img.src = `assets/ui/item_${item.img}.png`;
  img.alt = '';
  img.style.cssText = 'display:block;width:100%;height:100%;object-fit:contain';
  if (item.turns) {
    const tag = box.appendChild(document.createElement('span'));
    tag.textContent = `${item.turns}T`;
    tag.style.cssText = `position:absolute;right:-3px;bottom:-2px;padding:0 4px;border-radius:7px;background:#0f172a;border:1px solid #fde047;color:#fde047;font:900 ${Math.max(9, size / 5)}px/1.5 Kanit,sans-serif`;
  }
  return box;
}
const CATALOG = KINDS.flatMap(x => x.coopOnly ? [{...x, id:x.k}] : [{...x, id:x.k, name:`${x.name} • คนเดียว`}, {...x, id:`${x.k}_all`, all:true, price:x.price * TEAM_PRICE, name:`${x.name} • ทั้งทีม`}]);
const EQUIP_ON = false; // ปิดช่องไอเทมไว้ก่อน เปลี่ยนเป็น true เพื่อเปิด
// ไอเทมสวมใส่ (เพิ่มชิ้นใหม่ได้ที่นี่)
const EQUIPS = [
  {id:'eq_glove', icon:'🥊', name:'ถุงมือพลัง', desc:'ATK +25%', atk:1.25},
  {id:'eq_weight', icon:'🏋️', name:'ชุดฝึกถ่วงน้ำหนัก', desc:'HP +25%', hp:1.25},
  {id:'eq_armor', icon:'🦺', name:'เกราะชาวไซย่า', desc:'ดาเมจจากการตีที่ได้รับ -20%', cut:0.8},
  {id:'eq_boots', icon:'👟', name:'รองเท้าสายลม', desc:'โอกาสหลบอย่างน้อย 25%', evade:25},
  {id:'eq_scouter', icon:'🥽', name:'สเกาเตอร์', desc:'Crit Rate +20%', crit:20},
  {id:'eq_senzu', icon:'🫘', name:'ถุงถั่วเซียน', desc:'ฟื้น HP 8% ทุกเทิร์น', regen:8},
  {id:'eq_kiband', icon:'📿', name:'ประคำ KI', desc:'ฟื้น KI +60 ทุกเทิร์น', ki:60}
];
const read = (k, d) => { try { return JSON.parse(localStorage.getItem(k)) ?? d; } catch { return d; } };
const key = () => 'db_rpg_items_' + (read('db_rpg_account', {}).accountId || 'guest');
const inv = () => read(key(), {});
const setQty = (id, n) => localStorage.setItem(key(), JSON.stringify({...inv(), [id]: Math.max(0, Math.floor(n) || 0)}));
const bs = () => window.battleState || {};
const eqKey = () => key().replace('db_rpg_items_', 'db_rpg_equip_');
const equipped = () => read(eqKey(), {});
const gearOf = u => EQUIP_ON && EQUIPS.find(e => e.id === equipped()[u?.dbId] && (inv()[e.id] > 0));
function equip(charId, id) {
  const map = equipped();
  delete map[charId];
  if (id) {
    const others = Object.keys(map).filter(c => map[c] === id);
    if (others.length >= (inv()[id] || 0)) delete map[others[0]]; // ย้ายจากตัวเดิม
    map[charId] = id;
  }
  localStorage.setItem(eqKey(), JSON.stringify(map));
}
const active = (u, f) => u?.[f] && bs().turnNumber >= u[f].from && bs().turnNumber < u[f].to;

// ยาใช้ได้เฉพาะด่านเล่นคนเดียว (ห้าม PvP ทั้งบอทและคนจริง) และด่านละ 1 ครั้ง รวมทุกเวฟ
// คืนข้อความเหตุผลถ้าใช้ไม่ได้
const blocked = () => {
  const s = bs().stagePayload || read('db_rpg_selected_stage', {}) || {};
  if (window.PvpLive || String(s.id || s.stageId || '').startsWith('pvp')) return 'ใช้ยาได้เฉพาะด่านเล่นคนเดียว';
  return bs().itemUsed ? 'ด่านนี้ใช้ยาไปแล้ว (ด่านละ 1 ครั้ง)' : '';
};

window.Items = {
  EQUIP_ON, KINDS, CATALOG, EQUIPS, inv, setQty, equip, equipped, blocked, iconEl,
  hit: u => active(u, '_itemHit') ? 90 : 0,
  reduce: (u, dmg) => {
    const d = dmg * (gearOf(u)?.cut || 1) * (active(u, '_itemGuard') ? 0.2 : 1);
    return Math.max(1, Math.round(d));
  },
  dodge: u => Math.max(active(u, '_itemDodge') ? 80 : 0, gearOf(u)?.evade || 0)
};

function pop(u, text) {
  const c = document.getElementById('battleCanvas');
  if (c && u.pos) bs().floatingTexts?.push({x:u.pos.x*c.width, y:u.pos.y*c.height-55, text, color:'#4ade80', fontSize:14, alpha:1, vy:-1});
}
function use(item) {
  const b = bs();
  if (blocked()) return;
  if (b.phase !== 'PLAYER_TURN' || b.busy || !(inv()[item.id] > 0)) return;
  const alive = b.party.filter(u => u.hp > 0);
  const picked = b.party[b.selectedSlotIndex];
  const targets = item.all ? alive : [picked?.hp > 0 ? picked : alive[0]].filter(Boolean);
  if (!targets.length) return;
  const span = n => ({from:b.turnNumber, to:b.turnNumber + n});
  targets.forEach(u => {
    if (item.heal) u.hp = u.currentHp = Math.min(u.maxHp, u.hp + Math.round(u.maxHp * item.heal / 100));
    if (item.kiPct && u.maxKi > 0) u.ki = Math.min(u.maxKi, (u.ki || 0) + Math.round(u.maxKi * item.kiPct / 100));
    if (item.hit) u._itemHit = span(item.hit);
    if (item.guard) u._itemGuard = span(item.guard);
    if (item.dodge) u._itemDodge = span(item.dodge);
    if (item.clean) {
      u.stunTurns = 0; u.poison = null;
      if (u._stunnedTurn === b.turnNumber) { u.actedThisTurn = false; u._stunnedTurn = null; }
    }
    pop(u, `${item.icon} ${item.desc}`);
  });
  setQty(item.id, inv()[item.id] - 1);
  b.itemUsed = true;
  window.renderPartyHUD?.();
  window.closeItemBagModal?.();
}

// ผลของไอเทมสวมใส่: ใส่ซ้ำให้เองถ้าเกมคำนวณค่าพลังใหม่ (ไม่ทบกัน)
let lastTurn = 0;
setInterval(() => {
  const b = bs();
  if (!b.party) return;
  const newTurn = b.turnNumber > lastTurn && b.turnNumber > 1;
  lastTurn = b.turnNumber;
  b.party.forEach(u => {
    const g = gearOf(u);
    if (!g || !(u.maxHp > 0)) return;
    if (g.atk && u.atk !== u._gearAtk) u.atk = u._gearAtk = Math.round(u.atk * g.atk);
    if (g.hp && u.maxHp !== u._gearHp) {
      const full = u.hp >= u.maxHp;
      u.maxHp = u._gearHp = Math.round(u.maxHp * g.hp);
      if (full) u.hp = u.currentHp = u.maxHp;
      window.renderPartyHUD?.();
    }
    if (g.crit && u.critRatePct !== u._gearCrit) u.critRatePct = u._gearCrit = (u.critRatePct || 0) + g.crit;
    if (newTurn && u.hp > 0) {
      if (g.regen) { u.hp = u.currentHp = Math.min(u.maxHp, u.hp + Math.round(u.maxHp * g.regen / 100)); pop(u, `${g.icon} ฟื้น HP`); }
      if (g.ki) { u.ki = Math.min(u.maxKi, u.ki + g.ki); pop(u, `${g.icon} KI +${g.ki}`); }
      if (g.regen || g.ki) window.renderPartyHUD?.();
    }
  });
}, 300);

// ฉากต่อสู้: เพิ่มไอเทมเข้าในกระเป๋าเดิม
const list = document.getElementById('itemBagList');
if (list && window.openItemBagModal) {
  const openOld = window.openItemBagModal;
  window.openItemBagModal = () => {
    openOld();
    if (blocked()) { list.textContent = blocked(); return; }
    const have = CATALOG.filter(i => !i.coopOnly && inv()[i.id] > 0); // ถั่วเซียนใช้ได้เฉพาะศึกบอส
    if (have.length && !list.querySelector('button')) list.textContent = '';
    have.forEach(i => {
      const row = list.appendChild(document.createElement('div'));
      row.style.cssText = 'display:flex;align-items:center;gap:8px;padding:8px;border:1px solid #334155;border-radius:12px;font-size:11px;color:#e2e8f0';
      row.innerHTML = `<div style="flex:1"><b style="color:#fde68a">${i.name} x${inv()[i.id]}</b><div>${i.desc}</div></div>`;
      row.prepend(iconEl(i, 40));
      const btn = row.appendChild(document.createElement('button'));
      btn.textContent = 'ใช้';
      btn.style.cssText = 'background:#10b981;color:#020617;font-weight:800;border-radius:8px;padding:5px 12px';
      btn.onclick = () => use(i);
      if (bs().phase !== 'PLAYER_TURN' || bs().busy) { // ใช้ได้เฉพาะเทิร์นตัวเอง
        btn.textContent = 'รอเทิร์นคุณ';
        btn.disabled = true;
        btn.style.background = '#64748b';
      }
    });
  };
  setInterval(() => {
    const badge = document.getElementById('bagCountBadge');
    if (!badge) return;
    const old = read('db_rpg_bag', []);
    const n = (Array.isArray(old) ? old : old.items || []).filter(i => i.healHp > 0 || i.restoreKi > 0).reduce((s, i) => s + Number(i.qty ?? i.count ?? 1), 0);
    badge.textContent = n + CATALOG.reduce((s, i) => s + (inv()[i.id] || 0), 0);
  }, 700);
}

// ฉากต่อสู้: ไอคอนยาที่กำลังออกฤทธิ์ใต้ป้าย TURN (ชี้เมาส์หรือแตะเพื่อดูรายละเอียด)
const turnBadge = document.getElementById('turnBadge');
if (turnBadge) {
  const EFFECTS = [
    {f:'_itemGuard', k:'guard1', title:'ยาป้องกัน', desc:'โดนดาเมจเหลือ 1/5 ทุกครั้ง'},
    {f:'_itemDodge', k:'dodge1', title:'ยาหลบหลีก', desc:'โอกาสหลบ 80%'},
    {f:'_itemHit', k:'hit3', title:'ยาแม่นยำ', desc:'โจมตีโดนอย่างน้อย 90%'}
  ];
  const row = turnBadge.parentElement.insertBefore(document.createElement('div'), turnBadge.nextSibling);
  row.id = 'potionHud';
  row.style.cssText = 'display:flex;flex-direction:column;align-items:flex-start;gap:6px;margin:6px 0 0 8px;width:max-content;pointer-events:auto;position:relative;z-index:30';
  let shown = '';
  setInterval(() => {
    const b = bs();
    const list = EFFECTS.map(e => {
      const units = (b.party || []).filter(u => u.hp > 0 && active(u, e.f));
      return units.length && {...e, left: Math.max(...units.map(u => u[e.f].to - b.turnNumber)), names: units.map(u => u.name)};
    }).filter(x => x && !b.battleEnded);
    const now = JSON.stringify(list.map(x => [x.k, x.left, x.names]));
    if (now === shown) return; // ไม่วาดใหม่ถ้าไม่เปลี่ยน กล่องรายละเอียดจะได้ไม่หาย
    shown = now;
    row.replaceChildren(...list.map(x => {
      const chip = document.createElement('button');
      chip.type = 'button';
      chip.setAttribute('aria-label', `${x.title} เหลือ ${x.left} เทิร์น`);
      chip.style.cssText = 'position:relative;display:flex;align-items:center;gap:3px;padding:2px 8px 2px 3px;border-radius:999px;background:rgba(2,6,23,.85);border:1px solid #facc15;color:#fde047;font:900 13px Kanit,sans-serif;cursor:help';
      chip.appendChild(iconEl({img: KINDS.find(i => i.k === x.k).img}, 30));
      chip.append(String(x.left));
      const tip = chip.appendChild(document.createElement('div'));
      tip.style.cssText = 'display:none;position:absolute;left:calc(100% + 6px);top:0;width:190px;padding:8px 10px;border-radius:10px;background:#0f172a;border:1px solid #facc15;color:#e2e8f0;font:600 11px/1.6 Kanit,sans-serif;text-align:left;pointer-events:none';
      for (const [text, css] of [[x.title, 'color:#fde047;font-weight:900;font-size:12px'], [x.desc, ''], [`เหลือ ${x.left} เทิร์น`, ''], [`มีผลกับ: ${x.names.join(', ')}`, 'opacity:.75']]) {
        const line = tip.appendChild(document.createElement('div'));
        line.textContent = text;
        line.style.cssText = css;
      }
      const open = on => { tip.style.display = on ? 'block' : 'none'; };
      chip.onpointerenter = e => { if (e.pointerType === 'mouse') open(true); };
      chip.onpointerleave = e => { if (e.pointerType === 'mouse') open(false); };
      chip.onclick = () => open(tip.style.display === 'none'); // มือถือ: แตะเพื่อเปิด/ปิด
      chip.onblur = () => open(false);
      return chip;
    }));
  }, 300);
}

// หน้า stage_creator: แจกไอเทมให้บัญชีปัจจุบัน
const reward = document.getElementById('pvpRewardForm');
if (reward) {
  const panel = document.createElement('section');
  panel.className = 'glass-panel rounded-2xl p-4';
  panel.innerHTML = '<h2 class="font-bold text-sm text-emerald-300">🎒 ไอเทมในกระเป๋า (บัญชีที่ล็อกอินอยู่)</h2><div id="itemGrant" style="display:grid;grid-template-columns:1fr 1fr;gap:8px;margin-top:8px;font-size:12px;color:#cbd5e1"></div>';
  reward.closest('section').after(panel);
  [...CATALOG, ...(EQUIP_ON ? EQUIPS : [])].forEach(i => {
    const wrap = panel.lastChild.appendChild(document.createElement('label'));
    wrap.textContent = `${i.icon} ${i.name}`;
    const input = wrap.appendChild(document.createElement('input'));
    Object.assign(input, {type:'number', min:0, value:inv()[i.id] || 0});
    input.style.cssText = 'width:100%;padding:5px;border-radius:6px;border:1px solid #475569;background:#0f172a;color:#fff';
    input.oninput = () => setQty(i.id, Number(input.value));
  });
}
})();
