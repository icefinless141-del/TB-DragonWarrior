// battle_db_loader.js
// แยกหน้าที่โหลด characters_db.json, จัดการเฟรมอนิเมชัน/รูปตัวละคร และสร้างข้อมูลตัวละคร/ทีม

const RPS_TYPES = {
  rock: {
    id: 'rock',
    label: 'ค้อน',
    short: 'ค้อน',
    icon: '✊',
    beats: 'scissors',
    losesTo: 'paper',
    color: '#f59e0b',
    badgeBg: 'bg-amber-500 text-slate-950',
    barBg: 'linear-gradient(90deg, rgba(15,23,42,0.96), rgba(180,83,9,0.94), rgba(15,23,42,0.96))',
    border: '#facc15'
  },
  scissors: {
    id: 'scissors',
    label: 'กรรไกร',
    short: 'กรรไกร',
    icon: '✌️',
    beats: 'paper',
    losesTo: 'rock',
    color: '#38bdf8',
    badgeBg: 'bg-sky-500 text-slate-950',
    barBg: 'linear-gradient(90deg, rgba(15,23,42,0.96), rgba(3,105,161,0.92), rgba(15,23,42,0.96))',
    border: '#38bdf8'
  },
  paper: {
    id: 'paper',
    label: 'กระดาษ',
    short: 'กระดาษ',
    icon: '🖐️',
    beats: 'rock',
    losesTo: 'scissors',
    color: '#4ade80',
    badgeBg: 'bg-emerald-400 text-slate-950',
    barBg: 'linear-gradient(90deg, rgba(15,23,42,0.96), rgba(21,128,61,0.92), rgba(15,23,42,0.96))',
    border: '#4ade80'
  }
};

const RPS_LIST = ['rock', 'scissors', 'paper'];

function normalizeRpsType(rawType, fallbackIndex = 0) {
  if (!rawType) return RPS_LIST[fallbackIndex % RPS_LIST.length];
  const val = String(rawType).toLowerCase().trim();
  if (val === 'rock' || val === 'ค้อน' || val === 'legendary' || val === 'red' || val === 'str') return 'rock';
  if (val === 'scissors' || val === 'กรรไกร' || val === 'rare' || val === 'blue' || val === 'agl') return 'scissors';
  if (val === 'paper' || val === 'กระดาษ' || val === 'epic' || val === 'green' || val === 'teq') return 'paper';
  return RPS_LIST[fallbackIndex % RPS_LIST.length];
}

function getRpsMultiplier(attackerType, defenderType) {
  const a = RPS_TYPES[normalizeRpsType(attackerType)];
  const d = RPS_TYPES[normalizeRpsType(defenderType)];
  if (a.beats === d.id) return { mult: 1.35, relation: 'ADVANTAGE', label: 'ชนะทาง!' };
  if (a.losesTo === d.id) return { mult: 0.75, relation: 'DISADVANTAGE', label: 'แพ้ทาง' };
  return { mult: 1.0, relation: 'EVEN', label: 'เสมอทาง' };
}

const ROSTER_SYNC_CONFIG = {
  singleSourceOfTruth: 'json',
  syncFromStorageOnStart: true,
  allowEmptyLineup: false,
  maxPartySize: 3,
  defaultLineupIds: ['char_001', 'char_002', 'char_003'],
  defaultEnemyIds: ['NPC_1', 'NPC_1', 'NPC_1'],
  storageKeys: [
    'db_rpg_arranged_team',
    'db_rpg_team',
    'gacha_team',
    'party_slots',
    'selected_team',
    'dragon_rpg_team',
    'db_rpg_save'
  ]
};

const EMBEDDED_CHARACTERS_DB = {
  char_001: {
    id: 'char_001',
    name: 'Son Goku',
    title: 'Saiyan Raised on Earth',
    rarity: 'Epic',
    rarity_color: '#a855f7',
    rps_type: 'rock',
    base_stats: { hp: 1500, atk: 3000, def: 1500, crit_rate_pct: 15, crit_dmg_mult: 1.5 },
    sprites: { portrait: 'assets/characters/char_001/portrait.png' },
    status: {
      guard: { enabled: true, damage_reduction_pct: 30 },
      hurt: { enabled: true, reaction: 'stagger', ki_gain_on_hit: 45 },
      dodge: { enabled: true, evade_rate_pct: 20, style: 'afterimage' }
    },
    animations: {
      idle: { fps: 8, loop: true, frames: ['assets/characters/char_001/idle/01.png'] },
      normal_atk: { fps: 12, loop: false, frames: ['assets/characters/char_001/normal_atk/01.png'] },
      super_atk: { fps: 12, loop: false, frames: ['assets/characters/char_001/super_atk/01.png'] },
      ultra_super: { fps: 10, loop: false, frames: ['assets/characters/char_001/ultra_super/01.png'] },
      guard: { fps: 10, loop: true, frames: ['assets/characters/char_001/guard/01.png'] },
      hurt: { fps: 12, loop: false, frames: ['assets/characters/char_001/hurt/01.png'] },
      dodge: { fps: 14, loop: false, frames: ['assets/characters/char_001/dodge/01.png'] }
    },
    attacks: {
      normal: { name: 'Meteor Rush', multiplier: 1, ki_cost: 0 },
      super: { name: 'Kamehameha', multiplier: 2.5, ki_cost: 6 },
      ultra_super: {
        name: 'Spirit Bomb',
        multiplier: 4.8,
        ki_cost: 12,
        cutscene: { enabled: true, style: 'center_bar', duration_ms: 2000, image_source: 'portrait', theme_color: '#a855f7', shake_screen: true }
      }
    }
  },
  NPC_1: {
    id: 'NPC_1',
    name: 'Saibaman',
    title: '',
    rarity: 'Normal',
    rarity_color: '#94a3b8',
    rps_type: 'rock',
    base_stats: { hp: 1000, atk: 1000, def: 1000, crit_rate_pct: 5, crit_dmg_mult: 1.5 },
    sprites: { portrait: 'assets/characters/NPC_1/portrait.png' },
    animations: {
      idle: { fps: 8, loop: true, frames: ['assets/characters/NPC_1/idle/01.png'] },
      normal_atk: { fps: 12, loop: false, frames: ['assets/characters/NPC_1/normal_atk/01.png'] },
      hurt: { fps: 12, loop: false, frames: ['assets/characters/NPC_1/hurt/01.png'] },
      dodge: { fps: 14, loop: false, frames: ['assets/characters/NPC_1/dodge/01.png'] }
    },
    attacks: {
      normal: { name: 'Meteor Rush', multiplier: 1, ki_cost: 0 },
      super: { name: 'Energy Blast', multiplier: 1.6, ki_cost: 6 },
      ultra_super: { name: 'Self-Destruct Nova', multiplier: 2.4, ki_cost: 12 }
    }
  }
};

const ROSTER_TEMPLATES = {
  char_003: {
    id: 'char_003',
    dbId: 'char_003',
    name: 'Kriline',
    lv: 56,
    stars: 3,
    rpsType: 'scissors',
    maxHp: 1850,
    maxKi: 491,
    startKi: 491,
    atk: 760,
    attacks: {
      normal: { name: 'Meteor Rush', kiCost: 0, multiplier: 1.0, vfxType: 'punch' },
      super: { name: 'Kamehameha', kiCost: 350, multiplier: 2.5, vfxType: 'destructo_disc' },
      ultra: { name: 'Kamehameha', kiCost: 490, multiplier: 4.8, vfxType: 'scatter_blast', cutsceneMs: 2000 }
    }
  },
  krillin: {
    id: 'char_003',
    dbId: 'char_003',
    name: 'Kriline',
    lv: 56,
    stars: 3,
    rpsType: 'scissors',
    maxHp: 1850,
    maxKi: 491,
    startKi: 491,
    atk: 760,
    attacks: {
      normal: { name: 'Meteor Rush', kiCost: 0, multiplier: 1.0, vfxType: 'punch' },
      super: { name: 'Kamehameha', kiCost: 350, multiplier: 2.5, vfxType: 'destructo_disc' },
      ultra: { name: 'Kamehameha', kiCost: 490, multiplier: 4.8, vfxType: 'scatter_blast', cutsceneMs: 2000 }
    }
  },
  char_004: {
    id: 'char_004',
    dbId: 'char_004',
    name: 'Vegeta',
    lv: 50,
    stars: 3,
    rpsType: 'paper',
    maxHp: 1800,
    maxKi: 800,
    startKi: 600,
    atk: 800,
    attacks: {
      normal: { name: 'Meteor Rush', kiCost: 0, multiplier: 1.0, vfxType: 'punch' },
      super: { name: 'Burst Flash', kiCost: 350, multiplier: 2.5, vfxType: 'beam_blue' },
      ultra: { name: 'Garrick Gun', kiCost: 700, multiplier: 4.8, vfxType: 'spirit_bomb', cutsceneMs: 2000 }
    }
  },
  char4: {
    id: 'char_004',
    dbId: 'char_004',
    name: 'Vegeta',
    lv: 50,
    stars: 3,
    rpsType: 'paper',
    maxHp: 1800,
    maxKi: 800,
    startKi: 600,
    atk: 800,
    attacks: {
      normal: { name: 'Meteor Rush', kiCost: 0, multiplier: 1.0, vfxType: 'punch' },
      super: { name: 'Burst Flash', kiCost: 350, multiplier: 2.5, vfxType: 'beam_blue' },
      ultra: { name: 'Garrick Gun', kiCost: 700, multiplier: 4.8, vfxType: 'spirit_bomb', cutsceneMs: 2000 }
    }
  }
};

let CHARACTERS_DB = deepCloneData(EMBEDDED_CHARACTERS_DB);
// `let` ระดับบนสุดของสคริปต์ปกติ "ไม่ใช่" property ของ window ทำให้ battle_engine.js / special_skill_manager.js
// ที่อ่าน window.CHARACTERS_DB ได้ undefined เสมอ -> ผูก getter/setter ให้อ่านค่าล่าสุดได้ แม้ถูก assign ใหม่ตอนโหลด JSON
try {
  Object.defineProperty(window, 'CHARACTERS_DB', {
    configurable: true,
    get: () => CHARACTERS_DB,
    set: (v) => { CHARACTERS_DB = v; }
  });
} catch (_) {}
let configuredLineupIds = [...ROSTER_SYNC_CONFIG.defaultLineupIds];
let configuredEnemyIds = [...ROSTER_SYNC_CONFIG.defaultEnemyIds];
const animFrameCache = {};
const loadedSpriteImages = {};
let lastSyncSourceLabel = 'JSON Database (Single Source of Truth)';

function deepCloneData(obj) {
  if (typeof structuredClone === 'function') {
    return structuredClone(obj);
  }
  return JSON.parse(JSON.stringify(obj));
}

function normalizeActionMode(rawMode) {
  const m = String(rawMode || 'damage').trim().toLowerCase();
  if (['kaioken', 'counter', 'stun', 'poison', 'ki_drain'].includes(m)) return m;
  if (m.includes('miss') || m === 'enemy_miss') return 'enemy_miss';
  if (m.includes('guard') || m.includes('def') || m === 'guard_def') return 'guard_def';
  if (m.includes('heal') || m === 'heal_team') return 'heal_team';
  if (m.includes('buff') || m === 'buff_atk_team') return 'buff_atk_team';
  if (m.includes('taunt') || m === 'taunt_self') return 'taunt_self';
  return 'damage';
}

function normalizeActionTarget(rawTarget, mode, isUltra = false) {
  const t = String(rawTarget || '').trim().toLowerCase();
  if (t.includes('all_enemies') || t.includes('all enemies') || t === 'enemies') return 'all_enemies';
  if (t.includes('all_allies') || t.includes('all allies') || t === 'allies' || t === 'team') return 'all_allies';
  if (t.includes('self')) return 'self';
  if (t.includes('enemy')) return 'enemy';
  if (mode === 'enemy_miss') return 'all_enemies';
  if (mode === 'guard_def' || mode === 'heal_team' || mode === 'buff_atk_team') return 'all_allies';
  if (mode === 'taunt_self') return 'self';
  return isUltra ? 'enemy' : 'enemy';
}

function cloneActionEffectConfig(rawEff, src = {}, isUltra = false) {
  const baseObj = (rawEff && typeof rawEff === 'object') ? deepCloneData(rawEff) : {};
  const hasExplicitEff = Boolean(rawEff && typeof rawEff === 'object');
  const rawMode = baseObj.mode ?? baseObj.type ?? src.actionMode ?? src.mode ?? (hasExplicitEff ? 'damage' : null);
  if (!hasExplicitEff && !rawMode) return null;

  const mode = normalizeActionMode(rawMode);
  const rawVal = baseObj.value ?? baseObj.amount ?? src.actionValue ?? (mode === 'damage' && src.multiplier !== undefined ? Number(src.multiplier) * 100 : 0);
  const rawExtra = baseObj.extra_value ?? baseObj.extraValue ?? baseObj.secondaryValue ?? baseObj.pierce_pct ?? baseObj.piercePct ?? src.extraValue ?? 0;
  const turns = Math.max(1, Number(baseObj.turns ?? baseObj.duration_turns ?? baseObj.durationTurns ?? src.turns ?? (isUltra ? 3 : 2)));
  const target = normalizeActionTarget(baseObj.target ?? src.target, mode, isUltra);
  const note = String(baseObj.note ?? baseObj.customNote ?? baseObj.description ?? src.note ?? '').trim();

  return {
    ...baseObj,
    mode,
    value: Number(rawVal ?? 0),
    extra_value: Number(rawExtra ?? 0),
    extraValue: Number(rawExtra ?? 0),
    turns,
    target,
    note
  };
}

function normalizeSpecialSkillEntries(rawSkills) {
  if (!Array.isArray(rawSkills)) return [];
  return rawSkills
    .filter((sk) => sk && typeof sk === 'object')
    .map((sk) => {
      const cloned = deepCloneData(sk);
      const condCharName = String(
        cloned.target_char_name ??
        cloned.targetCharName ??
        cloned.ally_name ??
        cloned.allyName ??
        cloned.partner_name ??
        cloned.partnerName ??
        cloned.condition_value ??
        cloned.conditionValue ??
        ''
      ).trim();

      if (condCharName) {
        if (!cloned.target_char_name) cloned.target_char_name = condCharName;
        if (!cloned.targetCharName) cloned.targetCharName = condCharName;
        if (!cloned.ally_name) cloned.ally_name = condCharName;
      }
      return cloned;
    });
}

function isVegetaCharacter(character) {
  const cid = String(character?.dbId || character?.id || '').toLowerCase().trim();
  return cid === 'char_004' || cid === 'char4';
}

function shouldSkipPostBannerOnUltra(character, postCfg) {
  return Boolean(postCfg && isVegetaCharacter(character));
}

const TIER_TO_ANIM_KEY = {
  normal: 'normal_atk',
  super: 'super_atk',
  ultra: 'ultra_super'
};

const CHAR_ALIAS_TO_DB_ID = {
  char_001: 'char_001',
  goku: 'char_001',
  'son goku': 'char_001',
  char_002: 'char_002',
  piccolo: 'char_002',
  char_003: 'char_003',
  krillin: 'char_003',
  kriline: 'char_003',
  char4: 'char_004',
  char_004: 'char_004',
  npc_1: 'NPC_1',
  saibaman: 'NPC_1'
};

function sanitizeAssetUrl(url) {
  const s = String(url || '').trim();
  if (!s) return '';
  if (s.includes('battle_screen.html')) return '';
  return s;
}

function resolveDbEntry(rawOrId) {
  if (!CHARACTERS_DB || typeof CHARACTERS_DB !== 'object') return null;
  const candidates = typeof rawOrId === 'string'
    ? [rawOrId]
    : [rawOrId?.dbId, rawOrId?.charId, rawOrId?.id, rawOrId?.name];

  for (const cand of candidates) {
    if (!cand) continue;
    const rawStr = String(cand).trim();
    if (CHARACTERS_DB[rawStr]) return CHARACTERS_DB[rawStr];
    const lower = rawStr.toLowerCase();
    if (CHARACTERS_DB[lower]) return CHARACTERS_DB[lower];
    const mappedId = CHAR_ALIAS_TO_DB_ID[lower];
    if (mappedId && CHARACTERS_DB[mappedId]) return CHARACTERS_DB[mappedId];

    const byName = Object.values(CHARACTERS_DB).find((entry) => {
      const entryName = String(entry?.name || '').toLowerCase().trim();
      return entryName === lower || entryName.replace(/e$/, '') === lower.replace(/e$/, '');
    });
    if (byName) return byName;
  }
  return null;
}

const preloadedMediaSig = {};

// ภาพคัตซีน (มักเป็นไฟล์ใหญ่): โหลดผ่านตัวโหลดคัตซีนเพื่อใช้ไฟล์เดียวกันตอนเล่นจริง ไม่ดาวน์โหลดซ้ำ
function preloadCutsceneMedia(src) {
  const clean = sanitizeAssetUrl(src);
  if (!clean || /\.(mp4|webm|mov|m4v)(\?|$)/i.test(clean)) return;
  if (typeof window.prefetchCutsceneAnimation === 'function') return window.prefetchCutsceneAnimation(clean);
  const img = new Image();
  img.fetchPriority = 'low';
  img.src = clean;
}

// ตัวละครที่ตัวนี้แปลงร่าง/สลับตัวไปได้ ต้องโหลดภาพไว้ก่อน
function transformTargetsOf(dbChar) {
  const skills = [].concat(dbChar?.special_skills || dbChar?.special_skill || []);
  return skills.flatMap((sk) => [sk?.transform_to_id, sk?.transformToId, sk?.effect_type === 'tag_swap' ? sk?.ext?.to : ''])
    .map((id) => String(id || '').trim()).filter(Boolean);
}

function preloadCharacterMedia(dbChar) {
  if (!dbChar || !dbChar.id) return;
  const cid = dbChar.id;
  const anims = dbChar.animations || {};
  // โหลดแล้ว: ไม่สร้างภาพใหม่ทับ (ไม่งั้นท่าจะเด้งกลับเป็นท่ายืนระหว่างรอโหลดซ้ำ)
  const sig = JSON.stringify(Object.keys(anims).map((k) => [k, anims[k]?.frames || []]));
  if (preloadedMediaSig[cid] === sig && animFrameCache[cid]) return;
  preloadedMediaSig[cid] = sig;
  animFrameCache[cid] = {};

  Object.keys(anims).forEach((animKey) => {
    const frames = (anims[animKey]?.frames || []).filter(Boolean);
    animFrameCache[cid][animKey] = frames.map((src) => {
      const img = new Image();
      img.fetchPriority = 'high';
      img.onload = () => {
        if (animKey === 'idle' && !loadedSpriteImages[cid]) {
          loadedSpriteImages[cid] = img;
        }
      };
      img.src = src;
      return img;
    });
  });

  const portraitSrc = sanitizeAssetUrl(dbChar.sprites?.portrait);
  if (portraitSrc && !loadedSpriteImages[cid]) {
    const pImg = new Image();
    pImg.onload = () => {
      if (!loadedSpriteImages[cid]) loadedSpriteImages[cid] = pImg;
    };
    pImg.src = portraitSrc;
  }

  if (!animFrameCache[cid].idle || animFrameCache[cid].idle.length === 0) {
    const fallbackIdle = new Image();
    fallbackIdle.onload = () => {
      animFrameCache[cid].idle = [fallbackIdle];
      loadedSpriteImages[cid] = fallbackIdle;
    };
    fallbackIdle.src = `assets/characters/${cid}/idle/01.png`;
  }

  const ultraCut = dbChar.attacks?.ultra_super?.cutscene || {};
  const specialCut = dbChar.special_skill_cutscene || {};
  [
    // รูปแบนเนอร์ท่าใหญ่ใช้จริงเฉพาะเมื่อเลือกแหล่งรูปเป็นแกลเลอรี (แบบ portrait ไม่ใช้ จึงไม่ต้องโหลด)
    ...(ultraCut.image_source === 'ultra_banner_gallery' ? ultraCut.banner_images || [] : []),
    ...(ultraCut.post_banner?.enabled ? ultraCut.post_banner.images || [] : []),
    ...(specialCut.banner_images || []),
    ...(specialCut.post_banner?.images || []),
    ...[].concat(dbChar.special_skills || []).flatMap((sk) => [
      ...(sk?.cutscene?.custom_images || []),
      ...(sk?.cutscene?.banner_images || []),
      ...(sk?.cutscene?.post_banner?.images || [])
    ])
  ].filter(Boolean).filter((src, i, all) => all.indexOf(src) === i).forEach(preloadCutsceneMedia);

  transformTargetsOf(dbChar).forEach((id) => {
    const next = CHARACTERS_DB?.[id];
    if (next && next !== dbChar) preloadCharacterMedia(next);
  });
}

function extractCharacterMapFromJson(payload) {
  if (!payload || typeof payload !== 'object') return null;
  const candidateMap = payload.characters || payload.roster || payload.db || payload;
  if (candidateMap && typeof candidateMap === 'object' && !Array.isArray(candidateMap)) {
    const entries = Object.entries(candidateMap).filter(([, v]) => v && typeof v === 'object' && (v.name || v.base_stats || v.animations || v.attacks));
    if (entries.length > 0) {
      const out = {};
      entries.forEach(([k, v]) => {
        out[v.id || k] = deepCloneData({ id: v.id || k, ...v });
      });
      return out;
    }
  }
  if (Array.isArray(payload.characters)) {
    const out = {};
    payload.characters.forEach((v, idx) => {
      if (v && typeof v === 'object') {
        const key = v.id || `char_${idx + 1}`;
        out[key] = deepCloneData({ id: key, ...v });
      }
    });
    if (Object.keys(out).length > 0) return out;
  }
  return null;
}

function extractLineupIdsFromJson(payload) {
  if (!payload || typeof payload !== 'object') return null;
  const rawList = payload.lineupIds ?? payload.partyIds ?? payload.teamIds ?? payload.activeLineup ?? null;
  if (Array.isArray(rawList)) {
    const cleaned = rawList
      .filter((x) => x !== null && x !== undefined && String(x).trim() !== '')
      .map((x) => String(x).trim())
      .slice(0, ROSTER_SYNC_CONFIG.maxPartySize);
    if (cleaned.length > 0 || ROSTER_SYNC_CONFIG.allowEmptyLineup) {
      return cleaned;
    }
  }
  return null;
}

async function loadCharactersDatabase() {
  const dbPaths = ['./characters_db.json', 'characters_db.json'];
  let loadedAny = false;
  for (const path of dbPaths) {
    try {
      const res = await fetch(path, { cache: 'no-store' });
      if (res.ok) {
        const json = await res.json();
        const parsedMap = extractCharacterMapFromJson(json);
        if (parsedMap) {
          CHARACTERS_DB = parsedMap;
          const jsonLineup = extractLineupIdsFromJson(json);
          if (jsonLineup) {
            configuredLineupIds = jsonLineup;
          }
          lastSyncSourceLabel = `JSON (${path})`;
          loadedAny = true;
          break;
        }
      }
    } catch (_) {}
  }

  if (!loadedAny) {
    CHARACTERS_DB = deepCloneData(EMBEDDED_CHARACTERS_DB);
    configuredLineupIds = [...ROSTER_SYNC_CONFIG.defaultLineupIds];
    lastSyncSourceLabel = 'Embedded JSON DB';
  }

  // ไม่โหลดภาพทุกตัวในเกมล่วงหน้า (ไฟล์รวมหลายร้อย MB): โหลดเฉพาะตัวที่อยู่ในสนามตอนสร้างทีม/ศัตรู
}

async function reloadRosterFromJson() {
  await loadCharactersDatabase();
  syncTeamFromStorage(ROSTER_SYNC_CONFIG.syncFromStorageOnStart);
}

function hasUsableFrames(char, animKey) {
  const cid = char?.dbId || char?.id;
  const frames = animFrameCache[cid]?.[animKey];
  return Array.isArray(frames) && frames.some((img) => img && img.complete && img.naturalWidth > 0);
}

function resolveFallbackAnimKey(char, requestedKey) {
  if (hasUsableFrames(char, requestedKey)) return requestedKey;
  if (requestedKey === 'ultra_super' || requestedKey === 'super_atk') {
    if (hasUsableFrames(char, 'normal_atk')) return 'normal_atk';
  }
  if (requestedKey === 'guard' && hasUsableFrames(char, 'idle')) return 'idle';
  return 'idle';
}

function setCharacterAnim(char, animKey, lockDurationMs = 0) {
  if (!char) return 0;
  const cid = char.dbId || char.id;
  const resolvedKey = resolveFallbackAnimKey(char, animKey);
  const frames = animFrameCache[cid]?.[resolvedKey];
  const animCfg = CHARACTERS_DB[cid]?.animations?.[resolvedKey];

  if (frames && frames.length > 0) {
    const fps = animCfg?.fps || 10;
    const naturalMs = Math.ceil((frames.length / fps) * 1000);
    const effectiveMs = lockDurationMs > 0 ? Math.max(lockDurationMs, naturalMs) : (animCfg?.loop ? 0 : naturalMs);

    char.animState = resolvedKey;
    char.animStartTime = performance.now();
    char.animLockUntil = effectiveMs > 0 ? performance.now() + effectiveMs : 0;
    return effectiveMs;
  }

  char.animState = 'idle';
  char.animStartTime = performance.now();
  char.animLockUntil = 0;
  return 0;
}

const trimmedBoundsCache = new WeakMap();

function getTrimmedBounds(img) {
  if (!img || !img.complete || !img.naturalWidth || !img.naturalHeight) return null;
  if (trimmedBoundsCache.has(img)) return trimmedBoundsCache.get(img);

  try {
    const w = img.naturalWidth;
    const h = img.naturalHeight;
    const off = document.createElement('canvas');
    off.width = w;
    off.height = h;
    const octx = off.getContext('2d');
    octx.drawImage(img, 0, 0);
    const data = octx.getImageData(0, 0, w, h).data;

    let minX = w, minY = h, maxX = -1, maxY = -1;
    for (let py = 0; py < h; py++) {
      const rowOffset = py * w * 4;
      for (let px = 0; px < w; px++) {
        const alpha = data[rowOffset + px * 4 + 3];
        if (alpha > 10) {
          if (px < minX) minX = px;
          if (px > maxX) maxX = px;
          if (py < minY) minY = py;
          if (py > maxY) maxY = py;
        }
      }
    }

    const bounds = maxX >= minX && maxY >= minY
      ? { sx: minX, sy: minY, sw: maxX - minX + 1, sh: maxY - minY + 1 }
      : { sx: 0, sy: 0, sw: w, sh: h };

    trimmedBoundsCache.set(img, bounds);
    return bounds;
  } catch (e) {
    const fallback = { sx: 0, sy: 0, sw: img.naturalWidth, sh: img.naturalHeight };
    trimmedBoundsCache.set(img, fallback);
    return fallback;
  }
}

function getActiveFrameImage(char, now = performance.now()) {
  const cid = char.dbId || char.id;
  const dbChar = CHARACTERS_DB[cid];
  let state = char.animState || 'idle';

  if (state !== 'idle' && char.animLockUntil > 0 && now >= char.animLockUntil) {
    state = 'idle';
    char.animState = 'idle';
    char.animLockUntil = 0;
  }

  const animCfg = dbChar?.animations?.[state];
  const frames = animFrameCache[cid]?.[state];

  if (frames && frames.length > 0) {
    const fps = animCfg?.fps || 8;
    const elapsedSec = Math.max(0, (now - (char.animStartTime || now)) / 1000);
    const rawIdx = Math.floor(elapsedSec * fps);
    const isLoop = animCfg?.loop ?? (state === 'idle' || state === 'guard');
    const frameIdx = isLoop
      ? rawIdx % frames.length
      : Math.min(frames.length - 1, rawIdx);

    const ready = (img) => img && img.complete && img.naturalWidth > 0;
    if (ready(frames[frameIdx])) return frames[frameIdx];
    // ภาพนี้ยังโหลดไม่เสร็จ: ค้างภาพก่อนหน้าของท่าเดิมไว้ ไม่เด้งกลับเป็นท่ายืน
    for (let i = frameIdx - 1; i >= 0; i--) if (ready(frames[i])) return frames[i];
    const anyReady = frames.find(ready);
    if (anyReady) return anyReady;
  }

  const idleFrames = animFrameCache[cid]?.idle;
  if (idleFrames && idleFrames.length > 0) {
    const idleCfg = dbChar?.animations?.idle;
    const idleFps = idleCfg?.fps || 8;
    const idleIdx = Math.floor((now / 1000) * idleFps) % idleFrames.length;
    const idleImg = idleFrames[idleIdx] || idleFrames[0];
    if (idleImg && idleImg.complete && idleImg.naturalWidth > 0) {
      return idleImg;
    }
  }

  return loadedSpriteImages[cid] || loadedSpriteImages[char.id] || null;
}

function mergeAttackSource(primarySrc, secondarySrc) {
  const a = (primarySrc && typeof primarySrc === 'object') ? primarySrc : {};
  const b = (secondarySrc && typeof secondarySrc === 'object') ? secondarySrc : {};
  const mergedEff = (a.action_effect || a.actionEffect || b.action_effect || b.actionEffect)
    ? {
        ...(b.action_effect || b.actionEffect || {}),
        ...(a.action_effect || a.actionEffect || {}),
        // สกิลใหม่ใน characters_db ต้องไม่ถูกข้อมูลทีมเก่าที่เซฟไว้ทับ
        ...(['kaioken', 'counter', 'stun', 'poison', 'ki_drain'].includes((b.action_effect || b.actionEffect)?.mode)
          ? (b.action_effect || b.actionEffect) : {})
      }
    : null;

  return {
    ...b,
    ...a,
    name: String(a.name || b.name || '').trim(),
    kiCost: a.kiCost ?? a.ki_cost ?? b.kiCost ?? b.ki_cost,
    multiplier: a.multiplier ?? b.multiplier,
    vfxType: a.vfxType || b.vfxType,
    action_effect: mergedEff,
    actionEffect: mergedEff ? deepCloneData(mergedEff) : null,
    cutscene: a.cutscene || b.cutscene || null,
    cutsceneMs: a.cutsceneMs ?? b.cutsceneMs
  };
}

function normalizeAttacksFromDb(dbEntry, rawAttacks, maxKi) {
  const dbAtk = dbEntry?.attacks || {};
  const normalSrc = mergeAttackSource(rawAttacks?.normal, dbAtk.normal);
  const superSrc = mergeAttackSource(rawAttacks?.super || rawAttacks?.super_atk, dbAtk.super || dbAtk.super_atk);
  const ultraSrc = mergeAttackSource(
    rawAttacks?.ultra || rawAttacks?.ultra_super,
    dbAtk.ultra_super || dbAtk.ultra
  );

  const resolveKiCost = (val, defaultRatio) => {
    if (val === undefined || val === null) return Math.round(maxKi * defaultRatio);
    const num = Number(val);
    if (num <= 0) return 0;
    if (num <= 24 && maxKi >= 100) return Math.min(maxKi, Math.round((num / 12) * (maxKi * 0.9)));
    return num;
  };

  const buildAttackObj = (src, fallbackName, defaultRatio, defaultMult, defaultVfx, isUltra = false) => {
    const actionEff = cloneActionEffectConfig(src.action_effect ?? src.actionEffect, src, isUltra);
    const hasNonDamageEffect = Boolean(actionEff && actionEff.mode && actionEff.mode !== 'damage');

    let resolvedMult = Number(src.multiplier ?? defaultMult);
    if (hasNonDamageEffect) {
      resolvedMult = 0;
    } else if (actionEff && actionEff.mode === 'damage' && Number(actionEff.value) > 0) {
      resolvedMult = Number(actionEff.value) >= 10 ? Number(actionEff.value) / 100 : Number(actionEff.value);
    }

    const obj = {
      name: String(src.name || '').trim() || fallbackName,
      kiCost: resolveKiCost(src.kiCost ?? src.ki_cost, defaultRatio),
      multiplier: Math.max(0, resolvedMult),
      vfxType: src.vfxType || defaultVfx,
      action_effect: actionEff,
      actionEffect: actionEff ? deepCloneData(actionEff) : null
    };
    if (isUltra) {
      obj.cutsceneMs = Number(src.cutscene?.duration_ms ?? src.cutsceneMs ?? 2000);
      obj.cutscene = src.cutscene ? deepCloneData(src.cutscene) : null;
    }
    return obj;
  };

  const isPiccolo = dbEntry?.id === 'char_002';
  const isNpc = String(dbEntry?.id || '').toUpperCase().startsWith('NPC');
  return {
    normal: buildAttackObj(normalSrc, 'Meteor Rush', 0, 1.0, 'punch', false),
    super: buildAttackObj(
      superSrc,
      isNpc ? 'Energy Blast' : 'Super Attack',
      0.45,
      2.5,
      isPiccolo ? 'beam_green' : isNpc ? 'nova_green' : 'beam_blue',
      false
    ),
    ultra: buildAttackObj(
      ultraSrc,
      isNpc ? 'Self-Destruct Nova' : 'Ultra Super Attack',
      0.9,
      4.8,
      isPiccolo ? 'nova_green' : isNpc ? 'scatter_blast' : 'spirit_bomb',
      true
    )
  };
}

function getPartyFormationPosition(slotIndex, totalCount) {
  const safeCount = Math.max(1, Math.min(ROSTER_SYNC_CONFIG.maxPartySize, totalCount || 1));
  if (safeCount === 1) {
    return { x: 0.22, y: 0.74, bobOffset: 0 };
  }
  if (safeCount === 2) {
    const twoSlotLayouts = [
      { x: 0.26, y: 0.65, bobOffset: 0 },
      { x: 0.12, y: 0.78, bobOffset: 1.8 }
    ];
    return twoSlotLayouts[slotIndex] || twoSlotLayouts[0];
  }
  const threeSlotLayouts = [
    { x: 0.24, y: 0.64, bobOffset: 0 },
    { x: 0.09, y: 0.76, bobOffset: 1.8 },
    { x: 0.30, y: 0.87, bobOffset: 3.5 }
  ];
  return threeSlotLayouts[slotIndex] || threeSlotLayouts[0];
}

function applyPartyFormationLayout(partyList) {
  if (!Array.isArray(partyList)) return;
  const total = partyList.length;
  partyList.forEach((member, idx) => {
    const posCfg = getPartyFormationPosition(idx, total);
    member.bobOffset = posCfg.bobOffset;
    member.homePos = { x: posCfg.x, y: posCfg.y };
    if (typeof battleState === 'undefined' || (!battleState.isAnimating && !battleState.busy)) {
      member.pos = { x: posCfg.x, y: posCfg.y };
    }
  });
}

function instantiateBattleCharacterFromJson(rawOrId, slotIndex, totalCount = 3) {
  const posCfg = getPartyFormationPosition(slotIndex, totalCount);

  const raw = typeof rawOrId === 'string' ? { id: rawOrId } : (rawOrId || {});
  const dbEntry = resolveDbEntry(raw);
  const rawId = raw.id || raw.charId || `slot_${slotIndex + 1}`;
  const idKey = dbEntry?.id || rawId;
  const baseTpl = ROSTER_TEMPLATES[idKey] || ROSTER_TEMPLATES[String(rawId).toLowerCase()] || null;

  if (dbEntry) {
    preloadCharacterMedia(dbEntry);
  }

  const rpsType = normalizeRpsType(
    dbEntry?.rps_type || raw.rpsType || raw.rps_type || raw.element || raw.type || baseTpl?.rpsType,
    slotIndex
  );
  const rarity = dbEntry?.rarity || raw.rarity || (rpsType === 'rock' ? 'ค้อน' : rpsType === 'scissors' ? 'กรรไกร' : 'กระดาษ');
  const lv = Number(raw.lv ?? raw.level ?? baseTpl?.lv ?? (dbEntry?.id === 'char_001' ? 81 : dbEntry?.id === 'char_002' ? 78 : 60));
  const stars = Number(raw.stars ?? raw.star ?? baseTpl?.stars ?? (dbEntry?.rarity === 'Epic' ? 5 : 4));
  const starScale = 1 + Math.max(0, stars - 1) * 0.08;
  const lvScale = 0.85 + lv * 0.004;

  const dbHp = dbEntry?.base_stats?.hp;
  const dbAtk = dbEntry?.base_stats?.atk;
  const dbDef = dbEntry?.base_stats?.def ?? 1200;

  const maxHp = Number(
    dbHp !== undefined && dbHp !== null
      ? Math.round(Number(dbHp) * starScale * lvScale)
      : (raw.maxHp ?? raw.max_hp ?? raw.hp ?? Math.round((baseTpl?.maxHp || 2400) * starScale * lvScale))
  );
  const hp = maxHp;
  const maxKi = Number(raw.maxKi ?? raw.max_ki ?? baseTpl?.maxKi ?? (dbEntry?.id === 'char_002' ? 932 : 834));
  const ki = Math.min(maxKi, Number(raw.startKi ?? baseTpl?.startKi ?? Math.round(maxKi * 0.85)));
  const atk = Number(
    dbAtk !== undefined && dbAtk !== null
      ? Math.round(Number(dbAtk) * 0.42 * starScale * lvScale)
      : (raw.atk ?? baseTpl?.atk ?? 980)
  );

  const portrait = dbEntry?.sprites?.portrait || raw.customPortrait || raw.portrait || raw.icon || null;
  const dbIdleFirstFrame = dbEntry?.animations?.idle?.frames?.[0] || null;
  const explicitIdle = dbIdleFirstFrame || raw.idle || raw.sprites?.idle || raw.customSprite || raw.sprite || null;

  if (explicitIdle && !animFrameCache[idKey]?.idle?.length) {
    const img = new Image();
    img.onload = () => {
      loadedSpriteImages[idKey] = img;
      if (!animFrameCache[idKey]) animFrameCache[idKey] = {};
      animFrameCache[idKey].idle = [img];
    };
    img.src = explicitIdle;
  }

  const attacks = normalizeAttacksFromDb(dbEntry, raw.attacks || baseTpl?.attacks, maxKi);
  const charScale = Number(raw.scale ?? dbEntry?.scale ?? 0.275);
  const rawSkillsList = Array.isArray(dbEntry?.special_skills) && dbEntry.special_skills.length
    ? dbEntry.special_skills
    : (Array.isArray(raw.special_skills) ? raw.special_skills : []);
  const specialSkills = normalizeSpecialSkillEntries(rawSkillsList);
  const specialSkillCutscene = dbEntry?.special_skill_cutscene
    ? deepCloneData(dbEntry.special_skill_cutscene)
    : (raw.special_skill_cutscene ? deepCloneData(raw.special_skill_cutscene) : null);

  const unit = {
    id: idKey,
    dbId: dbEntry?.id || idKey,
    name: dbEntry?.name || raw.name || baseTpl?.name || `Fighter ${slotIndex + 1}`,
    title: dbEntry?.title || raw.title || '',
    lv,
    stars,
    rpsType,
    rarity,
    hp,
    maxHp,
    ki,
    maxKi,
    atk,
    def: Number(dbDef ?? raw.def ?? 1200),
    critRatePct: Number(dbEntry?.base_stats?.crit_rate_pct ?? raw.critRatePct ?? 12),
    critDmgMult: Number(dbEntry?.base_stats?.crit_dmg_mult ?? raw.critDmgMult ?? 1.45),
    statusCfg: dbEntry?.status ? deepCloneData(dbEntry.status) : null,
    special_skills: specialSkills,
    special_skill_cutscene: specialSkillCutscene,
    actedThisTurn: false,
    customPortrait: portrait,
    idleSprite: explicitIdle,
    customSprite: explicitIdle,
    animState: 'idle',
    animStartTime: performance.now(),
    animLockUntil: 0,
    attacks,
    pos: { x: posCfg.x, y: posCfg.y },
    homePos: { x: posCfg.x, y: posCfg.y },
    bobOffset: posCfg.bobOffset,
    scale: charScale
  };

  return typeof attachSpecialSkillState === 'function' ? attachSpecialSkillState(unit, dbEntry) : unit;
}

function pickFallbackEnemyFromDb(slotIndex = 0) {
  const allEntries = Object.values(CHARACTERS_DB || {}).filter((entry) => entry && typeof entry === 'object');
  const nonNpcEntries = allEntries.filter((entry) => {
    const eid = String(entry.id || '').toUpperCase();
    return eid !== 'NPC_1' && !eid.startsWith('NPC_');
  });
  const pool = nonNpcEntries.length > 0 ? nonNpcEntries : allEntries;
  if (!pool.length) {
    return {
      id: `custom_enemy_${slotIndex + 1}`,
      name: `Enemy ${slotIndex + 1}`,
      rps_type: RPS_LIST[slotIndex % RPS_LIST.length],
      base_stats: { hp: 1200, atk: 1000, def: 1000 }
    };
  }
  return pool[(slotIndex + Math.floor(Math.random() * pool.length)) % pool.length];
}

function ensureEnemyVisualFallback(enemyUnit, dbEntry, raw = {}) {
  const cid = String(enemyUnit?.dbId || dbEntry?.id || raw?.dbId || raw?.id || 'NPC_1').trim();
  const idleFirst = sanitizeAssetUrl(dbEntry?.animations?.idle?.frames?.[0]);
  const portraitCandidate = [
    raw?.customPortrait,
    raw?.portrait,
    raw?.sprites?.portrait,
    dbEntry?.sprites?.portrait,
    idleFirst,
    `assets/characters/${cid}/portrait.png`,
    `assets/characters/${cid}/idle/01.png`,
    typeof generatePortraitSvg === 'function' ? generatePortraitSvg(cid) : ''
  ]
    .map(sanitizeAssetUrl)
    .find(Boolean) || '';

  const idleCandidate = [
    raw?.idleSprite,
    raw?.customSprite,
    idleFirst,
    portraitCandidate
  ]
    .map(sanitizeAssetUrl)
    .find(Boolean) || '';

  enemyUnit.customPortrait = sanitizeAssetUrl(enemyUnit.customPortrait) || portraitCandidate;
  enemyUnit.portrait = sanitizeAssetUrl(enemyUnit.portrait) || portraitCandidate;
  enemyUnit.idleSprite = sanitizeAssetUrl(enemyUnit.idleSprite) || idleCandidate;
  enemyUnit.customSprite = sanitizeAssetUrl(enemyUnit.customSprite) || idleCandidate;
  return enemyUnit;
}

function collectEnemyBannerImages(enemyUnit, dbEntry, raw = {}) {
  const fallback = ensureEnemyVisualFallback(enemyUnit, dbEntry, raw).customPortrait;
  const list = [
    ...(Array.isArray(raw?.banner_images) ? raw.banner_images : []),
    ...(Array.isArray(dbEntry?.special_skill_cutscene?.banner_images) ? dbEntry.special_skill_cutscene.banner_images : []),
    ...(Array.isArray(dbEntry?.attacks?.ultra_super?.cutscene?.banner_images) ? dbEntry.attacks.ultra_super.cutscene.banner_images : []),
    enemyUnit.customPortrait,
    enemyUnit.portrait,
    enemyUnit.idleSprite,
    fallback
  ]
    .map(sanitizeAssetUrl)
    .filter(Boolean);

  return list.length ? [...new Set(list)] : (fallback ? [fallback] : []);
}

function instantiateEnemyFromDb(rawOrId, slotIndex, totalCount = 3) {
  const specs = [
    { x: 0.76, y: 0.62, bobOffset: 0.4, scale: 0.42, labelSuffix: 'A' },
    { x: 0.90, y: 0.76, bobOffset: 1.9, scale: 0.42, labelSuffix: 'B' },
    { x: 0.62, y: 0.82, bobOffset: 3.1, scale: 0.42, labelSuffix: 'C' }
  ];
  const layout = specs[slotIndex % specs.length];

  const raw = typeof rawOrId === 'string' ? { id: rawOrId } : (rawOrId || {});
  const matchedDb = resolveDbEntry(raw);
  const isExplicitNpc = String(raw.id || raw.dbId || raw.templateId || '').toUpperCase().startsWith('NPC');
  const dbEntry = matchedDb || (isExplicitNpc ? (CHARACTERS_DB.NPC_1 || pickFallbackEnemyFromDb(slotIndex)) : pickFallbackEnemyFromDb(slotIndex));
  if (dbEntry && dbEntry.id) preloadCharacterMedia(dbEntry);

  const dbId = raw.dbId || raw.templateId || raw.id || dbEntry?.id || `enemy_${slotIndex + 1}`;
  const rpsType = normalizeRpsType(raw.rpsType || raw.rps_type || dbEntry?.rps_type, slotIndex);
  const rpsCfg = RPS_TYPES[rpsType] || RPS_TYPES.rock;

  const hasPrecomputedStats = raw.hp !== undefined || raw.maxHp !== undefined || raw.atk !== undefined;
  const baseHp = Number(raw.maxHp ?? raw.max_hp ?? raw.hp ?? dbEntry?.base_stats?.hp ?? 1200);
  const maxHp = Math.max(80, Math.round(hasPrecomputedStats ? baseHp : baseHp * 2.2));
  const baseAtk = Number(raw.atk ?? dbEntry?.base_stats?.atk ?? 1000);
  const atk = Math.max(30, Math.round(hasPrecomputedStats ? baseAtk : baseAtk * 0.24));
  const maxKi = Number(raw.maxKi ?? raw.max_ki ?? 600);
  const ki = Math.min(maxKi, Number(raw.startKi ?? Math.round(maxKi * 0.35)));

  const baseName = String(raw.name || dbEntry?.name || `Enemy ${slotIndex + 1}`).trim();
  const suffix = totalCount > 1 ? ` ${layout.labelSuffix}` : '';
  const rawSkillsList = Array.isArray(dbEntry?.special_skills) && dbEntry.special_skills.length
    ? dbEntry.special_skills
    : (Array.isArray(raw.special_skills) ? raw.special_skills : []);
  const specialSkills = normalizeSpecialSkillEntries(rawSkillsList);
  const specialSkillCutscene = dbEntry?.special_skill_cutscene
    ? deepCloneData(dbEntry.special_skill_cutscene)
    : (raw.special_skill_cutscene ? deepCloneData(raw.special_skill_cutscene) : null);

  const enemyUnit = {
    id: `${dbId}_${slotIndex + 1}`,
    dbId,
    name: `${baseName}${suffix} [${rpsCfg.short}]`,
    baseName,
    lv: Number(raw.lv ?? raw.level ?? 1),
    rpsType,
    hp: maxHp,
    maxHp,
    ki,
    maxKi,
    atk,
    def: Number(raw.def ?? dbEntry?.base_stats?.def ?? 1000),
    critRatePct: Number(dbEntry?.base_stats?.crit_rate_pct ?? 8),
    critDmgMult: Number(dbEntry?.base_stats?.crit_dmg_mult ?? 1.35),
    statusCfg: dbEntry?.status ? deepCloneData(dbEntry.status) : null,
    special_skills: specialSkills,
    special_skill_cutscene: specialSkillCutscene,
    attacks: normalizeAttacksFromDb(dbEntry, raw.attacks, maxKi),
    animState: 'idle',
    animStartTime: performance.now(),
    animLockUntil: 0,
    flashTimer: 0,
    pos: { x: layout.x, y: layout.y },
    homePos: { x: layout.x, y: layout.y },
    bobOffset: layout.bobOffset,
    scale: Number(raw.scale ?? dbEntry?.scale ?? layout.scale)
  };

  ensureEnemyVisualFallback(enemyUnit, dbEntry, raw);
  enemyUnit.bannerImages = collectEnemyBannerImages(enemyUnit, dbEntry, raw);

  return typeof attachSpecialSkillState === 'function' ? attachSpecialSkillState(enemyUnit, dbEntry) : enemyUnit;
}

function createInitialEnemies(enemyIds = configuredEnemyIds) {
  const list = Array.isArray(enemyIds) && enemyIds.length > 0
    ? enemyIds.slice(0, ROSTER_SYNC_CONFIG.maxPartySize)
    : [0, 1, 2].map((idx) => pickFallbackEnemyFromDb(idx));
  return list.map((item, idx) => instantiateEnemyFromDb(item, idx, list.length));
}

function buildPartyFromArrangedList(list) {
  const normalized = Array.isArray(list)
    ? list
        .filter((item) => item !== null && item !== undefined && item !== false && String(item).trim() !== '')
        .slice(0, ROSTER_SYNC_CONFIG.maxPartySize)
    : [];
  const total = normalized.length;
  const party = normalized.map((rawOrId, idx) => instantiateBattleCharacterFromJson(rawOrId, idx, total));
  applyPartyFormationLayout(party);
  return party;
}

function createInitialPartyFromJson() {
  const lineupIds = Array.isArray(configuredLineupIds)
    ? configuredLineupIds.slice(0, ROSTER_SYNC_CONFIG.maxPartySize)
    : ROSTER_SYNC_CONFIG.defaultLineupIds.slice(0, ROSTER_SYNC_CONFIG.maxPartySize);
  return buildPartyFromArrangedList(lineupIds);
}

function readTeamFromUrlQuery() {
  try {
    const params = new URLSearchParams(window.location.search || '');
    const rawTeam = params.get('team') || params.get('lineup') || params.get('party');
    if (!rawTeam) return null;
    const parsed = rawTeam
      .split(',')
      .map((s) => s.trim())
      .filter(Boolean)
      .slice(0, ROSTER_SYNC_CONFIG.maxPartySize);
    if (parsed.length > 0) {
      return { team: parsed, source: 'URL Query (?team)' };
    }
  } catch (_) {}
  return null;
}

function extractTeamArrayFromPayload(parsed) {
  if (!parsed) return null;
  if (Array.isArray(parsed)) {
    return parsed
      .filter((item) => item !== null && item !== undefined && item !== false && String(item).trim() !== '')
      .slice(0, ROSTER_SYNC_CONFIG.maxPartySize);
  }
  if (typeof parsed === 'object') {
    for (const k of ['arrangedTeam', 'team', 'party', 'slots', 'partySlots', 'selectedTeam', 'activeTeam', 'lineup', 'lineupIds']) {
      if (Array.isArray(parsed[k])) {
        return parsed[k]
          .filter((item) => item !== null && item !== undefined && item !== false && String(item).trim() !== '')
          .slice(0, ROSTER_SYNC_CONFIG.maxPartySize);
      }
    }
  }
  return null;
}

function readTeamFromStorage() {
  for (const key of ROSTER_SYNC_CONFIG.storageKeys) {
    try {
      const rawStr = localStorage.getItem(key);
      if (!rawStr) continue;
      const arr = extractTeamArrayFromPayload(JSON.parse(rawStr));
      if (Array.isArray(arr) && arr.length > 0) {
        return { team: arr, source: `localStorage (${key})` };
      }
    } catch (_) {}
  }
  return null;
}

function setArrangedTeam(teamItems, sourceLabel = 'Custom Arranged Team') {
  const nextParty = buildPartyFromArrangedList(teamItems);
  if (nextParty.length === 0 && !ROSTER_SYNC_CONFIG.allowEmptyLineup) return;
  battleState.party = nextParty;
  battleState.selectedSlotIndex = 0;
  lastSyncSourceLabel = sourceLabel;
  if (typeof renderPartyHUD === 'function') renderPartyHUD();
}

function syncTeamFromStorage(allowStorageOverride = ROSTER_SYNC_CONFIG.syncFromStorageOnStart) {
  const urlTeam = readTeamFromUrlQuery();
  if (urlTeam) {
    setArrangedTeam(urlTeam.team, urlTeam.source);
    return;
  }

  if (allowStorageOverride) {
    const found = readTeamFromStorage();
    if (found && Array.isArray(found.team) && found.team.length > 0) {
      setArrangedTeam(found.team, found.source);
      return;
    }
  }

  battleState.party = createInitialPartyFromJson();
  battleState.selectedSlotIndex = 0;
  if (typeof renderPartyHUD === 'function') renderPartyHUD();
}

function generatePortraitSvg(charId) {
  const themes = {
    char_001: { bg: '#1d4ed8', skin: '#fed7aa', hair: '#0f172a', accent: '#f97316' },
    goku: { bg: '#1d4ed8', skin: '#fed7aa', hair: '#0f172a', accent: '#f97316' },
    char_002: { bg: '#0f766e', skin: '#4ade80', hair: '#166534', accent: '#a855f7' },
    piccolo: { bg: '#0f766e', skin: '#4ade80', hair: '#166534', accent: '#a855f7' },
    char_003: { bg: '#1e40af', skin: '#fed7aa', hair: '#fed7aa', accent: '#fb923c' },
    krillin: { bg: '#1e40af', skin: '#fed7aa', hair: '#fed7aa', accent: '#fb923c' },
    char_004: { bg: '#1e3a8a', skin: '#fed7aa', hair: '#1e293b', accent: '#38bdf8' },
    char4: { bg: '#1e3a8a', skin: '#fed7aa', hair: '#1e293b', accent: '#38bdf8' },
    NPC_1: { bg: '#365314', skin: '#a3e635', hair: '#4d7c0f', accent: '#65a30d' }
  };
  const t = themes[charId] || themes.char_001;
  const svg = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 80 80">
    <rect width="80" height="80" fill="${t.bg}"/>
    <circle cx="40" cy="46" r="20" fill="${t.skin}"/>
    <path d="M22 36 L16 20 L31 28 L40 12 L49 28 L64 20 L58 36 Z" fill="${t.hair}"/>
    <rect x="28" y="42" width="6" height="4" fill="#0f172a"/>
    <rect x="46" y="42" width="6" height="4" fill="#0f172a"/>
    <path d="M22 78 Q40 58 58 78 Z" fill="${t.accent}"/>
  </svg>`;
  return `data:image/svg+xml;utf8,${encodeURIComponent(svg)}`;
}

// โหลดสกิลเสริมให้เอง ไม่ต้องแก้ HTML หน้าเล่น
if (!window.SkillAddon && !document.querySelector('script[src^="skill_addon.js"]')) {
  const addonScript = document.createElement('script');
  addonScript.src = 'skill_addon.js?v=4';
  document.head.appendChild(addonScript);
}
