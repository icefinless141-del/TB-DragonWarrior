// ===== ช่องใส่แท็กแบบป้าย: มีรายการแนะนำจากแท็กที่เคยใช้ =====
(() => {
  const KEY = 'db_rpg_tag_list', known = new Set();
  const clean = s => String(s || '').replace(/[#,]/g, '').trim().toLowerCase();
  const read = k => { try { return JSON.parse(localStorage.getItem(k)) || []; } catch { return []; } };
  const learn = list => list.map(clean).filter(Boolean).forEach(x => known.add(x));
  learn(read(KEY));
  learn(read('db_rpg_tag_rules').flatMap(r => [r.tag, r.vsTag, r.defTag]));
  fetch('characters_db.json', {cache: 'no-store'}).then(r => r.json())
    .then(db => learn(Object.values(db.characters || db).flatMap(c => c.tags || []))).catch(() => {});
  document.head.appendChild(document.createElement('style')).textContent = `
.ti-wrap{position:relative;display:flex;flex-wrap:wrap;gap:5px;align-items:center;margin-top:4px;padding:5px;border-radius:8px;border:1px solid #475569;background:#0f172a}
.ti-chip{display:inline-flex;align-items:center;gap:5px;background:linear-gradient(#ffa726,#f4511e);color:#000;border-radius:999px;padding:2px 10px;font:700 12px Kanit,sans-serif}
.ti-chip b{cursor:pointer}
.ti-input{flex:1;min-width:80px;background:transparent;border:0;color:#fff;font-size:12px;outline:none;padding:3px}
.ti-list{position:absolute;left:0;right:0;top:100%;z-index:60;max-height:180px;overflow:auto;background:#111a38;border:1px solid #ffa726;border-radius:8px;display:none}
.ti-list div{padding:6px 10px;cursor:pointer;color:#fff;font-size:12px}.ti-list div:hover{background:#334155}`;

  function enhance(source) {
    source.dataset.tiDone = '1';
    const single = source.id !== 'charTags';
    const wrap = document.createElement('div'); wrap.className = 'ti-wrap';
    const input = Object.assign(document.createElement('input'), {className: 'ti-input', autocomplete: 'off'});
    const list = Object.assign(document.createElement('div'), {className: 'ti-list'});
    source.style.display = 'none';
    source.after(wrap);
    let shown = null;
    const values = () => source.value.split(',').map(clean).filter(Boolean);
    const set = next => {
      source.value = next.join(', ');
      draw();
      source.dispatchEvent(new Event('input', {bubbles: true}));
      source.dispatchEvent(new Event('change', {bubbles: true}));
    };
    const add = text => {
      const tag = clean(text);
      input.value = '';
      list.style.display = 'none';
      if (!tag) return;
      learn([tag]);
      localStorage.setItem(KEY, JSON.stringify([...known]));
      set(single ? [tag] : [...new Set([...values(), tag])]);
    };
    function draw() {
      shown = source.value;
      wrap.replaceChildren(...values().map(tag => {
        const chip = Object.assign(document.createElement('span'), {className: 'ti-chip', textContent: tag});
        const x = chip.appendChild(Object.assign(document.createElement('b'), {textContent: '×'}));
        x.onclick = e => { e.preventDefault(); set(values().filter(v => v !== tag)); };
        return chip;
      }), input, list);
      input.placeholder = single && values().length ? 'พิมพ์เพื่อเปลี่ยน' : 'พิมพ์แท็กแล้วกด Enter';
    }
    const suggest = () => {
      const q = clean(input.value);
      const found = [...known].filter(t => t.includes(q) && !values().includes(t)).sort();
      list.replaceChildren(...found.map(tag => {
        const row = Object.assign(document.createElement('div'), {textContent: tag});
        row.onmousedown = e => { e.preventDefault(); add(tag); };
        return row;
      }));
      list.style.display = found.length ? 'block' : 'none';
    };
    input.oninput = e => { e.stopPropagation(); input.value.includes(',') ? add(input.value) : suggest(); };
    input.onchange = e => e.stopPropagation();
    input.onfocus = suggest;
    input.onkeydown = e => { if (e.key === 'Enter' && !e.isComposing) { e.preventDefault(); add(input.value); input.focus(); } };
    input.onblur = () => { if (clean(input.value)) add(input.value); list.style.display = 'none'; };
    draw();
    // ตามค่าที่โค้ดอื่นใส่ให้ (เช่นตอนเปิดตัวละครอีกตัว)
    const sync = setInterval(() => {
      if (!source.isConnected) return clearInterval(sync);
      if (source.value !== shown) draw();
    }, 300);
  }
  setInterval(() => document.querySelectorAll('#charTags, #superTag, #ultraTag, input[data-taginput]')
    .forEach(el => { if (!el.dataset.tiDone) enhance(el); }), 300);
})();
