// special_skill_manager_9.js
(() => {
  const MAX_STACKS_DEFAULT = 5;
  const PERMANENT_TURNS = 999;
  const DEBUG_SKILLS = true;

  const VIDEO_EXT_RE = /\.(mp4|webm|ogg|mov)(\?|#|$)/i;
  const isVideoMediaSrc = (src = '') => {
    const s = String(src || '').trim();
    return s.startsWith('data:video/') || s.startsWith('blob:') || VIDEO_EXT_RE.test(s);
  };

  const isOncePerGameSkill = (sk) => {
    const skillName = String(sk?.baseSkillName || sk?.name || '')
      .replace(/\s*\([^)]*\)\s*$/, '')
      .trim()
      .toLowerCase();
    return skillName === 'you fool';
  };

  const HOOK_LABELS = {
    on_turn_start: 'ต้นเทิร์น',
    on_attack: 'ตอนโจมตี',
    on_super_attack: 'ตอนใช้ท่าไม้ตาย',
    on_hit: 'ตอนถูกโจมตี',
    on_dodge: 'ตอนหลบได้',
    on_ko: 'ตอน KO'
  };

  const EFFECT_PRESETS = {
    atk_pct: { label: 'ATK %', stat: 'atk', mode: 'pct', colorClass: 'bg-amber-500/20 text-amber-200 border-amber-400/50', desc: (v) => `พลังโจมตี (ATK) ${v >= 0 ? '+' : ''}${v}%` },
    def_pct: { label: 'DEF %', stat: 'def', mode: 'pct', colorClass: 'bg-sky-500/20 text-sky-200 border-sky-400/50', desc: (v) => `พลังป้องกัน (DEF) ${v >= 0 ? '+' : ''}${v}%` },
    crit_rate: { label: 'CRIT %', stat: 'critRatePct', mode: 'flat', colorClass: 'bg-yellow-500/20 text-yellow-200 border-yellow-400/50', desc: (v) => `โอกาสติดคริติคอล ${v >= 0 ? '+' : ''}${v}%` },
    crit_dmg: { label: 'CRIT DMG', stat: 'critDmgMult', mode: 'mult', colorClass: 'bg-orange-500/20 text-orange-200 border-orange-400/50', desc: (v) => `ตัวคูณความแรงคริติคอล ${v >= 0 ? '+' : ''}${Number(v).toFixed(2)}x` },
    dodge_pct: { label: 'DODGE %', stat: 'dodgePct', mode: 'flat', colorClass: 'bg-cyan-500/20 text-cyan-200 border-cyan-400/50', desc: (v) => `โอกาสหลบหลีก ${v >= 0 ? '+' : ''}${v}%` },
    dmg_reduce: { label: 'DR %', stat: 'damageReductionPct', mode: 'flat', colorClass: 'bg-indigo-500/20 text-indigo-200 border-indigo-400/50', desc: (v) => `ลดความเสียหายที่ได้รับ ${v}%` },
    enemy_miss: { label: 'MISS %', stat: 'enemyMissPct', mode: 'flat', colorClass: 'bg-pink-500/20 text-pink-200 border-pink-400/50', desc: (v) => `โอกาสศัตรูโจมตีพลาด ${v}%` },
    heal_pct: { label: 'HEAL %', stat: 'healPct', mode: 'heal', colorClass: 'bg-emerald-500/20 text-emerald-200 border-emerald-400/50', desc: (v) => `ฟื้นฟู HP ${v}% ของพลังชีวิตสูงสุด` },
    ki_gain: { label: '+KI', stat: 'ki', mode: 'ki', colorClass: 'bg-fuchsia-500/20 text-fuchsia-200 border-fuchsia-400/50', desc: (v) => `ฟื้นฟูพลัง Ki ${v >= 0 ? '+' : ''}${v}` },
    taunt: { label: 'TAUNT', stat: 'tauntActive', mode: 'taunt', colorClass: 'bg-rose-500/20 text-rose-200 border-rose-400/50', desc: () => `ดึงดูดความสนใจให้ศัตรูเล็งเป้ามาที่ตัวนี้` }
  };

  const state = window._specialSkill3State || {
    lastAllyUnitId: null,
    lastAllyTurn: -1,
    initialTurnTriggered: false,
    cutscenePlaying: false,
    _endCheckFired: false,
    _mainCutsceneTimer: null,
    _postCutsceneTimer: null,
    _mainCutsceneCycle: null,
    _postCutsceneCycle: null,
    _activeVideoEl: null,
    _activePostVideoEl: null
  };
  window._specialSkill3State = state;

  const logSkill = (...args) => {
    if (DEBUG_SKILLS && !isBattleFinished()) console.log('[SkillTrigger]', ...args);
  };

  const isBattleFinished = () => {
    const bs = window.battleState;
    if (!bs) return false;
    const phase = String(bs.phase || bs.status || '').toLowerCase();
    return Boolean(
      bs.battleEnded ||
      bs.isBattleOver ||
      bs.victory ||
      bs.defeat ||
      ['victory', 'defeat', 'ended', 'finished', 'gameover', 'game_over'].includes(phase)
    );
  };

  const getTurnNumber = () => Math.max(1, Number(window.battleState?.turnNumber || 1));
  const getParty = () => (Array.isArray(window.battleState?.party) ? window.battleState.party : []);
  const getEnemies = () => (Array.isArray(window.battleState?.enemies) ? window.battleState.enemies : []);
  const getAllUnits = () => [...getParty(), ...getEnemies()].filter(Boolean);
  const getUnitKey = (u) => String(u?.id || u?.instanceId || u?.dbId || u?.name || '').trim();
  const cleanUnitName = (u) => String(u?.baseName || u?.name || '')
    .replace(/\[[^\]]+\]/g, '')
    .replace(/\s+[A-Z]$/, '')
    .trim()
    .toLowerCase();

  function triggerBattleEndIfAllEnemiesKo() {
    if (state._endCheckFired || state.cutscenePlaying || isBattleFinished()) return false;
    const enemies = getEnemies();
    if (!enemies.length) return false;
    const aliveEnemies = enemies.filter((e) => e && Number(e.hp) > 0);
    if (aliveEnemies.length > 0) return false;

    // ให้ battle_engine ตัดสินเอง (เช็คเวฟถัดไปก่อนขึ้น VICTORY)
    window.dispatchEvent(new CustomEvent('battle:enemies-defeated', { detail: { source: 'enemy_ko_check' } }));
    return true;
  }

  function getCanvasMetrics() {
    const c = document.getElementById('battleCanvas');
    return {
      canvas: c,
      w: c?.width || 400,
      h: c?.height || 300,
      ready: Boolean(c && c.width > 0 && c.height > 0)
    };
  }

  function popupOnUnit(unit, text, color = '#4ade80', fontSize = 14) {
    if (!unit?.pos || isBattleFinished()) return;
    const { w, h, ready } = getCanvasMetrics();
    if (!ready) return;
    const ux = unit.pos.x * w;
    const uy = unit.pos.y * h - 42;
    if (Array.isArray(window.battleState?.floatingTexts)) {
      window.battleState.floatingTexts.push({ x: ux, y: uy, text, color, fontSize, alpha: 1, vy: -1.1 });
    }
    if (Array.isArray(window.battleState?.shockwaves)) {
      window.battleState.shockwaves.push({ x: ux, y: uy + 18, color, radius: 6, maxRadius: 34, alpha: 0.9 });
    }
  }

  function announceSkillTrigger(unit, skillName) {
    if (!unit?.pos || !skillName || isBattleFinished()) return;
    const { w, h, ready } = getCanvasMetrics();
    if (!ready) return;
    const ux = unit.pos.x * w;
    const uy = unit.pos.y * h - 66;
    if (Array.isArray(window.battleState?.floatingTexts)) {
      window.battleState.floatingTexts.push({
        x: ux,
        y: uy,
        text: `✦ ${skillName}`,
        color: '#facc15',
        fontSize: 12,
        alpha: 1,
        vy: -0.95
      });
    }
  }

  function resolveTriggerSpec(rawHook, rawCond = 'none') {
    const h = String(rawHook || '').trim().toLowerCase();
    const c = String(rawCond || 'none').trim().toLowerCase();
    const combined = `${h} ${c}`;

    if (h === 'none' || c === 'none_disabled' || h.includes('ปิดใช้งาน')) {
      return { hook: 'none', condition: 'none_disabled', disabled: true };
    }

    // Trigger ตามแท็ก: ตรวจตอนต้นเทิร์น เงื่อนไขแท็กเช็กใน SkillAddon.allow
    if (h === 'on_enemy_tag' || h === 'on_ally_tag') return { hook: 'on_turn_start', condition: h, disabled: false };

    const isNamedKo =
      ((combined.includes('ชื่อ') || combined.includes('name')) &&
        (combined.includes('ตาย') || combined.includes('ko') || combined.includes('น็อก') || combined.includes('dead'))) ||
      h === 'on_ally_name_ko' || h === 'ally_name_ko' || c === 'ally_name_ko';
    if (isNamedKo) {
      return { hook: 'on_ko', condition: 'ally_name_ko', disabled: false };
    }

    const isNamedInTeam =
      combined.includes('อยู่ในทีม') || combined.includes('มีตัวละครชื่อ') ||
      h === 'on_ally_name_in_team' || h === 'ally_name_in_team' || c === 'ally_name_in_team';
    if (isNamedInTeam) {
      return { hook: 'on_turn_start', condition: 'ally_name_in_team', disabled: false };
    }

    const enemyExactMatch = combined.match(/enemy\s*=\s*(\d+)|ศัตรู\s*(\d+)\s*คน|enemy_count_(\d+)/);
    if (enemyExactMatch) {
      const n = Number(enemyExactMatch[1] || enemyExactMatch[2] || enemyExactMatch[3]);
      return { hook: 'on_turn_start', condition: `enemy_count_${n}`, disabled: false };
    }

    if (
      combined.includes('เหลือผู้เล่น 1 คน') ||
      combined.includes('last_ally_alive') ||
      combined.includes('last ally alive') ||
      h === 'on_last_ally_alive'
    ) {
      return { hook: 'on_turn_start', condition: 'last_ally_alive', disabled: false };
    }

    if (
      combined.includes('hp หมด') || combined.includes('ถูกน็อก') || combined.includes('พ่ายแพ้') ||
      combined.includes('hp = 0') || combined.includes('hp<=0') || combined.includes('on_ko') ||
      combined.includes('ally_ko') || combined.includes('ally_dead') ||
      h === 'ko' || h === 'dead' || c === 'ko' || c === 'self_ko'
    ) {
      const cond = (combined.includes('ally_ko') || combined.includes('ally_dead') || combined.includes('เพื่อน'))
        ? 'ally_ko'
        : 'self_ko';
      return { hook: 'on_ko', condition: cond, disabled: false };
    }

    if (
      combined.includes('hp ต่ำกว่า') || combined.includes('low hp') ||
      h === 'on_low_hp' || c === 'low_hp'
    ) {
      return { hook: 'on_turn_start', condition: 'low_hp', disabled: false };
    }

    if (combined.includes('super') || combined.includes('ultra') || combined.includes('ไม้ตาย') || combined.includes('ท่าใหญ่')) {
      return { hook: 'on_super_attack', condition: c || 'none', disabled: false };
    }
    if (combined.includes('first attacker') || combined.includes('โจมตีเป็นคนแรก') || c === 'first_attacker') {
      return { hook: 'on_attack', condition: 'first_attacker', disabled: false };
    }
    if (combined.includes('last attacker') || combined.includes('โจมตีเป็นคนสุดท้าย') || c === 'last_attacker') {
      return { hook: 'on_attack', condition: 'last_attacker', disabled: false };
    }
    if (combined.includes('on_dodge') || combined.includes('หลบสำเร็จ') || combined.includes('หลบได้')) {
      return { hook: 'on_dodge', condition: 'none', disabled: false };
    }
    if (combined.includes('on_hit') || combined.includes('โดนโจมตี') || combined.includes('ถูกโจมตี') || combined.includes('โดนตี')) {
      return { hook: 'on_hit', condition: 'none', disabled: false };
    }
    if (combined.includes('on_attack') || combined.includes('โจมตีทุกครั้ง') || combined.includes('ตอนโจมตี')) {
      return { hook: 'on_attack', condition: 'none', disabled: false };
    }

    if (h === 'on_turn_start' || h.includes('ต้นเทิร์น') || h.includes('turn_start') || h === '') {
      return { hook: 'on_turn_start', condition: c || 'none', disabled: false };
    }

    return { hook: h, condition: c || 'none', disabled: false };
  }

  function normalizeHookName(rawHook) {
    const spec = resolveTriggerSpec(rawHook, 'none');
    if (spec.disabled) return 'none';
    const h = String(spec.hook || 'on_turn_start').trim().toLowerCase();
    if (h.includes('super') || h.includes('ultra')) return 'on_super_attack';
    if (h.includes('ko') || h.includes('ally_ko') || h.includes('ally_dead')) return 'on_ko';
    if (h.includes('dodge')) return 'on_dodge';
    if (h.includes('hit') || h.includes('damaged')) return 'on_hit';
    if (h.includes('attack')) return 'on_attack';
    return 'on_turn_start';
  }

  function normalizeEffectType(rawType) {
    const k = String(rawType || '').trim().toLowerCase();
    if (!k) return 'atk_pct';
    if (k.includes('enemy_hp_pct_dmg') || k.includes('hp_pct_dmg')) return 'enemy_hp_pct_dmg';
    if (k.includes('หลบ') || k.includes('dodge') || k.includes('evade')) return 'dodge_pct';
    if (k.includes('miss') || k.includes('พลาด') || k.includes('แม่นยำ')) return 'enemy_miss';
    if (k.includes('crit') && (k.includes('dmg') || k.includes('แรง') || k.includes('คูณ'))) return 'crit_dmg';
    if (k.includes('crit') || k.includes('คริ')) return 'crit_rate';
    if (k.includes('heal') || k.includes('regen') || k.includes('ฟื้นฟู hp') || k.includes('ฮีล') || k.includes('เลือด')) return 'heal_pct';
    if (k === 'ki' || k.includes('ki_gain') || k.includes('ki_restore') || k.includes('counter_ki') || k.includes('ฟื้นฟู ki')) return 'ki_gain';
    if (k.includes('taunt') || k.includes('ดึงดูด') || k.includes('ล่อเป้า')) return 'taunt';
    if (k.includes('dmg_reduce') || k.includes('damage_reduction') || k.includes('ลดความเสียหาย')) return 'dmg_reduce';
    if (k.includes('def') || k.includes('ป้องกัน')) return 'def_pct';
    if (k.includes('atk') || k.includes('โจมตี') || k === 'buff_stats') return 'atk_pct';
    return EFFECT_PRESETS[k] ? k : 'atk_pct';
  }

  const NAME_ALIAS_GROUPS = [
    ['kriline', 'krillin', 'kuririn', 'คุริริน', 'คริลลิน']
  ];
  function findAliasGroup(text) {
    const t = String(text || '').trim().toLowerCase();
    if (!t) return null;
    return NAME_ALIAS_GROUPS.find((g) => g.some((a) => t.includes(a))) || null;
  }
  function nameMatchesTarget(unitName, targetName) {
    const a = String(unitName || '').trim().toLowerCase();
    const t = String(targetName || '').trim().toLowerCase();
    if (!a || !t) return false;
    if (a.includes(t)) return true;
    const ga = findAliasGroup(a);
    return Boolean(ga) && ga === findAliasGroup(t);
  }

  function getCharacterDbPools() {
    const db = window.CHARACTERS_DB
      || (typeof CHARACTERS_DB !== 'undefined' ? CHARACTERS_DB : null);
    if (!db || typeof db !== 'object') return [];
    const nested = [db.characters, db.data, db.items, db.records, db.list].filter(
      (p) => p && typeof p === 'object'
    );
    return [db, ...nested];
  }

  function resolveCharacterDbEntryById(targetId) {
    if (!targetId) return null;
    const targetKey = String(targetId).trim();
    if (!targetKey) return null;

    for (const pool of getCharacterDbPools()) {
      if (Array.isArray(pool)) {
        const hit = pool.find(
          (e) => e && typeof e === 'object' && String(e.id ?? e.charId ?? e.templateId ?? '').trim() === targetKey
        );
        if (hit) return hit;
        continue;
      }
      if (pool[targetKey] && typeof pool[targetKey] === 'object') {
        return pool[targetKey];
      }
      const found = Object.values(pool).find(
        (e) => e && typeof e === 'object' && String(e.id ?? e.charId ?? e.templateId ?? '').trim() === targetKey
      );
      if (found) return found;
    }
    return null;
  }

  function resolveDbEntryForUnit(unit, dbEntry = null) {
    if (dbEntry && typeof dbEntry === 'object') return dbEntry;
    const pools = getCharacterDbPools();
    if (!pools.length) return null;

    const candidates = [unit?.dbId, unit?.charId, unit?.templateId, unit?.id].filter(Boolean).map(String);
    for (const key of candidates) {
      const hit = resolveCharacterDbEntryById(key);
      if (hit) return hit;
    }

    const cName = cleanUnitName(unit);
    if (cName) {
      for (const pool of pools) {
        const entries = Array.isArray(pool) ? pool : Object.values(pool);
        const foundByName = entries.find((e) => {
          const eName = String(e?.name || '').trim().toLowerCase();
          return eName && (eName === cName || cName.startsWith(eName) || eName.startsWith(cName));
        });
        if (foundByName) return foundByName;
      }
    }
    return null;
  }

  function extractRawSkillsFromSource(rawSkills, dbEntry) {
    if (Array.isArray(rawSkills) && rawSkills.length) return rawSkills;
    if (!dbEntry || typeof dbEntry !== 'object') return [];
    if (Array.isArray(dbEntry.special_skills) && dbEntry.special_skills.length) {
      return dbEntry.special_skills;
    }
    const pools = [
      dbEntry.specialSkills,
      dbEntry.skills,
      dbEntry.passives,
      dbEntry.passive_skills,
      dbEntry.passiveSkills,
      dbEntry.special_skill ? [dbEntry.special_skill] : null
    ];
    const merged = [];
    for (const pool of pools) {
      if (Array.isArray(pool)) {
        for (const item of pool) {
          if (item && typeof item === 'object' && !merged.includes(item)) merged.push(item);
        }
      }
    }
    return merged;
  }

  function resolveDurationTurns(rawTurns) {
    if (rawTurns === undefined || rawTurns === null || String(rawTurns).trim() === '') return 2;
    const n = Number(rawTurns);
    if (!Number.isFinite(n)) return 2;
    if (n <= 0) return PERMANENT_TURNS;
    return n;
  }

  function resolveCutsceneMs(rawMs, fallbackMs, minMs = 300) {
    const n = Number(rawMs);
    if (!Number.isFinite(n) || n <= 0) return fallbackMs;
    return Math.max(minMs, Math.round(n));
  }

  function normalizeSkillList(rawSkills, dbEntry) {
    const list = extractRawSkillsFromSource(rawSkills, dbEntry);
    const normalized = [];

    list.forEach((sk, i) => {
      if (!sk || typeof sk !== 'object' || (sk.enabled ?? true) === false) return;

      const rawTrigger = String(sk.hook || sk.trigger || sk.when || sk.event || 'on_turn_start').trim().toLowerCase();
      const rawCond = String(sk.condition || 'none').trim();
      const trigSpec = resolveTriggerSpec(rawTrigger, rawCond);
      if (trigSpec.disabled) return;

      const hook = trigSpec.hook;
      const condition = trigSpec.condition;
      const target = String(
        sk.target ||
        (condition === 'last_ally_alive' || condition === 'low_hp' ? 'self' : 'self')
      ).trim();

      const delayTurns = Math.max(0, Number(sk.delay_turns ?? sk.delayTurns ?? 0) || 0);

      const maxUses = Math.max(
        0,
        Number(
          sk.maxUses ?? sk.max_uses ?? sk.max_triggers ??
          sk.limitPerBattle ?? sk.limit_per_battle ?? sk.usesPerBattle ?? 0
        ) || 0
      );
      const oncePerBattle = Boolean(sk.oncePerBattle ?? sk.once_per_battle ?? (maxUses === 1));

      const rawTurns = sk.durationTurns ?? sk.duration_turns ?? sk.effect_duration_turns ?? sk.turns ?? sk.endTurn;
      const durationTurns = resolveDurationTurns(rawTurns);

      const maxStacks = Math.max(1, Number(sk.maxStacks ?? sk.max_stacks ?? MAX_STACKS_DEFAULT) || MAX_STACKS_DEFAULT);
      const hpThresholdPct = Number(sk.hp_threshold_pct ?? sk.hpThresholdPct ?? 0) || 0;
      const targetCharName = String(
        sk.target_char_name ?? sk.targetCharName ?? sk.ally_name ?? sk.allyName ??
        sk.partner_name ?? sk.partnerName ?? sk.condition_value ?? sk.conditionValue ?? ''
      ).trim();
      const enemyHpDmgPct = Number(sk.enemy_hp_dmg_pct ?? sk.enemyHpDmgPct ?? 0) || 0;
      const transformToId = String(sk.transform_to_id ?? sk.transformToId ?? '').trim();
      const enemyTarget = String(sk.enemy_target ?? sk.enemyTarget ?? 'all_enemies').trim();
      const description = String(sk.description || sk.desc || '').trim();
      const baseCutscene = sk.cutscene || sk.special_cutscene || dbEntry?.special_skill_cutscene || null;
      const cutsceneCfg = window.SkillAddon?.pickImages?.(sk, baseCutscene, dbEntry) || baseCutscene;
      const showBanner = Boolean(sk.showBanner ?? sk.show_banner ?? cutsceneCfg?.enabled ?? false);
      const baseName = String(sk.name || sk.title || `สกิลพิเศษ ${i + 1}`).trim();
      const groupId = String(sk.id || `sk7_g${i + 1}`);

      const explicitVal = [sk.value, sk.value_pct, sk.amount, sk.effectValue, sk.effect_value]
        .find((v) => v !== undefined && v !== null && String(v).trim() !== '');
      const hasExplicitVal = explicitVal !== undefined && Number.isFinite(Number(explicitVal)) && Number(explicitVal) !== 0;

      const explicitExtra = [sk.extraValue, sk.extra_value, sk.secondaryValue, sk.secondary_value]
        .find((v) => v !== undefined && v !== null && String(v).trim() !== '');
      const rawExtra = explicitExtra !== undefined ? Number(explicitExtra) : 0;

      const subEffects = [];
      const statCandidates = [
        { type: 'heal_pct', val: Number(sk.healPct ?? sk.heal_pct ?? sk.heal_hp_pct ?? sk.hpHealPct ?? sk.hp_heal_pct ?? sk.heal ?? 0) },
        { type: 'ki_gain', val: Number(sk.kiGain ?? sk.ki_gain ?? sk.kiRestore ?? sk.ki_restore ?? sk.ki ?? 0) },
        { type: 'atk_pct', val: Number(sk.atkPct ?? sk.atk_pct ?? sk.attackPct ?? sk.attack_pct ?? 0) },
        { type: 'def_pct', val: Number(sk.defPct ?? sk.def_pct ?? sk.defensePct ?? sk.defense_pct ?? 0) },
        { type: 'crit_rate', val: Number(sk.critRatePct ?? sk.crit_rate_pct ?? sk.critRate ?? sk.crit_rate ?? sk.crit_bonus_pct ?? sk.critBonusPct ?? 0) },
        { type: 'crit_dmg', val: Number(sk.critDmgMult ?? sk.crit_dmg_mult ?? sk.critDmg ?? sk.crit_dmg ?? sk.crit_dmg_bonus ?? 0) },
        { type: 'dodge_pct', val: Number(sk.dodgePct ?? sk.dodge_pct ?? sk.dodgeBonusPct ?? sk.dodge_bonus_pct ?? sk.evadePct ?? sk.evade_pct ?? sk.dodge ?? 0) },
        { type: 'dmg_reduce', val: Number(sk.dmgReducePct ?? sk.dmg_reduce_pct ?? sk.damageReductionPct ?? sk.damage_reduction_pct ?? 0) },
        { type: 'enemy_miss', val: Number(sk.enemyMissPct ?? sk.enemy_miss_pct ?? sk.missPct ?? sk.miss_pct ?? 0) }
      ].filter((c) => Number.isFinite(c.val) && c.val !== 0);

      const rawEffectType = String(sk.effectType || sk.effect_type || sk.effect_kind || sk.stat || sk.type || '').trim().toLowerCase();
      const primaryType = normalizeEffectType(rawEffectType);

      if (hasExplicitVal) {
        const effTypeToUse = (rawEffectType === 'counter_ki' && !statCandidates.some((c) => c.type === 'dmg_reduce'))
          ? 'dmg_reduce'
          : primaryType;
        subEffects.push({
          effectType: effTypeToUse,
          value: Number(explicitVal),
          extraValue: Number(rawExtra) || 0,
          suffix: ''
        });
      }

      if (rawEffectType === 'enemy_hp_pct_dmg' && Number(sk.value_pct) !== 0 && Number.isFinite(Number(sk.value_pct))) {
        const atkVal = Number(sk.value_pct);
        if (!subEffects.some((s) => s.effectType === 'atk_pct' && s.value === atkVal)) {
          subEffects.push({
            effectType: 'atk_pct',
            value: atkVal,
            extraValue: 0,
            suffix: ' (ATK)'
          });
        }
      }

      for (const c of statCandidates) {
        const alreadyAdded = subEffects.some((s) => s.effectType === c.type && s.value === c.val);
        if (!alreadyAdded) {
          subEffects.push({
            effectType: c.type,
            value: c.val,
            extraValue: 0,
            suffix: subEffects.length > 0 || statCandidates.length > 1 ? ` (${EFFECT_PRESETS[c.type]?.label || c.type})` : ''
          });
        }
      }

      if (subEffects.length === 0 && transformToId) {
        subEffects.push({ effectType: 'transform', value: 0, extraValue: 0, suffix: '' });
      }

      if (subEffects.length === 0 && (primaryType === 'taunt' || enemyHpDmgPct > 0 || primaryType === 'enemy_hp_pct_dmg')) {
        subEffects.push({
          effectType: primaryType,
          value: 0,
          extraValue: Number(rawExtra) || 0,
          suffix: ''
        });
      }

      subEffects.forEach((se, subIdx) => {
        normalized.push({
          id: subEffects.length > 1 ? `${groupId}_${subIdx}` : groupId,
          groupId,
          name: `${baseName}${se.suffix}`,
          baseSkillName: baseName,
          hook,
          rawTrigger,
          target,
          effectType: se.effectType,
          value: se.value,
          extraValue: se.extraValue,
          hpThresholdPct,
          targetCharName,
          enemyHpDmgPct,
          transformToId,
          enemyTarget,
          delayTurns,
          durationTurns,
          maxStacks,
          maxUses,
          oncePerBattle,
          condition,
          disabled: false,
          description,
          showBanner,
          cutsceneCfg
        });
      });
    });

    return normalized;
  }

  function ensureCutsceneVideoElement(overlayEl, artEl, existingVideoEl, idSuffix) {
    if (existingVideoEl && existingVideoEl.isConnected) return existingVideoEl;
    if (!overlayEl || !artEl) return null;
    const vid = document.createElement('video');
    vid.id = `cutsceneVideo_${idSuffix}`;
    vid.playsInline = true;
    vid.className = artEl.className;
    vid.style.cssText = artEl.style.cssText;
    vid.classList.add('hidden');
    artEl.insertAdjacentElement('afterend', vid);
    return vid;
  }

  function stopVideoSlot(vidEl) {
    if (!vidEl) return;
    try {
      vidEl.pause();
      vidEl.removeAttribute('src');
      vidEl.load();
    } catch (_) {}
    vidEl.classList.add('hidden');
  }

  function extractVideoSrcFromCfg(cfg, fallbackVideoUrl = '') {
    if (!cfg || typeof cfg !== 'object') return fallbackVideoUrl;
    const direct = cfg.video_url || cfg.videoUrl || cfg.videoSrc || cfg.video_src || cfg.video || '';
    if (typeof direct === 'string' && direct.trim()) return direct.trim();
    const forced = cfg.source === 'video' || cfg.media_type === 'video' || cfg.mediaType === 'video';
    // ไฟล์แรกในรายการเป็นวิดีโอ (.mp4 ฯลฯ) ก็เล่นเป็นวิดีโอเลย ไม่ต้องตั้ง source
    const pick = (list) => (Array.isArray(list) && list[0] && (forced || VIDEO_EXT_RE.test(String(list[0]))) ? String(list[0]).trim() : '');
    const fromList = pick(cfg.banner_images) || pick(cfg.images);
    if (fromList) return fromList;
    return fallbackVideoUrl;
  }

  // ความยาวของภาพเคลื่อนไหว (APNG / GIF) หน่วย ms, ภาพนิ่ง = 0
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

  // ปรับไฟล์ในหน่วยความจำให้เล่นรอบเดียว (ไฟล์จริงไม่ถูกแก้)
  function crc32(bytes) {
    let c = 0xffffffff;
    for (const b of bytes) {
      c ^= b;
      for (let k = 0; k < 8; k++) c = (c >>> 1) ^ (0xedb88320 & -(c & 1));
    }
    return (c ^ 0xffffffff) >>> 0;
  }
  function playOnceBytes(buf) {
    const b = new Uint8Array(buf.slice(0));
    const v = new DataView(b.buffer);
    if (b.length > 8 && v.getUint32(0) === 0x89504e47) {
      for (let o = 8; o + 8 <= b.length; o += 12 + v.getUint32(o)) {
        if (v.getUint32(o + 4) !== 0x6163544c) continue; // acTL
        v.setUint32(o + 12, 1); // num_plays
        v.setUint32(o + 16, crc32(b.subarray(o + 4, o + 16)));
        break;
      }
    } else if (b.length > 6 && v.getUint32(0) === 0x47494638) {
      // ตัดบล็อก NETSCAPE2.0 (คำสั่งวนซ้ำของ GIF) ออก
      for (let o = 0; o + 19 <= b.length; o++) {
        if (b[o] === 0x21 && b[o + 1] === 0xff && b[o + 2] === 11 && String.fromCharCode(...b.subarray(o + 3, o + 11)) === 'NETSCAPE') {
          const out = new Uint8Array(b.length - 19);
          out.set(b.subarray(0, o));
          out.set(b.subarray(o + 19), o);
          return out;
        }
      }
    }
    return b;
  }

  const animBlobCache = new Map();
  // โหลดไฟล์ครั้งเดียวต่อไฟล์ (เรียกซ้ำระหว่างโหลดจะรอไฟล์เดิม ไม่ดาวน์โหลดใหม่)
  function fetchAnimation(src) {
    if (!animBlobCache.has(src)) {
      animBlobCache.set(src, (async () => {
        const res = await fetch(src);
        if (!res.ok) throw new Error(res.status);
        const blob = await res.blob();
        const buf = await blob.arrayBuffer();
        const ms = readAnimationMs(buf);
        return { blob: ms > 0 ? new Blob([playOnceBytes(buf)], { type: blob.type }) : blob, ms };
      })().catch((e) => { animBlobCache.delete(src); throw e; }));
    }
    return animBlobCache.get(src);
  }
  // โหลดไว้ก่อนล่วงหน้า (ไม่สร้าง URL)
  function prefetchAnimation(src) {
    if (src) fetchAnimation(src).catch(() => {});
  }
  // คืน URL ใหม่ทุกครั้ง เพื่อให้ภาพเคลื่อนไหวเริ่มเล่นจากเฟรมแรกเสมอ
  async function loadAnimation(src) {
    try {
      const { blob, ms } = await fetchAnimation(src);
      return { url: URL.createObjectURL(blob), ms };
    } catch (_) {
      return { url: src, ms: 0 };
    }
  }

  // ปุ่ม "ข้ามฉาก" มุมซ้ายบน (ใช้ร่วมกับคัตซีนท่าใหญ่ใน battle_engine.js)
  function hideCutsceneSkip() {
    document.getElementById('cutsceneSkipBtn')?.remove();
  }
  function showCutsceneSkip(onSkip) {
    hideCutsceneSkip();
    const host = document.getElementById('ultraCutsceneOverlay')?.parentElement;
    if (!host) return;
    const btn = document.createElement('button');
    btn.id = 'cutsceneSkipBtn';
    btn.type = 'button';
    btn.textContent = 'ข้ามฉาก';
    btn.style.cssText = 'position:absolute;top:max(8px, calc(50% - 164px));right:10px;z-index:100;pointer-events:auto;cursor:pointer;padding:5px 14px;border-radius:999px;border:2px solid #facc15;background:rgba(2,6,23,0.92);color:#fde68a;font:800 12px Kanit,sans-serif;';
    btn.onclick = (e) => { e.stopPropagation(); hideCutsceneSkip(); onSkip(); };
    host.appendChild(btn);
  }
  window.showCutsceneSkip = showCutsceneSkip;
  window.loadCutsceneAnimation = loadAnimation;
  window.prefetchCutsceneAnimation = prefetchAnimation;
  window.hideCutsceneSkip = hideCutsceneSkip;

  const POST_LOAD_LIMIT_MS = 4000;

  function playSpecialSkillCutsceneIfNeeded(unit, sk) {
    return new Promise(async (resolve) => {
      if (!sk?.showBanner || isBattleFinished()) return resolve();
      window.PvpEngine?.skillCut?.(unit, sk); // สู้สด: ให้อีกเครื่องเล่นคัตซีนเดียวกัน
      const overlay = document.getElementById('ultraCutsceneOverlay');
      const bar = document.getElementById('ultraCutsceneBar');
      const art = document.getElementById('cutsceneArtwork');
      if (!overlay || !bar || !art) return resolve();

      clearTimeout(state._mainCutsceneTimer);
      clearTimeout(state._postCutsceneTimer);
      clearInterval(state._mainCutsceneCycle);
      clearInterval(state._postCutsceneCycle);
      stopVideoSlot(state._activeVideoEl);
      stopVideoSlot(state._activePostVideoEl);

      state.cutscenePlaying = true;
      const dbEntry = resolveDbEntryForUnit(unit);
      const cfg = { ...(dbEntry?.special_skill_cutscene || {}), ...(sk.cutsceneCfg || {}) };
      const videoSrc = extractVideoSrcFromCfg(cfg, '');
      const useVideo = Boolean(videoSrc) && (
        cfg.source === 'video' ||
        cfg.media_type === 'video' ||
        cfg.mediaType === 'video' ||
        isVideoMediaSrc(videoSrc)
      );

      const durationMs = resolveCutsceneMs(
        cfg.duration_ms ?? cfg.special_duration_ms ?? sk.duration_ms,
        2400,
        300
      );
      const rpsCfg = (typeof window.RPS_TYPES === 'object' && window.RPS_TYPES?.[unit.rpsType]) || {};

      document.documentElement.style.setProperty('--cut-duration', `${durationMs}ms`);
      bar.style.animationDuration = `${durationMs}ms`;
      art.style.animationDuration = `${durationMs}ms`;
      bar.style.background = rpsCfg.barBg || 'rgba(15, 23, 42, 0.92)';
      bar.style.borderColor = cfg.theme_color || rpsCfg.border || '#facc15';

      const badge = document.getElementById('cutsceneRarityBadge');
      if (badge) {
        badge.className = `text-[10px] font-extrabold px-2 py-0.5 rounded ${rpsCfg.badgeBg || 'bg-amber-500 text-slate-950'}`;
        badge.textContent = 'SPECIAL SKILL';
      }
      const nameEl = document.getElementById('cutsceneCharName');
      if (nameEl) nameEl.textContent = String(unit.name || '').toUpperCase();
      const titleEl = document.getElementById('cutsceneAttackTitle');
      if (titleEl) titleEl.textContent = `${sk.baseSkillName || sk.name}!`;

      const cleanAsset = (u) => {
        const s = String(u || '').trim();
        if (!s || s.includes('battle_screen.html')) return '';
        return s;
      };
      const cid = String(unit?.dbId || dbEntry?.id || unit?.id || 'NPC_1').trim();
      const svgFallback = typeof window.generatePortraitSvg === 'function' ? window.generatePortraitSvg(cid) : '';
      const postImgs = Array.isArray(cfg?.post_banner?.images) ? cfg.post_banner.images : [];
      const primarySrc = [
        Array.isArray(cfg.banner_images) ? cfg.banner_images.find((s) => s && !isVideoMediaSrc(s)) : '',
        unit?.customPortrait,
        unit?.portrait,
        unit?.sprites?.portrait,
        dbEntry?.sprites?.portrait,
        postImgs.find((s) => s && !isVideoMediaSrc(s)),
        svgFallback
      ].map(cleanAsset).find(Boolean) || '';

      // เริ่มโหลดภาพต่อ (post banner) ตั้งแต่ตอนนี้ ให้โหลดไปพร้อมกับคัตซีนหลัก
      const earlyPost = cfg.post_banner || dbEntry?.special_skill_cutscene?.post_banner;
      if (earlyPost?.enabled && Array.isArray(earlyPost.images)) {
        earlyPost.images.filter((x) => x && !isVideoMediaSrc(x)).forEach(prefetchAnimation);
      }

      let activeDurationMs = durationMs;
      let skipped = false;
      const vidEl = ensureCutsceneVideoElement(overlay, art, state._activeVideoEl, 'special');
      state._activeVideoEl = vidEl;

      const finishMainCutscene = () => {
        clearInterval(state._mainCutsceneCycle);
        stopVideoSlot(vidEl);
        art.classList.remove('hidden');
        overlay.classList.add('hidden');
        bar.style.animationDuration = art.style.animationDuration = '';

        const postCfg = cfg.post_banner || dbEntry?.special_skill_cutscene?.post_banner;
        const postVideoSrc = extractVideoSrcFromCfg(postCfg, '');
        const usePostVideo = Boolean(postVideoSrc) && (
          postCfg?.source === 'video' ||
          postCfg?.media_type === 'video' ||
          postCfg?.mediaType === 'video' ||
          isVideoMediaSrc(postVideoSrc)
        );
        const postUrls = Array.isArray(postCfg?.images) && postCfg.images.length
          ? postCfg.images.filter((s) => !isVideoMediaSrc(s))
          : (postCfg?.source === 'anim_ultra_super' ? dbEntry?.animations?.ultra_super?.frames : (postCfg?.source === 'anim_super_atk' ? dbEntry?.animations?.super_atk?.frames : []));

        const postOverlay = document.getElementById('postCutsceneOverlay');
        const postArt = document.getElementById('postCutsceneArtwork');
        const postCap = document.getElementById('postCutsceneCaption');

        if (postCfg?.enabled && (usePostVideo || (Array.isArray(postUrls) && postUrls.length)) && postOverlay && postArt) {
          const postMs = resolveCutsceneMs(postCfg.duration_ms, 1500, 300);
          postArt.style.setProperty('--post-duration', `${postMs}ms`);
          postArt.style.animationDuration = `${postMs}ms`;
          postArt.classList.remove('post-cutscene-active');
          void postArt.offsetWidth;
          postArt.classList.add('post-cutscene-active');

          if (postCap) {
            const capText = String(postCfg.caption || '').trim();
            postCap.textContent = capText;
            postCap.classList.toggle('hidden', !capText);
          }
          postOverlay.classList.remove('hidden');

          let postActiveMs = postMs;
          let frames = [];
          const postVidEl = ensureCutsceneVideoElement(postOverlay, postArt, state._activePostVideoEl, 'post');
          state._activePostVideoEl = postVidEl;

          let postDone = false;
          const finishPostCutscene = () => {
            if (postDone) return;
            postDone = true;
            postArt.style.visibility = '';
            clearInterval(state._postCutsceneCycle);
            stopVideoSlot(postVidEl);
            postArt.style.animation = '';
            frames.forEach((f) => URL.revokeObjectURL(f.url));
            postArt.classList.remove('hidden');
            postOverlay.classList.add('hidden');
            state.cutscenePlaying = false;
            hideCutsceneSkip();
            triggerBattleEndIfAllEnemiesKo();
            resolve();
          };

          if (usePostVideo && postVidEl) {
            postArt.classList.add('hidden');
            postVidEl.className = postArt.className;
            postVidEl.style.cssText = postArt.style.cssText;
            postVidEl.classList.remove('hidden');
            postVidEl.muted = Boolean(postCfg.muted ?? true);
            postVidEl.loop = Boolean(postCfg.loop ?? false);
            postVidEl.onloadedmetadata = () => {
              if (postCfg.sync_duration && Number.isFinite(postVidEl.duration) && postVidEl.duration > 0) {
                postActiveMs = resolveCutsceneMs(postVidEl.duration * 1000, postMs, 300);
                clearTimeout(state._postCutsceneTimer);
                state._postCutsceneTimer = setTimeout(finishPostCutscene, postActiveMs);
              }
            };
            postVidEl.src = postVideoSrc;
            postVidEl.currentTime = 0;
            postVidEl.play().catch(() => {});
            state._postCutsceneTimer = setTimeout(finishPostCutscene, postActiveMs);
          } else {
            stopVideoSlot(postVidEl);
            postArt.classList.remove('hidden');
            // เล่นทีละภาพจนจบ: เวลาต่อภาพ = ค่าที่ตั้งไว้ หรือความยาวจริงของภาพ (เอาค่าที่นานกว่า)
            postArt.style.animation = 'none';
            const share = Math.max(120, Math.floor(postMs / postUrls.length));
            // ระหว่างรอไฟล์: ไม่โชว์ภาพเก่าค้าง ให้ขึ้นว่ากำลังโหลด และถ้าโหลดนานเกินไปให้ข้ามภาพต่อไปเลย
            postArt.removeAttribute('src');
            postArt.style.visibility = 'hidden';
            const loadingTip = setTimeout(() => {
              if (skipped || frames.length || !postCap) return;
              postCap.textContent = 'กำลังโหลดคัตซีน...';
              postCap.classList.remove('hidden');
            }, 400);
            let gaveUp = false;
            const giveUp = setTimeout(() => {
              if (skipped || frames.length) return;
              gaveUp = true;
              console.warn('[special_skill] ภาพต่อโหลดนานเกินไป ข้ามไปก่อน (ครั้งหน้าจะเล่นได้ทันทีเพราะโหลดไว้แล้ว):', postUrls);
              finishPostCutscene();
            }, POST_LOAD_LIMIT_MS);
            Promise.all(postUrls.map(loadAnimation)).then((loaded) => {
              clearTimeout(loadingTip);
              clearTimeout(giveUp);
              if (skipped || gaveUp) { loaded.forEach((f) => URL.revokeObjectURL(f.url)); return; }
              frames = loaded;
              postArt.style.visibility = '';
              if (postCap) {
                const capText = String(postCfg.caption || '').trim();
                postCap.textContent = capText;
                postCap.classList.toggle('hidden', !capText);
              }
              const showFrame = (n) => {
                if (n >= frames.length) return finishPostCutscene();
                postArt.src = frames[n].url;
                state._postCutsceneTimer = setTimeout(() => showFrame(n + 1), Math.max(share, frames[n].ms));
              };
              showFrame(0);
            });
          }
        } else {
          state.cutscenePlaying = false;
          hideCutsceneSkip();
          triggerBattleEndIfAllEnemiesKo();
          resolve();
        }
      };

      bar.classList.remove('cutscene-bar-active');
      art.classList.remove('cutscene-art-active');
      void bar.offsetWidth;
      bar.classList.add('cutscene-bar-active');
      art.classList.add('cutscene-art-active');
      overlay.classList.remove('hidden');

      showCutsceneSkip(() => {
        skipped = true;
        clearTimeout(state._mainCutsceneTimer);
        clearTimeout(state._postCutsceneTimer);
        clearInterval(state._mainCutsceneCycle);
        clearInterval(state._postCutsceneCycle);
        [state._activeVideoEl, state._activePostVideoEl].forEach((v) => {
          if (v) v.onloadedmetadata = null;
          stopVideoSlot(v);
        });
        const postArt = document.getElementById('postCutsceneArtwork');
        [art, postArt].forEach((el) => {
          el?.classList.remove('hidden');
          if (el) { el.style.animation = ''; el.style.visibility = ''; }
        });
        bar.style.animationDuration = '';
        overlay.classList.add('hidden');
        document.getElementById('postCutsceneOverlay')?.classList.add('hidden');
        state.cutscenePlaying = false;
        triggerBattleEndIfAllEnemiesKo();
        resolve();
      });

      if (useVideo && vidEl) {
        art.classList.add('hidden');
        vidEl.className = art.className;
        vidEl.style.cssText = art.style.cssText;
        vidEl.classList.remove('hidden');
        vidEl.muted = Boolean(cfg.muted ?? true);
        vidEl.loop = Boolean(cfg.loop ?? false);
        vidEl.onloadedmetadata = () => {
          if (cfg.sync_duration && Number.isFinite(vidEl.duration) && vidEl.duration > 0) {
            activeDurationMs = resolveCutsceneMs(vidEl.duration * 1000, durationMs, 300);
            clearTimeout(state._mainCutsceneTimer);
            state._mainCutsceneTimer = setTimeout(finishMainCutscene, activeDurationMs);
          }
        };
        vidEl.src = videoSrc;
        vidEl.currentTime = 0;
        vidEl.play().catch(() => {});
        state._mainCutsceneTimer = setTimeout(finishMainCutscene, activeDurationMs);
      } else {
        stopVideoSlot(vidEl);
        art.classList.remove('hidden');
        state._mainCutsceneCycle = null;
        if (primarySrc) {
          art.onerror = () => {
            art.onerror = null;
            if (svgFallback && art.src !== svgFallback) art.src = svgFallback;
          };
        }
        let mainMs = durationMs;
        if (primarySrc) {
          art.style.visibility = 'hidden'; // ไม่โชว์ภาพของคัตซีนก่อนหน้าค้างระหว่างโหลด
          const anim = await loadAnimation(primarySrc);
          art.style.visibility = '';
          if (skipped) return;
          art.src = anim.url;
          mainMs = Math.max(durationMs, anim.ms);
          // แถบคัตซีนเริ่มจางที่ 86% จึงเผื่อเวลาไม่ให้จางก่อนภาพจบ
          if (anim.ms > durationMs * 0.85) mainMs = Math.round(anim.ms / 0.85);
          document.documentElement.style.setProperty('--cut-duration', `${mainMs}ms`);
          bar.style.animationDuration = art.style.animationDuration = `${mainMs}ms`;
        }
        state._mainCutsceneTimer = setTimeout(finishMainCutscene, mainMs);
      }
    });
  }

  function attachSpecialSkillState(unit, dbEntry = null) {
    if (!unit || typeof unit !== 'object') return unit;
    const resolvedDb = resolveDbEntryForUnit(unit, dbEntry);
    const directSkills = Array.isArray(unit.special_skills) && unit.special_skills.length
      ? unit.special_skills
      : (Array.isArray(unit._sk3Definitions) && unit._sk3Definitions.length ? unit._sk3Definitions : null);

    let skillSource = directSkills || resolvedDb?.special_skills || resolvedDb?.special_skill;
    if (directSkills && resolvedDb) {
      const dbSkills = extractRawSkillsFromSource(null, resolvedDb);
      skillSource = directSkills.map((sk) => {
        if (!sk || typeof sk !== 'object') return sk;
        const hasTf = String(sk.transform_to_id ?? sk.transformToId ?? '').trim();
        if (hasTf) return sk;
        const fresh = dbSkills.find((d) => d && String(d.name || '').trim() === String(sk.name || '').trim());
        const freshTf = String(fresh?.transform_to_id ?? fresh?.transformToId ?? '').trim();
        return freshTf ? { ...sk, transform_to_id: freshTf } : sk;
      });
    }
    unit._sk3Definitions = normalizeSkillList(skillSource, resolvedDb);
    unit._sk3Raw = [].concat(resolvedDb?.special_skills || resolvedDb?.special_skill || []);
    unit._sk3Buffs = Array.isArray(unit._sk3Buffs) ? unit._sk3Buffs : [];
    unit._sk3TriggeredOnce = unit._sk3TriggeredOnce && typeof unit._sk3TriggeredOnce === 'object' ? unit._sk3TriggeredOnce : {};
    unit._sk3UseCounts = unit._sk3UseCounts && typeof unit._sk3UseCounts === 'object' ? unit._sk3UseCounts : {};
    unit._sk3DelayState = unit._sk3DelayState && typeof unit._sk3DelayState === 'object' ? unit._sk3DelayState : {};
    unit.activeSkillEffects = Array.isArray(unit.activeSkillEffects) ? unit.activeSkillEffects : [];
    unit.isTaunting = Boolean(unit.isTaunting);
    return unit;
  }

  function resetLastAllySkillStates() {
    hideCutsceneSkip();
    clearTimeout(state._mainCutsceneTimer);
    clearTimeout(state._postCutsceneTimer);
    clearInterval(state._mainCutsceneCycle);
    clearInterval(state._postCutsceneCycle);
    stopVideoSlot(state._activeVideoEl);
    stopVideoSlot(state._activePostVideoEl);
    state.lastAllyUnitId = null;
    state.lastAllyTurn = -1;
    state.lastAllyStepByUnit = {};
    state.initialTurnTriggered = false;
    state.cutscenePlaying = false;
    state._endCheckFired = false;
    getAllUnits().forEach((u) => {
      u._sk3Definitions = null;
      attachSpecialSkillState(u);
      u._sk3Buffs = [];
      u._sk3TriggeredOnce = {};
      u._sk3UseCounts = {};
      u._sk3DelayState = {};
      u.activeSkillEffects = [];
      u._damageReductionPct = 0;
      u._missChancePct = 0;
      u.isTaunting = false;
      u._koCascadeDone = false;
    });
  }

  function normalizeBuffEntry(rawBuff, fallbackTurn = getTurnNumber()) {
    if (!rawBuff || typeof rawBuff !== 'object') return null;
    const dur = resolveDurationTurns(rawBuff.durationTurns ?? rawBuff.duration_turns ?? rawBuff.effect_duration_turns ?? 1);
    const rawExp = rawBuff.expiresOnTurn;
    const expiresOnTurn = (rawExp !== undefined && rawExp !== null && Number.isFinite(Number(rawExp)))
      ? Number(rawExp)
      : (Number(rawBuff.appliedOnTurn ?? fallbackTurn) + dur - 1);

    return {
      ...rawBuff,
      effectType: normalizeEffectType(rawBuff.effectType || rawBuff.effect_type || rawBuff.stat),
      value: Number(rawBuff.value ?? rawBuff.value_pct ?? rawBuff.amount ?? 0) || 0,
      extraValue: Number(rawBuff.extraValue ?? rawBuff.extra_value ?? 0) || 0,
      stacks: Math.max(1, Number(rawBuff.stacks) || 1),
      expiresOnTurn
    };
  }

  function getAllActiveBuffs(unit, currentTurn = getTurnNumber()) {
    if (!unit) return [];
    const sk3List = Array.isArray(unit._sk3Buffs) ? unit._sk3Buffs : [];
    const extList = Array.isArray(unit.activeSkillEffects) ? unit.activeSkillEffects : [];
    return [...sk3List, ...extList]
      .map((b) => normalizeBuffEntry(b, currentTurn))
      .filter((b) => b && Number(b.expiresOnTurn ?? Infinity) >= currentTurn);
  }

  function pruneExpiredBuffs(unit, currentTurn = getTurnNumber()) {
    if (!unit) return;
    const turn = Math.max(1, Number(currentTurn || getTurnNumber()));

    if (Array.isArray(unit._sk3Buffs)) {
      unit._sk3Buffs = unit._sk3Buffs
        .map((b) => normalizeBuffEntry(b, turn))
        .filter((b) => b && Number(b.expiresOnTurn ?? Infinity) >= turn);
    }
    if (Array.isArray(unit.activeSkillEffects)) {
      unit.activeSkillEffects = unit.activeSkillEffects
        .map((b) => normalizeBuffEntry(b, turn))
        .filter((b) => b && Number(b.expiresOnTurn ?? Infinity) >= turn);
    }

    const allBuffs = getAllActiveBuffs(unit, turn);
    unit.isTaunting = allBuffs.some((b) => b.effectType === 'taunt' || b.tauntActive);
    unit._damageReductionPct = Math.min(
      90,
      Math.max(0, allBuffs.reduce((s, b) => {
        const st = Math.max(1, Number(b.stacks) || 1);
        const v = b.effectType === 'dmg_reduce' ? (Number(b.value) || 0) * st : 0;
        const direct = Number(b.damageReductionPct || b.drPct || 0);
        return s + v + direct;
      }, 0))
    );
    unit._missChancePct = Math.min(
      90,
      Math.max(0, allBuffs.reduce((s, b) => {
        const st = Math.max(1, Number(b.stacks) || 1);
        const v = b.effectType === 'enemy_miss' ? (Number(b.value) || 0) * st : 0;
        const direct = Number(b.enemyMissPct || b.missChancePct || 0);
        return s + v + direct;
      }, 0))
    );
  }

  function addBuffEntry(unit, {
    id = 'buff',
    name = 'บัฟสกิล',
    sourceSkill = 'สกิลพิเศษ',
    effectType = 'atk_pct',
    value = 0,
    extraValue = 0,
    durationTurns = 2,
    maxStacks = MAX_STACKS_DEFAULT,
    stackable = true
  }) {
    if (!unit) return;
    const normEff = normalizeEffectType(effectType);
    const numVal = Number(value) || 0;
    const numExtra = Number(extraValue) || 0;
    if (normEff !== 'taunt' && numVal === 0 && numExtra === 0) return;

    const turn = getTurnNumber();
    const safeDuration = resolveDurationTurns(durationTurns);
    const nextExpiresTurn = turn + safeDuration - 1;

    pruneExpiredBuffs(unit, turn);
    unit._sk3Buffs = Array.isArray(unit._sk3Buffs) ? unit._sk3Buffs : [];

    const existingIdx = unit._sk3Buffs.findIndex(
      (b) => b.id === id && b.sourceSkill === sourceSkill && b.effectType === normEff
    );
    if (existingIdx !== -1 && stackable) {
      const prev = unit._sk3Buffs[existingIdx];
      const nextStacks = Math.min(Math.max(1, Number(maxStacks) || MAX_STACKS_DEFAULT), (Number(prev.stacks) || 1) + 1);
      unit._sk3Buffs[existingIdx] = {
        ...prev,
        stacks: nextStacks,
        value: numVal,
        extraValue: numExtra,
        durationTurns: safeDuration,
        expiresOnTurn: nextExpiresTurn
      };
    } else {
      if (existingIdx !== -1) unit._sk3Buffs.splice(existingIdx, 1);
      unit._sk3Buffs.push({
        id,
        name,
        sourceSkill,
        effectType: normEff,
        value: numVal,
        extraValue: numExtra,
        stacks: 1,
        durationTurns: safeDuration,
        expiresOnTurn: nextExpiresTurn
      });
    }
    pruneExpiredBuffs(unit, turn);
  }

  function applyEnemyPercentHpDamage(actor, sk, ctxObj = {}) {
    if (isBattleFinished()) return;
    const pct = Number(sk.enemyHpDmgPct || 0);
    if (pct <= 0) return;
    const actorIsAlly = getParty().includes(actor);
    const foes = (actorIsAlly ? getEnemies() : getParty()).filter((u) => u && u.hp > 0);
    if (!foes.length) return;

    const preferredTarget = ctxObj?.killerUnit && foes.includes(ctxObj.killerUnit)
      ? ctxObj.killerUnit
      : foes[0];
    const targets = sk.enemyTarget === 'single_enemy' ? [preferredTarget] : foes;

    announceSkillTrigger(actor, sk.baseSkillName || sk.name);

    targets.forEach((f) => {
      const basisHp = Number(f.maxHp) > 0 ? Number(f.maxHp) : Number(f.hp) || 0;
      const dmg = Math.max(1, Math.round(basisHp * (pct / 100)));
      f.hp = Math.max(0, f.hp - dmg);
      if (window.battleState && typeof window.battleState.totalDamage === 'number' && actorIsAlly) {
        window.battleState.totalDamage += dmg;
      }
      popupOnUnit(f, `-${dmg.toLocaleString()} HP`, '#f87171', 16);
    });

    if (typeof window.renderPartyHUD === 'function') {
      window.renderPartyHUD();
    }
    // ไม่ตั้ง battleEnded/phase เอง — ปล่อยให้ battle_engine เป็นคนจบเกม (รองรับหลายเวฟ)
    const allEnemiesDead = getEnemies().every((e) => !e || Number(e.hp) <= 0);
    const allPartyDead = getParty().every((u) => !u || Number(u.hp) <= 0);
    if (allEnemiesDead) {
      window.dispatchEvent(new CustomEvent('battle:enemies-defeated', { detail: { source: 'enemy_hp_pct_dmg' } }));
    } else if (allPartyDead) {
      window.dispatchEvent(new CustomEvent('battle:party-defeated', { detail: { source: 'enemy_hp_pct_dmg' } }));
    }
  }

  function applyImmediateEffect(unit, sk, ctxObj = {}) {
    if (!unit || isBattleFinished()) return null;
    const allowDeadTarget = sk.hook === 'on_ko' && ctxObj.victimUnit === unit && sk.effectType === 'heal_pct';
    if (unit.hp <= 0 && !allowDeadTarget) return null;

    if (sk.effectType === 'transform') return null;

    const val = Number(sk.value ?? 0);
    const extra = Number(sk.extraValue ?? 0);
    const turns = resolveDurationTurns(sk.durationTurns ?? 2);
    const maxStacks = Math.max(1, Number(sk.maxStacks ?? MAX_STACKS_DEFAULT));

    if (sk.effectType === 'heal_pct') {
      if (val === 0 && extra === 0) return null;
      const baseHp = allowDeadTarget ? 0 : (Number(unit.hp) || 0);
      const healAmt = Math.max(1, Math.round((Number(unit.maxHp) || 1000) * (val / 100)));
      unit.hp = Math.min(Number(unit.maxHp) || healAmt, baseHp + healAmt);
      if (extra !== 0) {
        addBuffEntry(unit, {
          id: `${sk.id}_extra`,
          name: `${sk.name} (DEF)`,
          sourceSkill: sk.name,
          effectType: 'def_pct',
          value: extra,
          durationTurns: turns,
          maxStacks
        });
      }
      popupOnUnit(unit, `+${healAmt.toLocaleString()} HP`, '#4ade80', 15);
      return `+${healAmt.toLocaleString()} HP`;
    }

    if (sk.effectType === 'ki_gain') {
      if (val === 0) return null;
      const maxKi = Number(unit.maxKi) || 750;
      const prevKi = Number(unit.ki) || 0;
      unit.ki = Math.max(0, Math.min(maxKi, prevKi + val));
      const diff = unit.ki - prevKi;
      popupOnUnit(unit, `${diff >= 0 ? '+' : ''}${diff} KI`, '#38bdf8', 14);
      return `${diff >= 0 ? '+' : ''}${diff} KI`;
    }

    if (sk.effectType === 'taunt') {
      addBuffEntry(unit, {
        id: `${sk.id}_taunt`,
        name: `${sk.name} (TAUNT)`,
        sourceSkill: sk.name,
        effectType: 'taunt',
        value: val,
        extraValue: extra,
        durationTurns: turns,
        maxStacks: 1,
        stackable: false
      });
      if (val > 0) {
        addBuffEntry(unit, {
          id: `${sk.id}_dr`,
          name: `${sk.name} (DR)`,
          sourceSkill: sk.name,
          effectType: 'dmg_reduce',
          value: val,
          durationTurns: turns,
          maxStacks: 1,
          stackable: false
        });
      }
      popupOnUnit(unit, `TAUNT${val > 0 ? ` / DR -${val}%` : ''}`, '#fb7185', 14);
      return `TAUNT`;
    }

    if (val === 0 && extra === 0) return null;
    addBuffEntry(unit, {
      id: sk.id,
      name: sk.name,
      sourceSkill: sk.name,
      effectType: sk.effectType,
      value: val,
      extraValue: extra,
      durationTurns: turns,
      maxStacks
    });

    const preset = EFFECT_PRESETS[sk.effectType] || EFFECT_PRESETS.atk_pct;
    const labelText = `${preset.label} ${val >= 0 ? '+' : ''}${val}${preset.mode === 'mult' ? 'x' : preset.mode === 'flat' ? '' : '%'}`;
    popupOnUnit(unit, labelText, '#fde047', 14);
    if (ctxObj?.sourceAttacker) {
      unit._lastSkillHitBy = getUnitKey(ctxObj.sourceAttacker);
    }
    return labelText;
  }

  function resolveTargetsForSkill(actor, sk, ctxObj = {}) {
    const allies = getParty().filter((u) => u && u.hp > 0);
    const enemies = getEnemies().filter((u) => u && u.hp > 0);
    const actorIsAlly = allies.includes(actor) || getParty().includes(actor);
    const friendlyPool = actorIsAlly ? allies : enemies;
    const hostilePool = actorIsAlly ? enemies : allies;

    if (sk.hook === 'on_ko' && ctxObj.victimUnit === actor && (!sk.target || sk.target === 'self')) {
      return actor ? [actor] : [];
    }

    switch (sk.target) {
      case 'all_allies':
      case 'allies':
      case 'team':
        return friendlyPool;
      case 'enemy':
      case 'target_enemy':
        return ctxObj.targetUnit && ctxObj.targetUnit.hp > 0 ? [ctxObj.targetUnit] : hostilePool.slice(0, 1);
      case 'all_enemies':
      case 'enemies':
        return hostilePool;
      case 'self':
      default:
        return actor && actor.hp > 0 ? [actor] : [];
    }
  }

  function matchesSkillCondition(unit, sk, ctxObj = {}) {
    if (sk.disabled || sk.hook === 'none' || sk.condition === 'none_disabled') return false;

    const rawTrig = String(sk.rawTrigger || '').trim().toLowerCase();
    const normHook = normalizeHookName(sk.hook);
    const cond = String(sk.condition || 'none').trim().toLowerCase();

    if (cond === 'ally_name_ko') {
      const victim = ctxObj.victimUnit;
      if (!victim || victim === unit) return false;
      const targetName = String(sk.targetCharName || '').trim().toLowerCase();
      if (!targetName) return false;
      if (ctxObj.isSameSideVictim === false) return false;
      const vClean = cleanUnitName(victim);
      const vFull = String(victim.name || '').trim().toLowerCase();
      return nameMatchesTarget(vClean, targetName) || nameMatchesTarget(vFull, targetName);
    }

    const isSurvivorKoSkill =
      rawTrig === 'ally_ko' ||
      rawTrig === 'ally_dead' ||
      rawTrig === 'on_ally_ko' ||
      rawTrig === 'on_ally_dead' ||
      cond === 'ally_ko' ||
      cond === 'ally_dead';

    if (normHook === 'on_ko') {
      if (!ctxObj.victimUnit) return false;
      if (isSurvivorKoSkill) {
        if (unit === ctxObj.victimUnit) return false;
        if (Number(unit.hp) <= 0) return false;
        if (!ctxObj.isSameSideVictim) return false;
      } else {
        if (unit !== ctxObj.victimUnit) return false;
      }
    }

    if (rawTrig === 'on_low_hp' || cond === 'low_hp') {
      const threshold = (Number(sk.hpThresholdPct) || 40) / 100;
      const hpRatio = (Number(unit.hp) || 0) / Math.max(1, Number(unit.maxHp) || 1);
      if (hpRatio > threshold) return false;
    }

    if (rawTrig === 'on_ally_name_in_team' || cond === 'ally_name_in_team') {
      const targetName = String(sk.targetCharName || '').trim().toLowerCase();
      if (!targetName) return false;
      const sidePool = getParty().includes(unit) ? getParty() : getEnemies();
      const hasPartner = sidePool.some((u) => {
        if (!u || u.hp <= 0 || u === unit) return false;
        const n1 = cleanUnitName(u);
        const n2 = String(u.name || '').trim().toLowerCase();
        return nameMatchesTarget(n1, targetName) || nameMatchesTarget(n2, targetName);
      });
      if (!hasPartner) return false;
    }

    const enemyCountMatch = cond.match(/^enemy_count_(\d+)$/);
    if (enemyCountMatch) {
      const requiredCount = Number(enemyCountMatch[1]);
      // PvP: นับฝั่งตรงข้ามของเจ้าของสกิล / ด่านเนื้อเรื่อง: คงเดิม (บอทนับทีมตัวเอง เป็นกิมมิค)
      const foesPool = window.battleState?.pvp && getEnemies().includes(unit) ? getParty() : getEnemies();
      const aliveEnemiesCount = foesPool.filter((e) => e && e.hp > 0).length;
      if (aliveEnemiesCount !== requiredCount) return false;
    }

    if (rawTrig === 'on_last_ally_alive' || cond === 'last_ally_alive') {
      const sidePool = getParty().includes(unit) ? getParty() : getEnemies();
      const aliveSide = sidePool.filter((u) => u && u.hp > 0);
      if (aliveSide.length !== 1 || aliveSide[0] !== unit) return false;
    }

    if (
      cond === 'none' || cond === 'always' || cond === '' ||
      cond === 'low_hp' || cond === 'ally_name_in_team' || cond === 'last_ally_alive' || cond === 'self_ko'
    ) {
      return true;
    }

    const hpRatio = (Number(unit.hp) || 0) / Math.max(1, Number(unit.maxHp) || 1);
    if (cond === 'hp_below_50' || cond === 'hp_lt_50' || cond === 'hp_under_50') return hpRatio < 0.5;
    if (cond === 'hp_below_30' || cond === 'hp_lt_30' || cond === 'hp_under_30') return hpRatio < 0.3;
    if (cond === 'hp_above_70' || cond === 'hp_gt_70' || cond === 'hp_over_70') return hpRatio > 0.7;
    if (cond === 'first_attacker') return ctxObj.attackOrder === 'first';
    if (cond === 'last_attacker') return ctxObj.attackOrder === 'last';
    if (cond === 'turn_1') return getTurnNumber() === 1;
    if (cond === 'turn_even') return getTurnNumber() % 2 === 0;
    if (cond === 'turn_odd') return getTurnNumber() % 2 === 1;
    return true;
  }

  // ───────────── แปลงร่าง (Transform) ─────────────
  const TRANSFORM_CARRY_RATIO = 0.5;
  const CARRY_SKILL_NUM_KEYS = [
    'value', 'value_pct', 'amount', 'effectValue', 'effect_value', 'extra_value', 'extraValue',
    'heal_hp_pct', 'heal_pct', 'healPct', 'ki_gain', 'kiGain', 'atk_pct', 'def_pct',
    'crit_bonus_pct', 'crit_dmg_bonus', 'dodge_pct', 'enemy_hp_dmg_pct', 'dmg_reduce_pct', 'enemy_miss_pct'
  ];
  const cloneData = (o) => JSON.parse(JSON.stringify(o));
  const round1 = (n) => Math.round(n * 10) / 10;

  function carrySkillAtRatio(rawSk, ratio, idx) {
    const c = cloneData(rawSk);
    CARRY_SKILL_NUM_KEYS.forEach((k) => {
      if (c[k] === undefined || c[k] === null || String(c[k]).trim() === '') return;
      const n = Number(c[k]);
      if (Number.isFinite(n)) c[k] = Math.round(n * ratio * 100) / 100;
    });
    c.id = `carry_${idx}`;
    c.transform_to_id = '';
    c.transformToId = '';
    const pctText = `${Math.round(ratio * 100)}%`;
    c.description = `${c.description || ''} [สกิลร่างเดิม ผลลดเหลือ ${pctText}]`.trim();
    return c;
  }

  function buildAttacksFromDbFallback(dbEntry) {
    const src = dbEntry?.attacks || {};
    const conv = (a, fb) => ({
      name: a?.name || fb.name,
      kiCost: Number(a?.ki_cost ?? a?.kiCost ?? fb.kiCost),
      multiplier: Number(a?.multiplier ?? fb.multiplier),
      actionEffect: a?.action_effect || a?.actionEffect || null,
      cutscene: a?.cutscene || null
    });
    return {
      normal: conv(src.normal, { name: 'Attack', kiCost: 0, multiplier: 1 }),
      super: conv(src.super, { name: 'Super', kiCost: 50, multiplier: 1.5 }),
      ultra: conv(src.ultra_super || src.ultra, { name: 'Ultra', kiCost: 100, multiplier: 2.2 })
    };
  }

  function mergeStatusCfgForTransform(newCfg, oldCfg, ratio) {
    const out = newCfg ? cloneData(newCfg) : (oldCfg ? cloneData(oldCfg) : null);
    if (!out || !oldCfg || !newCfg) return out;
    const addHalf = (grp, key, cap) => {
      const a = Number(newCfg?.[grp]?.[key]);
      const b = Number(oldCfg?.[grp]?.[key]);
      if (!Number.isFinite(a) || !Number.isFinite(b)) return;
      out[grp] = out[grp] || {};
      out[grp][key] = Math.min(cap, round1(a + b * ratio));
    };
    addHalf('guard', 'damage_reduction_pct', 90);
    addHalf('dodge', 'evade_rate_pct', 90);
    addHalf('hurt', 'ki_gain_on_hit', 999);
    return out;
  }

  async function transformUnitToCharacter(unit, targetId, opts = {}) {
    if (!unit || !targetId || isBattleFinished()) return false;
    const db = window.CHARACTERS_DB;
    const newDb = resolveCharacterDbEntryById(targetId);
    if (!newDb) {
      console.warn('[special_skill] transform: ไม่พบตัวละครปลายทางใน CHARACTERS_DB:', targetId, {
        type: typeof db,
        isArray: Array.isArray(db),
        keys: db && typeof db === 'object' ? Object.keys(db).slice(0, 20) : []
      });
      return false;
    }
    if (unit._transformedFromDbId) return false;

    const ratio = Number.isFinite(opts.carryRatio) ? opts.carryRatio : TRANSFORM_CARRY_RATIO;
    const oldDb = resolveDbEntryForUnit(unit);
    const oldBase = oldDb?.base_stats || {};
    const newBase = newDb.base_stats || {};

    const mult = (key, cur) => {
      const b = Number(oldBase[key]);
      const c = Number(cur);
      return b > 0 && c > 0 ? c / b : 1;
    };
    const oldMaxHp = Number(unit.maxHp) || 0;
    const oldAtk = Number(unit.atk) || 0;
    const oldDef = Number(unit.def) || 0;
    const merge = (key, cur) => Math.round(Number(newBase[key] ?? cur) * mult(key, cur) + cur * ratio);
    const newMaxHp = merge('hp', oldMaxHp);
    const newAtk = merge('atk', oldAtk);
    const newDef = merge('def', oldDef);

    const oldRaw = extractRawSkillsFromSource(unit.special_skills, oldDb);
    const skipName = String(opts.skipSkillName || '').trim().toLowerCase();
    const carried = oldRaw
      .filter((sk) => sk && typeof sk === 'object')
      .filter((sk) => !(skipName && String(sk.name || '').trim().toLowerCase() === skipName))
      .map((sk, i) => carrySkillAtRatio(sk, ratio, i));
    const newRaw = extractRawSkillsFromSource(null, newDb).map(cloneData);

    const fromDbId = unit.dbId || oldDb?.id || unit.id;
    unit._transformedFromDbId = fromDbId;
    unit.charId = newDb.id;
    unit.dbId = newDb.id;
    unit.name = newDb.name;
    unit.baseName = newDb.name;
    unit.rarityColor = newDb.rarity_color || unit.rarityColor;
    if (newDb.rps_type) unit.rpsType = newDb.rps_type;
    unit.isTransformed = true;
    // ขนาดตัว: ใช้ scale ของร่างใหม่ (ถ้าด่านกำหนด scale เฉพาะตัวไว้เอง ให้คงค่านั้น)
    {
      const oldDbScale = Number(oldDb?.scale ?? 0.275);
      const stageOverride = Number.isFinite(Number(unit.scale)) && Math.abs(Number(unit.scale) - oldDbScale) > 0.0005;
      const newScale = Number(newDb.scale);
      if (!stageOverride && Number.isFinite(newScale) && newScale > 0) unit.scale = newScale;
    }

    const VISUAL_KEY_RE = /(sprite|portrait|anim|frame|image|img|skin|costume|texture)/i;
    const KEEP_KEYS = new Set(['animState', 'animStartTime', 'animLockUntil']);
    const clearedVisualKeys = [];
    Object.keys(unit).forEach((k) => {
      if (KEEP_KEYS.has(k) || !VISUAL_KEY_RE.test(k)) return;
      const v = unit[k];
      if (typeof v === 'string' || Array.isArray(v) || (v && typeof v === 'object')) {
        delete unit[k];
        clearedVisualKeys.push(k);
      }
    });
    ['customPortrait', 'customSprite', 'portrait', 'idleSprite', 'sprite', 'image'].forEach((k) => { unit[k] = null; });
    unit.customPortrait = newDb.sprites?.portrait || newDb.portrait || null;
    unit._spriteSizeMemory = null;

    ['clearUnitSpriteCache', 'invalidateCharacterSpriteCache', 'resetUnitAnimCache'].forEach((fnName) => {
      if (typeof window[fnName] === 'function') {
        try { window[fnName](unit, fromDbId, newDb.id); } catch (_) {}
      }
    });

    unit.maxHp = newMaxHp;
    unit.hp = unit.currentHp = newMaxHp; // แปลงร่างเสร็จ เลือดเต็มหลอด
    unit.atk = newAtk;
    unit.def = newDef;

    const oldCrit = Number(oldBase.crit_rate_pct);
    const oldCritDmg = Number(oldBase.crit_dmg_mult);
    unit.critRatePct = Number(newBase.crit_rate_pct ?? unit.critRatePct ?? 0)
      + Math.max(0, (Number(unit.critRatePct) || 0) - (Number.isFinite(oldCrit) ? oldCrit : 0));
    unit.critDmgMult = Number(newBase.crit_dmg_mult ?? unit.critDmgMult ?? 1.5)
      + Math.max(0, (Number(unit.critDmgMult) || 0) - (Number.isFinite(oldCritDmg) ? oldCritDmg : 0));

    const oldStatus = unit.statusCfg || oldDb?.status || null;
    unit.statusCfg = mergeStatusCfgForTransform(newDb.status, oldStatus, ratio);
    if (Number.isFinite(Number(unit.dodgePct))) {
      const oldEvade = Number(oldDb?.status?.dodge?.evade_rate_pct) || 0;
      const starExtra = Math.max(0, Number(unit.dodgePct) - oldEvade);
      unit.dodgePct = round1((Number(unit.statusCfg?.dodge?.evade_rate_pct) || 0) + starExtra);
    }

    let attacks = null;
    if (typeof window.normalizeAttacksFromDb === 'function') {
      try { attacks = window.normalizeAttacksFromDb(newDb, null, Number(unit.maxKi) || 0); } catch (_) { attacks = null; }
    }
    unit.attacks = attacks || buildAttacksFromDbFallback(newDb);

    unit.special_skills = [...newRaw, ...carried];
    unit._sk3Definitions = null;
    unit._sk3UseCounts = {};
    unit._sk3TriggeredOnce = {};
    unit._sk3DelayState = {};
    unit._sk3TransformedOnTurn = getTurnNumber();
    attachSpecialSkillState(unit, newDb);

    unit.ki = Math.min(Number(unit.maxKi) || unit.ki, Number(unit.ki) || 0);
    unit.animState = 'idle';
    unit.animStartTime = performance.now();
    unit.animLockUntil = 0;
    unit.flashTimer = 1;
    if (typeof window.preloadCharacterMedia === 'function') {
      try {
        const p = window.preloadCharacterMedia(newDb);
        if (p && typeof p.then === 'function') await p;
      } catch (_) {}
    }
    popupOnUnit(unit, `TRANSFORM! ${newDb.name}`, '#fbbf24', 18);
    logSkill('transform:', fromDbId, '->', newDb.id,
      { hp: newMaxHp, atk: newAtk, def: newDef, skills: unit._sk3Definitions.length, clearedVisualKeys });
    if (typeof window.renderPartyHUD === 'function') window.renderPartyHUD();
    return true;
  }

  // เหลืออีกกี่เทิร์นสกิล "You fool" จะทำงาน (คืน null ถ้าไม่มีสกิล / ยังไม่เริ่มนับ / ใช้ไปแล้ว)
  function getYouFoolCountdown(unit) {
    if (!unit || Number(unit.hp) <= 0 || !Array.isArray(unit._sk3Definitions)) return null;
    const sk = unit._sk3Definitions.find((d) => d && !d.disabled && isOncePerGameSkill(d));
    if (!sk) return null;
    const groupKey = sk.groupId || sk.id;
    if (unit._sk3TriggeredOnce && unit._sk3TriggeredOnce[groupKey]) return null;
    const delayCfg = Math.max(0, Number(sk.delayTurns || 0));
    const startTurn = unit._sk3DelayState ? unit._sk3DelayState[groupKey] : undefined;
    if (delayCfg <= 0 || startTurn === undefined) return null;
    return Math.max(0, startTurn + delayCfg - getTurnNumber());
  }

  async function triggerMatchingSkillsForUnit(unit, hook, ctxObj = {}) {
    if (!unit || isBattleFinished()) return [];
    const normHook = normalizeHookName(hook);
    if (normHook === 'none') return [];
    if (unit.hp <= 0 && normHook !== 'on_ko') return [];

    if (!Array.isArray(unit._sk3Definitions) || unit._sk3Definitions.length === 0) {
      attachSpecialSkillState(unit);
    }
    pruneExpiredBuffs(unit);

    unit._sk3UseCounts = unit._sk3UseCounts && typeof unit._sk3UseCounts === 'object' ? unit._sk3UseCounts : {};
    unit._sk3TriggeredOnce = unit._sk3TriggeredOnce && typeof unit._sk3TriggeredOnce === 'object' ? unit._sk3TriggeredOnce : {};
    unit._sk3DelayState = unit._sk3DelayState && typeof unit._sk3DelayState === 'object' ? unit._sk3DelayState : {};

    const curTurn = getTurnNumber();
    const rolls = new Map();
    const matched = (unit._sk3Definitions || []).filter(
      (sk) => !sk.disabled && normalizeHookName(sk.hook) === normHook && matchesSkillCondition(unit, sk, ctxObj)
        && (window.SkillAddon?.allow(unit, sk, ctxObj, rolls) ?? true)
    );
    const triggeredSummaries = [];

    logSkill('check:', unit.name, 'hook=', normHook, 'defs=', unit._sk3Definitions?.length || 0, 'matched=', matched.length);

    const playedGroups = new Set();
    const firedGroupsThisCall = new Set();
    const pendingTransforms = new Map();
    let announcedSkillName = '';

    for (const sk of matched) {
      // สกิลตอนตัวเองถูก KO ต้องทำงานได้ แม้เป็นตัวสุดท้ายของทีม (ไม่งั้นฟื้นไม่ได้)
      if (isBattleFinished() && !(normHook === 'on_ko' && ctxObj.victimUnit === unit)) break;
      const groupKey = sk.groupId || sk.id;
      const oncePerGame = isOncePerGameSkill(sk);
      if (oncePerGame && unit._sk3TriggeredOnce[groupKey]) continue;
      if (oncePerGame && unit._sk3TransformedOnTurn === curTurn) continue;

      const delayCfg = Math.max(0, Number(sk.delayTurns || 0));
      if (delayCfg > 0) {
        if (unit._sk3DelayState[groupKey] === undefined) {
          unit._sk3DelayState[groupKey] = curTurn;
          if (oncePerGame) continue;
        }
        if (curTurn - unit._sk3DelayState[groupKey] < delayCfg) {
          continue;
        }
      }

      const usedCount = Number(unit._sk3UseCounts[groupKey] ?? unit._sk3UseCounts[sk.id] ?? 0);

      if (!firedGroupsThisCall.has(groupKey)) {
        if (sk.oncePerBattle && usedCount >= 1) continue;
        if (sk.maxUses > 0 && usedCount >= sk.maxUses) continue;
        unit._sk3UseCounts[groupKey] = usedCount + 1;
        unit._sk3UseCounts[sk.id] = usedCount + 1;
        firedGroupsThisCall.add(groupKey);
        if (sk.oncePerBattle || oncePerGame) unit._sk3TriggeredOnce[groupKey] = true;
      }

      // สกิลสลับตัวเล่นคัตซีนตอนกดปุ่มเท่านั้น
      const isTagSwap = (unit._sk3Raw || []).some((r) => r?.effect_type === 'tag_swap' && r.name === (sk.baseSkillName || sk.name));
      if (sk.showBanner && !isTagSwap && !playedGroups.has(groupKey)) {
        playedGroups.add(groupKey);
        await playSpecialSkillCutsceneIfNeeded(unit, sk);
      }

      if (sk.enemyHpDmgPct > 0 && !playedGroups.has(`${groupKey}_dmg`)) {
        playedGroups.add(`${groupKey}_dmg`);
        applyEnemyPercentHpDamage(unit, sk, ctxObj);
      }

      const targets = resolveTargetsForSkill(unit, sk, ctxObj);
      logSkill('fired:', unit.name, '->', sk.name, 'targets=', targets.map((t) => t.name));

      const cleanSkillName = String(sk.baseSkillName || sk.name || '').trim();
      if (cleanSkillName && cleanSkillName !== announcedSkillName) {
        announcedSkillName = cleanSkillName;
        announceSkillTrigger(unit, cleanSkillName);
      }
      targets.forEach((t) => applyImmediateEffect(t, sk, ctxObj));
      await window.SkillAddon?.fire(unit, sk, playedGroups, ctxObj);
      if (sk.transformToId && !pendingTransforms.has(groupKey)) {
        pendingTransforms.set(groupKey, { id: sk.transformToId, skillName: cleanSkillName });
      }
      triggeredSummaries.push({ skill: sk, targets });
    }

    for (const t of pendingTransforms.values()) {
      if (unit.hp <= 0 || isBattleFinished()) continue;
      try {
        const ok = await transformUnitToCharacter(unit, t.id, { skipSkillName: t.skillName });
        logSkill('transform result:', unit.name, '->', t.id, ok ? 'OK' : 'SKIPPED');
      } catch (err) {
        console.error('[SkillTrigger] transform FAILED:', unit.name, '->', t.id, err);
      }
    }

    if (triggeredSummaries.length > 0 && typeof window.renderPartyHUD === 'function') {
      window.renderPartyHUD();
    }
    triggerBattleEndIfAllEnemiesKo();
    return triggeredSummaries;
  }

  async function runSpecialSkillWithFeedback(unit, hook, ctxObj = {}) {
    return triggerMatchingSkillsForUnit(unit, hook, ctxObj);
  }

  async function handleUnitKoCascade(victim, killer = null, _cutscene = null) {
    if (!victim) return;
    if (victim._koCascadeDone) return;
    victim._koCascadeDone = true;

    const victimIsAlly = getParty().includes(victim);
    victim.hp = 0;
    victim.isTaunting = false;

    // มีสกิลฟื้นเหลืออยู่: พักไว้ที่ HP 1 ก่อน ไม่ให้ด่านจบระหว่างคัตซีน
    const canRevive = (victim._sk3Definitions || []).some((d) => d.hook === 'on_ko' && d.effectType === 'heal_pct'
      && !(d.maxUses > 0 && Number(victim._sk3UseCounts?.[d.groupId || d.id] || 0) >= d.maxUses));
    if (canRevive) victim.hp = 1;
    await triggerMatchingSkillsForUnit(victim, 'on_ko', {
      victimUnit: victim,
      killerUnit: killer,
      koPhase: 'self',
      isSameSideVictim: true
    });
    if (canRevive && victim.hp <= 1) victim.hp = 0; // สกิลไม่ติด = ตายจริง

    // ฟื้นคืนชีพสำเร็จ: เก็บบัพเดิมไว้ และให้ตายครั้งต่อไปฟื้นได้อีก
    if (victim.hp > 0) {
      victim._koCascadeDone = false;
      if (typeof window.renderPartyHUD === 'function') window.renderPartyHUD();
      return;
    }

    victim._sk3Buffs = [];
    victim.activeSkillEffects = [];

    if (!victimIsAlly && triggerBattleEndIfAllEnemiesKo()) {
      if (typeof window.renderPartyHUD === 'function') window.renderPartyHUD();
      return;
    }

    const remainingUnits = getAllUnits().filter((u) => u && u !== victim && u.hp > 0);
    for (const u of remainingUnits) {
      if (isBattleFinished()) break;
      const sameSide = victimIsAlly ? getParty().includes(u) : getEnemies().includes(u);
      await triggerMatchingSkillsForUnit(u, 'on_ko', {
        victimUnit: victim,
        killerUnit: killer,
        koPhase: 'survivor',
        isSameSideVictim: sameSide
      });
    }

    if (typeof window.renderPartyHUD === 'function') window.renderPartyHUD();
    triggerBattleEndIfAllEnemiesKo();
  }

  async function triggerFieldStateSkillsForAll(opts = {}) {
    if (isBattleFinished() || triggerBattleEndIfAllEnemiesKo()) return;
    const turn = getTurnNumber();
    // เช็กทั้งสองฝั่ง: ผู้เล่น และ บอท/คู่ต่อสู้ PvP (เดิมเช็กแค่ฝั่งผู้เล่น ฝั่งบอทเลยกว่าสกิล "เหลือคนสุดท้าย" จะติดต้องรอต้นเทิร์นถัดไป)
    for (const side of [getParty(), getEnemies()]) {
      const aliveAllies = side.filter((u) => u && u.hp > 0);
      if (aliveAllies.length !== 1 || isBattleFinished()) continue;
      const onlyAlly = aliveAllies[0];
      const uid = getUnitKey(onlyAlly);
      const hasLastAllySkill = Array.isArray(onlyAlly._sk3Definitions) &&
        onlyAlly._sk3Definitions.some(
          (sk) => sk.rawTrigger === 'on_last_ally_alive' || sk.condition === 'last_ally_alive'
        );
      if (!hasLastAllySkill) continue;

      if (opts.countLastAllyStep) {
        state.lastAllyStepByUnit = state.lastAllyStepByUnit || {};
        if (state.lastAllyStepByUnit[uid] === turn) continue;
        state.lastAllyStepByUnit[uid] = turn;
        state.lastAllyUnitId = uid;
        state.lastAllyTurn = turn;
      }
      await triggerMatchingSkillsForUnit(onlyAlly, 'on_turn_start', { ...opts, isLastAllyStanding: true });
    }

    for (const u of getAllUnits()) {
      if (!u || u.hp <= 0 || isBattleFinished() || !Array.isArray(u._sk3Definitions)) continue;
      const hasFieldTurnSkill = u._sk3Definitions.some(
        (sk) => !sk.disabled &&
          normalizeHookName(sk.hook) === 'on_turn_start' &&
          (
            sk.condition === 'low_hp' ||
            sk.condition === 'ally_name_in_team' ||
            String(sk.condition || '').startsWith('enemy_count_')
          )
      );
      if (hasFieldTurnSkill) {
        await triggerMatchingSkillsForUnit(u, 'on_turn_start', { ...opts, turnNumber: turn });
      }
    }
  }

  async function triggerTurnStartSpecialSkillsForAll(opts = {}) {
    if (isBattleFinished() || triggerBattleEndIfAllEnemiesKo()) return;
    const turn = getTurnNumber();
    const allUnits = getAllUnits();
    allUnits.forEach((u) => {
      attachSpecialSkillState(u);
      pruneExpiredBuffs(u, turn);
    });

    const shouldRunTurnStart = Boolean(opts.advanceDurations) || Boolean(opts.forceTurnStart) || turn === 1;
    if (shouldRunTurnStart) {
      state.initialTurnTriggered = true;
      for (const u of allUnits) {
        if (!u || u.hp <= 0 || isBattleFinished()) continue;
        await triggerMatchingSkillsForUnit(u, 'on_turn_start', { ...opts, turnNumber: turn });
      }
    }

    await triggerFieldStateSkillsForAll({ ...opts, countLastAllyStep: Boolean(opts.countLastAllyStep) });
    if (typeof window.renderPartyHUD === 'function') window.renderPartyHUD();
    triggerBattleEndIfAllEnemiesKo();
  }

  function getEffectiveUnitStats(unit) {
    if (!unit) return {};
    const turn = getTurnNumber();
    pruneExpiredBuffs(unit, turn);

    let atkMult = Number(unit.tempAtkMult) || 1.0;
    let defMult = 1.0;
    let critRateBonus = Number(unit.tempCritRate) || 0;
    let critDmgBonus = 0;
    let dodgeBonus = 0;
    let drBonus = 0;
    let enemyMissBonus = 0;
    let tauntActive = Boolean(unit.isTaunting);

    const buffs = getAllActiveBuffs(unit, turn);
    for (const b of buffs) {
      const stacks = Math.max(1, Number(b.stacks) || 1);
      const v = (Number(b.value) || 0) * stacks;
      const ex = (Number(b.extraValue) || 0) * stacks;

      if (b.effectType === 'atk_pct') atkMult += v / 100;
      else if (b.effectType === 'def_pct') defMult += v / 100;
      else if (b.effectType === 'crit_rate') critRateBonus += v;
      else if (b.effectType === 'crit_dmg') critDmgBonus += v;
      else if (b.effectType === 'dodge_pct') dodgeBonus += v;
      else if (b.effectType === 'dmg_reduce') drBonus += v;
      else if (b.effectType === 'enemy_miss') enemyMissBonus += v;
      else if (b.effectType === 'taunt') {
        tauntActive = true;
        if (v > 0) drBonus += v;
      }
      if (ex !== 0 && b.effectType === 'taunt') critRateBonus += ex;
    }

    unit.isTaunting = tauntActive;
    const damageReductionPct = Math.min(90, Math.max(0, drBonus));
    const enemyMissPct = Math.min(90, Math.max(0, enemyMissBonus));
    unit._damageReductionPct = damageReductionPct;
    unit._missChancePct = enemyMissPct;

    return {
      ...unit,
      atk: Math.max(1, Math.round((Number(unit.atk) || 100) * Math.max(0.1, atkMult))),
      def: Math.max(1, Math.round((Number(unit.def) || 100) * Math.max(0.1, defMult))),
      critRatePct: Math.max(0, Math.min(100, (Number(unit.critRatePct) || 10) + critRateBonus)),
      critDmgMult: Math.max(1.0, (Number(unit.critDmgMult) || 1.5) + critDmgBonus),
      dodgePct: Math.max(0, Math.min(95, (Number(unit.dodgePct) || 0) + dodgeBonus)),
      damageReductionPct,
      enemyMissPct,
      tauntActive
    };
  }

  function getUnitBuffEntries(unit) {
    if (!unit) return [];
    const turn = getTurnNumber();
    pruneExpiredBuffs(unit, turn);
    const entries = [];

    const buffs = getAllActiveBuffs(unit, turn);
    for (const b of buffs) {
      const stacks = Math.max(1, Number(b.stacks) || 1);
      const v = (Number(b.value) || 0) * stacks;
      const preset = EFFECT_PRESETS[b.effectType] || EFFECT_PRESETS.atk_pct;
      const rawRem = Number(b.expiresOnTurn ?? turn) - turn + 1;
      const isPerm = rawRem >= 500;
      const remText = isPerm ? 'ถาวร' : `เหลือ ${Math.max(1, rawRem)} เทิร์น`;
      const shortRem = isPerm ? 'PERM' : `${Math.max(1, rawRem)}T`;
      const suffixUnit = preset.mode === 'mult' ? 'x' : preset.mode === 'flat' ? '' : '%';
      const signStr = v >= 0 ? '+' : '';

      entries.push({
        name: b.name || preset.label,
        shortLabel: `${preset.label} ${signStr}${v}${suffixUnit} (${shortRem})`,
        amountText: stacks > 1 ? `x${stacks} • ${remText}` : remText,
        sourceSkill: b.sourceSkill || b.name || 'สกิลพิเศษ',
        effectDesc: preset.desc(v),
        colorClass: preset.colorClass
      });
    }

    return entries;
  }

  function resolveMoveActionEffect(attacker, tier, atkCfg) {
    if (atkCfg?.action_effect && typeof atkCfg.action_effect === 'object') return atkCfg.action_effect;
    if (atkCfg?.actionEffect && typeof atkCfg.actionEffect === 'object') return atkCfg.actionEffect;
    const cid = attacker?.dbId || attacker?.id;
    const dbAtk = resolveCharacterDbEntryById(cid)?.attacks || {};
    const dbMove = tier === 'ultra' ? (dbAtk.ultra_super || dbAtk.ultra) : dbAtk.super;
    return dbMove?.action_effect || dbMove?.actionEffect || null;
  }

  function selectActionTargetsBySetting(rawTarget, defaultPool, fallbackSingle = null) {
    const t = String(rawTarget || '').trim().toLowerCase();
    if (t === 'enemy' || t === 'target_enemy') {
      return fallbackSingle && fallbackSingle.hp > 0 ? [fallbackSingle] : defaultPool.slice(0, 1);
    }
    return defaultPool;
  }

  async function executeAttackActionEffect(attacker, tier, atkCfg, target = null) {
    if (isBattleFinished()) return false;
    const eff = resolveMoveActionEffect(attacker, tier, atkCfg);
    if (!attacker || !eff || typeof eff !== 'object') return false;

    const mode = String(eff.mode || 'damage').trim();
    const val = Number(eff.value ?? 0);
    const extra = Number(eff.extra_value ?? eff.extraValue ?? 0);
    const turns = resolveDurationTurns(eff.turns ?? 2);
    const moveName = atkCfg?.name || (tier === 'ultra' ? 'ท่าใหญ่' : 'ไม้ตาย');

    if (eff.note) {
      popupOnUnit(attacker, String(eff.note), '#e2e8f0', 12);
    }

    const isAlly = getParty().includes(attacker);
    const allies = (isAlly ? getParty() : getEnemies()).filter((u) => u && u.hp > 0);
    const foes = (isAlly ? getEnemies() : getParty()).filter((u) => u && u.hp > 0);

    if (mode === 'damage') return false;

    if (mode === 'guard_def') {
      const targets = eff.target === 'self' ? [attacker].filter((u) => u && u.hp > 0) : selectActionTargetsBySetting(eff.target, allies, attacker);
      if (val === 0 && extra === 0) return false;
      targets.forEach((u) => {
        if (val !== 0) {
          addBuffEntry(u, {
            id: `act_guard_${tier}_${moveName}`,
            name: `${moveName} (DEF)`,
            sourceSkill: moveName,
            effectType: 'def_pct',
            value: val,
            durationTurns: turns
          });
        }
        if (extra > 0) {
          addBuffEntry(u, {
            id: `act_dr_${tier}_${moveName}`,
            name: `${moveName} (DR)`,
            sourceSkill: moveName,
            effectType: 'dmg_reduce',
            value: extra,
            durationTurns: turns
          });
        }
        popupOnUnit(u, `DEF ${val >= 0 ? '+' : ''}${val}%${extra > 0 ? ` / DR -${extra}%` : ''}`, '#60a5fa', 14);
      });
    } else if (mode === 'heal_team') {
      const targets = eff.target === 'self' ? [attacker].filter((u) => u && u.hp > 0) : selectActionTargetsBySetting(eff.target, allies, attacker);
      targets.forEach((u) => {
        if (val > 0) {
          const healAmt = Math.max(1, Math.round((Number(u.maxHp) || 1000) * (val / 100)));
          u.hp = Math.min(Number(u.maxHp) || healAmt, u.hp + healAmt);
          popupOnUnit(u, `+${healAmt.toLocaleString()} HP`, '#4ade80', 15);
        }
      });
      if (extra > 0) {
        const kiTarget = target && foes.includes(target) ? target : foes[0];
        if (kiTarget) {
          kiTarget.ki = Math.max(0, (Number(kiTarget.ki) || 0) - extra);
          popupOnUnit(kiTarget, `KI -${extra}`, '#f87171', 13);
        }
      }
    } else if (mode === 'buff_atk_team') {
      const targets = eff.target === 'self' ? [attacker].filter((u) => u && u.hp > 0) : selectActionTargetsBySetting(eff.target, allies, attacker);
      if (val === 0 && extra === 0) return false;
      targets.forEach((u) => {
        if (val !== 0) {
          addBuffEntry(u, {
            id: `act_atk_${tier}_${moveName}`,
            name: `${moveName} (ATK)`,
            sourceSkill: moveName,
            effectType: 'atk_pct',
            value: val,
            durationTurns: turns
          });
        }
        if (extra > 0) {
          addBuffEntry(u, {
            id: `act_crit_${tier}_${moveName}`,
            name: `${moveName} (CRIT)`,
            sourceSkill: moveName,
            effectType: 'crit_rate',
            value: extra,
            durationTurns: turns
          });
        }
        popupOnUnit(u, `ATK ${val >= 0 ? '+' : ''}${val}%${extra > 0 ? ` / CRIT +${extra}%` : ''}`, '#fbbf24', 14);
      });
    } else if (mode === 'taunt_self') {
      addBuffEntry(attacker, {
        id: `act_taunt_${tier}_${moveName}`,
        name: `${moveName} (TAUNT)`,
        sourceSkill: moveName,
        effectType: 'taunt',
        value: extra > 0 ? extra : 25,
        durationTurns: turns,
        maxStacks: 1,
        stackable: false
      });
      if (val > 0) {
        addBuffEntry(attacker, {
          id: `act_taunt_def_${tier}_${moveName}`,
          name: `${moveName} (DEF)`,
          sourceSkill: moveName,
          effectType: 'def_pct',
          value: val,
          durationTurns: turns,
          maxStacks: 1,
          stackable: false
        });
      }
      popupOnUnit(attacker, `TAUNT${val > 0 ? ` / DEF +${val}%` : ''}`, '#fb7185', 14);
    } else if (mode === 'enemy_miss') {
      const targets = selectActionTargetsBySetting(eff.target, foes, target);
      if (val === 0 && extra === 0) return false;
      targets.forEach((f) => {
        if (val > 0) {
          addBuffEntry(f, {
            id: `act_miss_${tier}_${moveName}`,
            name: `${moveName} (MISS)`,
            sourceSkill: moveName,
            effectType: 'enemy_miss',
            value: val,
            durationTurns: turns
          });
        }
        if (extra > 0) {
          addBuffEntry(f, {
            id: `act_atkdown_${tier}_${moveName}`,
            name: `${moveName} (ATK-)`,
            sourceSkill: moveName,
            effectType: 'atk_pct',
            value: -Math.abs(extra),
            durationTurns: turns
          });
        }
        popupOnUnit(f, `MISS +${val}%${extra > 0 ? ` / ATK -${extra}%` : ''}`, '#f472b6', 14);
      });
    }

    if (typeof window.renderPartyHUD === 'function') window.renderPartyHUD();
    return true;
  }

  Object.assign(window, {
    playSkillCutsceneExact: playSpecialSkillCutsceneIfNeeded,
    playSkillCutscene: (unit, raw) => playSpecialSkillCutsceneIfNeeded(
      unit, normalizeSkillList([{ ...raw, trigger: 'on_turn_start' }], resolveDbEntryForUnit(unit)).find((d) => d.showBanner)),
    SPECIAL_SKILL_3_HOOK_LABELS: HOOK_LABELS,
    SPECIAL_SKILL_3_EFFECT_PRESETS: EFFECT_PRESETS,
    attachSpecialSkillState,
    transformUnitToCharacter,
    resetLastAllySkillStates,
    triggerMatchingSkillsForUnit,
    getYouFoolCountdown,
    runSpecialSkillWithFeedback,
    handleUnitKoCascade,
    triggerFieldStateSkillsForAll,
    triggerTurnStartSpecialSkillsForAll,
    getEffectiveUnitStats,
    getUnitBuffEntries,
    executeAttackActionEffect
  });
})();

if (!window.SkillAddon && !document.querySelector('script[src^="skill_addon.js"]')) {
  const s = document.createElement('script');
  s.src = 'skill_addon.js?v=4';
  s.onerror = () => console.error('[SkillAddon] ไม่พบไฟล์ skill_addon.js ในโฟลเดอร์เกม');
  document.head.appendChild(s);
}
