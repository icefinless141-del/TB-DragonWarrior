// ตัวแปลคำอธิบายสกิล ใช้ร่วมกันทุกหน้า: ใส่ <script src="skill_text.js"></script>
(function () {
// แปลงรหัสเอฟเฟกต์ในคำอธิบายสกิลเป็นภาษาเกม
// เพิ่มรหัสใหม่ได้โดยไม่ต้องแก้หน้าเว็บ: ใส่ "effect_labels": { "รหัส": "คำไทย" } ใน characters_db.json
const SKILL_LABELS = {
  damage: 'โจมตีรุนแรง', enemy_miss: 'ทำให้ศัตรูโจมตีพลาด', stun: 'สตันศัตรู', ki_drain: 'ดูด Ki ศัตรู',
  taunt_self: 'ยั่วยุให้ศัตรูตีตัวเอง', guard_def: 'ตั้งการ์ดป้องกัน', kaioken: 'ปลดพลังไคโอเคน',
  heal_team: 'ฮีลทั้งทีม', buff_atk_team: 'บัพ ATK ทั้งทีม', counter: 'สวนกลับ', counter_ki: 'สวนกลับด้วยพลัง Ki',
  dodge_rate_boost: 'เพิ่มอัตราหลบหลีก', evade_boost: 'เพิ่มการหลบหลีก', lifesteal: 'ดูดเลือด',
  buff_stats: 'บัพค่าพลัง', regen_ki_hp: 'ฟื้นฟู Ki และ HP', ki_and_crit: 'เพิ่ม Ki และคริติคอล',
  enemy_hp_pct_dmg: 'ลดเลือดศัตรูเป็น %', name_bonus: 'โบนัสคู่หู', tag_swap: 'สลับตัว',
  transform_character: 'กลายร่าง'
};
const SKILL_CHAR_NAMES = {};
fetch('characters_db.json', { cache: 'no-store' })
  .then((r) => r.json())
  .then((db) => {
    Object.assign(SKILL_LABELS, db.effect_labels || {});
    Object.entries(db.characters || db).forEach(([key, c]) => {
      if (c && c.name) SKILL_CHAR_NAMES[c.id || key] = c.name;
    });
    scanSkillText(document.body);
  })
  .catch(() => {});

function skillWord(code) {
  if (SKILL_CHAR_NAMES[code]) return SKILL_CHAR_NAMES[code];
  const key = code.toLowerCase();
  if (SKILL_LABELS[key]) return SKILL_LABELS[key];
  if (/^(char|npc)_/.test(key)) return 'ร่างใหม่';
  // รหัสใหม่ที่ยังไม่มีคำแปล: ประกอบจากคำย่อย
  const parts = { buff: 'บัพ', debuff: 'ลด', boost: 'เพิ่ม', heal: 'ฮีล', regen: 'ฟื้นฟู', drain: 'ดูด',
    atk: 'ATK', def: 'DEF', hp: 'HP', ki: 'Ki', crit: 'คริติคอล', dmg: 'ดาเมจ', team: 'ทั้งทีม',
    enemy: 'ศัตรู', self: 'ตัวเอง', all: 'ทุกตัว', stun: 'สตัน', guard: 'ป้องกัน', shield: 'โล่',
    dodge: 'หลบหลีก', evade: 'หลบหลีก', counter: 'สวนกลับ', rate: 'อัตรา' };
  const words = key.split('_');
  return words.every((w) => parts[w]) ? words.map((w) => parts[w]).join(' ') : 'เอฟเฟกต์พิเศษ';
}

// ค่าเสริมของท่าใหญ่ ตรงกับที่ special_skill_manager.js ใช้จริง
function extraLabel(code, extra) {
  const n = parseFloat(extra);
  return ({
    buff_atk_team: `คริติคอล +${n}%`,
    enemy_miss: `ลด ATK ศัตรู ${n}%`,
    heal_team: `ลด Ki ศัตรู ${n}`
  })[code.toLowerCase()] || `เสริม ${extra}`;
}

function thaiSkillText(text, strict) {
  return String(text || '-')
    .replace(/เอฟเฟกต์ท่าใหญ่แบบ\s*([a-z0-9_]+)\s*(?:\(([^)]*)\))?/gi, (_, code, info = '') => {
      const main = (info.match(/ค่าหลัก\s*([\d.]+%?)/) || [])[1];
      const extra = (info.match(/ค่าเสริม\s*([\d.]+%?)/) || [])[1];
      const turns = (info.match(/([\d.]+)\s*เทิร์น/) || [])[1];
      return `ท่าใหญ่: ${skillWord(code)}${main ? ` ${main}` : ''}${extra && parseFloat(extra) ? ` (${extraLabel(code, extra)})` : ''}${turns ? ` นาน ${turns} เทิร์น` : ''}`;
    })
    .replace(/\[?\b([a-z]+(?:_[a-z0-9]+)+)\b\]?/gi, (all, code) =>
      (strict && !SKILL_CHAR_NAMES[code] && !SKILL_LABELS[code.toLowerCase()] ? all : skillWord(code)))
    .replace(/\s*\|\s*/g, '<br>');
}

// แปลข้อความบนหน้าจอให้อัตโนมัติ (หน้าไหนสร้างข้อความทีหลังก็แปลด้วย)
const HAS_CODE = /เอฟเฟกต์ท่าใหญ่แบบ|\b[a-z]+(_[a-z0-9]+)+\b/i;
function scanSkillText(root) {
  if (!root) return;
  const fix = (node) => {
    const v = node.nodeValue;
    if (!/[ก-๙]/.test(v) || !HAS_CODE.test(v)) return;
    if (node.parentElement?.closest('script, style, textarea, input')) return;
    const out = thaiSkillText(v, true).replace(/<br>/g, '\n');
    if (out !== v) {
      node.nodeValue = out;
      if (out.includes('\n') && node.parentElement) node.parentElement.style.whiteSpace = 'pre-line';
    }
  };
  if (root.nodeType === 3) return fix(root);
  const walker = document.createTreeWalker(root, NodeFilter.SHOW_TEXT);
  let n;
  while ((n = walker.nextNode())) fix(n);
}

window.thaiSkillText = thaiSkillText;

const start = () => {
  new MutationObserver((list) => list.forEach((m) => {
    if (m.type === 'characterData') scanSkillText(m.target);
    else m.addedNodes.forEach(scanSkillText);
  })).observe(document.body, { childList: true, subtree: true, characterData: true });
  scanSkillText(document.body);
};
if (document.body) start();
else document.addEventListener('DOMContentLoaded', start);
})();
