/* Stage-Aware & Risk-Adaptive Lifecycle Evaluator (v2.6.8 Stage-Risk) */
import { hasMission, hasTrialDone, maxMissionSlots, maxUses, totalTrialsTaken } from '../engine/state.js';
import { computeDerivedMetrics } from '../engine/challengeEngine.js';

const EARLY_RUSH_MISSIONS = new Set([
  'SACRIFICIAL_RITUAL', 'HIGH_SPIRITS', 'BACKUP_BEAT', 'GOURMAND',
  'OPTIMISM', 'BELEZA_PURA', 'COMPLETE_CHAOS', 'KINGS_COURT'
]);

export function evaluateStage(s) {
  const m = computeDerivedMetrics(s);
  const c = s.challengesCompleted;
  const rem = s.remainingChallenges;
  const headroom = m.headroomCap;
  const missionsDone = s.completedMissions.length;
  const missionCap = maxMissionSlots(s);
  const completedTrials = s.completedTrials.length;
  const trialsTaken = totalTrialsTaken(s);
  const maxCrimson = maxUses(s, 'CRIMSON');
  const potencyPct = m.totalBoonPotencyPct;

  const hasRunway = (s.usedCounts.WHITE || 0) >= 1 || (c + rem) >= 42 || hasMission(s, 'SACRIFICIAL_RITUAL');
  const hasRainbow = s.rainbowRemaining > 0 || (s.usedCounts.RAINBOW || 0) >= 1;
  const earlySetupDone = hasRunway && hasRainbow;
  const inEarlySetup = !earlySetupDone && c < 26;

  const holdActiveC4Mission = inEarlySetup && s.activeMission !== null && missionsDone === 0 && !EARLY_RUSH_MISSIONS.has(s.activeMission.id);

  let primaryCombo = 'NONE';
  let comboPower = 0;
  if (hasMission(s, 'PORPHYROPHOBIA')) {
    primaryCombo = 'PORPHY_CARRY';
    comboPower = 45 + (hasMission(s, 'EQUILIBRIUM') ? 25 : 0) + ((hasMission(s, 'BALANCING_ACT') || hasMission(s, 'INNER_PEACE') || hasMission(s, 'EXORCIST')) ? 20 : 0);
  } else if (hasMission(s, 'OPAL_OFFERING')) {
    primaryCombo = 'OPAL_ENGINE';
    comboPower = 45 + (hasMission(s, 'ORPHIONS_GRACE') ? 22 : 0) + (hasMission(s, 'BELEZA_PURA') ? 15 : 0);
  } else if (hasMission(s, 'TRAINING_ARC') && hasMission(s, 'EXORCIST')) {
    primaryCombo = 'VIOLET_TIME_LOOP';
    comboPower = 70;
  } else if (hasMission(s, 'INTEREST_SCHEME') && hasMission(s, 'JESTERS_TRICK')) {
    primaryCombo = 'JESTER_SCHEME';
    comboPower = 65;
  } else if (hasTrialDone(s, 'CHRONOTRIGGER') && s.currentPulls >= 80) {
    primaryCombo = 'CHRONO_GREEN_LOOP';
    comboPower = 60;
  } else if (hasMission(s, 'OSTINATO')) {
    primaryCombo = 'OSTINATO_BLUE_SPAM';
    comboPower = 55;
  } else if (hasMission(s, 'RADIANT_HUNTER') || hasMission(s, 'CHRONOKINESIS')) {
    primaryCombo = 'FLEX_HYBRID';
    comboPower = 40;
  }
  comboPower = Math.min(100, comboPower);

  let opalPhase = 'NONE';
  if (hasMission(s, 'OPAL_OFFERING') && s.boons.length > 0) {
    if (c >= 90 || rem <= 8) opalPhase = 'CASHOUT';
    else if (s.activeMission && s.activeMission.objType === 'GAIN_PULLS') opalPhase = 'SURGICAL_BURN';
    else opalPhase = 'STOCKPILE';
  }

  let survivalRisk = 0;
  if (s.requiemRemainingSec <= 0) {
    const jointRad = m.radPower * m.radChanceFraction;
    if (jointRad >= 15) survivalRisk += 24;
    else if (jointRad >= 7) survivalRisk += 14;
    else if (jointRad >= 3) survivalRisk += 6;
    if (m.mobEhp >= 18) survivalRisk += 8;
    if (m.totalBoonPotencyPct >= 800) survivalRisk = Math.max(0, survivalRisk - 8);
    if (s.activeTrial && (s.activeTrial.id === 'HUBRIS' || s.activeTrial.id === 'ALL_IN' || s.activeTrial.id === 'ULTIMATE_SACRIFICE')) {
      survivalRisk += 7;
    }
  }
  survivalRisk = Math.min(40, survivalRisk);

  let timerRunwayRisk = 0;
  if (s.timerSec < 120) timerRunwayRisk += 22;
  else if (s.timerSec < 240) timerRunwayRisk += 14;
  else if (s.timerSec < 360 && s.redRemaining > 0) timerRunwayRisk += 14;
  if (rem <= 2 && headroom > 0) timerRunwayRisk += 8;
  else if (rem <= 4 && headroom > 0) timerRunwayRisk += 4;
  timerRunwayRisk = Math.min(30, timerRunwayRisk);

  let poolWindowRisk = 0;
  if (inEarlySetup && s.choices < 6) poolWindowRisk += 5;
  if (s.greySkipCount >= 11 && missionsDone < missionCap) poolWindowRisk += 5;
  if (s.crimsonSkipCount >= 5 && trialsTaken < maxCrimson) poolWindowRisk += 5;
  poolWindowRisk = Math.min(15, poolWindowRisk);

  let boonDestructionRisk = 0;
  if (hasMission(s, 'OPAL_OFFERING') && hasMission(s, 'ROUTE_INDIGO')) boonDestructionRisk += 12;
  if (s.hprTrapTriggered) boonDestructionRisk += 6;
  boonDestructionRisk = Math.min(15, boonDestructionRisk);

  const riskIndex = Math.min(100, survivalRisk + timerRunwayRisk + poolWindowRisk + boonDestructionRisk);

  const inMid1 = !inEarlySetup && !(c >= 20 && potencyPct >= 400 && missionsDone >= 1) && c < 34;
  const inMid2 = !inEarlySetup && !inMid1 && c <= 70 && completedTrials < 2 && c < 52;
  const inMid3 = !inEarlySetup && !inMid1 && !inMid2 && c <= 70;

  let stage = 'EARLY_SETUP';
  let stageLabel = 'Early Setup';
  if (inEarlySetup) {
    stage = 'EARLY_SETUP'; stageLabel = 'Early Setup';
  } else if (inMid1) {
    stage = 'MID_1_TRANSITION'; stageLabel = 'Mid 1 (Transition)';
  } else if (inMid2) {
    stage = 'MID_2_TRIAL_WINDOW'; stageLabel = 'Mid 2 (Trials)';
  } else if (inMid3) {
    stage = 'MID_3_CONSOLIDATE'; stageLabel = 'Mid 3 (Consolidate)';
  } else {
    const healthyComboless = comboPower < 35 && riskIndex < 40 && potencyPct >= 800 && s.currentPulls >= 80;
    if (riskIndex >= 78 || (comboPower < 35 && !healthyComboless)) {
      stage = 'LATE_SALVAGE_BAILOUT'; stageLabel = 'Late Salvage (Bailout)';
    } else if (comboPower >= 60 && riskIndex < 75) {
      stage = 'LATE_FULL_COMBO'; stageLabel = 'Late Combo';
    } else {
      stage = 'LATE_SEMI_COMBO'; stageLabel = 'Late Semi-Combo';
    }
  }

  const madmanCurseTargetActive = (inMid1 || inMid2) && potencyPct >= 400 && s.totalCurses < 8 && opalPhase !== 'STOCKPILE' && s.requiemRemainingSec <= 0;

  return {
    stage, stageLabel, primaryCombo, comboPower, opalPhase,
    riskIndex, survivalRisk, timerRunwayRisk, poolWindowRisk, boonDestructionRisk,
    holdActiveC4Mission, madmanCurseTargetActive
  };
}
