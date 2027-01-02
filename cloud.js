// เซิร์ฟเวอร์เป็นเจ้าของ "เพชร" และ "ตัวละครที่มี" ส่วน localStorage เป็นแค่สำเนาให้หน้าเดิมอ่าน
window.cloud = (() => {
  // ติ๊ก "จดจำ" = เก็บ session ไว้ถาวร, ไม่ติ๊ก = หมดเมื่อปิดแท็บ (ไม่เก็บรหัสผ่าน)
  const store = () => (localStorage.getItem('rpg_remember') === '0' ? sessionStorage : localStorage);
  const storage = {
    getItem: k => store().getItem(k),
    setItem: (k, v) => store().setItem(k, v),
    removeItem: k => { localStorage.removeItem(k); sessionStorage.removeItem(k); }
  };
  const sb = supabase.createClient(SUPABASE_URL, SUPABASE_KEY, { auth: { storage } });
  const read = (k, d) => { try { return JSON.parse(localStorage.getItem(k)) ?? d; } catch { return d; } };
  const put = (k, v) => localStorage.setItem(k, JSON.stringify(v));
  const PROGRESS = /^(db_rpg_(account$|save|owned_roster|team|bag|inventory|items_|equip_|char_medals|last_battle|active_stage|selected_stage)|pvp_rank_|GAME_(?!GACHA_BANNER))/;
  // เครื่องเดียวเล่นหลายไอดี: เก็บความคืบหน้าของคนเก่า แล้วคืนของคนใหม่
  function swapUser(uid) {
    const prev = localStorage.getItem('rpg_uid');
    if (prev === uid) return;
    const keys = Object.keys(localStorage).filter(k => PROGRESS.test(k));
    if (prev) put('rpg_stash_' + prev, Object.fromEntries(keys.map(k => [k, localStorage.getItem(k)])));
    keys.forEach(k => localStorage.removeItem(k));
    Object.entries(read('rpg_stash_' + uid, {})).forEach(([k, v]) => localStorage.setItem(k, v));
    localStorage.setItem('rpg_uid', uid);
  }
  async function call(fn, args) {
    const { data, error } = await sb.rpc(fn, args);
    if (error) throw new Error(error.message);
    return data;
  }
  // ---- เซฟความคืบหน้าขึ้นบัญชี ----
  const snapshot = uid => Object.fromEntries(Object.keys(localStorage)
    .filter(k => PROGRESS.test(k) || k === 'db_rpg_account_data_' + uid).sort()
    .map(k => [k, localStorage.getItem(k)]));
  let running = null;
  const canon = o => JSON.stringify(Object.keys(o).sort().map(k => [k, o[k]]));
  // คืน true ถ้าดึงเซฟที่ใหม่กว่ามาทับ (หน้าต้องโหลดใหม่)
  function sync() {
    return (running ||= doSync().finally(() => { running = null; }));
  }
  // รอรอบที่ค้างอยู่ให้จบ แล้วส่งข้อมูลล่าสุดอีกรอบ
  async function flush() {
    if (running && await running) return true;
    return sync();
  }
  async function doSync() {
    try {
      const { data: { session } } = await sb.auth.getSession();
      if (!session) return false;
      const uid = session.user.id, revKey = 'rpg_sync_rev_' + uid, lastKey = 'rpg_sync_last_' + uid;
      swapUser(uid);
      const { data: row, error } = await sb.from('saves').select('data,updated_at').eq('user_id', uid).maybeSingle();
      if (error) throw error;
      let local = JSON.stringify(snapshot(uid));
      // เซฟที่เราส่งเองแต่เปลี่ยนหน้าก่อนได้คำตอบ: ไม่ใช่ข้อมูลใหม่จากที่อื่น ห้ามเอามาทับ
      const sentKey = 'rpg_sync_sent_' + uid, sent = localStorage.getItem(sentKey);
      if (row && sent && row.updated_at !== localStorage.getItem(revKey) && canon(row.data) === canon(JSON.parse(sent))) {
        localStorage.setItem(revKey, row.updated_at);
        localStorage.setItem(lastKey, sent);
      }
      if (row && row.updated_at !== localStorage.getItem(revKey)) {
        put('rpg_backup_' + uid, snapshot(uid)); // เผื่อต้องกู้
        Object.keys(snapshot(uid)).forEach(k => localStorage.removeItem(k));
        Object.entries(row.data).forEach(([k, v]) => localStorage.setItem(k, v));
        localStorage.setItem(revKey, row.updated_at);
        localStorage.setItem(lastKey, JSON.stringify(snapshot(uid)));
        return local !== localStorage.getItem(lastKey);
      }
      if (local === localStorage.getItem(lastKey) && row) return false;
      // ยังไม่มีเซฟบนเซิร์ฟเวอร์: อย่าให้เครื่องเปล่าสร้างเซฟเปล่าไปทับเครื่องหลัก
      if (!row && !/"team\\?":\[\{|"zeni\\?":[1-9]|db_rpg_team/.test(local.replace(/\\"/g, '"'))) return false;
      const body = { data: JSON.parse(local), updated_at: new Date().toISOString() };
      const q = row
        ? sb.from('saves').update(body).eq('user_id', uid).eq('updated_at', row.updated_at)
        : sb.from('saves').insert({ user_id: uid, ...body });
      localStorage.setItem(sentKey, local);
      const { data: saved, error: failed } = await q.select('updated_at');
      if (failed) throw failed;
      if (saved?.length) {
        localStorage.setItem(revKey, saved[0].updated_at);
        localStorage.setItem(lastKey, local);
      }
      return false;
    } catch (e) {
      console.warn('[cloud] sync:', e.message);
      return false;
    }
  }
  const autoSync = async () => { if (await sync()) location.reload(); };
  const first = autoSync();
  setInterval(autoSync, 4000);
  document.addEventListener('visibilitychange', autoSync);

  // ตัวซ้ำที่ใช้อัปดาวไปแล้ว (สะสมตามดาว 1★-7★ ต้องตรงกับ costDupesToNext ใน team.html)
  // เซิร์ฟเวอร์นับแค่ "ได้มาทั้งหมดกี่ตัว" จึงต้องหักส่วนที่ใช้ไปทุกครั้งที่ดึงข้อมูล
  const SPENT_DUPES = [0, 1, 2, 4, 6, 9, 13];
  async function pull() {
    const s = await call('get_state');
    swapUser(s.id);
    const key = 'db_rpg_account_data_' + s.id, per = read(key, {});
    const old = new Map((per.characters || []).map(c => [c.id || c.charId, c]));
    let db = {};
    try { const j = await (await fetch('characters_db.json')).json(); db = Object.fromEntries(Object.values(j.characters || j).map(c => [c.id, c])); } catch {}
    const chars = s.characters.map(({ id, count }) => {
      const d = db[id] || {};
      return { lv: 1, stars: 1, id, charId: id, name: d.name || id, rarity: d.rarity || 'Normal', rarity_color: d.rarity_color,
        base_stats: d.base_stats, portrait: d.sprites?.portrait || d.portrait || '', ...old.get(id),
        count: Math.max(1, count - (SPENT_DUPES[(Number(old.get(id)?.stars) || 1) - 1] || 0)) };
    });
    const acc = { accountId: s.id, name: s.name, gems: s.gems, characters: chars, ownedCharacters: chars };
    for (const k of [key, 'db_rpg_account', 'db_rpg_save']) put(k, { ...read(k, {}), ...acc, diamonds: s.gems });
    put('db_rpg_owned_roster', chars);
  }
  async function start(refresh) {
    const { data: { session } } = await sb.auth.getSession();
    const q = new URLSearchParams(location.search).get('accountId');
    if (!session) return location.replace('account.html');
    if (q && q !== session.user.id) return location.replace(location.pathname);
    await first;
    try { await pull(); refresh(); } catch (e) { alert('เชื่อมต่อเซิร์ฟเวอร์ไม่ได้: ' + e.message); }
  }
  // ชนะด่านแล้วให้เซิร์ฟเวอร์บวกเพชร (ส่งแค่รหัสด่าน จำนวนอยู่บนเซิร์ฟเวอร์)
  window.addEventListener('db_rpg_rewards_granted', ({ detail }) => {
    if (!(detail?.gems > 0)) return;
    call('claim_stage_gems', { p_stage: String(detail.stageId) })
      .catch(e => alert('รับเพชรไม่สำเร็จ: ' + e.message));
  });
  // ---- ภารกิจประจำวัน: จดผลการเล่นลงคิวก่อน เผื่อเปลี่ยนหน้าหรือเน็ตหลุดระหว่างส่ง ----
  const today = () => new Date().toLocaleDateString('en-CA', { timeZone: 'Asia/Bangkok' });
  const queueKey = () => 'rpg_mq_' + localStorage.getItem('rpg_uid');
  const uuid = () => '10000000-1000-4000-8000-100000000000'.replace(/[018]/g,
    c => (c ^ (crypto.getRandomValues(new Uint8Array(1))[0] & (15 >> (c / 4)))).toString(16));
  let sending = null;
  function flushMissions() {
    return (sending ||= (async () => {
      const key = queueKey();
      for (;;) {
        const item = read(key, []).find(x => x.day === today());
        if (!item) break;
        try { await call('report_mission', { p_id: item.id, p_kind: item.kind }); }
        catch (e) { console.warn('[cloud] mission:', e.message); break; }
        put(key, read(key, []).filter(x => x.id !== item.id && x.day === today()));
      }
    })().finally(() => { sending = null; }));
  }
  function mission(kind) {
    put(queueKey(), [...read(queueKey(), []).filter(x => x.day === today()), { id: uuid(), kind, day: today() }]);
    flushMissions();
  }
  first.then(flushMissions);
  return { sb, call, start, sync, flush, mission, flushMissions };
})();
