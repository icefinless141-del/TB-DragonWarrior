// การ์ดโปรไฟล์ (รูป กรอบ ชื่อ แรงค์) แบบเดียวกับหน้าแรก สำหรับหน้าอื่น
(() => {
  const read = k => { try { return JSON.parse(localStorage.getItem(k)) || {}; } catch { return {}; } };
  const TIERS = [[1000, 'Master'], [700, 'Diamond'], [450, 'Platinum'], [250, 'Gold'], [100, 'Silver'], [0, 'Bronze']];
  const FRAMES = { gold: '#f59e0b', blue: '#38bdf8', red: '#ef4444', purple: '#a855f7', green: '#22c55e' };
  const badge = document.getElementById('stageLvBadge'), name = document.getElementById('stageAccountName');
  if (!badge || !name) return;
  const info = name.parentElement.parentElement, holder = info.previousElementSibling;
  const inner = holder.firstElementChild, star = inner.innerHTML;
  badge.style.display = 'none';
  info.children[1].style.display = 'none'; // จำนวนตัวละคร/ทีม
  holder.querySelector(':scope > span')?.remove();
  const rank = info.appendChild(document.createElement('div'));
  rank.style.cssText = 'margin-top:4px;display:flex;align-items:center;gap:4px;font:700 11px Kanit,sans-serif;color:#fcd34d';
  let last = '';
  function show() {
    const p = read('GAME_profile'), acc = read('db_rpg_account');
    const pts = Number(read('pvp_rank_' + (acc.accountId || 'guest')).pts) || 0;
    const state = JSON.stringify([p.avatar, p.frame, pts]);
    if (state === last) return;
    last = state;
    inner.innerHTML = star;
    inner.style.overflow = 'hidden';
    if (p.avatar) {
      const img = document.createElement('img');
      img.src = p.avatar; img.alt = ''; img.style.cssText = 'width:100%;height:100%;object-fit:cover;object-position:top';
      inner.replaceChildren(img);
    }
    const color = FRAMES[p.frame] || FRAMES.gold;
    holder.style.background = color; holder.style.boxShadow = `0 0 10px ${color}`;
    const i = TIERS.findIndex(t => pts >= t[0]);
    const icon = document.createElement('img');
    icon.src = `assets/ranks/${TIERS.length - i}R.png`; icon.alt = ''; icon.style.cssText = 'width:18px;height:18px;object-fit:contain';
    rank.replaceChildren(icon, TIERS[i][1]);
  }
  show();
  setInterval(show, 2000);
})();
