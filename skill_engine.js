const VALID_MOVE_MODES = ['damage', 'guard_def', 'heal_team', 'buff_atk_team', 'taunt_self', 'enemy_miss'];

function clampNum(val, min, max, fallback = 0) {
  const n = Number(val);
  if (!Number.isFinite(n)) return fallback;
  return Math.min(max, Math.max(min, n));
}

function sanitizeCharacterId(rawId, fallback = 'char_001') {
  const cleaned = String(rawId ?? '')
    .trim()
    .replace(/[^a-zA-Z0-9_-]/g, '_')
    .replace(/_+/g, '_')
    .replace(/^_+|_+$/g, '');
  return cleaned || fallback;
}

function ensureFighterBuffState(fighter) {
  fighter.tempAtkMult = typeof fighter.tempAtkMult === 'number' ? fighter.tempAtkMult : 1;
  fighter.tempDefMult = typeof fighter.tempDefMult === 'number' ? fighter.tempDefMult : 1;
  fighter.tempCritRate = fighter.tempCritRate || 0;
  fighter.tempCritDmg = fighter.tempCritDmg || 0;
  fighter.tempDodgeRate = fighter.tempDodgeRate || 0;
  fighter.tempDmgReductionPct = fighter.tempDmgReductionPct || 0;
  fighter.enemyMissRatePct = fighter.enemyMissRatePct || 0;
  fighter.enemyAtkDebuffPct = fighter.enemyAtkDebuffPct || 0;
  fighter.isTaunting = Boolean(fighter.isTaunting);
  fighter.tauntExpiresAtTurn = fighter.tauntExpiresAtTurn ?? null;
  fighter.activeSkillEffects = Array.isArray(fighter.activeSkillEffects) ? fighter.activeSkillEffects : [];
}

function syncFighterTauntState(fighter, currentTurn) {
  if (fighter.tauntExpiresAtTurn !== null && fighter.tauntExpiresAtTurn !== undefined && currentTurn > fighter.tauntExpiresAtTurn) {
    fighter.isTaunting = false;
    fighter.tauntExpiresAtTurn = null;
  }
}

function expireSkillEffectsOnTurn(fighter, currentTurn) {
  if (!fighter) return [];
  ensureFighterBuffState(fighter);

  const turn = Math.max(1, Math.round(clampNum(currentTurn, 1, 9999, 1)));
  syncFighterTauntState(fighter, turn);

  const remaining = [];
  const expiredLogs = [];

  for (const eff of fighter.activeSkillEffects) {
    if (eff.expiresAtTurn !== null && eff.expiresAtTurn !== undefined && turn > eff.expiresAtTurn) {
      fighter.tempAtkMult = Math.max(0, Number(((fighter.tempAtkMult || 1) - (eff.atkBonus || 0)).toFixed(6)));
      fighter.tempDefMult = Math.max(0, Number(((fighter.tempDefMult || 1) - (eff.defBonus || 0)).toFixed(6)));
      fighter.tempCritRate = Math.max(0, (fighter.tempCritRate || 0) - (eff.critRateBonus || 0));
      fighter.tempCritDmg = Math.max(0, Number(((fighter.tempCritDmg || 0) - (eff.critDmgBonus || 0)).toFixed(6)));
      fighter.tempDodgeRate = Math.max(0, (fighter.tempDodgeRate || 0) - (eff.dodgeRateBonus || 0));
      fighter.tempDmgReductionPct = Math.max(0, (fighter.tempDmgReductionPct || 0) - (eff.dmgReductionBonus || 0));
      fighter.enemyMissRatePct = Math.max(0, (fighter.enemyMissRatePct || 0) - (eff.enemyMissBonus || 0));
      fighter.enemyAtkDebuffPct = Math.max(0, (fighter.enemyAtkDebuffPct || 0) - (eff.enemyAtkDebuffBonus || 0));

      expiredLogs.push({
        skillName: eff.skillName,
        expiredAtTurn: turn,
        summary: `หมดอายุเอฟเฟกต์เมื่อขึ้นเทิร์นที่ ${turn} (สิ้นสุดที่เทิร์น ${eff.expiresAtTurn})`
      });
    } else {
      remaining.push(eff);
    }
  }

  fighter.activeSkillEffects = remaining;
  return expiredLogs;
}

function applyMoveActionEffect(attackConfig, caster, context = {}) {
  if (!caster || !attackConfig || typeof attackConfig !== 'object') {
    return { triggered: false, mode: 'damage', multiplier: 1, summary: '' };
  }

  ensureFighterBuffState(caster);
  const currentTurn = Math.max(1, Math.round(clampNum(context.turnNumber, 1, 9999, 1)));
  const eff = (attackConfig.action_effect && typeof attackConfig.action_effect === 'object')
    ? attackConfig.action_effect
    : null;

  const mode = VALID_MOVE_MODES.includes(eff?.mode) ? eff.mode : 'damage';
  const turns = Math.max(1, Math.round(clampNum(eff?.turns, 1, 10, 2)));
  const expiresAtTurn = currentTurn + turns - 1;
  const val = clampNum(eff?.value, 0, 800, mode === 'damage' ? clampNum(attackConfig.multiplier, 0, 50, 1) * 100 : 0);
  const extraVal = clampNum(eff?.extra_value, 0, 100, 0);
  const target = String(eff?.target || (mode === 'heal_team' || mode === 'buff_atk_team' ? 'all_allies' : mode === 'enemy_miss' ? 'all_enemies' : mode === 'damage' ? 'enemy' : 'self'));
  const note = String(eff?.note || '').trim();

  const allies = Array.isArray(context.allies) && context.allies.length > 0
    ? context.allies.filter(a => a && (a.currentHp ?? 1) > 0)
    : [caster];
  const enemies = Array.isArray(context.enemies)
    ? context.enemies.filter(e => e && (e.currentHp ?? 1) > 0)
    : [];

  const logs = [];
  let multiplier = mode === 'damage' ? clampNum(val / 100, 0, 50, clampNum(attackConfig.multiplier, 0, 50, 1)) : 0;

  if (mode === 'damage') {
    logs.push(`⚔️ โจมตีดาเมจ ${val}% (${multiplier.toFixed(2)}x) เป้าหมาย: ${target}`);
    if (extraVal > 0) logs.push(`🔪 เจาะเกราะ/ลดป้องกันเสริม +${extraVal}%`);
  } else if (mode === 'guard_def') {
    const defInc = val / 100;
    caster.tempDefMult = Number(((caster.tempDefMult || 1) + defInc).toFixed(6));
    caster.tempDmgReductionPct = Math.min(90, (caster.tempDmgReductionPct || 0) + extraVal);
    caster.activeSkillEffects.push({
      skillName: attackConfig.name || 'Guard Stance',
      startedTurn: currentTurn,
      durationTurns: turns,
      expiresAtTurn,
      defBonus: defInc,
      dmgReductionBonus: extraVal
    });
    logs.push(`🛡️ ตั้งการ์ด DEF +${val}%${extraVal > 0 ? ` และลดดาเมจที่รับ +${extraVal}%` : ''} (${turns} เทิร์น, สิ้นสุดเทิร์น ${expiresAtTurn})`);
  } else if (mode === 'heal_team') {
    const defInc = extraVal / 100;
    const targets = target === 'self' ? [caster] : allies;
    targets.forEach((ally) => {
      ensureFighterBuffState(ally);
      if ((ally.maxHp ?? 0) > 0) {
        const healAmt = Math.round(ally.maxHp * (val / 100));
        const beforeHp = ally.currentHp ?? ally.maxHp;
        ally.currentHp = Math.min(ally.maxHp, beforeHp + healAmt);
        logs.push(`💚 ฟื้นฟู HP ${ally.name || 'เพื่อนร่วมทีม'} +${val}% (+${ally.currentHp - beforeHp})`);
      }
      if (extraVal > 0) {
        ally.tempDefMult = Number(((ally.tempDefMult || 1) + defInc).toFixed(6));
        ally.activeSkillEffects.push({
          skillName: attackConfig.name || 'Team Heal',
          startedTurn: currentTurn,
          durationTurns: turns,
          expiresAtTurn,
          defBonus: defInc
        });
      }
    });
    if (extraVal > 0) logs.push(`🛡️ บัพ DEF แถม +${extraVal}% (${turns} เทิร์น, สิ้นสุดเทิร์น ${expiresAtTurn})`);
  } else if (mode === 'buff_atk_team') {
    const atkInc = val / 100;
    const targets = target === 'self' ? [caster] : allies;
    targets.forEach((ally) => {
      ensureFighterBuffState(ally);
      ally.tempAtkMult = Number(((ally.tempAtkMult || 1) + atkInc).toFixed(6));
      ally.tempCritRate = Math.min(100, (ally.tempCritRate || 0) + extraVal);
      ally.activeSkillEffects.push({
        skillName: attackConfig.name || 'Team ATK Buff',
        startedTurn: currentTurn,
        durationTurns: turns,
        expiresAtTurn,
        atkBonus: atkInc,
        critRateBonus: extraVal
      });
    });
    logs.push(`🔥 บัพ ATK ทั้งทีม +${val}%${extraVal > 0 ? ` และ Crit Rate +${extraVal}%` : ''} (${turns} เทิร์น, สิ้นสุดเทิร์น ${expiresAtTurn})`);
  } else if (mode === 'taunt_self') {
    const defInc = val / 100;
    caster.isTaunting = true;
    caster.tauntExpiresAtTurn = expiresAtTurn;
    caster.tempDefMult = Number(((caster.tempDefMult || 1) + defInc).toFixed(6));
    caster.tempDmgReductionPct = Math.min(90, (caster.tempDmgReductionPct || 0) + extraVal);
    caster.activeSkillEffects.push({
      skillName: attackConfig.name || 'Taunt Stance',
      startedTurn: currentTurn,
      durationTurns: turns,
      expiresAtTurn,
      defBonus: defInc,
      dmgReductionBonus: extraVal
    });
    logs.push(`📣 ยั่วยุให้ศัตรูโจมตีตัวเอง + DEF +${val}%${extraVal > 0 ? ` / ลดดาเมจ +${extraVal}%` : ''} (${turns} เทิร์น, สิ้นสุดเทิร์น ${expiresAtTurn})`);
  } else if (mode === 'enemy_miss') {
    const targets = target === 'single_enemy' ? enemies.slice(0, 1) : enemies;
    targets.forEach((enemy) => {
      ensureFighterBuffState(enemy);
      enemy.enemyMissRatePct = Math.min(95, (enemy.enemyMissRatePct || 0) + val);
      enemy.enemyAtkDebuffPct = Math.min(90, (enemy.enemyAtkDebuffPct || 0) + extraVal);
      enemy.activeSkillEffects.push({
        skillName: attackConfig.name || 'Blind / Miss',
        startedTurn: currentTurn,
        durationTurns: turns,
        expiresAtTurn,
        enemyMissBonus: val,
        enemyAtkDebuffBonus: extraVal
      });
    });
    logs.push(`🌫️ ทำให้ศัตรูตีพลาดโอกาส ${val}%${extraVal > 0 ? ` และลด ATK ศัตรู ${extraVal}%` : ''} (${turns} เทิร์น, สิ้นสุดเทิร์น ${expiresAtTurn})`);
  }

  if (note) logs.push(`📝 ${note}`);

  return {
    triggered: true,
    mode,
    multiplier,
    turns,
    expiresAtTurn,
    summary: logs.join(' | ')
  };
}

function matchesCharacterIdentifier(targetStr, candidates = []) {
  const cleanTarget = String(targetStr || '').trim().toLowerCase();
  if (!cleanTarget) return false;
  return candidates.some((c) => {
    if (!c) return false;
    if (typeof c === 'string') return c.trim().toLowerCase() === cleanTarget;
    const cName = String(c.name || '').trim().toLowerCase();
    const cId = String(c.id || '').trim().toLowerCase();
    return cName === cleanTarget || cId === cleanTarget;
  });
}

function applySpecialSkill(triggerType, fighter, context = {}) {
  if (!fighter) return [];
  const skills = Array.isArray(fighter.special_skills)
    ? fighter.special_skills
    : (fighter.special_skill ? [fighter.special_skill] : []);
  if (!skills.length) return [];

  ensureFighterBuffState(fighter);
  const results = [];

  for (const skill of skills) {
    if (!skill || skill.trigger === 'none') continue;

    let conditionMet = false;
    if (skill.trigger === triggerType) {
      if (skill.trigger === 'on_ally_name_in_team') {
        conditionMet = matchesCharacterIdentifier(skill.target_char_name, context.allyMembers || context.allyNames || []);
      } else if (skill.trigger === 'on_ally_name_ko') {
        const koAlly = context.koAlly || context.koAllyName;
        conditionMet = matchesCharacterIdentifier(skill.target_char_name, Array.isArray(koAlly) ? koAlly : [koAlly]);
      } else {
        conditionMet = true;
      }
    } else if (skill.trigger === 'on_ally_name_in_team' && triggerType === 'check_field_state') {
      conditionMet = matchesCharacterIdentifier(skill.target_char_name, context.allyMembers || context.allyNames || []);
    } else if (skill.trigger === 'on_enemy_count_1' && triggerType === 'check_field_state' && context.enemyCount === 1) {
      conditionMet = true;
    } else if (skill.trigger === 'on_enemy_count_2' && triggerType === 'check_field_state' && context.enemyCount === 2) {
      conditionMet = true;
    } else if (skill.trigger === 'on_enemy_count_3' && triggerType === 'check_field_state' && context.enemyCount === 3) {
      conditionMet = true;
    } else if (skill.trigger === 'on_last_ally_alive' && triggerType === 'check_field_state' && context.allyAliveCount === 1) {
      conditionMet = true;
    } else if (skill.trigger === 'on_first_attacker' && triggerType === 'on_attack' && context.attackOrder === 'first') {
      conditionMet = true;
    } else if (skill.trigger === 'on_last_attacker' && triggerType === 'on_attack' && context.attackOrder === 'last') {
      conditionMet = true;
    }

    if (!conditionMet) continue;

    fighter._skillCounts = fighter._skillCounts || {};
    const usedCount = fighter._skillCounts[skill.name] || 0;
    const maxTriggers = Math.round(clampNum(skill.max_triggers, 0, 99, 0));
    if (maxTriggers > 0 && usedCount >= maxTriggers) continue;

    if (skill.trigger === 'on_low_hp') {
      const threshold = clampNum(skill.hp_threshold_pct, 0, 100, 40);
      const maxHp = Math.max(1, clampNum(fighter.maxHp, 1, 9999999, 1));
      const hpRatioPct = (clampNum(fighter.currentHp, 0, maxHp, 0) / maxHp) * 100;
      if (hpRatioPct > threshold) continue;
    }

    const delayTurns = Math.round(clampNum(skill.delay_turns, 0, 20, 0));
    if (delayTurns > 0) {
      fighter._skillDelayProgress = fighter._skillDelayProgress || {};
      const currentProgress = (fighter._skillDelayProgress[skill.name] || 0) + 1;
      fighter._skillDelayProgress[skill.name] = currentProgress;
      if (currentProgress < delayTurns) {
        results.push({
          pending: true,
          skillName: skill.name,
          summary: `เข้าเงื่อนไขแล้ว! รอสะสมเทิร์น (${currentProgress}/${delayTurns} เทิร์น)`
        });
        continue;
      }
    }

    let triggered = false;
    const logs = [];
    const durationTurns = Math.round(clampNum(skill.effect_duration_turns, 0, 50, 0));
    const currentTurn = Math.max(1, Math.round(clampNum(context.turnNumber, 1, 9999, 1)));
    const expiresAtTurn = durationTurns > 0 ? (currentTurn + durationTurns - 1) : null;

    let appliedAtkBonus = 0;
    let appliedCritRateBonus = 0;
    let appliedCritDmgBonus = 0;
    let appliedDodgeRateBonus = 0;

    if (skill.trigger === 'on_ally_name_in_team') {
      logs.push(`🤝 มีตัวละคร "${skill.target_char_name}" อยู่ในทีม`);
      triggered = true;
    }
    if (skill.trigger === 'on_ally_name_ko') {
      logs.push(`💔 ตัวละคร "${skill.target_char_name}" ในทีมถูก KO!`);
      triggered = true;
    }
    if (skill.trigger === 'on_ko') {
      logs.push('💀 ทริกเกอร์ตอนถูก KO (HP = 0)');
      triggered = true;
    }

    if (skill.cutscene && skill.cutscene.enabled) {
      logs.push(`🎬 คัตซีนสกิล: "${skill.cutscene.banner_text || skill.name}"`);
      if (typeof context.onTriggerCutscene === 'function') context.onTriggerCutscene(skill);
      triggered = true;
    }

    const healPct = clampNum(skill.heal_hp_pct, 0, 100, 0);
    if (healPct > 0 && (fighter.maxHp ?? 0) > 0 && (fighter.currentHp ?? 0) > 0) {
      const healAmt = Math.round(fighter.maxHp * (healPct / 100));
      const beforeHp = fighter.currentHp;
      fighter.currentHp = Math.min(fighter.maxHp, fighter.currentHp + healAmt);
      logs.push(`💚 ฟื้นฟู HP +${healPct}% (+${fighter.currentHp - beforeHp})`);
      triggered = true;
    }

    const enemyDmgPct = clampNum(skill.enemy_hp_dmg_pct, 0, 100, 0);
    if (enemyDmgPct > 0 && Array.isArray(context.enemies)) {
      const aliveEnemies = context.enemies.filter(e => e && (e.currentHp ?? 0) > 0 && (e.maxHp ?? 0) > 0);
      const targets = skill.enemy_target === 'single_enemy' ? aliveEnemies.slice(0, 1) : aliveEnemies;
      targets.forEach(enemy => {
        const dmg = Math.round(enemy.maxHp * (enemyDmgPct / 100));
        enemy.currentHp = Math.max(0, enemy.currentHp - dmg);
        logs.push(`💥 ลด HP ${enemy.name || 'ศัตรู'} -${enemyDmgPct}% (-${dmg})`);
      });
      triggered = true;
    }

    const cleanTransformId = sanitizeCharacterId(skill.transform_to_id || '', '');
    if (skill.effect_type === 'transform_character' && cleanTransformId) {
      logs.push(`🔄 เปลี่ยนตัวละครเป็น [${cleanTransformId}]`);
      if (typeof context.onTransformCharacter === 'function') context.onTransformCharacter(fighter, cleanTransformId);
      triggered = true;
    }

    const valPct = clampNum(skill.value_pct, 0, 500, 0);
    if (skill.effect_type === 'dodge_rate_boost' && valPct > 0) {
      fighter.tempDodgeRate = Math.min(95, (fighter.tempDodgeRate || 0) + valPct);
      appliedDodgeRateBonus += valPct;
      logs.push(`💨 อัตราการหลบหลีก +${valPct}%`);
      triggered = true;
    } else if (skill.effect_type === 'counter_ki' && valPct > 0 && typeof context.incomingDamage === 'number') {
      context.incomingDamage = Math.round(context.incomingDamage * (1 - valPct / 100));
      logs.push(`🛡️ ลดดาเมจ ${valPct}% (เหลือ ${context.incomingDamage})`);
      triggered = true;
    } else if (valPct > 0) {
      const atkInc = valPct / 100;
      fighter.tempAtkMult = Number(((fighter.tempAtkMult || 1) + atkInc).toFixed(6));
      appliedAtkBonus += atkInc;
      logs.push(`⚔️ ATK +${valPct}%`);
      triggered = true;
    }

    const critBonus = clampNum(skill.crit_bonus_pct, 0, 100, 0);
    const critDmgBonus = clampNum(skill.crit_dmg_bonus, 0, 10, 0);
    const kiGain = Math.round(clampNum(skill.ki_gain, 0, 500, 0));

    if (critBonus > 0) {
      fighter.tempCritRate = Math.min(100, (fighter.tempCritRate || 0) + critBonus);
      appliedCritRateBonus += critBonus;
      logs.push(`🎯 Crit Rate +${critBonus}%`);
      triggered = true;
    }
    if (critDmgBonus > 0) {
      fighter.tempCritDmg = Number(((fighter.tempCritDmg || 0) + critDmgBonus).toFixed(6));
      appliedCritDmgBonus += critDmgBonus;
      logs.push(`💥 Crit DMG +${critDmgBonus}x`);
      triggered = true;
    }
    if (kiGain > 0) {
      fighter.ki = (fighter.ki || 0) + kiGain;
      logs.push(`⚡ Ki +${kiGain}`);
      triggered = true;
    }

    if (triggered) {
      fighter._skillCounts[skill.name] = usedCount + 1;
      if (durationTurns > 0) {
        fighter.activeSkillEffects.push({
          skillName: skill.name,
          startedTurn: currentTurn,
          durationTurns,
          expiresAtTurn,
          atkBonus: appliedAtkBonus,
          critRateBonus: appliedCritRateBonus,
          critDmgBonus: appliedCritDmgBonus,
          dodgeRateBonus: appliedDodgeRateBonus
        });
        logs.push(`⏱️ สิ้นสุดเอ็ฟเฟ็คที่เทิร์น ${expiresAtTurn} (${durationTurns} เทิร์น)`);
      } else {
        logs.push('♾️ เอ็ฟเฟ็คถาวร (0 เทิร์น)');
      }
      results.push({ pending: false, skillName: skill.name, expiresAtTurn, summary: logs.join(' | ') });
    }
  }

  return results;
}

if (typeof window !== 'undefined') {
  Object.assign(window, {
    VALID_MOVE_MODES,
    ensureFighterBuffState,
    syncFighterTauntState,
    expireSkillEffectsOnTurn,
    applyMoveActionEffect,
    matchesCharacterIdentifier,
    applySpecialSkill
  });
}

// ===== สกิลสถานะ: ไคโอเคน / เคาน์เตอร์ / สตั๊น / พิษ / ดูด KI =====
const STATUS_SKILL_MODES = ['kaioken', 'counter', 'stun', 'poison', 'ki_drain'];
const SkillFx = {
  modeOf(cfg) {
    const m = (cfg?.action_effect || cfg?.actionEffect)?.mode;
    return STATUS_SKILL_MODES.includes(m) ? m : null;
  },
  // เรียกก่อนคำนวณดาเมจ: บัพใส่ตัวเอง
  applySelf(cfg, unit, turn, pop) {
    const mode = this.modeOf(cfg), e = cfg?.action_effect || cfg?.actionEffect;
    const turns = Math.max(1, Number(e?.turns) || 1);
    if (mode === 'kaioken') {
      unit.kaioken = { turns, pct: Math.max(0, Number(e.value) || 0) };
      pop(unit, 'ไคโอเคน!', '#ef4444');
    } else if (mode === 'counter') {
      unit.counter = { turns, pct: Math.max(0, Number(e.value) || 0) };
      const dodge = Math.max(0, Number(e.extra_value) || 0);
      ensureFighterBuffState(unit);
      // ใช้ซ้ำจะไม่ทบโบนัสหลบ
      unit.activeSkillEffects.filter(x => x.isCounter).forEach(x => {
        unit.tempDodgeRate = Math.max(0, unit.tempDodgeRate - x.dodgeRateBonus);
      });
      unit.activeSkillEffects = unit.activeSkillEffects.filter(x => !x.isCounter);
      unit.tempDodgeRate += dodge;
      unit.activeSkillEffects.push({ isCounter: true, skillName: cfg.name || 'Counter', expiresAtTurn: turn + turns - 1, dodgeRateBonus: dodge });
      pop(unit, 'ตั้งท่าเคาน์เตอร์', '#38bdf8');
    }
  },
  // เรียกหลังตีโดน: สตั๊น / พิษ / ดูด KI
  applyHit(cfg, targets, allies, pop) {
    const mode = this.modeOf(cfg), e = cfg?.action_effect || cfg?.actionEffect;
    const val = Math.max(0, Number(e?.value) || 0), turns = Math.max(1, Number(e?.turns) || 1);
    if (mode === 'stun') {
      targets.filter(t => t.hp > 0 && Math.random() * 100 < val).forEach(t => {
        t.stunTurns = Math.max(t.stunTurns || 0, turns);
        pop(t, `สตั๊น ${turns} เทิร์น`, '#fde047');
      });
    } else if (mode === 'poison') {
      targets.filter(t => t.hp > 0).forEach(t => {
        t.poison = { pct: val, turns };
        pop(t, `ติดพิษ ${turns} เทิร์น`, '#a855f7');
      });
    } else if (mode === 'ki_drain') {
      let total = 0;
      targets.forEach(t => {
        const amt = Math.min(t.ki || 0, Math.round((t.maxKi || 0) * val / 100));
        if (amt > 0) { t.ki -= amt; total += amt; pop(t, `-${amt} KI`, '#f87171'); }
      });
      const team = allies.filter(a => a.hp > 0);
      const share = team.length ? Math.floor(total / team.length) : 0;
      if (share > 0) team.forEach(a => {
        a.ki = Math.min(a.maxKi, (a.ki || 0) + share);
        pop(a, `+${share} KI`, '#22d3ee');
      });
    }
  },
  // เรียกตอนจบรอบ: คืนรายชื่อตัวที่ตายจากพิษ
  tick(units, pop) {
    const dead = [];
    units.filter(u => u && u.hp > 0).forEach(u => {
      if (u.poison) {
        const d = Math.round(u.maxHp * u.poison.pct / 100);
        u.hp = Math.max(0, u.hp - d);
        pop(u, `พิษ -${d}`, '#a855f7');
        if (--u.poison.turns <= 0) u.poison = null;
      }
      if (u.hp > 0 && u.kaioken) {
        const d = Math.round(u.maxHp * u.kaioken.pct / 100);
        u.hp = Math.max(1, u.hp - d); // ไคโอเคนไม่ทำให้ตาย เหลือขั้นต่ำ 1
        pop(u, `ไคโอเคน -${d}`, '#ef4444');
        if (--u.kaioken.turns <= 0) u.kaioken = null;
      }
      if (u.counter && --u.counter.turns <= 0) u.counter = null;
      u.currentHp = u.hp;
      if (u.hp <= 0) dead.push(u);
    });
    return dead;
  }
};
window.SkillFx = SkillFx;
