// ===== ป้ายแท็กตัวละครทุกหน้า (หน้าจัดทีมแสดงในหน้าต่างสกิล & ค่า) =====
(() => {
  fetch('characters_db.json', {cache: 'no-store'}).then(r => r.json()).then(db => {
    const tags = new Map(Object.values(db.characters || db)
      .filter(c => c?.name && c.tags?.length).map(c => [c.name.trim(), c.tags]));
    const onTeam = /team\.html/.test(location.pathname);
    const party = document.getElementById('partySlotsContainer'), open = new Set();
    document.head.appendChild(document.createElement('style')).textContent = `
.tag-row{display:flex;flex-wrap:wrap;gap:3px;justify-content:center;align-items:center;margin:2px}
.tag-pill{background:linear-gradient(#ffa726,#f4511e);color:#000;border-radius:999px;border:1px solid #ffd180;padding:1px 9px;font:700 9px/1.5 Kanit,sans-serif;white-space:nowrap;cursor:pointer}
.tag-pop{position:fixed;inset:0;z-index:300;background:rgba(2,6,23,.8);display:flex;align-items:center;justify-content:center;padding:16px}
.tag-box{box-sizing:border-box;width:min(100%,340px);max-height:85vh;overflow:auto;background:#111a38;border:2px solid #ffa726;border-radius:18px;padding:12px;text-align:center;color:#fff;font:700 13px Kanit,sans-serif}`;
    // กดแท็ก: แสดงตัวละครทุกตัวที่มีแท็กนี้ ตัวที่ยังไม่มีเป็นสีเทา
    function tagMembers(tag) {
      const read = k => { try { return JSON.parse(localStorage.getItem(k)) || {}; } catch { return {}; } };
      const acc = read('db_rpg_account');
      const per = read('db_rpg_account_data_' + encodeURIComponent(acc.accountId || ''));
      const roster = [per.characters, per.ownedCharacters, acc.characters, acc.ownedCharacters].find(Array.isArray) || [];
      const owned = new Set(roster.map(x => typeof x === 'string' ? x : x?.charId || x?.id));
      const key = v => String(v).replace('#', '').trim().toLowerCase();
      const list = Object.values(db.characters || db).filter(c => c?.tags?.some(x => key(x) === key(tag)))
        .sort((a, b) => owned.has(b.id) - owned.has(a.id));
      const back = document.body.appendChild(Object.assign(document.createElement('div'), {className: 'tag-pop'}));
      const box = back.appendChild(Object.assign(document.createElement('div'), {className: 'tag-box'}));
            box.appendChild(Object.assign(document.createElement('div'), {textContent: `🏷️ ${tag} • มีแล้ว ${list.filter(c => owned.has(c.id)).length}/${list.length}`}));
      const grid = box.appendChild(document.createElement('div'));
      grid.style.cssText = 'display:grid;grid-template-columns:repeat(auto-fill,minmax(68px,1fr));gap:6px;margin:10px 0;max-height:60vh;overflow:auto';
      const colors = {Legendary: '#f59e0b', Epic: '#a855f7', Rare: '#38bdf8', Normal: '#94a3b8'};
      list.forEach(c => {
        const have = owned.has(c.id), color = colors[c.rarity] || '#94a3b8';
        const card = grid.appendChild(document.createElement('div'));
        card.style.cssText = `border:2px solid ${color};border-radius:10px;padding:3px;font-size:9px;line-height:1.35;background:#0f172a;${have ? '' : 'filter:grayscale(1);opacity:.45'}`;
        const img = card.appendChild(document.createElement('img'));
        img.src = c.sprites?.portrait || c.portrait || '';
        img.alt = '';
        img.style.cssText = 'width:100%;height:42px;object-fit:contain;image-rendering:pixelated';
        card.appendChild(Object.assign(document.createElement('div'), {textContent: c.name}));
        card.appendChild(Object.assign(document.createElement('div'), {textContent: c.rarity || ''})).style.color = color;
      });
      const close = box.appendChild(Object.assign(document.createElement('button'), {type: 'button', textContent: 'ปิด'}));
      close.style.cssText = 'width:100%;padding:7px;border-radius:10px;background:#334155;color:#fff';
      back.onclick = e => { e.stopPropagation(); if (e.target === back || e.target === close) back.remove(); };
    }
    document.addEventListener('click', e => {
      const hit = e.target.closest?.('.tag-pill, [data-tag]');
      if (!hit) return;
      e.stopPropagation();
      e.preventDefault();
      tagMembers(hit.dataset.tag || hit.textContent.trim());
    }, true);
    const pill = text => Object.assign(document.createElement('span'), {className: 'tag-pill', textContent: text});
    function markParty() {
      [...party.children].forEach(card => {
        const nameEl = [...card.querySelectorAll('div,span,b,strong,p,h3,h4')].find(el => !el.children.length && tags.has(el.textContent.trim()));
        if (!nameEl || card.querySelector('.tag-toggle')) return;
        const name = nameEl.textContent.trim();
        card.style.position = 'relative';
        const btn = Object.assign(document.createElement('button'), {type: 'button', className: 'tag-toggle'});
        btn.style.cssText = 'margin-left:4px;padding:0 6px;border-radius:999px;background:#111a38;color:#ffa726;font:900 11px/16px sans-serif;flex:none';
        const box = card.appendChild(document.createElement('div'));
        box.className = 'tag-row';
        box.style.cssText = 'position:absolute;left:78px;right:8px;top:30px;z-index:20;justify-content:flex-start;background:rgba(2,6,23,.92);border-radius:10px;padding:4px';
        tags.get(name).forEach(x => box.appendChild(pill(x)));
        const draw = () => { btn.textContent = open.has(name) ? '▴' : '▾'; btn.title = 'แสดง/ซ่อนแท็ก'; box.style.display = open.has(name) ? 'flex' : 'none'; };
        btn.onclick = e => { e.stopPropagation(); open.has(name) ? open.delete(name) : open.add(name); draw(); };
        draw();
        nameEl.after(btn);
      });
    }
    // ฉากต่อสู้: ดูข้อมูลศัตรู
    function enemyInfo() {
      const back = document.body.appendChild(Object.assign(document.createElement('div'), {className: 'tag-pop'}));
      const box = back.appendChild(Object.assign(document.createElement('div'), {className: 'tag-box'}));
      box.style.cssText = 'width:min(100%,360px);max-height:85vh;overflow:auto;text-align:left;font-size:12px';
      const add = (parent, text, css) => { const d = parent.appendChild(document.createElement('div')); d.textContent = text; d.style.cssText = css || ''; return d; };
      add(box, '🔍 ข้อมูลศัตรู', 'font-size:15px;color:#ffd54a');
      (window.battleState?.enemies || []).forEach(u => {
        const c = Object.values(window.CHARACTERS_DB?.characters || window.CHARACTERS_DB || {}).find(x => x?.id === u.dbId) || {};
        const card = add(box, '', 'margin-top:8px;padding:8px;border:1px solid #334155;border-radius:12px;font-weight:400');
        add(card, `${u.name}${u.lv || u.level ? ` • LV ${u.lv || u.level}` : ''}${u.hp <= 0 ? ' • KO' : ''}`, 'font-weight:800');
        add(card, `HP ${Math.round(u.hp)}/${u.maxHp} • ATK ${u.atk} • DEF ${u.def} • KI ${Math.round(u.ki || 0)}/${u.maxKi || 0}`, 'color:#86efac');
        const row = add(card, ''); row.className = 'tag-row'; row.style.justifyContent = 'flex-start';
        (c.tags || []).forEach(x => row.appendChild(pill(x)));
        add(card, 'ท่า: ' + Object.values(c.attacks || {}).map(a => a.name).filter(Boolean).join(', '), 'color:#7dd3fc');
        (c.special_skills || []).forEach(s => add(card, `✨ ${s.name}: ${s.description || '-'}`, 'margin-top:4px;color:#cbd5e1'));
      });
      const close = box.appendChild(Object.assign(document.createElement('button'), {type: 'button', textContent: 'ปิด'}));
      close.style.cssText = 'margin-top:10px;width:100%;padding:7px;border-radius:10px;background:#334155;color:#fff';
      back.onclick = e => { if (e.target === back || e.target === close) back.remove(); };
    }
    const arena = document.getElementById('topArena');
    if (arena) {
      const btn = arena.appendChild(Object.assign(document.createElement('button'), {type: 'button', textContent: '🔍 ศัตรู'}));
      btn.style.cssText = 'position:absolute;top:10px;right:10px;z-index:21;padding:4px 10px;border-radius:999px;border:1px solid #ffa726;background:rgba(2,6,23,.85);color:#fff;font:700 11px Kanit,sans-serif';
      btn.onclick = enemyInfo;
    }
    // หน้ากาชา: เฉพาะการ์ดในตู้ ใช้ปุ่มมุมการ์ด (ไม่เพิ่มความสูง ไม่ดันปุ่มเปิดกาชา)
    const track = document.getElementById('machineTrack');
    function characterTags(name) {
      const back = document.body.appendChild(Object.assign(document.createElement('div'), {className: 'tag-pop'}));
      const box = back.appendChild(Object.assign(document.createElement('div'), {className: 'tag-box'}));
      box.appendChild(Object.assign(document.createElement('div'), {textContent: name}));
      const row = box.appendChild(Object.assign(document.createElement('div'), {className: 'tag-row'}));
      row.style.margin = '12px 0';
      tags.get(name).forEach(x => row.appendChild(pill(x)));
      const close = box.appendChild(Object.assign(document.createElement('button'), {type: 'button', textContent: 'ปิด'}));
      close.style.cssText = 'width:100%;padding:7px;border-radius:10px;background:#334155;color:#fff';
      back.onclick = e => { if (e.target === back || e.target === close) back.remove(); };
    }
    function markGacha() {
      track.querySelectorAll('div,span,b,strong,p,h3,h4').forEach(el => {
        const name = el.children.length ? '' : el.textContent.trim();
        const card = el.parentElement;
        if (!tags.has(name) || card.querySelector(':scope > .tag-corner')) return;
        card.style.position = 'relative';
        const btn = card.appendChild(Object.assign(document.createElement('button'), {type: 'button', className: 'tag-corner', textContent: '🏷️', title: 'ดูแท็ก'}));
        btn.style.cssText = 'position:absolute;top:4px;right:4px;z-index:5;width:24px;height:24px;padding:0;border-radius:999px;background:#f4511e;font-size:12px;line-height:1';
        btn.onclick = e => { e.stopPropagation(); characterTags(name); };
      });
    }
    // หน้าอื่น: ป้ายใต้ชื่อ
    const mark = () => {
      if (party) return markParty();
      if (track) return markGacha();
      // หน้าจัดทีมแสดงป้ายเฉพาะในหน้าต่าง "สกิล & ค่า"
      const root = onTeam ? document.getElementById('charDetailModal') : document.body;
      if (!root) return;
      document.querySelectorAll('.tag-row').forEach(row => {
        if (!row.closest('.tag-pop') && row.previousElementSibling?.textContent.trim() !== row.dataset.name) row.remove();
      });
      root.querySelectorAll('div,span,b,strong,p,h2,h3,h4').forEach(el => {
        const name = el.children.length ? '' : el.textContent.trim();
        if (!tags.has(name) || el.nextElementSibling?.classList.contains('tag-row')) return;
        const row = document.createElement('div');
        row.className = 'tag-row';
        row.dataset.name = name;
        tags.get(name).forEach(x => row.appendChild(pill(x)));
        if (onTeam) row.style.justifyContent = 'flex-start';
        el.after(row);
      });
    };
    let queued = false;
    new MutationObserver(() => {
      if (queued) return;
      queued = true;
      requestAnimationFrame(() => { queued = false; mark(); });
    }).observe(document.body, {childList: true, subtree: true, characterData: true});
    mark();
  }).catch(e => console.warn('[tags] โหลด characters_db.json ไม่ได้', e));
})();
