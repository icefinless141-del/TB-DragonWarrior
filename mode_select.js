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

// ปุ่ม Raid Battle CO-OP: สีเขียว ใส่รูปได้ที่ assets/ui/mode_raid.png (ไม่มีไฟล์ก็ใช้ไอคอนเดิม)
const RAID_CSS = `
.mode-raid{--glow:#22c55e;position:relative;overflow:hidden;line-height:1.25;background:linear-gradient(180deg,rgba(34,197,94,.75),rgba(22,163,74,.65) 55%,rgba(20,83,45,.85))!important;border:1.5px solid #bbf7d0!important}
.mode-raid>.mode-img{position:absolute;inset:0;width:100%;height:100%;object-fit:cover;z-index:0;pointer-events:none}
.mode-raid>.mode-shade{position:absolute;inset:0;z-index:1;border-radius:inherit;pointer-events:none;background:linear-gradient(180deg,transparent 45%,rgba(0,0,0,.8));box-shadow:inset 0 0 18px 4px var(--glow),inset 0 6px 10px rgba(0,0,0,.45)}
.mode-raid>.mode-label{position:absolute;left:0;right:0;bottom:8px;z-index:3;white-space:pre-line;font-size:16px;font-weight:800;text-shadow:0 2px 4px #000,0 0 8px #000;pointer-events:none}`;
function decorateRaid(button) {
  if (!document.getElementById('raidModeCss')) {
    const style = document.head.appendChild(document.createElement('style'));
    style.id = 'raidModeCss';
    style.textContent = RAID_CSS;
  }
  button.classList.add('mode-gloss', 'mode-raid');
  const img = new Image();
  img.alt = '';
  img.className = 'mode-img';
  img.onload = () => {
    const shade = document.createElement('span');
    shade.className = 'mode-shade';
    const label = document.createElement('span');
    label.className = 'mode-label';
    label.textContent = 'Raid Battle\nCO-OP';
    button.replaceChildren(img, shade, label);
    button.classList.add('has-img');
  };
  img.src = 'assets/ui/mode_raid.png';
}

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
    : [['📜', 'ภารกิจ', '#2563eb', missionUrl], ['⚔️', 'Battle', '#ea580c', 'pvp.html'], ['🔥', 'Raid Battle<br>CO-OP', '', 'coop.html']]).forEach(([icon, label, color, url]) => {
    const b = panel.lastChild.appendChild(document.createElement('button'));
    b.type = 'button';
    // ทุกปุ่มกว้างและสูงเท่ากัน (150px = ความสูงปุ่มที่มีรูป)
    b.style.cssText = `flex:1 1 0;min-width:0;height:150px;border-radius:18px;border:2px solid rgba(255,255,255,.6);background:${color};color:#fff;font-size:18px;font-weight:900;cursor:pointer`;
    b.innerHTML = `<div style="font-size:38px">${icon}</div>${label}`;
    if (blocked) b.style.marginTop = '12px';
    b.onclick = () => { location.href = url; };
    if (url === 'coop.html') decorateRaid(b);
  });
  const close = panel.appendChild(document.createElement('button'));
  close.type = 'button';
  close.textContent = '✕ ปิด';
  close.style.cssText = 'margin-top:14px;background:none;border:0;color:#cbd5e1;cursor:pointer';
  const hide = () => box.remove();
  close.onclick = hide;
  box.onclick = e => { if (e.target === box) hide(); };
};
