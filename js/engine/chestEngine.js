/* End Reward Chest Simulator + True Sacrifice S/(S+1) Camp Bank + Lootrun Tokens (v4.2) */
import { CALIB } from '../data/calibration.js';
import {
  MAX_TOKENS_PER_RUN, TOKEN_PULLS_BONUS, TOKEN_REROLL_BONUS,
  addLog, hasTrialDone
} from './state.js';
import {
  sacrificeRetentionRatio, computeSacrificedPulls,
  recordCampSacrifice, consumeCampBankOnCompletion
} from '../analytics/campBank.js';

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

function refreshChestProbabilities(s) {
  const cs = s.chestState;
  if (!cs) return;
  const dr = CALIB.economy.dropRates;
  const effPulls = Math.round(cs.initialPulls * (1 + cs.initialEffRerolls));
  const sacRatio = sacrificeRetentionRatio(cs.sacrificesLeft);
  cs.totalEffectivePulls = effPulls;
  cs.pMythicTotal = ((1 - Math.pow(1 - dr.mythic, effPulls)) * 100).toFixed(2);
  cs.pShinyTotal = ((1 - Math.pow(1 - dr.shiny_mythic, effPulls)) * 100).toFixed(2);
  cs.pAugTotal = ((1 - Math.pow(1 - dr.augment, effPulls)) * 100).toFixed(2);
  cs.sacrificeRetentionPct = (sacRatio * 100).toFixed(1);
  cs.sacrificePreviewPulls = computeSacrificedPulls(cs.initialPulls, cs.sacrificesLeft);
  if (s.chestRewards) {
    s.chestRewards.effectivePulls = effPulls;
    s.chestRewards.pMythic = cs.pMythicTotal;
    s.chestRewards.pShiny = cs.pShinyTotal;
    s.chestRewards.pAug = cs.pAugTotal;
  }
}

export function useLootrunToken(s) {
  if (!s || s.tokensUsed >= MAX_TOKENS_PER_RUN) return false;
  if (s.chestState && s.chestState.sacrificed) return false;

  s.tokensUsed += 1;
  s.endRerolls += TOKEN_REROLL_BONUS;
  s.currentPulls += TOKEN_PULLS_BONUS;

  if (s.chestOpened && s.chestState) {
    s.chestState.initialPulls += TOKEN_PULLS_BONUS;
    s.chestState.pullsPerRoll += TOKEN_PULLS_BONUS;
    s.chestState.initialEffRerolls += TOKEN_REROLL_BONUS;
    s.chestState.rerollsLeft += TOKEN_REROLL_BONUS;
    refreshChestProbabilities(s);
  }

  addLog(s, '🎟️ Dùng Lootrun Token (' + s.tokensUsed + '/' + MAX_TOKENS_PER_RUN + '): +' + TOKEN_REROLL_BONUS + ' End Reroll & +' + TOKEN_PULLS_BONUS + ' Pulls!', 'good');
  return true;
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

  if (!s.ignoreCampBank && s.bankedPullsFromPrevRun > 0) {
    if (s.challengesCompleted >= 4) {
      consumeCampBankOnCompletion(s.camp, s.challengesCompleted);
    } else {
      s.currentPulls = Math.max(0, s.currentPulls - s.bankedPullsFromPrevRun);
      addLog(s, '🏦 Kết thúc trước C4: Bảo toàn +' + s.bankedPullsFromPrevRun + ' Pulls trong Camp Bank (không bị mất)!', 'good');
    }
  }

  const allInDone = hasTrialDone(s, 'ALL_IN');
  const initialEffRerolls = s.endRerolls + (allInDone ? s.endSacrifices * 3 : 0);
  const initialEffSac = allInDone ? 0 : s.endSacrifices;
  const initialPulls = s.currentPulls;

  s.chestState = {
    initialPulls,
    initialEffRerolls,
    initialEffSac,
    allInConverted: allInDone && s.endSacrifices > 0,
    pullsPerRoll: initialPulls,
    rerollsLeft: initialEffRerolls,
    sacrificesLeft: initialEffSac,
    sacrificed: false,
    sacrificedPullsBanked: 0,
    sacrificedCountUsed: 0,
    rollCount: 0,
    history: [],
    totalMythics: 0,
    totalShinies: 0,
    totalAugments: 0,
    totalPullsRolled: 0
  };

  refreshChestProbabilities(s);
  s.chestOpened = true;
  return performChestRoll(s, 'Mở Rương #1');
}

export function rerollEndChest(s) {
  if (!s.chestOpened) openEndChest(s);
  if (!s.chestState || s.chestState.sacrificed || s.chestState.rerollsLeft <= 0) return null;
  s.chestState.rerollsLeft -= 1;
  s.endRerolls = Math.max(0, s.endRerolls - 1);
  return performChestRoll(s, 'Reroll Rương #' + (s.chestState.rollCount + 1));
}

export function sacrificeEndChest(s) {
  if (!s.chestOpened) openEndChest(s);
  const cs = s.chestState;
  if (!cs || cs.sacrificed || cs.sacrificesLeft <= 0) return null;

  const sacCount = cs.sacrificesLeft;
  const ratio = sacrificeRetentionRatio(sacCount);
  const banked = s.ignoreCampBank
    ? computeSacrificedPulls(cs.initialPulls, sacCount)
    : recordCampSacrifice(s.camp, cs.initialPulls, sacCount);

  cs.sacrificed = true;
  cs.sacrificedPullsBanked = banked;
  cs.sacrificedCountUsed = sacCount;
  cs.sacrificeRetentionPct = (ratio * 100).toFixed(1);
  cs.sacrificesLeft = 0;
  cs.rerollsLeft = 0;
  s.endSacrifices = 0;

  addLog(
    s,
    '🩸 SACRIFICE (' + sacCount + 'x = ' + sacCount + '/' + (sacCount + 1) + ' = ' + cs.sacrificeRetentionPct + '%): Bỏ rương hiện tại, lưu +' + banked + ' Pulls vào Camp Bank cho run tiếp theo!',
    'curse'
  );
  return { banked, sacCount, retentionPct: cs.sacrificeRetentionPct };
}

export function autoRollEndChest(s, stopOnMythic) {
  if (!s.chestOpened) openEndChest(s);
  const cs = s.chestState;
  if (!cs || cs.sacrificed) return null;
  const stopMyth = stopOnMythic !== false;
  let guard = 0;
  while (cs.rerollsLeft > 0 && guard < 50) {
    if (stopMyth && s.chestRewards && s.chestRewards.gotMythic) break;
    rerollEndChest(s);
    guard++;
  }
  return s.chestRewards;
}
