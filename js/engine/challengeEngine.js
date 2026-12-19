/* Challenge Scaling, Duration & Fail Probability Engine (ES Module) */
import { CALIB } from '../data/calibration.js';
import { clamp, sigmoid, hasTrialDone } from './state.js';
import { evaluateWarriorStats } from './playerStats.js';

export function computeDerivedMetrics(s) {
  const modeObj = CALIB[s.calibMode] || CALIB.elite;
  const campSpec = modeObj.camps[s.camp] || modeObj.camps.SILENT_EXPANSE;
  const headroomCap = Math.max(0, (s.maxBaseChallenges - s.failedChallenges) - (s.challengesCompleted + s.remainingChallenges));

  const nHp = s.curseBuckets.HEALTH || 0;
  const nDmg = s.curseBuckets.DAMAGE || 0;
  const nDr = s.curseBuckets.RESISTANCE || 0;
  const radPower = s.curseBuckets.RAD_POWER || 0;
  const nRadCh = s.curseBuckets.RAD_CHANCE || 0;

  const drFraction = Math.min(0.70, 0.025 * nDr);
  const radChanceFraction = Math.min(1.00, 0.025 * nRadCh);

  // Mob scaling uses mobScaleLevel (Green PASS does NOT increment it; FAIL DOES increment it!)
  const scaleDepth = Math.max(0, s.mobScaleLevel);
  const mobEhp = (1.0 + campSpec.mob_hp_per_chal * scaleDepth + 0.25 * nHp) / Math.max(0.30, 1.0 - drFraction);
  const mobDmg = 1.0 + campSpec.mob_dmg_per_chal * scaleDepth + 0.25 * nDmg;

  const pStats = evaluateWarriorStats(s);

  const baseRerolls = s.chestState
    ? s.chestState.initialEffRerolls
    : (s.endRerolls + (hasTrialDone(s, 'ALL_IN') ? s.endSacrifices * 3 : 0));
  const baseSac = s.chestState
    ? s.chestState.initialEffSac
    : (hasTrialDone(s, 'ALL_IN') ? 0 : s.endSacrifices);
  const basePulls = s.chestState ? s.chestState.initialPulls : s.currentPulls;
  const sacRetain = Math.pow(0.80, baseSac);
  const effectivePulls = Math.round(basePulls * (1 + baseRerolls) * sacRetain);

  return {
    headroomCap,
    campSpec,
    mobEhp,
    mobDmg,
    scaleDepth,
    drFraction,
    radPower,
    radChanceFraction,
    playerStats: pStats,
    effectiveBoonScore: pStats.boonScore,
    totalBoonPotencyPct: pStats.totalBoonPotencyPct,
    effRerolls: baseRerolls,
    effSac: baseSac,
    effectivePulls
  };
}

/**
 * Evaluates realistic challenge duration & fail probability using:
 *  - Player's live scaled eHP & Single/Multi-Target DPS @ 12 CPS (Warrior Ascendancy vs Idol)
 *  - Mob EHP / DMG scaling (mobScaleLevel + Curses)
 *  - Joint Radiant Power x Radiant Chance% threat & time stretch
 */
export function evaluateChallengeHazard(s, taskType) {
  const m = computeDerivedMetrics(s);
  const p = m.playerStats;
  const tt = taskType || 'Loot Chests';

  const isCombatAoE = (tt === 'Slay' || tt === 'Defend');
  const effectiveDps = isCombatAoE ? p.dpsMulti : p.dpsSingle;
  const refDps = isCombatAoE ? 750000 : 180000;
  const refEhp = 95000;

  // 1. Duration scaling by Task Type, TTK (mobEHP vs player DPS), Curse HP, Radiant Chance% & Power, and Mobility
  const taskTimeMult = tt === 'Defend' ? 1.12 : (tt === 'Slay' ? 1.06 : (tt === 'Destroy Objective' ? 0.88 : 0.92));
  const dpsRatio = Math.max(0.20, effectiveDps / refDps);
  const ttkFactor = clamp(Math.pow(m.mobEhp / (4.5 * dpsRatio), 0.28), 0.72, 1.95);
  const radTimeMult = 1.0 + m.radChanceFraction * (isCombatAoE ? 0.85 : 0.48) * (1.0 + Math.min(0.35, m.radPower * 0.014));
  const mobFactor = (tt === 'Loot Chests' || tt === 'Destroy Objective') ? p.mobilityFactor : (0.5 + 0.5 * p.mobilityFactor);

  const estDurationSec = Math.max(22, Math.round(m.campSpec.median_sec_per_challenge * taskTimeMult * ttkFactor * radTimeMult * mobFactor));
  const radTimeStretchPct = Math.round((radTimeMult - 1.0) * 100);

  if (s.requiemRemainingSec > 0) {
    return {
      failProb: 0.002,
      estDurationSec,
      radTimeStretchPct,
      jointRadThreat: 0,
      survGap: 0,
      dpsGap: 0
    };
  }

  // 2. Fail Probability based on Player eHP/DPS vs Mob Difficulty + Joint Radiant Threat
  const taskSens = tt === 'Defend' ? 1.35 : (tt === 'Slay' ? 1.25 : (tt === 'Loot Chests' ? 0.72 : 0.62));
  const taskLogit = tt === 'Defend' ? 0.82 : (tt === 'Slay' ? 0.72 : (tt === 'Destroy Objective' ? -0.45 : 0.0));
  const campLogit = m.campSpec.tier === 'HARD' ? 0.80 : (m.campSpec.tier === 'EASY' ? -0.75 : 0.0);

  // Survival & DPS gaps relative to baseline meta warrior
  const ehpNorm = Math.max(0.25, p.scaledEhp / refEhp);
  const survGap = Math.log(Math.max(0.20, (m.mobDmg * 0.32) / ehpNorm));
  const dpsGap  = Math.log(Math.max(0.20, (m.mobEhp * 0.16) / dpsRatio));

  const isElite = s.calibMode === 'elite';
  const baseIntercept = isElite ? -5.95 : -5.25;

  const rp = m.radPower;
  const rc = m.radChanceFraction;
  const jointIndex = rp * rc;
  let radThreatLogit = 0.085 * jointIndex * taskSens;
  if (rp >= 8 && rc >= 0.25) radThreatLogit += 0.35 * taskSens;
  if (rp >= 14 && rc >= 0.45) radThreatLogit += 0.75 * taskSens;
  if (rp >= 22 && rc >= 0.65) radThreatLogit += 1.25 * taskSens;

  const trialPenalty = (s.activeTrial && s.activeTrial.id === 'IMPERITIA') ? 0.55 : 0.0;
  const hprPenalty = s.hprTrapTriggered ? 0.48 : 0.0;

  const z = baseIntercept
    + (isElite ? 0.62 : 0.78) * survGap
    + (isElite ? 0.38 : 0.50) * dpsGap
    + (isElite ? 0.03 : 0.05) * (s.totalCurses / 20.0)
    + taskLogit
    + campLogit
    + radThreatLogit
    + trialPenalty
    + hprPenalty;

  return {
    failProb: clamp(sigmoid(z), 0.001, 0.85),
    estDurationSec,
    radTimeStretchPct,
    jointRadThreat: Number(jointIndex.toFixed(1)),
    survGap: Number(survGap.toFixed(2)),
    dpsGap: Number(dpsGap.toFixed(2))
  };
}

export function rollTaskType(s) {
  const tasks = CALIB[s.calibMode].tasks;
  const r = Math.random();
  let acc = 0;
  for (const [k, v] of Object.entries(tasks)) {
    acc += v.spawn_prob;
    if (r <= acc) return k;
  }
  return 'Loot Chests';
}
