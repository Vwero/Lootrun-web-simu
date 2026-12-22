/* Beacon Offer Generator, Spawn Gates & Core Challenge Loop (ES Module — v4.7) */
import { CALIB } from '../data/calibration.js';
import { BEACONS } from '../data/beacons.js';
import { MISSIONS, formatObjective, rollMissionTarget } from '../data/missions.js';
import { TRIALS } from '../data/trials.js';
import { BOONS } from '../data/boons.js';
import {
  clamp, hasMission, hasTrialDone, isSideHustleActive, effectiveChoices, maxMissionSlots, maxUses,
  totalTrialsTaken, addLog, createBaseState
} from './state.js';
import { computeDerivedMetrics, evaluateChallengeHazard, rollTaskType } from './challengeEngine.js';
import { applyCurses, cleanseHighestCurses, cleanseSpecificCurse, advanceObjective } from './missionTrialEngine.js';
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

export function effectiveTier(s, beaconId, vibrant, hasAquaInCurrentOffer) {
  const tVib = (s.rainbowRemaining > 0 || vibrant) ? 1 : 0;
  const tAqua = beaconId === 'AQUA' ? 0 : clamp(s.aquaStacks || 0, 0, 3);
  const tBeleza = (beaconId !== 'AQUA' && hasMission(s, 'BELEZA_PURA') && Boolean(hasAquaInCurrentOffer)) ? 1 : 0;
  const tIndigo = ((beaconId === 'PURPLE' || beaconId === 'BLUE') && hasMission(s, 'ROUTE_INDIGO')) ? 2 : 0;
  return clamp(tVib + tAqua + tBeleza + tIndigo, 0, 3);
}

function enqueueMenu(s, menuObj) {
  if (!menuObj || !menuObj.options || menuObj.options.length === 0) return;
  if (!s.pendingMenu) {
    s.pendingMenu = menuObj;
  } else {
    if (!s.pendingMenuQueue) s.pendingMenuQueue = [];
    s.pendingMenuQueue.push(menuObj);
  }
}

function popNextPendingMenu(s) {
  if (!s.pendingMenu && s.pendingMenuQueue && s.pendingMenuQueue.length > 0) {
    s.pendingMenu = s.pendingMenuQueue.shift();
  }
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
  const targetSlots = effectiveChoices(s);

  if (c < 1) {
    baseWeights.AQUA = 0; baseWeights.GREEN = 0; baseWeights.RED = 0;
  }
  if (c < 10) {
    baseWeights.VIOLET = 0; baseWeights.RAINBOW = 0;
  } else if (s.rainbowRemaining <= 0) {
    // v4.7 fix: Rainbow pity ONLY accumulates when Rainbow is NOT currently active!
    const pity = Math.min(0.035, Math.max(0, c - 10) * 0.0015);
    baseWeights.RAINBOW = (baseWeights.RAINBOW || 0.01) + pity;
  } else {
    // While Rainbow is already active, keep natural low slot weight (~0.8%)
    baseWeights.RAINBOW = Math.min(baseWeights.RAINBOW || 0.008, 0.008);
  }
  const curHeadroom = Math.max(0, (s.maxBaseChallenges - s.failedChallenges) - (s.challengesCompleted + s.remainingChallenges));
  if ((s.usedCounts.WHITE || 0) >= maxUses(s, 'WHITE') || curHeadroom <= 0) {
    baseWeights.WHITE = 0;
  } else {
    // Undiluted eligible WHITE weight (calibrated from NextOfferProbabilityModel: 3.2% early, ~1.5-2.2% mid)
    const minEligibleWhite = c < 10 ? 0.032 : (c < 20 ? 0.022 : (c <= 70 ? 0.015 : 0.008));
    baseWeights.WHITE = Math.max(baseWeights.WHITE || 0, minEligibleWhite);
  }
  if ((s.blueUsed || 0) >= maxUses(s, 'BLUE')) baseWeights.BLUE = 0;
  if (s.lastLock.hadRed) baseWeights.RED = 0;
  if (s.lastLock.hadGreen) baseWeights.GREEN = 0;

  const grayOk = isGrayEligible(s);
  const crimsonOk = isCrimsonEligible(s);
  const dgOk = isDarkGrayEligible(s);

  baseWeights.GRAY = grayOk ? 0.045 : 0;
  baseWeights.CRIMSON = crimsonOk ? 0.025 : 0;
  baseWeights.DARK_GRAY = dgOk ? 0.048 : 0;

  // OPTIMISM: Beacons seen before rerolling are excluded unless we run out of options
  const optBanned = (hasMission(s, 'OPTIMISM') && s.optimismExcluded && s.optimismExcluded.length > 0)
    ? new Set(s.optimismExcluded)
    : new Set();

  const chosen = [];

  if (grayOk && !optBanned.has('GRAY')) {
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

  if (crimsonOk && !optBanned.has('CRIMSON') && chosen.length < targetSlots) {
    let pCrim = 0;
    if (s.lastActionWasReroll && s.prevOfferHadCrimson) pCrim = 0.333;
    else if (!s.lastActionWasReroll && s.prevOfferHadCrimson) pCrim = 0.214;
    if (pCrim > 0 && Math.random() < pCrim) {
      chosen.push('CRIMSON');
      baseWeights.CRIMSON = 0;
    }
  }

  if (dgOk && !optBanned.has('DARK_GRAY') && s.lastActionWasReroll && s.prevOfferHadDarkGray && chosen.length < targetSlots) {
    if (Math.random() < 0.005) {
      chosen.push('DARK_GRAY');
      baseWeights.DARK_GRAY = 0;
    }
  }

  // Fill slots preferring non-excluded beacons first; only re-use Optimism-excluded beacons if pool is exhausted
  while (chosen.length < targetSlots) {
    let sum = 0;
    for (const [k, w] of Object.entries(baseWeights)) {
      if (!chosen.includes(k) && !optBanned.has(k) && w > 0) sum += w;
    }
    let allowBannedFallback = false;
    if (sum <= 0) {
      allowBannedFallback = true;
      for (const [k, w] of Object.entries(baseWeights)) {
        if (!chosen.includes(k) && w > 0) sum += w;
      }
    }
    if (sum <= 0) {
      let pickedFb = false;
      for (const fallback of ['YELLOW', 'PURPLE', 'BLUE', 'PINK', 'AQUA', 'ORANGE']) {
        if (!chosen.includes(fallback)) { chosen.push(fallback); pickedFb = true; break; }
      }
      if (!pickedFb) break;
      continue;
    }
    let r = Math.random() * sum;
    for (const [k, w] of Object.entries(baseWeights)) {
      if (chosen.includes(k) || w <= 0) continue;
      if (!allowBannedFallback && optBanned.has(k)) continue;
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

  // OPTIMISM: Exclude all beacons seen in this offer from re-appearing on reroll
  if (hasMission(s, 'OPTIMISM')) {
    if (!s.optimismExcluded) s.optimismExcluded = [];
    for (const o of s.currentOffer) {
      if (!s.optimismExcluded.includes(o.type)) s.optimismExcluded.push(o.type);
    }
  }

  // GOURMAND: Each reroll grants +2 temporary Beacon Choices (capped at 6, resets on challenge pick)
  let gourmandNote = '';
  if (hasMission(s, 'GOURMAND')) {
    const before = effectiveChoices(s);
    s.gourmandBonusChoices = Math.min(6 - s.choices, (s.gourmandBonusChoices || 0) + 2);
    const after = effectiveChoices(s);
    if (after > before) gourmandNote = ' · Gourmand: ' + after + '/6 Choices';
  }

  s.beaconRerolls -= 1;
  s.lastActionWasReroll = true;
  const optNote = (hasMission(s, 'OPTIMISM') && s.optimismExcluded.length > 0)
    ? (' · Optimism loại ' + s.optimismExcluded.length + ' màu')
    : '';
  addLog(s, '🎲 Reroll Beacon (còn ' + s.beaconRerolls + ' RR' + optNote + gourmandNote + ')', '');
  s.currentOffer = generateOffer(s);
  return true;
}

function buildMissionMenu(s, tier) {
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
  return choices.length > 0 ? { type: 'MISSION', options: choices } : null;
}

function buildTrialMenu(s, tier) {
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
  return choices.length > 0 ? { type: 'TRIAL', options: choices } : null;
}

function buildDeleteMissionMenu(s, tier) {
  const k = Math.min(s.completedMissions.length, clamp(tier + 2, 2, 5));
  const pool = [...s.completedMissions];
  const choices = [];
  while (choices.length < k && pool.length > 0) {
    const idx = Math.floor(Math.random() * pool.length);
    const mid = pool.splice(idx, 1)[0];
    if (MISSIONS[mid]) choices.push(MISSIONS[mid]);
  }
  return choices.length > 0 ? { type: 'DELETE_MISSION', options: choices } : null;
}

function buildBoonMenu(potencyPct, count) {
  const pool = [...BOONS];
  const k = count || 3;
  const choices = [];
  while (choices.length < k && pool.length > 0) {
    const idx = Math.floor(Math.random() * pool.length);
    const b = pool.splice(idx, 1)[0];
    choices.push(Object.assign({}, b, { potencyPct }));
  }
  return choices.length > 0 ? { type: 'BOON', options: choices } : null;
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
    } else if (item.id === 'TRAINING_ARC') {
      s.trainingArcVioletBonus = 0;
      s.trainingArcTimeAcc = 0;
      addLog(s, '🗑️ Xóa Training Arc (reset bonus Violet về 0)', 'good');
    } else if (item.id === 'INTEREST_SCHEME') {
      s.interestSchemeYellowBonus = 0;
      s.interestSchemePullsAcc = 0;
      addLog(s, '🗑️ Xóa Interest Scheme (reset bonus Yellow về 0)', 'good');
    } else {
      addLog(s, '🗑️ Xóa Mission ' + item.name + ' (mở lại slot Mission mới)', 'good');
    }
    s.chalsSinceMissionDone = 0;
    s.graySeenInCurrentOpenSlot = false;
  } else if (menu.type === 'BOON') {
    // OSTINATO: Picking a duplicate Boon grants +1 Pull per existing copy of that Boon type
    const existingSame = s.boons.filter(b => b.id === item.id).length;
    s.boons.push({ id: item.id, name: item.name, group: item.group, potencyPct: item.potencyPct });
    if (hasMission(s, 'OSTINATO') && existingSame > 0) {
      s.currentPulls += existingSame;
      advanceObjective(s, 'GAIN_PULLS', existingSame);
      addLog(s, '🎵 Ostinato: Trùng Boon ' + item.name + ' -> +' + existingSame + ' Pulls (hiệu lực bản trùng giảm 50%)', 'good');
    }
    if (item.id === 'HEAVENSENT' && s.antiHprTrap) {
      s.hprTrapTriggered = true;
      addLog(s, '⚠️ Chọn Heavensent dính bẫy -HPR% (tăng rủi ro combat)!', 'fail');
    }
    addLog(s, '🔷 Nhận Boon: ' + item.name + ' (' + item.potencyPct + '% Potency)', 'good');
    advanceObjective(s, 'BOON_POTENCY', item.potencyPct);
  }

  popNextPendingMenu(s);

  if (!s.runEnded && s.challengesCompleted >= 4 && !s.freeMissionC4Done && !s.pendingMenu) {
    s.freeMissionC4Done = true;
    enqueueMenu(s, buildMissionMenu(s, 1));
    return;
  }
  if (!s.runEnded && !s.pendingMenu) {
    s.currentOffer = generateOffer(s);
  }
}

function onTimeGained(s, sec) {
  if (sec <= 0) return;
  if (hasMission(s, 'BACKUP_BEAT')) {
    s.backupBeatTimeAcc = (s.backupBeatTimeAcc || 0) + sec;
    const rrGain = Math.floor(s.backupBeatTimeAcc / 300);
    if (rrGain > 0) {
      s.backupBeatTimeAcc %= 300;
      s.beaconRerolls += rrGain;
      s._turnExtraLines.push({ text: '[Backup Beat: +' + rrGain + ' Beacon Reroll]', cls: 'good' });
    }
  }
  if (hasMission(s, 'TRAINING_ARC')) {
    s.trainingArcTimeAcc = (s.trainingArcTimeAcc || 0) + sec;
    const vGain = Math.floor(s.trainingArcTimeAcc / 120);
    if (vGain > 0) {
      s.trainingArcTimeAcc %= 120;
      const before = s.trainingArcVioletBonus || 0;
      s.trainingArcVioletBonus = Math.min(15, before + vGain);
      const actual = s.trainingArcVioletBonus - before;
      if (actual > 0) {
        s._turnExtraLines.push({ text: '[Training Arc: +' + actual + ' Next Violet Pull (' + s.trainingArcVioletBonus + '/15)]', cls: 'good' });
      }
    }
  }
}

function openFlyingChests(s, count, sourceLabel) {
  if (count <= 0) return;
  s.chestsOpenedTotal += count;
  advanceObjective(s, 'OPEN_CHESTS', count);

  // v4.7: Flying Chests NEVER grant End Reward Pulls on their own!
  // They drop random loot items scaled by Loot Quality / Loot Bonus (Looter & Serendipity boons).
  const orphMult = hasMission(s, 'ORPHIONS_GRACE') ? 1.5 : 1.0;
  let lootUnits = 0;
  for (const b of (s.boons || [])) {
    if (b.group === 'LOOT') lootUnits += Math.min(1000, b.potencyPct * orphMult) / 100.0;
  }
  const lootMult = 1.0 + Math.min(2.5, lootUnits * 0.22);
  let itemsDropped = 0;
  for (let i = 0; i < count; i++) {
    itemsDropped += Math.max(1, Math.round((2 + Math.random() * 2.5) * lootMult));
  }
  s.flyingChestItemsFound = (s.flyingChestItemsFound || 0) + itemsDropped;

  // ONLY Jester's Trick converts Flying Chests into End Reward Pulls (~40% per chest => ~1 proc every 2-3 chests)
  let jesterPulls = 0;
  if (hasMission(s, 'JESTERS_TRICK')) {
    for (let i = 0; i < count; i++) {
      if (Math.random() < 0.40) jesterPulls += 1;
    }
    if (jesterPulls > 0) {
      s.jesterProcsTotal = (s.jesterProcsTotal || 0) + jesterPulls;
      s.currentPulls += jesterPulls;
      advanceObjective(s, 'GAIN_PULLS', jesterPulls);
    }
  }

  const tag = sourceLabel ? (sourceLabel + ': ') : '';
  const jesterNote = jesterPulls > 0 ? (' · 🃏 Jester +' + jesterPulls + ' Pull') : '';
  s._turnExtraLines.push({
    text: '[' + tag + '+' + count + ' Flying Chest' + (count > 1 ? 's' : '') + ' -> ' + itemsDropped + ' đồ (LQ/LB ×' + lootMult.toFixed(1) + ')' + jesterNote + ']',
    cls: jesterPulls > 0 ? 'good' : 'gold'
  });

  // CLEANSING GREED: 1 random/highest Curse cleansed per Flying Chest opened
  if (hasMission(s, 'CLEANSING_GREED') && s.totalCurses > 0) {
    const cleaned = cleanseHighestCurses(s, count);
    if (cleaned > 0) {
      s._turnExtraLines.push({ text: '[Cleansing Greed: -' + cleaned + ' Curses]', cls: 'good' });
    }
  }

  // HOARDER: Every 8 Flying Chests grants a 1-of-2 Boon choice at 300% Potency
  if (hasMission(s, 'HOARDER')) {
    s.hoarderFlyingChestsAcc = (s.hoarderFlyingChestsAcc || 0) + count;
    while (s.hoarderFlyingChestsAcc >= 8) {
      s.hoarderFlyingChestsAcc -= 8;
      enqueueMenu(s, buildBoonMenu(300, 2));
      s._turnExtraLines.push({ text: '[Hoarder (8/8 Chests): +1 Boon 300% Potency (1/2)!]', cls: 'good' });
      addLog(s, '🎒 Hoarder: Đủ 8 Flying Chests -> Mở chọn 1/2 Boon ở 300% Potency!', 'good');
    }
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

function applyBeaconEffect(s, beaconId, tier, isChaosExtra, choicesAtPick) {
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
        enqueueMenu(s, buildBoonMenu(pot, 3));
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
      const tArcBonus = hasMission(s, 'TRAINING_ARC') ? (s.trainingArcVioletBonus || 0) : 0;
      const pulls = 10 + tArcBonus;
      if (tArcBonus > 0) {
        s.trainingArcVioletBonus = 0;
        s._turnExtraLines.push({ text: '[Training Arc xả +' + tArcBonus + ' Pulls vào Violet!]', cls: 'good' });
      }
      s.currentPulls += pulls;
      advanceObjective(s, 'GAIN_PULLS', pulls);
      const cVal = tv.VIOLET_CURSES[tier];
      if (hasMission(s, 'EXORCIST')) cleanseHighestCurses(s, cVal);
      else applyCurses(s, cVal, false);
      break;
    }
    case 'YELLOW': {
      const baseChests = tv.YELLOW_CHESTS[tier];
      const intBonus = (!isChaosExtra && hasMission(s, 'INTEREST_SCHEME')) ? (s.interestSchemeYellowBonus || 0) : 0;
      if (intBonus > 0) {
        s.interestSchemeYellowBonus = 0;
        s._turnExtraLines.push({ text: '[Interest Scheme xả +' + intBonus + ' Flying Chests!]', cls: 'gold' });
      }
      openFlyingChests(s, baseChests + intBonus, isChaosExtra ? 'Chaos Yellow' : 'Yellow');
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
        s.timerSec = sideHustleActive ? Math.min(75, s.timerSec + sec) : Math.min(2400, s.timerSec + sec);
        if (!isChaosExtra) s._turnExtraLines.push({ text: '[+' + sec + 's Time]', cls: 'good' });
        advanceObjective(s, 'GAIN_TIME', sec);
        onTimeGained(s, sec);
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

      // BRASS TACKS: Taking an Orange Beacon cleanses 2 Curses per current Beacon Choice!
      if (hasMission(s, 'BRASS_TACKS') && s.totalCurses > 0) {
        const curChoices = Math.max(s.choices, choicesAtPick || s.choices);
        const cleanseAmt = curChoices * 2;
        const removed = cleanseHighestCurses(s, cleanseAmt);
        if (removed > 0) {
          s._turnExtraLines.push({ text: '[Brass Tacks: -' + removed + ' Curses (2 × ' + curChoices + ' Choices)]', cls: 'good' });
          addLog(s, '🧡 Brass Tacks: Lấy Orange -> Tẩy ' + removed + ' Curses (2 × ' + curChoices + ' Choices)!', 'good');
        }
      }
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
      if (hasTrialDone(s, 'DYING_LIGHT') || (s.activeTrial && s.activeTrial.id === 'DYING_LIGHT')) {
        s.endSacrifices += 1;
        s._turnExtraLines.push({ text: '[Dying Light + Rainbow: +1 End Sacrifice]', cls: 'good' });
        addLog(s, '🌈 Dying Light + Rainbow: +1 End Sacrifice!', 'good');
      }
      break;
    }
    case 'GRAY': {
      if (!isChaosExtra) enqueueMenu(s, buildMissionMenu(s, tier));
      break;
    }
    case 'DARK_GRAY': {
      if (!isChaosExtra && s.completedMissions.length > 0) enqueueMenu(s, buildDeleteMissionMenu(s, tier));
      break;
    }
    case 'CRIMSON': {
      if (!isChaosExtra) enqueueMenu(s, buildTrialMenu(s, tier));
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
  const remBefore = s.remainingChallenges;
  const choicesAtPick = effectiveChoices(s);
  const mBefore = computeDerivedMetrics(s);
  const hazard = evaluateChallengeHazard(s, taskType);
  const pullsBefore = s.currentPulls;

  if (s.currentOffer.some(o => o.type === 'GRAY' && !o.obscured) && beaconId !== 'GRAY') s.greySkipCount += 1;
  if (s.currentOffer.some(o => o.type === 'CRIMSON' && !o.obscured) && beaconId !== 'CRIMSON') s.crimsonSkipCount += 1;

  // Reset per-offer reroll modifiers (Optimism exclusion list & Gourmand temp choices)
  s.optimismExcluded = [];
  s.gourmandBonusChoices = 0;
  s.lastActionWasReroll = false;

  const failed = Math.random() < hazard.failProb;

  // STASIS pauses timer while choosing a beacon (~12s saved per interlude)
  const stasisSave = hasMission(s, 'STASIS') ? 12 : 0;
  // GAMBLING BEAST drains 300s (5 mins) per challenge
  const gbDrain = (s.activeTrial && s.activeTrial.id === 'GAMBLING_BEAST') ? 300 : 0;
  const timeSpent = Math.max(15, hazard.estDurationSec - stasisSave) + gbDrain;

  // RED REMAIN: Completing ANY challenge while redRemaining > 0 grants 0 Camp Time!
  const wasRedTask = beaconId !== 'RED' && s.redRemaining > 0;
  const freezeCampTime = (s.activeTrial && s.activeTrial.id === 'CHRONOTRIGGER')
    || beaconId === 'RED'
    || wasRedTask
    || failed;
  const campGain = freezeCampTime ? 0 : mBefore.campSpec.time_per_chal_sec;

  const afterChallenge = s.timerSec - timeSpent;
  if (s.activeTrial && s.activeTrial.id === 'SIDE_HUSTLE') {
    s.timerSec = Math.min(75, afterChallenge + campGain);
  } else if (campGain > 0 && afterChallenge < 900) {
    s.timerSec = Math.min(900, afterChallenge + campGain);
  } else {
    s.timerSec = afterChallenge;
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
    if (beaconId === 'PURPLE') s.purpleStreak = (s.purpleStreak || 0) + 1;
    else if (beaconId === 'BLUE' || beaconId === 'VIOLET' || beaconId === 'GREEN') s.purpleStreak = 0;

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

    if (wasRedTask) s.redRemaining -= 1;
    if (s.rainbowRemaining > 0 && beaconId !== 'RAINBOW') s.rainbowRemaining -= 1;
    if (s.orangeStacks.length > 0) {
      s.orangeStacks = s.orangeStacks.map(v => v - 1).filter(v => v > 0);
      s.orangeRemaining = s.orangeStacks.length > 0 ? Math.max.apply(null, s.orangeStacks) : 0;
      if (s.orangeStacks.length === 0) s.choices = 3;
    }

    if (s.activeTrial && s.activeTrial.id === 'MONOCHROMOKOPIA') {
      s.monoObscuredColors[beaconId] = 7;
    }

    // Track Camp Time gained for Backup Beat & Training Arc
    if (campGain > 0) {
      onTimeGained(s, campGain);
      advanceObjective(s, 'GAIN_TIME', campGain);
    }

    let basePulls = Math.random() < CALIB.economy.prob2BasePulls ? 2 : 1;
    if (hasMission(s, 'KNIFE_EDGE') && remBefore <= 7) {
      const keAdd = Math.max(0, 7 - (remBefore - 1));
      if (keAdd > 0) {
        basePulls += keAdd;
        s._turnExtraLines.push({ text: '[Knife Edge (Rem ' + remBefore + '): +' + keAdd + ' Pulls]', cls: 'good' });
      }
    }
    if (beaconId !== 'GREEN') {
      s.greenStreakFreeChals += 1;
      if (hasMission(s, 'THRILL_SEEKER') && (beaconId === 'RED' || wasRedTask)) {
        const tsAdd = Math.min(4, 1 + Math.floor((s.greenStreakFreeChals - 1) / 6));
        basePulls += tsAdd;
        s._turnExtraLines.push({ text: '[Thrill Seeker (Red · Streak ' + s.greenStreakFreeChals + '): +' + tsAdd + ' Pulls]', cls: 'good' });
      }
    }

    const virtMobs = 14 + Math.floor(Math.random() * 14);
    const radMobs = Math.round(virtMobs * mBefore.radChanceFraction);
    const virtChests = taskType === 'Loot Chests' ? (3 + Math.floor(Math.random() * 4)) : (1 + Math.floor(Math.random() * 2));
    s.chestsOpenedTotal += virtChests;
    s.radiantMobsKilledTotal += radMobs;

    // RADIANT HUNTER: +1 Pull per Radiant mob (max 5/chal); every 15 pulls cleanses 1 RAD_CHANCE curse
    if (hasMission(s, 'RADIANT_HUNTER') && radMobs > 0) {
      const rhPulls = Math.min(5, radMobs);
      basePulls += rhPulls;
      s.radiantHunterPullsAcc = (s.radiantHunterPullsAcc || 0) + rhPulls;
      s._turnExtraLines.push({ text: '[Radiant Hunter: +' + rhPulls + ' Pulls (' + s.radiantHunterPullsAcc + '/15)]', cls: 'good' });
      while (s.radiantHunterPullsAcc >= 15) {
        s.radiantHunterPullsAcc -= 15;
        const cl = cleanseSpecificCurse(s, 'RAD_CHANCE', 1);
        if (cl > 0) s._turnExtraLines.push({ text: '[Radiant Hunter (15P): -1 Radiance Chance Curse!]', cls: 'good' });
      }
    }

    // CHRONOKINESIS: Non-flying chests grant +1 Pull but drain 10s (+5s/extra chest), minus 15s on challenge end
    if (hasMission(s, 'CHRONOKINESIS') && virtChests > 0 && s.timerSec > 90) {
      let cDrain = 0;
      for (let ci = 0; ci < virtChests; ci++) cDrain += 10 + ci * 5;
      cDrain = Math.max(0, cDrain - 15);
      s.timerSec = Math.max(15, s.timerSec - cDrain);
      basePulls += virtChests;
      s._turnExtraLines.push({ text: '[Chronokinesis: ' + virtChests + ' chests -> +' + virtChests + ' Pulls, -' + cDrain + 's]', cls: 'gold' });
    }

    if (s.activeTrial && s.activeTrial.id === 'TREASURY_BILL') {
      s.treasuryTickSec += timeSpent;
      const drain = Math.floor(s.treasuryTickSec / 40);
      if (drain > 0) {
        s.treasuryTickSec %= 40;
        s.currentPulls = Math.max(0, s.currentPulls - drain);
      }
    }

    s.currentPulls += basePulls;
    advanceObjective(s, 'GAIN_PULLS', basePulls);
    applyBeaconEffect(s, beaconId, tier, false, choicesAtPick);

    // MATERIALISM: All completed challenges additionally spawn 2 Flying Chests!
    if (hasMission(s, 'MATERIALISM')) {
      openFlyingChests(s, 2, 'Materialism');
    }

    // TEMPORAL SPUR (v4.7): Disabled while Side Hustle is active; otherwise procs when remBefore !== 1 && timerSec > 120
    let spurDrainedSec = 0;
    if (hasMission(s, 'TEMPORAL_SPUR') && remBefore !== 1) {
      if (isSideHustleActive(s)) {
        s._turnExtraLines.push({ text: '[Temporal Spur bị vô hiệu hóa: Side Hustle đang active]', cls: 'gold' });
      } else if (s.timerSec > 120) {
        s.timerSec -= 120;
        spurDrainedSec = 120;
        s._turnExtraLines.push({ text: '[-120 seconds (Temporal Spur)]', cls: 'fail' });
        const hc = computeDerivedMetrics(s).headroomCap;
        if (hc > 0) {
          const roll = Math.random();
          if (roll < 1 / 3) {
            const fc = 1 + Math.floor(Math.random() * 2);
            openFlyingChests(s, fc, 'Temporal Spur');
          } else if (roll < 2 / 3) {
            s.currentPulls += 3;
            advanceObjective(s, 'GAIN_PULLS', 3);
            s._turnExtraLines.push({ text: '[Temporal Spur thưởng: +3 Pulls]', cls: 'good' });
          } else {
            s.remainingChallenges += 1;
            s._turnExtraLines.push({ text: '[Temporal Spur thưởng: +1 Challenge]', cls: 'good' });
          }
        } else {
          // At C100 cap: fair 50% / 50% split between 1-2 Flying Chests and +3 Pulls
          if (Math.random() < 0.5) {
            const fc = 1 + Math.floor(Math.random() * 2);
            openFlyingChests(s, fc, 'Temporal Spur (C100)');
          } else {
            s.currentPulls += 3;
            advanceObjective(s, 'GAIN_PULLS', 3);
            s._turnExtraLines.push({ text: '[Temporal Spur thưởng (C100): +3 Pulls]', cls: 'good' });
          }
        }
      } else {
        s._turnExtraLines.push({ text: '[Temporal Spur bỏ qua: Timer <= 120s]', cls: 'gold' });
      }
    }

    // COMPLETE CHAOS: random extra beacon (respects Rainbow/Vibrant)
    if (hasMission(s, 'COMPLETE_CHAOS')) {
      const natVibRate = hasMission(s, 'HIGH_SPIRITS')
        ? CALIB.beaconMechanics.natural_vibrant_rate_high_spirits
        : CALIB.beaconMechanics.natural_vibrant_rate_base;
      const extraPool = ['PURPLE', 'RED', 'YELLOW', 'GREEN', 'PINK', 'AQUA'];
      const extraB = extraPool[Math.floor(Math.random() * extraPool.length)];
      const chaosVib = s.rainbowRemaining > 0 || Math.random() < natVibRate;
      const chaosTier = chaosVib ? 1 : 0;
      applyBeaconEffect(s, extraB, chaosTier, true, choicesAtPick);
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
    advanceObjective(s, 'OPEN_CHESTS', virtChests);
    advanceObjective(s, 'KILL_RADIANT_MOBS', radMobs);

    // SACRIFICIAL RITUAL (Patch 2.2.7): Consume 1 Pull -> +2 Remaining Challenges per completed challenge!
    // Runs BEFORE Warmth Devourer so SacRit buffers Warmth Devourer bleed cleanly.
    if (hasMission(s, 'SACRIFICIAL_RITUAL') && remBefore !== 1 && s.currentPulls >= 1) {
      const sacAdd = Math.min(computeDerivedMetrics(s).headroomCap, 2);
      if (sacAdd > 0) {
        s.currentPulls -= 1;
        s.remainingChallenges += sacAdd;
        s._turnExtraLines.push({ text: '[Sacrificial Ritual: -1 Pull -> +' + sacAdd + ' Challenges]', cls: 'good' });
      }
    }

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
    if (s.activeTrial && s.activeTrial.id === 'GAMBLING_BEAST') {
      s.endRerolls += 1;
      s._turnExtraLines.push({ text: '[Gambling Beast: +1 End Reroll, -300s Timer]', cls: 'curse' });
    }
    if (s.activeMission === null && s.freeMissionC4Done) s.chalsSinceMissionDone += 1;

    const greenTag = beaconId === 'GREEN' ? ' · 🛡️ Green không scale quái!' : '';
    const spurTag = spurDrainedSec > 0 ? (' (-' + spurDrainedSec + 's Spur)') : '';
    const obsNote = offer.obscured ? ' [Giải mã: ' + BEACONS[beaconId].name + ' T' + (tier + 1) + ']' : '';
    addLog(
      s,
      'C' + s.challengesCompleted + ' ' + BEACONS[beaconId].name + ' (' + taskType + ') — PASS · -' + timeSpent + 's' + spurTag + ' · +' + basePulls + 'P · ⚔️' + virtMobs + ' (✨' + radMobs + ')' + greenTag + obsNote,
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

  if (!failed && s.challengesCompleted >= 4 && !s.freeMissionC4Done) {
    s.freeMissionC4Done = true;
    enqueueMenu(s, buildMissionMenu(s, 1));
  }

  popNextPendingMenu(s);

  if (s.timerSec <= 0) {
    s.timerSec = 0;
    s.runEnded = true;
    s.pendingMenu = null;
    s.pendingMenuQueue = [];
    s.endReason = 'Hết Timer (0:00)';
    openEndChest(s);
  } else if (s.remainingChallenges <= 0) {
    s.runEnded = true;
    s.pendingMenu = null;
    s.pendingMenuQueue = [];
    s.endReason = s.challengesCompleted >= 99 ? 'Chạm Trần C100!' : 'Hoàn Tất Toàn Bộ Remaining Challenges';
    openEndChest(s);
  } else if (!s.pendingMenu) {
    s.currentOffer = generateOffer(s);
  }

  return { failed, offer, hazard };
}
