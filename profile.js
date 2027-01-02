// โปรไฟล์ (ชื่อ แรงค์ รูป กรอบ) และกล่องจดหมาย
(() => {
  const read = (k, d) => { try { return JSON.parse(localStorage.getItem(k)) ?? d; } catch { return d; } };
  const put = (k, v) => localStorage.setItem(k, JSON.stringify(v));
  const el = (tag, css, text) => { const n = document.createElement(tag); if (css) n.style.cssText = css; if (text !== undefined) n.textContent = text; return n; };
  const uid = () => read('db_rpg_account', {}).accountId || 'guest';

  // ---- โปรไฟล์ ----
  const TIERS = [[1000, 'Master'], [700, 'Diamond'], [450, 'Platinum'], [250, 'Gold'], [100, 'Silver'], [0, 'Bronze']];
  // ของที่จะขายในอนาคต: เพิ่มรายการที่นี่
  const FRAMES = { gold: '#f59e0b', blue: '#38bdf8', red: '#ef4444', purple: '#a855f7', green: '#22c55e' };
  const nameLabel = document.getElementById('accountNameLabel');
  const info = nameLabel.parentElement.parentElement;
  const rankLine = info.appendChild(el('div', 'margin-top:4px;display:flex;align-items:center;gap:4px;font:700 11px Kanit,sans-serif;color:#fcd34d'));
  [...info.children].forEach(c => { if (c !== rankLine && !c.contains(nameLabel)) c.style.display = 'none'; });
  const badge = document.getElementById('accountLvBadge'); if (badge) badge.style.display = 'none';
  const holder = info.previousElementSibling, inner = holder.firstElementChild, star = inner.innerHTML;
  const z = holder.querySelector(':scope > span'); if (z) z.textContent = '✎';

  function showProfile() {
    const p = read('GAME_profile', {});
    inner.innerHTML = star;
    if (p.avatar) { const img = el('img', 'width:100%;height:100%;object-fit:cover;object-position:top'); img.src = p.avatar; inner.replaceChildren(img); }
    const color = FRAMES[p.frame] || FRAMES.gold;
    holder.style.background = color; holder.style.boxShadow = `0 0 10px ${color}`;
    const pts = read('pvp_rank_' + uid(), {}).pts || 0, i = TIERS.findIndex(t => pts >= t[0]);
    const icon = el('img', 'width:18px;height:18px;object-fit:contain'); icon.src = `assets/ranks/${TIERS.length - i}R.png`;
    rankLine.replaceChildren(icon, el('span', '', TIERS[i][1]));
  }

  function popup(title) {
    const back = document.body.appendChild(el('div', 'position:fixed;inset:0;z-index:200;background:rgba(2,6,23,.82);display:flex;align-items:center;justify-content:center;padding:16px'));
    const box = back.appendChild(el('div', 'box-sizing:border-box;width:min(100%,340px);max-height:80vh;overflow:auto;background:#0f172a;border:2px solid #f59e0b;border-radius:18px;padding:14px;color:#fff;font:700 14px Kanit,sans-serif'));
    box.appendChild(el('div', 'font-size:16px;margin-bottom:8px', title));
    back.onclick = e => { if (e.target === back) back.remove(); };
    return { back, box };
  }
  function pickProfile() {
    const { back, box } = popup('เปลี่ยนรูปโปรไฟล์');
    const save = patch => { put('GAME_profile', { ...read('GAME_profile', {}), ...patch }); showProfile(); window.cloud?.sync(); };
    const grid = () => box.appendChild(el('div', 'display:grid;grid-template-columns:repeat(4,1fr);gap:8px;margin:6px 0 12px'));
    const tile = (parent, css, onclick) => { const b = parent.appendChild(el('button', 'aspect-ratio:1;border-radius:12px;background:#1e293b;border:2px solid #475569;overflow:hidden;padding:0;color:#fff;' + css)); b.type = 'button'; b.onclick = onclick; return b; };
    box.appendChild(el('div', '', 'รูป (จากตัวละครที่มี)'));
    const avatars = grid();
    tile(avatars, 'font-size:26px', () => save({ avatar: '' })).textContent = '★';
    (read('db_rpg_owned_roster', []) || []).filter(c => c.portrait).forEach(c => {
      const img = tile(avatars, '', () => save({ avatar: c.portrait })).appendChild(el('img', 'width:100%;height:100%;object-fit:cover;object-position:top'));
      img.src = c.portrait; img.alt = c.name || ''; img.loading = 'lazy';
    });
    box.appendChild(el('div', '', 'กรอบรูป'));
    const frames = grid();
    Object.entries(FRAMES).forEach(([id, color]) => tile(frames, `border:6px solid ${color}`, () => save({ frame: id })));
    const close = box.appendChild(el('button', 'width:100%;padding:8px;border:0;border-radius:10px;background:#334155;color:#fff', 'เสร็จแล้ว'));
    close.type = 'button'; close.onclick = () => back.remove();
  }
  const card = holder.parentElement;
  card.style.cursor = 'pointer';
  card.addEventListener('click', e => { e.stopPropagation(); pickProfile(); }, true);

  // ---- จดหมาย ----
  const list = document.getElementById('giftList'), claimBtn = document.getElementById('claimAllBtn'), mailBadge = document.getElementById('mailBadge');
  let mails = [], busy = false;
  const rewards = m => [m.zeni && `${m.zeni.toLocaleString()} Z`,
    ...Object.entries(m.items || {}).map(([id, n]) => `${window.Items?.CATALOG.concat(window.Items.EQUIPS).find(i => i.id === id)?.name || id} x${n}`)].filter(Boolean).join(' • ');

  function rewardLine(m) {
    const line = el('div', 'color:#fda4af');
    if (m.gems) {
      const gem = el('img', 'display:inline-block;width:18px;height:18px;vertical-align:-4px');
      gem.src = 'assets/ui/gem.png';
      gem.alt = 'เพชร';
      line.append(gem, ` ${m.gems}${rewards(m) ? ' • ' : ''}`);
    }
    line.append(rewards(m));
    return line;
  }

  function render(error) {
    mailBadge.textContent = mails.length;
    mailBadge.classList.toggle('hidden', !mails.length);
    if (claimBtn) { claimBtn.disabled = busy || !mails.length; claimBtn.style.opacity = claimBtn.disabled ? .5 : 1; claimBtn.textContent = 'รับทั้งหมด'; }
    list.replaceChildren(...mails.map(m => {
      const row = el('div', 'display:flex;gap:8px;align-items:center;background:#1e293b;border:1px solid #334155;border-radius:12px;padding:10px');
      const text = row.appendChild(el('div', 'flex:1;min-width:0;font-size:12px;color:#cbd5e1'));
      text.append(el('div', 'font-weight:800;color:#fcd34d', m.title), el('div', '', m.body || ''), rewardLine(m));
      const b = row.appendChild(el('button', 'padding:6px 12px;border:0;border-radius:8px;background:#10b981;color:#022c22;font-weight:800', 'รับ'));
      b.type = 'button'; b.disabled = busy; b.onclick = () => claim([m]);
      return row;
    }));
    if (!mails.length) list.append(el('div', 'padding:28px;text-align:center;color:#94a3b8;font-size:12px', error || 'ไม่มีจดหมายใหม่'));
  }
  async function loadMail() {
    try { mails = await cloud.call('get_mail') || []; render(); }
    catch (e) { mails = []; render('โหลดจดหมายไม่ได้: ' + e.message); }
  }
  function give(r) {
    persistGemsToAccount(r.total_gems);
    document.getElementById('gemCountDisplay').textContent = r.total_gems;
    if (r.zeni) {
      currentCoins = Number(currentCoins || 0) + r.zeni;
      for (const k of ['db_rpg_account_data_' + uid(), 'db_rpg_account', 'db_rpg_save']) put(k, { ...read(k, {}), coins: currentCoins, zeni: currentCoins });
      const z = document.getElementById('zeniCountDisplay'); if (z) z.textContent = currentCoins.toLocaleString();
    }
    const key = 'db_rpg_items_' + uid(), bag = read(key, {});
    Object.entries(r.items || {}).forEach(([id, n]) => { bag[id] = (Number(bag[id]) || 0) + Number(n); });
    put(key, bag);
  }
  async function claim(targets) {
    if (busy) return;
    busy = true; render();
    try { for (const m of targets) give(await cloud.call('claim_mail', { p_id: m.id })); }
    catch (e) { alert('รับของไม่สำเร็จ: ' + e.message); }
    busy = false;
    await window.cloud.sync();
    await loadMail();
  }
  window.claimAllGifts = () => claim([...mails]);
  window.openMailboxModal = () => { document.getElementById('mailboxModal').classList.remove('hidden'); loadMail(); };
  window.submitRedeemCode = async () => {
    const code = document.getElementById('redeemCodeInput').value.trim(), out = document.getElementById('codeFeedback');
    if (!code) return;
    try { const title = await cloud.call('redeem_gift', { p_code: code }); out.textContent = `ส่ง "${title}" ไปที่กล่องจดหมายแล้ว`; await loadMail(); }
    catch (e) { out.textContent = e.message; }
  };

  showProfile(); render(); loadMail();
  setInterval(() => { showProfile(); if (!busy) loadMail(); }, 30000);
  setTimeout(showProfile, 2500); // หลังข้อมูลจากเซิร์ฟเวอร์มาถึง
})();
