/* Auto Stepper & Monte Carlo A/B Benchmark Runner (ES Module) */
import { createInitialState, rerollOffer, pickOffer, selectMenuOption } from '../engine/beaconLogic.js';
import { computeDerivedMetrics } from '../engine/challengeEngine.js';
import { openEndChest, rerollEndChest, autoRollEndChest } from '../engine/chestEngine.js';
import { evaluateOfferAndAdvisor, rankMenuItems } from './rerollAdvisor.js';

export function autoStep(s) {
  if (s.runEnded) {
    if (!s.chestOpened) {
      openEndChest(s);
    } else if (s.chestState && s.chestState.rerollsLeft > 0 && !(s.chestRewards && s.chestRewards.gotMythic)) {
      rerollEndChest(s);
    }
    return;
  }
  if (s.pendingMenu) {
    const rankedMenu = rankMenuItems(s);
    selectMenuOption(s, rankedMenu.length > 0 ? rankedMenu[0].idx : 0);
    return;
  }
  const adv = evaluateOfferAndAdvisor(s);
  if (adv.verdict === 'REROLL NOW' && s.beaconRerolls > 0) {
    rerollOffer(s);
    return;
  }
  const pickIdx = adv.best ? adv.best.offer.index : 0;
  pickOffer(s, pickIdx, { top1: adv.best ? adv.best.offer.type : null, stage: adv.stageInfo.stage });
}

export function runMonteCarlo(opts) {
  const count = Math.max(50, Math.min(2000, opts.count || 300));
  const results = [];
  for (let i = 0; i < count; i++) {
    const s = createInitialState(Object.assign({}, opts, { ignoreCampBank: true }));
    let guard = 0;
    while (!s.runEnded && guard < 800) {
      autoStep(s);
      guard++;
    }
    if (!s.chestOpened) openEndChest(s);
    autoRollEndChest(s, true);
    const m = computeDerivedMetrics(s);
    results.push({
      challenges: s.challengesCompleted,
      fails: s.failedChallenges,
      pulls: s.currentPulls,
      effPulls: m.effectivePulls,
      curses: s.totalCurses,
      radPower: m.radPower,
      radChancePct: Math.round(m.radChanceFraction * 100),
      mythics: s.chestState ? s.chestState.totalMythics : 0,
      endReason: s.endReason
    });
  }
  results.sort((a, b) => a.effPulls - b.effPulls);
  const med = results[Math.floor(results.length / 2)];
  const p90 = results[Math.floor(results.length * 0.9)];
  const avgEff = Math.round(results.reduce((a, r) => a + r.effPulls, 0) / results.length);
  const avgChal = (results.reduce((a, r) => a + r.challenges, 0) / results.length).toFixed(1);
  const totChals = results.reduce((a, r) => a + r.challenges + r.fails, 0);
  const totFails = results.reduce((a, r) => a + r.fails, 0);
  const failRate = ((totFails / Math.max(1, totChals)) * 100).toFixed(2);
  const over1000 = results.filter(r => r.effPulls > 1000).length;
  const reachedC90 = results.filter(r => r.challenges >= 90).length;
  const mythicRuns = results.filter(r => r.mythics > 0).length;

  return {
    count, results,
    medEff: med ? med.effPulls : 0,
    p90Eff: p90 ? p90.effPulls : 0,
    avgEff, avgChal, failRate,
    over1000Pct: ((over1000 / count) * 100).toFixed(1),
    c90Pct: ((reachedC90 / count) * 100).toFixed(1),
    mythicRunPct: ((mythicRuns / count) * 100).toFixed(1)
  };
}
