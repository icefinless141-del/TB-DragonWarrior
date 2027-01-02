(() => {
if (window.SkillAddon) return;
const MOVES = {damage:'⚔️ โจมตี (value = % ATK)',guard_def:'🛡️ การ์ด + DEF',heal_team:'💚 ฮีลทีม',buff_atk_team:'✨ บัพ ATK ทีม',taunt_self:'🎯 ยั่วยุ',enemy_miss:'🌫️ ศัตรูตีพลาด',kaioken:'🔴 ไคโอเคน',counter:'↩️ เคาน์เตอร์',stun:'💫 สตั๊น',poison:'☠️ พิษ',ki_drain:'🌀 ดูด KI'};
const FIELDS = {
  move_effect: [['mode','รูปแบบท่า',MOVES],['value','ค่าหลัก (%)',30],['extra','ค่าเสริม (%)',10],['turns','จำนวนเทิร์น',3]],
  name_bonus: [['enemy','ชื่อศัตรู หรือ #แท็ก',''],['bonus','ดาเมจแรงขึ้น (%)',50]],
  lifesteal: [['steal','ดูดเลือด (% ของดาเมจ)',30],['drain','ดูด KI เป้าหมาย (% KI สูงสุด, 0 = ไม่ดูด)',0],
    ['burstHp','ดูดทันทีเมื่อทิกเกอร์: HP (% HP สูงสุดเป้าหมาย)',0],['burstKi','ดูดทันทีเมื่อทิกเกอร์: KI (% KI สูงสุดเป้าหมาย)',0],
    ['burstTo','เป้าหมายดูดทันที',{one:'ตัวที่ทำให้ทิกเกอร์ (ไม่มี = KI มากสุด)',all:'ทั้งทีม'}]],
  tag_swap: [['enemy','ต้องมีศัตรูชื่อ (เว้นว่าง = ใครก็ได้)',''],['turn','ปุ่มขึ้นตั้งแต่เทิร์นที่',3],['to','รหัสตัวละครที่ลงแทน',''],['hpIn','เลือดตัวใหม่ (%)',100],
    ['old','ตัวเก่า',{back:'สลับกลับได้',die:'ตายไปเลย'}],['healBack','เลือดเพิ่มตอนกลับ (%) 0 = เท่าเดิม',0]]
};
const COMMON = [['teamMaxHp','เพิ่มหลอดเลือดสูงสุดทั้งทีม (%) — 0 = ไม่เพิ่ม',0],['bannerNo','รูปแบนเนอร์คัตซีนลำดับที่ (เช่น 2) — เว้นว่าง = ค่าเดิม',''],['afterNo','ภาพต่อลำดับที่ (เช่น 3 หรือ 3,4) — เว้นว่าง = ค่าเดิม',''],['triggerTag','แท็กของ Trigger (ใช้กับ Trigger แบบแท็ก)',''],['allyTag','ต้องมีเพื่อนร่วมทีมแท็ก (เว้นว่าง = ไม่จำกัด)',''],['foeTag','ต้องมีศัตรูแท็ก (เว้นว่าง = ไม่จำกัด)',''],['chance','โอกาสติดสกิล (%)',100],['tiers','ท่าที่ทำให้ติด (สกิลจากการตี/โดนตี)',{any:'ทุกท่า',special:'เฉพาะไม้ตาย + ท่าใหญ่'}]];
const fieldsOf = s => [...(FIELDS[s.effect_type]||[]), ...COMMON];
const esc = v => String(v).replace(/&/g,'&amp;').replace(/"/g,'&quot;').replace(/</g,'&lt;');
const opts = s => Object.fromEntries(fieldsOf(s).map(([k,,d]) => [k, s.ext?.[k] ?? (typeof d === 'object' ? Object.keys(d)[0] : d)]));
window.extPanel = (i, s) => fieldsOf(s).map(([k,label,d]) => {
  const v = opts(s)[k];
  const on = `onchange="updateSkillProp(${i},'ext',{...state.specialSkills[${i}].ext,${k}:this.value},{autoDesc:true})"`;
  const cls = 'class="w-full bg-slate-800 border border-slate-700 rounded px-2 py-1 text-xs text-white"';
  return `<label class="block text-[11px] text-slate-400 mt-1">${label}</label>` + (typeof d === 'object'
    ? `<select ${on} ${cls}>${Object.entries(d).map(([a,b]) => `<option value="${a}" ${a===v?'selected':''}>${b}</option>`).join('')}</select>`
    : `<input ${/Tag$/.test(k) ? 'data-taginput="1"' : ''} ${on} ${cls} value="${esc(v)}">`);
}).join('');

const bs = () => window.battleState || {};
const alive = a => (a||[]).filter(u => u && u.hp > 0);
const dbOf = u => Object.values(window.CHARACTERS_DB?.characters || window.CHARACTERS_DB || {}).find(c => c?.id === u?.dbId);
const low = v => String(v || '').trim().toLowerCase();
const hasTag = (u, tag) => (dbOf(u)?.tags || []).some(t => low(t) === low(tag).replace('#', ''));
// "#saiyan" = เทียบแท็ก, ข้อความปกติ = เทียบชื่อ
const has = (u, n) => low(n).startsWith('#') ? hasTag(u, n) : low(u.baseName||u.name).includes(low(n));
function tagsOk(u, ext) {
  const mine = bs().party?.includes(u);
  const allies = alive(mine ? bs().party : bs().enemies).filter(x => x !== u), foes = alive(mine ? bs().enemies : bs().party);
  return (!low(ext?.allyTag) || allies.some(x => hasTag(x, ext.allyTag))) && (!low(ext?.foeTag) || foes.some(x => hasTag(x, ext.foeTag)));
}
const dbSkills = u => {
  const db = window.CHARACTERS_DB?.characters || window.CHARACTERS_DB || {};
  return Object.values(db).find(c => c?.id === u.dbId)?.special_skills;
};
const skills = (u, type) => (dbSkills(u) || u.special_skills || u._sk3Raw || []).filter(s => s.effect_type === type).map(s => ({...opts(s), name: s.name}));
function pop(u, text, color) {
  const c = document.getElementById('battleCanvas');
  if (c && u.pos) bs().floatingTexts?.push({x:u.pos.x*c.width, y:u.pos.y*c.height-50, text, color, fontSize:14, alpha:1, vy:-1});
}
function setHp(u, hp) {
  u.hp = u.currentHp = Math.max(0, Math.min(u.maxHp, Math.round(hp)));
  if (u.hp <= 0) window.handleUnitKoCascade?.(u, null, null); // ให้สกิลตอน KO (เช่น ฟื้นคืนชีพ) ทำงาน
}

// ดูดทันทีทุกครั้งที่สกิลทิกเกอร์
function burst(u, def, seen, ctx, early) {
  const name = def.baseSkillName || def.name;
  const s = skills(u,'lifesteal').find(x => x.name === name || String(name).startsWith(x.name + ' ('));
  if (!s || !(+s.burstHp > 0 || +s.burstKi > 0) || u.hp <= 0) return;
  const onHit = (dbSkills(u) || u.special_skills || u._sk3Raw || []).find(x => x.name === s.name)?.trigger === 'on_hit';
  if (onHit && !early) return; // แบบโดนตี ดูดไปแล้วตอน intercept
  if (seen?.has('burst:' + s.name)) return; // สกิลเดียวมีหลายบัพย่อย ดูดครั้งเดียวต่อการทิกเกอร์
  const foes = alive(bs().party?.includes(u) ? bs().enemies : bs().party).sort((a, b) => b.ki - a.ki);
  if (!foes.length) return;
  seen?.add('burst:' + s.name);
  const src = foes.includes(ctx?.sourceAttacker) ? ctx.sourceAttacker : foes[0];
  (s.burstTo === 'all' ? foes : [src]).forEach(f => {
    const hp = Math.min(f.hp - 1, Math.round((f.pctBase || f.maxHp) * s.burstHp / 100)); // เหลืออย่างน้อย 1
    const ki = Math.min(f.ki || 0, Math.round((f.maxKi || 0) * s.burstKi / 100));
    if (hp > 0) { setHp(f, f.hp - hp); setHp(u, u.hp + hp); pop(f, `ดูดเลือด -${hp}`, '#fb7185'); pop(u, `+${hp}`, '#4ade80'); }
    if (ki > 0) { f.ki -= ki; u.ki = Math.min(u.maxKi, (u.ki || 0) + ki); pop(f, `-${ki} KI`, '#f87171'); }
  });
  window.renderPartyHUD?.();
}

// เพิ่มหลอดเลือดสูงสุดให้ทั้งทีม: ครั้งเดียวต่อสกิลต่อตัว อยู่จนจบการต่อสู้
function teamMaxHp(u, def) {
  const raw = (dbSkills(u) || u.special_skills || u._sk3Raw || []).find(x => [def.baseSkillName, def.name].includes(x.name) || String(def.name).startsWith(x.name + ' ('));
  const pct = Number(raw?.ext?.teamMaxHp) || 0;
  if (pct <= 0) return;
  alive(u.isEnemy ? bs().enemies : bs().party).forEach(a => {
    const done = a._teamHpDone || (a._teamHpDone = new Set());
    if (done.has(raw.name)) return;
    done.add(raw.name);
    const old = a.maxHp, next = Math.round(old * (1 + pct / 100));
    // กันระบบโบนัสแท็ก/ไอเทมเข้าใจว่าค่าถูกคำนวณใหม่แล้วคูณซ้ำ
    ['_tHp', '_gearHp'].forEach(k => { if (a[k] === old) a[k] = next; });
    a.maxHp = next;
    a.hp = a.currentHp = a.hp + next - old;
    pop(a, `❤️ HP สูงสุด +${pct}%`, '#4ade80');
  });
  window.renderPartyHUD?.();
}

async function fire(u, def, seen, ctx) {
  teamMaxHp(u, def);
  burst(u, def, seen, ctx);
  const s = skills(u,'move_effect').find(x => x.name === (def.baseSkillName || def.name) || x.name === def.name);
  if (!s) return;
  const foes = alive(u.isEnemy ? bs().party : bs().enemies), allies = alive(u.isEnemy ? bs().enemies : bs().party);
  const cfg = {name:s.name, action_effect:{mode:s.mode, value:+s.value, extra_value:+s.extra, turns:+s.turns}};
  const target = (!u.isEnemy && foes.includes(bs().enemies[bs().selectedEnemyIndex])) ? bs().enemies[bs().selectedEnemyIndex] : foes[0];
  if (s.mode === 'damage') {
    if (target) { const d = Math.round(u.atk * s.value / 100); setHp(target, target.hp - d); pop(target, `-${d}`, '#fb923c'); }
  } else if (window.SkillFx.modeOf(cfg)) {
    // เคาน์เตอร์ที่ติดตอนโดนตี: สวนกลับคนตีทันที (ท่ายังคงอยู่เพื่อสวนตอนหลบได้)
    const hitter = ctx?.sourceAttacker;
    const stunned = u.stunTurns > 0 || u._stunnedTurn === bs().turnNumber;
    if (s.mode === 'counter' && !hitter?._sureHit && hitter?.hp > 0 && u.hp > 0 && !stunned && !seen?.has('counter:' + s.name)) {
      seen?.add('counter:' + s.name);
      const d = Math.round(u.atk * (u.tempAtkMult || 1) * Number(s.value) / 100);
      setHp(hitter, hitter.hp - d);
      pop(hitter, `COUNTER! -${d}`, '#ef4444');
      counterFx();
      window.renderPartyHUD?.();
    }
    const prevPct = u.counter?.pct || 0;
    window.SkillFx.applySelf(cfg, u, bs().turnNumber, pop);
    // สกิลแบบโดนตี: ได้โบนัสหลบ แต่ไม่สวนตอนหลบ (pct จากท่าไม้ตายเดิมยังอยู่)
    if (s.mode === 'counter' && hitter && u.counter) u.counter.pct = prevPct;
    window.SkillFx.applyHit(cfg, target ? [target] : [], allies, pop);
  } else await window.executeAttackActionEffect(u, 'ultra', cfg, target);
}
function damageMult(a, t, tier) {
  const move = tier === 'super' || tier === 'ultra' ? dbOf(a)?.attacks?.[tier === 'ultra' ? 'ultra_super' : 'super'] : null;
  const base = move?.bonus_tag && hasTag(t, move.bonus_tag) ? 1 + Number(move.bonus_pct || 0) / 100 : 1;
  const boost = tier === 'ultra' ? a._chargeBoost || 1 : 1;
  const guard = shielded(t) ? 1 - Math.min(90, Number(chargeCfg(t)?.charge_guard || 0)) / 100 : 1;
  return boost * guard * skills(a,'name_bonus').reduce((m,s) => s.enemy && tagsOk(a, s) && has(t,s.enemy) ? m * (1 + s.bonus/100) : m, base);
}
// เรียกก่อนคิดดาเมจ: ถ้าสกิลดูดติด จะดูดทันทีและไม่รับดาเมจจากการโจมตีครั้งนั้น
function intercept(u, attacker, tier) {
  const list = dbSkills(u) || u.special_skills || u._sk3Raw || [];
  u._roll = {};
  let blocked = false;
  list.filter(x => x.effect_type === 'lifesteal' && x.trigger === 'on_hit' && tagsOk(u, x.ext) && (+x.ext?.burstHp > 0 || +x.ext?.burstKi > 0)).forEach(x => {
    const ok = !(x.ext.tiers === 'special' && tier === 'normal') && Math.random() * 100 < Number(x.ext.chance ?? 100);
    u._roll[x.name] = ok;
    if (!ok || u.hp <= 0) return;
    burst(u, x, null, {sourceAttacker: attacker}, true);
    blocked = true;
  });
  if (!blocked) return false;
  pop(u, 'ไม่รับดาเมจ!', '#22d3ee');
  return true;
}
// สุ่มครั้งเดียวต่อสกิลต่อการทิกเกอร์
function allow(u, sk, ctx, rolls) {
  const name = String(sk.baseSkillName || sk.name);
  const raw = (dbSkills(u) || u.special_skills || u._sk3Raw || []).find(x => name === x.name || name.startsWith(x.name + ' ('));
  if (!raw) return true;
  if (!tagsOk(u, raw.ext)) return false;
  if (raw.trigger === 'on_enemy_tag' || raw.trigger === 'on_ally_tag') {
    const tag = raw.ext?.triggerTag;
    if (!low(tag) || !tagsOk(u, raw.trigger === 'on_enemy_tag' ? {foeTag: tag} : {allyTag: tag})) return false;
  }
  if (raw.ext?.tiers === 'special' && ctx?.attackTier === 'normal') return false;
  if (ctx?.sourceAttacker && u._roll && raw.name in u._roll) return u._roll[raw.name]; // ใช้ผลสุ่มเดียวกับตอนกันดาเมจ
  if (!rolls.has(raw.name)) rolls.set(raw.name, Math.random() * 100 < Number(raw.ext?.chance ?? 100));
  return rolls.get(raw.name);
}
function onDamage(a, dmg, t, tier) {
  const active = skills(a,'lifesteal').filter(s => tagsOk(a, s) && !(s.tiers === 'special' && tier === 'normal') && Math.random() * 100 < Number(s.chance));
  const drain = active.reduce((n,s) => n + Number(s.drain || 0), 0);
  const ki = t && drain > 0 ? Math.min(t.ki || 0, Math.round((t.maxKi || 0) * drain / 100)) : 0;
  if (ki > 0) {
    t.ki -= ki;
    pop(t, `-${ki} KI`, '#f87171');
    if (a.hp > 0) { a.ki = Math.min(a.maxKi, (a.ki || 0) + ki); pop(a, `+${ki} KI`, '#22d3ee'); }
  }
  const pct = active.reduce((n,s) => n + Number(s.steal), 0);
  if (pct <= 0 || a.hp <= 0) return;
  const heal = Math.round(dmg * pct / 100);
  setHp(a, a.hp + heal); pop(a, `ดูดเลือด +${heal}`, '#4ade80');
}

// จอสั่น + ป้าย COUNTER! สีแดง แบบเดียวกับ CRITICAL
function counterFx() {
  const arena = document.getElementById('topArena');
  if (!arena?.animate) return;
  const steps = [0, -9, 8, -7, 6, -4, 2, 0].map((x, i) => ({transform: `translate(${x}px, ${i % 2 ? x / 2 : -x / 2}px)`}));
  arena.animate(steps, {duration: 380});
  const banner = arena.appendChild(document.createElement('div'));
  banner.className = 'counter-banner';
  banner.textContent = '⚔️ COUNTER!';
  banner.style.cssText = 'position:absolute;left:50%;top:45%;z-index:26;pointer-events:none;white-space:nowrap;padding:5px 16px;border-radius:12px;border:2px solid #fff;background:linear-gradient(90deg,#7f1d1d,#ef4444,#7f1d1d);color:#fff;font:italic 900 18px Orbitron,Kanit,sans-serif;text-shadow:0 2px 0 #000;box-shadow:0 0 24px #ef4444';
  banner.animate([{transform: 'translate(-50%,-50%) scale(2)', opacity: 0}, {transform: 'translate(-50%,-50%) scale(1)', opacity: 1, offset: .2},
    {transform: 'translate(-50%,-50%) scale(1)', opacity: 1, offset: .75}, {transform: 'translate(-50%,-80%) scale(.9)', opacity: 0}], {duration: 900, fill: 'forwards'})
    .onfinish = () => banner.remove();
}
// ===== ชาร์จ: ท่าไม้ตายสะสมพลังให้ท่าใหญ่ =====
const chargeCfg = u => { const m = dbOf(u)?.attacks?.super; return Number(m?.charge_pct) > 0 ? m : null; };
const shielded = u => u?._chargeShield >= bs().turnNumber;
window.Charge = {
  isCharge: (u, tier) => tier === 'super' && !!chargeCfg(u),
  shielded,
  need: u => Number(chargeCfg(u)?.charge_max || 3),
  stacks: u => u._charge || 0,
  add(u) {
    const c = chargeCfg(u);
    u._charge = (u._charge || 0) + 1;
    u._chargeShield = bs().turnNumber + 1; // กันสถานะ + ป้องกัน ถึงจบเทิร์นถัดไป
    u.stunTurns = 0; u.poison = null;
    pop(u, `⚡ ชาร์จ x${u._charge} (+${u._charge * c.charge_pct}%)`, '#fde047');
  },
  // ก่อนยิงท่าใหญ่: สะสมครบให้เล่นคัตซีนพิเศษก่อน แล้วคืนตัวคูณ
  async release(u, tier) {
    const c = chargeCfg(u), n = u._charge || 0;
    if (tier !== 'ultra' || !c || !n) return;
    u._charge = 0;
    u._chargeBoost = 1 + n * c.charge_pct / 100;
    // เฉพาะ Super Vegeta: ชาร์จครบแล้วท่าใหญ่โดนแน่นอน และสวนกลับไม่ได้
    u._sureHit = u.dbId === 'char_025' && n >= Number(c.charge_max || 3);
    if (n >= Number(c.charge_max || 3)) {
      await window.playSkillCutscene?.(u, {name: `FULL POWER x${n}`, effect_type: 'buff_stats', cutscene_enabled: true, showBanner: true, value_pct: 1,
        cutscene_image: 'special_custom', cutscene_text: `FULL POWER +${n * c.charge_pct}%`, ext: {bannerNo: c.charge_banner, afterNo: c.charge_after}, post_banner_enabled: true, post_banner_source: 'inherit_global'});
    }
    pop(u, `พลังชาร์จ +${n * c.charge_pct}%`, '#f97316');
  }
};
// เลือกรูปคัตซีนรายสกิลจากคลังรูปของตัวละคร (เลขลำดับ หรือพาธไฟล์)
function pickImages(sk, cfg, dbEntry) {
  const pick = (text, gallery) => String(text || '').split(',').map(x => x.trim()).filter(Boolean)
    .map(x => /^\d+$/.test(x) ? gallery?.[Number(x) - 1] : x).filter(Boolean);
  const shared = dbEntry?.special_skill_cutscene || {};
  const banner = pick(sk.ext?.bannerNo, shared.banner_images || cfg?.custom_images);
  const after = pick(sk.ext?.afterNo, shared.post_banner?.images || cfg?.post_banner?.images);
  if (!banner.length && !after.length) return null;
  const out = {...shared, ...cfg, post_banner: {...shared.post_banner, ...cfg?.post_banner}};
  if (banner.length) Object.assign(out, {banner_images: banner, custom_images: banner, image_source: 'special_custom'});
  if (after.length) Object.assign(out.post_banner, {enabled: true, source: 'post_gallery', images: after});
  return out;
}
let swapping = false, logged = '';
async function swapIn(u, s) {
  const snap = {...u};
  const raw = (dbSkills(u) || u.special_skills || []).find(r => r.effect_type === 'tag_swap' && r.name === s.name);
  bs().busy = true; // ล็อกปุ่มโจมตีระหว่างคัตซีน
  try { if (raw) await window.playSkillCutscene?.(u, raw); }
  catch (e) { console.error('[SkillAddon] คัตซีน', e); }
  finally { bs().busy = false; }
  delete u._transformedFromDbId;
  if (!await window.transformUnitToCharacter(u, s.to, {carryRatio:0})) { Object.assign(u, snap); return alert('ไม่พบตัวละครรหัส ' + s.to); }
  // บัพใครบัพมัน: ตัวใหม่เริ่มแบบไม่มีบัพ และมีแค่สกิลของตัวเอง
  Object.assign(u, {special_skills:[...(dbSkills(u) || [])], _sk3Definitions:null, _sk3Buffs:[], activeSkillEffects:[],
    _damageReductionPct:0, _missChancePct:0, isTaunting:false, kaioken:null, counter:null, counterDodge:0,
    tempAtkMult:1, tempCritRate:0, tempCritDmg:0, tempDodgeRate:0});
  window.attachSpecialSkillState?.(u);
  setHp(u, u.maxHp * s.hpIn / 100);
  u._tagUsed = true;
  if (s.old === 'back') u._tagBack = {snap, heal:+s.healBack};
}
function swapBack(u) {
  const {snap, heal} = u._tagBack;
  Object.keys(u).forEach(k => delete u[k]);
  Object.assign(u, snap, {_tagUsed:true});
  setHp(u, u.hp + u.maxHp * heal / 100);
}
setInterval(() => {
  if (!document.getElementById('battleCanvas')) return;
  let box = document.getElementById('tagBox');
  if (!box) {
    box = document.body.appendChild(document.createElement('div')); box.id = 'tagBox';
    const css = document.head.appendChild(document.createElement('style'));
    css.textContent = `
.tag-ready{position:fixed;z-index:60;width:52px;height:52px;border-radius:50%;transform:translate(-50%,-50%);cursor:pointer;
  background:radial-gradient(circle,#fde68a,#f97316 55%,#c2410c);border:2px solid #fff7ed;color:#fff;font:900 11px sans-serif;text-shadow:0 1px 2px #000;animation:tagBlink .7s infinite alternate}
.tag-ready::before,.tag-ready::after{content:'⚡';position:absolute;font-size:18px;pointer-events:none;animation:tagZap .25s steps(2) infinite}
.tag-ready::before{left:-12px;top:-8px}
.tag-ready::after{right:-12px;bottom:-8px;animation-delay:.12s}
@keyframes tagBlink{from{box-shadow:0 0 6px 2px #f97316}to{box-shadow:0 0 18px 9px #fbbf24;filter:brightness(1.35)}}
@keyframes tagZap{0%{opacity:1;transform:rotate(-15deg) scale(1.2)}50%{opacity:.2;transform:rotate(20deg) scale(.8)}100%{opacity:1;transform:rotate(5deg)}}`;
  }
  const b = bs(), ready = b.phase === 'PLAYER_TURN' && !b.busy && !b.isAnimating && !b.battleEnded && !swapping;
  const match = (u, foes) => skills(u,'tag_swap').find(s => s.to && tagsOk(u, s) && b.turnNumber >= +s.turn && (!s.enemy || alive(foes).some(e => has(e,s.enemy))));
  const stamp = `${b.turnNumber}`;
  if (ready && logged !== stamp) {
    logged = stamp;
    [...alive(b.party), ...alive(b.enemies)].forEach(u => skills(u,'tag_swap').forEach(s =>
      console.log('[SkillAddon] เทิร์น', b.turnNumber, u.baseName || u.name, JSON.stringify(s), 'ครบเงื่อนไข=', Boolean(match(u, b.party.includes(u) ? b.enemies : b.party)), 'ใช้ไปแล้ว=', Boolean(u._tagUsed))));
  }
  // แมตช์สด: ศัตรูคือผู้เล่นจริง ห้ามสลับแทนเขา
  const bot = ready && !window.PvpLive && alive(b.enemies).find(u => !u._tagUsed && match(u, b.party));
  if (bot) { // บอทไม่มีปุ่ม สลับให้เองเมื่อครบเงื่อนไข
    bot._tagUsed = swapping = true;
    swapIn(bot, {...match(bot, b.party), old:'die'}).finally(() => { swapping = false; window.renderPartyHUD?.(); });
    return;
  }
  const list = !ready ? [] : alive(b.party).flatMap(u => {
    // แมตช์สดฝั่งเครื่องรับ: ส่งคำสั่งให้เครื่องคำนวณสลับแทน
    const remote = window.PvpLive && !window.PvpLive.host && (() => window.PvpLive.swap(b.party.indexOf(u)));
    if (u._tagBack) return [{u, label:`↩️ สลับกลับ ${u._tagBack.snap.baseName || u._tagBack.snap.name}`, run:remote || (() => swapBack(u))}];
    if (u._tagUsed) return [];
    const s = match(u, b.enemies);
    return s ? [{u, label:`🔄 ${s.name}: ${u.baseName || u.name}`, run:remote || (() => swapIn(u,s))}] : [];
  });
  const key = list.map(x => x.label).join('|');
  const place = () => {
    const c = document.getElementById('battleCanvas'), r = c.getBoundingClientRect?.();
    if (r) list.forEach((x, i) => {
      const btn = box.children?.[i];
      if (btn) { btn.style.left = `${r.left + x.u.pos.x * r.width}px`; btn.style.top = `${Math.max(r.top + 30, r.top + x.u.pos.y * r.height - 85)}px`; }
    });
  };
  if (box.dataset.key === key) return place();
  box.dataset.key = key; box.textContent = '';
  list.forEach(x => {
    const btn = box.appendChild(document.createElement('button'));
    btn.className = 'tag-ready';
    btn.title = x.label;
    btn.textContent = x.u._tagBack ? 'กลับ' : 'Ready';
    btn.onclick = async () => { swapping = true; box.textContent = ''; box.dataset.key = ''; try { await x.run(); window.renderPartyHUD?.(); } finally { swapping = false; } };
  });
  place();
}, 500);
// รูปมึนบนหัวตัวที่ติดสตั๊น
const dizzy = new Map();
setInterval(() => {
  const c = document.getElementById('battleCanvas');
  const r = c?.getBoundingClientRect?.();
  if (!r) return;
  if (!document.getElementById('dizzyCss')) {
    const css = document.head.appendChild(document.createElement('style')); css.id = 'dizzyCss';
    css.textContent = '.dizzy{position:fixed;z-index:40;pointer-events:none;font-size:26px;line-height:1;margin:-13px 0 0 -13px;animation:dizzySpin .8s linear infinite}@keyframes dizzySpin{to{transform:rotate(360deg)}}';
  }
  const cut = document.getElementById('ultraCutsceneOverlay');
  const hidden = cut && !cut.classList.contains('hidden');
  const stunned = hidden ? [] : [...alive(bs().party), ...alive(bs().enemies)].filter(u => u.stunTurns > 0 && u.pos);
  dizzy.forEach((el, u) => { if (!stunned.includes(u)) { el.remove(); dizzy.delete(u); } });
  stunned.forEach(u => {
    let el = dizzy.get(u);
    if (!el) { el = document.body.appendChild(document.createElement('div')); el.className = 'dizzy'; el.textContent = '💫'; dizzy.set(u, el); }
    el.style.left = `${r.left + u.pos.x * r.width + 16}px`;
    el.style.top = `${r.top + u.pos.y * r.height - 50}px`;
  });
}, 100);
// ตัวเลขชาร์จบนหัว: สีแดง ขอบดำ — แสดงเฉพาะทีมเรา ศัตรูมองไม่เห็น
const chargeTags = new Map();
setInterval(() => {
  const r = document.getElementById('battleCanvas')?.getBoundingClientRect?.();
  if (!r) return;
  const cut = document.getElementById('ultraCutsceneOverlay'), post = document.getElementById('postCutsceneOverlay');
  const hidden = [cut, post].some(o => o && !o.classList.contains('hidden'));
  const list = hidden ? [] : alive(bs().party).filter(u => u._charge > 0 && u.pos);
  chargeTags.forEach((el, u) => { if (!list.includes(u)) { el.remove(); chargeTags.delete(u); } });
  list.forEach(u => {
    let el = chargeTags.get(u);
    if (!el) {
      el = document.body.appendChild(document.createElement('div'));
      el.style.cssText = 'position:fixed;z-index:41;pointer-events:none;transform:translate(-50%,-50%);white-space:nowrap;font:900 22px Kanit,sans-serif;color:#ef4444;-webkit-text-stroke:5px #000;paint-order:stroke fill';
      chargeTags.set(u, el);
    }
    el.textContent = `⚡x${u._charge}`;
    el.style.left = `${r.left + u.pos.x * r.width}px`;
    el.style.top = `${r.top + u.pos.y * r.height - 72}px`;
  });
}, 100);
// เครื่องคำนวณใช้สลับตัวแทนคู่แข่ง (ตรวจเงื่อนไขซ้ำอีกรอบ)
async function swapForRival(u) {
  const b = bs();
  if (!u || !(u.hp > 0) || !b.enemies.includes(u)) return false;
  if (u._tagBack) { swapBack(u); return true; }
  const s = !u._tagUsed && skills(u,'tag_swap').find(k => k.to && tagsOk(u, k) && b.turnNumber >= +k.turn && (!k.enemy || alive(b.party).some(e => has(e,k.enemy))));
  if (!s) return false;
  await swapIn(u, s);
  return true;
}
window.SkillAddon = {pickImages, counterFx, intercept, allow, fire, damageMult, onDamage, swapForRival};
console.log('[SkillAddon] v3 โหลดแล้ว');
})();

// ===== PVP: บันทึกแรงค์เมื่อจบแมตช์ =====
(() => {
  const modal = document.getElementById('battleBannerModal');
  if (!modal || window.__pvpHook) return;
  window.__pvpHook = true;
  const read = k => { try { return JSON.parse(localStorage.getItem(k)) || {}; } catch { return {}; } };
  const check = () => {
    const stage = read('db_rpg_active_stage');
    if (!String(stage.id).startsWith('pvp') || modal.classList.contains('hidden')) return;
    const title = document.getElementById('battleResultTitle')?.textContent || '';
    const win = title.includes('VICTORY');
    if (!win && !title.includes('DEFEAT')) return;
    const key = 'pvp_rank_' + (read('db_rpg_account').accountId || 'guest');
    const r = {pts:0, w:0, l:0, streak:0, ...read(key)};
    if (r.pending) {
      r.pending = false;
      if (win) { r.streak++; r.w++; r.last = 30 + Math.min(20, (r.streak - 1) * 5); }
      else { r.streak = 0; r.l++; r.last = -25; }
      r.pts = Math.max(0, r.pts + r.last);
      localStorage.setItem(key, JSON.stringify(r));
    }
    if (document.getElementById('pvpNext')) return;
    const old = document.getElementById('backToStageSelectBtn');
    if (old) old.style.display = 'none';
    // กันเกมเปิดปุ่มเล่นอีกครั้งกลับมา
    document.head.appendChild(document.createElement('style')).textContent = '#backToStageSelectBtn,#replayStageBtn{display:none!important}';
    const card = modal.firstElementChild;
    card.style.cssText += ';max-height:100%;overflow-y:auto';
    const box = card.appendChild(document.createElement('div'));
    box.id = 'pvpNext';
    box.innerHTML = `<div style="margin:6px 0;font-weight:800;color:#fcd34d">แรงค์ ${r.pts} แต้ม (${r.last > 0 ? '+' : ''}${r.last || 0})</div>
      <a href="pvp.html?auto=1" style="display:block;padding:9px;border-radius:12px;background:#dc2626;color:#fff;font-weight:800">⚔️ แข่งต่อ</a>
      <a href="pvp.html" style="display:block;margin-top:6px;padding:9px;border-radius:12px;background:#334155;color:#fff;font-weight:800">🏠 กลับหน้าแรก PVP</a>`;
  };
  new MutationObserver(check).observe(modal, {attributes:true, attributeFilter:['class']});
})();

// ===== AUTO FARM: บอทเล่นแทน จบแล้วเล่นด่านเดิมซ้ำ =====
(() => {
  const bar = document.querySelector('.bottom-utility-bar > div');
  if (!bar || window.__farmHook) return;
  window.__farmHook = true;
  let stage = {};
  try { stage = JSON.parse(localStorage.getItem('db_rpg_active_stage') || localStorage.getItem('db_rpg_selected_stage')) || {}; } catch {}
  if (String(stage.id).startsWith('pvp')) return; // ไม่ให้ฟาร์มแรงค์

  let on = false, wins = 0, losses = 0, waiting = false, timer = null;
  const btn = bar.appendChild(document.createElement('button'));
  btn.type = 'button';
  btn.id = 'farmBtn';
  btn.style.cssText = 'padding:4px 8px;border-radius:4px;border:1px solid #4ade80;font-size:11px;font-weight:700;color:#bbf7d0;background:rgba(22,163,74,.25)';
  const label = () => {
    btn.textContent = on ? `⏹ FARM ${wins} ชนะ` : '🌾 FARM';
    btn.style.background = on ? '#16a34a' : 'rgba(22,163,74,.25)';
  };
  const autoIsOn = () => /ON/i.test(document.getElementById('autoBattleBtn')?.textContent || '');
  const setAuto = want => { if (autoIsOn() !== want) window.toggleAutoBattle?.(); };
  const stop = () => { on = false; clearTimeout(timer); waiting = false; setAuto(false); label(); };
  btn.onclick = () => {
    if (on) return stop();
    on = true; losses = 0; label();
  };
  setInterval(() => {
    if (!on || waiting) return;
    const modal = document.getElementById('battleBannerModal');
    if (!modal || modal.classList.contains('hidden')) return setAuto(true);
    const win = (document.getElementById('battleResultTitle')?.textContent || '').includes('VICTORY');
    if (win) { wins++; losses = 0; } else losses++;
    label();
    if (losses >= 3) { stop(); btn.textContent = 'หยุด: แพ้ 3 ครั้งติด'; return; }
    waiting = true;
    timer = setTimeout(async () => { // รอให้เห็นของรางวัลก่อน
      try { await window.resetBattle(); } finally { waiting = false; }
    }, 3000);
  }, 800);
  label();
})();

// โหลดระบบไอเทมในฉากต่อสู้
if (document.getElementById('itemBagList') && !window.Items) document.head.appendChild(Object.assign(document.createElement('script'), {src:'items.js'}));

// กันเข้าฉากต่อสู้โดยไม่ได้จัดทีม (ไม่ให้เกมสุ่มทีมให้)
if (document.getElementById('battleCanvas')) {
  const guard = () => {
    if (window.playerHasTeam()) return;
    alert('ยังไม่ได้จัดทีม กรุณาจัดทีมก่อนเข้าสู้');
    location.replace('team.html');
  };
  if (window.playerHasTeam) guard();
  else document.head.appendChild(Object.assign(document.createElement('script'), {src:'mode_select.js', onload:guard}));
}

// โหลดโบนัสแท็กในฉากต่อสู้
if (document.getElementById('battleCanvas') && !window.__tagRules) document.head.appendChild(Object.assign(document.createElement('script'), {src:'tag_rules.js'}));
