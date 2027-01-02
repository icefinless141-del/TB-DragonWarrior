(function () {
// ===== สกิลสถานะ: ไคโอเคน / เคาน์เตอร์ / สตั๊น / พิษ / ดูด KI =====
const STATUS_SKILL_MODES = ['kaioken', 'counter', 'stun', 'poison', 'ki_drain'];
const SkillFx = {
  modeOf(cfg) {
    const m = (cfg?.action_effect || cfg?.actionEffect)?.mode;
    return STATUS_SKILL_MODES.includes(m) ? m : null;
  },
  kaiokenCost(u, pop) {
    const d = Math.round(u.maxHp * u.kaioken.pct / 100);
    u.hp = Math.max(1, u.hp - d); // ไม่ทำให้ตาย เหลือขั้นต่ำ 1
    u.currentHp = u.hp;
    pop(u, `ไคโอเคน -${d}`, '#ef4444');
  },
  // เรียกก่อนคำนวณดาเมจ: บัพใส่ตัวเอง
  applySelf(cfg, unit, turn, pop) {
    const mode = this.modeOf(cfg), e = cfg?.action_effect || cfg?.actionEffect;
    const turns = Math.max(1, Number(e?.turns) || 1);
    if (mode === 'kaioken') {
      unit.kaioken = { turns, pct: Math.max(0, Number(e.value) || 0) };
      pop(unit, 'ไคโอเคน!', '#ef4444');
      this.kaiokenCost(unit, pop); // หัก HP ทันทีที่เปิดใช้
    } else if (mode === 'counter') {
      unit.counter = { turns, pct: Math.max(0, Number(e.value) || 0) };
      const dodge = Math.max(0, Number(e.extra_value) || 0);
      // ใช้ซ้ำจะไม่ทบโบนัสหลบ
      unit.tempDodgeRate = (unit.tempDodgeRate || 0) - (unit.counterDodge || 0) + dodge;
      unit.counterDodge = dodge;
      pop(unit, 'ตั้งท่าเคาน์เตอร์', '#38bdf8');
    }
  },
  // เรียกหลังตีโดน: สตั๊น / พิษ / ดูด KI
  applyHit(cfg, targets, allies, pop) {
    const mode = this.modeOf(cfg), e = cfg?.action_effect || cfg?.actionEffect;
    const val = Math.max(0, Number(e?.value) || 0), turns = Math.max(1, Number(e?.turns) || 1);
    if (mode === 'stun') {
      targets.filter(t => t.hp > 0 && Math.random() * 100 < val).forEach(t => {
        t.stunTurns = Math.max(t.stunTurns || 0, turns);
        pop(t, `สตั๊น ${turns} เทิร์น`, '#fde047');
      });
    } else if (mode === 'poison') {
      targets.filter(t => t.hp > 0).forEach(t => {
        t.poison = { pct: val, turns };
        pop(t, `ติดพิษ ${turns} เทิร์น`, '#a855f7');
      });
    } else if (mode === 'ki_drain') {
      let total = 0;
      targets.forEach(t => {
        const amt = Math.min(t.ki || 0, Math.round((t.maxKi || 0) * val / 100));
        if (amt > 0) { t.ki -= amt; total += amt; pop(t, `-${amt} KI`, '#f87171'); }
      });
      const team = allies.filter(a => a.hp > 0);
      const share = team.length ? Math.floor(total / team.length) : 0;
      if (share > 0) team.forEach(a => {
        a.ki = Math.min(a.maxKi, (a.ki || 0) + share);
        pop(a, `+${share} KI`, '#22d3ee');
      });
    }
  },
  // เรียกตอนจบรอบ: คืนรายชื่อตัวที่ตายจากพิษ
  tick(units, pop) {
    const dead = [];
    units.filter(u => u && u.hp > 0).forEach(u => {
      if (u.poison) {
        const d = Math.round((u.pctBase || u.maxHp) * u.poison.pct / 100); // pctBase: กันดาเมจ % โหดเกินกับบอสเรด
        u.hp = Math.max(0, u.hp - d);
        pop(u, `พิษ -${d}`, '#a855f7');
        if (--u.poison.turns <= 0) u.poison = null;
      }
      if (u.hp > 0 && u.kaioken) {
        if (--u.kaioken.turns <= 0) u.kaioken = null;
        else this.kaiokenCost(u, pop);
      }
      if (u.counter && --u.counter.turns <= 0) {
        u.tempDodgeRate = Math.max(0, (u.tempDodgeRate || 0) - (u.counterDodge || 0));
        u.counterDodge = 0;
        u.counter = null;
      }
      u.currentHp = u.hp;
      if (u.hp <= 0) dead.push(u);
    });
    return dead;
  }
};
window.SkillFx = SkillFx;
})();

// battle_engine_4.js
(() => {
  const STAGE_THEMES = [
    { id: 'stage_01', name: 'ชายฝั่งยามค่ำ', imageSrc: './assets/stage/1753278239785.png' },
    { id: 'stage_02', name: 'หุบเขาพระอาทิตย์ตก', imageSrc: './assets/stage/1753278239794.png' },
    { id: 'stage_03', name: 'หุบเขาหินทรายยามเย็น', imageSrc: './assets/stage/1754164637753.png' },
    { id: 'stage_04', name: 'หุบเขาหินทรายฟ้าใส', imageSrc: './assets/stage/1754164637785.png' },
    { id: 'stage_05', name: 'หุบเขาหินทรายพายุทราย', imageSrc: './assets/stage/1754164637845.png' },
    { id: 'stage_06', name: 'หน้าผาและลำธาร', imageSrc: './assets/stage/1758398837525.png' },
    { id: 'stage_07', name: 'ทุ่งหญ้าและฟาร์ม', imageSrc: './assets/stage/1758398837556.png' },
    { id: 'stage_08', name: 'บ้านแคปซูลยามค่ำ', imageSrc: './assets/stage/1758398837573.png' },
    { id: 'stage_09', name: 'บ้านแคปซูลกลางวัน', imageSrc: './assets/stage/1758398837592.png' },
    { id: 'stage_10', name: 'ดาวนาเม็ก', imageSrc: './assets/stage/1761688907412.png' },
    { id: 'stage_11', name: 'ดาวนาเม็กเทพมังกร', imageSrc: './assets/stage/1761688907330.png' },
    { id: 'stage_12', name: 'ดาวนาเม็กใกล้ระเบิด', imageSrc: './assets/stage/1761688907115.png' }
  ];

  // NOTE: ต้องตรงกับ STAR_UPGRADE_TABLE ใน team.html เสมอ
  const STAR_TIER_COMBAT_TABLE = {
    1: { statBonusPct: 0, kiStartBonus: 0, critRateBonus: 0, critDmgBonus: 0, dodgeBonus: 0, ultraMultBonus: 0 },
    2: { statBonusPct: 18, kiStartBonus: 50, critRateBonus: 3, critDmgBonus: 0, dodgeBonus: 0, ultraMultBonus: 0 },
    3: { statBonusPct: 38, kiStartBonus: 100, critRateBonus: 6, critDmgBonus: 0.15, dodgeBonus: 3, ultraMultBonus: 0 },
    4: { statBonusPct: 60, kiStartBonus: 150, critRateBonus: 10, critDmgBonus: 0.22, dodgeBonus: 5, ultraMultBonus: 0.08 },
    5: { statBonusPct: 86, kiStartBonus: 200, critRateBonus: 14, critDmgBonus: 0.32, dodgeBonus: 7, ultraMultBonus: 0.16 },
    6: { statBonusPct: 116, kiStartBonus: 260, critRateBonus: 18, critDmgBonus: 0.45, dodgeBonus: 9, ultraMultBonus: 0.28 },
    7: { statBonusPct: 155, kiStartBonus: 320, critRateBonus: 25, critDmgBonus: 0.7, dodgeBonus: 12, ultraMultBonus: 0.45 }
  };

  const ACCOUNT_DATA_KEY_PREFIX = 'db_rpg_account_data_';
  const STAGE_STORAGE_KEYS = ['db_rpg_active_stage', 'db_rpg_selected_stage'];
  const BAG_STORAGE_KEYS = ['db_rpg_bag', 'player_bag', 'inventory_items', 'owned_items'];
  const BUFF_COLLAPSE_THRESHOLD = 3;
  const FALLBACK_RPS_TYPES = {
    rock: { color: '#38bdf8', border: '#38bdf8', badgeBg: 'bg-sky-600 text-white', barBg: 'rgba(14, 116, 144, 0.92)', icon: '✊', short: 'PWR', label: 'POWER' },
    paper: { color: '#4ade80', border: '#4ade80', badgeBg: 'bg-emerald-600 text-white', barBg: 'rgba(6, 95, 70, 0.92)', icon: '✋', short: 'TEC', label: 'TECHNIQUE' },
    scissors: { color: '#f43f5e', border: '#f43f5e', badgeBg: 'bg-rose-600 text-white', barBg: 'rgba(159, 18, 57, 0.92)', icon: '✌️', short: 'SPD', label: 'SPEED' }
  };
  const FALLBACK_TIER_ANIM = { normal: 'normal_atk', super: 'super_atk', ultra: 'ultra_super' };

  const stageImages = {};
  const canvas = document.getElementById('battleCanvas');
  const ctx = canvas ? canvas.getContext('2d') : null;

  const battleState = window.battleState || {
    _initialized: false,
    _renderLoopStarted: false,
    _defeatCheckInFlight: false,
    dropsRolledThisBattle: false,
    rolledDropsThisBattle: [],
    expGrantedThisBattle: false,
    currencyGrantedThisBattle: false,
    grantedCurrencySummary: null,
    stagePayload: null,
    currentWaveIndex: 0,
    accountId: null,
    party: [],
    enemies: [],
    selectedSlotIndex: 0,
    selectedEnemyIndex: 0,
    turnNumber: 1,
    phase: 'PLAYER_TURN',
    stageIndex: 0,
    isAnimating: false,
    busy: false,
    attackLock: false,
    battleEnded: false,
    isBattleOver: false,
    _victoryModalShown: false,
    totalDamage: 0,
    autoBattle: false,
    screenShake: 0,
    critFlashAlpha: 0,
    critFlashColor: '250, 204, 21',
    critBannerTimer: null,
    cutsceneTimer: null,
    projectiles: [],
    shockwaves: [],
    slashBursts: [],
    floatingTexts: [],
    particles: [],
    _buffLongPressTimer: null,
    _buffLongPressTriggered: false,
    _expandedBuffSlots: {}
  };
  if (!battleState._expandedBuffSlots) battleState._expandedBuffSlots = {};
  if (typeof battleState.expGrantedThisBattle !== 'boolean') battleState.expGrantedThisBattle = false;
  if (typeof battleState.dropsRolledThisBattle !== 'boolean') battleState.dropsRolledThisBattle = false;
  if (!Array.isArray(battleState.rolledDropsThisBattle)) battleState.rolledDropsThisBattle = [];
  if (typeof battleState.currencyGrantedThisBattle !== 'boolean') battleState.currencyGrantedThisBattle = false;
  if (typeof battleState._defeatCheckInFlight !== 'boolean') battleState._defeatCheckInFlight = false;
  window.battleState = battleState;

  const isCanvasReady = () => Boolean(canvas && canvas.width > 0 && canvas.height > 0);
  const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
  // รอให้ท่าที่กำลังเล่นอยู่เล่นครบทุกภาพก่อน (ไม่ตัดกลับเป็นท่ายืน)
  const waitAnimEnd = (u, cap = 5000) => {
    const left = Number(u?.animLockUntil || 0) - performance.now();
    return left > 0 ? sleep(Math.min(cap, left)) : Promise.resolve();
  };
  const parseJsonSafe = (raw) => { try { return raw ? JSON.parse(raw) : null; } catch { return null; } };
  const readStorageJson = (key) => parseJsonSafe(localStorage.getItem(key));
  const getFn = (name) => (typeof window[name] === 'function' ? window[name] : null);

  const areAllEnemiesDefeated = () =>
    Array.isArray(battleState.enemies) &&
    battleState.enemies.length > 0 &&
    battleState.enemies.every((e) => !e || Number(e.hp) <= 0);

  // co-op: ตัวในสนามตายหมดแต่ยังมีตัวสำรอง ยังไม่ถือว่าแพ้
  const partyWiped = () => battleState.party.every((p) => p.hp <= 0) && !window.Coop?.hasReserve();

  function safeCall(name, args = [], fallback = undefined) {
    const fn = getFn(name);
    if (!fn) return fallback;
    try {
      return fn(...args);
    } catch (err) {
      console.warn(`[battle_engine] safeCall(${name}) failed:`, err);
      return fallback;
    }
  }

  async function safeCallAsync(name, args = [], fallback = undefined) {
    const fn = getFn(name);
    if (!fn) return fallback;
    try {
      return await fn(...args);
    } catch (err) {
      console.warn(`[battle_engine] safeCallAsync(${name}) failed:`, err);
      return fallback;
    }
  }

  function findCharacterDbEntry(characterOrId) {
    const db = window.CHARACTERS_DB;
    if (!db || typeof db !== 'object') return null;

    const candidates = typeof characterOrId === 'object' && characterOrId !== null
      ? [characterOrId.dbId, characterOrId.charId, characterOrId.id]
      : [characterOrId];

    const keys = candidates.map((v) => String(v || '').trim()).filter(Boolean);
    for (const key of keys) {
      if (db[key]) return db[key];
      const lower = key.toLowerCase();
      const matched = Object.keys(db).find((k) => k.toLowerCase() === lower);
      if (matched) return db[matched];
    }
    return null;
  }

  function pickNonEmptyImageList(...lists) {
    for (const list of lists) {
      if (!Array.isArray(list)) continue;
      const clean = list.map((s) => String(s || '').trim()).filter(Boolean);
      if (clean.length) return [...new Set(clean)];
    }
    return null;
  }

  const safeGetBuffEntries = (unit) => {
    const res = safeCall('getUnitBuffEntries', [unit], []);
    return Array.isArray(res) ? res : [];
  };
  const safeGetEffectiveStats = (unit) => safeCall('getEffectiveUnitStats', [unit], unit);
  const safeTriggerSkills = (unit, hook, ctxObj) => safeCallAsync('triggerMatchingSkillsForUnit', [unit, hook, ctxObj]);
  const safeRunSkillFeedback = (unit, hook, ctxObj) => safeCallAsync('runSpecialSkillWithFeedback', [unit, hook, ctxObj]);
  const safeHandleKoCascade = (victim, killer, cutscene) => safeCallAsync('handleUnitKoCascade', [victim, killer, cutscene]);
  const safeTriggerFieldSkills = (opts) => safeCallAsync('triggerFieldStateSkillsForAll', [opts]);
  // ล็อกการตีจนกว่าสกิลต้นเทิร์นและคัตซีนจะเล่นจบ
  let turnStartRunning = 0;
  const safeTriggerTurnStartSkills = async (opts) => {
    turnStartRunning += 1;
    try { return await safeCallAsync('triggerTurnStartSpecialSkillsForAll', [opts]); }
    finally { turnStartRunning -= 1; }
  };
  const cutsceneBusy = () => turnStartRunning > 0 || ['ultraCutsceneOverlay', 'postCutsceneOverlay']
    .some((id) => { const el = document.getElementById(id); return el && !el.classList.contains('hidden'); });
  const safeResetLastAlly = () => safeCall('resetLastAllySkillStates', []);
  const safeExecuteActionEffect = (attacker, tier, atkCfg, target) =>
    safeCallAsync('executeAttackActionEffect', [attacker, tier, atkCfg, target]);
  const safeGetTrimmedBounds = (img) => safeCall('getTrimmedBounds', [img], null);
  const safeGetActiveFrameImage = (unit, now) => safeCall('getActiveFrameImage', [unit, now], null);
  const safeGetRpsMultiplier = (atkType, defType) =>
    safeCall('getRpsMultiplier', [atkType, defType], { mult: 1.0, relation: 'EVEN', label: '' });

  function syncUnitHpAlias(unit, direction = 'sync') {
    if (!unit || typeof unit !== 'object') return;
    if (direction === 'toCurrentHp') {
      if (typeof unit.hp === 'number' && Number.isFinite(unit.hp)) unit.currentHp = unit.hp;
    } else if (direction === 'toHp') {
      if (typeof unit.currentHp === 'number' && Number.isFinite(unit.currentHp)) unit.hp = unit.currentHp;
    } else if (typeof unit.hp === 'number' && typeof unit.currentHp === 'number') {
      unit.hp = Math.min(unit.hp, unit.currentHp);
      unit.currentHp = unit.hp;
    } else if (typeof unit.hp === 'number') {
      unit.currentHp = unit.hp;
    } else if (typeof unit.currentHp === 'number') {
      unit.hp = unit.currentHp;
    }
  }

  function expireEffectsForAllCombatants(turnNumber) {
    const fn = getFn('expireSkillEffectsOnTurn');
    if (!fn) return;
    const allUnits = [...(battleState.party || []), ...(battleState.enemies || [])];
    allUnits.forEach((u) => {
      if (!u || typeof u !== 'object') return;
      syncUnitHpAlias(u, 'toCurrentHp');
      fn(u, turnNumber);
      syncUnitHpAlias(u, 'toHp');
    });
  }

  function attachEnemySpecialSkillsOnly() {
    if (!Array.isArray(battleState.enemies)) return;
    battleState.enemies.forEach((enemy) => {
      if (!enemy || typeof enemy !== 'object') return;
      enemy.isEnemy = true;
      syncUnitHpAlias(enemy, 'sync');
      const dbEntry = findCharacterDbEntry(enemy);
      if (!Array.isArray(enemy.special_skills) || !enemy.special_skills.length) {
        const fromDb = dbEntry?.special_skills || dbEntry?.special_skill;
        if (Array.isArray(fromDb) && fromDb.length) {
          enemy.special_skills = fromDb;
        }
      }
      safeCall('attachSpecialSkillState', [enemy, dbEntry], enemy);
      safeCall('ensureFighterBuffState', [enemy]);
    });
  }

  function bindPartySpecialSkills() {
    if (Array.isArray(battleState.party)) {
      battleState.party.forEach((member) => {
        if (member && typeof member === 'object') {
          syncUnitHpAlias(member, 'sync');
          safeCall('attachSpecialSkillState', [member], member);
          safeCall('ensureFighterBuffState', [member]);
        }
      });
    }
    attachEnemySpecialSkillsOnly();
  }

  function safeNormRps(type, idx = 0) {
    const fn = getFn('normalizeRpsType');
    if (fn) return fn(type, idx);
    const k = String(type || '').toLowerCase();
    if (FALLBACK_RPS_TYPES[k]) return k;
    return ['rock', 'paper', 'scissors'][idx % 3];
  }

  function safeGetRpsCfg(type, idx = 0) {
    const key = safeNormRps(type, idx);
    const map = window.RPS_TYPES || FALLBACK_RPS_TYPES;
    return map[key] || FALLBACK_RPS_TYPES[key] || FALLBACK_RPS_TYPES.rock;
  }

  function safeSetAnim(unit, animKey, durationMs = 0) {
    const fn = getFn('setCharacterAnim');
    if (!fn || !unit) return 0;
    // ท่าหลบต้องเล่นจนครบเวลา ห้ามคำสั่ง idle มาตัดกลางคัน
    if (animKey === 'idle' && unit.animState === 'dodge' && performance.now() < unit.animLockUntil) return 0;
    unit.animState = animKey;
    unit.animStartTime = performance.now();
    unit.animLockUntil = durationMs > 0 ? unit.animStartTime + durationMs : 0;
    return safeCall('setCharacterAnim', [unit, animKey, durationMs], durationMs);
  }

  function safePortrait(idOrUnit) {
    const id = typeof idOrUnit === 'string' ? idOrUnit : (idOrUnit?.dbId || idOrUnit?.id || 'unit');
    const custom = typeof idOrUnit === 'object' ? idOrUnit?.customPortrait : null;
    if (custom) return custom;
    const svg = safeCall('generatePortraitSvg', [id], '');
    if (svg) return svg;
    const safeText = String(id).replace(/[^\w-]/g, '').slice(0, 8) || 'DB';
    return `data:image/svg+xml;utf8,<svg xmlns="http://www.w3.org/2000/svg" width="80" height="80"><rect width="80" height="80" fill="%231e293b"/><text x="40" y="46" font-size="14" font-family="sans-serif" fill="%23facc15" text-anchor="middle">${safeText}</text></svg>`;
  }

  function resolveAttackMultiplier(atkCfg, tier) {
    const eff = atkCfg?.action_effect || atkCfg?.actionEffect;
    const mode = eff?.mode ? String(eff.mode).trim().toLowerCase() : null;

    if (window.SkillFx?.modeOf(atkCfg)) {
      return mode === 'counter' ? 0 : Math.max(0, Number(eff.extra_value ?? eff.extraValue ?? 0) / 100);
    }
    if (mode && mode !== 'damage') {
      return 0;
    }
    if (mode === 'damage') {
      const val = Number(eff?.value);
      if (!Number.isNaN(val) && val > 0) {
        return val >= 10 ? val / 100 : val;
      }
    }
    return Math.max(0, Number(atkCfg?.multiplier ?? (tier === 'ultra' ? 4.8 : tier === 'super' ? 2.5 : 1.0)));
  }

  function resolveTargetsForAttackTier(tier, atkCfg, primaryTarget, foes = battleState.enemies) {
    const mult = resolveAttackMultiplier(atkCfg, tier);
    if (mult <= 0) return [];

    const aliveEnemies = foes.filter((e) => e && e.hp > 0);
    if (!aliveEnemies.length) return [];
    const eff = atkCfg?.action_effect || atkCfg?.actionEffect;
    const targetMode = String(eff?.target || '').trim().toLowerCase();
    if (targetMode === 'all_enemies' || targetMode === 'all enemies' || targetMode === 'enemies') {
      return aliveEnemies;
    }
    if (targetMode === 'enemy' || targetMode === 'target_enemy') {
      return primaryTarget && primaryTarget.hp > 0 ? [primaryTarget] : [aliveEnemies[0]];
    }
    if (tier === 'ultra') return aliveEnemies;
    return primaryTarget && primaryTarget.hp > 0 ? [primaryTarget] : [aliveEnemies[0]];
  }

  function getTargetDamageReductionPct(unit, effStats = null) {
    const fromEff = Number(effStats?.damageReductionPct ?? 0);
    const fromUnit = Number(unit?._damageReductionPct ?? 0);
    const fromBuff = Number(unit?.tempDmgReductionPct ?? 0);
    return Math.min(90, Math.max(0, Math.max(fromEff, fromUnit) + fromBuff));
  }

  function getEffectiveAtkValue(unit, effStats = null) {
    const baseAtk = Number(effStats?.atk ?? unit?.atk ?? 100);
    const tempAtkMult = Math.max(0, Number(unit?.tempAtkMult ?? 1));
    const enemyDebuffPct = Math.min(90, Math.max(0, Number(unit?.enemyAtkDebuffPct ?? 0)));
    return Math.max(1, baseAtk * tempAtkMult * (1 - enemyDebuffPct / 100));
  }

  function preloadStageImages() {
    STAGE_THEMES.forEach((t, idx) => {
      if (!t.imageSrc) return;
      const img = new Image();
      img.onload = () => { stageImages[idx] = img; };
      img.onerror = () => { delete stageImages[idx]; };
      img.src = t.imageSrc;
    });
  }
  preloadStageImages();

  function randomizeStageBackground(showText = true) {
    if (STAGE_THEMES.length <= 1) return;
    let nextIdx = Math.floor(Math.random() * STAGE_THEMES.length);
    if (nextIdx === battleState.stageIndex) nextIdx = (nextIdx + 1) % STAGE_THEMES.length;
    if (window.PvpLive) nextIdx = window.PvpLive.seed % STAGE_THEMES.length;
    if (window.Coop) nextIdx = 4; // ศึกบอสคู่หูใช้ฉากเบอร์ 5 เสมอ
    battleState.stageIndex = nextIdx;
    if (showText && isCanvasReady()) {
      spawnFloatingText(canvas.width * 0.5, canvas.height * 0.22, `สุ่มฉาก: ${STAGE_THEMES[nextIdx].name}`, '#fde047', 15);
    }
  }
  const cycleStageBackground = () => randomizeStageBackground(true);

  function resolveBattleEngineAccountId() {
    const params = new URLSearchParams(window.location.search || '');
    const qAcc = params.get('accountId') || params.get('uid') || params.get('userId');
    if (qAcc?.trim()) return qAcc.trim();
    const activeAcc = readStorageJson('db_rpg_account');
    if (activeAcc?.accountId) return String(activeAcc.accountId).trim();
    const saveData = readStorageJson('db_rpg_save');
    if (saveData?.accountId) return String(saveData.accountId).trim();

    try {
      const perAccKeys = Object.keys(localStorage).filter((k) => k.startsWith(ACCOUNT_DATA_KEY_PREFIX));
      if (perAccKeys.length === 1) {
        return decodeURIComponent(perAccKeys[0].slice(ACCOUNT_DATA_KEY_PREFIX.length));
      }
    } catch {}
    return null;
  }

  function readAccountRosterAndTeam(accountId) {
    const perAccObj = accountId ? (readStorageJson(`${ACCOUNT_DATA_KEY_PREFIX}${encodeURIComponent(accountId)}`) || {}) : {};
    const activeAcc = readStorageJson('db_rpg_account') || {};
    const saveData = readStorageJson('db_rpg_save') || {};
    const matchAcc = accountId && String(activeAcc.accountId) === String(accountId);
    const matchSave = accountId && String(saveData.accountId) === String(accountId);

    const roster = perAccObj.characters || perAccObj.ownedCharacters || (matchAcc && activeAcc.characters) || (matchSave && saveData.ownedCharacters) || readStorageJson('db_rpg_owned_roster') || [];
    const team = perAccObj.team || (matchAcc && activeAcc.team) || (matchSave && saveData.team) || readStorageJson('db_rpg_team') || [];

    return {
      accountId,
      roster: Array.isArray(roster) ? roster.filter((c) => c && typeof c === 'object') : [],
      team: Array.isArray(team) ? team.slice(0, 3) : []
    };
  }

  function calcNextExpForLevel(lv) {
    const safeLv = Math.max(1, Math.floor(Number(lv) || 1));
    return Math.round(100 * Math.pow(safeLv, 1.35) + (safeLv - 1) * 50);
  }

  function calcExpBarPercent(exp, nextExp) {
    const safeExp = Math.max(0, Number(exp) || 0);
    const safeNext = Math.max(1, Number(nextExp) || 100);
    return Math.max(0, Math.min(100, Math.round((safeExp / safeNext) * 100)));
  }

  function applyTeamPayloadStats(member, teamPayload) {
    if (!member || member._teamStatsSynced || !Array.isArray(teamPayload)) return member;
    const norm = (v) => String(v || '').trim().toLowerCase();
    const ids = [member.dbId, member.charId, member.id].map(norm).filter(Boolean);
    const names = [member.baseName, member.name].map(norm).filter(Boolean);
    const src = teamPayload.find((t) => t && typeof t === 'object'
      && (ids.includes(norm(t.charId || t.id)) || names.includes(norm(t.name))));
    if (!src) return member;

    const pos = (v) => { const n = Number(v); return Number.isFinite(n) && n > 0 ? n : null; };
    const patch = {};
    const maxHp = pos(src.maxHp);
    if (maxHp) { patch.maxHp = Math.round(maxHp); patch.hp = patch.maxHp; } // เริ่มด่านเลือดเต็มเสมอ (ไม่ใช้ค่า hp ที่ค้างในเซฟ)
    const atk = pos(src.atk); if (atk) patch.atk = Math.round(atk);
    const def = pos(src.def); if (def) patch.def = Math.round(def);
    const maxKi = pos(src.maxKi);
    if (maxKi) {
      patch.maxKi = Math.round(maxKi);
      const startKi = Number(src.ki);
      patch.ki = Math.min(patch.maxKi, Math.max(0, Number.isFinite(startKi) ? startKi : Math.round(maxKi * 0.65)));
    }
    const crit = Number(src.critRatePct); if (Number.isFinite(crit)) patch.critRatePct = crit;
    const critDmg = pos(src.critDmgMult); if (critDmg) patch.critDmgMult = critDmg;
    const dodge = Number(src.dodgePct); if (Number.isFinite(dodge)) patch.dodgePct = dodge;
    const stars = pos(src.stars); if (stars) patch.stars = Math.floor(stars);
    const lv = pos(src.lv ?? src.level); if (lv) { patch.lv = Math.floor(lv); patch.level = patch.lv; }
    patch.statsIncludeStars = true;
    patch._teamStatsSynced = true;

    return { ...member, ...patch };
  }

  function applyOwnedAccountStarsToBattleParty(given) {
    const accountId = resolveBattleEngineAccountId();
    battleState.accountId = accountId;
    const accData = given || readAccountRosterAndTeam(accountId); // co-op ส่งข้อมูลทีมของผู้เล่นมาเอง
    const baseParty = (Array.isArray(battleState.party) && battleState.party.length > 0 ? battleState.party : accData.team)
      .filter(Boolean)
      // ตัวที่ฝึกอยู่ในห้องกาลเวลาลงสนามไม่ได้
      .filter((m) => given || !(() => { try { return JSON.parse(localStorage.getItem('GAME_TRAINING')) || []; } catch { return []; } })().includes(m.dbId || m.charId || m.id))
      .map((m) => applyTeamPayloadStats(m, accData.team));

    if (!accData.roster.length) {
      battleState.party = baseParty;
      bindPartySpecialSkills();
      return;
    }

    battleState.party = baseParty.map((member) => {
      const targetId = String(member.dbId || member.id || member.charId || '').trim();
      const targetName = String(member.baseName || member.name || '').trim();
      const ownedUnit = accData.roster.find((c) => {
        const cId = String(c.id || c.charId || '').trim();
        const cName = String(c.name || '').trim();
        return (targetId && cId === targetId) || (targetName && cName === targetName);
      });
      if (!ownedUnit) return member;

      const clampStar = (v) => Math.min(7, Math.max(1, Math.floor(Number(v ?? 1))));
      const stars = clampStar(ownedUnit.stars ?? member.stars);
      const prevStars = clampStar(member._appliedStars ?? (member.statsIncludeStars ? member.stars : 1));
      const starBonus = STAR_TIER_COMBAT_TABLE[stars] || STAR_TIER_COMBAT_TABLE[1];
      const prevBonus = STAR_TIER_COMBAT_TABLE[prevStars] || STAR_TIER_COMBAT_TABLE[1];
      const ratio = (1 + starBonus.statBonusPct / 100) / Math.max(0.01, 1 + prevBonus.statBonusPct / 100);
      const nextMaxHp = Math.max(1, Math.round((Number(member.maxHp) || 1000) * ratio));
      const lv = Math.max(1, Math.floor(Number(ownedUnit.lv ?? ownedUnit.level ?? member.lv ?? 1) || 1));
      const exp = Math.max(0, Math.floor(Number(ownedUnit.exp ?? member.exp ?? 0) || 0));
      const nextExp = Math.max(1, Math.floor(Number(ownedUnit.nextExp ?? ownedUnit.maxExp ?? member.nextExp ?? calcNextExpForLevel(lv)) || 100));

      return {
        ...member,
        stars,
        lv,
        level: lv,
        exp,
        nextExp,
        maxExp: nextExp,
        count: Number(ownedUnit.count ?? member.count ?? 1),
        maxHp: nextMaxHp,
        hp: Math.min(nextMaxHp, Math.max(1, Math.round((Number(member.hp) || nextMaxHp) * ratio))),
        atk: Math.max(1, Math.round((Number(member.atk) || 500) * ratio)),
        def: Math.max(1, Math.round((Number(member.def) || 300) * ratio)),
        ki: Math.min(Number(member.maxKi) || 750, Math.max(0, (Number(member.ki) || 0) + (starBonus.kiStartBonus - prevBonus.kiStartBonus))),
        critRatePct: Number(member.critRatePct ?? 10) + (starBonus.critRateBonus - prevBonus.critRateBonus),
        critDmgMult: Number(member.critDmgMult ?? 1.5) + (starBonus.critDmgBonus - prevBonus.critDmgBonus),
        dodgePct: Number(member.dodgePct ?? 0) + (starBonus.dodgeBonus - prevBonus.dodgeBonus),
        ultraMultBonus: starBonus.ultraMultBonus,
        _appliedStars: stars
      };
    });
    bindPartySpecialSkills();
  }

  function formatBuffChipLabel(bEntry) {
    const raw = String(bEntry?.shortLabel || bEntry?.name || 'BUFF').trim();
    if (/crit\s*dmg/i.test(raw)) return 'CRIT DMG';
    return raw;
  }

  function hideBuffLongPressTooltip() {
    clearTimeout(battleState._buffLongPressTimer);
    battleState._buffLongPressTimer = null;
    document.getElementById('buffLongPressTooltip')?.classList.add('hidden');
  }

  function showBuffLongPressTooltip(member, buffEntry, clientX, clientY) {
    if (!member || !buffEntry) return;
    let el = document.getElementById('buffLongPressTooltip');
    if (!el) {
      el = document.createElement('div');
      el.id = 'buffLongPressTooltip';
      el.className = 'hidden fixed z-[9999] max-w-xs w-72 rounded-xl border border-amber-300/70 bg-slate-950/95 text-slate-100 p-3 shadow-2xl pointer-events-none select-none';
      document.body.appendChild(el);
    }
    el.innerHTML = `
      <div class="flex items-center justify-between gap-2 border-b border-slate-800 pb-1.5 mb-1.5">
        <div class="text-xs font-extrabold text-amber-300 truncate">${buffEntry.name || 'บัฟสถานะ'}</div>
        <span class="font-arcade text-[10px] font-extrabold px-1.5 py-0.5 rounded bg-emerald-500/20 text-emerald-300 border border-emerald-400/40 shrink-0">${buffEntry.amountText || 'ACTIVE'}</span>
      </div>
      <div class="space-y-1 text-[11px] leading-snug">
        <div><span class="text-slate-400">ผู้รับบัพ:</span> <span class="font-bold text-white">${member.name}</span></div>
        <div><span class="text-slate-400">มาจากสกิล:</span> <span class="font-bold text-cyan-300">${buffEntry.sourceSkill || '-'}</span></div>
        <div><span class="text-slate-400">ผลการทำงาน:</span> <span class="text-slate-200">${buffEntry.effectDesc || '-'}</span></div>
      </div>
      <div class="mt-1.5 pt-1 border-t border-slate-800/80 text-[9px] text-slate-400 text-right">ปล่อยนิ้ว/คลิกเพื่อปิด</div>
    `;
    el.classList.remove('hidden');

    const pad = 12, vw = window.innerWidth || 1024, vh = window.innerHeight || 768;
    const rect = el.getBoundingClientRect();
    const left = Math.max(pad, Math.min(vw - rect.width - pad, (clientX || vw * 0.5) - rect.width * 0.5));
    let top = (clientY || vh * 0.5) - rect.height - 14;
    if (top < pad) top = Math.min(vh - rect.height - pad, (clientY || vh * 0.5) + 18);
    el.style.left = `${Math.round(left)}px`;
    el.style.top = `${Math.round(top)}px`;
  }

  function bindBuffLongPressEvents(badgeEl, member, buffEntry) {
    if (!badgeEl) return;
    const startPress = (ev) => {
      ev.stopPropagation();
      battleState._buffLongPressTriggered = false;
      clearTimeout(battleState._buffLongPressTimer);
      const pt = ev.touches?.[0] || ev;
      battleState._buffLongPressTimer = setTimeout(() => {
        battleState._buffLongPressTriggered = true;
        showBuffLongPressTooltip(member, buffEntry, pt?.clientX ?? 0, pt?.clientY ?? 0);
      }, 450);
    };
    const cancelPress = (ev) => {
      ev?.stopPropagation();
      clearTimeout(battleState._buffLongPressTimer);
      battleState._buffLongPressTimer = null;
      if (battleState._buffLongPressTriggered) {
        hideBuffLongPressTooltip();
        setTimeout(() => { battleState._buffLongPressTriggered = false; }, 60);
      }
    };
    ['pointerdown', 'pointerup', 'pointercancel', 'pointerleave'].forEach((evt, i) =>
      badgeEl.addEventListener(evt, i === 0 ? startPress : cancelPress)
    );
    badgeEl.addEventListener('contextmenu', (e) => e.preventDefault());
  }

  function getBuffSlotKey(member, idx) {
    return String(member?.id || member?.dbId || `slot_${idx}`);
  }

  function toggleBuffExpansion(slotKey, ev) {
    ev?.stopPropagation();
    if (!slotKey) return;
    battleState._expandedBuffSlots[slotKey] = !battleState._expandedBuffSlots[slotKey];
    renderPartyHUD();
  }

  function showUnitBuffPopup(unit, text, color = '#4ade80', fontSize = 14) {
    if (!unit?.pos || !isCanvasReady()) return;
    const ux = unit.pos.x * canvas.width, uy = unit.pos.y * canvas.height;
    spawnFloatingText(ux, uy - 46, text, color, fontSize);
    spawnShockwave(ux, uy, color, 34);
  }

  function releaseCombatLocks(nextPhase = null) {
    window.Coop?.refill();
    battleState.isAnimating = battleState.busy = battleState.attackLock = false;
    if (battleState.battleEnded || battleState.isBattleOver) nextPhase = 'ENDED';
    if (nextPhase) battleState.phase = nextPhase;
    updatePhaseUI();
    renderPartyHUD();
  }

  // ชื่อปุ่มบอกสกิลที่เกมโหลดได้จริง
  function skillLabel(member, tier, base) {
    const names = { kaioken: 'ตีx2', counter: 'เคาน์เตอร์', stun: 'สตั๊น', poison: 'พิษ', ki_drain: 'ดูด KI' };
    const mode = window.SkillFx?.modeOf(member?.attacks?.[tier]);
    return mode ? (tier === 'ultra' ? `★ ${names[mode]}` : names[mode]) : base;
  }

  // หน้าต่างสถานะปัจจุบันในสนามรบ (รวมบัพแล้ว)
  function showUnitStats(unit, buffs = []) {
    const eff = safeGetEffectiveStats(unit) || unit;
    const atk = Math.round(getEffectiveAtkValue(unit, eff));
    const crit = Math.round(Math.min(100, (eff.critRatePct ?? 10) + (unit.tempCritRate || 0)));
    const critMult = (eff.critDmgMult ?? 1.5) + (unit.tempCritDmg || 0);
    const dodge = Math.round(Math.min(95, Number(eff.dodgePct || 0) + Number(unit.tempDodgeRate || 0)));
    const back = document.body.appendChild(document.createElement('div'));
    back.style.cssText = 'position:fixed;inset:0;z-index:300;background:rgba(2,6,23,.82);display:flex;align-items:center;justify-content:center;padding:16px';
    const box = back.appendChild(document.createElement('div'));
    box.style.cssText = 'box-sizing:border-box;width:min(100%,360px);max-height:85vh;overflow:auto;background:#111a38;border:2px solid #22d3ee;border-radius:18px;padding:14px;color:#fff;font:600 13px/1.6 Kanit,sans-serif';
    const add = (text, css = '') => { const d = box.appendChild(document.createElement('div')); d.textContent = text; d.style.cssText = css; return d; };
    const head = (text) => add(text, 'margin-top:10px;color:#fde047;font-weight:800');
    add(`🔍 ${unit.name} • LV ${unit.lv || 1}`, 'font-size:16px;color:#67e8f9;font-weight:800');
    head('ค่าสถานะปัจจุบัน');
    add(`HP ${Math.round(unit.hp).toLocaleString()} / ${Math.round(unit.maxHp).toLocaleString()} • KI ${Math.round(unit.ki || 0)} / ${unit.maxKi || 0}`);
    add(`ATK ${atk.toLocaleString()} • DEF ${Math.round((eff.def || 0) * (unit.tempDefMult || 1)).toLocaleString()}`);
    add(`คริ ${crit}% (ท่าใหญ่ ${Math.min(100, crit + 35)}%) • คริแรง x${critMult.toFixed(2)}`);
    add(`ลดดาเมจ ${Math.round(getTargetDamageReductionPct(unit, eff))}% • หลบ ${dodge}%`);
    head('ดาเมจโดยประมาณ (ยังไม่หักการป้องกันของศัตรู)');
    [['normal', 'ตีปกติ'], ['super', 'ไม้ตาย'], ['ultra', 'ท่าใหญ่']].forEach(([tier, label]) => {
      const cfg = unit.attacks?.[tier];
      if (!cfg) return;
      let mult = window.Charge?.isCharge(unit, tier) ? 0 : resolveAttackMultiplier(cfg, tier);
      if (tier === 'ultra') {
        mult *= 1 + Number(unit.ultraMultBonus || 0);
        const stacks = window.Charge?.stacks(unit) || 0;
        const pct = Number(findCharacterDbEntry(unit)?.attacks?.super?.charge_pct) || 0;
        mult *= 1 + stacks * pct / 100;
      }
      const dmg = Math.round(atk * mult);
      add(mult > 0
        ? `${label}: ~${dmg.toLocaleString()} (คริ ~${Math.round(dmg * critMult).toLocaleString()})`
        : `${label}: ไม่สร้างดาเมจ`);
    });
    head('บัพที่ติดอยู่');
    if (!buffs.length) add('ไม่มี', 'color:#94a3b8');
    buffs.forEach((b) => add(`• ${b.name ? `${b.name}: ` : ''}${formatBuffChipLabel(b)}`, 'color:#86efac'));
    head('สกิลพิเศษ');
    (findCharacterDbEntry(unit)?.special_skills || []).forEach((sk) => add(`✨ ${sk.name}${sk.description ? `: ${sk.description}` : ''}`, 'color:#cbd5e1;font-weight:400;margin-top:4px'));
    const close = box.appendChild(document.createElement('button'));
    close.type = 'button';
    close.textContent = 'ปิด';
    close.style.cssText = 'margin-top:12px;width:100%;padding:7px;border-radius:10px;background:#334155;color:#fff';
    back.onclick = (e) => { e.stopPropagation(); if (e.target === back || e.target === close) back.remove(); };
  }

  function renderPartyHUD() {
    const container = document.getElementById('partySlotsContainer');
    if (!container) return;
    hideBuffLongPressTooltip();
    container.innerHTML = '';
    container.style.overflowY = 'auto';

    if (!battleState.party.length) {
      container.innerHTML = `
        <div class="rounded-xl border border-dashed border-sky-400/50 bg-slate-950/75 p-4 text-center my-auto">
          <div class="text-xs font-bold text-amber-300">ยังไม่ได้จัดตัวละครลงทีม</div>
          <div class="text-[11px] text-slate-400 mt-0.5">เลือกตัวละคร 1–3 ตัวในหน้าจัดทีมเพื่อเริ่มต่อสู้</div>
        </div>`;
      updatePhaseUI();
      return;
    }

    const noEnemiesLeft = areAllEnemiesDefeated();

    battleState.party.forEach((member, idx) => {
      safeCall('attachSpecialSkillState', [member], member);
      const isKo = member.hp <= 0;
      const isSelected = idx === battleState.selectedSlotIndex && !isKo;
      const canAct = !isKo && !member.actedThisTurn && (!window.Coop || window.Coop.mine(idx)) && !noEnemiesLeft && battleState.phase !== 'ENDED' && !battleState.battleEnded;
      const canSuper = canAct && member.ki >= Number(member.attacks?.super?.kiCost ?? 50);
      const canUltra = canAct && member.ki >= Number(member.attacks?.ultra?.kiCost ?? 100);
      const hpPct = Math.max(0, Math.min(100, (member.hp / Math.max(1, member.maxHp)) * 100));
      const kiPct = Math.max(0, Math.min(100, (member.ki / Math.max(1, member.maxKi)) * 100));
      const rpsCfg = safeGetRpsCfg(member.rpsType, idx);
      const portraitSrc = safePortrait(member);
      const fallbackPortrait = safePortrait(member.dbId || member.id);
      const skillBuffEntries = safeGetBuffEntries(member);
      const slotKey = getBuffSlotKey(member, idx);
      const hasOverflowBuffs = skillBuffEntries.length > BUFF_COLLAPSE_THRESHOLD;
      const isExpanded = Boolean(battleState._expandedBuffSlots[slotKey]);
      const visibleBuffEntries = (!hasOverflowBuffs || isExpanded)
        ? skillBuffEntries
        : skillBuffEntries.slice(0, BUFF_COLLAPSE_THRESHOLD);

      const card = document.createElement('div');
      card.className = `party-slot-card ${isSelected ? 'is-selected' : ''} ${isKo ? 'is-ko' : ''}`;
      card.style.height = 'auto';
      card.style.minHeight = '112px';
      card.style.alignItems = 'stretch';
      if (member.rarityColor && !isSelected) card.style.borderColor = member.rarityColor;
      card.onclick = () => { if (!battleState._buffLongPressTriggered) selectPartySlot(idx); };

      card.innerHTML = `
        <div class="slot-portrait-box self-stretch shrink-0" style="min-height:94px;border-right-color:${member.rarityColor || rpsCfg.color}">
          <img src="${portraitSrc}" alt="${member.name}" onerror="this.onerror=null;this.src='${fallbackPortrait}';" />
          <span class="absolute top-0.5 left-0.5 text-[9px] font-extrabold px-1.5 py-0.2 rounded shadow ${rpsCfg.badgeBg}">${rpsCfg.icon} ${rpsCfg.short}</span>
        </div>
        <div class="flex-1 min-w-0 px-2.5 py-2 flex flex-col justify-between gap-2">
          <div class="space-y-1 min-w-0">
            <div class="flex items-center justify-between gap-1.5 leading-none">
              <div class="flex items-center gap-1.5 min-w-0">
                <span class="font-tech font-bold text-xs sm:text-sm text-red-950 drop-shadow-[0_1px_0_rgba(255,255,255,0.5)] truncate">${member.name}</span>
                <span class="font-arcade text-[10px] font-extrabold text-amber-950 shrink-0">LV ${member.lv}</span>
              </div>
              <div class="flex items-center gap-1 shrink-0"><button type="button" class="stat-view-btn text-[10px] leading-none px-1.5 py-0.5 rounded bg-slate-950/75" title="ดูสถานะปัจจุบัน">🔍</button><span class="text-[9px] font-bold px-1.5 py-0.5 rounded bg-slate-950/75 text-amber-200 shrink-0">${isKo ? 'KO' : member.actedThisTurn ? 'DONE' : `★${member.stars || 3}`}</span></div>
            </div>
            <div class="buff-badges-row flex items-center flex-wrap gap-1 pt-0.5"></div>
          </div>

          <div class="mt-auto shrink-0 flex flex-wrap sm:flex-nowrap items-center justify-between gap-2 pt-1 border-t border-black/10">
            <div class="flex-1 min-w-[140px] space-y-1">
              <div class="flex items-center gap-1">
                <span class="font-arcade text-[9px] font-black text-slate-950 w-5 shrink-0">HP</span>
                <div class="stat-track flex-1 min-w-[32px]"><div class="hp-fill ${hpPct < 30 ? 'low-hp' : ''}" style="width:${hpPct}%"></div></div>
                <span class="font-arcade text-[9px] font-extrabold text-slate-950 whitespace-nowrap shrink-0">${member.hp}/${member.maxHp}</span>
              </div>
              <div class="flex items-center gap-1">
                <span class="font-arcade text-[9px] font-black text-slate-950 w-5 shrink-0">KI</span>
                <div class="stat-track flex-1 min-w-[32px]"><div class="ki-fill ${canSuper ? 'super-ready' : ''}" style="width:${kiPct}%"></div></div>
                <span class="font-arcade text-[9px] font-extrabold text-slate-950 whitespace-nowrap shrink-0">${member.ki}/${member.maxKi}</span>
              </div>
            </div>

            <div class="shrink-0 flex items-center gap-1" onclick="event.stopPropagation()">
              <button class="atk-btn btn-normal whitespace-nowrap px-2" ${!canAct ? 'disabled' : ''} onclick="triggerPlayerAttack(${idx}, 'normal')">ตีปกติ</button>
              <button class="atk-btn btn-super whitespace-nowrap px-2" ${!canSuper ? 'disabled' : ''} onclick="triggerPlayerAttack(${idx}, 'super')">${skillLabel(member, 'super', 'ไม้ตาย')}</button>
              <button class="atk-btn btn-ultra whitespace-nowrap px-2" ${!canUltra ? 'disabled' : ''} onclick="triggerPlayerAttack(${idx}, 'ultra')">${skillLabel(member, 'ultra', '★ ท่าใหญ่')}</button>
            </div>
          </div>
        </div>`;

      card.querySelector('.stat-view-btn')?.addEventListener('click', (ev) => {
        ev.stopPropagation();
        showUnitStats(member, skillBuffEntries);
      });

      const badgeRow = card.querySelector('.buff-badges-row');
      visibleBuffEntries.forEach((bEntry) => {
        const chip = document.createElement('button');
        chip.type = 'button';
        chip.className = `text-[8px] font-arcade font-extrabold px-1.5 py-0.5 rounded border leading-none cursor-pointer touch-none ${bEntry.colorClass || 'bg-slate-800 text-amber-200 border-amber-400/40'}`;
        chip.textContent = formatBuffChipLabel(bEntry);
        chip.onclick = (ev) => ev.stopPropagation();
        bindBuffLongPressEvents(chip, member, bEntry);
        badgeRow?.appendChild(chip);
      });

      if (hasOverflowBuffs && badgeRow) {
        const hiddenCount = skillBuffEntries.length - BUFF_COLLAPSE_THRESHOLD;
        const toggleBtn = document.createElement('button');
        toggleBtn.type = 'button';
        toggleBtn.title = isExpanded ? 'ซ่อนบัฟส่วนที่เกิน' : `แสดงบัฟอีก ${hiddenCount} สกิล`;
        toggleBtn.setAttribute('aria-expanded', String(isExpanded));
        toggleBtn.className = 'inline-flex items-center gap-0.5 text-[8px] font-arcade font-extrabold px-1.5 py-0.5 rounded border border-amber-300/60 bg-slate-950/90 text-amber-300 hover:bg-slate-900 leading-none cursor-pointer shrink-0';
        toggleBtn.innerHTML = isExpanded
          ? '<span aria-hidden="true">▾</span><span>ซ่อน</span>'
          : `<span aria-hidden="true">▸</span><span>+${hiddenCount}</span>`;
        toggleBtn.onclick = (ev) => toggleBuffExpansion(slotKey, ev);
        badgeRow.appendChild(toggleBtn);
      }

      // มือถือ: โชว์การ์ดเฉพาะตัวที่เลือก และไม่ให้การ์ดถูกบีบ
      if (window.matchMedia('(max-width:480px)').matches) {
        const shownIdx = battleState.party[battleState.selectedSlotIndex]?.hp > 0 ? battleState.selectedSlotIndex
          : Math.max(0, battleState.party.findIndex((m) => m.hp > 0));
        if (idx !== shownIdx) card.style.setProperty('display', 'none', 'important');
        card.style.setProperty('flex', '0 0 auto', 'important');
        card.style.setProperty('height', 'max-content', 'important');
        card.style.setProperty('min-height', 'max-content', 'important');
        card.style.setProperty('max-height', 'none', 'important');
      }

      container.appendChild(card);
    });
    updatePhaseUI();
  }

  function selectPartySlot(idx) {
    if (battleState.party[idx]?.hp > 0) {
      battleState.selectedSlotIndex = idx;
      renderPartyHUD();
    }
  }

  function syncCornerWaveBadge() {
    const waveInfo = getStageWaveInfo();
    const labelText = `WAVE ${waveInfo.currentIndex + 1}/${waveInfo.totalWaves}`;
    const subText = waveInfo.activeWave?.waveCode || waveInfo.waveCode;
    const stageTitle = String(waveInfo.stage?.stageName || waveInfo.stage?.name || '').trim();

    const host = canvas?.parentElement || document.body;
    if (!host) return;
    if (host !== document.body && getComputedStyle(host).position === 'static') {
      host.style.position = 'relative';
    }

    let badge = document.getElementById('stageWaveHudBadge');
    if (!badge) {
      badge = document.createElement('div');
      badge.id = 'stageWaveHudBadge';
      badge.className = 'pointer-events-none select-none z-20 flex items-center gap-1.5 rounded-lg border border-amber-300/75 bg-slate-950/90 px-2.5 py-1 shadow-lg backdrop-blur-sm';
      badge.style.position = host === document.body ? 'fixed' : 'absolute';
      badge.style.top = '10px';
      badge.style.left = '10px';
      host.appendChild(badge);
    }

    badge.innerHTML = `
      <span class="inline-block h-2 w-2 rounded-full bg-amber-400"></span>
      <span class="font-arcade text-[11px] font-black tracking-wider text-amber-300">${labelText}</span>
      ${subText ? `<span class="text-[9px] font-bold px-1.5 py-0.5 rounded bg-sky-500/20 text-sky-200 border border-sky-400/30">${subText}</span>` : ''}
      ${stageTitle ? `<span class="hidden sm:inline text-[10px] font-semibold text-slate-300 truncate max-w-[140px]">${stageTitle}</span>` : ''}
    `;
  }

  function updatePhaseUI() {
    const phaseText = battleState.phase === 'ENDED' ? 'จบรอบการต่อสู้'
      : battleState.phase === 'ENEMY_TURN' ? 'เทิร์นคู่ต่อสู้'
      : (battleState.isAnimating || battleState.busy || battleState.attackLock) ? 'กำลังปล่อยท่าโจมตี...'
      : 'เทิร์นผู้เล่น (เลือกท่าโจมตี)';

    const turnBadge = document.getElementById('turnBadge');
    if (turnBadge) turnBadge.innerHTML = `<span>TURN ${battleState.turnNumber}</span><span class="text-slate-500">•</span><span id="phaseLabel">${phaseText}</span>`;

    const totalEl = document.getElementById('totalDamageDisplay');
    if (totalEl) totalEl.textContent = battleState.totalDamage.toLocaleString();

    const target = battleState.enemies[battleState.selectedEnemyIndex];
    const hintEl = document.getElementById('activeTargetHint');
    if (hintEl) hintEl.textContent = target?.hp > 0 ? `เป้าหมาย: ${target.name} (LV ${target.lv || 1} • HP ${target.hp})` : 'เป้าหมาย: อัตโนมัติ';

    syncCornerWaveBadge();
    syncPvpTurnNotice();
  }

  // PVP: บอกว่าตอนนี้เป็นเทิร์นของใคร (ป้ายค้างไว้ + ป้ายเด้งตอนสลับฝั่ง)
  let pvpNoticeSide = null;
  function syncPvpTurnNotice() {
    if (!battleState.pvp || battleState.phase === 'ENDED') { pvpNoticeSide = null; return; }
    const mine = battleState.phase !== 'ENEMY_TURN';
    const text = mine ? '🟢 เทิร์นของคุณ' : '🔴 เทิร์นคู่แข่ง';
    const color = mine ? '#15803d' : '#b91c1c';
    const label = document.getElementById('phaseLabel');
    if (label) {
      label.textContent = text;
      label.parentElement.style.background = color;
    }
    const side = mine ? 'P' : 'E';
    const arena = document.getElementById('topArena');
    if (side === pvpNoticeSide || !arena) return;
    pvpNoticeSide = side;
    document.getElementById('pvpTurnPop')?.remove();
    const pop = document.createElement('div');
    pop.id = 'pvpTurnPop';
    pop.textContent = text;
    pop.style.cssText = `position:absolute;left:50%;top:30%;transform:translate(-50%,-50%);z-index:26;pointer-events:none;white-space:nowrap;padding:8px 22px;border:2px solid #fff;border-radius:999px;background:${color};color:#fff;font-weight:800;font-size:20px;box-shadow:0 6px 20px rgba(0,0,0,.5)`;
    arena.appendChild(pop);
    setTimeout(() => pop.remove(), 1300);
  }

  function triggerCriticalHitEffect(x, y, isPlayerCrit = true) {
    const banner = document.getElementById('critBannerPop');
    if (banner) {
      banner.classList.remove('hidden', 'crit-callout-pop');
      void banner.offsetWidth;
      banner.classList.add('crit-callout-pop');
      clearTimeout(battleState.critBannerTimer);
      battleState.critBannerTimer = setTimeout(() => {
        banner.classList.remove('crit-callout-pop');
        banner.classList.add('hidden');
      }, 860);
    }
    battleState.screenShake = Math.max(battleState.screenShake, isPlayerCrit ? 14 : 11);
    battleState.critFlashColor = isPlayerCrit ? '250, 204, 21' : '244, 63, 94';
    battleState.critFlashAlpha = isPlayerCrit ? 0.36 : 0.28;

    spawnShockwave(x, y, '#facc15', 74);
    spawnShockwave(x, y, isPlayerCrit ? '#ef4444' : '#38bdf8', 54);
    [-0.65, 0.55, 1.57, -1.85].forEach((ang, idx) => {
      battleState.slashBursts.push({
        x: x + (Math.random() * 14 - 7), y: y + (Math.random() * 14 - 7),
        angle: ang + (idx % 2 === 0 ? 0.12 : -0.12), length: 44 + Math.random() * 24,
        width: 7 - idx * 1.1, color: idx % 2 === 0 ? '#fef08a' : '#fb7185', alpha: 1, decay: 0.065
      });
    });
    spawnHitSparkles(x, y, ['#fef08a', '#f59e0b', '#fb7185', '#ffffff'], 28, 2.8, 6.2, -1.1);
  }

  async function resolveVictoryOrAdvanceWave() {
    if (battleState._defeatCheckInFlight) return { advanced: false, ended: battleState.battleEnded };
    battleState._defeatCheckInFlight = true;
    try {
      const waveInfo = getStageWaveInfo();
      if (!waveInfo.isFinalWave) {
        await sleep(320);
        const moved = await advanceToNextStageWave();
        if (moved) return { advanced: true, ended: false };
      }
      const clearNote = waveInfo.hasMultipleWaves ? `เคลียร์ครบทั้ง ${waveInfo.totalWaves} เวฟ!` : 'เคลียร์ศัตรูครบทุกตัว!';
      showBattleEnd('VICTORY!', `ทำดาเมจรวม ${battleState.totalDamage.toLocaleString()} ${clearNote}`);
      return { advanced: false, ended: true };
    } finally {
      battleState._defeatCheckInFlight = false;
    }
  }

  function fxPop(unit, text, color) {
    const w = canvas?.width || 400, h = canvas?.height || 300;
    spawnFloatingText(unit.pos.x * w, unit.pos.y * h - 58, text, color, 14);
  }

  async function triggerPlayerAttack(slotIdx, tier) {
    if (window.PvpLive && !window.PvpLive.host) return window.PvpLive.move(slotIdx, tier);
    if (window.Coop && !window.Coop.allow(slotIdx, tier)) return;
    if (cutsceneBusy()) return;
    if (battleState.phase === 'ENDED' || battleState.battleEnded || battleState.attackLock || battleState.busy || battleState.isAnimating) return;
    const attacker = battleState.party[slotIdx];
    if (battleState.pvp?.extra === 'P') tier = 'normal';
    const atkCfg = attacker?.attacks?.[tier];
    if (!attacker || attacker.hp <= 0 || attacker.actedThisTurn || !atkCfg || attacker.ki < Number(atkCfg.kiCost || 0)) return;

    let target = battleState.enemies[battleState.selectedEnemyIndex];
    if (!target || target.hp <= 0) {
      const aliveIdx = battleState.enemies.findIndex((e) => e && e.hp > 0);
      if (aliveIdx === -1) {
        if (areAllEnemiesDefeated() && !battleState._victoryModalShown) {
          battleState.attackLock = battleState.busy = battleState.isAnimating = true;
          battleState.phase = 'ANIMATING';
          let nextPhase = 'ENDED';
          try {
            const res = await resolveVictoryOrAdvanceWave();
            nextPhase = res.ended ? 'ENDED' : 'PLAYER_TURN';
          } finally {
            releaseCombatLocks(nextPhase);
          }
          return;
        }
        return releaseCombatLocks('ENDED');
      }
      battleState.selectedEnemyIndex = aliveIdx;
      target = battleState.enemies[aliveIdx];
    }

    // ศัตรูยั่วยุอยู่: บังคับเป้าหมายไปที่ตัวยั่วยุ
    const taunters = tauntingEnemies();
    if (taunters.length && !taunters.includes(target)) {
      target = taunters[0];
      battleState.selectedEnemyIndex = battleState.enemies.indexOf(target);
    }

    battleState.attackLock = battleState.busy = battleState.isAnimating = true;
    battleState.phase = 'ANIMATING';
    battleState.selectedSlotIndex = slotIdx;

    let nextPhase = 'PLAYER_TURN';
    const w = canvas?.width || 400, h = canvas?.height || 300;
    const startX = attacker.homePos.x * w, startY = attacker.homePos.y * h;
    const tierAnimMap = window.TIER_TO_ANIM_KEY || FALLBACK_TIER_ANIM;

    try {
      const aliveAllies = battleState.party.filter((m) => m?.hp > 0);
      const actedCount = aliveAllies.filter((m) => m.actedThisTurn).length;
      const remCount = aliveAllies.filter((m) => !m.actedThisTurn || m === attacker).length;
      const attackOrder = actedCount === 0 ? 'first' : (remCount <= 1 ? 'last' : 'middle');

      attacker.ki = Math.max(0, attacker.ki - Number(atkCfg.kiCost || 0));
      attacker.actedThisTurn = true;
      syncUnitHpAlias(attacker, 'toCurrentHp');
      renderPartyHUD();

      const skillCtx = { attackOrder, attackTier: tier, targetUnit: target, turnNumber: battleState.turnNumber };
      await safeTriggerSkills(attacker, 'on_attack', skillCtx);
      if (tier === 'super' || tier === 'ultra') await safeTriggerSkills(attacker, 'on_super_attack', skillCtx);
      syncUnitHpAlias(attacker, 'toHp');

      if (areAllEnemiesDefeated()) {
        const res = await resolveVictoryOrAdvanceWave();
        nextPhase = res.ended ? 'ENDED' : 'PLAYER_TURN';
        return;
      }

      if (tier === 'ultra' && (atkCfg.cutscene?.enabled ?? true)) {
        await playCenterCutscene(attacker, atkCfg.name, atkCfg.cutsceneMs || 2000, atkCfg.cutscene);
      }

      if (tier === 'super' || tier === 'ultra') {
        await safeExecuteActionEffect(attacker, tier, atkCfg, target);
      }
      if (atkCfg.action_effect && typeof window.applyMoveActionEffect === 'function') {
        const aliveEnemies = battleState.enemies.filter((e) => e && e.hp > 0);
        battleState.party.forEach((m) => syncUnitHpAlias(m, 'toCurrentHp'));
        aliveEnemies.forEach((e) => syncUnitHpAlias(e, 'toCurrentHp'));
        window.applyMoveActionEffect(atkCfg, attacker, {
          turnNumber: battleState.turnNumber,
          allies: aliveAllies,
          enemies: aliveEnemies
        });
        battleState.party.forEach((m) => syncUnitHpAlias(m, 'toHp'));
        aliveEnemies.forEach((e) => syncUnitHpAlias(e, 'toHp'));
      }

      window.SkillFx?.applySelf(atkCfg, attacker, battleState.turnNumber, fxPop);
      if (window.Charge?.isCharge(attacker, tier)) window.Charge.add(attacker);
      await window.Charge?.release(attacker, tier);
      const moveMult = window.Charge?.isCharge(attacker, tier) ? 0 : resolveAttackMultiplier(atkCfg, tier);
      const dealsDamage = moveMult > 0;
      const targetsToHit = dealsDamage ? resolveTargetsForAttackTier(tier, atkCfg, target) : [];

      if (dealsDamage && targetsToHit.length > 0) {
        const anchorTarget = targetsToHit[0];
        await animateMove(attacker, startX, startY, Math.min(w * 0.86, anchorTarget.pos.x * w - 72), anchorTarget.pos.y * h, 200);
        const playedAnimMs = safeSetAnim(attacker, tierAnimMap[tier] || 'normal_atk', tier === 'normal' ? 360 : 750);

        if (atkCfg.vfxType === 'punch') {
          targetsToHit.forEach((t) => {
            spawnShockwave(t.pos.x * w, t.pos.y * h, '#fef08a', 48);
            spawnHitSparkles(t.pos.x * w, t.pos.y * h, '#facc15', 16);
          });
          if (playedAnimMs > 0) await sleep(Math.min(4000, playedAnimMs)); // รอท่าเล่นครบทุกเฟรมก่อนดาเมจลง
        } else {
          await Promise.all([
            ...targetsToHit.map((t) => launchProjectileEffect(attacker, t, atkCfg.vfxType, targetsToHit.length > 1 ? 1.25 : (tier === 'ultra' ? 1.55 : 1.05))),
            playedAnimMs > 0 ? sleep(Math.min(4000, playedAnimMs)) : Promise.resolve() // ศัตรูโดนดาเมจ/ตาย หลังท่าเล่นจบ
          ]);
        }

        let anyCrit = false;
        const effStats = safeGetEffectiveStats(attacker);
        const effectiveAtk = getEffectiveAtkValue(attacker, effStats);
        const ultraBonusMult = tier === 'ultra' ? (1 + Math.max(0, Number(attacker.ultraMultBonus ?? effStats?.ultraMultBonus ?? 0))) : 1.0;

        const hits = attacker.kaioken ? 2 : 1;
        const dodged = new Set();
        for (let hit = 0; hit < hits; hit++) {
          if (hit) { // เล่นท่าตีซ้ำให้เห็นว่าเป็นครั้งที่ 2
            await sleep(220);
            await waitAnimEnd(attacker);
            safeSetAnim(attacker, 'idle', 0);
            const again = safeSetAnim(attacker, tierAnimMap[tier] || 'normal_atk', 360);
            if (atkCfg.vfxType === 'punch') {
              targetsToHit.forEach((t) => spawnShockwave(t.pos.x * w, t.pos.y * h, '#ef4444', 56));
              await sleep(Math.min(360, again || 300));
            } else {
              await Promise.all(targetsToHit.map((t) => launchProjectileEffect(attacker, t, atkCfg.vfxType, 1.1)));
            }
            targetsToHit.forEach((t) => fxPop(t, 'HIT x2', '#ef4444'));
          }
          for (const enemy of targetsToHit) {
          if (enemy.hp <= 0 || attacker.hp <= 0) continue;
          enemy.isEnemy = true;
          const enemyEff = safeGetEffectiveStats(enemy);
          const missPct = Math.min(95, Number(enemyEff?.dodgePct ?? 0) + Number(enemy.tempDodgeRate ?? 0) + Number(effStats?.enemyMissPct ?? 0) + Number(attacker.enemyMissRatePct ?? 0));
          // ยาแม่นยำ: จำกัดโอกาสพลาดไม่ให้เกิน 10%
          const hitFloor = window.Items?.hit?.(attacker) || 0;
          if (!attacker._sureHit && !(enemy.stunTurns > 0) && Math.random() * 100 < (hitFloor ? Math.min(missPct, 100 - hitFloor) : missPct)) {
            dodged.add(enemy);
            safeSetAnim(enemy, 'dodge', 800);
            spawnFloatingText(enemy.pos.x * w, enemy.pos.y * h - 32, 'DODGE!', '#38bdf8', 16);
            await safeRunSkillFeedback(enemy, 'on_dodge', { sourceAttacker: attacker });
            if (enemy.counter?.pct > 0 && attacker.hp > 0) {
              const counterDmg = Math.round(getEffectiveAtkValue(enemy, enemyEff) * enemy.counter.pct / 100 *
                (1 - getTargetDamageReductionPct(attacker, effStats) / 100));
              attacker.hp = attacker.currentHp = Math.max(0, attacker.hp - counterDmg);
              fxPop(attacker, `COUNTER! -${counterDmg}`, '#ef4444');
              window.SkillAddon?.counterFx();
              renderPartyHUD();
              if (attacker.hp <= 0) await safeHandleKoCascade(attacker, enemy, null);
            }
            continue;
          }
          const rpsMatch = safeGetRpsMultiplier(attacker.rpsType, enemy.rpsType);
          const critChance = tier === 'ultra' ? Math.min(100, (effStats.critRatePct ?? 10) + (attacker.tempCritRate || 0) + 35) : Math.min(100, (effStats.critRatePct ?? 10) + (attacker.tempCritRate || 0));
          const isCrit = Math.random() < critChance / 100;
          const drPct = getTargetDamageReductionPct(enemy, enemyEff);
          const critMult = (effStats.critDmgMult ?? 1.5) + (attacker.tempCritDmg || 0);
          let rawDmg = Math.max(50, Math.round(
            effectiveAtk * moveMult * ultraBonusMult * rpsMatch.mult * (window.SkillAddon?.damageMult(attacker, enemy, tier) ?? 1) *
            (1 - drPct / 100) * (0.92 + Math.random() * 0.16) * (isCrit ? critMult : 1.0)
          ));

          if (window.SkillAddon?.intercept(enemy, attacker, tier)) rawDmg = 0;
          if (window.Coop && rawDmg > 0) rawDmg = Math.round(rawDmg * window.Coop.combo()); // คอมโบคู่หู (เฉพาะ Raid Battle)
          enemy.hp = Math.max(0, enemy.hp - rawDmg);
          enemy.currentHp = enemy.hp;
          enemy.flashTimer = isCrit ? 340 : 200;
          if (enemy.hp > 0) enemy.ki = Math.min(enemy.maxKi, (enemy.ki || 0) + Number(enemy.statusCfg?.hurt?.ki_gain_on_hit ?? 45));
          safeSetAnim(enemy, 'hurt', isCrit ? 480 : 320);
          battleState.totalDamage += rawDmg;
          window.SkillAddon?.onDamage(attacker, rawDmg, enemy, tier);

          const ex = enemy.pos.x * w + (Math.random() * 24 - 12), ey = enemy.pos.y * h - 32;
          if (isCrit) {
            anyCrit = true;
            triggerCriticalHitEffect(enemy.pos.x * w, enemy.pos.y * h - 10, true);
            spawnFloatingText(ex, ey - 22, `CRIT! ${rawDmg.toLocaleString()}`, '#fde047', 23);
            if (rpsMatch.relation !== 'EVEN') spawnFloatingText(ex, ey - 44, rpsMatch.label, rpsMatch.relation === 'ADVANTAGE' ? '#4ade80' : '#cbd5e1', 13);
          } else {
            const suffix = rpsMatch.relation === 'ADVANTAGE' ? ' (ชนะทาง!)' : rpsMatch.relation === 'DISADVANTAGE' ? ' (แพ้ทาง)' : '';
            const color = rpsMatch.relation === 'ADVANTAGE' ? '#4ade80' : rpsMatch.relation === 'DISADVANTAGE' ? '#cbd5e1' : (tier === 'ultra' ? '#fde047' : tier === 'super' ? '#fb923c' : '#ffffff');
            spawnFloatingText(ex, ey, `${rawDmg.toLocaleString()}${suffix}`, color, tier === 'ultra' ? 21 : tier === 'super' ? 18 : 16);
          }

          if (enemy.hp > 0) await safeRunSkillFeedback(enemy, 'on_hit', { sourceAttacker: attacker, attackTier: tier });
          else {
            await safeHandleKoCascade(enemy, attacker, null);
            await safeTriggerFieldSkills({ countLastAllyStep: false });
          }
        }

        }
        window.SkillFx?.applyHit(atkCfg, targetsToHit.filter((e) => !dodged.has(e) && !window.Charge?.shielded(e)), battleState.party, fxPop);
        attacker._chargeBoost = 1;
        attacker._sureHit = false;

        battleState.screenShake = Math.max(battleState.screenShake, anyCrit ? 14 : tier === 'ultra' ? 12 : tier === 'super' ? 7 : 3);
        updatePhaseUI();
        renderPartyHUD();

        await sleep(180);
        await waitAnimEnd(attacker);
        safeSetAnim(attacker, 'idle', 0);
        await animateMove(attacker, attacker.pos.x * w, attacker.pos.y * h, startX, startY, 200);
        Object.assign(attacker.pos, attacker.homePos);
      } else {
        safeSetAnim(attacker, tierAnimMap[tier] || 'super_atk', 520);
        await waitAnimEnd(attacker);
        safeSetAnim(attacker, 'idle', 0);
        renderPartyHUD();
      }

      battleState.party.forEach((ally, i) => {
        if (i !== slotIdx && ally.hp > 0) ally.ki = Math.min(ally.maxKi, ally.ki + (tier === 'ultra' ? 95 : 55));
      });
      await safeTriggerFieldSkills({ countLastAllyStep: false });

      if (areAllEnemiesDefeated()) {
        const res = await resolveVictoryOrAdvanceWave();
        nextPhase = res.ended ? 'ENDED' : 'PLAYER_TURN';
        return;
      }
      if (partyWiped()) {
        nextPhase = 'ENDED';
        showBattleEnd('DEFEAT', 'ทีมนักรบพ่ายแพ้ในเทิร์นนี้ ลองกดเริ่มด่านใหม่ได้เลย');
        return;
      }

      const aliveMembers = battleState.party.filter((m) => m.hp > 0);
      if (battleState.pvp) pvpUsed('P');
      if (battleState.pvp ? pvpNext() !== 'P' : aliveMembers.every((m) => m.actedThisTurn)) nextPhase = 'ENEMY_TURN';
      else {
        const nextIdx = battleState.party.findIndex((m) => m.hp > 0 && !m.actedThisTurn);
        if (nextIdx !== -1) battleState.selectedSlotIndex = nextIdx;
      }
    } catch (err) {
      console.error('Error during player attack sequence:', err);
      safeSetAnim(attacker, 'idle', 0);
    } finally {
      releaseCombatLocks(nextPhase);
    }

    if (nextPhase === 'ENEMY_TURN') await runEnemyTurn();
    else if (nextPhase === 'PLAYER_TURN' && battleState.autoBattle) setTimeout(runAutoStep, 360);
  }

  function isEnemyBardockLastSaiyan(unit, skillName = '', bannerCfg = null) {
    if (!unit?.isEnemy) return false;
    const idAndName = `${unit.dbId || ''} ${unit.id || ''} ${unit.baseName || ''} ${unit.name || ''}`.toLowerCase();
    const skillText = `${skillName || ''} ${bannerCfg?.title || ''} ${bannerCfg?.skillName || ''}`.toLowerCase();
    return idAndName.includes('bardock') && skillText.includes('last saiyan');
  }

  function findBardockDbEntry(enemy) {
    const db = window.CHARACTERS_DB;
    if (!db || typeof db !== 'object') return null;
    const matched = findCharacterDbEntry(enemy);
    if (matched) return matched;
    return Object.values(db).find((entry) =>
      `${entry?.id || ''} ${entry?.name || ''}`.toLowerCase().includes('bardock')
    ) || null;
  }

  function collectBardockImages(enemy, dbEntry, fallback) {
    const firstFrame = (anim) => {
      if (!anim) return null;
      if (Array.isArray(anim)) return typeof anim[0] === 'string' ? anim[0] : anim[0]?.src || null;
      if (Array.isArray(anim.frames) && anim.frames.length) {
        return typeof anim.frames[0] === 'string' ? anim.frames[0] : anim.frames[0]?.src || null;
      }
      return typeof anim.src === 'string' ? anim.src : null;
    };

    const candidates = [
      enemy?.customPortrait,
      enemy?.portrait,
      enemy?.idleSprite,
      enemy?.sprite,
      enemy?.image,
      dbEntry?.sprites?.portrait,
      dbEntry?.sprites?.idle,
      firstFrame(dbEntry?.animations?.idle),
      firstFrame(dbEntry?.animations?.super_atk),
      firstFrame(dbEntry?.animations?.ultra_super),
      safePortrait(dbEntry?.id || 'bardock'),
      fallback
    ].filter((src) => typeof src === 'string' && src.trim().length > 0);

    return [...new Set(candidates)];
  }

  function resolveEnemyOwnImages(enemy, dbEntry, fallback) {
    if (isEnemyBardockLastSaiyan(enemy)) {
      const bEntry = dbEntry || findBardockDbEntry(enemy);
      return collectBardockImages(enemy, bEntry, fallback);
    }
    const candidates = [
      enemy?.customPortrait,
      enemy?.portrait,
      enemy?.idleSprite,
      dbEntry?.sprites?.portrait,
      fallback
    ].filter((src) => typeof src === 'string' && src.trim().length > 0);
    return candidates.slice(0, 1); // ตัวเลือกที่เหลือเป็นแค่ตัวสำรอง ไม่ใช่ภาพที่ต้องเล่นต่อ
  }

  function resolveCutsceneImageList(character, cfg) {
    const dbEntry = findCharacterDbEntry(character);
    const ultraCut = dbEntry?.attacks?.ultra_super?.cutscene || {};
    const specCut = dbEntry?.special_skill_cutscene || {};
    const mode = String(
      cfg?.image_source ||
      ultraCut.image_source ||
      specCut.default_image_source ||
      'portrait'
    ).trim();
    const fallback = safePortrait(character);

    if (character?.isEnemy && !isEnemyBardockLastSaiyan(character, cfg?.title, cfg)) {
      if (mode === 'special_custom') {
        const imgs = pickNonEmptyImageList(cfg?.custom_images, cfg?.banner_images, specCut.banner_images);
        if (imgs) return imgs;
      }
      if (mode === 'ultra_banner_gallery') {
        const imgs = pickNonEmptyImageList(cfg?.banner_images, ultraCut.banner_images);
        if (imgs) return imgs;
      }
      if (mode === 'last_frame') {
        const frames = dbEntry?.animations?.ultra_super?.frames;
        if (Array.isArray(frames) && frames.length) {
          const last = typeof frames[frames.length - 1] === 'string'
            ? frames[frames.length - 1]
            : frames[frames.length - 1]?.src;
          if (last) return [last];
        }
      }
      return resolveEnemyOwnImages(character, dbEntry, fallback);
    }

    if (isEnemyBardockLastSaiyan(character, cfg?.title, cfg)) {
      return collectBardockImages(character, dbEntry || findBardockDbEntry(character), fallback);
    }

    if (mode === 'special_custom') {
      const imgs = pickNonEmptyImageList(cfg?.custom_images, cfg?.banner_images, specCut.banner_images);
      if (imgs) return imgs;
    }
    if (mode === 'ultra_banner_gallery') {
      const imgs = pickNonEmptyImageList(cfg?.banner_images, ultraCut.banner_images);
      if (imgs) return imgs;
    }
    if (mode === 'last_frame') {
      const frames = dbEntry?.animations?.ultra_super?.frames;
      if (Array.isArray(frames) && frames.length) {
        const last = typeof frames[frames.length - 1] === 'string'
          ? frames[frames.length - 1]
          : frames[frames.length - 1]?.src;
        if (last) return [last];
      }
    }

    const portraitSrc =
      character?.customPortrait ||
      (mode === 'portrait' ? dbEntry?.sprites?.portrait : character?.idleSprite) ||
      dbEntry?.sprites?.portrait ||
      fallback;
    return [portraitSrc];
  }

  function playEnemySkillBanner(enemy, skillName, durationMs = 1500, bannerCfg = null) {
    if (!enemy) return Promise.resolve();
    const cid = enemy.dbId || enemy.id;
    const isBardockLastSaiyan = isEnemyBardockLastSaiyan(enemy, skillName, bannerCfg);
    const dbEntry = isBardockLastSaiyan
      ? findBardockDbEntry(enemy)
      : findCharacterDbEntry(enemy);
    const specCut = dbEntry?.special_skill_cutscene || {};

    const enemyImg = isBardockLastSaiyan
      ? collectBardockImages(enemy, dbEntry, safePortrait({ ...enemy, dbId: dbEntry?.id || cid || 'bardock' }))[0]
      : (enemy.customPortrait || enemy.portrait || enemy.idleSprite || dbEntry?.sprites?.portrait || null);

    if (isBardockLastSaiyan && enemyImg) {
      enemy.customPortrait = enemy.customPortrait || enemyImg;
      enemy.portrait = enemy.portrait || enemyImg;
      if (!enemy.idleSprite && dbEntry?.sprites?.idle) {
        enemy.idleSprite = dbEntry.sprites.idle;
      }
    }

    const customBannerList = isBardockLastSaiyan
      ? []
      : (pickNonEmptyImageList(
          bannerCfg?.custom_images,
          bannerCfg?.banner_images,
          specCut.banner_images
        ) || []);

    const resolvedMode = isBardockLastSaiyan
      ? 'portrait'
      : (bannerCfg?.image_source || specCut.default_image_source || (customBannerList.length ? 'special_custom' : 'portrait'));

    const taggedEnemy = {
      ...enemy,
      id: enemy.id || cid,
      dbId: dbEntry?.id || cid || enemy.id,
      name: enemy.baseName || enemy.name || dbEntry?.name || 'ENEMY',
      customPortrait: enemyImg,
      portrait: enemyImg,
      isEnemy: true
    };
    const cleanTitle = String(skillName || bannerCfg?.title || 'SPECIAL SKILL').trim();

    return playCenterCutscene(taggedEnemy, cleanTitle, durationMs, {
      ...(bannerCfg || {}),
      banner_images: customBannerList,
      custom_images: customBannerList,
      image_source: resolvedMode
    });
  }

  function playPostBannerSequence(character, postCfg) {
    return new Promise((resolve) => {
      if (!postCfg?.enabled || postCfg.source === 'none') return resolve();
      const dbEntry = findCharacterDbEntry(character);
      const globalPost = dbEntry?.attacks?.ultra_super?.cutscene?.post_banner || {};
      const srcMode = postCfg.source === 'inherit_global' ? (globalPost.source || 'post_gallery') : (postCfg.source || 'post_gallery');

      const sourceMap = {
        post_gallery: postCfg.images?.length ? postCfg.images : globalPost.images,
        anim_super_atk: dbEntry?.animations?.super_atk?.frames,
        anim_ultra_super: dbEntry?.animations?.ultra_super?.frames,
        anim_normal_atk: dbEntry?.animations?.normal_atk?.frames,
        portrait: (character.customPortrait || dbEntry?.sprites?.portrait) ? [character.customPortrait || dbEntry?.sprites?.portrait] : []
      };
      const urls = sourceMap[srcMode] || postCfg.images || [];
      const overlay = document.getElementById('postCutsceneOverlay'), imgEl = document.getElementById('postCutsceneArtwork');
      if (!urls.length || !overlay || !imgEl) return resolve();

      const durationMs = Math.max(300, Number(postCfg.duration_ms ?? globalPost.duration_ms ?? 1200));
      imgEl.style.setProperty('--post-duration', `${durationMs}ms`);
      imgEl.classList.remove('post-cutscene-active');
      void imgEl.offsetWidth;
      imgEl.classList.add('post-cutscene-active');

      let idx = 0;
      imgEl.onerror = () => { imgEl.onerror = null; imgEl.src = safePortrait(character); };
      if (urls.length === 1 && window.loadCutsceneAnimation) {
        imgEl.removeAttribute('src');
        window.loadCutsceneAnimation(urls[0]).then((a) => { imgEl.src = a.url; });
      } else {
        imgEl.src = urls[0];
      }

      const capEl = document.getElementById('postCutsceneCaption');
      const captionText = String(postCfg.caption ?? globalPost.caption ?? '').trim();
      if (capEl) {
        capEl.textContent = captionText;
        capEl.classList.toggle('hidden', !captionText);
      }
      overlay.classList.remove('hidden');

      const timer = urls.length > 1 ? setInterval(() => { imgEl.src = urls[idx = (idx + 1) % urls.length]; }, Math.max(120, Math.floor(durationMs / urls.length))) : null;
      const finish = () => { clearInterval(timer); clearTimeout(endTimer); battleState.stopPostBanner = null; overlay.classList.add('hidden'); resolve(); };
      const endTimer = setTimeout(finish, durationMs);
      battleState.stopPostBanner = finish;
    });
  }

  function playCenterCutscene(character, attackName, durationMs, cutsceneCfg = null) {
    return new Promise((resolve) => {
      const overlay = document.getElementById('ultraCutsceneOverlay'), bar = document.getElementById('ultraCutsceneBar'), art = document.getElementById('cutsceneArtwork');
      if (!overlay || !bar || !art) return resolve();

      const dbEntry = findCharacterDbEntry(character);
      const rpsCfg = safeGetRpsCfg(character.rpsType);
      const baseCutCfg = character?.isEnemy ? {} : (dbEntry?.attacks?.ultra_super?.cutscene || {});
      const mergedCfg = { ...baseCutCfg, ...(cutsceneCfg || {}) };
      const effectiveDuration = Number(mergedCfg.duration_ms ?? durationMs ?? 2000);

      if (mergedCfg.shake_screen) battleState.screenShake = Math.max(battleState.screenShake, 8);
      document.documentElement.style.setProperty('--cut-duration', `${effectiveDuration}ms`);
      bar.style.background = rpsCfg.barBg || 'rgba(15, 23, 42, 0.92)';
      bar.style.borderColor = mergedCfg.theme_color || rpsCfg.border || '#facc15';

      const badge = document.getElementById('cutsceneRarityBadge');
      if (badge) { badge.className = `text-[10px] font-extrabold px-2 py-0.5 rounded ${rpsCfg.badgeBg || 'bg-amber-500 text-slate-950'}`; badge.textContent = `${rpsCfg.icon} ${rpsCfg.label}`; }
      const nameEl = document.getElementById('cutsceneCharName');
      if (nameEl) nameEl.textContent = (character.baseName || character.name).toUpperCase();
      const titleEl = document.getElementById('cutsceneAttackTitle');
      if (titleEl) titleEl.textContent = `${attackName}!`;

      const bannerUrls = resolveCutsceneImageList(character, mergedCfg);
      let bIdx = 0;
      art.onerror = () => { art.onerror = null; art.src = safePortrait(character); };
      if (bannerUrls.length === 1 && window.loadCutsceneAnimation) {
        art.removeAttribute('src');
        window.loadCutsceneAnimation(bannerUrls[0]).then((a) => { art.src = a.url; });
      } else {
        art.src = bannerUrls[0];
      }

      bar.classList.remove('cutscene-bar-active');
      art.classList.remove('cutscene-art-active');
      void bar.offsetWidth;
      bar.classList.add('cutscene-bar-active');
      art.classList.add('cutscene-art-active');
      overlay.classList.remove('hidden');

      const cycle = bannerUrls.length > 1 ? setInterval(() => { art.src = bannerUrls[bIdx = (bIdx + 1) % bannerUrls.length]; }, Math.max(150, Math.floor(effectiveDuration / bannerUrls.length))) : null;
      clearTimeout(battleState.cutsceneTimer);
      battleState.cutsceneTimer = setTimeout(async () => {
        clearInterval(cycle);
        overlay.classList.add('hidden');
        const skipPost = safeCall('shouldSkipPostBannerOnUltra', [character, mergedCfg.post_banner], false);
        if (mergedCfg.post_banner?.enabled && !skipPost) {
          await playPostBannerSequence(character, mergedCfg.post_banner);
        }
        window.hideCutsceneSkip?.();
        resolve();
      }, effectiveDuration);
      window.showCutsceneSkip?.(() => {
        clearTimeout(battleState.cutsceneTimer);
        clearInterval(cycle);
        overlay.classList.add('hidden');
        battleState.stopPostBanner?.();
        resolve();
      });
    });
  }

  const isPvpStage = () => String((battleState.stagePayload || readSelectedStagePayload())?.id || '').startsWith('pvp');

  // ===== PVP: ตีทีละตัว สลับลำดับ A B B A A B = 1 เทิร์น =====
  function pvpStart() {
    battleState.pvp = null;
    if (!isPvpStage()) return;
    if (window.PvpLive && !window.PvpLive.host) { // guest รอสถานะจาก host
      battleState.pvp = { order: [], i: 0 };
      battleState.phase = 'ENEMY_TURN';
      return;
    }
    let p = 0, e = 0;
    battleState.party.forEach((m, i) => {
      const foe = battleState.enemies[i];
      if (!m || !foe) return;
      const rel = safeGetRpsMultiplier(m.rpsType, foe.rpsType).relation;
      p += rel === 'ADVANTAGE' ? 2 : rel === 'EVEN' ? 1 : 0;
      e += rel === 'ADVANTAGE' ? 0 : rel === 'EVEN' ? 1 : 2;
    });
    const a = p > e || (p === e && Math.random() < 0.5) ? 'P' : 'E', b = a === 'P' ? 'E' : 'P';
    const info = (u) => ({ name: u.baseName || u.name, rps: u.rpsType });
    const rows = [];
    battleState.party.forEach((m, i) => {
      const foe = battleState.enemies[i];
      if (!m || !foe) return;
      const rel = safeGetRpsMultiplier(m.rpsType, foe.rpsType).relation;
      rows.push({ a: info(m), b: info(foe), p: rel === 'ADVANTAGE' ? 2 : rel === 'EVEN' ? 1 : 0, e: rel === 'ADVANTAGE' ? 0 : rel === 'EVEN' ? 1 : 2 });
    });
    battleState.pvp = { order: [a, b, b, a, a, b], i: 0, last: null, streak: 0, extraUsed: false, extra: null,
      calc: { rows, p, e, first: a } };
    battleState.enemies.forEach((x) => { x.pvpActed = false; });
    updatePhaseUI();
  }

  // ===== ลำดับตา (ใช้ร่วมกันทั้งการเล่นจริงและหลอดด้านบน) =====
  // เหลือคนเดียวเจอ 3 ตัว: ฝั่ง 3 ตัวตีติดกันได้ไม่เกิน 2 และตัวคนเดียวได้ตาโบนัส (ตีปกติ) เทิร์นละ 1 ครั้ง
  function pvpPick(st) {
    const other = (x) => (x === 'P' ? 'E' : 'P');
    const lone = ['P', 'E'].find((x) => st[x].alive === 1 && st[other(x)].alive === 3);
    if (lone) {
      const big = other(lone);
      if (st[big].left && !(st.last === big && st.streak >= 2)) return { side: big };
      if (st[lone].left) return { side: lone };
      if (!st.extraUsed && st[lone].canExtra) return { side: lone, extra: true };
      return st[big].left ? { side: big } : null;
    }
    for (let i = st.i; i < st.order.length; i++) if (st[st.order[i]].left) return { side: st.order[i], i };
    const next = st.last ? other(st.last) : st.order[0];
    const side = [next, other(next)].find((x) => st[x].left);
    return side ? { side, i: st.order.length } : null;
  }

  function pvpState() {
    const q = battleState.pvp;
    const count = (list, flag) => {
      const alive = list.filter((u) => u && u.hp > 0);
      return { alive: alive.length, left: alive.filter((u) => !u[flag]).length,
        canExtra: alive.length === 1 && !(alive[0].stunTurns > 0) && alive[0]._stunnedTurn !== battleState.turnNumber };
    };
    return { order: q.order, i: q.i, last: q.last, streak: q.streak, extraUsed: q.extraUsed,
      P: count(battleState.party, 'actedThisTurn'), E: count(battleState.enemies, 'pvpActed') };
  }

  // ฝั่งที่ได้ตีช่องถัดไป (null = ครบเทิร์น)
  function pvpNext() {
    const q = battleState.pvp;
    battleState.party.forEach((m) => {
      if (m.hp > 0 && !m.actedThisTurn && m.stunTurns > 0) { m.stunTurns -= 1; m.actedThisTurn = true; m._stunnedTurn = battleState.turnNumber; fxPop(m, 'สตั๊น! ขยับไม่ได้', '#fde047'); }
    });
    const r = pvpPick(pvpState());
    if (!r) return null;
    if (r.i != null) q.i = r.i;
    if (r.extra) {
      q.extraUsed = true;
      q.extra = r.side;
      const u = (r.side === 'P' ? battleState.party : battleState.enemies).find((x) => x.hp > 0);
      u[r.side === 'P' ? 'actedThisTurn' : 'pvpActed'] = false;
    }
    return r.side;
  }

  function pvpUsed(side) {
    const q = battleState.pvp;
    q.i++;
    q.streak = q.last === side ? q.streak + 1 : 1;
    q.last = side;
    if (q.extra === side) q.extra = null;
  }

  // รายการตาต่อจากนี้: P/E = ฝั่ง, p/e = ตาโบนัส, | = ขึ้นเทิร์นใหม่
  function pvpPreview(n = 6) {
    const q = battleState.pvp;
    if (!q?.order?.length) return [];
    const st = pvpState(), out = [];
    let extraNow = q.extra, shown = 0, guard = 0;
    while (shown < n && guard++ < 30) {
      const r = extraNow ? { side: extraNow, extra: true, now: true } : pvpPick(st);
      if (!r) {
        if (!st.P.alive || !st.E.alive) break;
        st.i = 0; st.extraUsed = false;
        ['P', 'E'].forEach((x) => { st[x].left = st[x].alive; st[x].canExtra = st[x].alive === 1; });
        out.push('|');
        continue;
      }
      extraNow = null;
      out.push(r.extra ? r.side.toLowerCase() : r.side);
      shown++;
      if (r.extra) { st.extraUsed = true; if (r.now) st[r.side].left--; } else st[r.side].left--;
      if (r.i != null) st.i = r.i;
      st.i++;
      st.streak = st.last === r.side ? st.streak + 1 : 1;
      st.last = r.side;
    }
    return out;
  }

  function pvpBar() {
    if (!battleState.pvp) return;
    const q = window.PvpLive && !window.PvpLive.host ? battleState.pvpQ || [] : pvpPreview();
    let el = document.getElementById('pvpOrderBar');
    if (!el) {
      el = document.createElement('div');
      el.id = 'pvpOrderBar';
      el.style.cssText = 'position:absolute;top:46px;left:50%;transform:translateX(-50%);z-index:27;pointer-events:none;display:flex;align-items:center;gap:3px;white-space:nowrap;padding:3px 6px;border-radius:999px;background:rgba(2,6,23,.75);color:#fff;font:800 11px Kanit,sans-serif';
      document.getElementById('topArena')?.appendChild(el);
    }
    el.hidden = !q.length || battleState.battleEnded;
    // วางใต้ป้าย TURN เสมอ ไม่ว่าจอจะขนาดไหน
    const badge = document.getElementById('turnBadge'), arena = document.getElementById('topArena');
    if (badge && arena) el.style.top = `${Math.max(46, badge.getBoundingClientRect().bottom - arena.getBoundingClientRect().top + 6)}px`;
    let first = true;
    const html = q.map((x) => {
      if (x === '|') return '<span style="opacity:.6">┃</span>';
      const mine = x.toUpperCase() === 'P';
      const css = `padding:1px 6px;border-radius:999px;background:${mine ? '#15803d' : '#b91c1c'};${first ? 'border:2px solid #fde047;font-size:13px' : 'opacity:.85'}`;
      first = false;
      return `<span style="${css}">${mine ? 'เรา' : 'ศัตรู'}${x === x.toLowerCase() ? '★' : ''}</span>`;
    }).join('');
    if (el.innerHTML !== html) el.innerHTML = html;
  }
  setInterval(pvpBar, 300);

  // หน้าแสดงแต้มคนเปิดก่อน
  // เครื่องรับ: โหลดเสร็จแล้วบอกเครื่องหลัก และค้างหน้าโหลดไว้จนเครื่องหลักพร้อม
  async function pvpGuestLoad(ready) {
    const screen = showLoading();
    const until = Date.now() + 40000;
    while (!(battleState.party.length && battleState.enemies.length) && Date.now() < until) await sleep(200);
    await preloadBattle(screen);
    screen.set(1, 'โหลดครบแล้ว รอคู่แข่ง...');
    ready();
    battleState.pvpScreen = screen;
    setTimeout(screen.close, PVP_LOAD_LIMIT_MS);
  }

  function showInitiative(c) {
    const icon = (r) => ({ rock: '✊', paper: '✋', scissors: '✌️' })[r] || '';
    const el = document.body.appendChild(document.createElement('div'));
    el.style.cssText = 'position:fixed;inset:0;z-index:99999;display:flex;align-items:center;justify-content:center;background:rgba(2,6,23,.92);color:#fff;font:700 14px/1.6 Kanit,sans-serif';
    const box = el.appendChild(document.createElement('div'));
    box.style.cssText = 'width:min(92%,380px);text-align:center';
    const line = (text, css) => { const d = box.appendChild(document.createElement('div')); d.textContent = text; d.style.cssText = css || ''; };
    line('ใครได้เปิดก่อน', 'font-size:22px;color:#fde047');
    line('ชนะธาตุ 2 แต้ม • เสมอได้ฝั่งละ 1', 'opacity:.7;font-size:12px');
    c.rows.forEach((r) => line(`${icon(r.a.rps)} ${r.a.name}  ${r.p} - ${r.e}  ${r.b.name} ${icon(r.b.rps)}`, 'margin-top:8px'));
    line(`เรา ${c.p} - ${c.e} ศัตรู`, 'font-size:24px;margin-top:12px');
    line(`${c.first === 'P' ? 'เรา' : 'ศัตรู'}ได้ตีก่อน${c.p === c.e ? ' (แต้มเท่ากัน สุ่ม)' : ''}`, `font-size:20px;color:${c.first === 'P' ? '#4ade80' : '#f87171'}`);
    return new Promise((done) => setTimeout(() => { el.remove(); done(); }, 5000));
  }

  // ===== หน้าโหลดก่อนเข้าห้องแข่ง: โหลดคัตซีนของทุกตัวในสนามให้ครบก่อน =====
  const PVP_LOAD_LIMIT_MS = 90000;

  function pvpAssetList() {
    const seen = new Set(), files = new Set();
    const addCharacter = (entry) => {
      if (!entry || seen.has(entry.id)) return;
      seen.add(entry.id);
      const ultra = entry.attacks?.ultra_super?.cutscene || {}, special = entry.special_skill_cutscene || {};
      const skills = [].concat(entry.special_skills || []);
      [
        ...(ultra.image_source === 'ultra_banner_gallery' ? ultra.banner_images || [] : []),
        ...(ultra.post_banner?.enabled ? ultra.post_banner.images || [] : []),
        ...(special.banner_images || []),
        ...(special.post_banner?.images || []),
        ...skills.flatMap((sk) => [...(sk?.cutscene?.custom_images || []), ...(sk?.cutscene?.banner_images || []), ...(sk?.cutscene?.post_banner?.images || [])]),
        ...Object.values(entry.animations || {}).flatMap((a) => a?.frames || [])
      ].forEach((src) => { if (src && !String(src).startsWith('data:')) files.add(src); });
      // ร่างแปลง/ร่างสลับ
      skills.forEach((sk) => {
        const id = sk?.transform_to_id || (sk?.effect_type === 'tag_swap' ? sk?.ext?.to : '');
        if (id) addCharacter(findCharacterDbEntry({ dbId: id }));
      });
    };
    [...battleState.party, ...battleState.enemies].forEach((u) => addCharacter(findCharacterDbEntry(u)));
    return [...files];
  }

  function showLoading() {
    const el = document.body.appendChild(document.createElement('div'));
    el.id = 'pvpLoading';
    el.style.cssText = 'position:fixed;inset:0;z-index:99998;display:flex;flex-direction:column;align-items:center;justify-content:center;gap:12px;background:#020617;color:#fff;font:700 14px Kanit,sans-serif;text-align:center';
    el.innerHTML = '<div style="font-size:22px;color:#fde047">กำลังเข้าห้องแข่ง</div><div style="width:min(80%,320px);height:14px;border-radius:999px;border:2px solid #7dd3fc;overflow:hidden"><div data-bar style="height:100%;width:0;background:#22c55e"></div></div><div data-text></div>';
    return {
      set(ratio, text) {
        el.querySelector('[data-bar]').style.width = `${Math.round(ratio * 100)}%`;
        el.querySelector('[data-text]').textContent = text;
      },
      close: () => el.remove()
    };
  }

  async function preloadBattle(screen) {
    const files = pvpAssetList();
    let done = 0, next = 0;
    const load = (src) => {
      if (/\.(mp4|webm|mov|m4v)(\?|$)/i.test(src)) return fetch(src).then((r) => r.blob());
      if (window.loadCutsceneAnimation && /cutscene|banner/i.test(src)) return window.loadCutsceneAnimation(src).then((a) => URL.revokeObjectURL(a.url));
      return new Promise((ok) => { const img = new Image(); img.onload = img.onerror = ok; img.src = src; });
    };
    const worker = async () => {
      while (next < files.length) {
        try { await load(files[next++]); } catch (_) {}
        done++;
        screen.set(done / files.length, `โหลดภาพคัตซีน ${Math.round((done / files.length) * 100)}%`);
      }
    };
    await Promise.race([Promise.all(Array.from({ length: 6 }, worker)), sleep(PVP_LOAD_LIMIT_MS)]);
  }

  async function pvpOpen() {
    const q = battleState.pvp;
    if (!q?.calc) return;
    battleState.busy = battleState.attackLock = true;
    const screen = showLoading();
    await preloadBattle(screen);
    const live = window.PvpLive;
    if (live?.host) {
      screen.set(1, 'โหลดครบแล้ว รอคู่แข่ง...');
      const until = Date.now() + PVP_LOAD_LIMIT_MS;
      while (!(live.joined() && live.peerReady()) && Date.now() < until) await sleep(200);
    }
    screen.close();
    q.open = true; // เครื่องรับเปิดหน้าแต้มเมื่อได้สัญญาณนี้
    await showInitiative(q.calc);
    battleState.busy = battleState.attackLock = false;
  }

  function tauntingEnemies() {
    return battleState.enemies.filter((e) => e && e.hp > 0 && (safeGetEffectiveStats(e)?.tauntActive || e.isTaunting));
  }

  function chooseEnemyAction(enemy, aliveTargets) {
    const { ultra, super: superAtk, normal } = enemy.attacks || {};
    if (window.Charge?.isCharge(enemy, 'super') && window.Charge.stacks(enemy) < window.Charge.need(enemy)
      && superAtk && enemy.ki >= Number(superAtk.kiCost || 50)) return { tier: 'super', cfg: superAtk, targetChar: aliveTargets[0] };
    const tauntingAllies = aliveTargets.filter((t) => {
      const eff = safeGetEffectiveStats(t);
      return Boolean(t?.isTaunting || eff?.tauntActive);
    });
    const forcedTarget = tauntingAllies.length ? tauntingAllies[Math.floor(Math.random() * tauntingAllies.length)] : null;

    if (ultra && enemy.ki >= Number(ultra.kiCost || 100) && (isPvpStage() || Math.random() < 0.75)) return { tier: 'ultra', cfg: ultra, targetChar: forcedTarget };
    if (superAtk && enemy.ki >= Number(superAtk.kiCost || 50) && (isPvpStage() || Math.random() < 0.55)) return { tier: 'super', cfg: superAtk, targetChar: forcedTarget };
    if (forcedTarget) {
      return { tier: 'normal', cfg: normal || { name: 'Meteor Rush', kiCost: 0, multiplier: 1.0, vfxType: 'punch' }, targetChar: forcedTarget };
    }
    const adv = aliveTargets.filter((t) => safeGetRpsMultiplier(enemy.rpsType, t.rpsType).relation === 'ADVANTAGE');
    const pool = adv.length && Math.random() < 0.65 ? adv : aliveTargets;
    return { tier: 'normal', cfg: normal || { name: 'Meteor Rush', kiCost: 0, multiplier: 1.0, vfxType: 'punch' }, targetChar: pool[Math.floor(Math.random() * pool.length)] };
  }

  // สู้สด: กันเทิร์นคู่แข่งถูกเรียกซ้อนกัน
  let remoteTurnRunning = false;
  async function runEnemyTurn() {
    if (!window.PvpLive?.host) return runEnemyTurnNow();
    if (remoteTurnRunning) return;
    remoteTurnRunning = true;
    try { await runEnemyTurnNow(); } finally { remoteTurnRunning = false; }
  }

  async function runEnemyTurnNow() {
    while (cutsceneBusy()) await new Promise((r) => setTimeout(r, 150));
    if (battleState.phase === 'ENDED' || battleState.battleEnded) return;
    battleState.isAnimating = battleState.busy = battleState.attackLock = true;
    battleState.phase = 'ENEMY_TURN';
    renderPartyHUD();

    const w = canvas?.width || 400, h = canvas?.height || 300;
    const tierAnimMap = window.TIER_TO_ANIM_KEY || FALLBACK_TIER_ANIM;
    let ended = false;
    let advancedWave = false;
    let allStunned = false;

    try {
      await sleep(300);
      const liveHost = Boolean(window.PvpLive?.host && battleState.pvp);
      // รอท่าเฉพาะตอนที่คู่แข่งยังมีตัวตีได้ ไม่งั้นข้ามไปจบเทิร์น
      const guestReady = liveHost && pvpNext() === 'E';
      // ตัวที่ติดสตั๊นข้ามให้เลย ไม่ต้องรอคู่แข่งกด
      const stunned = guestReady && battleState.enemies.find((e) => e.hp > 0 && !e.pvpActed && e.stunTurns > 0);
      const remote = !guestReady ? null : stunned ? { enemy: stunned } : await window.PvpLive.guestChoice();
      for (const enemy of (liveHost ? [remote?.enemy].filter(Boolean) : battleState.enemies)) {
        if (enemy.hp <= 0) continue;
        enemy.isEnemy = true;
        if (battleState.pvp) {
          if (enemy.pvpActed || pvpNext() !== 'E') continue;
          enemy.pvpActed = true;
          enemy._pvpBonus = battleState.pvp.extra === 'E';
          pvpUsed('E');
        }
        if (enemy.stunTurns > 0) {
          enemy.stunTurns -= 1;
          fxPop(enemy, 'สตั๊น! ขยับไม่ได้', '#fde047');
          await sleep(500);
          continue;
        }
        const aliveTargets = battleState.party.filter((p) => p.hp > 0);
        if (!aliveTargets.length) {
          ended = true;
          showBattleEnd('DEFEAT', 'ทีมนักรบพ่ายแพ้ในเทิร์นนี้ ลองกดเริ่มด่านใหม่ได้เลย');
          break;
        }

        const boss = window.Coop?.bossAction(enemy);
        if (boss?.skip) { await sleep(1100); continue; }
        let decision = boss || remote?.decision || chooseEnemyAction(enemy, aliveTargets);
        if (battleState.pvp && enemy._pvpBonus) decision = { tier: 'normal', cfg: enemy.attacks?.normal || { name: 'Attack', multiplier: 1 }, targetChar: decision.targetChar };
        const targetChar = decision.targetChar || aliveTargets[Math.floor(Math.random() * aliveTargets.length)];
        const atkCfg = decision.cfg;
        const origX = enemy.homePos.x * w, origY = enemy.homePos.y * h;

        enemy.ki = Math.max(0, (enemy.ki || 0) - Number(atkCfg.kiCost || 0));
        await safeTriggerSkills(enemy, 'on_attack', { attackTier: decision.tier, targetUnit: targetChar, turnNumber: battleState.turnNumber });
        if (decision.tier !== 'normal') await safeTriggerSkills(enemy, 'on_super_attack', { attackTier: decision.tier, targetUnit: targetChar, turnNumber: battleState.turnNumber });

        if (remote && decision.tier === 'ultra' && (atkCfg.cutscene?.enabled ?? true)) {
          await playCenterCutscene(enemy, atkCfg.name, atkCfg.cutsceneMs || 2000, atkCfg.cutscene);
        }

        if (decision.tier === 'super' || decision.tier === 'ultra') {
          await safeExecuteActionEffect(enemy, decision.tier, atkCfg, targetChar);
        }
        if (atkCfg.action_effect && typeof window.applyMoveActionEffect === 'function') {
          const aliveEnemies = battleState.enemies.filter((e) => e && e.hp > 0);
          battleState.party.forEach((m) => syncUnitHpAlias(m, 'toCurrentHp'));
          aliveEnemies.forEach((e) => syncUnitHpAlias(e, 'toCurrentHp'));
          window.applyMoveActionEffect(atkCfg, enemy, {
            turnNumber: battleState.turnNumber,
            allies: aliveEnemies,
            enemies: aliveTargets
          });
          battleState.party.forEach((m) => syncUnitHpAlias(m, 'toHp'));
          aliveEnemies.forEach((e) => syncUnitHpAlias(e, 'toHp'));
        }

        const enemyEff = safeGetEffectiveStats(enemy);
        const enemyEffectiveAtk = getEffectiveAtkValue(enemy, enemyEff);
        window.SkillFx?.applySelf(atkCfg, enemy, battleState.turnNumber, fxPop);
        if (window.Charge?.isCharge(enemy, decision.tier)) window.Charge.add(enemy);
        await window.Charge?.release(enemy, decision.tier);
        const moveMult = window.Charge?.isCharge(enemy, decision.tier) ? 0 : resolveAttackMultiplier(atkCfg, decision.tier);
        // PvP: ท่าหมู่และไม้ตายโดนทุกเป้าเหมือนฝั่งเครื่องหลัก
        const hitList = boss?.all ? aliveTargets : battleState.pvp && moveMult > 0
          ? resolveTargetsForAttackTier(decision.tier, atkCfg, targetChar, battleState.party)
          : [targetChar];
        const dodged = new Set();
        let playedMs = 0;
        for (let k = 0; k < hitList.length; k++) {
          const targetChar = hitList[k];
          if (k > 0 && (targetChar.hp <= 0 || enemy.hp <= 0)) continue;
          const statusCfg = targetChar.statusCfg || {};
          const targetEff = safeGetEffectiveStats(targetChar);
          const missRate = Math.min(95, Math.max(0, Number(targetEff?.dodgePct ?? 0) + Number(targetChar?.tempDodgeRate ?? 0) + Number(enemyEff?.enemyMissPct ?? 0) + Number(enemy?.enemyMissRatePct ?? 0)));
          const isDodged = !enemy._sureHit && Math.random() * 100 < Math.max(missRate, window.Items?.dodge(targetChar) || 0);
          const isGuarding = !isDodged && statusCfg.guard?.enabled && !window.PvpLive && Math.random() < 0.35;
          if (isDodged) dodged.add(targetChar);
          if (isGuarding) safeSetAnim(targetChar, 'guard', 650);

          if (k === 0) {
            const shootsInPlace = enemy.maxDraw && atkCfg.vfxType !== 'punch';
            if (!shootsInPlace) await animateMove(enemy, origX, origY, targetChar.pos.x * w + (enemy.maxDraw ? 130 : 66), targetChar.pos.y * h, 190);
            playedMs = safeSetAnim(enemy, tierAnimMap[decision.tier] || 'normal_atk', 420);
            if (shootsInPlace) await sleep(Math.max(0, playedMs - 150)); // ชาร์จให้จบก่อนยิง
          }

          if (isDodged) {
            safeSetAnim(targetChar, 'dodge', 800);
            if (String(statusCfg.dodge?.style || '').toLowerCase() === 'sidestep') {
              await animateMove(targetChar, targetChar.pos.x * w, targetChar.pos.y * h, targetChar.pos.x * w - 18, targetChar.pos.y * h - 10, 120);
              await sleep(140);
              await animateMove(targetChar, targetChar.pos.x * w, targetChar.pos.y * h, targetChar.homePos.x * w, targetChar.homePos.y * h, 140);
              Object.assign(targetChar.pos, targetChar.homePos);
            }
            spawnFloatingText(targetChar.pos.x * w, targetChar.pos.y * h - 32, 'DODGE!', '#38bdf8', 16);
            await safeRunSkillFeedback(targetChar, 'on_dodge', { sourceAttacker: enemy });
            if (targetChar.counter?.pct > 0 && targetChar.hp > 0 && !(targetChar.stunTurns > 0)) {
              const counterDmg = Math.round(getEffectiveAtkValue(targetChar, targetEff) * targetChar.counter.pct / 100 *
                (1 - getTargetDamageReductionPct(enemy, enemyEff) / 100));
              safeSetAnim(targetChar, 'normal_atk', 360);
              spawnShockwave(enemy.pos.x * w, enemy.pos.y * h, '#38bdf8', 48);
              enemy.hp = Math.max(0, enemy.hp - counterDmg);
              enemy.currentHp = enemy.hp;
              battleState.totalDamage += counterDmg;
              fxPop(enemy, `COUNTER! -${counterDmg}`, '#ef4444');
              window.SkillAddon?.counterFx();
              await sleep(360);
              if (enemy.hp <= 0) await safeHandleKoCascade(enemy, targetChar, null);
            }
          } else if (moveMult > 0) {
            if (atkCfg.vfxType && atkCfg.vfxType !== 'punch') {
              // ยิงใส่ทุกเป้าพร้อมกันครั้งเดียว
              if (k === 0) await Promise.all(hitList.map((t) => launchProjectileEffect(enemy, t, atkCfg.vfxType, decision.tier === 'super' ? 1.15 : 0.9)));
            } else {
              spawnShockwave(targetChar.pos.x * w, targetChar.pos.y * h, '#f87171', 42);
              spawnHitSparkles(targetChar.pos.x * w, targetChar.pos.y * h, '#ef4444', 12);
              if (k === 0 && playedMs > 0) await sleep(Math.min(280, playedMs));
            }

            const rpsMatch = safeGetRpsMultiplier(enemy.rpsType, targetChar.rpsType);
            const guardMult = isGuarding ? (1 - Number(statusCfg.guard?.damage_reduction_pct || 30) / 100) : 1.0;
            const skillDrMult = 1 - getTargetDamageReductionPct(targetChar, targetEff) / 100;
            const isEnemyCrit = !isGuarding && Math.random() < Math.min(100, (enemyEff.critRatePct ?? 8) + (enemy?.tempCritRate || 0)) / 100;
            const enemyCritMult = (enemyEff.critDmgMult ?? 1.35) + (enemy?.tempCritDmg || 0);
            let dmg = Math.max(25, Math.round(
              enemyEffectiveAtk * moveMult * (decision.tier === 'ultra' ? 1 + (enemy.ultraMultBonus || 0) : 1) * rpsMatch.mult * guardMult * skillDrMult * (window.SkillAddon?.damageMult(enemy, targetChar, decision.tier) ?? 1) *
              (isEnemyCrit ? enemyCritMult : 1.0) * (0.88 + Math.random() * 0.22)
            ));

            dmg = window.Items?.reduce(targetChar, dmg) ?? dmg;
            if (window.SkillAddon?.intercept(targetChar, enemy, decision.tier)) dmg = 0;
            targetChar.hp = Math.max(0, targetChar.hp - dmg);
            targetChar.currentHp = targetChar.hp;
            targetChar.ki = Math.min(targetChar.maxKi, targetChar.ki + Number(statusCfg.hurt?.ki_gain_on_hit ?? 70));

            window.SkillAddon?.onDamage(enemy, dmg, targetChar, decision.tier);

            if (isEnemyCrit) {
              triggerCriticalHitEffect(targetChar.pos.x * w, targetChar.pos.y * h - 10, false);
              safeSetAnim(targetChar, 'hurt', 520);
              spawnFloatingText(targetChar.pos.x * w, targetChar.pos.y * h - 46, `CRIT! -${dmg}`, '#fb7185', 21);
            } else {
              battleState.screenShake = isGuarding ? 3 : decision.tier === 'ultra' ? 10 : 6;
              if (!isGuarding) safeSetAnim(targetChar, 'hurt', 460);
              spawnFloatingText(targetChar.pos.x * w, targetChar.pos.y * h - 28, isGuarding ? `-${dmg} (GUARD)` : `-${dmg}`, isGuarding ? '#93c5fd' : '#fca5a5', 17);
            }
            if (enemy.kaioken && targetChar.hp > 0) {
              await sleep(260);
              targetChar.hp = Math.max(0, targetChar.hp - dmg);
              targetChar.currentHp = targetChar.hp;
              fxPop(targetChar, `x2 -${dmg}`, '#fb7185');
              window.SkillAddon?.onDamage(enemy, dmg, targetChar, decision.tier);
            }
            renderPartyHUD();

            if (targetChar.hp > 0) await safeRunSkillFeedback(targetChar, 'on_hit', { sourceAttacker: enemy, attackTier: decision.tier });
            else {
              const koCutscene = findCharacterDbEntry(targetChar)?.special_skill_cutscene || null;
              await safeHandleKoCascade(targetChar, enemy, koCutscene);
              await safeTriggerFieldSkills({ countLastAllyStep: false });
            }
            renderPartyHUD();
          }
        }
        if (moveMult > 0) {
          window.SkillFx?.applyHit(atkCfg, hitList.filter((t) => !dodged.has(t) && !window.Charge?.shielded(t)), battleState.enemies, fxPop);
          enemy._chargeBoost = 1;
          enemy._sureHit = false;
          renderPartyHUD();
        }

        if (enemy.hp > 0) enemy.ki = Math.min(enemy.maxKi, (enemy.ki || 0) + 120);
        await safeTriggerFieldSkills({ countLastAllyStep: false });

        await sleep(220);
        await waitAnimEnd(enemy);
        safeSetAnim(enemy, 'idle', 0);
        hitList.forEach((t) => { if (t.hp > 0) safeSetAnim(t, 'idle', 0); });
        await animateMove(enemy, enemy.pos.x * w, enemy.pos.y * h, origX, origY, 190);
        Object.assign(enemy.pos, enemy.homePos);

        if (areAllEnemiesDefeated()) {
          const res = await resolveVictoryOrAdvanceWave();
          if (res.advanced) { advancedWave = true; break; }
          if (res.ended) { ended = true; break; }
        }
        if (partyWiped()) {
          ended = true;
          showBattleEnd('DEFEAT', 'ทีมนักรบพ่ายแพ้ในเทิร์นนี้ ลองกดเริ่มด่านใหม่ได้เลย');
          break;
        }
      }

      if (!ended && !advancedWave && battleState.pvp && pvpNext()) {
        // ยังไม่ครบเทิร์น: กลับมาตาผู้เล่น
        const ready = battleState.party.findIndex((m) => m.hp > 0 && !m.actedThisTurn);
        if (ready >= 0) battleState.selectedSlotIndex = ready;
        if (pvpNext() === 'E') allStunned = true; // เราไม่มีตัวตีแล้ว ให้คู่แข่งเล่นต่อ
      } else if (!ended && !advancedWave) {
        // co-op: ครบรอบ (ผู้เล่นทั้งสองตีแล้ว) จึงนับเป็น 1 เทิร์นของบัฟ/พิษ/สกิลต้นเทิร์น
        const half = Boolean(window.Coop?.midRound());
        if (!half) battleState.turnNumber += 1;
        if (battleState.pvp) { battleState.pvp.i = 0; battleState.pvp.extraUsed = false; battleState.pvp.extra = null; battleState.enemies.forEach((x) => { x.pvpActed = false; }); }
        if (!half) expireEffectsForAllCombatants(battleState.turnNumber);
        battleState.party.forEach((m) => {
          m.actedThisTurn = false;
          safeSetAnim(m, 'idle', 0);
          if (m.hp > 0 && !half) m.ki = Math.min(m.maxKi, m.ki + 85);
        });
        const poisoned = (!half && window.SkillFx?.tick([...battleState.party, ...battleState.enemies], fxPop)) || [];
        for (const u of poisoned) await safeHandleKoCascade(u, null, null);
        if (areAllEnemiesDefeated()) {
          const res = await resolveVictoryOrAdvanceWave();
          if (res.ended) ended = true;
        }
        if (!half) await safeTriggerTurnStartSkills({ advanceDurations: true, countLastAllyStep: true });
        if (!battleState.isBattleOver && partyWiped()) {
          ended = true;
          showBattleEnd('DEFEAT', 'ทีมนักรบพ่ายแพ้ในเทิร์นนี้ ลองกดเริ่มด่านใหม่ได้เลย');
        }
        window.Coop?.newTurn();
        battleState.party.forEach((m, i) => {
          if (m.hp > 0 && m.stunTurns > 0 && (!window.Coop || window.Coop.turnOf(i))) {
            m.stunTurns -= 1;
            m.actedThisTurn = true;
            m._stunnedTurn = battleState.turnNumber;
            fxPop(m, 'สตั๊น! ขยับไม่ได้', '#fde047');
          }
        });
        let firstAlive = battleState.party.findIndex((m) => m.hp > 0 && !m.actedThisTurn);
        // ทีมเราโดนสตั๊นหมด: ศัตรูได้เล่นต่อทันที
        if (!ended && (firstAlive === -1 || (battleState.pvp && pvpNext() === 'E'))) allStunned = true;
        if (firstAlive !== -1) battleState.selectedSlotIndex = firstAlive;
      }
    } catch (err) {
      console.error('Error during enemy turn:', err);
    } finally {
      releaseCombatLocks(ended ? 'ENDED' : 'PLAYER_TURN');
    }
    if (!ended && allStunned) return runEnemyTurn();
    if (!ended && battleState.autoBattle) setTimeout(runAutoStep, 400);
  }

  function runAutoStep() {
    if (!battleState.autoBattle || battleState.phase === 'ENDED' || battleState.battleEnded || battleState.attackLock || battleState.busy || battleState.isAnimating || battleState._defeatCheckInFlight || battleState.phase !== 'PLAYER_TURN') return;
    const idx = battleState.party.findIndex((m) => m.hp > 0 && !m.actedThisTurn);
    if (idx === -1) return;
    const char = battleState.party[idx];
    const tier = char.ki >= Number(char.attacks?.ultra?.kiCost ?? 100) ? 'ultra'
      : char.ki >= Number(char.attacks?.super?.kiCost ?? 50) ? 'super' : 'normal';
    triggerPlayerAttack(idx, tier);
  }

  let autoWatchTimer = null;

  // ตัวจับเวลากลางของออโต้: ไม่ว่าจะเปลี่ยนเวฟจากทางไหน ก็จะสั่งโจมตีต่อเมื่อถึงเทิร์นผู้เล่น
  function setAutoBattle(on) {
    battleState.autoBattle = on;
    clearInterval(autoWatchTimer);
    if (on) autoWatchTimer = setInterval(runAutoStep, 500);
    const btn = document.getElementById('autoBattleBtn');
    if (btn) {
      btn.textContent = `AUTO: ${battleState.autoBattle ? 'ON' : 'OFF'}`;
      btn.className = battleState.autoBattle
        ? 'px-2.5 py-1 rounded bg-emerald-500/35 border border-emerald-300 text-[11px] font-bold text-emerald-200 transition'
        : 'px-2.5 py-1 rounded bg-sky-600/30 hover:bg-sky-600/50 border border-sky-400/60 text-[11px] font-bold text-sky-200 transition';
    }
  }

  function toggleAutoBattle() {
    setAutoBattle(!battleState.autoBattle);
    if (battleState.autoBattle && battleState.phase === 'PLAYER_TURN' && !battleState.attackLock) runAutoStep();
  }

  function readSelectedStagePayload() {
    for (const key of STAGE_STORAGE_KEYS) {
      const parsed = readStorageJson(key);
      if (parsed && typeof parsed === 'object') return parsed;
    }
    const saveObj = readStorageJson('db_rpg_save');
    return (saveObj?.selectedStage && typeof saveObj.selectedStage === 'object') ? saveObj.selectedStage : null;
  }

  function getStageWaveInfo(sp = null) {
    const stage = sp || battleState.stagePayload || readSelectedStagePayload();
    const waves = Array.isArray(stage?.waves) ? stage.waves.filter(Boolean) : [];
    const totalWaves = Math.max(1, waves.length || 1);
    const currentIndex = Math.max(0, Math.min(totalWaves - 1, Number(battleState.currentWaveIndex) || 0));
    const isFinalWave = currentIndex >= totalWaves - 1;
    const activeWave = waves[currentIndex] || null;
    const waveCode = activeWave?.waveCode
      || (stage?.stageNumber ? `${stage.stageNumber}-${currentIndex + 1}` : `${currentIndex + 1}`);

    return {
      stage,
      waves,
      activeWave,
      currentIndex,
      totalWaves,
      waveCode,
      hasMultipleWaves: waves.length > 1,
      isFinalWave
    };
  }

  function buildEnemiesFromStageWave(stagePayload, waveIdx = 0) {
    const maxPartySize = Number(window.ROSTER_SYNC_CONFIG?.maxPartySize || 3);
    const waves = Array.isArray(stagePayload?.waves) ? stagePayload.waves : [];
    const activeWave = waves[waveIdx] || waves[0] || null;
    let rawEnemies = [], usesCompiledStats = false;

    const waveList = activeWave?.enemies || activeWave?.slots || activeWave?.enemyList || activeWave?.enemy_list || activeWave?.enemyIds;
    if (Array.isArray(waveList) && waveList.length) rawEnemies = waveList;
    else if (Array.isArray(stagePayload?.compiledEnemies) && stagePayload.compiledEnemies.length) {
      rawEnemies = stagePayload.compiledEnemies;
      usesCompiledStats = true;
    } else {
      const stageList = stagePayload?.enemies || stagePayload?.enemyList || stagePayload?.enemy_list || stagePayload?.enemyIds;
      if (Array.isArray(stageList) && stageList.length) rawEnemies = stageList;
    }

    if (!rawEnemies.length) {
      const pickFb = getFn('pickFallbackEnemyFromDb');
      const instFb = getFn('instantiateEnemyFromDb');
      if (pickFb && instFb) {
        const count = Math.max(1, Math.min(maxPartySize, Number(stagePayload?.enemyCount || 2)));
        const fallback = Array.from({ length: count }, (_, idx) => pickFb(idx));
        const built = fallback.map((entry, idx) => instFb(entry, idx, fallback.length));
        built.forEach((u) => { if (u) u.isEnemy = true; });
        return built;
      }
      const fallbackUnits = safeCall('createInitialEnemies', [], []) || [];
      fallbackUnits.forEach((u) => { if (u) u.isEnemy = true; });
      return fallbackUnits;
    }

    const mult = stagePayload.statMultipliers || stagePayload.stat_multiplier || { hp: 1.0, atk: 1.0, def: 1.0 };
    const specs = [
      { x: 0.76, y: 0.62, bobOffset: 0.4, scale: 0.28, labelSuffix: 'A' },
      { x: 0.90, y: 0.76, bobOffset: 1.9, scale: 0.28, labelSuffix: 'B' },
      { x: 0.62, y: 0.82, bobOffset: 3.1, scale: 0.28, labelSuffix: 'C' }
    ];

    return rawEnemies.slice(0, maxPartySize).map((item, idx) => {
      const raw = typeof item === 'string' ? { id: item, name: item } : (item || {});
      const layout = specs[idx % specs.length];
      const isExplicitNpc = String(raw.id || raw.dbId || raw.templateId || '').toUpperCase().startsWith('NPC');
      const dbEntry = safeCall('resolveDbEntry', [raw], null)
        || (isExplicitNpc ? (window.CHARACTERS_DB?.NPC_1 || safeCall('pickFallbackEnemyFromDb', [idx], null)) : safeCall('pickFallbackEnemyFromDb', [idx], null));
      if (dbEntry?.id) safeCall('preloadCharacterMedia', [dbEntry]);

      const dbId = raw.dbId || raw.templateId || raw.id || dbEntry?.id || `enemy_${idx + 1}`;
      const rpsType = safeNormRps(raw.rps_type || raw.rpsType || dbEntry?.rps_type, idx);
      const rpsCfg = safeGetRpsCfg(rpsType, idx);
      const lv = Number(raw.lv ?? raw.level ?? 1);
      const lvScale = 1 + Math.max(0, lv - 1) * 0.08;

      const calcStat = (ov, base, defVal, m) => usesCompiledStats
        ? Math.round(Number(base ?? defVal))
        : Math.round(((ov !== null && ov !== undefined && ov !== '') ? Number(ov) : Math.round(Number(base ?? defVal) * lvScale)) * (Number(m) || 1.0));

      const maxHp = Math.max(80, calcStat(raw.hpOverride, raw.maxHp ?? raw.hp ?? dbEntry?.base_stats?.hp, 1200, mult.hp));
      const maxKi = Number(raw.maxKi ?? raw.max_ki ?? 600);
      const cleanName = String(raw.name || dbEntry?.name || `Enemy ${idx + 1}`).trim();
      const defaultAttacks = {
        normal: { name: 'Meteor Rush', kiCost: 0, multiplier: 1.0, vfxType: 'punch' },
        super: { name: 'Energy Blast', kiCost: 50, multiplier: 1.5, vfxType: 'beam_blue' },
        ultra: { name: 'Final Burst', kiCost: 100, multiplier: 2.2, vfxType: 'spirit_bomb' }
      };
      const attacks = safeCall('normalizeAttacksFromDb', [dbEntry, raw.attacks, maxKi], defaultAttacks) || defaultAttacks;
      const statusCfg = dbEntry?.status
        ? safeCall('deepCloneData', [dbEntry.status], JSON.parse(JSON.stringify(dbEntry.status)))
        : null;
      const rawSpecialSkills = Array.isArray(raw.special_skills) && raw.special_skills.length
        ? raw.special_skills
        : (dbEntry?.special_skills || dbEntry?.special_skill || []);

      const unit = {
        id: raw.instanceId || `${dbId}_${idx + 1}`,
        dbId,
        isEnemy: true,
        name: `${cleanName}${rawEnemies.length > 1 ? ` ${layout.labelSuffix}` : ''} [${rpsCfg.short}]`,
        baseName: cleanName,
        rpsType,
        rarityColor: dbEntry?.rarity_color || null,
        hp: maxHp, currentHp: maxHp, maxHp,
        ki: Math.min(maxKi, Number(raw.startKi ?? Math.round(maxKi * 0.35))),
        maxKi,
        atk: Math.max(30, calcStat(raw.atkOverride, raw.atk ?? dbEntry?.base_stats?.atk, 1000, mult.atk)),
        def: Math.max(10, calcStat(raw.defOverride, raw.def ?? dbEntry?.base_stats?.def, 1000, mult.def)),
        lv,
        critRatePct: Number(dbEntry?.base_stats?.crit_rate_pct ?? 8),
        critDmgMult: Number(dbEntry?.base_stats?.crit_dmg_mult ?? 1.35),
        special_skills: rawSpecialSkills,
        statusCfg,
        attacks,
        animState: 'idle', animStartTime: performance.now(), animLockUntil: 0, flashTimer: 0,
        pos: { x: layout.x, y: layout.y }, homePos: { x: layout.x, y: layout.y },
        bobOffset: layout.bobOffset, scale: Number(raw.scale ?? dbEntry?.scale ?? layout.scale)
      };

      const sb = STAR_TIER_COMBAT_TABLE[raw.star];
      if (sb) {
        const up = 1 + sb.statBonusPct / 100;
        ['hp', 'currentHp', 'maxHp', 'atk', 'def'].forEach((k) => { unit[k] = Math.round(unit[k] * up); });
        unit.critRatePct += sb.critRateBonus;
        unit.critDmgMult += sb.critDmgBonus;
        unit.dodgePct = sb.dodgeBonus;
        unit.ultraMultBonus = sb.ultraMultBonus;
        unit.name += ` ★${raw.star}`;
      }
      return safeCall('attachSpecialSkillState', [unit, dbEntry], unit) || unit;
    });
  }

  function normalizeStageDropEntry(rawDrop, stageLabel, idx = 0) {
    if (!rawDrop || typeof rawDrop !== 'object') return null;
    const rawRate = rawDrop.dropRatePct ?? rawDrop.rate ?? rawDrop.chance ?? rawDrop.probability ?? 100;
    const numRate = Number(rawRate);
    const dropRatePct = Math.max(0, Math.min(100, numRate > 0 && numRate <= 1 ? numRate * 100 : numRate));
    const minQty = Math.max(1, Math.floor(Number(rawDrop.minQty ?? rawDrop.min ?? rawDrop.qty ?? rawDrop.count ?? 1) || 1));
    const maxQty = Math.max(minQty, Math.floor(Number(rawDrop.maxQty ?? rawDrop.max ?? rawDrop.qty ?? rawDrop.count ?? minQty) || minQty));
    const name = String(rawDrop.name || rawDrop.itemName || rawDrop.title || rawDrop.id || rawDrop.itemId || `ไอเทมรางวัล #${idx + 1}`).trim();
    const id = String(rawDrop.itemId || rawDrop.medalId || rawDrop.id || name || `drop_${idx + 1}`).trim();

    return {
      id,
      name,
      type: rawDrop.type || rawDrop.category || '',
      isMedal: Boolean(rawDrop.isMedal),
      targetCharId: rawDrop.targetCharId || rawDrop.medalCharId || rawDrop.charId || rawDrop.characterId || rawDrop.unitId || '',
      icon: rawDrop.icon || '🎁',
      desc: rawDrop.desc || rawDrop.description || (stageLabel ? `ของรางวัลจากด่าน ${stageLabel}` : 'ของรางวัลจากด่าน'),
      dropRatePct,
      minQty,
      maxQty,
      healHp: Number(rawDrop.healHp || 0),
      restoreKi: Number(rawDrop.restoreKi || 0)
    };
  }

  function sumRewardBlock(block, dmgFallbackEnemies = 1) {
    if (!block || typeof block !== 'object') {
      return { hasExp: false, hasZeni: false, exp: 0, zeni: 0, gems: 0, drops: [] };
    }
    const r = (block.rewards && typeof block.rewards === 'object')
      ? block.rewards
      : ((block.reward && typeof block.reward === 'object') ? block.reward : ((block.clearRewards && typeof block.clearRewards === 'object') ? block.clearRewards : block));

    const hasExp = r.exp !== undefined || r.baseExp !== undefined || block.exp !== undefined;
    const expMult = Number(r.expMultiplier ?? block.expMultiplier ?? 1.0);
    const exp = hasExp
      ? Math.max(0, Math.round(Number(r.baseExp ?? r.exp ?? block.exp ?? 0) * (Number.isNaN(expMult) ? 1.0 : expMult)))
      : 0;

    const hasZeni = r.zeni !== undefined || r.coins !== undefined || r.gold !== undefined;
    const zeni = hasZeni ? Math.max(0, Math.round(Number(r.zeni ?? r.coins ?? r.gold ?? 0))) : 0;
    const gems = Math.max(0, Math.round(Number(r.gems ?? r.crystals ?? 0)));

    const rawDrops = Array.isArray(r.drops) ? r.drops
      : Array.isArray(r.dropList) ? r.dropList
      : Array.isArray(r.rewardItems) ? r.rewardItems
      : Array.isArray(r.items) ? r.items
      : Array.isArray(block.drops) ? block.drops
      : [];

    return {
      hasExp,
      hasZeni,
      exp: hasExp ? exp : Math.max(0, dmgFallbackEnemies * 60),
      zeni,
      gems,
      drops: rawDrops
    };
  }

  function getStageRewardConfigForBattle() {
    const sp = battleState.stagePayload || readSelectedStagePayload() || {};
    const waveInfo = getStageWaveInfo(sp);
    const stageName = String(sp.stageName || sp.name || sp.title || 'ด่านปัจจุบัน').trim();
    const stageLabel = waveInfo.hasMultipleWaves
      ? `${stageName} (${waveInfo.totalWaves} เวฟ)`
      : (waveInfo.waveCode ? `${stageName} • Wave ${waveInfo.waveCode}` : stageName);

    const enemyRefCount = Math.max(1, battleState.enemies.length);
    const stageLevelReward = sumRewardBlock(sp, enemyRefCount);
    const waveRewardBlocks = waveInfo.waves.map((w) => sumRewardBlock(w, enemyRefCount));
    const anyWaveHasExplicitReward = waveRewardBlocks.some((wb) => wb.hasExp || wb.hasZeni || wb.gems > 0 || wb.drops.length > 0);

    let totalExp = stageLevelReward.exp;
    let zeni = stageLevelReward.zeni;
    let gems = stageLevelReward.gems;
    let rawDrops = Array.isArray(stageLevelReward.drops) ? [...stageLevelReward.drops] : [];

    if (waveInfo.hasMultipleWaves && anyWaveHasExplicitReward) {
      const waveExpSum = waveRewardBlocks.reduce((s, wb) => s + wb.exp, 0);
      const waveZeniSum = waveRewardBlocks.reduce((s, wb) => s + wb.zeni, 0);
      const waveGemsSum = waveRewardBlocks.reduce((s, wb) => s + wb.gems, 0);
      const waveDropsAll = waveRewardBlocks.flatMap((wb) => wb.drops || []);

      if (waveExpSum > 0) totalExp = (stageLevelReward.hasExp ? totalExp : 0) + waveExpSum;
      if (waveZeniSum > 0) zeni = (stageLevelReward.hasZeni ? zeni : 0) + waveZeniSum;
      if (waveGemsSum > 0) gems += waveGemsSum;
      if (waveDropsAll.length > 0) rawDrops = [...rawDrops, ...waveDropsAll];
    }

    if (!stageLevelReward.hasExp && !anyWaveHasExplicitReward) {
      totalExp = Math.max(120, Math.round(battleState.totalDamage * 0.04) + enemyRefCount * 90);
    }
    if (!stageLevelReward.hasZeni && !anyWaveHasExplicitReward) {
      zeni = Math.max(50, enemyRefCount * 100);
    }

    const drops = rawDrops
      .map((entry, idx) => normalizeStageDropEntry(entry, stageLabel, idx))
      .filter(Boolean);

    return {
      stageId: sp.id || sp.stageId || '',
      stageName,
      stageLabel,
      totalWaves: waveInfo.totalWaves,
      hasMultipleWaves: waveInfo.hasMultipleWaves,
      subtitle: sp.subtitle || '',
      totalExp,
      zeni,
      gems,
      drops
    };
  }

  async function advanceToNextStageWave() {
    const waveInfo = getStageWaveInfo();
    const nextIdx = waveInfo.currentIndex + 1;
    if (!waveInfo.stage || nextIdx >= waveInfo.totalWaves) return false;

    battleState.currentWaveIndex = nextIdx;
    battleState.selectedEnemyIndex = 0;
    battleState.turnNumber += 1;
    battleState.battleEnded = false;
    battleState.isBattleOver = false;
    battleState._victoryModalShown = false;
    battleState._missionSent = false;
    battleState.enemies = buildEnemiesFromStageWave(waveInfo.stage, nextIdx);
    window.configuredEnemyIds = battleState.enemies.map((e) => e.dbId);

    battleState.party.forEach((m) => {
      m.actedThisTurn = false;
      safeSetAnim(m, 'idle', 0);
      if (m.hp > 0) m.ki = Math.min(m.maxKi, m.ki + 60);
    });

    bindPartySpecialSkills();
    const firstAlive = battleState.party.findIndex((m) => m.hp > 0);
    if (firstAlive !== -1) battleState.selectedSlotIndex = firstAlive;

    const nextWaveCode = waveInfo.waves[nextIdx]?.waveCode || `${nextIdx + 1}`;
    if (isCanvasReady()) {
      spawnShockwave(canvas.width * 0.75, canvas.height * 0.65, '#38bdf8', 65);
      spawnFloatingText(
        canvas.width * 0.5,
        canvas.height * 0.2,
        `WAVE ${nextWaveCode} (${nextIdx + 1}/${waveInfo.totalWaves})`,
        '#fde047',
        18
      );
    }

    await safeTriggerTurnStartSkills({ advanceDurations: false, countLastAllyStep: false });
    updatePhaseUI();
    renderPartyHUD();
    return true;
  }

  function applyLevelUpStatGrowth(unit, levelsGained) {
    if (!unit || levelsGained <= 0) return;
    const growthRate = 0.06 * levelsGained;
    const prevMaxHp = Math.max(1, Number(unit.maxHp) || 1000);
    const nextMaxHp = Math.max(1, Math.round(prevMaxHp * (1 + growthRate)));
    const hpDiff = Math.max(0, nextMaxHp - prevMaxHp);

    unit.maxHp = nextMaxHp;
    unit.hp = Math.min(nextMaxHp, Math.max(1, (Number(unit.hp) || nextMaxHp) + hpDiff));
    unit.currentHp = unit.hp;
    unit.atk = Math.max(1, Math.round((Number(unit.atk) || 500) * (1 + growthRate)));
    unit.def = Math.max(1, Math.round((Number(unit.def) || 300) * (1 + growthRate)));
  }

  function matchUnitWithRosterEntry(member, rosterItem) {
    if (!member || !rosterItem) return false;
    if (typeof rosterItem === 'string') {
      const targetIds = [member.dbId, member.id, member.charId]
        .map((v) => String(v || '').trim().toLowerCase())
        .filter(Boolean);
      return targetIds.includes(rosterItem.trim().toLowerCase());
    }
    if (typeof rosterItem !== 'object') return false;
    const mKeys = [member.dbId, member.id, member.charId, member.baseName, member.name]
      .map((v) => String(v || '').trim().toLowerCase())
      .filter(Boolean);
    const rKeys = [rosterItem.id, rosterItem.charId, rosterItem.dbId, rosterItem.name]
      .map((v) => String(v || '').trim().toLowerCase())
      .filter(Boolean);
    return mKeys.some((k) => rKeys.includes(k));
  }

  function notifyTeamScreenOfExpUpdate(updatedMembers) {
    const detail = {
      accountId: battleState.accountId || resolveBattleEngineAccountId(),
      updatedMembers: updatedMembers.map((m) => ({
        id: m.dbId || m.id,
        name: m.name,
        lv: m.lv,
        level: m.level,
        exp: m.exp,
        nextExp: m.nextExp,
        expPct: m.expPct
      })),
      timestamp: Date.now()
    };
    try {
      localStorage.setItem('db_rpg_last_battle_result', JSON.stringify({
        ...detail,
        phase: battleState.phase,
        turnNumber: battleState.turnNumber,
        totalDamage: battleState.totalDamage,
        stageIndex: battleState.stageIndex
      }));
      window.dispatchEvent(new CustomEvent('db_rpg_exp_updated', { detail }));
      if (window.parent && window.parent !== window) {
        window.parent.postMessage({ type: 'DB_RPG_EXP_UPDATED', payload: detail }, '*');
      }
      if (typeof window.renderTeam === 'function') window.renderTeam();
      if (typeof window.renderParty === 'function') window.renderParty();
    } catch {}
  }

  function persistPartyExpProgressToStorage(updatedMembers) {
    if (!Array.isArray(updatedMembers) || !updatedMembers.length) return;
    const accountId = battleState.accountId || resolveBattleEngineAccountId();
    const accKey = accountId ? `${ACCOUNT_DATA_KEY_PREFIX}${encodeURIComponent(accountId)}` : null;

    const syncRosterArray = (list) => {
      if (!Array.isArray(list)) return list;
      return list.map((entry) => {
        if (!entry || typeof entry !== 'object') return entry;
        const matched = updatedMembers.find((m) => matchUnitWithRosterEntry(m, entry));
        if (!matched) return entry;

        const nextLv = Math.max(1, Math.floor(Number(matched.lv) || 1));
        const nextExp = Math.max(0, Math.floor(Number(matched.exp) || 0));
        const nextExpReq = Math.max(1, Math.floor(Number(matched.nextExp) || calcNextExpForLevel(nextLv)));
        const expPct = calcExpBarPercent(nextExp, nextExpReq);
        // ตัวที่แปลงร่างอยู่: ห้ามบันทึกค่าพลังร่างแปลงทับร่างเดิม ให้เพิ่มตามเลเวลจากค่าเดิมแทน
        const growth = 1 + 0.06 * Math.max(0, nextLv - Math.max(1, Number(entry.lv ?? entry.level ?? nextLv) || 1));
        // บันทึกเฉพาะค่าจากเลเวลอัป ห้ามเอาค่าในสนามรบ (โบนัสแท็ก/ไอเทม/บัพ) มาเก็บ เพราะจะทบซ้ำทุกรอบ
        const stat = (key) => (Number(entry[key]) > 0 ? Math.round(Number(entry[key]) * growth) : entry[key]);

        return {
          ...entry,
          lv: nextLv,
          level: nextLv,
          exp: nextExp,
          nextExp: nextExpReq,
          maxExp: nextExpReq,
          expPct,
          maxHp: stat('maxHp'),
          atk: stat('atk'),
          def: stat('def'),
          ...(entry.hp !== undefined ? { hp: stat('maxHp') } : {})
        };
      });
    };

    try {
      if (accKey) {
        const perAccObj = readStorageJson(accKey);
        if (perAccObj && typeof perAccObj === 'object') {
          if (Array.isArray(perAccObj.characters)) perAccObj.characters = syncRosterArray(perAccObj.characters);
          if (Array.isArray(perAccObj.ownedCharacters)) perAccObj.ownedCharacters = syncRosterArray(perAccObj.ownedCharacters);
          if (Array.isArray(perAccObj.team)) perAccObj.team = syncRosterArray(perAccObj.team);
          localStorage.setItem(accKey, JSON.stringify(perAccObj));
        }
      }

      const activeAcc = readStorageJson('db_rpg_account');
      if (activeAcc && typeof activeAcc === 'object') {
        if (Array.isArray(activeAcc.characters)) activeAcc.characters = syncRosterArray(activeAcc.characters);
        if (Array.isArray(activeAcc.team)) activeAcc.team = syncRosterArray(activeAcc.team);
        localStorage.setItem('db_rpg_account', JSON.stringify(activeAcc));
      }

      const saveData = readStorageJson('db_rpg_save');
      if (saveData && typeof saveData === 'object') {
        if (Array.isArray(saveData.ownedCharacters)) saveData.ownedCharacters = syncRosterArray(saveData.ownedCharacters);
        if (Array.isArray(saveData.team)) saveData.team = syncRosterArray(saveData.team);
        localStorage.setItem('db_rpg_save', JSON.stringify(saveData));
      }

      const ownedRoster = readStorageJson('db_rpg_owned_roster');
      if (Array.isArray(ownedRoster)) {
        localStorage.setItem('db_rpg_owned_roster', JSON.stringify(syncRosterArray(ownedRoster)));
      }

      const teamList = readStorageJson('db_rpg_team');
      if (Array.isArray(teamList)) {
        localStorage.setItem('db_rpg_team', JSON.stringify(syncRosterArray(teamList)));
      }

      notifyTeamScreenOfExpUpdate(updatedMembers);
    } catch (err) {
      console.warn('[battle_engine] Failed to persist EXP progress:', err);
    }
  }

  function grantVictoryExpToParty(baseExp) {
    const safeBaseExp = Math.max(0, Math.round(Number(baseExp) || 0));
    const results = battleState.party.map((member) => {
      const isKo = Number(member.hp) <= 0;
      const gained = isKo ? Math.round(safeBaseExp * 0.4) : safeBaseExp;
      const startLv = Math.max(1, Math.floor(Number(member.lv ?? member.level ?? 1) || 1));
      let curLv = startLv;
      let curExp = Math.max(0, Math.floor(Number(member.exp) || 0));
      let curNextExp = Math.max(1, Math.floor(Number(member.nextExp ?? member.maxExp) || calcNextExpForLevel(curLv)));

      if (!battleState.expGrantedThisBattle) {
        curExp += gained;
        let leveledUpCount = 0;
        while (curExp >= curNextExp && curLv < 999) {
          curExp -= curNextExp;
          curLv += 1;
          leveledUpCount += 1;
          curNextExp = calcNextExpForLevel(curLv);
        }
        member.lv = curLv;
        member.level = curLv;
        member.exp = curExp;
        member.nextExp = curNextExp;
        member.maxExp = curNextExp;
        member.expPct = calcExpBarPercent(curExp, curNextExp);
        if (leveledUpCount > 0) {
          applyLevelUpStatGrowth(member, leveledUpCount);
        }
      }

      return {
        name: member.name,
        lv: member.lv,
        leveledUp: member.lv > startLv,
        exp: member.exp,
        nextExp: member.nextExp,
        expPct: member.expPct ?? calcExpBarPercent(member.exp, member.nextExp),
        ko: isKo,
        gained
      };
    });

    if (!battleState.expGrantedThisBattle) {
      battleState.expGrantedThisBattle = true;
      persistPartyExpProgressToStorage(battleState.party);
      renderPartyHUD();
    }

    return results;
  }

  function grantCurrencyRewardsToAccount(zeniAmount, gemsAmount, rewardCfg) {
    const addZeni = Math.max(0, Math.round(Number(zeniAmount) || 0));
    const addGems = Math.max(0, Math.round(Number(gemsAmount) || 0));
    if (battleState.currencyGrantedThisBattle) {
      return battleState.grantedCurrencySummary || { zeni: addZeni, gems: addGems };
    }
    battleState.currencyGrantedThisBattle = true;
    battleState.grantedCurrencySummary = { zeni: addZeni, gems: addGems };

    if (addZeni <= 0 && addGems <= 0) return battleState.grantedCurrencySummary;

    const accountId = battleState.accountId || resolveBattleEngineAccountId();
    const accKey = accountId ? `${ACCOUNT_DATA_KEY_PREFIX}${encodeURIComponent(accountId)}` : null;

    const applyCurrencyToObj = (obj) => {
      if (!obj || typeof obj !== 'object') return obj;
      // บัญชีใหม่ยังไม่มีช่องเงิน ต้องสร้างให้ (หน้าแรกอ่าน coins ส่วนหน้าอื่นอ่าน zeni)
      const wallet = Math.max(0, Number(obj.coins ?? obj.zeni ?? obj.gold) || 0) + addZeni;
      obj.zeni = obj.coins = wallet;
      if (typeof obj.gems === 'number' || obj.gems !== undefined) obj.gems = Math.max(0, Number(obj.gems) || 0) + addGems;
      if (obj.currencies && typeof obj.currencies === 'object') {
        obj.currencies.zeni = Math.max(0, Number(obj.currencies.zeni) || 0) + addZeni;
        obj.currencies.gems = Math.max(0, Number(obj.currencies.gems) || 0) + addGems;
      }
      return obj;
    };

    try {
      if (accKey) {
        const perAcc = readStorageJson(accKey);
        if (perAcc && typeof perAcc === 'object') {
          applyCurrencyToObj(perAcc);
          if (perAcc.wallet && typeof perAcc.wallet === 'object') applyCurrencyToObj(perAcc.wallet);
          localStorage.setItem(accKey, JSON.stringify(perAcc));
        }
      }
      const activeAcc = readStorageJson('db_rpg_account');
      if (activeAcc && typeof activeAcc === 'object') {
        applyCurrencyToObj(activeAcc);
        localStorage.setItem('db_rpg_account', JSON.stringify(activeAcc));
      }
      const saveData = readStorageJson('db_rpg_save');
      if (saveData && typeof saveData === 'object') {
        applyCurrencyToObj(saveData);
        localStorage.setItem('db_rpg_save', JSON.stringify(saveData));
      }
      window.dispatchEvent(new CustomEvent('db_rpg_rewards_granted', {
        detail: { accountId, stageId: rewardCfg?.stageId, stageLabel: rewardCfg?.stageLabel, zeni: addZeni, gems: addGems }
      }));
    } catch (err) {
      console.warn('[battle_engine] Failed to persist stage currency rewards:', err);
    }

    return battleState.grantedCurrencySummary;
  }

  function ensureStageDropSummaryContainer(dropEl) {
    if (!dropEl || !dropEl.parentElement) return null;
    let summaryEl = document.getElementById('stageRewardMetaSummary');
    if (!summaryEl) {
      summaryEl = document.createElement('div');
      summaryEl.id = 'stageRewardMetaSummary';
      summaryEl.className = 'mb-2 rounded-lg border border-amber-400/30 bg-slate-900/90 px-2.5 py-1.5 text-[10px] space-y-1';
      dropEl.parentElement.insertBefore(summaryEl, dropEl);
    }
    return summaryEl;
  }

  function normalizeMedalKey(rawId) {
    return String(rawId || '')
      .trim()
      .replace(/^medal_/i, '')
      .replace(/_medal$/i, '');
  }

  function resolveMedalCharIdFromDrop(drop) {
    const explicit = String(drop?.targetCharId || drop?.medalCharId || drop?.charId || drop?.characterId || drop?.unitId || '').trim();
    if (explicit) {
      const dbMatch = findCharacterDbEntry(explicit);
      return dbMatch?.id || explicit;
    }

    const rawId = String(drop?.id || drop?.itemId || drop?.medalId || '').trim();
    const stripped = normalizeMedalKey(rawId);
    const dbEntry = stripped ? findCharacterDbEntry(stripped) : null;
    if (dbEntry?.id) return dbEntry.id;

    const name = String(drop?.name || '').replace(/^เหรียญ\s*/i, '').trim().toLowerCase();
    if (name && window.CHARACTERS_DB) {
      const matched = Object.values(window.CHARACTERS_DB).find(
        (entry) => entry && String(entry.name || '').trim().toLowerCase() === name
      );
      if (matched?.id) return matched.id;
    }
    return stripped || null;
  }

  function isMedalRewardDrop(drop) {
    if (!drop) return false;
    const typeText = String(drop.type || drop.category || '').toLowerCase();
    const idText = String(drop.id || '').toLowerCase();
    const nameText = String(drop.name || '').toLowerCase();
    return (
      Boolean(drop.isMedal) ||
      typeText.includes('medal') ||
      typeText.includes('shard') ||
      idText.startsWith('medal_') ||
      nameText.includes('เหรียญ')
    );
  }

  function grantMedalDropsToAccount(rolledDrops) {
    const medalAdds = {};
    const nonMedalDrops = [];

    rolledDrops.forEach((drop) => {
      const rawCharId = isMedalRewardDrop(drop) ? resolveMedalCharIdFromDrop(drop) : null;
      if (rawCharId) {
        const charId = normalizeMedalKey(rawCharId) || rawCharId;
        medalAdds[charId] = (medalAdds[charId] || 0) + (Number(drop.qty) || 1);
      } else {
        nonMedalDrops.push(drop);
      }
    });

    const charIds = Object.keys(medalAdds);
    if (!charIds.length) return nonMedalDrops;

    const accountId = battleState.accountId || resolveBattleEngineAccountId();
    const accKey = accountId ? `${ACCOUNT_DATA_KEY_PREFIX}${encodeURIComponent(accountId)}` : null;

    const addToMap = (targetMap) => {
      const next = { ...(targetMap && typeof targetMap === 'object' ? targetMap : {}) };
      charIds.forEach((cid) => {
        const dbEntry = findCharacterDbEntry(cid);
        const canonicalCid = dbEntry?.id || cid;
        const existingKey = Object.keys(next).find((k) => k.toLowerCase() === canonicalCid.toLowerCase()) || canonicalCid;
        next[existingKey] = Math.max(0, Number(next[existingKey]) || 0) + medalAdds[cid];
      });
      return next;
    };

    const globalMedals = addToMap(readStorageJson('db_rpg_char_medals'));
    try { localStorage.setItem('db_rpg_char_medals', JSON.stringify(globalMedals)); } catch {}

    let mergedAccountMedals = globalMedals;
    const mergeMedalsIntoStorageKey = (key) => {
      if (!key) return;
      const obj = readStorageJson(key);
      if (!obj || typeof obj !== 'object') return;
      obj.medals = addToMap(obj.medals);
      if (key === accKey) mergedAccountMedals = obj.medals;
      try { localStorage.setItem(key, JSON.stringify(obj)); } catch {}
    };

    mergeMedalsIntoStorageKey(accKey);
    mergeMedalsIntoStorageKey('db_rpg_account');
    mergeMedalsIntoStorageKey('db_rpg_save');

    try {
      const detail = { accountId, medals: mergedAccountMedals, globalMedals, added: medalAdds, timestamp: Date.now() };
      window.dispatchEvent(new CustomEvent('db_rpg_medals_updated', { detail }));
      if (window.parent && window.parent !== window) {
        window.parent.postMessage({ type: 'DB_RPG_MEDALS_UPDATED', payload: detail }, '*');
      }
      if (window.opener && !window.opener.closed) {
        window.opener.postMessage({ type: 'DB_RPG_MEDALS_UPDATED', payload: detail }, '*');
      }
    } catch {}

    return nonMedalDrops;
  }

  function renderStageRewardsOnVictory(rewardCfg) {
    const dropEl = document.getElementById('dropItemsPlaceholder');
    if (!dropEl) return;

    const summaryEl = ensureStageDropSummaryContainer(dropEl);
    const currencyGranted = grantCurrencyRewardsToAccount(rewardCfg.zeni, rewardCfg.gems, rewardCfg);

    if (summaryEl) {
      const currencyChips = [];
      if (currencyGranted.zeni > 0) {
        currencyChips.push(`<span class="px-1.5 py-0.5 rounded bg-amber-500/20 border border-amber-400/40 text-amber-300 font-arcade font-bold">+${currencyGranted.zeni.toLocaleString()} ZENI</span>`);
      }
      if (currencyGranted.gems > 0) {
        currencyChips.push(`<span class="px-1.5 py-0.5 rounded bg-cyan-500/20 border border-cyan-400/40 text-cyan-300 font-arcade font-bold">+${currencyGranted.gems.toLocaleString()} <img src="assets/ui/gem.png" alt="เพชร" style="display:inline-block;width:1.6em;height:1.6em;vertical-align:-0.3em"></span>`);
      }
      summaryEl.innerHTML = `
        <div class="flex items-center justify-between gap-2 text-slate-300">
          <span class="truncate">รางวัลจากด่าน: <strong class="text-amber-200">${rewardCfg.stageLabel}</strong></span>
        </div>
        ${currencyChips.length ? `<div class="flex flex-wrap gap-1 pt-0.5">${currencyChips.join('')}</div>` : ''}
      `;
    }

    const drops = rewardCfg.drops;
    if (drops.length > 0 && !battleState.dropsRolledThisBattle) {
      battleState.dropsRolledThisBattle = true;
      const rolled = drops.reduce((acc, d) => {
        if (Math.random() * 100 <= d.dropRatePct) {
          const qty = Math.floor(Math.random() * (d.maxQty - d.minQty + 1)) + d.minQty;
          acc.push({
            id: d.id,
            name: d.name,
            type: d.type,
            isMedal: d.isMedal,
            targetCharId: d.targetCharId,
            desc: d.desc,
            icon: d.icon,
            qty,
            dropRatePct: d.dropRatePct,
            healHp: d.healHp,
            restoreKi: d.restoreKi
          });
        }
        return acc;
      }, []);
      battleState.rolledDropsThisBattle = rolled;

      const bagDrops = grantMedalDropsToAccount(rolled);
      if (bagDrops.length) {
        const bag = loadBagItems();
        bagDrops.forEach((drop) => {
          const ex = bag.find((it) => it.id === drop.id || it.name === drop.name);
          if (ex) ex.qty = (Number(ex.qty) || 0) + drop.qty;
          else bag.push({ ...drop });
        });
        saveBagItems(bag);
      }
    }

    const activeRolled = Array.isArray(battleState.rolledDropsThisBattle) ? battleState.rolledDropsThisBattle : [];
    if (drops.length > 0 && activeRolled.length > 0) {
      dropEl.className = 'space-y-1';
      dropEl.innerHTML = activeRolled.map((it) => `
        <div class="flex items-center justify-between gap-2 rounded-lg border border-emerald-500/40 bg-emerald-950/35 px-2 py-1 text-[10px]">
          <div class="min-w-0">
            <div class="font-bold text-emerald-200 truncate">${it.icon} ${it.name}</div>
          </div>
          <span class="font-arcade font-extrabold text-amber-300 shrink-0">x${it.qty}</span>
        </div>`).join('');
    } else if (drops.length > 0) {
      dropEl.className = 'space-y-1.5';
      dropEl.innerHTML = `
        <div class="rounded-lg border border-slate-800 bg-slate-900/90 py-1.5 px-2 text-center text-[10px] text-slate-400">
          ไม่ได้รับไอเทมดรอปในรอบนี้
        </div>`;
    } else {
      dropEl.className = 'rounded-lg border border-slate-800 bg-slate-900/90 py-2 px-2 text-center text-[10px] text-slate-400';
      dropEl.textContent = currencyGranted.zeni > 0 || currencyGranted.gems > 0
        ? `รับรางวัลจากด่าน ${rewardCfg.stageLabel} เรียบร้อยแล้ว`
        : `ด่าน ${rewardCfg.stageLabel} ยังไม่ได้ตั้งค่าไอเทมดรอปเพิ่มเติม`;
    }
  }

  function applyStageConfigToBattle(isReset = false) {
    const sp = readSelectedStagePayload();
    battleState.stagePayload = sp;
    if (!sp) {
      battleState.currentWaveIndex = 0;
      battleState.enemies = safeCall('createInitialEnemies', [], []) || [];
      window.configuredEnemyIds = battleState.enemies.map((e) => e.dbId);
      bindPartySpecialSkills();
      updatePhaseUI();
      return;
    }
    const qWave = Number(new URLSearchParams(window.location.search || '').get('wave'));
    const waveCount = Array.isArray(sp.waves) && sp.waves.length ? sp.waves.length : 1;
    const waveIdx = (!Number.isNaN(qWave) && qWave >= 1 && qWave <= waveCount) ? qWave - 1
      : (!Number.isNaN(Number(sp.currentWaveIndex)) && sp.currentWaveIndex >= 0 && sp.currentWaveIndex < waveCount) ? Number(sp.currentWaveIndex) : 0;

    battleState.currentWaveIndex = waveIdx;
    if (typeof sp.stageIndex === 'number' && STAGE_THEMES[sp.stageIndex]) battleState.stageIndex = sp.stageIndex;

    battleState.enemies = buildEnemiesFromStageWave(sp, waveIdx);
      if (isPvpStage()) battleState.enemies.forEach((e) => { e.ki = e.maxKi; });
    window.configuredEnemyIds = battleState.enemies.map((e) => e.dbId);
    bindPartySpecialSkills();

    if (!isReset && isCanvasReady()) {
      const waveLabel = sp.waves?.[waveIdx]?.waveCode || `${sp.stageNumber || 1}-${waveIdx + 1}`;
      spawnFloatingText(canvas.width * 0.5, canvas.height * 0.18, `${sp.stageName || sp.name || 'STAGE'} • WAVE ${waveLabel}`, '#38bdf8', 14);
    }
    updatePhaseUI();
    pvpStart();
    updatePhaseUI();
  }

  // แจ้งผลการต่อสู้ให้ภารกิจประจำวัน (ครั้งเดียวต่อการต่อสู้)
  function reportDailyMission(isVictory) {
    if (battleState._missionSent || !window.cloud?.mission) return;
    battleState._missionSent = true;
    if (isPvpStage()) {
      window.cloud.mission('pvp_play');
      if (isVictory) window.cloud.mission('pvp_win');
    } else if (isVictory) {
      const stage = battleState.stagePayload || readSelectedStagePayload();
      window.cloud.mission(stage?.isEvent || stage?.category === 'event' ? 'event' : 'story');
    }
  }

  function showBattleEnd(title, desc) {
    const isVictory = String(title).toUpperCase().includes('VICTORY');
    if (isVictory && battleState._victoryModalShown) return;
    if (isVictory) battleState._victoryModalShown = true;
    if (window.Coop) {
      battleState.battleEnded = battleState.isBattleOver = true;
      battleState.phase = 'ENDED';
      window.Coop.end(isVictory, desc);
      return;
    }
    reportDailyMission(isVictory);

    battleState.battleEnded = true;
    battleState.isBattleOver = true;
    battleState.phase = 'ENDED';
    setAutoBattle(false);

    const titleEl = document.getElementById('battleResultTitle');
    const descEl = document.getElementById('battleResultDesc');
    if (titleEl) titleEl.textContent = title;
    if (descEl) descEl.textContent = desc;

    document.getElementById('victoryRewardSection')?.classList.toggle('hidden', !isVictory);

    const expListEl = document.getElementById('expSummaryList');
    const totalExpBadge = document.getElementById('totalExpEarnedBadge');
    if (isVictory && expListEl && totalExpBadge) {
      const rewardCfg = getStageRewardConfigForBattle();
      const baseExp = rewardCfg.totalExp ?? Math.max(120, Math.round(battleState.totalDamage * 0.04) + battleState.enemies.length * 90);
      const rewards = grantVictoryExpToParty(baseExp);

      totalExpBadge.textContent = `+${rewards.reduce((m, r) => Math.max(m, r.gained), 0).toLocaleString()} EXP`;
      expListEl.innerHTML = rewards.map((r) => `
        <div class="flex items-center justify-between rounded-lg bg-slate-900/90 px-2 py-1 border border-slate-800">
          <span class="font-bold text-amber-100 truncate">
            ${r.name}
            <span class="text-[10px] ${r.leveledUp ? 'text-emerald-300 font-extrabold' : 'text-slate-400'}">(LV ${r.lv}${r.leveledUp ? ' UP!' : ''})</span>
            <span class="text-[9px] text-sky-300/90 ml-1">${r.exp}/${r.nextExp} (${r.expPct}%)</span>
          </span>
          <span class="font-arcade text-[10px] font-extrabold ${r.ko ? 'text-slate-400' : 'text-emerald-400'}">+${r.gained.toLocaleString()} EXP</span>
        </div>`).join('');

      renderStageRewardsOnVictory(rewardCfg);
    }
    updatePhaseUI();
    renderPartyHUD();
    ensureReplayButton();
    document.getElementById('battleBannerModal')?.classList.remove('hidden');
  }

  function ensureReplayButton() {
    const modal = document.getElementById('battleBannerModal');
    if (!modal || modal.querySelector('#replayStageBtn')) return;

    // ถ้าหน้า HTML มีปุ่มเริ่มใหม่อยู่แล้ว ใช้ปุ่มนั้น ไม่สร้างซ้ำ
    const existing = modal.querySelector('[onclick*="resetBattle"]');
    if (existing) {
      existing.id = 'replayStageBtn';
      existing.textContent = '🔁 เล่นอีกครั้ง';
      return;
    }

    const btn = document.createElement('button');
    btn.id = 'replayStageBtn';
    btn.type = 'button';
    btn.textContent = '🔁 เล่นอีกครั้ง';
    btn.className = 'w-full my-2 py-2.5 rounded-xl bg-gradient-to-r from-emerald-400 to-sky-400 text-slate-950 text-sm font-extrabold active:scale-95 transition';
    btn.addEventListener('click', async () => {
      btn.disabled = true;
      try { await resetBattle(); } finally { btn.disabled = false; }
    });

    const stageBtn = modal.querySelector('[onclick*="goToStageSelect"]');
    if (stageBtn) stageBtn.parentNode.insertBefore(btn, stageBtn);
    else (modal.firstElementChild || modal).appendChild(btn);
  }

  function goToStageSelect() {
    try {
      localStorage.setItem('db_rpg_last_battle_result', JSON.stringify({
        accountId: battleState.accountId || resolveBattleEngineAccountId(),
        phase: battleState.phase, turnNumber: battleState.turnNumber,
        totalDamage: battleState.totalDamage, stageIndex: battleState.stageIndex, timestamp: Date.now()
      }));
    } catch {}
    if (window.parent && window.parent !== window) {
      try { window.parent.postMessage({ type: 'GO_TO_STAGE_SELECT', payload: { totalDamage: battleState.totalDamage } }, '*'); } catch {}
    }
    if ((window.location.pathname.endsWith('battle_screen_stage_clear.html') || window.location.pathname.endsWith('battle_screen_fullmap.html')) && window.history.length > 1) {
      return window.history.back();
    }
    window.location.href = './stage_select.html';
  }

  async function resetBattle() {
    hideBuffLongPressTooltip();
    clearTimeout(battleState.cutsceneTimer);
    window.hideCutsceneSkip?.();
    clearTimeout(battleState.critBannerTimer);
    ['ultraCutsceneOverlay', 'postCutsceneOverlay', 'battleBannerModal'].forEach((id) => document.getElementById(id)?.classList.add('hidden'));
    const critEl = document.getElementById('critBannerPop');
    if (critEl) { critEl.classList.remove('crit-callout-pop'); critEl.classList.add('hidden'); }

    randomizeStageBackground(false);
    await safeCallAsync('loadCharactersDatabase', []);
    safeCall('syncTeamFromStorage', [Boolean(window.ROSTER_SYNC_CONFIG?.syncFromStorageOnStart ?? true)]);
    applyOwnedAccountStarsToBattleParty();
    battleState._defeatCheckInFlight = false;
    battleState.dropsRolledThisBattle = false;
    battleState.rolledDropsThisBattle = [];
    battleState.expGrantedThisBattle = false;
    battleState.itemUsed = false;
    battleState.currencyGrantedThisBattle = false;
    battleState.grantedCurrencySummary = null;
    battleState.battleEnded = false;
    battleState.isBattleOver = false;
    battleState._victoryModalShown = false;
    battleState._missionSent = false;
    applyStageConfigToBattle(true);
    battleState._expandedBuffSlots = {};
    Object.assign(battleState, {
      selectedSlotIndex: 0, selectedEnemyIndex: 0, turnNumber: 1, totalDamage: 0, critFlashAlpha: 0,
      projectiles: [], shockwaves: [], slashBursts: [], floatingTexts: [], particles: []
    });
    renderPartyHUD();
    safeResetLastAlly();
    battleState.phase = 'ENEMY_TURN'; // ปลดสถานะจบเกม ไม่งั้นสกิลต้นเกมถูกข้าม
    battleState.busy = true;
    await safeTriggerTurnStartSkills({ advanceDurations: false, countLastAllyStep: false });
    releaseCombatLocks('PLAYER_TURN');
    if (battleState.pvp?.calc?.first === 'E') { battleState.phase = 'ENEMY_TURN'; setTimeout(runEnemyTurn, 1200); }
  }

  function resizeCanvas() {
    if (!canvas?.parentElement) return;
    const rect = canvas.parentElement.getBoundingClientRect();
    canvas.width = Math.max(300, Math.floor(rect.width));
    canvas.height = Math.max(220, Math.floor(rect.height));
  }

  canvas?.addEventListener('click', (e) => {
    const rect = canvas.getBoundingClientRect();
    const cx = ((e.clientX - rect.left) / rect.width) * canvas.width;
    const cy = ((e.clientY - rect.top) / rect.height) * canvas.height;

    // แตะตัวละครฝั่งเราในสนาม เพื่อเปลี่ยนการ์ด
    let picked = -1, best = Infinity;
    battleState.party.forEach((member, idx) => {
      if (member.hp <= 0) return;
      const dx = cx - member.pos.x * canvas.width, dy = cy - member.pos.y * canvas.height;
      const dist = Math.hypot(dx, dy);
      if (Math.abs(dx) < 40 && dy > -65 && dy < 48 && dist < best) { picked = idx; best = dist; }
    });
    if (picked !== -1) {
      if (!battleState.busy) selectPartySlot(picked);
      return;
    }

    battleState.enemies.forEach((enemy, idx) => {
      if (enemy.hp > 0 && Math.hypot(cx - enemy.pos.x * canvas.width, cy - enemy.pos.y * canvas.height) < 58) {
        const taunters = tauntingEnemies();
        if (taunters.length && !taunters.includes(enemy)) {
          spawnFloatingText(enemy.pos.x * canvas.width, enemy.pos.y * canvas.height - 32, 'ติดยั่วยุ!', '#f87171', 16);
          return;
        }
        battleState.selectedEnemyIndex = idx;
        updatePhaseUI();
        spawnShockwave(enemy.pos.x * canvas.width, enemy.pos.y * canvas.height, '#facc15', 26);
      }
    });
  });

  function animateMove(entity, fromX, fromY, toX, toY, durationMs) {
    return new Promise((resolve) => {
      if (!isCanvasReady()) return resolve();
      const start = performance.now();
      const step = (now) => {
        const t = Math.min(1, (now - start) / durationMs);
        const ease = 1 - Math.pow(1 - t, 3);
        entity.pos.x = (fromX + (toX - fromX) * ease) / canvas.width;
        entity.pos.y = (fromY + (toY - fromY) * ease) / canvas.height;
        t < 1 ? requestAnimationFrame(step) : resolve();
      };
      requestAnimationFrame(step);
    });
  }

  function launchProjectileEffect(attacker, target, vfxType, scaleMult = 1) {
    return new Promise((resolve) => {
      if (!isCanvasReady()) return resolve();
      const custom = window.Coop?.projectile(attacker, target, vfxType, canvas); // ลำแสงบอส co-op
      if (custom) {
        battleState.projectiles.push(custom);
        setTimeout(() => {
          const i = battleState.projectiles.indexOf(custom);
          if (i !== -1) battleState.projectiles.splice(i, 1);
          resolve();
        }, custom.ms);
        setTimeout(() => {
          spawnShockwave(target.pos.x * canvas.width, target.pos.y * canvas.height, '#e879f9', 70);
          spawnHitSparkles(target.pos.x * canvas.width, target.pos.y * canvas.height, '#f5d0fe', 24);
        }, custom.ms * 0.35);
        return;
      }
      const dir = target.pos.x >= attacker.pos.x ? 1 : -1;
      const sx = attacker.pos.x * canvas.width + 36 * dir, sy = attacker.pos.y * canvas.height - 8;
      const tx = target.pos.x * canvas.width, ty = target.pos.y * canvas.height;
      const colors = { beam_blue: '#38bdf8', beam_green: '#4ade80', spirit_bomb: '#60a5fa', destructo_disc: '#facc15', nova_green: '#22c55e', scatter_blast: '#fb923c' };
      const proj = { x: sx, y: sy, tx, ty, color: colors[vfxType] || '#38bdf8', radius: (vfxType === 'spirit_bomb' ? 30 : 18) * scaleMult };
      battleState.projectiles.push(proj);
      const start = performance.now();

      const tick = (now) => {
        const t = Math.min(1, (now - start) / 300);
        proj.x = sx + (tx - sx) * t;
        proj.y = sy + (ty - sy) * t;
        if (t < 1) return requestAnimationFrame(tick);
        const idx = battleState.projectiles.indexOf(proj);
        if (idx !== -1) battleState.projectiles.splice(idx, 1);
        spawnShockwave(tx, ty, proj.color, 58 * scaleMult);
        spawnHitSparkles(tx, ty, proj.color, 20);
        resolve();
      };
      requestAnimationFrame(tick);
    });
  }

  const spawnShockwave = (x, y, color, maxRadius) => battleState.shockwaves.push({ x, y, color, radius: 6, maxRadius, alpha: 0.95 });
  let spawnFloatingText = (x, y, text, color, fontSize) => battleState.floatingTexts.push({ x, y, text, color, fontSize, alpha: 1, vy: -1.15 });
  function spawnHitSparkles(x, y, colorOrArr, count, minSpd = 1.8, maxSpd = 6.0, vyOffset = 0) {
    for (let i = 0; i < count; i++) {
      const angle = (Math.PI * 2 * i) / count + (Math.random() - 0.5) * 0.4;
      const speed = minSpd + Math.random() * (maxSpd - minSpd);
      const color = Array.isArray(colorOrArr) ? colorOrArr[i % colorOrArr.length] : colorOrArr;
      battleState.particles.push({ x, y, vx: Math.cos(angle) * speed, vy: Math.sin(angle) * speed + vyOffset, life: 1.1, color, size: 2.5 + Math.random() * 4 });
    }
  }

  function drawWastelandBackground(w, h) {
    if (!ctx) return;
    const theme = STAGE_THEMES[battleState.stageIndex] || STAGE_THEMES[0];
    const img = stageImages[battleState.stageIndex];
    if (img?.complete && img.naturalWidth > 0) {
      const imgAspect = img.naturalWidth / img.naturalHeight, boxAspect = w / h;
      const drawW = imgAspect > boxAspect ? h * imgAspect : w;
      const drawH = imgAspect > boxAspect ? h : w / imgAspect;
      ctx.drawImage(img, (w - drawW) * 0.5, (h - drawH) * 0.5, drawW, drawH);
      ctx.fillStyle = 'rgba(9, 14, 26, 0.16)';
      ctx.fillRect(0, 0, w, h);
      return;
    }
    const skyGrad = ctx.createLinearGradient(0, 0, 0, h * 0.52);
    skyGrad.addColorStop(0, theme.skyTop || '#0f172a');
    skyGrad.addColorStop(0.55, theme.skyMid || '#1e3a8a');
    skyGrad.addColorStop(1, theme.skyBot || '#38bdf8');
    ctx.fillStyle = skyGrad;
    ctx.fillRect(0, 0, w, h * 0.55);

    const groundGrad = ctx.createLinearGradient(0, h * 0.44, 0, h);
    groundGrad.addColorStop(0, theme.groundTop || '#4d7c0f');
    groundGrad.addColorStop(1, theme.groundBot || '#1a2e05');
    ctx.fillStyle = groundGrad;
    ctx.fillRect(0, h * 0.44, w, h * 0.56);
  }

  function drawCanvasWavePill(w) {
    if (!ctx) return;
    const waveInfo = getStageWaveInfo();
    const text = `WAVE ${waveInfo.currentIndex + 1}/${waveInfo.totalWaves}`;
    ctx.save();
    ctx.font = '900 11px Orbitron, Kanit, sans-serif';
    const textW = ctx.measureText(text).width;
    const padX = 10, boxH = 22, boxW = Math.ceil(textW + padX * 2), x = 10, y = 10;
    ctx.fillStyle = 'rgba(2, 6, 23, 0.78)';
    ctx.strokeStyle = 'rgba(250, 204, 21, 0.75)';
    ctx.lineWidth = 1.2;
    ctx.fillRect(x, y, Math.min(w - 20, boxW), boxH);
    ctx.strokeRect(x, y, Math.min(w - 20, boxW), boxH);
    ctx.fillStyle = '#fde047';
    ctx.textAlign = 'left';
    ctx.fillText(text, x + padX, y + 15);
    ctx.restore();
  }

  function getSpriteFrameMetrics(char, activeImg, canvasH = 300) {
    const rawW = Math.max(1, activeImg?.naturalWidth || 64), rawH = Math.max(1, activeImg?.naturalHeight || 64);
    const bounds = (activeImg ? safeGetTrimmedBounds(activeImg) : null) || { sx: 0, sy: 0, sw: rawW, sh: rawH };
    const st = char?.animState || 'idle';
    const isSpecial = st === 'super_atk' || st === 'ultra_super';
    const isAtk = !['idle', 'guard', 'hurt', 'dodge'].includes(st);
    const boost = char?.maxDraw ? 1.0 : st === 'dodge' ? 1.05 : isSpecial ? Number(char?.superScaleBoost || 1.25) : isAtk ? 1.15 : 1.0;

    let drawH = Math.round(Math.max(48, Math.min(canvasH * (char?.maxDraw || 0.36), canvasH * Number(char?.scale ?? 0.275) * 0.72)) * boost);
    if (!char._spriteSizeMemory) char._spriteSizeMemory = {};
    const memKey = isSpecial ? 'special' : (isAtk ? 'attack' : 'base');
    const prevMem = char._spriteSizeMemory[memKey] || 0;

    if (!isAtk && activeImg?.complete && bounds.sh > 0) char._spriteSizeMemory.baseBoundsSh = bounds.sh;
    if (prevMem > 0 && drawH < prevMem * 0.78) drawH = prevMem;
    else if (activeImg?.complete && rawH > 1 && bounds.sh > 0) char._spriteSizeMemory[memKey] = Math.max(prevMem, drawH);

    const baseSh = char._spriteSizeMemory.baseBoundsSh || bounds.sh;
    if (isAtk && baseSh > 0 && bounds.sh > baseSh * 1.15) drawH = Math.round(drawH * Math.min(2.2, bounds.sh / baseSh));

    // รูปที่มีออร่า: ย่อ/ขยายโดยอิงความสูง "ตัวจริง" (พิกเซลในรูป) ไม่นับออร่า
    const AURA_BODY_H = { char_010: 48, char_020: 50, char_021: 68 };
    const cid = char?.dbId || char?.id;
    const bodyH = Number(AURA_BODY_H[cid] || 0);
    const hasAura = st === 'idle' || (st === 'super_atk' && cid === 'char_020');
    if (bodyH > 0 && hasAura && bounds.sh > bodyH) drawH = Math.round(drawH * bounds.sh / bodyH);

    const ratio = drawH / Math.max(1, bounds.sh);
    return { bounds, drawW: Math.max(16, Math.round(bounds.sw * ratio)), drawH: Math.max(16, drawH) };
  }

  function drawFighterSprite(char, x, y, bobY, facingRight = true, now = performance.now(), isSelectedPlayer = false) {
    if (!ctx || char.hp <= 0) return;
    ctx.fillStyle = 'rgba(0, 0, 0, 0.46)';
    ctx.beginPath(); ctx.ellipse(x, y + 34, 28, 7, 0, 0, Math.PI * 2); ctx.fill();

    if (isSelectedPlayer && battleState.phase === 'PLAYER_TURN') {
      ctx.strokeStyle = '#38bdf8'; ctx.lineWidth = 2;
      ctx.beginPath(); ctx.ellipse(x, y + 34, 33, 9, 0, 0, Math.PI * 2); ctx.stroke();
    }

    const activeImg = safeGetActiveFrameImage(char, now);
    if (activeImg) {
      ctx.save();
      ctx.imageSmoothingEnabled = false;
      ctx.translate(x, y + 34 + bobY);
      if (!facingRight) ctx.scale(-1, 1);
      const { bounds, drawW, drawH } = getSpriteFrameMetrics(char, activeImg, canvas?.height || 300);
      const footY = -drawH + 10;
      if (char.animState === 'dodge' && String(char.statusCfg?.dodge?.style || 'afterimage').toLowerCase() !== 'sidestep') {
        ctx.globalAlpha = 0.72;
        ctx.drawImage(activeImg, bounds.sx, bounds.sy, bounds.sw, bounds.sh, -drawW / 2 - 14, footY, drawW, drawH);
        ctx.globalAlpha = 1.0;
      }
      ctx.drawImage(activeImg, bounds.sx, bounds.sy, bounds.sw, bounds.sh, -drawW / 2, footY, drawW, drawH);
      ctx.restore();
    }
  }

  function drawYouFoolCountdown(unit, x, headTopY) {
    const fn = window.getYouFoolCountdown;
    const remain = unit._remoteYouFool !== undefined ? unit._remoteYouFool : typeof fn === 'function' ? fn(unit) : null;
    if (remain === null || remain === undefined || !ctx) return headTopY;
    const text = remain > 0 ? `YOU FOOL ⏳ ${remain}` : 'YOU FOOL ⚠';
    ctx.save();
    ctx.font = '800 10px Orbitron, Kanit, sans-serif';
    ctx.textAlign = 'center';
    const pillW = Math.max(66, ctx.measureText(text).width + 14), pillH = 15;
    const pillX = x - pillW / 2, pillY = headTopY - pillH - 2;
    const urgent = remain <= 1;
    ctx.fillStyle = 'rgba(15, 23, 42, 0.92)';
    ctx.strokeStyle = urgent ? '#ef4444' : '#f59e0b';
    ctx.lineWidth = 1.5;
    ctx.fillRect(pillX, pillY, pillW, pillH);
    ctx.strokeRect(pillX, pillY, pillW, pillH);
    ctx.fillStyle = urgent ? '#fecaca' : '#fde68a';
    ctx.fillText(text, x, pillY + 11);
    ctx.restore();
    return pillY - 4;
  }

  function getHeadTopY(unit, baseY, bobY, h, now) {
    const img = safeGetActiveFrameImage(unit, now);
    const visualH = img ? getSpriteFrameMetrics(unit, img, h).drawH : Math.round(Math.max(48, Math.min(h * 0.36, h * Number(unit?.scale ?? 0.275) * 0.72)));
    return baseY + 34 + bobY - visualH + 10;
  }

  function drawEnemySprite(enemy, idx, w, h, bobY, now = performance.now()) {
    if (!ctx || enemy.hp <= 0) return;
    enemy.isEnemy = true;
    const x = enemy.pos.x * w, spriteBaseY = enemy.pos.y * h - 16;
    const activeImg = safeGetActiveFrameImage(enemy, now);
    const visualH = activeImg ? getSpriteFrameMetrics(enemy, activeImg, h).drawH : Math.round(Math.max(48, Math.min(h * 0.36, h * Number(enemy?.scale ?? 0.275) * 0.72)));
    const headTopY = spriteBaseY + 34 + bobY - visualH + 10;

    drawFighterSprite(enemy, x, spriteBaseY, bobY, false, now, false);

    const barW = 54, barH = 5.5, bx = x - barW / 2, by = headTopY - 10 - barH;
    const pct = Math.max(0, Math.min(1, enemy.hp / Math.max(1, enemy.maxHp)));
    const eRpsCfg = safeGetRpsCfg(enemy.rpsType, idx);

    ctx.font = '800 10px Kanit, sans-serif'; ctx.textAlign = 'center'; ctx.lineWidth = 2.5; ctx.strokeStyle = 'rgba(9, 13, 22, 0.9)';
    ctx.strokeText(`${eRpsCfg.icon} ${eRpsCfg.short}`, x, by - 4);
    ctx.fillStyle = eRpsCfg.color;
    ctx.fillText(`${eRpsCfg.icon} ${eRpsCfg.short}`, x, by - 4);

    if (enemy.dbId !== 'boss_ape') { // บอสเรดมีหลอดใหญ่ด้านบนแล้ว
      ctx.fillStyle = 'rgba(15, 23, 42, 0.88)'; ctx.fillRect(bx - 1, by - 1, barW + 2, barH + 2);
      ctx.fillStyle = pct < 0.3 ? '#fb7185' : '#ef4444'; ctx.fillRect(bx, by, barW * pct, barH);
    }

    const enemyBuffs = safeGetBuffEntries(enemy);
    let topAnchorY = by - 14;
    if (enemyBuffs.length > 0) {
      ctx.save();
      ctx.font = '800 9px Orbitron, Kanit, sans-serif';
      ctx.textAlign = 'center';
      enemyBuffs.slice(0, 3).forEach((bEntry, bIdx) => {
        const tagText = formatBuffChipLabel(bEntry);
        const pillW = Math.min(116, Math.max(44, ctx.measureText(tagText).width + 10));
        const pillH = 13;
        const pillY = by - 16 - bIdx * (pillH + 3);
        const pillX = x - pillW / 2;

        ctx.fillStyle = 'rgba(15, 23, 42, 0.92)';
        ctx.strokeStyle = '#f472b6';
        ctx.lineWidth = 1.2;
        ctx.fillRect(pillX, pillY, pillW, pillH);
        ctx.strokeRect(pillX, pillY, pillW, pillH);

        ctx.fillStyle = '#fbcfe8';
        ctx.fillText(tagText, x, pillY + 9.5);
        topAnchorY = Math.min(topAnchorY, pillY - 4);
      });
      ctx.restore();
    }

    topAnchorY = drawYouFoolCountdown(enemy, x, topAnchorY + 2);

    if (idx === battleState.selectedEnemyIndex && battleState.phase === 'PLAYER_TURN') {
      // ลูกศรเป้าหมาย: สีแดง ใหญ่ เรืองแสงวูบวาบ และเด้งขึ้นลง
      const pulse = (Math.sin(performance.now() / 170) + 1) / 2;
      const bottom = topAnchorY - 2 - pulse * 6;
      ctx.save();
      ctx.shadowColor = '#ff1f1f';
      ctx.shadowBlur = 8 + pulse * 22;
      ctx.fillStyle = `rgb(255, ${Math.round(30 + pulse * 70)}, ${Math.round(30 + pulse * 50)})`;
      ctx.strokeStyle = '#ffffff';
      ctx.lineWidth = 2.5;
      ctx.lineJoin = 'round';
      ctx.beginPath();
      ctx.moveTo(x, bottom);
      ctx.lineTo(x - 17, bottom - 18);
      ctx.lineTo(x - 7, bottom - 18);
      ctx.lineTo(x - 7, bottom - 30);
      ctx.lineTo(x + 7, bottom - 30);
      ctx.lineTo(x + 7, bottom - 18);
      ctx.lineTo(x + 17, bottom - 18);
      ctx.closePath();
      ctx.fill();
      ctx.shadowBlur = 0;
      ctx.stroke();
      ctx.restore();
    }
  }

  function renderLoop(now) {
    if (!canvas || !ctx) {
      battleState._renderLoopStarted = false;
      return;
    }
    resizeCanvas();
    const w = canvas.width, h = canvas.height;
    ctx.save();
    if (battleState.screenShake > 0) {
      ctx.translate((Math.random() - 0.5) * battleState.screenShake, (Math.random() - 0.5) * battleState.screenShake);
      battleState.screenShake = Math.max(0, battleState.screenShake - 0.85);
    }
    drawWastelandBackground(w, h);
    drawCanvasWavePill(w);

    if (battleState.critFlashAlpha > 0) {
      ctx.fillStyle = `rgba(${battleState.critFlashColor}, ${battleState.critFlashAlpha})`;
      ctx.fillRect(0, 0, w, h);
      battleState.critFlashAlpha = Math.max(0, battleState.critFlashAlpha - 0.032);
    }

    battleState.enemies.forEach((e, idx) => {
      if (e.flashTimer > 0) e.flashTimer = Math.max(0, e.flashTimer - 16);
      drawEnemySprite(e, idx, w, h, Math.sin(now * 0.005 + e.bobOffset) * 3, now);
    });
    battleState.party.forEach((c, idx) => {
      const cBob = Math.sin(now * 0.005 + c.bobOffset) * 1.5;
      drawFighterSprite(c, c.pos.x * w, c.pos.y * h, cBob, true, now, idx === battleState.selectedSlotIndex);
      if (c.hp > 0) drawYouFoolCountdown(c, c.pos.x * w, getHeadTopY(c, c.pos.y * h, cBob, h, now) - 6);
    });

    battleState.projectiles.forEach((p) => {
      if (p.draw) return p.draw(ctx);
      ctx.save(); ctx.shadowColor = p.color; ctx.shadowBlur = 18; ctx.fillStyle = p.color;
      ctx.beginPath(); ctx.arc(p.x, p.y, p.radius, 0, Math.PI * 2); ctx.fill();
      ctx.fillStyle = '#ffffff'; ctx.beginPath(); ctx.arc(p.x, p.y, p.radius * 0.48, 0, Math.PI * 2); ctx.fill();
      ctx.restore();
    });

    for (let i = battleState.slashBursts.length - 1; i >= 0; i--) {
      const sb = battleState.slashBursts[i];
      if ((sb.alpha -= sb.decay) <= 0) { battleState.slashBursts.splice(i, 1); continue; }
      sb.length += 1.6;
      ctx.save(); ctx.translate(sb.x, sb.y); ctx.rotate(sb.angle); ctx.globalAlpha = sb.alpha;
      ctx.shadowColor = sb.color; ctx.shadowBlur = 14; ctx.fillStyle = sb.color;
      ctx.beginPath(); ctx.moveTo(-sb.length * 0.5, 0); ctx.lineTo(0, -sb.width * 0.55); ctx.lineTo(sb.length * 0.5, 0); ctx.lineTo(0, sb.width * 0.55); ctx.closePath(); ctx.fill();
      ctx.fillStyle = '#ffffff'; ctx.fillRect(-sb.length * 0.35, -1.2, sb.length * 0.7, 2.4);
      ctx.restore();
    }

    for (let i = battleState.shockwaves.length - 1; i >= 0; i--) {
      const sw = battleState.shockwaves[i];
      if ((sw.alpha -= 0.055) <= 0) { battleState.shockwaves.splice(i, 1); continue; }
      sw.radius += 3.6;
      ctx.save(); ctx.strokeStyle = sw.color; ctx.globalAlpha = sw.alpha; ctx.lineWidth = 3;
      ctx.beginPath(); ctx.arc(sw.x, sw.y, sw.radius, 0, Math.PI * 2); ctx.stroke();
      ctx.restore();
    }

    for (let i = battleState.particles.length - 1; i >= 0; i--) {
      const p = battleState.particles[i];
      if ((p.life -= 0.04) <= 0) { battleState.particles.splice(i, 1); continue; }
      p.x += p.vx; p.y += p.vy;
      ctx.save(); ctx.globalAlpha = p.life; ctx.fillStyle = p.color;
      ctx.beginPath(); ctx.arc(p.x, p.y, p.size, 0, Math.PI * 2); ctx.fill();
      ctx.restore();
    }

    for (let i = battleState.floatingTexts.length - 1; i >= 0; i--) {
      const ft = battleState.floatingTexts[i];
      if ((ft.alpha -= 0.018) <= 0) { battleState.floatingTexts.splice(i, 1); continue; }
      ft.y += ft.vy;
      ctx.save(); ctx.globalAlpha = ft.alpha; ctx.font = `900 ${ft.fontSize}px Orbitron, sans-serif`;
      ctx.textAlign = 'center'; ctx.lineWidth = 4; ctx.strokeStyle = '#090d16';
      ctx.strokeText(ft.text, ft.x, ft.y); ctx.fillStyle = ft.color; ctx.fillText(ft.text, ft.x, ft.y);
      ctx.restore();
    }
    ctx.restore();

    if (
      battleState._initialized &&
      !battleState.battleEnded &&
      !battleState._victoryModalShown &&
      !battleState._defeatCheckInFlight &&
      !battleState.attackLock &&
      !battleState.busy &&
      !battleState.isAnimating &&
      areAllEnemiesDefeated()
    ) {
      resolveVictoryOrAdvanceWave().catch((err) => {
        console.warn('[battle_engine] fallback victory check failed:', err);
      });
    }

    if (
      battleState._initialized &&
      !battleState.isBattleOver &&
      !battleState._victoryModalShown &&
      !battleState.attackLock &&
      !battleState.busy &&
      !battleState.isAnimating &&
      battleState.party.length > 0 &&
      partyWiped()
    ) {
      showBattleEnd('DEFEAT', 'ทีมนักรบพ่ายแพ้ในเทิร์นนี้ ลองกดเริ่มด่านใหม่ได้เลย');
    }

    requestAnimationFrame(renderLoop);
  }

  function startRenderLoopOnce() {
    if (battleState._renderLoopStarted) return;
    battleState._renderLoopStarted = true;
    requestAnimationFrame(renderLoop);
  }

  function loadBagItems() {
    for (const key of BAG_STORAGE_KEYS) {
      const parsed = readStorageJson(key);
      const list = Array.isArray(parsed) ? parsed : (Array.isArray(parsed?.items) ? parsed.items : null);
      if (list?.length) {
        return list.map((it, i) => ({
          id: it.id || `item_${i}`, name: it.name || 'ไอเทม', desc: it.desc || it.effect || 'ไอเทมจากกระเป๋าผู้เล่น',
          qty: Number(it.qty ?? it.count ?? 1), icon: it.icon || '🧪',
          healHp: Number(it.healHp || 0), restoreKi: Number(it.restoreKi || 0)
        })).filter((it) => it.qty > 0);
      }
    }
    return [];
  }

  const usableInBattle = (it) => it.healHp > 0 || it.restoreKi > 0; // เหรียญตัวละครไม่แสดง

  function saveBagItems(items) {
    try { localStorage.setItem('db_rpg_bag', JSON.stringify(items)); } catch {}
    updateBagBadge();
  }

  function updateBagBadge() {
    const badge = document.getElementById('bagCountBadge');
    if (badge) badge.textContent = String(loadBagItems().filter(usableInBattle).reduce((s, it) => s + (Number(it.qty) || 0), 0));
  }

  function openItemBagModal() {
    renderItemBagList();
    document.getElementById('itemBagModal')?.classList.remove('hidden');
  }
  const closeItemBagModal = () => document.getElementById('itemBagModal')?.classList.add('hidden');

  function renderItemBagList() {
    const listEl = document.getElementById('itemBagList');
    if (!listEl) return;
    const items = loadBagItems();
    updateBagBadge();

    if (!items.some(usableInBattle)) {
      listEl.innerHTML = `
        <div class="rounded-xl border border-dashed border-slate-700 bg-slate-950/70 p-4 text-center space-y-1">
          <div class="text-xs font-bold text-slate-300">ยังไม่มีไอเทมในกระเป๋า</div>
          <div class="text-[11px] text-slate-400">เตรียมช่องไว้รองรับยาฟื้นพลังหรือไอเทมที่ซื้อจากร้านค้าในอนาคต</div>
        </div>
        <div class="grid grid-cols-2 gap-2">
          <div class="rounded-lg border border-slate-800 bg-slate-950/50 p-2.5 text-center text-[11px] text-slate-500">ช่องว่างไอเทม</div>
          <div class="rounded-lg border border-slate-800 bg-slate-950/50 p-2.5 text-center text-[11px] text-slate-500">ช่องว่างไอเทม</div>
        </div>`;
      return;
    }

    listEl.innerHTML = items.map((item, idx) => !usableInBattle(item) ? '' : `
      <div class="flex items-center justify-between gap-2 rounded-xl border border-slate-700/80 bg-slate-950/80 p-2.5">
        <div class="flex items-center gap-2 min-w-0">
          <span class="text-lg">${item.icon}</span>
          <div class="min-w-0">
            <div class="text-xs font-extrabold text-amber-200 truncate">${item.name} <span class="text-cyan-300">x${item.qty}</span></div>
            <div class="text-[10px] text-slate-400 truncate">${item.desc}</div>
          </div>
        </div>
        <button onclick="useBagItem(${idx})" class="px-2.5 py-1 rounded-lg bg-emerald-500 hover:bg-emerald-400 text-slate-950 text-[11px] font-extrabold shrink-0">ใช้</button>
      </div>`).join('');
  }

  function useBagItem(idx) {
    if (battleState.phase === 'ENDED' || battleState.battleEnded || window.Items?.blocked() || battleState.phase !== 'PLAYER_TURN' || battleState.busy) return; // ใช้ได้เฉพาะเทิร์นตัวเอง
    const items = loadBagItems();
    const item = items[idx];
    const target = battleState.party[battleState.selectedSlotIndex] || battleState.party.find((m) => m.hp > 0);
    if (!item || item.qty <= 0 || !target) return;

    if (item.healHp > 0) {
      target.hp = Math.min(target.maxHp, target.hp + item.healHp);
      target.currentHp = target.hp;
      showUnitBuffPopup(target, `+${item.healHp.toLocaleString()} HP`, '#4ade80', 14);
    }
    if (item.restoreKi > 0) {
      target.ki = Math.min(target.maxKi, target.ki + item.restoreKi);
      if (item.healHp <= 0) showUnitBuffPopup(target, `KI +${item.restoreKi}`, '#38bdf8', 14);
    }

    battleState.itemUsed = true;
    item.qty -= 1;
    saveBagItems(items.filter((it) => it.qty > 0));
    renderPartyHUD();
    renderItemBagList();
  }

  function bindSkillDefeatedEvent() {
    if (battleState._skillDefeatedBound) return;
    battleState._skillDefeatedBound = true;
    window.addEventListener('battle:enemies-defeated', async () => {
      if (battleState._victoryModalShown) return;
      const aliveEnemies = (battleState.enemies || []).filter((e) => e && Number(e.hp) > 0);
      if (aliveEnemies.length > 0) return;
      await resolveVictoryOrAdvanceWave();
    });
  }

  function bindPartyDefeatedEvent() {
    if (battleState._partyDefeatedBound) return;
    battleState._partyDefeatedBound = true;
    window.addEventListener('battle:party-defeated', () => {
      if (battleState.isBattleOver || battleState._victoryModalShown) return;
      if ((battleState.party || []).some((m) => m && Number(m.hp) > 0) || window.Coop?.hasReserve()) return;
      showBattleEnd('DEFEAT', 'ทีมนักรบพ่ายแพ้ในเทิร์นนี้ ลองกดเริ่มด่านใหม่ได้เลย');
    });
  }

  async function initBattleScreen() {
    if (battleState._initialized) return;
    battleState._initialized = true;
    bindSkillDefeatedEvent();
    bindPartyDefeatedEvent();
    resizeCanvas();
    randomizeStageBackground(false);
    await safeCallAsync('loadCharactersDatabase', []);
    if (getFn('syncTeamFromStorage')) {
      safeCall('syncTeamFromStorage', [Boolean(window.ROSTER_SYNC_CONFIG?.syncFromStorageOnStart ?? true)]);
    } else if (getFn('createInitialPartyFromJson')) {
      battleState.party = safeCall('createInitialPartyFromJson', [], []) || [];
    }

    applyOwnedAccountStarsToBattleParty();
    battleState._defeatCheckInFlight = false;
    battleState.dropsRolledThisBattle = false;
    battleState.rolledDropsThisBattle = [];
    battleState.expGrantedThisBattle = false;
    battleState.itemUsed = false;
    battleState.currencyGrantedThisBattle = false;
    battleState.grantedCurrencySummary = null;
    battleState.battleEnded = false;
    battleState.isBattleOver = false;
    battleState._victoryModalShown = false;
    battleState._missionSent = false;
    applyStageConfigToBattle(false);
    if (window.Coop) {
      await window.Coop.setup({
        build: (team) => { battleState.party = team.map((m, i) => instantiateBattleCharacterFromJson(m, i, 2)); applyOwnedAccountStarsToBattleParty({ team, roster: team }); return battleState.party; },
        bind: bindPartySpecialSkills,
        endTurn: () => { releaseCombatLocks('ENEMY_TURN'); return runEnemyTurn(); }
      });
    }
    renderPartyHUD();
    safeResetLastAlly();
    if (window.PvpLive) ['autoBattleBtn', 'bagBtn'].forEach((id) => document.getElementById(id)?.setAttribute('hidden', ''));
    updateBagBadge();
    startRenderLoopOnce();
    await pvpOpen();
    await safeTriggerTurnStartSkills({ advanceDurations: false, countLastAllyStep: false });
    const foeFirst = battleState.pvp?.calc?.first === 'E';
    releaseCombatLocks((window.PvpLive && !window.PvpLive.host) || foeFirst ? 'ENEMY_TURN' : 'PLAYER_TURN');
    if (foeFirst) setTimeout(runEnemyTurn, 600);
  }

  // สู้สด: host ส่งภาพเคลื่อนไหวให้ guest เล่นตาม (h = ทีม host, g = ทีม guest)
  const fxSize = () => [canvas?.width || 400, canvas?.height || 300];
  const fxRef = (u) => {
    const i = battleState.party.indexOf(u);
    if (i >= 0) return ['h', i];
    const j = battleState.enemies.indexOf(u);
    return j >= 0 ? ['g', j] : null;
  };
  // ตำแหน่งบนจอ = ตัวที่อยู่ใกล้สุด + ระยะห่าง (guest จะกลับซ้ายขวา)
  const fxPoint = (x, y) => {
    const [w, h] = fxSize();
    let best = null;
    [...battleState.party, ...battleState.enemies].forEach((u) => {
      const dx = x / w - u.homePos.x, dy = y / h - u.homePos.y, d = dx * dx + dy * dy;
      if (!best || d < best.d) best = { d, p: [fxRef(u), dx, dy] };
    });
    return best?.p;
  };
  // จุดพุ่งตัว: อ้างอิงตัวเองถ้าอยู่แถวบ้าน ไม่งั้นอ้างอิงเป้าหมายฝั่งตรงข้าม (ตัวที่ความสูงตรงกัน)
  // สองฝั่งยืนไม่สมมาตรกัน ถ้าใช้ "ตัวที่ใกล้สุด" เครื่องรับจะพุ่งไปที่ว่าง
  const fxMovePoint = (u, x, y) => {
    const [w, h] = fxSize();
    const gap = (t) => Math.abs(y / h - t.pos.y) * 10 + Math.abs(x / w - t.pos.x);
    let anchor = u;
    if (Math.hypot(x / w - u.homePos.x, y / h - u.homePos.y) > 0.08) {
      const foes = battleState.party.includes(u) ? battleState.enemies : battleState.party;
      anchor = foes.filter((t) => t.hp >= 0).sort((a, b) => gap(a) - gap(b))[0] || u;
    }
    return [fxRef(anchor), x / w - anchor.homePos.x, y / h - anchor.homePos.y];
  };
  { // pvp_live.js โหลดทีหลังไฟล์นี้ จึงต้องเช็กว่าเป็น host ตอนเรียกใช้
    const relay = (fn, pack) => (...args) => {
      const live = window.PvpLive || window.Coop;
      if (live?.host) { try { live.fx(pack(...args)); } catch {} }
      return fn(...args);
    };
    safeSetAnim = relay(safeSetAnim, (u, key, ms) => ['anim', fxRef(u), key, ms]);
    animateMove = relay(animateMove, (u, fx, fy, tx, ty, ms) => ['move', fxRef(u), fxMovePoint(u, fx, fy), fxMovePoint(u, tx, ty), ms]);
    launchProjectileEffect = relay(launchProjectileEffect, (a, t, type, scale) => ['shot', fxRef(a), fxRef(t), type, scale]);
    spawnFloatingText = relay(spawnFloatingText, (x, y, text, color, size) => ['text', fxPoint(x, y), text, color, size]);
    playCenterCutscene = relay(playCenterCutscene, (u, name, ms, cfg) => ['cut', fxRef(u), name, ms, cfg]);
    playEnemySkillBanner = relay(playEnemySkillBanner, (u, name, ms, cfg) => ['banner', fxRef(u), name, ms, cfg]);
  }
  // เครื่องรับ: เล่นคัตซีนทีละอันตามลำดับ ไม่ให้อันใหม่ถูกตัวจับเวลาของอันเก่าปิดทับ
  let remoteCutChain = Promise.resolve();
  const queueRemoteCut = (run) => {
    remoteCutChain = remoteCutChain
      .then(() => Promise.race([Promise.resolve().then(run), sleep(60000)]))
      .catch((e) => console.warn('[pvp] คัตซีน', e));
  };
  function playRemoteFx([type, ...a]) {
    const [w, h] = fxSize();
    const mirror = !window.Coop;
    const unitOf = (r) => r && ((r[0] === 'h') === mirror ? battleState.enemies : battleState.party)[r[1]];
    const at = (p) => { const u = p && unitOf(p[0]); return u && [(u.homePos.x + (mirror ? -p[1] : p[1])) * w, (u.homePos.y + p[2]) * h]; };
    const u = unitOf(a[0]);
    if (type === 'anim' && u) safeSetAnim(u, a[1], a[2]);
    if (type === 'move' && u) {
      const from = at(a[1]), to = at(a[2]);
      if (from && to) animateMove(u, ...from, ...to, a[3]).then(() => {
        if (Math.hypot(to[0] - u.homePos.x * w, to[1] - u.homePos.y * h) < 4) Object.assign(u.pos, u.homePos);
      });
    }
    if (type === 'shot' && u && unitOf(a[1])) launchProjectileEffect(u, unitOf(a[1]), a[2], a[3]);
    if (type === 'text') { const p = at(a[0]); if (p && !/คุณ|คู่แข่ง/.test(a[1])) spawnFloatingText(...p, a[1], a[2], a[3]); }
    if (type === 'cut' && u) queueRemoteCut(() => playCenterCutscene(u, a[1], a[2], a[3] || null));
    if (type === 'banner' && u) queueRemoteCut(() => playEnemySkillBanner(u, a[1], a[2], a[3] || null));
    if (type === 'skill' && u) queueRemoteCut(() => window.playSkillCutsceneExact?.(u, a[1]));
  }

  window.PvpEngine = {
    fx: playRemoteFx, attack: triggerPlayerAttack,
    skillCut: (u, sk) => { const live = window.PvpLive || window.Coop; if (live?.host) live.fx(['skill', fxRef(u), sk]); },
    state: battleState, render: renderPartyHUD, end: showBattleEnd, next: pvpNext, preview: pvpPreview, intro: showInitiative, guestLoad: pvpGuestLoad, queueCut: (run) => queueRemoteCut(run), enemyTurn: runEnemyTurn,
    anim: (u, key, ms) => safeSetAnim(u, key, ms),
    float: (u, text) => spawnFloatingText(u.pos.x * (canvas?.width || 400), u.pos.y * (canvas?.height || 300) - 30, text, '#fca5a5', 17)
  };

  Object.assign(window, {
    initBattleScreen,
    resetBattle,
    triggerPlayerAttack,
    renderPartyHUD,
    toggleAutoBattle,
    openItemBagModal,
    closeItemBagModal,
    useBagItem,
    goToStageSelect,
    selectPartySlot,
    cycleStageBackground,
    randomizeStageBackground,
    playEnemySkillBanner
  });

  if (document.readyState === 'complete' || document.readyState === 'interactive') setTimeout(initBattleScreen, 0);
  else window.addEventListener('DOMContentLoaded', initBattleScreen, { once: true });
})();
