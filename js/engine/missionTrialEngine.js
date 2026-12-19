/* Missions, Trials & Curses Engine (Verified Patch 2.2.7 — v4.3) */
import { MISSIONS } from '../data/missions.js';
import { addLog, hasMission } from './state.js';

export function applyCurses(s, rawCount, isFlatPorphy) {
  if (rawCount <= 0) return 0;
  if (s.requiemRemainingSec > 0) return 0;

  let count = rawCount;
  if (!isFlatPorphy) {
    if (s.activeTrial && s.activeTrial.id === 'ALL_IN') {
      count *= 2;
    }
    if (hasMission(s, 'INNER_PEACE')) {
      count = Math.max(1, Math.round(count * 0.67));
    }
  }

  const keys = ['HEALTH', 'DAMAGE', 'RESISTANCE', 'RAD_POWER', 'RAD_CHANCE'];
  if (!s._turnCursesAdded) s._turnCursesAdded = [];
  for (let i = 0; i < count; i++) {
    const k = keys[Math.floor(Math.random() * keys.length)];
    s.curseBuckets[k] = (s.curseBuckets[k] || 0) + 1;
    s._turnCursesAdded.push({ key: k, source: isFlatPorphy ? 'Porphyrophobia' : '' });
  }
  s.totalCurses += count;

  if (hasMission(s, 'EQUILIBRIUM')) {
    const added = count * 100;
    const before = s.pendingEquilibriumBonusPct;
    s.pendingEquilibriumBonusPct = Math.min(600, before + added);
    const actualGain = s.pendingEquilibriumBonusPct - before;
    if (actualGain > 0) {
      if (s._turnExtraLines) {
        s._turnExtraLines.push({ text: '[Equilibrium: +' + actualGain + '% Potency tích lũy -> +' + s.pendingEquilibriumBonusPct + '%]', cls: 'curse' });
      }
      addLog(s, '⚡ Equilibrium: +' + actualGain + '% Potency tích lũy (Chờ xả: +' + s.pendingEquilibriumBonusPct + '% vào Blue)', 'curse');
    }
  }

  if (hasMission(s, 'OPAL_OFFERING') && s.boons.length > 0) {
    s.boons.sort((a, b) => a.potencyPct - b.potencyPct);
    const burn = Math.min(s.boons.length, count);
    let opalPulls = 0;
    for (let i = 0; i < burn; i++) {
      const b = s.boons.shift();
      const effP = Math.min(1000, b.potencyPct * (hasMission(s, 'ORPHIONS_GRACE') ? 1.5 : 1.0));
      opalPulls += 1 + 2 * Math.floor(Math.max(0, effP - 100) / 50);
    }
    s.currentPulls += opalPulls;
    advanceObjective(s, 'GAIN_PULLS', opalPulls);
    if (s._turnExtraLines) {
      s._turnExtraLines.push({ text: '[Opal Offering: Đốt ' + burn + ' Boon -> +' + opalPulls + ' Pulls]', cls: 'good' });
    }
    addLog(s, '💎 Opal Offering: Đốt ' + burn + ' Boon -> +' + opalPulls + ' Pulls!', 'good');
  }

  advanceObjective(s, 'GAIN_CURSES', count);
  return count;
}

export function cleanseHighestCurses(s, amount) {
  if (!s._turnCursesRemoved) s._turnCursesRemoved = [];
  let rem = Math.max(0, Math.floor(amount || 0));
  let removed = 0;
  while (rem > 0 && s.totalCurses > 0) {
    let bestK = null;
    let bestV = 0;
    for (const [k, v] of Object.entries(s.curseBuckets)) {
      if (v > bestV) { bestV = v; bestK = k; }
    }
    if (!bestK) break;
    s.curseBuckets[bestK] -= 1;
    s.totalCurses -= 1;
    s._turnCursesRemoved.push({ key: bestK });
    rem--;
    removed++;
  }
  return removed;
}

export function cleanseSpecificCurse(s, key, amount) {
  if (!s._turnCursesRemoved) s._turnCursesRemoved = [];
  const avail = s.curseBuckets[key] || 0;
  const take = Math.min(avail, Math.max(0, Math.floor(amount || 0)));
  for (let i = 0; i < take; i++) {
    s.curseBuckets[key] -= 1;
    s.totalCurses = Math.max(0, s.totalCurses - 1);
    s._turnCursesRemoved.push({ key: key });
  }
  return take;
}

export function advanceObjective(s, objType, amount) {
  if (amount <= 0) return;

  // Interest Scheme passive: every 2 pulls gained -> +1 Flying Chest on next Yellow (max +15)
  if (objType === 'GAIN_PULLS' && hasMission(s, 'INTEREST_SCHEME')) {
    s.interestSchemePullsAcc = (s.interestSchemePullsAcc || 0) + amount;
    const chestsAdd = Math.floor(s.interestSchemePullsAcc / 2);
    if (chestsAdd > 0) {
      s.interestSchemePullsAcc %= 2;
      s.interestSchemeYellowBonus = Math.min(15, (s.interestSchemeYellowBonus || 0) + chestsAdd);
    }
  }

  if (s.activeMission) {
    const m = s.activeMission;
    let match = false;
    if (m.objType === objType) match = true;
    if (m.objType === 'PURPLE_OR_BLUE' && (objType === 'PURPLE_BEACON' || objType === 'BLUE_BEACONS')) match = true;
    if (match) {
      m.progress = Math.min(m.target, m.progress + amount);
      if (m.progress >= m.target) {
        completeMission(s, m);
      }
    }
  }

  if (s.activeTrial) {
    const t = s.activeTrial;
    if (t.objType === objType && t.objType !== 'END_CHALS') {
      t.progress = Math.min(t.target, t.progress + amount);
      if (t.progress >= t.target) {
        completeTrial(s, t);
      }
    }
  }
}

export function completeMission(s, m) {
  s.activeMission = null;
  if (!s.completedMissions.includes(m.id)) {
    s.completedMissions.push(m.id);
  }
  s.chalsSinceMissionDone = 0;
  s.graySeenInCurrentOpenSlot = false;

  const rewards = [];
  if (m.id === 'HIGH_ROLLER') {
    s.endRerolls += 1;
    rewards.push('+1 End Reward Reroll (giữ vĩnh viễn ngay cả khi xóa bằng Dark Gray)');
  } else if (m.id === 'REDEMPTION') {
    s.endSacrifices += 1;
    rewards.push('+1 End Reward Sacrifice (giữ vĩnh viễn ngay cả khi xóa bằng Dark Gray)');
  } else if (m.id === 'REQUIEM') {
    s.requiemRemainingSec = 900;
    rewards.push('Kích hoạt khiên Requiem 15:00 (900s): đóng băng Curse & Scale quái');
  } else {
    rewards.push('Kích hoạt hiệu ứng nội tại: ' + (MISSIONS[m.id] ? MISSIONS[m.id].desc : m.desc));
  }

  s.lastCompletedMissionNotice = {
    challenge: s.challengesCompleted,
    name: m.name,
    rewards: rewards
  };
  addLog(s, '✅ Hoàn thành Mission ' + m.name + ': ' + rewards.join(' | '), 'good');
}

export function completeTrial(s, t) {
  s.activeTrial = null;
  if (!s.completedTrials.includes(t.id)) {
    s.completedTrials.push(t.id);
  }
  const rewards = [];
  if (t.id === 'HUBRIS') {
    s.endRerolls += 1; s.endSacrifices += 1;
    rewards.push('+1 End Reroll & +1 End Sacrifice');
  } else if (t.id === 'ULTIMATE_SACRIFICE') {
    s.endSacrifices += 2;
    rewards.push('+2 End Sacrifices (Toàn bộ Boon đã hoạt động trở lại)');
  } else if (t.id === 'IMPERITIA') {
    s.endSacrifices += 2;
    rewards.push('+2 End Sacrifices (hết phạt +5 Mana Cost)');
  } else if (t.id === 'ADRENALINE_JUNKIE' || t.id === 'SIDE_HUSTLE') {
    s.endRerolls += 2;
    rewards.push('+2 End Reward Rerolls');
  } else if (t.id === 'WARMTH_DEVOURER') {
    s.endRerolls += 1; s.endSacrifices += 1;
    rewards.push('+1 End Reroll & +1 End Sacrifice (dừng trừ 3 Challenges/lượt!)');
  } else if (t.id === 'TREASURY_BILL') {
    const boost = Math.ceil(s.currentPulls * 0.60);
    s.currentPulls += boost;
    rewards.push('+' + boost + ' Pulls (+60%)');
  } else if (t.id === 'LIGHTS_OUT') {
    const radP = s.curseBuckets.RAD_POWER || 0;
    const radC = s.curseBuckets.RAD_CHANCE || 0;
    const totalRad = radP + radC;
    const bonusPulls = totalRad * 3;
    cleanseSpecificCurse(s, 'RAD_POWER', radP);
    cleanseSpecificCurse(s, 'RAD_CHANCE', radC);
    s.currentPulls += bonusPulls;
    rewards.push('Tẩy sạch ' + radP + ' Rad Power + ' + radC + ' Rad Chance -> +' + bonusPulls + ' Pulls');
  } else if (t.id === 'SPREZZATURA') {
    const rr = Math.max(1, Math.floor(s.sprezDelayCounter / 6));
    s.endRerolls += rr;
    rewards.push('+' + rr + ' End Rerolls (2.2.7: 6 chals/RR)');
  } else {
    rewards.push('Kích hoạt hiệu ứng vĩnh viễn: ' + t.desc);
  }

  s.lastCompletedMissionNotice = {
    challenge: s.challengesCompleted,
    name: 'TRIAL: ' + t.name,
    rewards: rewards
  };
  addLog(s, '🏆 Hoàn thành Trial ' + t.name + ': ' + rewards.join(' | '), 'good');
}
