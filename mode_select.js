// หน้าต่างเลือกโหมด ใช้ร่วมกันระหว่างหน้าแรกและหน้าจัดทีม
// ไอดีนี้มีตัวละครอย่างน้อย 1 ตัวหรือยัง
function hasCharacters() {
  const read = k => { try { return JSON.parse(localStorage.getItem(k)); } catch { return null; } };
  const acc = read('db_rpg_account') || {};
  const id = String(acc.accountId || '').trim();
  const per = id ? read('db_rpg_account_data_' + encodeURIComponent(id)) || {} : {};
  const list = [per.characters, per.ownedCharacters, acc.characters, acc.ownedCharacters].find(Array.isArray)
    || (id ? [] : read('db_rpg_owned_roster') || []);
  return list.some(Boolean);
}

// จัดตัวเข้าทีมแล้วอย่างน้อย 1 ช่องหรือยัง
window.playerHasTeam = () => {
  const read = k => { try { return JSON.parse(localStorage.getItem(k)); } catch { return null; } };
  const acc = read('db_rpg_account') || {};
  const id = String(acc.accountId || '').trim();
  const per = id ? read('db_rpg_account_data_' + encodeURIComponent(id)) || {} : {};
  const team = [per.team, acc.team].find(Array.isArray) || (id ? [] : read('db_rpg_team') || []);
  return Array.isArray(team) && team.some(Boolean);
};

window.openModeSelect = (missionUrl = 'stage_select.html') => {
  document.getElementById('modeSelect')?.remove();
  const noChars = !hasCharacters();
  const blocked = noChars || !window.playerHasTeam();
  const warning = noChars ? ['⚠️ ยังไม่มีตัวละครในไอดีนี้', 'ต้องมีตัวละครก่อนจึงออกรบได้']
    : ['⚠️ ยังไม่ได้จัดทีม', 'ใส่ตัวละครเข้าทีมอย่างน้อย 1 ตัว แล้วกดบันทึก'];
  const box = document.body.appendChild(document.createElement('div'));
  box.id = 'modeSelect';
  box.style.cssText = 'position:fixed;inset:0;z-index:200;background:rgba(2,6,23,.85);display:flex;align-items:center;justify-content:center;padding:16px';
  const panel = box.appendChild(document.createElement('div'));
  panel.style.cssText = 'width:min(100%,360px);text-align:center;color:#fff';
  panel.innerHTML = '<div style="font-size:20px;font-weight:900;margin-bottom:12px">เลือกโหมด</div><div style="display:flex;gap:12px"></div>';
  if (blocked) {
    panel.firstChild.textContent = warning[0];
    panel.lastChild.before(Object.assign(document.createElement('div'), {textContent: warning[1]}));
  }
  (blocked ? [['🛡️', 'ไปหน้าจัดทีม', '#2563eb', 'team.html']]
    : [['📜', 'ภารกิจ', '#2563eb', missionUrl], ['⚔️', 'Battle', '#ea580c', 'pvp.html'], ['🔥', 'Raid<br>Battle', 'linear-gradient(#ef4444,#7f1d1d)', 'coop.html']]).forEach(([icon, label, color, url]) => {
    const b = panel.lastChild.appendChild(document.createElement('button'));
    b.type = 'button';
    b.style.cssText = `flex:1;height:130px;border-radius:18px;border:2px solid rgba(255,255,255,.6);background:${color};color:#fff;font-size:18px;font-weight:900;cursor:pointer`;
    b.innerHTML = `<div style="font-size:38px">${icon}</div>${label}`;
    if (blocked) b.style.marginTop = '12px';
    b.onclick = () => { location.href = url; };
  });
  const close = panel.appendChild(document.createElement('button'));
  close.type = 'button';
  close.textContent = '✕ ปิด';
  close.style.cssText = 'margin-top:14px;background:none;border:0;color:#cbd5e1;cursor:pointer';
  const hide = () => box.remove();
  close.onclick = hide;
  box.onclick = e => { if (e.target === box) hide(); };
};
