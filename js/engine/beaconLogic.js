/* Beacon Offer Generator, Spawn Gates & Core Challenge Loop (ES Module — v4.1) */
import { CALIB } from '../data/calibration.js';
import { BEACONS } from '../data/beacons.js';
import { MISSIONS, formatObjective, rollMissionTarget } from '../data/missions.js';
import { TRIALS } from '../data/trials.js';
import { BOONS } from '../data/boons.js';
import {
  clamp, hasMission, hasTrialDone, maxMissionSlots, maxUses,
  totalTrialsTaken, addLog, createBaseState
} from './state.js';
import { computeDerivedMetrics, evaluateChallengeHazard, rollTaskType } from './challengeEngine.js';
import { applyCurses, cleanseHighestCurses, advanceObjective } from './missionTrialEngine.js';
import { openEndChest, useLootrunToken } from './chestEngine.js';
import { getCampBank } from '../analytics/campBank.js';

export function createInitialState(opts) {
  const o = opts || {};
  const s = createBaseState(o);
  if (!s.ignoreCampBank) {
    const bank = getCampBank(s.camp);
    if (bank.bankedPulls > 0) {
      s.bankedPullsFromPrevRun = bank.bankedPulls;
      s.currentPulls += bank.bankedPulls;
      addLog(s, '🏦 Nạp +' + bank.bankedPulls + ' Pulls từ Sacrifice Bank của camp ' + s.camp + ' (bảo toàn nếu dừng trước C4)', 'good');
    }
  }
  const initTokens = clamp(Math.floor(Number(o.initialTokens) || 0), 0, 3);
  for (let i = 0; i < initTokens; i++) {
    useLootrunToken(s);
  }
  s.currentOffer = generateOffer(s);
  return s;
}

/**
 * Exact Wynncraft Beacon Tier Calculation (Matches RunState.effectiveTier):
 *  - Normal (0 Aqua, no Vib/Rainbow) -> T0 (Blue +100%, Gray 1/3, Purple +2P/+2C)
 *  - Vibrant (Natural Vibrant OR Rainbow active, 0 Aqua) -> T1 (Blue +200%, Gray 1/4, Purple +4P/+4C, Red +9)
 *  - Aqua stacks (+1..3) apply to all beacons EXCEPT Aqua itself
 *  - Beleza Pura (+1) applies to all OTHER beacons when Aqua is in the CURRENT offer
 *  - Route Indigo (+2) applies to Purple & Blue
 */
export function effectiveTier(s, beaconId, vibrant, hasAquaInCurrentOffer) {
  const tVib = (s.rainbowRemaining > 0 || vibrant) ? 1 : 0;
  const tAqua = beaconId === 'AQUA' ? 0 : clamp(s.aquaStacks || 0, 0, 3);
  const tBeleza = (beaconId !== 'AQUA' && hasMission(s, 'BELEZA_PURA') && Boolean(hasAquaInCurrentOffer)) ? 1 : 0;
  const tIndigo = ((beaconId === 'PURPLE' || beaconId === 'BLUE') && hasMission(s, 'ROUTE_INDIGO')) ? 2 : 0;
  return clamp(tVib + tAqua + tBeleza + tIndigo, 0, 3);
}

function phaseKey(c) {
  if (c < 10) return 'C01_09';
  if (c < 20) return 'C10_19';
  if (c <= 70) return 'C20_70';
  return 'C71_PLUS';
}

function isGrayEligible(s) {
  return s.challengesCompleted >= 5 &&
    s.freeMissionC4Done &&
    s.activeMission === null &&
    s.completedMissions.length < maxMissionSlots(s) &&
    (s.usedCounts.GRAY || 0) < maxUses(s, 'GRAY') &&
    s.greySkipCount <= 14 &&
    s.remainingChallenges !== 1;
}

function isCrimsonEligible(s) {
  const inWindow = (s.challengesCompleted >= 20 && s.challengesCompleted <= 70) ||
    (hasMission(s, 'KINGS_COURT') && s.challengesCompleted >= 5);
  return inWindow &&
    s.activeTrial === null &&
    totalTrialsTaken(s) < maxUses(s, 'CRIMSON') &&
    s.crimsonSkipCount < 7 &&
    s.remainingChallenges !== 1;
}

function isDarkGrayEligible(s) {
  const minC = s.patch226 ? 15 : 20;
  return s.challengesCompleted >= minC &&
    s.completedMissions.length > 0 &&
    (s.usedCounts.DARK_GRAY || 0) < maxUses(s, 'DARK_GRAY') &&
    s.remainingChallenges !== 1;
}

export function generateOffer(s) {
  const c = s.challengesCompleted;
  const pk = phaseKey(c);
  const baseWeights = Object.assign({}, CALIB.beaconMechanics.phase_offer_weights[pk].slot_weights);

  if (c < 1) {
    baseWeights.AQUA = 0; baseWeights.GREEN = 0; baseWeights.RED = 0;
  }
  if (c < 10) {
    baseWeights.VIOLET = 0; baseWeights.RAINBOW = 0;
  } else {
    const pity = Math.min(0.06, Math.max(0, c - 10) * 0.0025);
    baseWeights.RAINBOW = (baseWeights.RAINBOW || 0.01) + pity;
  }
  if ((s.usedCounts.WHITE || 0) >= maxUses(s, 'WHITE') || s.remainingChallenges === 1) baseWeights.WHITE = 0;
  if ((s.blueUsed || 0) >= maxUses(s, 'BLUE')) baseWeights.BLUE = 0;
  if (s.lastLock.hadRed) baseWeights.RED = 0;
  if (s.lastLock.hadGreen) baseWeights.GREEN = 0;

  const grayOk = isGrayEligible(s);
  const crimsonOk = isCrimsonEligible(s);
  const dgOk = isDarkGrayEligible(s);

  baseWeights.GRAY = grayOk ? 0.045 : 0;
  baseWeights.CRIMSON = crimsonOk ? 0.025 : 0;
  baseWeights.DARK_GRAY = dgOk ? 0.048 : 0;

  const chosen = [];

  if (grayOk) {
    let pGray = 0;
    if (s.lastActionWasReroll && s.prevOfferHadGray) pGray = 0.903;
    else if (!s.lastActionWasReroll && s.prevOfferHadGray) pGray = 0.805;
    else if (s.graySeenInCurrentOpenSlot) pGray = 0.805;
    else {
      const dc = s.chalsSinceMissionDone;
      pGray = dc === 0 ? 0.241 : (dc === 1 ? 0.379 : (dc === 2 ? 0.427 : (dc <= 5 ? 0.35 : 0.25)));
    }
    if (Math.random() < pGray) {
      chosen.push('GRAY');
      s.graySeenInCurrentOpenSlot = true;
    }
    baseWeights.GRAY = 0;
  }

  if (crimsonOk && chosen.length < s.choices) {
    let pCrim = 0;
    if (s.lastActionWasReroll && s.prevOfferHadCrimson) pCrim = 0.333;
    else if (!s.lastActionWasReroll && s.prevOfferHadCrimson) pCrim = 0.214;
    if (pCrim > 0 && Math.random() < pCrim) {
      chosen.push('CRIMSON');
      baseWeights.CRIMSON = 0;
    }
  }

  if (dgOk && s.lastActionWasReroll && s.prevOfferHadDarkGray && chosen.length < s.choices) {
    if (Math.random() < 0.005) {
      chosen.push('DARK_GRAY');
      baseWeights.DARK_GRAY = 0;
    }
  }

  while (chosen.length < s.choices) {
    let sum = 0;
    for (const [k, w] of Object.entries(baseWeights)) {
      if (!chosen.includes(k) && w > 0) sum += w;
    }
    if (sum <= 0) {
      for (const fallback of ['YELLOW', 'PURPLE', 'BLUE', 'PINK']) {
        if (!chosen.includes(fallback)) { chosen.push(fallback); break; }
      }
      break;
    }
    let r = Math.random() * sum;
    for (const [k, w] of Object.entries(baseWeights)) {
      if (chosen.includes(k) || w <= 0) continue;
      r -= w;
      if (r <= 0) { chosen.push(k); break; }
    }
  }

  const natVibRate = hasMission(s, 'HIGH_SPIRITS')
    ? CALIB.beaconMechanics.natural_vibrant_rate_high_spirits
    : CALIB.beaconMechanics.natural_vibrant_rate_base;
  const hasAquaInOffer = chosen.includes('AQUA');

  const offer = chosen.map((type, idx) => {
    const vibrant = s.rainbowRemaining > 0 || Math.random() < natVibRate;
    const tier = effectiveTier(s, type, vibrant, hasAquaInOffer);
    const taskType = rollTaskType(s);
    const hazard = evaluateChallengeHazard(s, taskType);

    let obscured = false;
    let obscureSource = '';
    if (hasMission(s, 'ROUTE_INDIGO') && (type === 'PURPLE' || type === 'BLUE')) {
      obscured = true;
      obscureSource = 'Route Indigo';
    }
    if (s.monoObscuredColors && (s.monoObscuredColors[type] || 0) > 0) {
      obscured = true;
      obscureSource = obscureSource ? obscureSource + ' + Mono' : 'Mono (' + s.monoObscuredColors[type] + 'ch)';
    }

    return {
      index: idx,
      type,
      vibrant,
      tier,
      taskType,
      estDurationSec: hazard.estDurationSec,
      radTimeStretchPct: hazard.radTimeStretchPct,
      failProb: hazard.failProb,
      obscured,
      obscureSource
    };
  });

  if (hasMission(s, 'PORPHYROPHOBIA') && offer.some(o => o.type === 'VIOLET')) {
    if (s.requiemRemainingSec > 0) {
      addLog(s, 'C' + (s.challengesCompleted + 1) + ' Violet trong offer — Requiem chặn +6 Curses!', 'good');
    } else {
      const beforeIdx = (s._turnCursesAdded || []).length;
      applyCurses(s, 6, true);
      if (s.lastChallengeSummary) {
        const addedSlice = (s._turnCursesAdded || []).slice(beforeIdx);
        s.lastChallengeSummary.cursesAdded = s.lastChallengeSummary.cursesAdded.concat(addedSlice);
        s.lastChallengeSummary.extraLines.push({ text: '[Porphyrophobia: Violet trong offer -> +6 Curses]', cls: 'curse' });
      }
      addLog(s, 'C' + (s.challengesCompleted + 1) + ' Violet (CURSE) — Porphyrophobia (Violet trong offer): +6 Curses', 'curse');
    }
  }

  s.prevOfferHadGray = offer.some(o => o.type === 'GRAY' && !o.obscured);
  s.prevOfferHadCrimson = offer.some(o => o.type === 'CRIMSON' && !o.obscured);
  s.prevOfferHadDarkGray = offer.some(o => o.type === 'DARK_GRAY' && !o.obscured);
  return offer;
}

export function rerollOffer(s) {
  if (s.runEnded || s.pendingMenu || s.beaconRerolls <= 0) return false;
  if (s.currentOffer.some(o => o.type === 'GRAY' && !o.obscured)) s.greySkipCount += 1;
  if (s.currentOffer.some(o => o.type === 'CRIMSON' && !o.obscured)) s.crimsonSkipCount += 1;
  s.beaconRerolls -= 1;
  s.lastActionWasReroll = true;
  addLog(s, '🎲 Reroll Beacon (còn ' + s.beaconRerolls + ' RR)', '');
  s.currentOffer = generateOffer(s);
  return true;
}

function openMissionMenu(s, tier) {
  const k = clamp(tier + 3, 3, 5);
  const taken = new Set([...s.completedMissions, ...s.deletedMissions]);
  if (s.activeMission) taken.add(s.activeMission.id);
  const pool = Object.values(MISSIONS).filter(m => !taken.has(m.id));
  const choices = [];
  while (choices.length < k && pool.length > 0) {
    let sum = 0;
    for (const m of pool) sum += (CALIB.missionPool[m.id] && CALIB.missionPool[m.id].offer_weight) || 0.02;
    let r = Math.random() * sum;
    for (let i = 0; i < pool.length; i++) {
      r -= (CALIB.missionPool[pool[i].id] && CALIB.missionPool[pool[i].id].offer_weight) || 0.02;
      if (r <= 0 || i === pool.length - 1) {
        const picked = pool.splice(i, 1)[0];
        const objType = picked.objPool[Math.floor(Math.random() * picked.objPool.length)];
        choices.push({
          id: picked.id,
          name: picked.name,
          cat: picked.cat,
          desc: picked.desc,
          objType: objType,
          target: rollMissionTarget(objType),
          progress: 0
        });
        break;
      }
    }
  }
  if (choices.length > 0) s.pendingMenu = { type: 'MISSION', options: choices };
}

function openTrialMenu(s, tier) {
  const k = clamp(tier + 2, 2, 4);
  const taken = new Set(s.completedTrials);
  if (s.activeTrial) taken.add(s.activeTrial.id);
  const pool = Object.values(TRIALS).filter(t => !taken.has(t.id));
  const choices = [];
  while (choices.length < k && pool.length > 0) {
    let sum = 0;
    for (const t of pool) sum += (CALIB.trialPool[t.id] && CALIB.trialPool[t.id].offer_weight) || 0.05;
    let r = Math.random() * sum;
    for (let i = 0; i < pool.length; i++) {
      r -= (CALIB.trialPool[pool[i].id] && CALIB.trialPool[pool[i].id].offer_weight) || 0.05;
      if (r <= 0 || i === pool.length - 1) {
        const picked = pool.splice(i, 1)[0];
        choices.push({
          id: picked.id,
          name: picked.name,
          objType: picked.objType,
          target: picked.target,
          progress: 0,
          desc: picked.desc
        });
        break;
      }
    }
  }
  if (choices.length > 0) s.pendingMenu = { type: 'TRIAL', options: choices };
}

function openDeleteMissionMenu(s, tier) {
  const k = Math.min(s.completedMissions.length, clamp(tier + 2, 2, 5));
  const pool = [...s.completedMissions];
  const choices = [];
  while (choices.length < k && pool.length > 0) {
    const idx = Math.floor(Math.random() * pool.length);
    const mid = pool.splice(idx, 1)[0];
    if (MISSIONS[mid]) choices.push(MISSIONS[mid]);
  }
  if (choices.length > 0) s.pendingMenu = { type: 'DELETE_MISSION', options: choices };
}

function openBoonMenu(s, potencyPct) {
  const pool = [...BOONS];
  const choices = [];
  while (choices.length < 3 && pool.length > 0) {
    const idx = Math.floor(Math.random() * pool.length);
    const b = pool.splice(idx, 1)[0];
    choices.push(Object.assign({}, b, { potencyPct }));
  }
  if (choices.length > 0) s.pendingMenu = { type: 'BOON', options: choices };
}

export function selectMenuOption(s, idx) {
  if (!s.pendingMenu || !s.pendingMenu.options[idx]) return;
  const menu = s.pendingMenu;
  const item = menu.options[idx];
  s.pendingMenu = null;

  if (menu.type === 'MISSION') {
    s.activeMission = Object.assign({}, item);
    s.graySeenInCurrentOpenSlot = false;
    addLog(s, '📜 Nhận Mission: ' + item.name + ' (' + formatObjective(item.objType, item.target) + ')', 'good');
  } else if (menu.type === 'TRIAL') {
    s.activeTrial = Object.assign({}, item);
    if (item.id === 'SIDE_HUSTLE' && s.timerSec > 75) s.timerSec = 75;
    addLog(s, '⚔️ Nhận Trial: ' + item.name + ' (' + formatObjective(item.objType, item.target) + ')', 'curse');
  } else if (menu.type === 'DELETE_MISSION') {
    s.completedMissions = s.completedMissions.filter(m => m !== item.id);
    if (!s.deletedMissions.includes(item.id)) s.deletedMissions.push(item.id);
    if (item.id === 'REQUIEM' && s.requiemRemainingSec > 0) {
      s.requiemRemainingSec = 0;
      addLog(s, '⚠️ Xóa sớm Requiem bằng Dark Gray -> Mất hiệu lực bảo vệ 15:00!', 'fail');
    } else {
      addLog(s, '🗑️ Xóa Mission ' + item.name + ' (mở lại slot Mission mới)', 'good');
    }
    s.chalsSinceMissionDone = 0;
    s.graySeenInCurrentOpenSlot = false;
  } else if (menu.type === 'BOON') {
    s.boons.push({ id: item.id, name: item.name, group: item.group, potencyPct: item.potencyPct });
    if (item.id === 'HEAVENSENT' && s.antiHprTrap) {
      s.hprTrapTriggered = true;
      addLog(s, '⚠️ Chọn Heavensent dính bẫy -HPR% (tăng rủi ro combat)!', 'fail');
    }
    addLog(s, '🔷 Nhận Boon: ' + item.name + ' (' + item.potencyPct + '% Potency)', 'good');
    advanceObjective(s, 'BOON_POTENCY', item.potencyPct);
  }

  if (!s.runEnded && s.challengesCompleted >= 4 && !s.freeMissionC4Done && !s.pendingMenu) {
    s.freeMissionC4Done = true;
    openMissionMenu(s, 1);
    return;
  }
  if (!s.runEnded && !s.pendingMenu) {
    s.currentOffer = generateOffer(s);
  }
}

function describeChaosEffect(beaconId, tier, s) {
  const tv = CALIB.beaconMechanics.tier_values;
  switch (beaconId) {
    case 'PURPLE': {
      const mult = hasMission(s, 'PORPHYROPHOBIA') ? 2 : 1;
      return '+' + tv.PURPLE[tier] + ' Curse, +' + (tv.PURPLE[tier] * mult) + ' End Reward Pulls';
    }
    case 'RED':
      return '+' + tv.RED[tier] + ' Challenges to this Lootrun. Gain no Time Bonus for completing them.';
    case 'YELLOW':
      return 'Spawn ' + tv.YELLOW_CHESTS[tier] + ' Flying Chests';
    case 'GREEN':
      return '+' + tv.GREEN_SEC[tier] + 's Time to this Lootrun.';
    case 'PINK':
      return '+' + tv.PINK[tier] + ' Beacon Rerolls';
    case 'AQUA':
      return 'Empower your next Beacon Effect (+' + tv.AQUA[tier] + ' Tier)';
    default:
      return BEACONS[beaconId] ? BEACONS[beaconId].desc : '';
  }
}

function applyBeaconEffect(s, beaconId, tier, isChaosExtra) {
  const tv = CALIB.beaconMechanics.tier_values;
  const m = computeDerivedMetrics(s);

  switch (beaconId) {
    case 'BLUE': {
      let pot = tv.BLUE_POTENCY_PCT[tier];
      if (s.pendingEquilibriumBonusPct > 0) {
        pot = Math.min(1000, pot + s.pendingEquilibriumBonusPct);
        s._turnExtraLines.push({ text: '[Equilibrium xả +' + s.pendingEquilibriumBonusPct + '% -> Blue ' + pot + '% Potency]', cls: 'good' });
        addLog(s, '⚡ Equilibrium xả +' + s.pendingEquilibriumBonusPct + '% -> Blue đạt ' + pot + '% Potency!', 'good');
        s.pendingEquilibriumBonusPct = 0;
      }
      if (!isChaosExtra) {
        s.blueUsed += 1;
        s._turnExtraLines.push({ text: '[+1 Boon (' + pot + '% Potency)]', cls: 'good' });
        openBoonMenu(s, pot);
      } else {
        const randBoon = BOONS[Math.floor(Math.random() * BOONS.length)];
        s.boons.push({ id: randBoon.id, name: randBoon.name, group: randBoon.group, potencyPct: pot });
      }
      advanceObjective(s, 'BLUE_BEACONS', 1);
      break;
    }
    case 'PURPLE': {
      const mult = hasMission(s, 'PORPHYROPHOBIA') ? 2 : 1;
      const pulls = tv.PURPLE[tier] * mult;
      s.currentPulls += pulls;
      advanceObjective(s, 'GAIN_PULLS', pulls);
      advanceObjective(s, 'PURPLE_BEACON', 1);
      if (s.remainingChallenges > 1) applyCurses(s, tv.PURPLE[tier], false);
      break;
    }
    case 'VIOLET': {
      const pulls = hasMission(s, 'TRAINING_ARC') ? 15 : 10;
      s.currentPulls += pulls;
      advanceObjective(s, 'GAIN_PULLS', pulls);
      const cVal = tv.VIOLET_CURSES[tier];
      if (hasMission(s, 'EXORCIST')) cleanseHighestCurses(s, cVal);
      else applyCurses(s, cVal, false);
      break;
    }
    case 'YELLOW': {
      const chests = tv.YELLOW_CHESTS[tier];
      s.chestsOpenedTotal += chests;
      let bonusPulls = hasMission(s, 'JESTERS_TRICK') ? chests * 2 : chests;
      if (hasMission(s, 'INTEREST_SCHEME')) bonusPulls += Math.ceil(s.currentPulls * 0.03);
      s.currentPulls += bonusPulls;
      if (!isChaosExtra) s._turnExtraLines.push({ text: '[+' + chests + ' Flying Chests]', cls: 'gold' });
      if (hasMission(s, 'CLEANSING_GREED') && s.totalCurses > 0) {
        const cl = Math.min(s.totalCurses, chests * 2);
        cleanseHighestCurses(s, cl);
        s.currentPulls += cl;
      }
      if (hasMission(s, 'MATERIALISM')) applyCurses(s, 2, false);
      advanceObjective(s, 'OPEN_CHESTS', chests);
      advanceObjective(s, 'GAIN_PULLS', bonusPulls);
      break;
    }
    case 'GREEN': {
      const sec = tv.GREEN_SEC[tier];
      s.greenStreakFreeChals = 0;
      if (hasTrialDone(s, 'CHRONOTRIGGER')) {
        const multPulls = Math.ceil(s.currentPulls * 0.015 * (sec / 120));
        s.timerSec = Math.max(45, s.timerSec - Math.round(sec * 0.45));
        s.currentPulls += multPulls;
        advanceObjective(s, 'GAIN_PULLS', multPulls);
        s._turnExtraLines.push({ text: '[Chronotrigger: +' + multPulls + ' Pulls]', cls: 'good' });
        addLog(s, '⏳ Chronotrigger: Đổi thời gian lấy +' + multPulls + ' Pulls!', 'good');
      } else {
        const sideHustleActive = s.activeTrial && s.activeTrial.id === 'SIDE_HUSTLE';
        s.timerSec = sideHustleActive ? Math.min(75, s.timerSec + sec) : (s.timerSec + sec);
        if (!isChaosExtra) s._turnExtraLines.push({ text: '[+' + sec + 's Time]', cls: 'good' });
        advanceObjective(s, 'GAIN_TIME', sec);
        if (hasMission(s, 'BACKUP_BEAT') && sec >= 300) {
          s.beaconRerolls += 1;
          s._turnExtraLines.push({ text: '[Backup Beat: +1 Beacon Reroll]', cls: 'good' });
        }
      }
      break;
    }
    case 'RED': {
      const add = Math.min(m.headroomCap, tv.RED[tier]);
      s.remainingChallenges += add;
      s.redRemaining += add;
      if (!isChaosExtra) s._turnExtraLines.push({ text: '[+' + add + ' Challenges (Red — No Time Bonus)]', cls: 'gold' });
      break;
    }
    case 'ORANGE': {
      const dur = tv.ORANGE[tier];
      if (s.choices < 6) s.choices += 1;
      s.orangeStacks.push(dur);
      s.orangeRemaining = Math.max.apply(null, s.orangeStacks);
      if (!isChaosExtra) s._turnExtraLines.push({ text: '[+1 Beacon Choice (' + dur + ' ch)]', cls: 'gold' });
      break;
    }
    case 'AQUA': {
      const add = tv.AQUA[tier];
      s.aquaStacks = Math.min(3, s.aquaStacks + add);
      if (!isChaosExtra) s._turnExtraLines.push({ text: '[+' + add + ' Aqua Stack (Next Tier +' + s.aquaStacks + ')]', cls: 'good' });
      break;
    }
    case 'PINK': {
      const add = tv.PINK[tier];
      s.beaconRerolls += add;
      if (!isChaosExtra) s._turnExtraLines.push({ text: '[+' + add + ' Beacon Rerolls]', cls: 'good' });
      break;
    }
    case 'WHITE': {
      const add = Math.min(m.headroomCap, tv.WHITE[tier]);
      s.remainingChallenges += add;
      if (!isChaosExtra) s._turnExtraLines.push({ text: '[+' + add + ' Max Challenges (White)]', cls: 'good' });
      break;
    }
    case 'RAINBOW': {
      const dur = tv.RAINBOW[tier];
      s.rainbowRemaining = Math.max(s.rainbowRemaining, dur);
      if (!isChaosExtra) s._turnExtraLines.push({ text: '[Rainbow Vibrant (' + dur + ' ch)]', cls: 'gold' });
      if (hasTrialDone(s, 'DYING_LIGHT')) {
        s.endSacrifices += 1;
        s._turnExtraLines.push({ text: '[Dying Light + Rainbow: +1 End Sacrifice]', cls: 'good' });
        addLog(s, '🌈 Dying Light + Rainbow: +1 End Sacrifice!', 'good');
      }
      break;
    }
    case 'GRAY': {
      if (!isChaosExtra) openMissionMenu(s, tier);
      break;
    }
    case 'DARK_GRAY': {
      if (!isChaosExtra && s.completedMissions.length > 0) openDeleteMissionMenu(s, tier);
      break;
    }
    case 'CRIMSON': {
      if (!isChaosExtra) openTrialMenu(s, tier);
      break;
    }
  }
}

export function pickOffer(s, offerIndex, advisorMeta) {
  if (s.runEnded || s.pendingMenu) return null;
  const offer = s.currentOffer[offerIndex];
  if (!offer) return null;

  s._turnCursesAdded = [];
  s._turnCursesRemoved = [];
  s._turnExtraLines = [];

  const beaconId = offer.type;
  const tier = offer.tier;
  const taskType = offer.taskType;
  const mBefore = computeDerivedMetrics(s);
  const hazard = evaluateChallengeHazard(s, taskType);
  const pullsBefore = s.currentPulls;

  if (s.currentOffer.some(o => o.type === 'GRAY' && !o.obscured) && beaconId !== 'GRAY') s.greySkipCount += 1;
  if (s.currentOffer.some(o => o.type === 'CRIMSON' && !o.obscured) && beaconId !== 'CRIMSON') s.crimsonSkipCount += 1;

  s.lastActionWasReroll = false;
  const failed = Math.random() < hazard.failProb;

  const stasisMult = hasMission(s, 'STASIS') ? 0.70 : 1.0;
  const spurDrain = hasMission(s, 'TEMPORAL_SPUR') ? 45 : 0;
  const gbDrain = (s.activeTrial && s.activeTrial.id === 'GAMBLING_BEAST') ? 65 : 0;
  const timeSpent = Math.round(hazard.estDurationSec * stasisMult) + spurDrain + gbDrain;

  const freezeCampTime = (s.activeTrial && s.activeTrial.id === 'CHRONOTRIGGER') || beaconId === 'RED' || failed;
  const campGain = freezeCampTime ? 0 : mBefore.campSpec.time_per_chal_sec;

  const afterDrain = s.timerSec - timeSpent;
  if (s.activeTrial && s.activeTrial.id === 'SIDE_HUSTLE') {
    s.timerSec = Math.min(75, afterDrain + campGain);
  } else if (campGain > 0 && afterDrain < 900) {
    s.timerSec = Math.min(900, afterDrain + campGain);
  } else {
    s.timerSec = afterDrain;
  }

  const requiemActiveBefore = s.requiemRemainingSec > 0;
  if (s.requiemRemainingSec > 0) {
    s.requiemRemainingSec = Math.max(0, s.requiemRemainingSec - timeSpent);
  }

  for (const col of Object.keys(s.monoObscuredColors)) {
    s.monoObscuredColors[col] -= 1;
    if (s.monoObscuredColors[col] <= 0) delete s.monoObscuredColors[col];
  }

  let mobScaled = false;
  let noScaleReason = '';
  let completeChaosInfo = null;

  if (failed) {
    s.failedChallenges += 1;
    s.remainingChallenges = Math.max(0, s.remainingChallenges - 1);
    s.aquaStacks = 0;
    if (!requiemActiveBefore) {
      s.mobScaleLevel += 1;
      mobScaled = true;
    } else {
      noScaleReason = 'Requiem Shield (0% Mob Scale)';
    }
    if (s.activeTrial && s.activeTrial.id === 'HUBRIS') {
      s.activeTrial = null;
      s._turnExtraLines.push({ text: '[Hubris HỎNG do Fail Challenge!]', cls: 'fail' });
      addLog(s, '💥 Hubris HỎNG vì fail challenge!', 'fail');
    }
    addLog(s, '❌ C' + (s.challengesCompleted + 1) + ' ' + BEACONS[beaconId].name + ' (' + taskType + ') — FAIL! (-' + timeSpent + 's, -1 Rem, Quái vẫn scale Lv.' + s.mobScaleLevel + ')', 'fail');
  } else {
    s.challengesCompleted += 1;
    s.remainingChallenges = Math.max(0, s.remainingChallenges - 1);
    s.usedCounts[beaconId] = (s.usedCounts[beaconId] || 0) + 1;
    s.lastCompletedBeacon = beaconId;

    if (beaconId === 'GREEN') {
      s.greenNoScaleCount += 1;
      noScaleReason = 'Green Beacon (Mobs gain no buffs)';
    } else if (requiemActiveBefore) {
      noScaleReason = 'Requiem Shield (0% Mob Scale)';
    } else {
      s.mobScaleLevel += 1;
      mobScaled = true;
    }

    if (beaconId !== 'AQUA') s.aquaStacks = 0;
    s.lastLock.hadRed = (beaconId === 'RED');
    s.lastLock.hadGreen = (beaconId === 'GREEN');

    if (s.redRemaining > 0 && beaconId !== 'RED') s.redRemaining -= 1;
    if (s.rainbowRemaining > 0 && beaconId !== 'RAINBOW') s.rainbowRemaining -= 1;
    if (s.orangeStacks.length > 0) {
      s.orangeStacks = s.orangeStacks.map(v => v - 1).filter(v => v > 0);
      s.orangeRemaining = s.orangeStacks.length > 0 ? Math.max.apply(null, s.orangeStacks) : 0;
      if (s.orangeStacks.length === 0 && !hasMission(s, 'GOURMAND')) s.choices = 3;
    }

    if (s.activeTrial && s.activeTrial.id === 'MONOCHROMOKOPIA') {
      s.monoObscuredColors[beaconId] = 7;
    }

    let basePulls = Math.random() < CALIB.economy.prob2BasePulls ? 2 : 1;
    if (hasMission(s, 'SACRIFICIAL_RITUAL')) basePulls = Math.max(0, basePulls - 1);
    if (hasMission(s, 'KNIFE_EDGE') && s.remainingChallenges <= 7) basePulls += Math.max(0, 7 - s.remainingChallenges);
    if (hasMission(s, 'THRILL_SEEKER') && beaconId !== 'GREEN') {
      s.greenStreakFreeChals += 1;
      basePulls += Math.min(4, 1 + Math.floor(s.greenStreakFreeChals / 6));
    }
    if (hasMission(s, 'TEMPORAL_SPUR')) basePulls += 2;

    const virtMobs = 14 + Math.floor(Math.random() * 14);
    const radMobs = Math.round(virtMobs * mBefore.radChanceFraction);
    const virtChests = taskType === 'Loot Chests' ? (3 + Math.floor(Math.random() * 4)) : (1 + Math.floor(Math.random() * 2));
    s.chestsOpenedTotal += virtChests;
    s.radiantMobsKilledTotal += radMobs;

    if (hasMission(s, 'RADIANT_HUNTER') && radMobs > 0) basePulls += Math.min(4, Math.ceil(radMobs * 0.4));
    if (hasMission(s, 'CHRONOKINESIS') && s.timerSec >= 420) basePulls += 2;

    if (s.activeTrial && s.activeTrial.id === 'TREASURY_BILL') {
      s.treasuryTickSec += timeSpent;
      const drain = Math.floor(s.treasuryTickSec / 40);
      if (drain > 0) {
        s.treasuryTickSec %= 40;
        s.currentPulls = Math.max(0, s.currentPulls - drain);
      }
    }

    s.currentPulls += basePulls;
    applyBeaconEffect(s, beaconId, tier, false);

    if (hasMission(s, 'COMPLETE_CHAOS')) {
      const natVibRate = hasMission(s, 'HIGH_SPIRITS')
        ? CALIB.beaconMechanics.natural_vibrant_rate_high_spirits
        : CALIB.beaconMechanics.natural_vibrant_rate_base;
      const extraPool = ['PURPLE', 'RED', 'YELLOW', 'GREEN', 'PINK', 'AQUA'];
      const extraB = extraPool[Math.floor(Math.random() * extraPool.length)];
      const chaosVib = s.rainbowRemaining > 0 || Math.random() < natVibRate;
      const chaosTier = chaosVib ? 1 : 0;
      applyBeaconEffect(s, extraB, chaosTier, true);
      const bObj = BEACONS[extraB];
      completeChaosInfo = {
        beaconId: extraB,
        title: (chaosVib ? 'Vibrant ' : '') + bObj.name + ' Beacon',
        color: bObj.color,
        effectText: describeChaosEffect(extraB, chaosTier, s)
      };
    }

    if (hasMission(s, 'BALANCING_ACT') && s.totalCurses > 0) cleanseHighestCurses(s, 2);

    advanceObjective(s, 'COMPLETE_CHALS', 1);
    advanceObjective(s, 'SURVIVE_CHALS', 1);
    advanceObjective(s, 'GAIN_PULLS', basePulls);
    advanceObjective(s, 'OPEN_CHESTS', virtChests);
    advanceObjective(s, 'KILL_RADIANT_MOBS', radMobs);
    if (campGain > 0) advanceObjective(s, 'GAIN_TIME', campGain);

    // WARMTH DEVOURER: If still active after finishing challenge, consume 3 Remaining Challenges!
    if (s.activeTrial && s.activeTrial.id === 'WARMTH_DEVOURER') {
      const wDrain = Math.min(s.remainingChallenges, 3);
      if (wDrain > 0) {
        s.remainingChallenges -= wDrain;
        s._turnExtraLines.push({ text: '[-' + wDrain + ' Challenges (Warmth Devourer)]', cls: 'fail' });
        addLog(s, '🔥 Warmth Devourer: Tiêu hao -' + wDrain + ' Remaining Challenges (còn ' + s.remainingChallenges + ')', 'fail');
      }
    }

    if (s.activeTrial && s.activeTrial.id === 'SPREZZATURA') s.sprezDelayCounter += 1;
    if (s.activeTrial && s.activeTrial.id === 'GAMBLING_BEAST') s.endRerolls += 1;
    if (s.activeMission === null && s.freeMissionC4Done) s.chalsSinceMissionDone += 1;

    const greenTag = beaconId === 'GREEN' ? ' · 🛡️ Green không scale quái!' : '';
    const obsNote = offer.obscured ? ' [Giải mã: ' + BEACONS[beaconId].name + ' T' + (tier + 1) + ']' : '';
    addLog(
      s,
      'C' + s.challengesCompleted + ' ' + BEACONS[beaconId].name + ' (' + taskType + ') — PASS · -' + timeSpent + 's · +' + basePulls + 'P · ⚔️' + virtMobs + ' (✨' + radMobs + ')' + greenTag + obsNote,
      beaconId === 'GREEN' ? 'good' : ''
    );
  }

  const pullsDelta = s.currentPulls - pullsBefore;
  const bMeta = BEACONS[beaconId];

  s.lastChallengeSummary = {
    challengeNumber: failed ? (s.challengesCompleted + 1) : s.challengesCompleted,
    beaconId: beaconId,
    beaconTitle: (offer.vibrant ? 'Vibrant ' : '') + bMeta.name + ' Beacon',
    beaconColor: bMeta.color,
    taskType: taskType,
    failed: failed,
    timeSpent: timeSpent,
    pullsDelta: pullsDelta,
    mobScaled: mobScaled,
    mobDmgAddedPct: mobScaled ? Math.round(mBefore.campSpec.mob_dmg_per_chal * 100) : 0,
    mobHpAddedPct: mobScaled ? Math.round(mBefore.campSpec.mob_hp_per_chal * 100) : 0,
    noScaleReason: noScaleReason,
    extraLines: s._turnExtraLines.slice(),
    cursesAdded: s._turnCursesAdded.slice(),
    cursesRemoved: s._turnCursesRemoved.slice(),
    completeChaos: completeChaosInfo
  };

  const advTop1 = advisorMeta && advisorMeta.top1 ? advisorMeta.top1 : null;
  s.decisionTrace.push({
    step: s.decisionTrace.length + 1,
    challenge: s.challengesCompleted,
    mobScaleLevel: s.mobScaleLevel,
    stage: advisorMeta ? advisorMeta.stage : 'UNKNOWN',
    timerSec: Math.round(s.timerSec),
    eHP: mBefore.playerStats.scaledEhp,
    dps1T: mBefore.playerStats.dpsSingle,
    dpsAoE: mBefore.playerStats.dpsMulti,
    curses: s.totalCurses,
    radPower: mBefore.radPower,
    radChancePct: Math.round(mBefore.radChanceFraction * 100),
    offer: s.currentOffer.map(o => o.type + '_T' + (o.tier + 1)),
    advisorTop1: advTop1,
    picked: beaconId,
    isOverride: Boolean(advTop1 && advTop1 !== beaconId),
    taskType: taskType,
    durationSec: timeSpent,
    failProbPct: Number((hazard.failProb * 100).toFixed(2)),
    failed: failed,
    pullsDelta: pullsDelta
  });

  if (!failed && s.challengesCompleted >= 4 && !s.freeMissionC4Done && !s.pendingMenu) {
    s.freeMissionC4Done = true;
    openMissionMenu(s, 1);
  }

  if (s.timerSec <= 0) {
    s.timerSec = 0;
    s.runEnded = true;
    s.pendingMenu = null;
    s.endReason = 'Hết Timer (0:00)';
    openEndChest(s);
  } else if (s.remainingChallenges <= 0) {
    s.runEnded = true;
    s.pendingMenu = null;
    s.endReason = s.challengesCompleted >= 99 ? 'Chạm Trần C100!' : 'Hoàn Tất Toàn Bộ Remaining Challenges';
    openEndChest(s);
  } else if (!s.pendingMenu) {
    s.currentOffer = generateOffer(s);
  }

  return { failed, offer, hazard };
}
