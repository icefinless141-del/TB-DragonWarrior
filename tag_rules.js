// ===== โบนัสแท็ก (ซินเนอร์จี้): แอดมินตั้งที่ tag_admin.html มีผลทั้งผู้เล่นและบอท =====
(() => {
  const KEY = 'db_rpg_tag_rules';
  const FIELDS = [
    ['tag','แท็กในทีม','text'], ['min','ต้องมีกี่ตัว','number',2],
    ['hp','HP +%','number'], ['atk','ATK +%','number'], ['crit','Crit Rate +%','number'], ['dodge','หลบหลีก +%','number'],
    ['regen','ฟื้น HP %/เทิร์น','number'], ['ki','ฟื้น KI /เทิร์น','number'],
    ['vsTag','ตีแท็กนี้แรงขึ้น','text'], ['vsPct','แรงขึ้น %','number'], ['defTag','ป้องกันแท็กนี้','text'], ['defPct','ลดดาเมจ %','number'],
    ['special','เงื่อนไขพิเศษ','select',{'':'ไม่มี', fullki:'เริ่มเกม KI เต็ม', nostun:'ไม่ติดสตั๊น', revive:'ตายครั้งแรกฟื้น HP 30%'}]
  ];
  const parse = s => { try { return JSON.parse(s) || []; } catch { return []; } };
  const save = list => localStorage.setItem(KEY, JSON.stringify(list));
  const low = v => String(v || '').replace('#', '').trim().toLowerCase();
  const el = (tag, css, text) => Object.assign(document.createElement(tag), {style: css || '', textContent: text || ''});

  // ---------- หน้าแอดมิน ----------
  const anchor = document.getElementById('tagRulesMount');
  if (anchor) {
    let rules = parse(localStorage.getItem(KEY));
    const panel = el('section', 'border:2px solid #38bdf8;border-radius:16px;padding:14px;background:#0f172a;color:#e2e8f0;font-size:12px');
    anchor.appendChild(panel);
    const draw = () => {
      panel.replaceChildren(el('h2', 'font-weight:800;color:#7dd3fc', '🏷️ โบนัสแท็ก (บันทึกอัตโนมัติ)'));
      rules.forEach((r, i) => {
        const box = panel.appendChild(el('div', 'display:grid;grid-template-columns:repeat(3,1fr);gap:6px;margin-top:8px;padding:8px;border:1px solid #334155;border-radius:10px'));
        FIELDS.forEach(([k, label, type, extra]) => {
          const wrap = box.appendChild(el('label', '', label));
          const input = wrap.appendChild(el(type === 'select' ? 'select' : 'input', 'width:100%;padding:4px;border-radius:6px;border:1px solid #475569;background:#1e293b;color:#fff'));
          if (type === 'select') Object.entries(extra).forEach(([v, t]) => input.add(new Option(t, v)));
          else input.type = type;
          if (['tag','vsTag','defTag'].includes(k)) input.dataset.taginput = '1';
          input.value = r[k] ?? (type === 'select' ? Object.keys(extra)[0] : extra ?? '');
          r[k] = input.value;
          input.oninput = () => { r[k] = input.value; save(rules); };
        });
        box.appendChild(el('button', 'background:#991b1b;color:#fff;border-radius:8px;padding:4px', '🗑 ลบกฎ')).onclick = () => { rules.splice(i, 1); save(rules); draw(); };
      });
      const btn = (text, fn) => { const b = panel.appendChild(el('button', 'margin:8px 6px 0 0;padding:6px 12px;border-radius:8px;background:#0369a1;color:#fff', text)); b.type = 'button'; b.onclick = fn; };
      btn('➕ เพิ่มกฎ', () => { rules.push({}); draw(); save(rules); });
      btn('⬇️ ดาวน์โหลด tag_rules.json', () => {
        const a = el('a'); a.href = URL.createObjectURL(new Blob([JSON.stringify(rules, null, 2)])); a.download = 'tag_rules.json'; a.click();
      });
    };
    const usable = j => Array.isArray(j) && j.every(r => r && typeof r === 'object');
    const picker = el('input', 'display:none');
    picker.type = 'file';
    picker.accept = '.json,application/json';
    anchor.appendChild(picker);
    picker.onchange = async () => {
      try {
        const j = JSON.parse((await picker.files[0].text()).replace(/^\uFEFF/, ''));
        if (!usable(j)) throw new Error('รูปแบบไม่ถูกต้อง');
        if (rules.length && !confirm(`แทนที่กฎเดิม ${rules.length} ข้อ ด้วยกฎในไฟล์ ${j.length} ข้อ?`)) return;
        rules = j; save(rules); draw();
      } catch (err) { alert('นำเข้าไม่ได้: ' + err.message); }
      finally { picker.value = ''; }
    };
    const importBtn = el('button', 'margin-top:8px;padding:8px 14px;border-radius:8px;background:#15803d;color:#fff;font-weight:700', '⬆️ นำเข้า tag_rules.json');
    importBtn.type = 'button';
    importBtn.onclick = () => picker.click();
    anchor.appendChild(importBtn);
    draw();
    // เครื่องใหม่ที่ยังไม่มีกฎ: โหลดจากไฟล์ในโฟลเดอร์เกมให้เอง
    if (localStorage.getItem(KEY) === null) {
      fetch('tag_rules.json', {cache: 'no-store'}).then(r => r.ok ? r.json() : null)
        .then(j => { if (j && usable(j) && !rules.length) { rules = j; save(rules); draw(); } }).catch(() => {});
    }
  }

  // ---------- หน้าจัดทีม: บัพที่ทีมนี้ได้ ----------
  const slots = document.getElementById('teamSlotsGrid');
  if (slots) Promise.all([
    fetch('characters_db.json', {cache: 'no-store'}).then(r => r.json()),
    parse(localStorage.getItem(KEY)).length ? parse(localStorage.getItem(KEY))
      : fetch('tag_rules.json', {cache: 'no-store'}).then(r => r.ok ? r.json() : []).catch(() => [])
  ]).then(([db, list]) => {
    const tagsById = new Map(Object.values(db.characters || db).map(c => [c.id, (c.tags || []).map(low)]));
    const portraits = new Map(Object.values(db.characters || db).map(c => [c.id, c.sprites?.portrait || c.portrait || '']));
    const panel = el('div', 'flex:none;max-height:20vh;overflow-y:auto;overscroll-behavior:contain;margin:4px 0;padding:5px 8px;border:2px solid #ffa726;border-radius:14px;background:#111a38;color:#fff;font-size:10px;line-height:1.4');
    slots.after(panel);
    let expanded = localStorage.getItem('db_rpg_tagpanel') === '1';
    const names = {hp:'HP', atk:'ATK', crit:'Crit', dodge:'หลบ'};
    const specials = {fullki:'เริ่มเกม KI เต็ม', nostun:'ไม่ติดสตั๊น', revive:'ตายครั้งแรกฟื้น HP 30%'};
    const describe = r => [
      ...Object.entries(names).filter(([k]) => +r[k]).map(([k, n]) => `${n} +${r[k]}%`),
      +r.regen ? `ฟื้น HP ${r.regen}%/เทิร์น` : '', +r.ki ? `KI +${r.ki}/เทิร์น` : '',
      low(r.vsTag) && +r.vsPct ? `ตี ${r.vsTag} แรงขึ้น ${r.vsPct}%` : '',
      low(r.defTag) && +r.defPct ? `ดาเมจจาก ${r.defTag} -${r.defPct}%` : '',
      specials[r.special] || ''
    ].filter(Boolean).join(' • ');
    let last = '';
    const update = () => {
      const team = (typeof state !== 'undefined' ? state.teamSlots : []).filter(Boolean);
      const rows = list.filter(r => low(r.tag)).map(r => {
        const need = Number(r.min || 1);
        const members = team.filter(m => tagsById.get(m.id)?.includes(low(r.tag)));
        const have = members.length, faces = members.map(m => ({name: m.name, src: portraits.get(m.id)}));
        return {r, need, have, faces, on: have >= need};
      }).filter(x => x.have > 0).sort((a, b) => b.on - a.on);
      const key = JSON.stringify([expanded, rows]);
      if (key === last) return;
      last = key;
      const active = rows.filter(x => x.on).length;
      const head = el('div', 'cursor:pointer;color:#ffd54a;font-weight:800;font-size:11px;display:flex;justify-content:space-between', '');
      head.append(el('span', '', `🏷️ บัพแท็กของทีม • ได้ ${active} บัพ`), el('span', '', expanded ? '▴ ซ่อน' : '▾ ดูรายละเอียด'));
      head.onclick = () => { expanded = !expanded; localStorage.setItem('db_rpg_tagpanel', expanded ? '1' : '0'); last = ''; update(); };
      panel.replaceChildren(head);
      if (!expanded) return;
      if (!rows.length) panel.appendChild(el('div', 'color:#94a3b8;margin-top:4px', 'ทีมนี้ยังไม่เข้าเงื่อนไขบัพแท็ก'));
      rows.forEach(({r, need, have, faces, on}) => {
        const row = panel.appendChild(el('div', `margin-top:4px;opacity:${on ? 1 : .55}`));
        Object.assign(row.appendChild(el('span', 'display:inline-block;cursor:pointer;background:#ffa726;color:#000;border-radius:999px;padding:1px 10px;font-weight:800;margin-right:6px', `${low(r.tag)} ${Math.min(have, need)}/${need}`)), {title: 'ดูตัวละครในแท็กนี้'}).dataset.tag = low(r.tag);
        row.appendChild(el('span', '', `${on ? '✅' : `🔒 ขาดอีก ${need - have} ตัว:`} ${describe(r)}`));
        // รูปเล็กของตัวที่ได้บัพ
        if (on) faces.forEach(f => {
          const img = row.appendChild(el('img', 'display:inline-block;width:1.7em;height:1.7em;object-fit:contain;vertical-align:middle;margin-left:4px;border:1px solid #ffa726;border-radius:50%;background:#0f172a;image-rendering:pixelated'));
          img.src = f.src || ''; img.alt = img.title = f.name;
        });
      });
    };
    update();
    setInterval(update, 400);
  });

  // ---------- ฉากต่อสู้ ----------
  if (!document.getElementById('battleCanvas') || window.__tagRules) return;
  window.__tagRules = true;
  let rules = parse(localStorage.getItem(KEY)), lastTurn = 0;
  if (!rules.length) fetch('tag_rules.json', {cache: 'no-store'}).then(r => r.ok ? r.json() : []).then(j => { rules = j; }).catch(() => {});
  const tagsOf = u => (Object.values(window.CHARACTERS_DB?.characters || window.CHARACTERS_DB || {}).find(c => c?.id === u?.dbId)?.tags || []).map(low);
  const sideOf = u => window.battleState.party.includes(u) ? (window.Coop?.all() || window.battleState.party) : window.battleState.enemies; // co-op นับแท็กจากทั้ง 6 ตัว
  const rulesFor = u => rules.filter(r => low(r.tag)
    && sideOf(u).filter(x => tagsOf(x).includes(low(r.tag))).length >= Number(r.min || 1)
    && tagsOf(u).includes(low(r.tag))); // บัพเฉพาะตัวที่มีแท็ก
  const sum = (list, k) => list.reduce((n, r) => n + Number(r[k] || 0), 0);

  // ตีแท็กแรงขึ้น / ป้องกันแท็ก: ต่อเข้ากับตัวคูณดาเมจ
  const wrapDamage = () => {
    const base = window.SkillAddon?.damageMult;
    if (!base || base.tagged) return;
    window.SkillAddon.damageMult = Object.assign((a, t, tier) => {
      const up = sum(rulesFor(a).filter(r => tagsOf(t).includes(low(r.vsTag))), 'vsPct');
      const down = Math.min(90, sum(rulesFor(t).filter(r => tagsOf(a).includes(low(r.defTag))), 'defPct'));
      return base(a, t, tier) * (1 + up / 100) * (1 - down / 100);
    }, {tagged: true});
  };

  // ป้ายบัฟแท็กค้างบนการ์ดตัวละคร (การ์ดถูกวาดใหม่บ่อย จึงเติมซ้ำเมื่อหายไป)
  const chipText = list => [['hp', 'HP'], ['atk', 'ATK'], ['crit', 'Crit'], ['dodge', 'หลบ']]
    .filter(([k]) => sum(list, k)).map(([k, n]) => `${n}+${sum(list, k)}%`)
    .concat(sum(list, 'ki') ? [`KI+${sum(list, 'ki')}`] : []).join(' ');
  const drawChips = b => document.querySelectorAll('#partySlotsContainer .party-slot-card').forEach((card, i) => {
    const row = card.querySelector('.buff-badges-row'), u = b.party[i];
    if (!row || !u || row.querySelector('.tag-buff-chip')) return;
    const mine = rulesFor(u);
    if (!mine.length) return;
    const chip = document.createElement('span');
    chip.className = 'tag-buff-chip';
    chip.textContent = `🏷️ ${chipText(mine) || mine.map(r => low(r.tag)).join(' + ')}`;
    chip.title = mine.map(r => low(r.tag)).join(' + ');
    chip.style.cssText = 'display:inline-block;white-space:nowrap;flex:none;font:700 9px/1.5 Kanit,sans-serif;padding:1px 6px;border-radius:6px;background:#7c2d12;border:1px solid #ffa726;color:#ffedd5';
    row.prepend(chip);
  });

  setInterval(() => {
    const b = window.battleState;
    if (!b?.party?.length) return;
    wrapDamage();
    drawChips(b);
    const newTurn = b.turnNumber > lastTurn && b.turnNumber > 1;
    lastTurn = b.turnNumber;
    [...b.party, ...b.enemies].forEach(u => {
      const mine = rulesFor(u);
      if (!mine.length || !(u.maxHp > 0)) return;
      const first = !u._tagInit;
      // คูณครั้งเดียว และคูณใหม่ถ้าเกมคำนวณค่าพลังใหม่
      const boost = (stat, mark, fn) => { if (u[stat] !== u[mark]) u[stat] = u[mark] = fn(u[stat] || 0); };
      if (sum(mine, 'atk')) boost('atk', '_tAtk', v => Math.round(v * (1 + sum(mine, 'atk') / 100)));
      if (sum(mine, 'crit')) boost('critRatePct', '_tCrit', v => v + sum(mine, 'crit'));
      if (sum(mine, 'dodge')) boost('dodgePct', '_tDodge', v => v + sum(mine, 'dodge'));
      if (sum(mine, 'hp')) {
        const full = u.hp >= u.maxHp;
        boost('maxHp', '_tHp', v => Math.round(v * (1 + sum(mine, 'hp') / 100)));
        if (first && full) u.hp = u.currentHp = u.maxHp;
      }
      const has = s => mine.some(r => r.special === s);
      if (first && has('fullki')) u.ki = u.maxKi;
      if (has('nostun')) u.stunTurns = 0;
      if (has('revive') && u.hp <= 0 && !u._tRevived) { u._tRevived = true; u.hp = u.currentHp = Math.round(u.maxHp * 0.3); }
      if (newTurn && u.hp > 0) {
        u.hp = u.currentHp = Math.min(u.maxHp, u.hp + Math.round(u.maxHp * sum(mine, 'regen') / 100));
        u.ki = Math.min(u.maxKi, u.ki + sum(mine, 'ki'));
      }
      if (first) {
        u._tagInit = true;
        const c = document.getElementById('battleCanvas');
        if (u.pos) b.floatingTexts?.push({x: u.pos.x * c.width, y: u.pos.y * c.height - 65, text: `🏷️ ${mine.map(r => low(r.tag)).join(' + ')}`, color: '#ffa726', fontSize: 14, alpha: 1, vy: -0.5});
      }
      if (first || newTurn) window.renderPartyHUD?.();
    });
  }, 150);
})();
