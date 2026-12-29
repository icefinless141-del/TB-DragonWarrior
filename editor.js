const MOVE_MODE_DEFAULTS = {
  damage: {
    label: 'ตัวคูณดาเมจ (%)',
    extraLabel: 'ลดดาเมจ/เจาะเกราะ (%)',
    defaultVal: 250,
    defaultExtra: 0,
    defaultTarget: 'enemy'
  },
  guard_def: {
    label: 'บัพป้องกัน DEF (%)',
    extraLabel: 'ลดดาเมจที่รับ (%)',
    defaultVal: 50,
    defaultExtra: 35,
    defaultTarget: 'self'
  },
  heal_team: {
    label: 'ฮีล HP เพื่อนทั้งทีม (%)',
    extraLabel: 'บัพ DEF แถม (%)',
    defaultVal: 35,
    defaultExtra: 15,
    defaultTarget: 'all_allies'
  },
  buff_atk_team: {
    label: 'บัพ ATK เพื่อนทั้งทีม (%)',
    extraLabel: 'บัพ CRIT แถม (%)',
    defaultVal: 30,
    defaultExtra: 10,
    defaultTarget: 'all_allies'
  },
  taunt_self: {
    label: 'บัพ DEF ตอนยั่วยุ (%)',
    extraLabel: 'ลดดาเมจที่รับ (%)',
    defaultVal: 45,
    defaultExtra: 40,
    defaultTarget: 'self'
  },
  enemy_miss: {
    label: 'โอกาสศัตรูตีพลาด (%)',
    extraLabel: 'ลด ATK ศัตรู (%)',
    defaultVal: 60,
    defaultExtra: 20,
    defaultTarget: 'all_enemies'
  },
  kaioken: {
    label: 'เสีย HP ต่อเทิร์น (%)',
    extraLabel: 'ดาเมจต่อ 1 ครั้ง (%)',
    defaultVal: 8,
    defaultExtra: 200,
    defaultTarget: 'enemy'
  },
  counter: {
    label: 'ดาเมจสวนกลับ (% ของ ATK)',
    extraLabel: 'โบนัสโอกาสหลบ (%)',
    defaultVal: 150,
    defaultExtra: 40,
    defaultTarget: 'self'
  },
  stun: {
    label: 'โอกาสติดสตั๊น (%)',
    extraLabel: 'ดาเมจของท่า (%)',
    defaultVal: 100,
    defaultExtra: 180,
    defaultTarget: 'enemy'
  },
  poison: {
    label: 'พิษลด HP สูงสุดต่อเทิร์น (%)',
    extraLabel: 'ดาเมจของท่า (%)',
    defaultVal: 7,
    defaultExtra: 150,
    defaultTarget: 'enemy'
  },
  ki_drain: {
    label: 'ดูด KI จากหลอดศัตรู (%)',
    extraLabel: 'ดาเมจของท่า (%)',
    defaultVal: 10,
    defaultExtra: 150,
    defaultTarget: 'enemy'
  }
};

const FALLBACK_ANIM_META = {
  idle: { label: '① ท่ายืนต่อสู้ (Idle)', fps: 8, loop: true, atkName: '', mult: 0, ki: 0 },
  normal_atk: { label: '② ท่าตีธรรมดา (Normal Attack)', fps: 12, loop: false, atkName: 'Meteor Rush', mult: 1.0, ki: 0 },
  super_atk: { label: '③ ท่าไม้ตาย (Super Attack)', fps: 12, loop: false, atkName: 'Kamehameha', mult: 2.5, ki: 6 },
  ultra_super: { label: '④ ท่าไม้ตายใหญ่ (Ultra Super Attack)', fps: 14, loop: false, atkName: 'Spirit Bomb', mult: 4.8, ki: 12 },
  guard: { label: '⑤ ท่าป้องกัน (Guard)', fps: 8, loop: false, atkName: '', mult: 0, ki: 0 },
  hurt: { label: '⑥ ท่าโดนโจมตี (Hurt)', fps: 10, loop: false, atkName: '', mult: 0, ki: 0 },
  dodge: { label: '⑦ ท่าหลบหลีก (Dodge)', fps: 12, loop: false, atkName: '', mult: 0, ki: 0 }
};

function getAnimMetaSource() {
  return (typeof DEFAULT_ANIM_META === 'object' && DEFAULT_ANIM_META) ? DEFAULT_ANIM_META : FALLBACK_ANIM_META;
}

function getMoveAnimKey(prefix) {
  return prefix === 'ultra' ? 'ultra_super' : 'super_atk';
}

function getMovePrefixFromAnimKey(animKey) {
  if (animKey === 'ultra_super') return 'ultra';
  if (animKey === 'super_atk') return 'super';
  return null;
}

function syncMoveToAnimSlot(prefix) {
  const animKey = getMoveAnimKey(prefix);
  const anim = state.animations?.[animKey];
  if (!anim) return;

  const nameVal = document.getElementById(`${prefix}MoveName`)?.value;
  const modeVal = document.getElementById(`${prefix}MoveMode`)?.value || 'damage';
  const rawPct = Number(document.getElementById(`${prefix}MoveValue`)?.value || 0);

  if (typeof nameVal === 'string' && nameVal.trim()) {
    anim.atkName = nameVal.trim();
    const slotNameEl = document.getElementById(`atkName_${animKey}`);
    if (slotNameEl && slotNameEl.value !== anim.atkName) slotNameEl.value = anim.atkName;
  }

  anim.mult = modeVal === 'damage' ? clampNum(rawPct / 100, 0, 50, 1) : 0;
  const slotMultEl = document.getElementById(`atkMult_${animKey}`);
  if (slotMultEl && Number(slotMultEl.value) !== Number(anim.mult)) {
    slotMultEl.value = String(anim.mult);
  }
}

function syncAnimSlotToMove(animKey) {
  const prefix = getMovePrefixFromAnimKey(animKey);
  if (!prefix) return;
  const anim = state.animations?.[animKey];
  if (!anim) return;

  const moveNameEl = document.getElementById(`${prefix}MoveName`);
  if (moveNameEl && anim.atkName && moveNameEl.value !== anim.atkName) {
    moveNameEl.value = anim.atkName;
  }

  const modeEl = document.getElementById(`${prefix}MoveMode`);
  const moveValEl = document.getElementById(`${prefix}MoveValue`);
  if (moveValEl && Number.isFinite(Number(anim.mult))) {
    const multNum = Number(anim.mult);
    if (modeEl && modeEl.value !== 'damage' && multNum > 0) {
      modeEl.value = 'damage';
      syncMoveModeUI(prefix, false);
    }
    if (!modeEl || modeEl.value === 'damage') {
      const pct = Math.round(multNum * 100);
      if (Number(moveValEl.value) !== pct) moveValEl.value = String(pct);
    }
  }
}

function syncMoveModeUI(prefix, forceDefaults = false) {
  const modeEl = document.getElementById(`${prefix}MoveMode`);
  const valLabel = document.getElementById(`${prefix}MoveValueLabel`);
  const valInput = document.getElementById(`${prefix}MoveValue`);
  const extraLabel = document.getElementById(`${prefix}MoveExtraLabel`);
  const extraInput = document.getElementById(`${prefix}MoveExtraValue`);
  const targetSelect = document.getElementById(`${prefix}MoveTarget`);
  if (!modeEl) return;

  const mode = Object.keys(MOVE_MODE_DEFAULTS).includes(modeEl.value) ? modeEl.value : 'damage';
  modeEl.value = mode;
  const cfg = MOVE_MODE_DEFAULTS[mode];

  if (valLabel) valLabel.textContent = cfg.label;
  if (extraLabel) extraLabel.textContent = cfg.extraLabel;

  if (forceDefaults) {
    if (valInput) valInput.value = cfg.defaultVal;
    if (extraInput) extraInput.value = cfg.defaultExtra;
    if (targetSelect) targetSelect.value = cfg.defaultTarget;
  }

  syncMoveToAnimSlot(prefix);
}

function readMoveActionConfig(prefix, fallbackName, fallbackMultiplier, fallbackKi) {
  syncMoveToAnimSlot(prefix);
  const nameInput = document.getElementById(`${prefix}MoveName`);
  const modeSelect = document.getElementById(`${prefix}MoveMode`);
  const turnsInput = document.getElementById(`${prefix}MoveTurns`);
  const valInput = document.getElementById(`${prefix}MoveValue`);
  const extraInput = document.getElementById(`${prefix}MoveExtraValue`);
  const targetSelect = document.getElementById(`${prefix}MoveTarget`);
  const noteInput = document.getElementById(`${prefix}MoveNote`);

  const mode = Object.keys(MOVE_MODE_DEFAULTS).includes(modeSelect?.value) ? modeSelect.value : 'damage';
  const defCfg = MOVE_MODE_DEFAULTS[mode];
  const turns = Math.round(clampNum(turnsInput?.value, 1, 10, prefix === 'ultra' ? 3 : 2));
  const effectValue = clampNum(valInput?.value, 0, 800, defCfg.defaultVal);
  const extraValue = clampNum(extraInput?.value, 0, 800, defCfg.defaultExtra);
  const target = String(targetSelect?.value || defCfg.defaultTarget);
  const note = String(noteInput?.value || '').trim();

  const computedMult = mode === 'damage'
    ? clampNum(effectValue / 100, 0, 50, fallbackMultiplier)
    : 0;

  return {
    name: String(nameInput?.value || fallbackName).trim() || fallbackName,
    multiplier: computedMult,
    ki_cost: Math.round(clampNum(fallbackKi, 0, 100, prefix === 'ultra' ? 12 : 6)),
    action_effect: {
      mode,
      turns,
      value: effectValue,
      extra_value: extraValue,
      target,
      note
    }
  };
}

function applyMoveActionConfigToUi(prefix, atkObj, fallbackName) {
  const eff = (atkObj && typeof atkObj.action_effect === 'object') ? atkObj.action_effect : {};
  const mode = Object.keys(MOVE_MODE_DEFAULTS).includes(eff.mode) ? eff.mode : 'damage';
  const defCfg = MOVE_MODE_DEFAULTS[mode];

  const nameInput = document.getElementById(`${prefix}MoveName`);
  const modeSelect = document.getElementById(`${prefix}MoveMode`);
  const turnsInput = document.getElementById(`${prefix}MoveTurns`);
  const valInput = document.getElementById(`${prefix}MoveValue`);
  const extraInput = document.getElementById(`${prefix}MoveExtraValue`);
  const targetSelect = document.getElementById(`${prefix}MoveTarget`);
  const noteInput = document.getElementById(`${prefix}MoveNote`);

  if (nameInput) nameInput.value = String(atkObj?.name || fallbackName).trim() || fallbackName;
  if (modeSelect) modeSelect.value = mode;
  syncMoveModeUI(prefix, false);

  if (turnsInput) turnsInput.value = Math.round(clampNum(eff.turns, 1, 10, prefix === 'ultra' ? 3 : 2));
  if (valInput) {
    const rawVal = eff.value !== undefined
      ? eff.value
      : (mode === 'damage' && atkObj?.multiplier !== undefined ? Number(atkObj.multiplier) * 100 : defCfg.defaultVal);
    valInput.value = clampNum(rawVal, 0, 800, defCfg.defaultVal);
  }
  if (extraInput) extraInput.value = clampNum(eff.extra_value, 0, 800, defCfg.defaultExtra);
  if (targetSelect) targetSelect.value = String(eff.target || defCfg.defaultTarget);
  if (noteInput) noteInput.value = String(eff.note || '').trim();

  syncMoveToAnimSlot(prefix);
}

function createDefaultSkill(index = 0) {
  if (index === 0) {
    return {
      ...BASE_SKILL_PRESET,
      name: 'Saiyan Instinct',
      trigger: 'on_low_hp',
      effect_duration_turns: 3,
      hp_threshold_pct: 40,
      value_pct: 25,
      enemy_target: 'all_enemies',
      crit_bonus_pct: 15,
      max_triggers: 1,
      cutscene: { enabled: true, image_source: 'special_custom', banner_text: 'SAIYAN INSTINCT!', post_banner: { enabled: true, source: 'inherit_global' } },
      description: 'เมื่อ HP ≤ 40% แสดงคัตซีนกลางจอ (+ภาพต่อ) เพิ่ม ATK +25% และเพิ่ม Crit Rate +15% เป็นเวลา 3 เทิร์น (สูงสุด 1 ครั้งต่อการสู้)'
    };
  }
  return {
    ...BASE_SKILL_PRESET,
    name: `Special Skill #${index + 1}`,
    trigger: 'on_first_attacker',
    effect_type: 'ki_and_crit',
    effect_duration_turns: 1,
    hp_threshold_pct: 40,
    value_pct: 20,
    crit_bonus_pct: 15,
    crit_dmg_bonus: 0.3,
    ki_gain: 15,
    cutscene: { enabled: false, image_source: 'special_custom', banner_text: '', post_banner: { enabled: false, source: 'none' } },
    description: 'เมื่อโจมตีเป็นคนแรก เพิ่ม ATK +20% เพิ่ม Crit Rate +15% เพิ่ม Crit DMG +0.3x และฟื้นฟู Ki +15 เป็นเวลา 1 เทิร์น'
  };
}

function createFreshAnimations() {
  const obj = {};
  Object.entries(getAnimMetaSource()).forEach(([k, meta]) => {
    obj[k] = { ...meta, files: [], framePaths: [] };
  });
  return obj;
}

const state = {
  loadedDb: {},
  dirHandle: null,
  portrait: null,
  portraitPath: '',
  ultraBannerFiles: [],
  ultraBannerPaths: [],
  cutsceneAfterFiles: [],
  cutsceneAfterPaths: [],
  cutsceneSpecialFiles: [],
  cutsceneSpecialPaths: [],
  specialSkills: [createDefaultSkill(0)],
  animations: createFreshAnimations(),
  timer: null,
  bannerCycleTimer: null,
  postCycleTimer: null,
  cutsceneTimeout: null,
  postTimeout: null,
  currentAnim: 'idle',
  frameIdx: 0
};

function escapeAttr(str) {
  return String(str ?? '').replace(/&/g, '&amp;').replace(/"/g, '&quot;').replace(/</g, '&lt;').replace(/>/g, '&gt;');
}
function escapeHtml(str) {
  return escapeAttr(str).replace(/'/g, '&#39;');
}

function renderDynamicStaticContainers() {
  const statBox = document.getElementById('baseStatsContainer');
  if (statBox) {
    statBox.innerHTML = BASE_STAT_FIELDS.map(f => `
      <div>
        <label class="block text-xs text-slate-400 mb-1">${f.label}</label>
        <input id="${f.id}" type="number" min="${f.min}" ${f.max !== undefined ? `max="${f.max}"` : ''} ${f.step ? `step="${f.step}"` : ''} value="${f.val}" oninput="syncAllValidationAndPreview()" class="w-full bg-slate-800 border border-slate-700 rounded-lg px-3 py-2 text-sm text-white" />
      </div>
    `).join('');
  }

  const uploadBox = document.getElementById('multiUploadContainer');
  if (uploadBox) {
    uploadBox.innerHTML = MULTI_UPLOAD_BUCKETS.map(b => `
      <div class="border ${b.border} rounded-lg p-3 space-y-2">
        <div class="flex flex-wrap items-center justify-between gap-3">
          <div>
            <div class="font-medium text-sm ${b.titleColor}">${b.title}</div>
            <div class="text-xs text-slate-400">บันทึกใน <code class="${b.codeColor}">${b.desc}</code></div>
          </div>
          <input type="file" accept="image/png,image/gif" multiple onchange="handleMultiCutsceneUpload(event, '${b.bucket}')" class="text-xs text-slate-300 file:mr-3 file:py-1.5 file:px-3 file:rounded-lg file:border-0 ${b.btnColor} file:text-white cursor-pointer" />
        </div>
        <div id="${b.thumbId}" class="flex flex-wrap gap-1.5"></div>
      </div>
    `).join('');
  }

  const btnBox = document.getElementById('previewButtonsContainer');
  if (btnBox) {
    btnBox.innerHTML = PREVIEW_BUTTONS.map(b => `
      <button type="button" onclick="${b.action}" class="${b.cls} text-xs font-semibold py-2 px-2 rounded-lg transition">${b.label}</button>
    `).join('');
  }
}

function updateDbStatusBanner(msg, isError = false) {
  const statusEl = document.getElementById('dbStatusText');
  const countEl = document.getElementById('dbCountBadge');
  const keysCount = Object.keys(state.loadedDb || {}).length;
  if (statusEl) {
    statusEl.className = isError ? 'text-rose-300 font-semibold' : 'text-slate-300';
    statusEl.innerHTML = msg;
  }
  if (countEl) countEl.textContent = `${keysCount} ตัวละครในหน่วยความจำ`;
}

function applyLoadedCharactersDb(data, sourceLabel = 'characters_db.json') {
  if (!data || typeof data !== 'object' || Array.isArray(data)) {
    updateDbStatusBanner(`⚠️ ไฟล์ ${escapeHtml(sourceLabel)} มีรูปแบบไม่ใช่อ็อบเจกต์ตัวละคร`, true);
    return;
  }
  state.loadedDb = { ...data };
  const select = document.getElementById('existingCharSelect');
  if (select) {
    select.innerHTML = '<option value="">-- เลือกตัวละครจาก JSON --</option>';
    Object.keys(state.loadedDb).forEach((key) => {
      const item = state.loadedDb[key] || {};
      const opt = document.createElement('option');
      opt.value = key;
      opt.textContent = `${key} - ${item.name || 'Unnamed'} (${item.rarity || '-'})`;
      select.appendChild(opt);
    });
  }
  updateDbStatusBanner(`✅ โหลดฐานข้อมูลจาก <code class="text-cyan-300">${escapeHtml(sourceLabel)}</code> สำเร็จ`);
  syncAllValidationAndPreview();
}

async function autoLoadCharactersDb(showFeedback = false) {
  try {
    const res = await fetch('./characters_db.json', { cache: 'no-store' });
    if (!res.ok) {
      updateDbStatusBanner('ℹ️ ไม่พบไฟล์ <code class="text-cyan-300">characters_db.json</code> อัตโนมัติ — กดปุ่ม "📂 โหลด JSON แก้ไข" เพื่อเลือกไฟล์ได้', false);
      return;
    }
    applyLoadedCharactersDb(await res.json(), 'characters_db.json');
  } catch (err) {
    updateDbStatusBanner(
      showFeedback
        ? 'ℹ️ โหลดอัตโนมัติไม่สำเร็จ (อาจเปิดผ่าน file://) — กดปุ่ม "📂 โหลด JSON แก้ไข" เพื่อเลือกไฟล์โดยตรงครับ'
        : 'ℹ️ พร้อมทำงาน — กดปุ่ม "📂 โหลด JSON แก้ไข" เพื่อดึง <code class="text-cyan-300">characters_db.json</code> มาแก้ไข',
      false
    );
  }
}

function loadExistingJsonFile(event) {
  const file = event.target.files?.[0];
  if (!file) return;
  const reader = new FileReader();
  reader.onload = (e) => {
    try {
      const parsed = JSON.parse(e.target.result);
      applyLoadedCharactersDb(parsed, file.name);
      const firstKey = Object.keys(parsed)[0];
      if (firstKey) {
        const sel = document.getElementById('existingCharSelect');
        if (sel) sel.value = firstKey;
        selectExistingCharacter(firstKey);
      }
    } catch (err) {
      alert('ไม่สามารถอ่านไฟล์ JSON ได้: ' + err.message);
    }
  };
  reader.readAsText(file, 'utf-8');
  event.target.value = '';
}

function parseSingleSkillEntry(s, fallbackPostEnabled = true) {
  const cutObj = (s.cutscene && typeof s.cutscene === 'object') ? s.cutscene : {};
  const postObj = (cutObj.post_banner && typeof cutObj.post_banner === 'object') ? cutObj.post_banner : {};
  const cutEnabled = !!cutObj.enabled;
  const rawHeal = s.heal_hp_pct ?? s.effects?.heal_hp_pct ?? (s.effect_type === 'regen_ki_hp' ? s.value_pct : 0);
  const rawPostSource0 = postObj.source || (cutEnabled ? (fallbackPostEnabled ? 'inherit_global' : 'none') : 'none');
  const rawPostSource = rawPostSource0 === 'anim_ultra_super' ? 'post_gallery' : rawPostSource0;
  const postSource = VALID_POST_SOURCES.includes(rawPostSource) ? rawPostSource : 'none';

  return {
    name: String(s.name || 'Special Skill').trim() || 'Special Skill',
    type: s.type === 'active' ? 'active' : 'passive',
    trigger: VALID_TRIGGERS.includes(s.trigger) ? s.trigger : 'none',
    target_char_name: String(s.target_char_name || s.condition_char_name || '').trim(),
    ext: s.ext || {},
    effect_type: VALID_EFFECT_TYPES.includes(s.effect_type) ? s.effect_type : 'buff_stats',
    delay_turns: Math.round(clampNum(s.delay_turns, 0, 20, 0)),
    effect_duration_turns: Math.round(clampNum(s.effect_duration_turns ?? s.duration_turns, 0, 50, 0)),
    hp_threshold_pct: Math.round(clampNum(s.hp_threshold_pct, 0, 100, 40)),
    heal_hp_pct: clampNum(rawHeal, 0, 100, 0),
    value_pct: clampNum(s.value_pct ?? s.effects?.atk_boost_pct, 0, 500, 0),
    enemy_hp_dmg_pct: clampNum(s.enemy_hp_dmg_pct, 0, 100, 0),
    enemy_target: s.enemy_target === 'single_enemy' ? 'single_enemy' : 'all_enemies',
    transform_to_id: sanitizeCharacterId(s.transform_to_id || '', ''),
    crit_bonus_pct: clampNum(s.crit_bonus_pct ?? s.effects?.crit_rate_bonus_pct, 0, 100, 0),
    crit_dmg_bonus: clampNum(s.crit_dmg_bonus, 0, 10, 0),
    ki_gain: Math.round(clampNum(s.ki_gain, 0, 500, 0)),
    max_triggers: Math.round(clampNum(s.max_triggers, 0, 99, 0)),
    cutscene: {
      enabled: cutEnabled,
      image_source: VALID_SPECIAL_BANNER_SOURCES.includes(cutObj.image_source) ? cutObj.image_source : 'special_custom',
      banner_text: String(cutObj.banner_text || '').trim(),
      post_banner: {
        enabled: cutEnabled && (typeof postObj.enabled === 'boolean' ? postObj.enabled : postSource !== 'none'),
        source: cutEnabled ? postSource : 'none'
      }
    },
    description: String(s.description || '').trim()
  };
}

function normalizeSkillsFromDbEntry(charObj) {
  const globalPostEnabled = !!(charObj.special_skill_cutscene?.post_banner?.enabled ?? charObj.attacks?.ultra_super?.cutscene?.post_banner?.enabled);
  if (Array.isArray(charObj.special_skills) && charObj.special_skills.length > 0) {
    return charObj.special_skills.map((s) => parseSingleSkillEntry(s, globalPostEnabled));
  }
  if (charObj.special_skill && typeof charObj.special_skill === 'object') {
    return [parseSingleSkillEntry(charObj.special_skill, globalPostEnabled)];
  }
  return [createDefaultSkill(0)];
}

function selectExistingCharacter(charId) {
  if (!charId || !state.loadedDb[charId]) return;
  const c = state.loadedDb[charId];
  clearAllCutsceneTimers();

  document.getElementById('charId').value = sanitizeCharacterId(c.id || charId, 'char_001');
  document.getElementById('charName').value = c.name || '';
  window.TagEditor?.load(c);
  document.getElementById('charTitle').value = c.title || '';
  document.getElementById('charRarity').value = RARITY_CONFIG[c.rarity] ? c.rarity : 'Legendary';
  document.getElementById('charRpsType').value = ['rock', 'paper', 'scissors'].includes(c.rps_type) ? c.rps_type : 'rock';

  const stats = c.base_stats || {};
  document.getElementById('statHp').value = clampNum(stats.hp, 1, 9999999, 1500);
  document.getElementById('statAtk').value = clampNum(stats.atk, 1, 9999999, 1500);
  document.getElementById('statDef').value = clampNum(stats.def, 0, 9999999, 1000);
  document.getElementById('statCritRate').value = clampNum(stats.crit_rate_pct, 0, 100, 15);
  document.getElementById('statCritMult').value = clampNum(stats.crit_dmg_mult, 1, 20, 1.5);

  const st = c.status || {};
  document.getElementById('statusGuardReduction').value = clampNum(st.guard?.damage_reduction_pct, 0, 95, 65);
  document.getElementById('statusHitKiGain').value = clampNum(st.hurt?.ki_gain_on_hit, 0, 200, 45);
  document.getElementById('statusHitReaction').value = ['stagger', 'knockback', 'flinch'].includes(st.hurt?.reaction) ? st.hurt.reaction : 'stagger';
  document.getElementById('statusDodgeRate').value = clampNum(st.dodge?.evade_rate_pct, 0, 100, 20);
  document.getElementById('statusDodgeStyle').value = ['afterimage', 'sidestep', 'vanish'].includes(st.dodge?.style) ? st.dodge.style : 'afterimage';

  const superAtk = c.attacks?.super || {};
  const ultraAtk = c.attacks?.ultra_super || {};
  applyMoveActionConfigToUi('super', superAtk, 'Kamehameha');
  applyMoveActionConfigToUi('ultra', ultraAtk, 'Kamehameha');

  const ultraCut = ultraAtk.cutscene || {};
  document.getElementById('cutsceneEnabled').checked = ultraCut.enabled !== false;
  document.getElementById('cutsceneDuration').value = clampNum(ultraCut.duration_ms, 500, 60000, 2000);
  document.getElementById('cutsceneImageSource').value = VALID_ULTRA_BANNER_SOURCES.includes(ultraCut.image_source) ? ultraCut.image_source : 'ultra_banner_gallery';

  const specCut = c.special_skill_cutscene || {};
  document.getElementById('specialCutsceneDuration').value = clampNum(specCut.duration_ms, 500, 60000, 1800);
  document.getElementById('defaultSpecialBannerSource').value = VALID_SPECIAL_BANNER_SOURCES.includes(specCut.default_image_source) ? specCut.default_image_source : 'special_custom';

  const post = specCut.post_banner || ultraCut.post_banner || {};
  document.getElementById('postCutsceneEnabled').checked = !!post.enabled;
  document.getElementById('postCutsceneSource').value = ['post_gallery', 'anim_super_atk', 'anim_normal_atk'].includes(post.source) ? post.source : 'post_gallery';
  document.getElementById('postCutsceneDuration').value = clampNum(post.duration_ms, 300, 60000, 1200);
  document.getElementById('postCutsceneCaption').value = post.caption || '';

  state.portrait = null;
  state.portraitPath = c.sprites?.portrait || '';
  state.ultraBannerFiles = [];
  state.ultraBannerPaths = Array.isArray(ultraCut.banner_images) ? [...ultraCut.banner_images] : [];
  state.cutsceneSpecialFiles = [];
  state.cutsceneSpecialPaths = Array.isArray(specCut.banner_images) ? [...specCut.banner_images] : [];
  state.cutsceneAfterFiles = [];
  state.cutsceneAfterPaths = Array.isArray(post.images) ? [...post.images] : [];

  const metaSrc = getAnimMetaSource();
  state.animations = createFreshAnimations();
  Object.keys(state.animations).forEach((key) => {
    const meta = metaSrc[key] || FALLBACK_ANIM_META[key];
    const srcAnim = c.animations?.[key] || {};
    const atkCfg = key === 'normal_atk' ? (c.attacks?.normal || {}) : key === 'super_atk' ? (c.attacks?.super || {}) : key === 'ultra_super' ? (c.attacks?.ultra_super || {}) : {};
    const isAtk = ['normal_atk', 'super_atk', 'ultra_super'].includes(key);
    state.animations[key] = {
      ...meta,
      fps: clampNum(srcAnim.fps, 1, 60, meta.fps),
      loop: typeof srcAnim.loop === 'boolean' ? srcAnim.loop : meta.loop,
      atkName: String(atkCfg.name ?? meta.atkName).trim(),
      mult: isAtk ? clampNum(atkCfg.multiplier, 0, 50, meta.mult) : 0,
      ki: isAtk ? Math.round(clampNum(atkCfg.ki_cost, 0, 100, meta.ki)) : 0,
      files: [],
      framePaths: Array.isArray(srcAnim.frames) ? [...srcAnim.frames] : []
    };
  });

  state.specialSkills = normalizeSkillsFromDbEntry(c);
  renderSpecialSkillsList();
  renderAnimSlots();
  syncMoveToAnimSlot('super');
  syncMoveToAnimSlot('ultra');
  ['ultra_banner', 'special', 'after'].forEach(renderCutsceneThumbnails);
  updateRarityUI();
  document.getElementById('previewStatus').textContent = `โหลดตัวละคร "${c.name || charId}" พร้อมแก้ไขแล้ว`;
}

function createNewCharacterSlot() {
  clearAllCutsceneTimers();
  let nextNum = Object.keys(state.loadedDb || {}).length + 1;
  let candidateId = `char_${String(nextNum).padStart(3, '0')}`;
  while (state.loadedDb[candidateId]) {
    nextNum += 1;
    candidateId = `char_${String(nextNum).padStart(3, '0')}`;
  }

  document.getElementById('existingCharSelect').value = '';
  document.getElementById('charId').value = candidateId;
  document.getElementById('charName').value = 'New Fighter';
  window.TagEditor?.load({});
  document.getElementById('charTitle').value = 'Rising Challenger';
  document.getElementById('charRarity').value = 'Epic';
  document.getElementById('charRpsType').value = 'rock';
  document.getElementById('statHp').value = 2500;
  document.getElementById('statAtk').value = 2000;
  document.getElementById('statDef').value = 1500;
  document.getElementById('statCritRate').value = 15;
  document.getElementById('statCritMult').value = 1.5;
  document.getElementById('statusGuardReduction').value = 65;

  applyMoveActionConfigToUi('super', { name: 'Kamehameha', multiplier: 2.5, ki_cost: 6, action_effect: { mode: 'damage', turns: 2, value: 250, extra_value: 0, target: 'enemy', note: '' } }, 'Kamehameha');
  applyMoveActionConfigToUi('ultra', { name: 'Kamehameha', multiplier: 4.8, ki_cost: 12, action_effect: { mode: 'damage', turns: 3, value: 480, extra_value: 0, target: 'enemy', note: '' } }, 'Kamehameha');

  state.portrait = null;
  state.portraitPath = '';
  state.ultraBannerFiles = [];
  state.ultraBannerPaths = [];
  state.cutsceneSpecialFiles = [];
  state.cutsceneSpecialPaths = [];
  state.cutsceneAfterFiles = [];
  state.cutsceneAfterPaths = [];
  state.animations = createFreshAnimations();
  state.specialSkills = [createDefaultSkill(0)];

  renderSpecialSkillsList();
  renderAnimSlots();
  syncMoveToAnimSlot('super');
  syncMoveToAnimSlot('ultra');
  ['ultra_banner', 'special', 'after'].forEach(renderCutsceneThumbnails);
  updateRarityUI();
  document.getElementById('previewStatus').textContent = `สร้างสล็อตตัวละครใหม่ (${candidateId}) แล้ว`;
}

function buildSkillDescriptionText(s) {
  const e = s?.ext || {};
  const own = {
    name_bonus: () => `โจมตีศัตรูชื่อ "${e.enemy || '...'}" แรงขึ้น +${e.bonus ?? 50}%`,
    lifesteal: () => `ดูดเลือด ${e.steal ?? 30}% ของดาเมจที่ทำได้` + (Number(e.drain) ? ` และดูด KI เป้าหมาย ${e.drain}%` : '')
      + (Number(e.burstHp) || Number(e.burstKi) ? ` | เมื่อสกิลทำงาน ดูด HP ${e.burstHp || 0}% และ KI ${e.burstKi || 0}% ทันที` : ''),
    tag_swap: () => `เมื่อ${e.enemy ? `มีศัตรูชื่อ "${e.enemy}" และ` : ''}ถึงเทิร์นที่ ${e.turn ?? 3} จะมีปุ่ม Ready สลับเป็น ${e.to || '...'} (HP ${e.hpIn ?? 100}%)`
      + (e.old === 'die' ? ' โดยตัวเก่าตายไปเลย' : ` และสลับกลับได้ (${Number(e.healBack) ? `HP เพิ่ม ${e.healBack}%` : 'HP เท่าเดิม'})`),
    move_effect: () => `เอฟเฟกต์ท่าใหญ่แบบ ${e.mode || 'damage'} (ค่าหลัก ${e.value ?? 30}%, ค่าเสริม ${e.extra ?? 10}%, ${e.turns ?? 3} เทิร์น)`
  }[s?.effect_type];
  const tagCond = (e.allyTag ? ` (มีเพื่อนแท็ก ${e.allyTag})` : '') + (e.foeTag ? ` (ศัตรูแท็ก ${e.foeTag})` : '');
  const limit = tagCond + (e.tiers === 'special' ? ' (เฉพาะไม้ตาย/ท่าใหญ่)' : '') + (Number(e.chance ?? 100) < 100 ? ` (โอกาส ${e.chance}%)` : '');
  if (!own) return buildBaseSkillDescription(s) + limit;
  const hasBuff = ['value_pct', 'crit_bonus_pct', 'crit_dmg_bonus', 'ki_gain', 'heal_hp_pct'].some(k => Number(s[k]) > 0);
  return own() + limit + (s.trigger !== 'none' && (hasBuff || s.effect_type === 'move_effect') ? ` | ${buildBaseSkillDescription(s)}` : '');
}

function buildBaseSkillDescription(s) {
  if (!s || s.trigger === 'none') return 'ไม่มีเอฟเฟกต์สกิลพิเศษ';
  const targetCharLabel = String(s.target_char_name || '').trim() || '...';
  const triggerMap = {
    on_ally_name_in_team: `เมื่อมีตัวละครชื่อ "${targetCharLabel}" อยู่ในทีม`,
    on_ally_name_ko: `เมื่อตัวละครชื่อ "${targetCharLabel}" ในทีมตาย`,
    on_enemy_count_1: 'เมื่อมีศัตรูเหลือ 1 คน',
    on_enemy_count_2: 'เมื่อมีศัตรู 2 คน',
    on_enemy_count_3: 'เมื่อมีศัตรู 3 คน',
    on_enemy_tag: `เมื่อฝั่งตรงข้ามมีแท็ก "${s.ext?.triggerTag || '...'}"`,
    on_ally_tag: `เมื่อเพื่อนร่วมทีมมีแท็ก "${s.ext?.triggerTag || '...'}"`,
    on_last_ally_alive: 'เมื่อเหลือผู้เล่นในทีม 1 คน',
    on_super_attack: 'เมื่อใช้ท่าไม้ตาย',
    on_first_attacker: 'เมื่อโจมตีเป็นคนแรก',
    on_last_attacker: 'เมื่อโจมตีเป็นคนสุดท้าย',
    on_attack: 'เมื่อทำการโจมตี',
    on_hit: 'เมื่อโดนโจมตี',
    on_dodge: 'เมื่อหลบหลีกสำเร็จ',
    on_turn_start: 'เมื่อเริ่มต้นเทิร์น',
    on_low_hp: `เมื่อ HP ≤ ${clampNum(s.hp_threshold_pct, 0, 100, 40)}%`,
    on_ko: 'เมื่อ HP หมด (ถูกน็อก)'
  };

  const delayTurns = Math.round(clampNum(s.delay_turns, 0, 20, 0));
  const delayText = delayTurns > 0 ? ` และผ่านไป ${delayTurns} เทิร์น` : '';
  const durationTurns = Math.round(clampNum(s.effect_duration_turns, 0, 50, 0));
  const durationText = durationTurns > 0 ? ` เป็นเวลา ${durationTurns} เทิร์น` : ' (ถาวรตลอดการต่อสู้)';
  const parts = [];
  if (s.cutscene?.enabled) {
    const hasPost = s.cutscene.post_banner?.enabled && s.cutscene.post_banner?.source !== 'none';
    parts.push(hasPost ? 'แสดงคัตซีนสกิลพิเศษ (+ภาพต่อ)' : 'แสดงคัตซีนสกิลพิเศษ (ไม่แสดงภาพต่อ)');
  }
  const healPct = clampNum(s.heal_hp_pct, 0, 100, 0);
  if (healPct > 0) parts.push(`ฟื้นฟู HP +${healPct}%`);
  const enemyDmgPct = clampNum(s.enemy_hp_dmg_pct, 0, 100, 0);
  if (enemyDmgPct > 0) parts.push(`ลดเลือด${s.enemy_target === 'single_enemy' ? 'เป้าหมาย' : 'ฝั่งตรงข้ามทั้งหมด'} ${enemyDmgPct}%`);
  const cleanTransformId = sanitizeCharacterId(s.transform_to_id || '', '');
  if (s.effect_type === 'transform_character' && cleanTransformId) parts.push(`เปลี่ยนตัวละครเป็น [${cleanTransformId}]`);
  const valPct = clampNum(s.value_pct, 0, 500, 0);
  if (valPct > 0) {
    if (s.effect_type === 'dodge_rate_boost') parts.push(`เพิ่มอัตราการหลบหลีก +${valPct}%`);
    else if (s.effect_type === 'counter_ki') parts.push(`ลดดาเมจที่ได้รับ ${valPct}%`);
    else parts.push(`เพิ่ม ATK +${valPct}%`);
  }
  const critBonus = clampNum(s.crit_bonus_pct, 0, 100, 0);
  const critDmgBonus = clampNum(s.crit_dmg_bonus, 0, 10, 0);
  const kiGain = Math.round(clampNum(s.ki_gain, 0, 500, 0));
  if (critBonus > 0) parts.push(`เพิ่ม Crit Rate +${critBonus}%`);
  if (critDmgBonus > 0) parts.push(`เพิ่ม Crit DMG +${critDmgBonus}x`);
  if (kiGain > 0) parts.push(`ฟื้นฟู Ki +${kiGain}`);

  const maxTriggers = Math.round(clampNum(s.max_triggers, 0, 99, 0));
  const limitText = maxTriggers > 0 ? ` (สูงสุด ${maxTriggers} ครั้งต่อการสู้)` : '';
  const effectText = parts.length > 0 ? `${parts.join(' และ ')}${durationText}` : 'เปิดใช้งานเอฟเฟกต์พิเศษ';
  return `${triggerMap[s.trigger] || ''}${delayText} จะ${effectText}${limitText}`.trim();
}

function getEffectValueLabel(effectType) {
  if (effectType === 'dodge_rate_boost') return 'โบนัสอัตราการหลบหลีก (%)';
  if (effectType === 'counter_ki') return 'ลดดาเมจที่โดน (%)';
  return 'โบนัส ATK (%)';
}

function updateSkillProp(index, path, value, options = {}) {
  const s = state.specialSkills[index];
  if (!s) return;

  if (path === 'cutscene.enabled' || path === 'cutscene.image_source' || path === 'cutscene.banner_text') {
    const key = path.split('.')[1];
    s.cutscene = s.cutscene || { enabled: false, image_source: 'special_custom', banner_text: '', post_banner: { enabled: false, source: 'none' } };
    s.cutscene[key] = value;
    if (key === 'enabled' && !value && s.cutscene.post_banner) {
      s.cutscene.post_banner.enabled = false;
      options.rerender = true;
    }
  } else if (path === 'post_banner.enabled' || path === 'post_banner.source') {
    const key = path.split('.')[1];
    s.cutscene = s.cutscene || { enabled: true, image_source: 'special_custom', banner_text: '', post_banner: { enabled: true, source: 'inherit_global' } };
    s.cutscene.post_banner = s.cutscene.post_banner || { enabled: true, source: 'inherit_global' };
    s.cutscene.post_banner[key] = value;
    if (key === 'source') {
      s.cutscene.post_banner.enabled = value !== 'none';
      options.rerender = true;
    } else if (key === 'enabled' && value && s.cutscene.post_banner.source === 'none') {
      s.cutscene.post_banner.source = 'inherit_global';
      options.rerender = true;
    }
  } else {
    s[path] = options.isNumber ? (Number.isFinite(Number(value)) ? Number(value) : 0) : value;
  }

  if (options.autoDesc) {
    s.description = buildSkillDescriptionText(s);
    const descEl = document.getElementById(`skillDescInput_${index}`);
    if (descEl) descEl.value = s.description;
  }
  if (options.rerender) renderSpecialSkillsList();
  syncAllValidationAndPreview();
}

function renderSpecialSkillsList() {
  const container = document.getElementById('specialSkillsListContainer');
  container.innerHTML = '';
  const presetOptsHtml = SKILL_PRESET_OPTIONS.map(([k, label]) => `<option value="${k}">${escapeHtml(label)}</option>`).join('');

  state.specialSkills.forEach((skill, idx) => {
    const cut = skill.cutscene || { enabled: false, image_source: 'special_custom', banner_text: '', post_banner: { enabled: false, source: 'none' } };
    const postCfg = cut.post_banner || { enabled: false, source: 'none' };
    const isNamedAlly = NAMED_ALLY_TRIGGERS.includes(skill.trigger);

    const card = document.createElement('div');
    card.className = 'border border-slate-700/90 bg-slate-900/90 rounded-xl p-3.5 space-y-3';
    card.innerHTML = `
      <div class="flex flex-wrap items-center justify-between gap-2 border-b border-slate-800 pb-2">
        <div class="flex items-center gap-2">
          <span class="text-xs font-extrabold px-2 py-0.5 rounded bg-cyan-500/20 text-cyan-300 border border-cyan-500/40">สกิลที่ ${idx + 1}</span>
          <span class="text-xs font-bold text-white">${escapeHtml(skill.name || 'Unnamed Skill')}</span>
          ${skill.trigger === 'on_ko' ? '<span class="text-[10px] font-bold px-2 py-0.5 rounded bg-rose-500/20 text-rose-300 border border-rose-500/40">💀 KO TRIGGER</span>' : ''}
          ${isNamedAlly ? `<span class="text-[10px] font-bold px-2 py-0.5 rounded bg-violet-500/20 text-violet-300 border border-violet-500/40">🤝 เงื่อนไขชื่อ: ${escapeHtml(skill.target_char_name || 'ยังไม่ระบุ')}</span>` : ''}
        </div>
        <div class="flex items-center gap-1.5">
          <select onchange="applySkillPresetToIndex(${idx}, this.value)" class="bg-slate-800 border border-slate-700 rounded-lg px-2 py-1 text-[11px] text-amber-300 font-semibold outline-none">
            <option value="">-- พรีเซ็ตสกิล --</option>
            ${presetOptsHtml}
          </select>
          <button type="button" onclick="playSpecialCutscenePreview(${idx})" class="bg-indigo-700 hover:bg-indigo-600 text-white text-[11px] font-semibold px-2.5 py-1 rounded-lg transition">🎬 ทดสอบคัตซีน</button>
          ${state.specialSkills.length > 1 ? `<button type="button" onclick="removeSpecialSkill(${idx})" class="bg-rose-900/70 hover:bg-rose-700 text-rose-200 text-[11px] font-semibold px-2.5 py-1 rounded-lg transition">🗑️ ลบ</button>` : ''}
        </div>
      </div>

      <div class="grid grid-cols-1 sm:grid-cols-3 gap-2.5">
        <div>
          <label class="block text-[11px] text-slate-400 mb-1">ชื่อสกิลพิเศษ</label>
          <input type="text" value="${escapeAttr(skill.name)}" oninput="updateSkillProp(${idx}, 'name', this.value)" class="w-full bg-slate-800 border border-slate-700 rounded-lg px-2.5 py-1.5 text-xs text-white outline-none focus:border-amber-400" />
        </div>
        <div>
          <label class="block text-[11px] text-slate-400 mb-1">รูปแบบ (Type)</label>
          <select onchange="updateSkillProp(${idx}, 'type', this.value)" class="w-full bg-slate-800 border border-slate-700 rounded-lg px-2 py-1.5 text-xs text-white">
            <option value="passive" ${skill.type === 'passive' ? 'selected' : ''}>ติดตัว (Passive)</option>
            <option value="active" ${skill.type === 'active' ? 'selected' : ''}>เงื่อนไขพิเศษ (Trigger)</option>
          </select>
        </div>
        <div>
          <label class="block text-[11px] text-slate-400 mb-1">จังหวะ / เงื่อนไขทำงาน (Trigger)</label>
          <select onchange="updateSkillProp(${idx}, 'trigger', this.value, { autoDesc: true, rerender: true })" class="w-full bg-slate-800 border border-slate-700 rounded-lg px-2 py-1.5 text-xs text-amber-300 font-semibold">
            <optgroup label="🤝 เงื่อนไขระบุชื่อตัวละครในทีม">
              <option value="on_ally_name_in_team" ${skill.trigger === 'on_ally_name_in_team' ? 'selected' : ''}>เมื่อมีตัวละครชื่อ "..." อยู่ในทีม</option>
              <option value="on_ally_name_ko" ${skill.trigger === 'on_ally_name_ko' ? 'selected' : ''}>เมื่อตัวละครชื่อ "..." ในทีมตาย (KO)</option>
            </optgroup>
            <optgroup label="👥 เงื่อนไขจำนวนตัวละครในสนาม">
              <option value="on_enemy_count_1" ${skill.trigger === 'on_enemy_count_1' ? 'selected' : ''}>เมื่อมีศัตรู 1 คน (Enemy = 1)</option>
              <option value="on_enemy_count_2" ${skill.trigger === 'on_enemy_count_2' ? 'selected' : ''}>เมื่อมีศัตรู 2 คน (Enemy = 2)</option>
              <option value="on_enemy_count_3" ${skill.trigger === 'on_enemy_count_3' ? 'selected' : ''}>เมื่อมีศัตรู 3 คน (Enemy = 3)</option>
              <option value="on_enemy_tag" ${skill.trigger === 'on_enemy_tag' ? 'selected' : ''}>🏷️ เมื่อฝั่งตรงข้ามมีแท็ก (ใส่แท็กในช่อง &quot;แท็กของ Trigger&quot;)</option>
              <option value="on_ally_tag" ${skill.trigger === 'on_ally_tag' ? 'selected' : ''}>🏷️ เมื่อเพื่อนร่วมทีมมีแท็ก (ใส่แท็กในช่อง &quot;แท็กของ Trigger&quot;)</option>
              <option value="on_last_ally_alive" ${skill.trigger === 'on_last_ally_alive' ? 'selected' : ''}>เมื่อเหลือผู้เล่น 1 คน (Last Ally Alive)</option>
            </optgroup>
            <optgroup label="⚔️ เงื่อนไขจังหวะต่อสู้ &amp; ลำดับเทิร์น">
              <option value="on_super_attack" ${skill.trigger === 'on_super_attack' ? 'selected' : ''}>เมื่อใช้ท่าไม้ตาย (On Super / Ultra)</option>
              <option value="on_first_attacker" ${skill.trigger === 'on_first_attacker' ? 'selected' : ''}>เมื่อโจมตีเป็นคนแรก (First Attacker)</option>
              <option value="on_last_attacker" ${skill.trigger === 'on_last_attacker' ? 'selected' : ''}>เมื่อโจมตีเป็นคนสุดท้าย (Last Attacker)</option>
              <option value="on_attack" ${skill.trigger === 'on_attack' ? 'selected' : ''}>เมื่อโจมตีทุกครั้ง (On Attack)</option>
              <option value="on_hit" ${skill.trigger === 'on_hit' ? 'selected' : ''}>เมื่อโดนโจมตี (On Hit)</option>
              <option value="on_dodge" ${skill.trigger === 'on_dodge' ? 'selected' : ''}>เมื่อหลบสำเร็จ (On Dodge)</option>
              <option value="on_turn_start" ${skill.trigger === 'on_turn_start' ? 'selected' : ''}>ต้นเทิร์น (On Turn Start)</option>
            </optgroup>
            <optgroup label="❤️ เงื่อนไขพลังชีวิต (HP) &amp; ถูกน็อก (KO)">
              <option value="on_low_hp" ${skill.trigger === 'on_low_hp' ? 'selected' : ''}>เมื่อ HP ต่ำกว่าเกณฑ์ (On Low HP)</option>
              <option value="on_ko" ${skill.trigger === 'on_ko' ? 'selected' : ''}>เมื่อ HP หมด / ถูกน็อก (On HP = 0 / KO)</option>
            </optgroup>
            <option value="none" ${skill.trigger === 'none' ? 'selected' : ''}>ปิดใช้งาน (None)</option>
          </select>
        </div>
      </div>

      ${isNamedAlly ? `
      <div class="bg-violet-950/35 border border-violet-500/40 rounded-lg p-2.5 flex flex-col sm:flex-row sm:items-center gap-2.5">
        <div class="text-xs font-semibold text-violet-200 shrink-0">${skill.trigger === 'on_ally_name_in_team' ? '🤝 ชื่อตัวละครที่มีในทีม:' : '💔 ชื่อตัวละครในทีมที่ตาย:'}</div>
        <input type="text" value="${escapeAttr(skill.target_char_name || '')}" placeholder="พิมพ์ชื่อตัวละคร หรือ ID เช่น Vegeta, Krillin, char_002" oninput="updateSkillProp(${idx}, 'target_char_name', this.value, { autoDesc: true })" class="flex-1 bg-slate-900 border border-violet-500/50 rounded-lg px-3 py-1.5 text-xs text-white placeholder-slate-500 outline-none focus:border-violet-300" />
      </div>` : ''}

      <div class="grid grid-cols-1 sm:grid-cols-5 gap-2.5">
        <div>
          <label class="block text-[11px] text-slate-400 mb-1">ประเภทเอฟเฟกต์หลัก</label>
          <select onchange="updateSkillProp(${idx}, 'effect_type', this.value, { autoDesc: true, rerender: true })" class="w-full bg-slate-800 border border-slate-700 rounded-lg px-2 py-1.5 text-xs text-emerald-300 font-semibold">
            <option value="buff_stats" ${skill.effect_type === 'buff_stats' ? 'selected' : ''}>บัฟค่าพลัง ATK% / Crit%</option>
            <option value="dodge_rate_boost" ${skill.effect_type === 'dodge_rate_boost' ? 'selected' : ''}>เพิ่มอัตราการหลบหลีก</option>
            <option value="enemy_hp_pct_dmg" ${skill.effect_type === 'enemy_hp_pct_dmg' ? 'selected' : ''}>ลดเลือดศัตรู % ของ Max HP</option>
            <option value="transform_character" ${skill.effect_type === 'transform_character' ? 'selected' : ''}>เปลี่ยนตัวละคร / แปลงร่าง</option>
            <option value="ki_and_crit" ${skill.effect_type === 'ki_and_crit' ? 'selected' : ''}>เพิ่ม Ki &amp; Crit DMG</option>
            <option value="counter_ki" ${skill.effect_type === 'counter_ki' ? 'selected' : ''}>ได้ Ki &amp; ลดดาเมจที่โดน%</option>
            <option value="evade_boost" ${skill.effect_type === 'evade_boost' ? 'selected' : ''}>หลบแล้วเพิ่ม Crit%</option>
            <option value="regen_ki_hp" ${skill.effect_type === 'regen_ki_hp' ? 'selected' : ''}>ฟื้นฟู HP% &amp; Ki</option>
          <option value="move_effect" ${skill.effect_type === 'move_effect' ? 'selected' : ''}>เอฟเฟกต์แบบท่าไม้ตายใหญ่</option>
<option value="name_bonus" ${skill.effect_type === 'name_bonus' ? 'selected' : ''}>ตีศัตรูตามชื่อแรงขึ้น</option>
<option value="lifesteal" ${skill.effect_type === 'lifesteal' ? 'selected' : ''}>ดูดเลือด</option>
<option value="tag_swap" ${skill.effect_type === 'tag_swap' ? 'selected' : ''}>ปุ่มสลับตัวละคร</option>
</select>
${window.extPanel(idx, skill)}
        </div>
        <div>
          <label class="block text-[11px] text-emerald-300 mb-1">ฟื้นฟู HP (% Max HP)</label>
          <input type="number" min="0" max="100" step="0.5" value="${skill.heal_hp_pct ?? 0}" oninput="updateSkillProp(${idx}, 'heal_hp_pct', clampNum(this.value, 0, 100, 0), { isNumber: true, autoDesc: true })" class="w-full bg-slate-800 border border-emerald-700/60 rounded-lg px-2.5 py-1.5 text-xs text-emerald-200 font-semibold" />
        </div>
        <div>
          <label class="block text-[11px] text-slate-400 mb-1">รอผ่านไปกี่เทิร์น (Delay Turns)</label>
          <input type="number" min="0" max="20" step="1" value="${skill.delay_turns ?? 0}" oninput="updateSkillProp(${idx}, 'delay_turns', clampNum(this.value, 0, 20, 0), { isNumber: true, autoDesc: true })" class="w-full bg-slate-800 border border-slate-700 rounded-lg px-2.5 py-1.5 text-xs text-white" />
        </div>
        <div>
          <label class="block text-[11px] text-amber-300 mb-1">เทิร์นสิ้นสุดเอ็ฟเฟ็ค (0=ถาวร)</label>
          <input type="number" min="0" max="50" step="1" value="${skill.effect_duration_turns ?? 0}" oninput="updateSkillProp(${idx}, 'effect_duration_turns', clampNum(this.value, 0, 50, 0), { isNumber: true, autoDesc: true })" class="w-full bg-slate-800 border border-amber-700/60 rounded-lg px-2.5 py-1.5 text-xs text-amber-200 font-semibold" />
        </div>
        <div>
          <label class="block text-[11px] text-slate-400 mb-1">เงื่อนไข HP ≤ (%)</label>
          <input type="number" min="0" max="100" step="5" value="${skill.hp_threshold_pct ?? 40}" oninput="updateSkillProp(${idx}, 'hp_threshold_pct', clampNum(this.value, 0, 100, 40), { isNumber: true, autoDesc: true })" class="w-full bg-slate-800 border border-slate-700 rounded-lg px-2.5 py-1.5 text-xs text-white" />
        </div>
      </div>

      <div class="grid grid-cols-2 sm:grid-cols-4 gap-2.5">
        <div>
          <label class="block text-[11px] text-slate-400 mb-1">${getEffectValueLabel(skill.effect_type)}</label>
          <input type="number" min="0" max="500" step="1" value="${skill.value_pct ?? 0}" oninput="updateSkillProp(${idx}, 'value_pct', clampNum(this.value, 0, 500, 0), { isNumber: true, autoDesc: true })" class="w-full bg-slate-800 border border-slate-700 rounded-lg px-2.5 py-1.5 text-xs text-white" />
        </div>
        <div>
          <label class="block text-[11px] text-slate-400 mb-1">ลดเลือดฝั่งตรงข้าม (%)</label>
          <input type="number" min="0" max="100" step="1" value="${skill.enemy_hp_dmg_pct ?? 0}" oninput="updateSkillProp(${idx}, 'enemy_hp_dmg_pct', clampNum(this.value, 0, 100, 0), { isNumber: true, autoDesc: true })" class="w-full bg-slate-800 border border-slate-700 rounded-lg px-2.5 py-1.5 text-xs text-rose-300 font-semibold" />
        </div>
        <div>
          <label class="block text-[11px] text-slate-400 mb-1">เป้าหมายลดเลือด</label>
          <select onchange="updateSkillProp(${idx}, 'enemy_target', this.value, { autoDesc: true })" class="w-full bg-slate-800 border border-slate-700 rounded-lg px-2 py-1.5 text-xs text-white">
            <option value="all_enemies" ${skill.enemy_target === 'all_enemies' ? 'selected' : ''}>ศัตรูทั้งหมด</option>
            <option value="single_enemy" ${skill.enemy_target === 'single_enemy' ? 'selected' : ''}>เป้าหมายเดียว</option>
          </select>
        </div>
        <div>
          <label class="block text-[11px] text-slate-400 mb-1">เปลี่ยนร่างเป็นรหัส</label>
          <input type="text" value="${escapeAttr(skill.transform_to_id || '')}" placeholder="เช่น char_002" oninput="updateSkillProp(${idx}, 'transform_to_id', this.value, { autoDesc: true })" class="w-full bg-slate-800 border border-slate-700 rounded-lg px-2.5 py-1.5 text-xs text-cyan-300 font-mono" />
        </div>
        <div>
          <label class="block text-[11px] text-slate-400 mb-1">โบนัส Crit Rate (%)</label>
          <input type="number" min="0" max="100" step="1" value="${skill.crit_bonus_pct ?? 0}" oninput="updateSkillProp(${idx}, 'crit_bonus_pct', clampNum(this.value, 0, 100, 0), { isNumber: true, autoDesc: true })" class="w-full bg-slate-800 border border-slate-700 rounded-lg px-2.5 py-1.5 text-xs text-white" />
        </div>
        <div>
          <label class="block text-[11px] text-slate-400 mb-1">โบนัส Crit DMG (+x)</label>
          <input type="number" min="0" max="10" step="0.1" value="${skill.crit_dmg_bonus ?? 0}" oninput="updateSkillProp(${idx}, 'crit_dmg_bonus', clampNum(this.value, 0, 10, 0), { isNumber: true, autoDesc: true })" class="w-full bg-slate-800 border border-slate-700 rounded-lg px-2.5 py-1.5 text-xs text-white" />
        </div>
        <div>
          <label class="block text-[11px] text-slate-400 mb-1">ฟื้นฟู Ki (+หน่วย)</label>
          <input type="number" min="0" max="500" step="1" value="${skill.ki_gain ?? 0}" oninput="updateSkillProp(${idx}, 'ki_gain', clampNum(this.value, 0, 500, 0), { isNumber: true, autoDesc: true })" class="w-full bg-slate-800 border border-slate-700 rounded-lg px-2.5 py-1.5 text-xs text-white" />
        </div>
        <div>
          <label class="block text-[11px] text-slate-400 mb-1">จำกัดครั้ง/สู้ (0=ไม่จำกัด)</label>
          <input type="number" min="0" max="99" step="1" value="${skill.max_triggers ?? 0}" oninput="updateSkillProp(${idx}, 'max_triggers', clampNum(this.value, 0, 99, 0), { isNumber: true, autoDesc: true })" class="w-full bg-slate-800 border border-slate-700 rounded-lg px-2.5 py-1.5 text-xs text-white" />
        </div>
      </div>

      <div class="grid grid-cols-1 sm:grid-cols-12 gap-2.5 pt-2 border-t border-slate-800/80 items-end">
        <div class="sm:col-span-4">
          <label class="flex items-center gap-2 text-xs text-indigo-300 font-semibold cursor-pointer pb-1.5">
            <input type="checkbox" ${cut.enabled ? 'checked' : ''} onchange="updateSkillProp(${idx}, 'cutscene.enabled', this.checked, { autoDesc: true })" class="w-4 h-4 accent-indigo-400" />
            🎬 ขึ้นแบนเนอร์สกิลพิเศษนี้
          </label>
        </div>
        <div class="sm:col-span-4">
          <label class="block text-[11px] text-slate-400 mb-1">รูปแบนเนอร์สกิลพิเศษนี้</label>
          <select onchange="updateSkillProp(${idx}, 'cutscene.image_source', this.value)" class="w-full bg-slate-800 border border-slate-700 rounded-lg px-2 py-1.5 text-xs text-white">
            <option value="special_custom" ${cut.image_source === 'special_custom' ? 'selected' : ''}>รูปแบนเนอร์สกิลพิเศษ (special_custom)</option>
            <option value="portrait" ${cut.image_source === 'portrait' ? 'selected' : ''}>รูปหน้าตัวละคร (portrait)</option>
          </select>
        </div>
        <div class="sm:col-span-4">
          <label class="block text-[11px] text-slate-400 mb-1">ข้อความบนแบนเนอร์สกิล</label>
          <input type="text" value="${escapeAttr(cut.banner_text || '')}" placeholder="เช่น FINAL EXPLOSION!" oninput="updateSkillProp(${idx}, 'cutscene.banner_text', this.value)" class="w-full bg-slate-800 border border-slate-700 rounded-lg px-2.5 py-1.5 text-xs text-white" />
        </div>
      </div>

      <div class="grid grid-cols-1 sm:grid-cols-12 gap-2.5 pt-2 border-t border-slate-800/60 items-end bg-emerald-950/15 rounded-lg p-2.5">
        <div class="sm:col-span-5">
          <label class="flex items-center gap-2 text-xs text-emerald-300 font-semibold cursor-pointer pb-1">
            <input type="checkbox" ${postCfg.enabled ? 'checked' : ''} onchange="updateSkillProp(${idx}, 'post_banner.enabled', this.checked, { autoDesc: true })" class="w-4 h-4 accent-emerald-400" />
            🎞️ โชว์ภาพต่อหลังแบนเนอร์ในสกิลนี้
          </label>
        </div>
        <div class="sm:col-span-7">
          <label class="block text-[11px] text-slate-400 mb-1">เลือกภาพต่อสำหรับสกิลนี้ (หรือเลือก "ไม่โชว์ภาพต่อในสกิลนี้")</label>
          <select onchange="updateSkillProp(${idx}, 'post_banner.source', this.value, { autoDesc: true })" class="w-full bg-slate-800 border border-slate-700 rounded-lg px-2.5 py-1.5 text-xs text-emerald-200 font-semibold">
            <option value="none" ${postCfg.source === 'none' ? 'selected' : ''}>🚫 ไม่โชว์ภาพต่อในสกิลนี้</option>
            <option value="inherit_global" ${postCfg.source === 'inherit_global' ? 'selected' : ''}>🔄 ใช้ตามหมวด 2 (ค่าเริ่มต้นของตัวละคร)</option>
            <option value="post_gallery" ${postCfg.source === 'post_gallery' ? 'selected' : ''}>🖼️ ชุดภาพต่อท้ายที่อัปโหลด (post_gallery)</option>
            <option value="anim_super_atk" ${postCfg.source === 'anim_super_atk' ? 'selected' : ''}>🔥 เฟรมท่าไม้ตาย (anim_super_atk)</option>
            <option value="anim_normal_atk" ${postCfg.source === 'anim_normal_atk' ? 'selected' : ''}>👊 เฟรมท่าตีธรรมดา (anim_normal_atk)</option>
          </select>
        </div>
      </div>

      <div>
        <label class="block text-[11px] text-slate-400 mb-1">คำอธิบายสกิลที่แสดงในเกม</label>
        <input id="skillDescInput_${idx}" type="text" value="${escapeAttr(skill.description || '')}" oninput="updateSkillProp(${idx}, 'description', this.value)" class="w-full bg-slate-800 border border-slate-700 rounded-lg px-3 py-1.5 text-xs text-white" />
      </div>
    `;
    container.appendChild(card);
  });
}

function addSpecialSkill() {
  state.specialSkills.push(createDefaultSkill(state.specialSkills.length));
  renderSpecialSkillsList();
  syncAllValidationAndPreview();
}

function removeSpecialSkill(index) {
  if (state.specialSkills.length <= 1) return;
  state.specialSkills.splice(index, 1);
  renderSpecialSkillsList();
  syncAllValidationAndPreview();
}

function applySkillPresetToIndex(index, presetKey) {
  const preset = SKILL_PRESETS[presetKey];
  if (!preset || !state.specialSkills[index]) return;
  const updated = {
    ...preset,
    cutscene: {
      enabled: !!preset.cutscene_enabled,
      image_source: preset.cutscene_image || 'special_custom',
      banner_text: preset.cutscene_text || '',
      post_banner: {
        enabled: !!preset.post_banner_enabled,
        source: preset.post_banner_source || (preset.post_banner_enabled ? 'inherit_global' : 'none')
      }
    }
  };
  updated.description = buildSkillDescriptionText(updated);
  state.specialSkills[index] = updated;
  renderSpecialSkillsList();
  syncAllValidationAndPreview();
}

function getSkillsPayload(charId = null) {
  const id = sanitizeCharacterId(charId || document.getElementById('charId').value, 'char_001');
  const rawDefaultSpec = document.getElementById('defaultSpecialBannerSource')?.value || 'special_custom';
  const defaultSpecSource = VALID_SPECIAL_BANNER_SOURCES.includes(rawDefaultSpec) ? rawDefaultSpec : 'special_custom';

  const specialList = state.cutsceneSpecialFiles.length > 0
    ? state.cutsceneSpecialFiles.map((_, idx) => `assets/characters/${id}/special_cutscene/${String(idx + 1).padStart(2, '0')}.png`)
    : [...state.cutsceneSpecialPaths];

  const postList = state.cutsceneAfterFiles.length > 0
    ? state.cutsceneAfterFiles.map((_, idx) => `assets/characters/${id}/cutscene_after/${String(idx + 1).padStart(2, '0')}.png`)
    : [...state.cutsceneAfterPaths];

  return state.specialSkills.map((s, idx) => {
    const trigger = VALID_TRIGGERS.includes(s.trigger) ? s.trigger : 'none';
    const effectType = VALID_EFFECT_TYPES.includes(s.effect_type) ? s.effect_type : 'buff_stats';
    const rawSrc = s.cutscene?.image_source || defaultSpecSource;
    const imageSource = VALID_SPECIAL_BANNER_SOURCES.includes(rawSrc) ? rawSrc : defaultSpecSource;
    const postCfg = s.cutscene?.post_banner || {};
    const validPostSrc = VALID_POST_SOURCES.includes(postCfg.source) ? postCfg.source : 'none';
    const postEnabled = !!(s.cutscene?.enabled && postCfg.enabled && validPostSrc !== 'none');
    const targetCharName = NAMED_ALLY_TRIGGERS.includes(trigger) ? String(s.target_char_name || '').trim() : '';

    const normalizedSkill = {
      name: String(s.name || '').trim() || `Special Skill #${idx + 1}`,
      type: s.type === 'active' ? 'active' : 'passive',
      trigger,
      ...(targetCharName ? { target_char_name: targetCharName } : {}),
      effect_type: effectType,
      ext: s.ext || {},
      delay_turns: Math.round(clampNum(s.delay_turns, 0, 20, 0)),
      effect_duration_turns: Math.round(clampNum(s.effect_duration_turns, 0, 50, 0)),
      hp_threshold_pct: Math.round(clampNum(s.hp_threshold_pct, 0, 100, 0)),
      heal_hp_pct: clampNum(s.heal_hp_pct, 0, 100, 0),
      value_pct: clampNum(s.value_pct, 0, 500, 0),
      enemy_hp_dmg_pct: clampNum(s.enemy_hp_dmg_pct, 0, 100, 0),
      enemy_target: s.enemy_target === 'single_enemy' ? 'single_enemy' : 'all_enemies',
      transform_to_id: sanitizeCharacterId(s.transform_to_id || '', ''),
      crit_bonus_pct: clampNum(s.crit_bonus_pct, 0, 100, 0),
      crit_dmg_bonus: clampNum(s.crit_dmg_bonus, 0, 10, 0),
      ki_gain: Math.round(clampNum(s.ki_gain, 0, 500, 0)),
      max_triggers: Math.round(clampNum(s.max_triggers, 0, 99, 0)),
      cutscene: {
        enabled: !!s.cutscene?.enabled,
        image_source: imageSource,
        custom_images: specialList,
        banner_text: String(s.cutscene?.banner_text || '').trim(),
        post_banner: { enabled: postEnabled, source: postEnabled ? validPostSrc : 'none', images: postEnabled ? postList : [] }
      },
      description: ''
    };
    normalizedSkill.description = String(s.description || '').trim() || buildSkillDescriptionText(normalizedSkill);
    return normalizedSkill;
  });
}

function validateCharacterSetup(charObj) {
  const errors = [];
  const warnings = [];
  const rawIdInput = document.getElementById('charId').value.trim();
  if (!rawIdInput) errors.push('ยังไม่ได้กรอกรหัสตัวละคร (ID)');
  else if (rawIdInput !== charObj.id) warnings.push(`รหัส ID "${rawIdInput}" ถูกปรับเป็น "${charObj.id}" เพื่อให้ปลอดภัยกับชื่อโฟลเดอร์และพาธไฟล์`);

  if (!charObj.name || charObj.name === 'Unnamed') errors.push('ยังไม่ได้กรอกชื่อตัวละคร');
  if (charObj.base_stats.hp <= 0) errors.push('HP พื้นฐานต้องมากกว่า 0');
  if (charObj.base_stats.atk <= 0) errors.push('ATK พื้นฐานต้องมากกว่า 0');
  if (charObj.base_stats.crit_dmg_mult < 1) warnings.push('Crit DMG น้อยกว่า 1.0x อาจทำให้คริติคอลสร้างดาเมจน้อยกว่าตีปกติ');
  if ((charObj.animations?.idle?.frames?.length || 0) === 0) warnings.push('ยังไม่มีเฟรมภาพท่ายืน (idle) — ในเกมอาจไม่แสดงตัวละครตอนยืน');
  if ((charObj.animations?.normal_atk?.frames?.length || 0) === 0) warnings.push('ยังไม่มีเฟรมภาพท่าตีธรรมดา (normal_atk)');

  ['super', 'ultra_super'].forEach((tierKey) => {
    const eff = charObj.attacks?.[tierKey]?.action_effect;
    if (eff && eff.mode !== 'damage' && eff.turns <= 0) {
      warnings.push(`ท่า ${tierKey} เลือกโหมด "${eff.mode}" แต่จำนวนเทิร์นน้อยกว่าหรือเท่ากับ 0`);
    }
  });

  (charObj.special_skills || []).forEach((sk, i) => {
    if (sk.trigger === 'none') warnings.push(`สกิลที่ ${i + 1} ("${sk.name}") ตั้ง Trigger เป็น "ปิดใช้งาน (None)" จะไม่ทำงานในเกม`);
    if (NAMED_ALLY_TRIGGERS.includes(sk.trigger) && !String(sk.target_char_name || '').trim()) errors.push(`สกิลที่ ${i + 1} ("${sk.name}") ใช้เงื่อนไขชื่อตัวละคร แต่ยังไม่ได้ระบุชื่อหรือ ID ตัวละครเป้าหมาย`);
    if (sk.effect_type === 'transform_character' && !sk.transform_to_id) errors.push(`สกิลที่ ${i + 1} ("${sk.name}") เลือกเปลี่ยนร่าง แต่ยังไม่ได้กรอกรหัสตัวละครเป้าหมาย (transform_to_id)`);
    if (sk.cutscene?.enabled && sk.cutscene.image_source === 'special_custom' && !sk.cutscene.custom_images?.length) warnings.push(`สกิลที่ ${i + 1} ("${sk.name}") เปิดแบนเนอร์แบบ special_custom แต่ยังไม่มีรูปใน special_cutscene`);
    if (sk.cutscene?.post_banner?.enabled && sk.cutscene.post_banner.source === 'post_gallery' && !sk.cutscene.post_banner.images?.length) warnings.push(`สกิลที่ ${i + 1} ("${sk.name}") เปิดภาพต่อแบบ post_gallery แต่ยังไม่มีรูปใน cutscene_after`);
  });

  return { errors, warnings };
}

function renderValidationBanner({ errors, warnings }) {
  const box = document.getElementById('validationAlertBox');
  if (!box) return;
  if (!errors.length && !warnings.length) {
    box.className = 'rounded-xl border border-emerald-500/40 bg-emerald-950/25 p-3.5 text-xs text-emerald-200 flex items-center gap-2';
    box.innerHTML = '<span>✅</span><span><strong>ค่าตัวละครและสกิลพร้อมใช้งานในเกม:</strong> ข้อมูลครบถ้วนและถูกต้องตามโครงสร้างฐานข้อมูล</span>';
    return;
  }
  const lines = [
    ...errors.map(e => `<div class="text-rose-200 font-semibold">❌ ต้องแก้ไข: ${escapeHtml(e)}</div>`),
    ...warnings.map(w => `<div class="text-amber-200">⚠️ คำแนะนำ: ${escapeHtml(w)}</div>`)
  ];
  box.className = errors.length > 0 ? 'rounded-xl border border-rose-500/50 bg-rose-950/30 p-3.5 text-xs space-y-1' : 'rounded-xl border border-amber-500/40 bg-amber-950/25 p-3.5 text-xs space-y-1';
  box.innerHTML = lines.join('');
}

function getUltraBannerImageUrls() {
  const ultraAnim = state.animations.ultra_super;
  const rawMode = document.getElementById('cutsceneImageSource').value;
  const sourceMode = VALID_ULTRA_BANNER_SOURCES.includes(rawMode) ? rawMode : 'ultra_banner_gallery';
  const lastFrame = () => ultraAnim.files.length ? [ultraAnim.files.at(-1).url] : (ultraAnim.framePaths?.length ? [ultraAnim.framePaths.at(-1)] : []);
  const gallery = () => state.ultraBannerFiles.length ? state.ultraBannerFiles.map(x => x.url) : [...state.ultraBannerPaths];
  const portrait = () => state.portrait ? [state.portrait.url] : (state.portraitPath ? [state.portraitPath] : []);
  const order = sourceMode === 'last_frame' ? [lastFrame, gallery, portrait] : sourceMode === 'portrait' ? [portrait, lastFrame, gallery] : [gallery, lastFrame, portrait];
  for (const fn of order) { const r = fn(); if (r.length) return r; }
  return [];
}

function getSpecialSkillBannerUrls(skillObj) {
  const rawDefault = document.getElementById('defaultSpecialBannerSource').value;
  const defaultMode = VALID_SPECIAL_BANNER_SOURCES.includes(rawDefault) ? rawDefault : 'special_custom';
  const rawMode = skillObj?.cutscene?.image_source || defaultMode;
  const mode = VALID_SPECIAL_BANNER_SOURCES.includes(rawMode) ? rawMode : defaultMode;
  const special = () => state.cutsceneSpecialFiles.length ? state.cutsceneSpecialFiles.map(x => x.url) : [...state.cutsceneSpecialPaths];
  const portrait = () => state.portrait ? [state.portrait.url] : (state.portraitPath ? [state.portraitPath] : []);
  const idleFrame = () => state.animations.idle.files.length ? [state.animations.idle.files[0].url] : (state.animations.idle.framePaths?.length ? [state.animations.idle.framePaths[0]] : []);
  const order = mode === 'portrait' ? [portrait, special, idleFrame] : [special, portrait, idleFrame];
  for (const fn of order) { const r = fn(); if (r.length) return r; }
  return [];
}

function getPostCutsceneImageUrls(skillObj = null) {
  let effectiveEnabled = document.getElementById('postCutsceneEnabled').checked;
  let srcMode = document.getElementById('postCutsceneSource').value;
  if (skillObj?.cutscene?.post_banner) {
    const sp = skillObj.cutscene.post_banner;
    if (sp.source === 'none' || sp.enabled === false) return [];
    effectiveEnabled = true;
    if (sp.source && sp.source !== 'inherit_global') srcMode = sp.source;
  }
  if (!effectiveEnabled) return [];
  if (srcMode === 'anim_super_atk') {
    const a = state.animations.super_atk;
    if (a.files.length) return a.files.map(x => x.url);
    if (a.framePaths.length) return [...a.framePaths];
  }
  if (srcMode === 'anim_normal_atk') {
    const a = state.animations.normal_atk;
    if (a.files.length) return a.files.map(x => x.url);
    if (a.framePaths.length) return [...a.framePaths];
  }
  if (state.cutsceneAfterFiles.length) return state.cutsceneAfterFiles.map(x => x.url);
  return [...state.cutsceneAfterPaths];
}

function clearAllCutsceneTimers() {
  [state.timer, state.bannerCycleTimer, state.postCycleTimer].forEach(clearInterval);
  [state.cutsceneTimeout, state.postTimeout].forEach(clearTimeout);
  document.getElementById('cutsceneOverlay').classList.add('hidden');
  document.getElementById('postCutsceneOverlay').classList.add('hidden');
}

function playPostBannerSequence(onFinishedCallback, skillObj = null) {
  const postUrls = getPostCutsceneImageUrls(skillObj);
  const postDuration = clampNum(document.getElementById('postCutsceneDuration').value, 300, 60000, 1200);
  const caption = document.getElementById('postCutsceneCaption').value.trim();
  if (!postUrls.length) {
    if (typeof onFinishedCallback === 'function') onFinishedCallback();
    return;
  }
  const postOverlay = document.getElementById('postCutsceneOverlay');
  const postImg = document.getElementById('postCutsceneImg');
  postImg.style.setProperty('--post-duration', `${postDuration}ms`);
  postImg.className = 'post-cutscene-anim max-h-44 max-w-full object-contain pixelated drop-shadow-[0_0_20px_rgba(16,185,129,0.35)]';
  document.getElementById('postCutsceneCaptionEl').textContent = caption || `ภาพต่อเนื่องหลังแบนเนอร์สกิลพิเศษ (${postUrls.length} ภาพ)`;

  let idx = 0;
  postImg.src = postUrls[0];
  postOverlay.classList.remove('hidden');
  document.getElementById('previewStatus').textContent = `แสดงภาพต่อหลังแบนเนอร์สกิล (1/${postUrls.length})...`;

  if (postUrls.length > 1) {
    const stepMs = Math.max(120, Math.floor(postDuration / postUrls.length));
    state.postCycleTimer = setInterval(() => {
      idx = (idx + 1) % postUrls.length;
      postImg.src = postUrls[idx];
      document.getElementById('previewStatus').textContent = `แสดงภาพต่อหลังแบนเนอร์สกิล (${idx + 1}/${postUrls.length})...`;
    }, stepMs);
  }
  state.postTimeout = setTimeout(() => {
    clearInterval(state.postCycleTimer);
    postOverlay.classList.add('hidden');
    if (typeof onFinishedCallback === 'function') onFinishedCallback();
  }, postDuration);
}

function playBannerAndFollowUp({ badgeText, bannerTitle, bannerUrls, durationMs, includePostBanner = false, skillObj = null, afterAction }) {
  clearAllCutsceneTimers();
  const overlay = document.getElementById('cutsceneOverlay');
  const rarityCfg = RARITY_CONFIG[document.getElementById('charRarity').value] || RARITY_CONFIG.Legendary;
  const bar = document.getElementById('cutsceneBar');
  const cutImg = document.getElementById('cutsceneImg');
  const tag = document.getElementById('cutsceneRarityTag');
  const textEl = document.getElementById('cutsceneText');

  bar.style.setProperty('--cut-duration', `${durationMs}ms`);
  cutImg.style.setProperty('--cut-duration', `${durationMs}ms`);
  bar.className = `cutscene-bar-anim speed-lines relative w-full h-36 flex items-center justify-between px-6 border-y-2 overflow-hidden ${rarityCfg.cutsceneBarBg}`;
  cutImg.className = 'cutscene-char-anim z-10 h-32 max-w-[48%] object-contain pixelated drop-shadow-[0_0_16px_rgba(255,255,255,0.35)]';
  tag.className = `text-[11px] font-bold uppercase tracking-widest px-2 py-0.5 rounded w-fit mb-1 ${rarityCfg.badgeBg}`;
  tag.textContent = badgeText;
  document.getElementById('cutsceneCharLabel').textContent = (document.getElementById('charName').value.trim() || 'CHARACTER').toUpperCase();
  textEl.className = `text-xl sm:text-2xl font-black tracking-wide drop-shadow ${rarityCfg.textClass}`;
  textEl.textContent = bannerTitle;

  let bIdx = 0;
  if (bannerUrls.length > 0) { cutImg.src = bannerUrls[0]; cutImg.classList.remove('hidden'); }
  else { cutImg.classList.add('hidden'); }

  overlay.classList.remove('hidden');
  document.getElementById('previewStatus').textContent = `[${badgeText}] (${bannerUrls.length || 0} รูป, ${(durationMs / 1000).toFixed(1)} วิ)...`;

  if (bannerUrls.length > 1) {
    const cycleMs = Math.max(150, Math.floor(durationMs / bannerUrls.length));
    state.bannerCycleTimer = setInterval(() => {
      bIdx = (bIdx + 1) % bannerUrls.length;
      cutImg.src = bannerUrls[bIdx];
      document.getElementById('previewStatus').textContent = `[${badgeText}] รูปที่ ${bIdx + 1}/${bannerUrls.length}...`;
    }, cycleMs);
  }
  state.cutsceneTimeout = setTimeout(() => {
    clearInterval(state.bannerCycleTimer);
    overlay.classList.add('hidden');
    if (includePostBanner) playPostBannerSequence(afterAction, skillObj);
    else if (typeof afterAction === 'function') afterAction();
  }, durationMs);
}

function playSpecialCutscenePreview(skillIndex = 0) {
  const skillObj = state.specialSkills[skillIndex] || state.specialSkills[0] || {};
  const durationMs = clampNum(document.getElementById('specialCutsceneDuration').value, 500, 60000, 1800);
  const bannerTitle = ((skillObj.cutscene && skillObj.cutscene.banner_text) || skillObj.name || `SPECIAL SKILL #${skillIndex + 1}`).toUpperCase();
  const postUrls = getPostCutsceneImageUrls(skillObj);
  playBannerAndFollowUp({
    badgeText: `SPECIAL SKILL #${skillIndex + 1}`,
    bannerTitle,
    bannerUrls: getSpecialSkillBannerUrls(skillObj),
    durationMs,
    includePostBanner: postUrls.length > 0,
    skillObj,
    afterAction: () => {
      startFrameLoop('idle');
      if (!postUrls.length) document.getElementById('previewStatus').textContent = `จบแบนเนอร์สกิล #${skillIndex + 1} (ไม่ได้เปิดแสดงภาพต่อในสกิลนี้)`;
    }
  });
}

function simulateKoTriggerPreview() {
  const charObj = buildCharacterObject();
  const koSkills = (charObj.special_skills || []).filter(s => s && s.trigger === 'on_ko');
  const box = document.getElementById('skillSimResult');
  const koFighter = { name: charObj.name, maxHp: charObj.base_stats.hp, currentHp: 0, ki: 0, tempAtkMult: 1, tempCritRate: 0, tempCritDmg: 0, tempDodgeRate: 0, activeSkillEffects: [], special_skills: charObj.special_skills };
  const simEnemies = [{ name: 'Enemy 1', maxHp: 10000, currentHp: 10000 }, { name: 'Enemy 2', maxHp: 10000, currentHp: 10000 }];

  let triggeredSkillWithCutscene = null;
  const logs = applySpecialSkill('on_ko', koFighter, {
    turnNumber: 1, enemyCount: 2, allyAliveCount: 0, enemies: simEnemies,
    onTriggerCutscene: (sk) => { if (!triggeredSkillWithCutscene) triggeredSkillWithCutscene = sk; }
  });

  if (!koSkills.length) {
    document.getElementById('previewStatus').textContent = `💀 ${charObj.name} ถูก KO (ไม่มีสกิลเงื่อนไข on_ko)`;
    box.innerHTML = `<div class="text-rose-300">💀 ${escapeHtml(charObj.name)} HP เหลือ 0 (KO) แต่ยังไม่มีสกิลที่ตั้ง Trigger เป็น <code class="text-amber-300">on_ko</code></div>`;
    return;
  }
  box.innerHTML = logs.length ? logs.map(r => `<div class="text-rose-300">💀 <strong>[${escapeHtml(r.skillName)}]</strong> ${escapeHtml(r.summary)}</div>`).join('') : '<div class="text-amber-300">⚠️ มีสกิล on_ko แต่ไม่ทำงาน (อาจครบจำนวนครั้งสูงสุดแล้ว)</div>';

  if (triggeredSkillWithCutscene) {
    const idx = state.specialSkills.findIndex(s => s.name === triggeredSkillWithCutscene.name);
    playSpecialCutscenePreview(idx >= 0 ? idx : 0);
  } else {
    document.getElementById('previewStatus').textContent = `💀 ทริกเกอร์ KO ทำงานสำหรับ ${charObj.name}`;
  }
}

function runSkillSimulation() {
  const charObj = buildCharacterObject();
  const activeSkills = (charObj.special_skills || []).filter(s => s && s.trigger !== 'none');
  const box = document.getElementById('skillSimResult');
  if (!activeSkills.length) {
    box.innerHTML = '<span class="text-amber-300">⚠️ สกิลพิเศษทั้งหมดถูกตั้งเป็น "ปิดใช้งาน (None)"</span>';
    return;
  }

  const maxHp = charObj.base_stats.hp;
  const simFighter = { maxHp, currentHp: Math.floor(maxHp * 0.3), ki: 20, tempAtkMult: 1, tempCritRate: 0, tempCritDmg: 0, tempDodgeRate: 0, activeSkillEffects: [], special_skills: activeSkills };
  const simEnemies = [{ name: 'Frieza', maxHp: 20000, currentHp: 20000 }, { name: 'Cell', maxHp: 18000, currentHp: 18000 }, { name: 'Majin Buu', maxHp: 22000, currentHp: 22000 }];
  const namedTargets = activeSkills.filter(s => NAMED_ALLY_TRIGGERS.includes(s.trigger) && s.target_char_name).map(s => s.target_char_name);
  const simAllies = [{ id: charObj.id, name: charObj.name }, ...namedTargets.map((n, idx) => ({ id: n, name: n, _simIdx: idx }))];
  const allLogs = [];

  ['super', 'ultra_super'].forEach((tierKey) => {
    const atk = charObj.attacks?.[tierKey];
    const eff = atk?.action_effect;
    if (eff && eff.mode !== 'damage') {
      allLogs.push(`<div class="text-amber-200">⚡ [ท่า ${tierKey}: ${escapeHtml(atk.name)}] โหมด <strong>${escapeHtml(eff.mode)}</strong> • ค่า ${eff.value} / เสริม ${eff.extra_value} • เป้าหมาย ${escapeHtml(eff.target)} • นาน ${eff.turns} เทิร์น${eff.note ? ` (${escapeHtml(eff.note)})` : ''}</div>`);
    }
  });

  for (let turn = 1; turn <= 5; turn++) {
    expireSkillEffectsOnTurn(simFighter, turn).forEach(ex => {
      allLogs.push(`<div class="text-amber-300">⌛ [เทิร์น ${turn} • ${escapeHtml(ex.skillName)}] ${escapeHtml(ex.summary)}</div>`);
    });
    const ctx = { turnNumber: turn, enemyCount: 3, allyAliveCount: 1, allyMembers: simAllies, attackOrder: 'first', enemies: simEnemies, incomingDamage: 3000 };
    const eventPool = turn === 1 ? ['on_turn_start', 'check_field_state', 'on_attack', 'on_super_attack', 'on_hit', 'on_dodge', 'on_low_hp'] : ['on_turn_start', 'on_attack'];
    eventPool.forEach(ev => {
      applySpecialSkill(ev, simFighter, ctx).forEach(r => {
        allLogs.push(r.pending
          ? `<div class="text-cyan-300">⏳ [เทิร์น ${turn} • ${escapeHtml(r.skillName)}] ${escapeHtml(r.summary)}</div>`
          : `<div class="text-emerald-300">✅ [เทิร์น ${turn} • ${escapeHtml(r.skillName)}] ${escapeHtml(r.summary)}</div>`);
      });
    });
    allLogs.push(`<div class="text-slate-400 pl-2">↳ สถานะท้ายเทิร์น ${turn}: ATK Mult = ${simFighter.tempAtkMult.toFixed(2)}x, Crit% = +${simFighter.tempCritRate}%, CritDMG = +${simFighter.tempCritDmg.toFixed(1)}x, Dodge% = +${simFighter.tempDodgeRate}%</div>`);
  }
  box.innerHTML = allLogs.length ? allLogs.join('') : '<div class="text-slate-400">ไม่มีสกิลใดเข้าเงื่อนไขในสถานการณ์จำลองนี้</div>';
}

function getAnimationFrameUrls(animKey) {
  const anim = state.animations[animKey];
  if (!anim) return [];
  if (anim.files?.length) return anim.files.map(f => f.url);
  return anim.framePaths?.length ? [...anim.framePaths] : [];
}

function startFrameLoop(animKey) {
  clearInterval(state.timer);
  state.currentAnim = animKey;
  state.frameIdx = 0;
  const anim = state.animations[animKey];
  const urls = getAnimationFrameUrls(animKey);
  const imgEl = document.getElementById('previewImg');
  const placeholder = document.getElementById('previewPlaceholder');
  const statusEl = document.getElementById('previewStatus');
  const counterEl = document.getElementById('frameCounter');

  if (!urls.length) {
    imgEl.classList.add('hidden');
    placeholder.classList.remove('hidden');
    placeholder.innerHTML = `ยังไม่มีเฟรมภาพสำหรับท่า <code class="text-amber-300">${escapeHtml(animKey)}</code>`;
    statusEl.textContent = `สถานะ: ไม่มีเฟรม (${animKey})`;
    counterEl.textContent = 'Frame: 0 / 0';
    return;
  }
  placeholder.classList.add('hidden');
  imgEl.classList.remove('hidden');
  const showFrame = (idx) => { imgEl.src = urls[idx]; counterEl.textContent = `Frame: ${idx + 1} / ${urls.length}`; };
  showFrame(0);
  const fps = clampNum(anim?.fps, 1, 60, 10);
  statusEl.textContent = `กำลังเล่น: ${anim?.label || animKey} (${fps} FPS)`;

  state.timer = setInterval(() => {
    state.frameIdx += 1;
    if (state.frameIdx >= urls.length) {
      if (anim?.loop) state.frameIdx = 0;
      else {
        clearInterval(state.timer);
        state.frameIdx = urls.length - 1;
        showFrame(state.frameIdx);
        statusEl.textContent = `จบแอนิเมชัน: ${anim?.label || animKey}`;
        return;
      }
    }
    showFrame(state.frameIdx);
  }, Math.max(40, Math.round(1000 / fps)));
}

function playPreview(animKey) {
  clearAllCutsceneTimers();
  if (animKey === 'ultra_super' && document.getElementById('cutsceneEnabled').checked) {
    playBannerAndFollowUp({
      badgeText: 'ULTRA SUPER BANNER',
      bannerTitle: (document.getElementById('ultraMoveName')?.value || document.getElementById('atkName_ultra_super')?.value || state.animations.ultra_super.atkName || 'ULTRA SUPER!').toUpperCase(),
      bannerUrls: getUltraBannerImageUrls(),
      durationMs: clampNum(document.getElementById('cutsceneDuration').value, 500, 60000, 2000),
      includePostBanner: false,
      afterAction: () => startFrameLoop('ultra_super')
    });
    return;
  }
  startFrameLoop(animKey);
}

function togglePixelMode() {
  const isPixel = document.getElementById('pixelMode').checked;
  ['previewImg', 'cutsceneImg', 'postCutsceneImg', 'portraitPreviewImg'].forEach(id => document.getElementById(id)?.classList.toggle('pixelated', isPixel));
}

function updateRarityUI() {
  const cfg = RARITY_CONFIG[document.getElementById('charRarity').value] || RARITY_CONFIG.Legendary;
  document.getElementById('bannerCharName').textContent = document.getElementById('charName').value.trim() || 'Character';
  document.getElementById('rarityMetaText').textContent = cfg.desc;
  document.getElementById('rarityHexDisplay').textContent = cfg.hex.toUpperCase();
  const badge = document.getElementById('rarityBadge');
  badge.textContent = cfg.label.toUpperCase();
  badge.className = `text-xs font-bold px-2 py-0.5 rounded uppercase tracking-wider ${cfg.badgeBg}`;
  document.getElementById('rarityBanner').className = `mt-4 p-3 rounded-lg border flex items-center justify-between transition-all ${cfg.bannerBg}`;
  document.getElementById('stageContainer').className = `relative w-full h-72 checkerboard rounded-xl border-2 flex items-center justify-center overflow-hidden transition-colors ${cfg.borderClass}`;
  document.getElementById('portraitPreviewBox').className = `w-12 h-12 rounded-lg border-2 bg-slate-900 flex items-center justify-center overflow-hidden ${cfg.borderClass}`;
  syncAllValidationAndPreview();
}

function handlePortraitUpload(event) {
  const file = event.target.files?.[0];
  if (!file) return;
  const url = URL.createObjectURL(file);
  state.portrait = { file, url };
  const img = document.getElementById('portraitPreviewImg');
  img.src = url;
  img.classList.remove('hidden');
  document.getElementById('portraitFallbackIcon').classList.add('hidden');
  syncAllValidationAndPreview();
}

// ===== อ่านเวลาจากรูปคัตซีนที่อัปโหลด (GIF / APNG) แล้วใส่ช่องเวลาให้อัตโนมัติ =====
function readAnimationMs(buf) {
  const v = new DataView(buf);
  let ms = 0;
  if (v.byteLength > 8 && v.getUint32(0) === 0x89504e47) {
    for (let o = 8; o + 8 <= v.byteLength; o += 12 + v.getUint32(o)) {
      if (v.getUint32(o + 4) === 0x6663544c) ms += (v.getUint16(o + 28) / (v.getUint16(o + 30) || 100)) * 1000; // fcTL
    }
  } else if (v.byteLength > 13 && v.getUint32(0) === 0x47494638) {
    // ไล่ตามโครงสร้างบล็อกของ GIF (ห้ามค้นไบต์ดิบ เพราะข้อมูลภาพอาจมีรูปแบบซ้ำกันโดยบังเอิญ)
    const byte = (i) => (i < v.byteLength ? v.getUint8(i) : 0);
    const tableSize = (flags) => (flags & 0x80 ? 3 << ((flags & 7) + 1) : 0);
    const skipSubBlocks = (i) => { while (byte(i)) i += byte(i) + 1; return i + 1; };
    let o = 13 + tableSize(byte(10));
    while (o < v.byteLength) {
      const type = byte(o);
      if (type === 0x21) {
        if (byte(o + 1) === 0xf9) {
          const delay = byte(o + 4) | (byte(o + 5) << 8);
          ms += (delay <= 1 ? 10 : delay) * 10; // เบราว์เซอร์เล่นค่า 0-1 เป็น 100ms
        }
        o = skipSubBlocks(o + 2);
      } else if (type === 0x2c) {
        o = skipSubBlocks(o + 10 + tableSize(byte(o + 9)) + 1);
      } else break;
    }
  }
  return Math.min(60000, Math.round(ms));
}

async function autoFillCutsceneDuration(bucket, files) {
  const inputId = { ultra_banner: 'cutsceneDuration', special: 'specialCutsceneDuration', after: 'postCutsceneDuration' }[bucket];
  const input = inputId && document.getElementById(inputId);
  if (!input) return;
  const list = await Promise.all(files.map(async (f) => readAnimationMs(await f.arrayBuffer())));
  const total = list.reduce((sum, ms) => sum + ms, 0); // หลายรูป = รวมเวลาทุกรูป
  if (total <= 0) return; // ภาพนิ่ง: คงเวลาเดิมไว้
  input.value = clampNum(total, Number(input.min || 300), 60000, total);
  onCutsceneTimingChanged();
}

function handleMultiCutsceneUpload(event, bucket) {
  const files = Array.from(event.target.files || []).sort((a, b) => a.name.localeCompare(b.name, undefined, { numeric: true }));
  if (!files.length) return;
  const items = files.map(file => ({ file, url: URL.createObjectURL(file) }));
  if (bucket === 'ultra_banner') state.ultraBannerFiles = items;
  else if (bucket === 'special') state.cutsceneSpecialFiles = items;
  else if (bucket === 'after') state.cutsceneAfterFiles = items;
  renderCutsceneThumbnails(bucket);
  syncAllValidationAndPreview();
  autoFillCutsceneDuration(bucket, files).catch((err) => console.warn('อ่านเวลาจากรูปไม่ได้:', err));
}

function renderCutsceneThumbnails(bucket) {
  const map = {
    ultra_banner: { elId: 'thumbs_cutscene_banner', files: state.ultraBannerFiles, paths: state.ultraBannerPaths },
    special: { elId: 'thumbs_cutscene_special', files: state.cutsceneSpecialFiles, paths: state.cutsceneSpecialPaths },
    after: { elId: 'thumbs_cutscene_after', files: state.cutsceneAfterFiles, paths: state.cutsceneAfterPaths }
  };
  const cfg = map[bucket];
  const el = cfg && document.getElementById(cfg.elId);
  if (!el) return;
  el.innerHTML = cfg.files.length
    ? cfg.files.map((f, i) => `<span class="text-[10px] px-2 py-0.5 rounded bg-slate-800 text-slate-200 border border-slate-700">#${i + 1} ${escapeHtml(f.file.name)}</span>`).join('')
    : cfg.paths.map((p, i) => `<span class="text-[10px] px-2 py-0.5 rounded bg-slate-800/80 text-cyan-200 border border-slate-700 font-mono">#${i + 1} ${escapeHtml(p.split('/').pop())}</span>`).join('');
}

function renderAnimSlots() {
  const container = document.getElementById('animSlotsContainer');
  if (!container) return;
  container.innerHTML = Object.entries(state.animations).map(([key, anim]) => {
    const hasAttackFields = ['normal_atk', 'super_atk', 'ultra_super'].includes(key);
    const frameCount = anim.files.length || anim.framePaths?.length || 0;
    return `
      <div class="border border-slate-800 bg-slate-950/60 rounded-lg p-3 space-y-2">
        <div class="flex flex-wrap items-center justify-between gap-2">
          <div class="font-medium text-xs text-amber-200">${escapeHtml(anim.label)} <span class="text-slate-400 font-normal">(${frameCount} เฟรม)</span></div>
          <input type="file" accept="image/png" multiple onchange="handleAnimFramesUpload('${key}', event)" class="text-[11px] text-slate-300 file:mr-2 file:py-1 file:px-2.5 file:rounded file:border-0 file:bg-slate-800 file:text-amber-300 hover:file:bg-slate-700 cursor-pointer" />
        </div>
        <div class="grid grid-cols-2 sm:grid-cols-5 gap-2 text-xs">
          <div><label class="block text-[10px] text-slate-400">FPS</label><input type="number" min="1" max="60" value="${anim.fps}" oninput="updateAnimMeta('${key}', 'fps', clampNum(this.value, 1, 60, 10))" class="w-full bg-slate-800 border border-slate-700 rounded px-2 py-1 text-xs text-white" /></div>
          <div class="flex items-end pb-1"><label class="flex items-center gap-1.5 text-[11px] text-slate-300 cursor-pointer"><input type="checkbox" ${anim.loop ? 'checked' : ''} onchange="updateAnimMeta('${key}', 'loop', this.checked)" class="accent-amber-400" />Loop</label></div>
          ${hasAttackFields ? `
            <div><label class="block text-[10px] text-slate-400">ชื่อท่า</label><input id="atkName_${key}" type="text" value="${escapeAttr(anim.atkName || '')}" oninput="updateAnimMeta('${key}', 'atkName', this.value)" class="w-full bg-slate-800 border border-slate-700 rounded px-2 py-1 text-xs text-white" /></div>
            <div><label class="block text-[10px] text-slate-400">ตัวคูณดาเมจ</label><input id="atkMult_${key}" type="number" step="0.1" min="0" value="${anim.mult ?? 1}" oninput="updateAnimMeta('${key}', 'mult', clampNum(this.value, 0, 50, 1))" class="w-full bg-slate-800 border border-slate-700 rounded px-2 py-1 text-xs text-white" /></div>
            <div><label class="block text-[10px] text-slate-400">ใช้ Ki</label><input id="atkKi_${key}" type="number" min="0" value="${anim.ki ?? 0}" oninput="updateAnimMeta('${key}', 'ki', Math.round(clampNum(this.value, 0, 100, 0)))" class="w-full bg-slate-800 border border-slate-700 rounded px-2 py-1 text-xs text-white" /></div>` : ''}
        </div>
      </div>`;
  }).join('');
}

function handleAnimFramesUpload(key, event) {
  const files = Array.from(event.target.files || []).sort((a, b) => a.name.localeCompare(b.name, undefined, { numeric: true }));
  if (!files.length || !state.animations[key]) return;
  state.animations[key].files = files.map(file => ({ file, url: URL.createObjectURL(file) }));
  renderAnimSlots();
  syncMoveToAnimSlot('super');
  syncMoveToAnimSlot('ultra');
  syncAllValidationAndPreview();
  startFrameLoop(key);
}

function updateAnimMeta(key, field, value) {
  if (!state.animations[key]) return;
  state.animations[key][field] = value;
  if (field === 'atkName' || field === 'mult') {
    syncAnimSlotToMove(key);
  }
  syncAllValidationAndPreview();
}

function buildCharacterObject() {
  const id = sanitizeCharacterId(document.getElementById('charId').value, 'char_001');
  const rarityKey = RARITY_CONFIG[document.getElementById('charRarity').value] ? document.getElementById('charRarity').value : 'Legendary';
  const rarityCfg = RARITY_CONFIG[rarityKey];
  const rawRps = document.getElementById('charRpsType').value;
  const skillsPayload = getSkillsPayload(id);

  const ultraBannerList = state.ultraBannerFiles.length ? state.ultraBannerFiles.map((_, idx) => `assets/characters/${id}/ultra_banner/${String(idx + 1).padStart(2, '0')}.png`) : [...state.ultraBannerPaths];
  const specialBannerList = state.cutsceneSpecialFiles.length ? state.cutsceneSpecialFiles.map((_, idx) => `assets/characters/${id}/special_cutscene/${String(idx + 1).padStart(2, '0')}.png`) : [...state.cutsceneSpecialPaths];
  const postImagesList = state.cutsceneAfterFiles.length ? state.cutsceneAfterFiles.map((_, idx) => `assets/characters/${id}/cutscene_after/${String(idx + 1).padStart(2, '0')}.png`) : [...state.cutsceneAfterPaths];

  const animationsObj = {};
  Object.entries(state.animations).forEach(([key, anim]) => {
    animationsObj[key] = {
      fps: Math.round(clampNum(anim.fps, 1, 60, 10)),
      loop: Boolean(anim.loop),
      frames: anim.files.length ? anim.files.map((_, idx) => `assets/characters/${id}/${key}/${String(idx + 1).padStart(2, '0')}.png`) : [...(anim.framePaths || [])]
    };
  });

  const postEnabled = Boolean(document.getElementById('postCutsceneEnabled').checked);
  const rawPostSrc = document.getElementById('postCutsceneSource').value;
  const rawUltraSrc = document.getElementById('cutsceneImageSource').value;
  const rawSpecDefaultSrc = document.getElementById('defaultSpecialBannerSource').value;
  const rawReaction = document.getElementById('statusHitReaction').value;
  const rawDodgeStyle = document.getElementById('statusDodgeStyle').value;

  const superAction = readMoveActionConfig(
    'super',
    String(state.animations.super_atk.atkName || 'Kamehameha').trim() || 'Kamehameha',
    clampNum(state.animations.super_atk.mult, 0, 50, 2.5),
    clampNum(state.animations.super_atk.ki, 0, 100, 6)
  );
  const ultraAction = readMoveActionConfig(
    'ultra',
    String(state.animations.ultra_super.atkName || 'Kamehameha').trim() || 'Kamehameha',
    clampNum(state.animations.ultra_super.mult, 0, 50, 4.8),
    clampNum(state.animations.ultra_super.ki, 0, 100, 12)
  );

  return {
    id,
    name: document.getElementById('charName').value.trim() || 'Unnamed',
    title: document.getElementById('charTitle').value.trim(),
    rarity: rarityKey,
    rarity_color: rarityCfg.hex,
    rps_type: ['rock', 'paper', 'scissors'].includes(rawRps) ? rawRps : 'rock',
    base_stats: {
      hp: Math.round(clampNum(document.getElementById('statHp').value, 1, 9999999, 1500)),
      atk: Math.round(clampNum(document.getElementById('statAtk').value, 1, 9999999, 1500)),
      def: Math.round(clampNum(document.getElementById('statDef').value, 0, 9999999, 1000)),
      crit_rate_pct: clampNum(document.getElementById('statCritRate').value, 0, 100, 15),
      crit_dmg_mult: clampNum(document.getElementById('statCritMult').value, 1, 20, 1.5)
    },
    sprites: { portrait: state.portrait ? `assets/characters/${id}/portrait.png` : (state.portraitPath || `assets/characters/${id}/portrait.png`) },
    status: {
      guard: { enabled: true, damage_reduction_pct: Math.round(clampNum(document.getElementById('statusGuardReduction').value, 0, 95, 65)) },
      hurt: { enabled: true, reaction: ['stagger', 'knockback', 'flinch'].includes(rawReaction) ? rawReaction : 'stagger', ki_gain_on_hit: Math.round(clampNum(document.getElementById('statusHitKiGain').value, 0, 200, 45)) },
      dodge: { enabled: true, evade_rate_pct: Math.round(clampNum(document.getElementById('statusDodgeRate').value, 0, 100, 20)), style: ['afterimage', 'sidestep', 'vanish'].includes(rawDodgeStyle) ? rawDodgeStyle : 'afterimage' }
    },
    animations: animationsObj,
    special_skills: skillsPayload,
    special_skill: skillsPayload[0] || createDefaultSkill(0),
    special_skill_cutscene: {
      duration_ms: Math.round(clampNum(document.getElementById('specialCutsceneDuration').value, 500, 60000, 1800)),
      default_image_source: VALID_SPECIAL_BANNER_SOURCES.includes(rawSpecDefaultSrc) ? rawSpecDefaultSrc : 'special_custom',
      banner_images: specialBannerList,
      post_banner: {
        enabled: postEnabled,
        source: ['post_gallery', 'anim_super_atk', 'anim_normal_atk'].includes(rawPostSrc) ? rawPostSrc : 'post_gallery',
        duration_ms: Math.round(clampNum(document.getElementById('postCutsceneDuration').value, 300, 60000, 1200)),
        caption: document.getElementById('postCutsceneCaption').value.trim(),
        images: postEnabled ? postImagesList : []
      }
    },
    attacks: {
      normal: { name: String(state.animations.normal_atk.atkName || 'Meteor Rush').trim() || 'Meteor Rush', multiplier: clampNum(state.animations.normal_atk.mult, 0, 50, 1), ki_cost: Math.round(clampNum(state.animations.normal_atk.ki, 0, 100, 0)) },
      super: superAction,
      ultra_super: {
        ...ultraAction,
        cutscene: {
          enabled: Boolean(document.getElementById('cutsceneEnabled').checked),
          style: 'center_bar',
          duration_ms: Math.round(clampNum(document.getElementById('cutsceneDuration').value, 500, 60000, 2000)),
          image_source: VALID_ULTRA_BANNER_SOURCES.includes(rawUltraSrc) ? rawUltraSrc : 'ultra_banner_gallery',
          banner_images: ultraBannerList,
          theme_color: rarityCfg.hex,
          shake_screen: true
        }
      }
    }
  };
}

function buildMergedDatabaseObject() {
  const charObj = buildCharacterObject();
  return { ...(state.loadedDb || {}), [charObj.id]: charObj };
}

function syncAllValidationAndPreview() {
  const charObj = buildCharacterObject();
  const validation = validateCharacterSetup(charObj);
  renderValidationBanner(validation);
  const out = document.getElementById('jsonOutput');
  if (out) out.textContent = JSON.stringify({ [charObj.id]: charObj }, null, 2);

  const issueSuffix = validation.errors.length > 0
    ? ` • <span class="text-rose-300 font-semibold">พบ ${validation.errors.length} จุดที่ต้องแก้</span>`
    : (validation.warnings.length > 0 ? ` • <span class="text-amber-300">${validation.warnings.length} ข้อควรระวัง</span>` : '');

  updateDbStatusBanner(
    Object.keys(state.loadedDb || {}).length > 0
      ? `✅ พร้อมแก้ไขฐานข้อมูล (กำลังแก้ <code class="text-amber-300">${escapeHtml(charObj.id)}</code>)${issueSuffix}`
      : `📝 โหมดสร้าง/แก้ตัวละครใหม่ (<code class="text-amber-300">${escapeHtml(charObj.id)}</code>)${issueSuffix}`,
    validation.errors.length > 0
  );
}

function ensureValidBeforeExport(actionLabel) {
  const charObj = buildCharacterObject();
  const { errors, warnings } = validateCharacterSetup(charObj);
  if (errors.length > 0) {
    alert(`ไม่สามารถ${actionLabel}ได้ เนื่องจากพบค่าที่ไม่ถูกต้อง:\n- ${errors.join('\n- ')}`);
    return null;
  }
  if (warnings.length > 0 && !confirm(`พบข้อควรระวังสำหรับ "${charObj.name}" (${charObj.id}):\n- ${warnings.join('\n- ')}\n\nต้องการ${actionLabel}ต่อหรือไม่ครับ?`)) {
    return null;
  }
  return charObj;
}

function downloadJsonOnly() {
  if (!ensureValidBeforeExport('ดาวน์โหลด JSON')) return;
  const blob = new Blob([JSON.stringify(buildMergedDatabaseObject(), null, 2)], { type: 'application/json' });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = 'characters_db.json';
  a.click();
  URL.revokeObjectURL(url);
}

async function writeFileToDir(dirHandle, relativeParts, dataOrFile) {
  let current = dirHandle;
  for (let i = 0; i < relativeParts.length - 1; i++) {
    current = await current.getDirectoryHandle(relativeParts[i], { create: true });
  }
  const fileHandle = await current.getFileHandle(relativeParts.at(-1), { create: true });
  const writable = await fileHandle.createWritable();
  await writable.write(dataOrFile);
  await writable.close();
}

async function saveDirectlyToFolder() {
  try {
    const validChar = ensureValidBeforeExport('บันทึกลงโฟลเดอร์โปรเจกต์');
    if (!validChar) return;
    if (!Object.keys(state.loadedDb || {}).length && !confirm('ยังไม่ได้โหลด characters_db.json เดิมเข้าหน่วยความจำ หากบันทึกทับอาจทำให้ตัวละครอื่นหายไป ยืนยันที่จะบันทึกเฉพาะตัวละครนี้หรือไม่ครับ?')) return;

    const merged = buildMergedDatabaseObject();
    const charObj = merged[validChar.id];
    if (!window.showDirectoryPicker) {
      downloadJsonOnly();
      alert('เบราว์เซอร์นี้ไม่รองรับการเขียนโฟลเดอร์โดยตรง ระบบดาวน์โหลด characters_db.json ให้แล้วครับ');
      return;
    }
    if (!state.dirHandle) state.dirHandle = await window.showDirectoryPicker({ mode: 'readwrite' });

    await writeFileToDir(state.dirHandle, ['characters_db.json'], JSON.stringify(merged, null, 2));
    if (state.portrait?.file) await writeFileToDir(state.dirHandle, ['assets', 'characters', charObj.id, 'portrait.png'], state.portrait.file);

    const bucketSaves = [
      ['ultra_banner', state.ultraBannerFiles],
      ['special_cutscene', state.cutsceneSpecialFiles],
      ['cutscene_after', state.cutsceneAfterFiles]
    ];
    for (const [folder, list] of bucketSaves) {
      for (let i = 0; i < list.length; i++) {
        await writeFileToDir(state.dirHandle, ['assets', 'characters', charObj.id, folder, `${String(i + 1).padStart(2, '0')}.png`], list[i].file);
      }
    }
    for (const [animKey, animData] of Object.entries(state.animations)) {
      for (let i = 0; i < (animData.files || []).length; i++) {
        await writeFileToDir(state.dirHandle, ['assets', 'characters', charObj.id, animKey, `${String(i + 1).padStart(2, '0')}.png`], animData.files[i].file);
      }
    }

    state.loadedDb = merged;
    applyLoadedCharactersDb(merged, 'characters_db.json');
    alert(`บันทึก "${charObj.name}" (${charObj.id}) และอัปเดต characters_db.json เรียบร้อยแล้วครับ!`);
  } catch (err) {
    if (err?.name !== 'AbortError') alert('เกิดข้อผิดพลาดระหว่างบันทึก: ' + (err?.message || err));
  }
}

window.addEventListener('DOMContentLoaded', () => {
  renderDynamicStaticContainers();
  renderSpecialSkillsList();
  renderAnimSlots();
  syncMoveModeUI('super', false);
  syncMoveModeUI('ultra', false);
  syncMoveToAnimSlot('super');
  syncMoveToAnimSlot('ultra');
  updateRarityUI();
  autoLoadCharactersDb(false);
  syncAllValidationAndPreview();
});