// ===== ดึงตู้กาชา ด่าน และกฎแท็ก จากไฟล์ในโฟลเดอร์เกม =====
// ไฟล์ในโฟลเดอร์เปลี่ยนเมื่อไร ค่อยนำเข้า ถ้าเครื่องนี้มีข้อมูลเดิมจะถามก่อนแทนที่
(() => {
  const readFile = name => {
    try {
      const x = new XMLHttpRequest();
      x.open('GET', name, false); // รอให้เสร็จก่อนหน้าเว็บอ่านข้อมูล
      x.send();
      return x.status === 200 ? x.responseText.replace(/^\uFEFF/, '') : null;
    } catch { return null; }
  };
  const hash = s => { let h = 5381; for (let i = 0; i < s.length; i++) h = (h * 33 ^ s.charCodeAt(i)) >>> 0; return `${s.length}-${h}`; };
  function sync(file, label, mainKey, entries) {
    const text = readFile(file);
    if (!text) return;
    const mark = 'db_rpg_sync_' + file, now = hash(text);
    if (localStorage.getItem(mark) === now) return;
    let data;
    try { data = JSON.parse(text); } catch { return console.warn('[sync] ไฟล์เสีย', file); }
    const list = entries(data);
    if (!list) return console.warn('[sync] รูปแบบไม่ถูกต้อง', file);
    const has = localStorage.getItem(mainKey);
    const dev = ['localhost', '127.0.0.1'].includes(location.hostname); // ผู้เล่นจริงได้ข้อมูลใหม่เสมอ
    if (dev && has && has !== '[]' && !confirm(`พบ${label}ใหม่ในโฟลเดอร์เกม (${file})\n\nกด "ตกลง" = ใช้ข้อมูลจากไฟล์ (แทนที่ของในเครื่องนี้)\nกด "ยกเลิก" = เก็บของในเครื่องนี้ไว้`)) {
      return localStorage.setItem(mark, now);
    }
    try {
      list.forEach(([k, v]) => localStorage.setItem(k, JSON.stringify(v)));
      localStorage.setItem(mark, now);
    } catch (e) { alert(`นำเข้า ${file} ไม่ได้: พื้นที่เก็บข้อมูลของเบราว์เซอร์เต็ม`); }
  }
  sync('gacha_banners.json', 'ตู้กาชา', 'GAME_GACHA_BANNERS_V1', d => {
    if (!Array.isArray(d) || !d.length) return null;
    const images = Object.fromEntries(d.filter(b => b.id && b.bannerImageUrl).map(b => [b.id, b.bannerImageUrl]));
    return [['GAME_GACHA_BANNERS_V1', d], ['GAME_GACHA_BANNER_IMAGES_V1', images]];
  });
  sync('stages_db.json', 'ด่าน', 'db_rpg_stages_db', d => {
    const stages = Array.isArray(d) ? d : d?.stages;
    if (!Array.isArray(stages) || !stages.length) return null;
    return [['db_rpg_stages_db', stages], ['db_rpg_compiled_stages', stages], ...(Array.isArray(d.acts) ? [['db_rpg_acts_db', d.acts]] : [])];
  });
  sync('tag_rules.json', 'กฎบัพแท็ก', 'db_rpg_tag_rules', d => Array.isArray(d) ? [['db_rpg_tag_rules', d]] : null);
})();
