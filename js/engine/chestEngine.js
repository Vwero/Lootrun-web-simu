/* End Reward Chest Simulator (Interactive, Auto & Standalone Manual Tester) */
import { CALIB } from '../data/calibration.js';
import { addLog, hasTrialDone } from './state.js';
import { computeDerivedMetrics } from './challengeEngine.js';

export function rollSingleChestBatch(pullsCount) {
  const pulls = Math.max(0, Math.round(pullsCount));
  const dr = CALIB.economy.dropRates;
  let mythics = 0;
  let shinies = 0;
  let augments = 0;
  let fabled = 0;
  let tomes = 0;
  let legendary = 0;

  for (let i = 0; i < pulls; i++) {
    if (Math.random() < dr.mythic) {
      mythics += 1;
      if (Math.random() < 0.25) shinies += 1;
    }
    if (Math.random() < dr.augment) augments += 1;
    if (Math.random() < 0.0025) fabled += 1;
    if (Math.random() < 0.0030) tomes += 1;
    if (Math.random() < 0.025) legendary += 1;
  }

  return {
    pulls: pulls,
    mythics: mythics,
    shinies: shinies,
    augments: augments,
    fabled: fabled,
    tomes: tomes,
    legendary: legendary,
    pMythicRoll: (pulls > 0 ? (1 - Math.pow(1 - dr.mythic, pulls)) * 100 : 0).toFixed(2),
    pShinyRoll: (pulls > 0 ? (1 - Math.pow(1 - dr.shiny_mythic, pulls)) * 100 : 0).toFixed(2),
    pAugRoll: (pulls > 0 ? (1 - Math.pow(1 - dr.augment, pulls)) * 100 : 0).toFixed(2)
  };
}

function performChestRoll(s, actionLabel) {
  const cs = s.chestState;
  cs.rollCount += 1;
  const batch = rollSingleChestBatch(cs.pullsPerRoll);
  cs.history.unshift(Object.assign({ rollNum: cs.rollCount, action: actionLabel }, batch));
  cs.totalPullsRolled += batch.pulls;
  cs.totalMythics += batch.mythics;
  cs.totalShinies += batch.shinies;
  cs.totalAugments += batch.augments;

  s.chestRewards = Object.assign({
    effectivePulls: cs.totalEffectivePulls,
    pMythic: cs.pMythicTotal,
    pShiny: cs.pShinyTotal,
    pAug: cs.pAugTotal,
    gotMythic: batch.mythics > 0,
    gotShiny: batch.shinies > 0,
    rollNum: cs.rollCount
  }, batch);

  const lootMsg = batch.shinies > 0
    ? '✨ SHINY MYTHIC x' + batch.shinies + '!'
    : (batch.mythics > 0 ? '🔥 MYTHIC x' + batch.mythics + '!' : 'Chưa ra Mythic');
  addLog(s, '📦 ' + actionLabel + ' (' + batch.pulls + 'P): ' + lootMsg + ' · Aug: ' + batch.augments + ' · Fabled: ' + batch.fabled, batch.mythics > 0 ? 'good' : '');
  return s.chestRewards;
}

export function openEndChest(s) {
  s.pendingMenu = null;
  if (!s.runEnded) {
    s.runEnded = true;
    s.endReason = 'Kết thúc chủ động (Cashout)';
  }
  if (s.chestOpened && s.chestState) return s.chestRewards;

  const allInDone = hasTrialDone(s, 'ALL_IN');
  const initialEffRerolls = s.endRerolls + (allInDone ? s.endSacrifices * 3 : 0);
  const initialEffSac = allInDone ? 0 : s.endSacrifices;
  const initialPulls = s.currentPulls;

  s.chestState = {
    initialPulls,
    initialEffRerolls,
    initialEffSac,
    pullsPerRoll: initialPulls,
    rerollsLeft: initialEffRerolls,
    sacrificesLeft: initialEffSac,
    rollCount: 0,
    history: [],
    totalMythics: 0,
    totalShinies: 0,
    totalAugments: 0,
    totalPullsRolled: 0
  };

  const m = computeDerivedMetrics(s);
  const dr = CALIB.economy.dropRates;
  s.chestState.totalEffectivePulls = m.effectivePulls;
  s.chestState.pMythicTotal = ((1 - Math.pow(1 - dr.mythic, m.effectivePulls)) * 100).toFixed(2);
  s.chestState.pShinyTotal = ((1 - Math.pow(1 - dr.shiny_mythic, m.effectivePulls)) * 100).toFixed(2);
  s.chestState.pAugTotal = ((1 - Math.pow(1 - dr.augment, m.effectivePulls)) * 100).toFixed(2);

  s.chestOpened = true;
  return performChestRoll(s, 'Mở Rương #1');
}

export function rerollEndChest(s) {
  if (!s.chestOpened) openEndChest(s);
  if (!s.chestState || s.chestState.rerollsLeft <= 0) return null;
  s.chestState.rerollsLeft -= 1;
  s.endRerolls = Math.max(0, s.endRerolls - 1);
  return performChestRoll(s, 'Reroll Rương #' + (s.chestState.rollCount + 1));
}

export function sacrificeEndChest(s) {
  if (!s.chestOpened) openEndChest(s);
  if (!s.chestState || s.chestState.sacrificesLeft <= 0) return null;
  s.chestState.sacrificesLeft -= 1;
  s.endSacrifices = Math.max(0, s.endSacrifices - 1);
  s.chestState.pullsPerRoll = Math.max(0, Math.floor(s.chestState.pullsPerRoll * 0.80));
  return performChestRoll(s, 'Sacrifice (giữ 80% -> ' + s.chestState.pullsPerRoll + 'P)');
}

export function autoRollEndChest(s, stopOnMythic) {
  if (!s.chestOpened) openEndChest(s);
  const cs = s.chestState;
  if (!cs) return null;
  const stopMyth = stopOnMythic !== false;
  let guard = 0;
  while (cs.rerollsLeft > 0 && guard < 50) {
    if (stopMyth && s.chestRewards && s.chestRewards.gotMythic) break;
    rerollEndChest(s);
    guard++;
  }
  return s.chestRewards;
}
