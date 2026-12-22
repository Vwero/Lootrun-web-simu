/* Dynamic 8-Axis Weights, Marginal RR/Sac Balance & Token Insurance Curve (v4.7) */
import { clamp, effectiveChoices, hasMission, hasTrialDone, maxMissionSlots } from '../engine/state.js';
import { computeDerivedMetrics } from '../engine/challengeEngine.js';
import { DEFAULT_WEIGHTS } from './weightsConfig.js';

export const AXIS_LABELS = [
  'Base Raw Pulls',
  'Base End Reward Rerolls',
  'Base End Reward Sacrifices',
  'Base Setup and Beacon Pool',
  'Base Timer and Challenge Cap',
  'Base Flying Chests',
  'Base Survival and Curse Cleanse',
  'Base Active Objective Rush'
];

const BASE_WEIGHTS = {
  MAX_PULL:        [1.45, 1.00, 0.75, 1.20, 1.15, 0.55, 1.00, 1.10],
  SACRIFICE_STACK: [0.85, 0.95, 1.80, 1.30, 1.15, 0.45, 1.15, 1.20],
  CASHOUT:         [1.10, 1.55, 1.50, 1.25, 1.10, 0.45, 1.25, 1.25],
  FLYING_CHEST:    [0.70, 0.65, 0.50, 1.15, 1.00, 1.85, 0.90, 1.15]
};

function isTrialActiveOrDone(s, id) {
  return (s.activeTrial && s.activeTrial.id === id) || hasTrialDone(s, id);
}

export function computeWeightContext(s, wCfg) {
  const w = wCfg || DEFAULT_WEIGHTS;
  const metrics = computeDerivedMetrics(s);
  const c = Math.max(0, s.challengesCompleted || 0);
  const rem = Math.max(0, s.remainingChallenges || 0);
  const timer = Math.max(0, s.timerSec || 0);
  const choices = effectiveChoices(s);
  const missionsDone = (s.completedMissions || []).length;
  const maxSlots = Math.max(maxMissionSlots(s), missionsDone);
  const dyingLight = isTrialActiveOrDone(s, 'DYING_LIGHT');
  const allIn = isTrialActiveOrDone(s, 'ALL_IN');
  const tokensUsed = Math.max(0, s.tokensUsed || 0);
  const alerts = [];

  // 1. Pool Multipliers
  let orangeMult;
  if (choices >= 6) {
    orangeMult = 0.25;
  } else if (c <= 10) {
    orangeMult = w.orangeEarlyC10Boost;
    if (s.orangeRemaining > 0 && s.orangeRemaining <= 3) {
      orangeMult = Math.max(orangeMult, 1.70);
      alerts.push('Orange expiring (OrangeRem=' + s.orangeRemaining + ')');
    }
  } else if (s.orangeRemaining > 0 && s.orangeRemaining <= 3) {
    orangeMult = Math.max(1.55, w.orangeMidBoost + 0.25);
    alerts.push('Orange expiring (OrangeRem=' + s.orangeRemaining + ')');
  } else if (s.orangeRemaining === 0) {
    orangeMult = Math.max(1.35, w.orangeMidBoost + 0.15);
  } else {
    orangeMult = w.orangeMidBoost;
  }

  let rainbowMult;
  if (c < 10) {
    rainbowMult = 0.0;
  } else if (s.rainbowRemaining === 0) {
    rainbowMult = dyingLight ? 1.85 : 1.55;
    alerts.push(dyingLight ? 'Rainbow inactive under Dying Light' : 'Rainbow inactive (RainbowRem=0)');
  } else if (s.rainbowRemaining <= 3) {
    rainbowMult = dyingLight ? 1.55 : 1.30;
  } else {
    rainbowMult = dyingLight ? 1.20 : 0.85;
  }

  let greyMult;
  if (s.activeMission !== null || missionsDone >= maxSlots || rem === 1) {
    greyMult = 0.0;
  } else if (s.greySkipCount >= 10) {
    greyMult = 2.15;
    alerts.push('Gray phase-out imminent (' + s.greySkipCount + ' skips)');
  } else if (s.greySkipCount >= 8) {
    greyMult = 1.85;
  } else if (s.greySkipCount >= 6) {
    greyMult = 1.55;
  } else {
    greyMult = 1.20 + (c > 55 ? 0.15 : 0.0);
  }

  let crimsonMult;
  if (c < 20 || c > 70 || s.activeTrial !== null || rem === 1) {
    crimsonMult = 0.0;
  } else {
    if (c >= 60) { crimsonMult = 2.05; alerts.push('Crimson closing soon (C' + c + '/70)'); }
    else if (c >= 45) crimsonMult = 1.75;
    else crimsonMult = 1.45;
    if (s.crimsonSkipCount >= 6) crimsonMult += 0.25;
    else if (s.crimsonSkipCount > 3) crimsonMult += 0.15;
  }

  const pools = {
    orangePoolMult: orangeMult,
    rainbowPoolMult: rainbowMult,
    greyPoolMult: greyMult,
    crimsonPoolMult: crimsonMult
  };

  // 2. State Multipliers M_0 .. M_7 (with Marginal RR/Sac & Token Stop-Loss Insurance Balance)
  const m = [1, 1, 1, 1, 1, 1, 1, 1];
  const totalPulls = Math.max(0, s.currentPulls || 0);
  const effRerolls = metrics.effRerolls;
  const sac = Math.max(0, s.endSacrifices || 0);
  const goal = s.goal || 'MAX_PULL';

  // M_0: Raw Pulls — amplified by (1 + effRerolls) & Token multiplier
  const rerollAmp = 1.0 + Math.min(0.55, 0.05 * effRerolls + 0.04 * tokensUsed);
  const pullSat = (goal === 'CASHOUT' || goal === 'SACRIFICE_STACK')
    ? 1.0 / (1.0 + totalPulls / 2500.0)
    : 1.0;
  const endRush = (rem <= 3 && goal === 'MAX_PULL') ? 1.15 : 1.0;
  m[0] = clamp(rerollAmp * pullSat * endRush, 0.65, 1.85);

  // M_1: End Reroll — Marginal EV slope 1 / (1 + R) scaled by current Pulls
  const marginalRr = 1.0 / (1.0 + effRerolls); // 1.0 at R=0, 0.5 at R=1, 0.25 at R=3 (3 tokens), 0.167 at R=5
  const pullFuel = Math.min(0.60, totalPulls / 550.0);
  m[1] = clamp(0.75 + 0.65 * Math.min(1.0, marginalRr * 2.2) + pullFuel, 0.70, 1.85);

  // M_2: End Sacrifice — Insurance Put-Option Curve (Stop-Loss for Token & High-Pull runs!)
  if (allIn) {
    // All In converts +1 Sac -> +3 End RR: value by 3 / (1 + R)
    const allInMarginal = Math.min(1.0, (3.0 / (1.0 + effRerolls)) * 0.65);
    m[2] = clamp(1.15 + 0.45 * allInMarginal + Math.min(0.40, totalPulls / 700.0), 0.85, 1.90);
  } else if (goal === 'SACRIFICE_STACK') {
    const sacUrg = sac === 0 ? 1.65 : (sac < 4 ? 1.45 : (sac < 6 ? 1.25 : (sac < 8 ? 1.05 : 0.85)));
    m[2] = clamp(sacUrg + Math.min(0.25, totalPulls / 1200.0), 0.75, 1.85);
  } else if (s.shinyHunt) {
    // SHINY HUNT MODE (p_shiny = 1/100,000 => ~97-98% dry/run):
    //   Exact Markov EV: S=1 (+94%), S=2 (+45% marg), S=3 (+28% marg), S=4 (+20% marg) ALL beat +1 End RR (+16.7%)!
    const tokenStakeBoost = tokensUsed > 0 ? (0.08 * tokensUsed) : 0.0;
    if (sac === 0) {
      m[2] = clamp(1.62 + tokenStakeBoost, 1.45, 1.90);
      if (c >= 15) alerts.push('✨ Săn Shiny: Sacrifice = 0 — ưu tiên gom Sac lên S=2..4!');
    } else if (sac === 1) {
      m[2] = clamp(1.44 + tokenStakeBoost * 0.6, 1.30, 1.75);
    } else if (sac === 2) {
      m[2] = clamp(1.26 + tokenStakeBoost * 0.4, 1.15, 1.50);
    } else if (sac === 3) {
      m[2] = clamp(1.10 + tokenStakeBoost * 0.2, 1.00, 1.28);
    } else {
      m[2] = 0.88;
    }
  } else {
    // Standard Combined Cashout (Mythic + Augment + Ward, p ~ 1/10,000):
    //   S = 0: CRITICAL Insurance Stop-Loss (+53% long-run EV/Token, 3.2x +1 RR!)
    //   S = 1: Balanced (+14.5% marginal, comparable to +1 RR)
    //   S = 2: Tapering (+6.4% marginal)
    //   S >= 3: Saturated (+3.6% marginal — yield slots to pull multipliers & combos)
    const tokenStakeBoost = tokensUsed > 0 ? (0.10 * tokensUsed) : 0.0;
    const pullStakeBoost = Math.min(0.25, totalPulls / 900.0);
    if (sac === 0) {
      m[2] = clamp(1.38 + tokenStakeBoost + pullStakeBoost, 1.20, 1.85);
      if (tokensUsed > 0 && c >= 15) alerts.push('Bảo hiểm Sacrifice = 0 (Run ' + tokensUsed + ' Token — nên có ít nhất 1 Sac!)');
    } else if (sac === 1) {
      m[2] = clamp(1.02 + tokenStakeBoost * 0.4 + pullStakeBoost * 0.5, 0.90, 1.35);
    } else if (sac === 2) {
      m[2] = clamp(0.80 + pullStakeBoost * 0.3, 0.70, 0.95);
    } else {
      m[2] = clamp(0.62, 0.55, 0.75);
    }
  }

  // M_3: Setup & Pool Window
  let setup = 0.85;
  if (c <= 10) setup += 0.40;
  const openSlots = Math.max(0, maxSlots - missionsDone);
  if (c <= 50) setup += 0.06 * openSlots;
  if (choices < 6) setup += (s.orangeRemaining <= 3 ? 0.28 : 0.14);
  if (c >= 10 && s.rainbowRemaining === 0) setup += 0.20;
  if (c >= 45 && c <= 70 && s.activeTrial === null) setup += 0.22;
  if (dyingLight) setup += 0.15;
  if (c > 70 && openSlots === 0 && choices >= 6) setup *= 0.75;
  m[3] = clamp(setup, 0.55, 1.95);

  // M_4: Run Longevity
  let longv = 1.0;
  if (timer > 0 && timer < w.rerollLowTimerEmergencySec) {
    longv += 0.75;
    alerts.push('RED ALERT: Timer < ' + w.rerollLowTimerEmergencySec + 's');
  } else if (s.redRemaining > 0 && timer > 0 && timer < w.redActiveGreenTimerSec) {
    longv += (timer < 240 ? 0.50 : 0.30);
    alerts.push('RED ACTIVE: Timer ' + timer + 's (' + s.redRemaining + ' Red)');
  } else if (timer >= 900) {
    longv -= 0.15;
  }
  if (rem <= 4 && metrics.headroomCap > 0) longv += 0.25;
  if (metrics.headroomCap === 0 && timer >= 480) longv *= 0.80;
  m[4] = clamp(longv, 0.55, 1.95);

  // M_5: Flying Chest
  let chest = 1.0;
  if (w.yellowAllowNormalChestMissionRush && s.activeMission && s.activeMission.objType === 'OPEN_CHESTS') chest += 0.55;
  if (hasMission(s, 'INTEREST_SCHEME')) chest += 0.30;
  if (goal === 'FLYING_CHEST' && hasMission(s, 'CLEANSING_GREED') && s.totalCurses > 0) chest += 0.25;
  if (hasMission(s, 'JESTERS_TRICK')) chest += 0.20;
  if (rem === 1) chest *= 0.50;
  m[5] = clamp(chest, 0.45, 1.85);

  // M_6: Survival & Cleanse
  if (s.requiemRemainingSec > 0) {
    m[6] = 0.45;
  } else {
    const rad = metrics.radPower;
    let surv = 0.90;
    if (rad >= 15) { surv += 0.85; alerts.push('CRITICAL: RadPower >= 15'); }
    else if (rad >= 10) { surv += 0.55; alerts.push('HIGH RISK: RadPower >= 10'); }
    else if (rad >= 5) surv += 0.30;
    if (metrics.mobEhp >= 6.0 || metrics.drFraction >= 0.45) surv += 0.25;
    if (s.totalCurses >= 25) surv += 0.20;
    if (s.activeTrial && (s.activeTrial.id === 'ALL_IN' || s.activeTrial.id === 'HUBRIS')) surv += 0.30;
    m[6] = clamp(surv, 0.45, 2.15);
  }

  // M_7: Objective Rush
  if (s.activeMission === null && s.activeTrial === null) {
    m[7] = 0.55;
  } else {
    let rush = 1.05;
    if (rem <= 2) { rush += 0.80; alerts.push('DEADLINE: Rem <= 2 with active objective'); }
    else if (rem <= 4) rush += 0.40;
    if (s.activeTrial && (s.activeTrial.id === 'WARMTH_DEVOURER' || s.activeTrial.id === 'DYING_LIGHT')) rush += 0.30;
    m[7] = clamp(rush, 0.55, 2.00);
  }

  const base = BASE_WEIGHTS[goal] || BASE_WEIGHTS.MAX_PULL;
  const effectiveWeights = base.map((b, k) => b * m[k]);

  return { effectiveWeights, stateMultipliers: m, poolMultipliers: pools, alerts, metrics };
}
