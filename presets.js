const RARITY_CONFIG = {
  Normal: {
    label: 'Normal',
    hex: '#94a3b8',
    badgeBg: 'bg-slate-600 text-white',
    borderClass: 'border-slate-500',
    bannerBg: 'bg-slate-800/70 border-slate-600',
    cutsceneBarBg: 'bg-gradient-to-r from-slate-900/95 via-slate-700/90 to-slate-900/95 border-slate-400',
    textClass: 'text-slate-200',
    desc: 'ระดับทั่วไป • กรอบสีเทา • เรทกาชาพื้นฐาน 55%'
  },
  Rare: {
    label: 'Rare',
    hex: '#38bdf8',
    badgeBg: 'bg-sky-600 text-white',
    borderClass: 'border-sky-400',
    bannerBg: 'bg-sky-950/60 border-sky-500/70',
    cutsceneBarBg: 'bg-gradient-to-r from-slate-950/95 via-sky-900/90 to-slate-950/95 border-sky-400',
    textClass: 'text-sky-300',
    desc: 'ระดับหายาก • กรอบสีฟ้า • เรทกาชาพื้นฐาน 30%'
  },
  Epic: {
    label: 'Epic',
    hex: '#a855f7',
    badgeBg: 'bg-purple-600 text-white',
    borderClass: 'border-purple-400',
    bannerBg: 'bg-purple-950/60 border-purple-500/70',
    cutsceneBarBg: 'bg-gradient-to-r from-slate-950/95 via-purple-900/90 to-slate-950/95 border-purple-400',
    textClass: 'text-purple-300',
    desc: 'ระดับมหากาพย์ • กรอบสีม่วง • เรทกาชาพื้นฐาน 12%'
  },
  Legendary: {
    label: 'Legendary',
    hex: '#f59e0b',
    badgeBg: 'bg-amber-500 text-slate-950',
    borderClass: 'border-amber-400',
    bannerBg: 'bg-amber-950/50 border-amber-500/70',
    cutsceneBarBg: 'bg-gradient-to-r from-slate-950/95 via-amber-900/90 to-slate-950/95 border-amber-400',
    textClass: 'text-amber-300',
    desc: 'ระดับตำนาน • กรอบสีทอง • เรทกาชาพื้นฐาน 3%'
  }
};

const VALID_TRIGGERS = [
  'on_ally_name_in_team', 'on_ally_name_ko',
  'on_enemy_count_1', 'on_enemy_count_2', 'on_enemy_count_3', 'on_enemy_tag', 'on_ally_tag', 'on_last_ally_alive',
  'on_super_attack', 'on_first_attacker', 'on_last_attacker',
  'on_attack', 'on_hit', 'on_dodge', 'on_turn_start',
  'on_low_hp', 'on_ko', 'none'
];

const NAMED_ALLY_TRIGGERS = ['on_ally_name_in_team', 'on_ally_name_ko'];

const VALID_EFFECT_TYPES = [
  'buff_stats', 'dodge_rate_boost', 'enemy_hp_pct_dmg', 'transform_character',
  'ki_and_crit', 'counter_ki', 'evade_boost', 'regen_ki_hp',
  'move_effect', 'name_bonus', 'lifesteal', 'tag_swap'
];

const VALID_ULTRA_BANNER_SOURCES = ['ultra_banner_gallery', 'last_frame', 'portrait'];
const VALID_SPECIAL_BANNER_SOURCES = ['special_custom', 'portrait'];
const VALID_POST_SOURCES = ['none', 'inherit_global', 'post_gallery', 'anim_super_atk', 'anim_normal_atk'];

const BASE_SKILL_PRESET = {
  type: 'passive',
  target_char_name: '',
  effect_type: 'buff_stats',
  delay_turns: 0,
  effect_duration_turns: 0,
  hp_threshold_pct: 0,
  heal_hp_pct: 0,
  value_pct: 0,
  enemy_hp_dmg_pct: 0,
  enemy_target: 'single_enemy',
  transform_to_id: '',
  crit_bonus_pct: 0,
  crit_dmg_bonus: 0,
  ki_gain: 0,
  max_triggers: 0,
  cutscene_enabled: false,
  cutscene_image: 'special_custom',
  cutscene_text: '',
  post_banner_enabled: false,
  post_banner_source: 'none'
};

const SKILL_PRESETS = {
  ally_tag_team: { ...BASE_SKILL_PRESET, name: 'Saiyan Rivalry Duo', trigger: 'on_ally_name_in_team', target_char_name: 'Vegeta', value_pct: 30, crit_bonus_pct: 15, crit_dmg_bonus: 0.3, ki_gain: 10 },
  ally_death_rage: { ...BASE_SKILL_PRESET, name: 'Fury of Loss', trigger: 'on_ally_name_ko', target_char_name: 'Krillin', effect_duration_turns: 3, value_pct: 50, enemy_target: 'all_enemies', crit_bonus_pct: 30, crit_dmg_bonus: 0.5, ki_gain: 30, max_triggers: 1, cutscene_enabled: true, cutscene_text: 'UNFORGIVABLE!!', post_banner_enabled: true, post_banner_source: 'inherit_global' },
  final_explosion: { ...BASE_SKILL_PRESET, name: 'Final Explosion', trigger: 'on_ko', effect_type: 'enemy_hp_pct_dmg', enemy_hp_dmg_pct: 30, enemy_target: 'all_enemies', max_triggers: 1, cutscene_enabled: true, cutscene_text: 'FINAL EXPLOSION!', post_banner_enabled: true, post_banner_source: 'inherit_global' },
  last_man_transform: { ...BASE_SKILL_PRESET, name: 'Awakened Last Stand', trigger: 'on_last_ally_alive', effect_type: 'transform_character', delay_turns: 3, heal_hp_pct: 15, value_pct: 30, enemy_target: 'all_enemies', transform_to_id: 'char_002', crit_bonus_pct: 20, crit_dmg_bonus: 0.5, ki_gain: 20, max_triggers: 1, cutscene_enabled: true, cutscene_text: 'AWAKENING TRANSFORM!', post_banner_enabled: true, post_banner_source: 'inherit_global' },
  one_vs_one_duel: { ...BASE_SKILL_PRESET, name: '1v1 Saiyan Pride', trigger: 'on_enemy_count_1', value_pct: 35, crit_bonus_pct: 20, ki_gain: 10 },
  crowd_sweeper: { ...BASE_SKILL_PRESET, name: 'Overwhelming Aura', trigger: 'on_enemy_count_3', value_pct: 40, enemy_target: 'all_enemies', crit_bonus_pct: 10, ki_gain: 20 },
  vanguard_strike: { ...BASE_SKILL_PRESET, name: 'Vanguard Rush', trigger: 'on_first_attacker', effect_type: 'ki_and_crit', effect_duration_turns: 1, value_pct: 20, crit_bonus_pct: 15, crit_dmg_bonus: 0.5, ki_gain: 15 },
  finisher_blow: { ...BASE_SKILL_PRESET, name: 'Ruthless Finisher', trigger: 'on_last_attacker', effect_duration_turns: 1, value_pct: 30, crit_bonus_pct: 25, crit_dmg_bonus: 0.3 },
  super_overdrive: { ...BASE_SKILL_PRESET, name: 'Limit Breaker', trigger: 'on_super_attack', effect_duration_turns: 2, value_pct: 25, crit_bonus_pct: 15, crit_dmg_bonus: 0.2 },
  saiyan_instinct: { ...BASE_SKILL_PRESET, name: 'Saiyan Instinct', trigger: 'on_low_hp', effect_duration_turns: 3, hp_threshold_pct: 40, heal_hp_pct: 10, value_pct: 25, enemy_target: 'all_enemies', crit_bonus_pct: 15, max_triggers: 1, cutscene_enabled: true, cutscene_text: 'SAIYAN INSTINCT!', post_banner_enabled: true, post_banner_source: 'inherit_global' }
};

const SKILL_PRESET_OPTIONS = [
  ['ally_tag_team', '🤝 คู่หูร่วมทีม (มีชื่อ "..." ในทีม → บวก ATK & Crit)'],
  ['ally_death_rage', '💢 โกรธแค้นแทนเพื่อน (ตัวละครชื่อ "..." ตาย → บัฟโหด+คัตซีน)'],
  ['final_explosion', '💥 ระเบิดพลีชีพ (HP หมด → ลดเลือดศัตรู 30%)'],
  ['last_man_transform', '🔥 ร่างสุดยอดยามวิกฤต (เหลือคนสุดท้าย + 3 เทิร์น → เปลี่ยนร่าง)'],
  ['one_vs_one_duel', '⚔️ ดวลเดี่ยว (ศัตรู 1 คน → บวก ATK 35% & Crit 20%)'],
  ['crowd_sweeper', '🌪️ กวาดล้างหมู่ (ศัตรู 3 คน → บวก ATK 40% & Ki +20)'],
  ['vanguard_strike', '⚡ เปิดฉากจู่โจม (ตีคนแรก → บวก Crit DMG +0.5x)'],
  ['finisher_blow', '🎯 ปิดบัญชี (ตีคนสุดท้าย → บวก ATK 30%)'],
  ['super_overdrive', '🌟 ปลดปล่อยพลังไม้ตาย (ใช้ท่าไม้ตาย → บวก ATK 25%)'],
  ['saiyan_instinct', '❤️‍🔥 ขีดจำกัดไซย่า (HP ≤ 40% → บวก ATK & Crit)']
];

const DEFAULT_ANIM_META = {
  idle:        { label: '② ท่ายืนในสนาม (Idle)',             fps: 8,  loop: true,  atkName: '',            mult: 0,   ki: 0  },
  normal_atk:  { label: '③ ท่าตีธรรมดา (Normal Attack)',      fps: 12, loop: false, atkName: 'Meteor Rush', mult: 1.0, ki: 0  },
  super_atk:   { label: '④ ท่าไม้ตาย (Super Attack)',         fps: 12, loop: false, atkName: 'Kamehameha',  mult: 2.5, ki: 6  },
  ultra_super: { label: '⑤ ท่าไม้ตายใหญ่ (Ultra + Cutscene)', fps: 10, loop: false, atkName: 'Spirit Bomb', mult: 4.8, ki: 12 },
  guard:       { label: '⑥ ท่าป้องกัน (Guard / Block)',       fps: 10, loop: true,  atkName: '',            mult: 0,   ki: 0  },
  hurt:        { label: '⑦ ท่าโดนโจมตี (Hurt / Flinch)',      fps: 12, loop: false, atkName: '',            mult: 0,   ki: 0  },
  dodge:       { label: '⑧ ท่าหลบ (Dodge / Evade)',          fps: 14, loop: false, atkName: '',            mult: 0,   ki: 0  }
};

const BASE_STAT_FIELDS = [
  { id: 'statHp', label: 'HP พื้นฐาน', min: 1, val: 1500 },
  { id: 'statAtk', label: 'ATK พื้นฐาน', min: 1, val: 1500 },
  { id: 'statDef', label: 'DEF พื้นฐาน', min: 0, val: 1000 },
  { id: 'statCritRate', label: 'Crit Rate (%)', min: 0, max: 100, val: 15 },
  { id: 'statCritMult', label: 'Crit DMG (x)', min: 1, step: '0.1', val: 1.5 }
];

const MULTI_UPLOAD_BUCKETS = [
  { bucket: 'ultra_banner', border: 'border-rose-800/60 bg-rose-950/15', titleColor: 'text-rose-300', codeColor: 'text-rose-200', btnColor: 'file:bg-rose-600 hover:file:bg-rose-500', title: '①.2 ชุดรูปแบนเนอร์ "ท่าไม้ตายใหญ่" (เลือกได้หลายรูป)', desc: 'ultra_banner/01.png, 02.png ... (ใช้เฉพาะตอนกดท่าไม้ตายใหญ่)', thumbId: 'thumbs_cutscene_banner' },
  { bucket: 'special', border: 'border-indigo-800/60 bg-indigo-950/15', titleColor: 'text-indigo-300', codeColor: 'text-indigo-200', btnColor: 'file:bg-indigo-600 hover:file:bg-indigo-500', title: '①.3 ชุดรูปแบนเนอร์ "สกิลพิเศษ" (เลือกได้หลายรูป)', desc: 'special_cutscene/01.png, 02.png ... (แยกคนละรูปกับท่าไม้ตาย)', thumbId: 'thumbs_cutscene_special' },
  { bucket: 'after', border: 'border-emerald-800/60 bg-emerald-950/15', titleColor: 'text-emerald-300', codeColor: 'text-emerald-200', btnColor: 'file:bg-emerald-600 hover:file:bg-emerald-500', title: '①.4 ชุดรูปแสดงต่อหลังผ่านแบนเนอร์ "สกิลพิเศษ" (เลือกได้หลายรูป)', desc: 'cutscene_after/01.png, 02.png ... (เล่นต่อเนื่องเฉพาะหลังแบนเนอร์สกิลพิเศษที่เปิดใช้)', thumbId: 'thumbs_cutscene_after' }
];

const PREVIEW_BUTTONS = [
  { label: '▶ ยืน (Idle)', action: "playPreview('idle')", cls: 'bg-slate-800 hover:bg-amber-500 hover:text-slate-950' },
  { label: '👊 ตีธรรมดา', action: "playPreview('normal_atk')", cls: 'bg-slate-800 hover:bg-amber-500 hover:text-slate-950' },
  { label: '🔥 ท่าไม้ตาย', action: "playPreview('super_atk')", cls: 'bg-slate-800 hover:bg-amber-500 hover:text-slate-950' },
  { label: '💥 ท่าใหญ่+แบนเนอร์', action: "playPreview('ultra_super')", cls: 'bg-rose-700 hover:bg-rose-600 text-white' },
  { label: '🛡️ ท่าป้องกัน', action: "playPreview('guard')", cls: 'bg-sky-900/80 hover:bg-sky-400 hover:text-slate-950 text-sky-200 border border-sky-700/60' },
  { label: '💢 โดนโจมตี', action: "playPreview('hurt')", cls: 'bg-amber-900/75 hover:bg-amber-400 hover:text-slate-950 text-amber-200 border border-amber-700/60' },
  { label: '💨 หลบ (Dodge)', action: "playPreview('dodge')", cls: 'bg-emerald-900/80 hover:bg-emerald-400 hover:text-slate-950 text-emerald-200 border border-emerald-700/60' },
  { label: '💀 ทดสอบถูก KO', action: 'simulateKoTriggerPreview()', cls: 'bg-rose-950 hover:bg-rose-700 text-rose-200 border border-rose-600/60' }
];
