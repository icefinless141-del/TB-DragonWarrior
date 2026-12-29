// ===== แท็กตัวละคร และโบนัสท่าตามแท็ก (หน้า addchar) =====
(() => {
  const anchor = document.getElementById('charRarity')?.closest('.grid');
  if (!anchor) return;
  const panel = document.createElement('div');
  panel.style.cssText = 'margin-top:12px;padding:12px;border:1px solid #f59e0b;border-radius:12px;display:grid;grid-template-columns:2fr 1fr;gap:8px;font-size:12px;color:#cbd5e1';
  const field = (id, label, type, wide) => `<label style="${wide ? 'grid-column:1/-1' : ''}">${label}<input id="${id}" type="${type}" ${id === 'charTags' || id.endsWith('Tag') ? 'list="tagList"' : ''} style="width:100%;margin-top:4px;padding:6px;border-radius:8px;border:1px solid #475569;background:#0f172a;color:#fff"></label>`;
  panel.innerHTML = field('charTags', '🏷️ แท็กตัวละคร (คั่นด้วย , เช่น saiyan, android)', 'text', true)
    + field('superTag', 'ท่าไม้ตาย: แรงขึ้นเมื่อศัตรูมีแท็ก', 'text') + field('superPct', 'แรงขึ้น (%)', 'number')
    + field('ultraTag', 'ท่าใหญ่: แรงขึ้นเมื่อศัตรูมีแท็ก', 'text') + field('ultraPct', 'แรงขึ้น (%)', 'number')
    + field('charSize', '📏 ขนาดตัวในฉากต่อสู้ (%) — 100 = ปกติ, ปรับได้ 60–180', 'number', true)
    + field('chargePct', '⚡ ท่าไม้ตายเป็นท่าชาร์จ: เพิ่มท่าใหญ่ครั้งละ (%) — 0 = ท่าปกติ', 'number', true)
    + field('chargeMax', 'ชาร์จกี่ครั้งถึงมีคัตซีน', 'number') + field('chargeGuard', 'ตอนชาร์จลดดาเมจ (%)', 'number')
    + field('chargeBanner', 'คัตซีนชาร์จ: แบนเนอร์ลำดับที่', 'text') + field('chargeAfter', 'ภาพต่อลำดับที่', 'text')
    + '<datalist id="tagList"></datalist>';
  anchor.after(panel);
  const $ = id => document.getElementById(id);
  const clean = s => String(s || '').replace(/#/g, '').trim().toLowerCase();

  window.TagEditor = {
    load(c) {
      $('charTags').value = (c.tags || []).join(', ');
      $('chargePct').value = c.attacks?.super?.charge_pct || 0;
      $('chargeMax').value = c.attacks?.super?.charge_max || 3;
      $('chargeGuard').value = c.attacks?.super?.charge_guard ?? 50;
      $('chargeBanner').value = c.attacks?.super?.charge_banner || '';
      $('chargeAfter').value = c.attacks?.super?.charge_after || '';
      $('charSize').value = Math.round(Number(c.scale || 0.275) / 0.275 * 100);
      for (const [p, k] of [['super', 'super'], ['ultra', 'ultra_super']]) {
        $(p + 'Tag').value = c.attacks?.[k]?.bonus_tag || '';
        $(p + 'Pct').value = c.attacks?.[k]?.bonus_pct || '';
      }
      const all = new Set(['saiyan', 'android', 'namekian', 'human', 'frieza force']);
      Object.values(typeof state !== 'undefined' && state.loadedDb || {}).forEach(x => (x.tags || []).forEach(t => all.add(t)));
      $('tagList').replaceChildren(...[...all].map(t => Object.assign(document.createElement('option'), {value: t})));
    }
  };
  const build = window.buildCharacterObject;
  window.buildCharacterObject = () => {
    const obj = build();
    if (obj.attacks?.super) Object.assign(obj.attacks.super, {charge_pct: Number($('chargePct').value) || 0,
      charge_max: Number($('chargeMax').value) || 3, charge_banner: $('chargeBanner').value.trim(), charge_after: $('chargeAfter').value.trim(), charge_guard: Number($('chargeGuard').value) || 0});
    const size = Math.max(60, Math.min(180, Number($('charSize').value) || 100));
    obj.scale = Math.round(0.275 * size / 100 * 1000) / 1000;
    obj.tags = [...new Set($('charTags').value.split(',').map(clean).filter(Boolean))];
    for (const [p, k] of [['super', 'super'], ['ultra', 'ultra_super']]) {
      if (obj.attacks?.[k]) Object.assign(obj.attacks[k], {bonus_tag: clean($(p + 'Tag').value), bonus_pct: Number($(p + 'Pct').value) || 0});
    }
    return obj;
  };
  window.TagEditor.load({});
})();
