/* Full Stage-Aware & Risk-Adaptive Lifecycle Evaluator (Port of RunStageEvaluator.java — v4.4) */
import { effectiveChoices, hasMission, hasTrialDone, isTemporalSpurActive, maxMissionSlots, maxUses, totalTrialsTaken } from '../engine/state.js';
import { computeDerivedMetrics, evaluateChallengeHazard } from '../engine/challengeEngine.js';

const EARLY_RUSH_MISSIONS = new Set([
  'SACRIFICIAL_RITUAL', 'HIGH_SPIRITS', 'BACKUP_BEAT', 'GOURMAND',
  'OPTIMISM', 'BELEZA_PURA', 'COMPLETE_CHAOS', 'KINGS_COURT'
]);

export function evaluateStage(s) {
  const m = computeDerivedMetrics(s);
  const c = Math.max(0, s.challengesCompleted || 0);
  const rem = Math.max(0, s.remainingChallenges || 0);
  const headroom = m.headroomCap;
  const choices = effectiveChoices(s);
  const missionsDone = (s.completedMissions || []).length;
  const missionCap = Math.max(maxMissionSlots(s), missionsDone);
  const completedTrials = (s.completedTrials || []).length;
  const trialsTaken = totalTrialsTaken(s);
  const maxCrimson = maxUses(s, 'CRIMSON');
  const potencyPct = m.totalBoonPotencyPct;

  const hasRunway = (s.usedCounts.WHITE || 0) >= 1 || (c + rem) >= 42 || hasMission(s, 'SACRIFICIAL_RITUAL');
  const hasRainbow = s.rainbowRemaining > 0 || (s.usedCounts.RAINBOW || 0) >= 1;
  const earlySetupDone = hasRunway && hasRainbow;
  const inEarlySetup = !earlySetupDone && c < 26;

  const holdActiveC4Mission = inEarlySetup && s.activeMission !== null && missionsDone === 0 && !EARLY_RUSH_MISSIONS.has(s.activeMission.id);

  // Passive combos
  const passiveCombos = new Set();
  if (hasMission(s, 'KNIFE_EDGE') && hasMission(s, 'THRILL_SEEKER')) passiveCombos.add('KNIFE_THRILL');
  if ((s.activeTrial && s.activeTrial.id === 'DYING_LIGHT') || hasTrialDone(s, 'DYING_LIGHT')) {
    if ((s.activeTrial && s.activeTrial.id === 'ALL_IN') || hasTrialDone(s, 'ALL_IN')) passiveCombos.add('DYING_LIGHT_ALL_IN');
  }
  if (hasMission(s, 'RADIANT_HUNTER')) passiveCombos.add('RADIANT_HUNTER');
  if (hasMission(s, 'CHRONOKINESIS')) passiveCombos.add('CHRONOKINESIS');

  // Primary Combo Archetype & Power (0..100)
  let primaryCombo = 'NONE';
  let comboPower = 0;
  if (s.goal === 'FLYING_CHEST' || s.goal === 'SACRIFICE_STACK') {
    primaryCombo = 'NON_PULL_GOAL';
    comboPower = 60;
  } else if (hasMission(s, 'PORPHYROPHOBIA')) {
    primaryCombo = 'PORPHY_CARRY';
    comboPower = 45 + (hasMission(s, 'EQUILIBRIUM') ? 25 : 0) +
      ((hasMission(s, 'BALANCING_ACT') || hasMission(s, 'INNER_PEACE') || hasMission(s, 'EXORCIST') || hasMission(s, 'BRASS_TACKS')) ? 20 : 0);
  } else if (hasMission(s, 'OPAL_OFFERING')) {
    primaryCombo = 'OPAL_ENGINE';
    comboPower = 45 + (hasMission(s, 'ORPHIONS_GRACE') ? 22 : 0) + (hasMission(s, 'BELEZA_PURA') ? 15 : 0) + (hasMission(s, 'SACRIFICIAL_RITUAL') ? 15 : 0);
    if (hasMission(s, 'OSTINATO') || hasMission(s, 'ROUTE_INDIGO')) comboPower = Math.max(20, comboPower - 25);
  } else if (hasMission(s, 'TRAINING_ARC') && hasMission(s, 'EXORCIST')) {
    primaryCombo = 'VIOLET_TIME_LOOP';
    comboPower = 70;
  } else if (hasMission(s, 'MATERIALISM') && hasMission(s, 'CLEANSING_GREED')) {
    primaryCombo = 'GREED_CHEST_LOOP';
    comboPower = 55 + (hasMission(s, 'JESTERS_TRICK') ? 15 : 0) + (hasMission(s, 'INTEREST_SCHEME') ? 15 : 0) + (hasMission(s, 'HOARDER') ? 15 : 0);
  } else if (hasMission(s, 'INTEREST_SCHEME') && hasMission(s, 'JESTERS_TRICK')) {
    primaryCombo = 'JESTER_SCHEME';
    comboPower = 65 + (hasMission(s, 'TEMPORAL_SPUR') ? 15 : 0);
  } else if (hasTrialDone(s, 'CHRONOTRIGGER') && s.currentPulls >= 80) {
    primaryCombo = 'CHRONO_GREEN_LOOP';
    comboPower = 60 + (hasMission(s, 'SACRIFICIAL_RITUAL') ? 20 : 0);
  } else if ((s.activeTrial && s.activeTrial.id === 'GAMBLING_BEAST') && s.goal === 'CASHOUT') {
    primaryCombo = 'GAMBLING_BEAST_ENGINE';
    comboPower = 65;
  } else if (hasMission(s, 'OSTINATO')) {
    primaryCombo = 'OSTINATO_BLUE_SPAM';
    comboPower = 55;
  } else if (hasMission(s, 'RADIANT_HUNTER') || hasMission(s, 'CHRONOKINESIS') || hasMission(s, 'COMPLETE_CHAOS')) {
    primaryCombo = 'FLEX_HYBRID';
    comboPower = 40;
  }
  comboPower = Math.min(100, comboPower);

  // 3-State Opal Offering Lifecycle
  let opalPhase = 'NONE';
  if (hasMission(s, 'OPAL_OFFERING') && s.boons.length > 0) {
    if (c >= 90 || rem <= 8) opalPhase = 'CASHOUT';
    else if ((s.activeMission && s.activeMission.objType === 'GAIN_PULLS') ||
             (s.activeTrial && s.activeTrial.objType === 'GAIN_PULLS')) opalPhase = 'SURGICAL_BURN';
    else opalPhase = 'STOCKPILE';
  }

  // Pace Metrics (using live Warrior Ascendancy / Idol duration estimate!)
  const hzCombat = evaluateChallengeHazard(s, 'Slay');
  const estimatedSecPerChal = hzCombat.estDurationSec;
  const paceTimerPressure = (s.timerSec > 0 && estimatedSecPerChal > 85 && s.timerSec < estimatedSecPerChal * 5)
    ? Math.min(10, Math.round((estimatedSecPerChal - 80) / 8))
    : 0;

  // 4-Axis Forward Risk (0..100)
  let survivalRisk = 0;
  if (s.requiemRemainingSec > 0) {
    survivalRisk = 4;
  } else {
    const rad = m.radPower;
    if (rad >= 15) survivalRisk += 22;
    else if (rad >= 10) survivalRisk += 14;
    else if (rad >= 5) survivalRisk += 7;
    if (m.mobEhp >= 6.0) survivalRisk += 10;
    else if (m.mobEhp >= 3.5) survivalRisk += 5;
    if (s.totalCurses >= 30) survivalRisk += 8;
    else if (s.totalCurses >= 18) survivalRisk += 4;
    if (potencyPct >= 800 && s.boons.length >= 4) survivalRisk -= 8;
    if (hasMission(s, 'BALANCING_ACT') || hasMission(s, 'EXORCIST') || hasMission(s, 'INNER_PEACE')) survivalRisk -= 6;
    if (s.activeTrial && (s.activeTrial.id === 'HUBRIS' || s.activeTrial.id === 'ALL_IN' || s.activeTrial.id === 'ULTIMATE_SACRIFICE')) {
      survivalRisk += 6;
    }
    if (opalPhase === 'CASHOUT') survivalRisk = Math.round(survivalRisk * 0.35);
    survivalRisk = Math.max(0, Math.min(40, survivalRisk));
  }

  let timerRunwayRisk = paceTimerPressure;
  if (s.timerSec > 0) {
    if (s.timerSec < 120) timerRunwayRisk += 22;
    else if (s.timerSec < 240) timerRunwayRisk += 15;
    else if (s.timerSec < 360) timerRunwayRisk += (s.redRemaining > 0 ? 14 : 8);
    else if (s.timerSec < 540 && ((s.activeTrial && s.activeTrial.id === 'CHRONOTRIGGER') || s.redRemaining >= 4)) timerRunwayRisk += 8;
  }
  if (hasMission(s, 'CHRONOKINESIS') && s.timerSec > 0 && s.timerSec < 480) timerRunwayRisk += 5;
  if (s.activeTrial && s.activeTrial.id === 'TREASURY_BILL' && s.timerSec > 0 && s.timerSec < 540) timerRunwayRisk += 4;
  if (isTemporalSpurActive(s) && s.redRemaining >= 2 && s.timerSec > 0) {
    const burn = s.redRemaining * 165;
    if (s.timerSec < burn + 60) timerRunwayRisk += 16;
    else if (s.timerSec < burn + 180) timerRunwayRisk += 8;
  }
  if (rem <= 2 && headroom > 0) timerRunwayRisk += 8;
  else if (rem <= 4 && headroom > 0) timerRunwayRisk += 4;
  timerRunwayRisk = Math.min(30, timerRunwayRisk);

  let poolWindowRisk = 0;
  if (inEarlySetup && choices < 6) poolWindowRisk += 5;
  if (s.greySkipCount >= 10 && missionsDone < missionCap) poolWindowRisk += 5;
  if (s.crimsonSkipCount >= 5 && trialsTaken < maxCrimson) poolWindowRisk += 5;
  poolWindowRisk = Math.min(15, poolWindowRisk);

  let boonDestructionRisk = 0;
  if (hasMission(s, 'OPAL_OFFERING') && (hasMission(s, 'ROUTE_INDIGO') || hasMission(s, 'OSTINATO'))) boonDestructionRisk += 12;
  if (s.hprTrapTriggered) boonDestructionRisk += 6;
  boonDestructionRisk = Math.min(15, boonDestructionRisk);

  const riskIndex = Math.min(100, survivalRisk + timerRunwayRisk + poolWindowRisk + boonDestructionRisk);

  // 7-Stage Lifecycle Classification
  const inMid1 = !inEarlySetup && !(c >= 20 && potencyPct >= 400 && missionsDone >= 1) && c < 34;
  const inMid2 = !inEarlySetup && !inMid1 && c <= 70 && completedTrials < 2 && c < 52;
  const inMid3 = !inEarlySetup && !inMid1 && !inMid2 && c <= 70;

  let stage = 'EARLY_SETUP';
  let stageLabel = 'Early Setup';
  if (inEarlySetup) {
    stage = 'EARLY_SETUP'; stageLabel = 'Early Setup';
  } else if (inMid1) {
    stage = 'MID_1_TRANSITION'; stageLabel = 'Mid 1';
  } else if (inMid2) {
    stage = 'MID_2_TRIAL_WINDOW'; stageLabel = 'Mid 2';
  } else if (inMid3) {
    stage = 'MID_3_CONSOLIDATE'; stageLabel = 'Mid 3';
  } else {
    const healthyComboless = comboPower < 35 && riskIndex < 40 && potencyPct >= 800 && s.currentPulls >= 80;
    if (riskIndex >= 78 || (comboPower < 35 && !healthyComboless)) {
      stage = 'LATE_SALVAGE_BAILOUT'; stageLabel = 'Late Salvage';
    } else if (comboPower >= 60 && riskIndex < 75) {
      stage = 'LATE_FULL_COMBO'; stageLabel = 'Late Combo';
    } else {
      stage = 'LATE_SEMI_COMBO'; stageLabel = 'Late Semi';
    }
  }
  const isBailout = stage === 'LATE_SALVAGE_BAILOUT';

  // Trial Objective Posture (14-Trial Rush vs Delay)
  let trialPosture = 'NONE';
  if (s.activeTrial) {
    const tid = s.activeTrial.id;
    if (tid === 'SPREZZATURA') {
      trialPosture = (rem <= 4 || c >= 62 || survivalRisk >= 28) ? 'RUSH' : 'DELAY_FARM';
    } else if (tid === 'TREASURY_BILL') {
      trialPosture = (rem <= 4 || s.timerSec < 420 || s.currentPulls >= 220) ? 'RUSH' : 'DELAY_FARM';
    } else if (tid === 'LIGHTS_OUT') {
      trialPosture = (m.radPower >= 16 || survivalRisk >= 26 || rem <= 4) ? 'RUSH' : 'DELAY_FARM';
    } else if (tid === 'WARMTH_DEVOURER') {
      trialPosture = hasMission(s, 'SACRIFICIAL_RITUAL') ? 'FLEX' : 'RUSH';
    } else if (tid === 'SIDE_HUSTLE' && passiveCombos.has('KNIFE_THRILL')) {
      trialPosture = 'DELAY_HOLD';
    } else if (tid === 'HUBRIS' || tid === 'ULTIMATE_SACRIFICE' || tid === 'ALL_IN' || tid === 'CHRONOTRIGGER') {
      trialPosture = 'SURVIVE_TEMPO';
    } else {
      trialPosture = 'RUSH';
    }
  }

  // Cross-Stage Maintenance & Debt Flags
  const hasKnifeThrill = passiveCombos.has('KNIFE_THRILL');
  const lowRunwayWarning = !inEarlySetup && !isBailout && headroom > 0 && rem > 0 && rem <= 8;
  const lowRunwayCritical = !inEarlySetup && !isBailout && headroom > 0 && rem > 0 && rem <= 4;
  const criticalChoiceRecovery = !inEarlySetup && !isBailout && rem > 4 && choices < 4;
  const rainbowRefreshNeeded = !inEarlySetup && !isBailout && !hasKnifeThrill && rem > 4 && c >= 10 && s.rainbowRemaining <= 3;

  let expiringOrangeChoicesTier = 0;
  if (!isBailout && rem > 4 && s.orangeRemaining > 0 && s.orangeRemaining <= 2) {
    if (choices <= 4) expiringOrangeChoicesTier = 3;
    else if (choices === 5) expiringOrangeChoicesTier = 2;
    else if (choices >= 6) expiringOrangeChoicesTier = 1;
  }

  const missingRainbowDebt = !inEarlySetup && !isBailout && c >= 12 && !hasRainbow && !hasKnifeThrill;
  const missingRunwayDebt = !inEarlySetup && !isBailout && c >= 12 && !hasRunway && headroom > 0;
  const madmanCurseTargetActive = (inMid1 || inMid2) && potencyPct >= 400 && s.totalCurses < 8 && opalPhase !== 'STOCKPILE' && s.requiemRemainingSec <= 0;

  return {
    stage, stageLabel, primaryCombo, comboPower, passiveCombos, opalPhase, trialPosture,
    riskIndex, survivalRisk, timerRunwayRisk, poolWindowRisk, boonDestructionRisk, paceTimerPressure,
    holdActiveC4Mission, madmanCurseTargetActive,
    lowRunwayWarning, lowRunwayCritical, criticalChoiceRecovery,
    rainbowRefreshNeeded, expiringOrangeChoicesTier,
    missingRainbowDebt, missingRunwayDebt
  };
}
