/* 6-Layer Tactical Weight Engine (Port of LootrunAdvisorEngine.java — v4.4) */
import { CALIB } from '../data/calibration.js';
import { effectiveChoices, hasMission, hasTrialDone, isTemporalSpurActive, maxMissionSlots } from '../engine/state.js';
import { computeDerivedMetrics } from '../engine/challengeEngine.js';
import { DEFAULT_WEIGHTS, tierForScore } from './weightsConfig.js';
import { AXIS_LABELS, computeWeightContext } from './dynamicWeights.js';
import {
  evaluateBeaconSynergy, hasActiveSacrificialRitual, isChallengeEmergencySave,
  isGreenTimerEmergency, isOfferedInState, isRedLowTimer, isWhiteAquaBoosted, deletableMissions
} from './synergyMatrix.js';
import { applyStageOverlayToBeacon } from './stageRiskOverlay.js';

let activeWeightOverrides = {};

export function setWeightOverrides(overrides) {
  activeWeightOverrides = Object.assign({}, overrides || {});
}

export function getWeightOverrides() {
  return Object.assign({}, activeWeightOverrides);
}

function hasYellowTrigger(s, activeNeedsChests) {
  return s.goal === 'FLYING_CHEST' ||
    hasMission(s, 'INTEREST_SCHEME') ||
    hasMission(s, 'JESTERS_TRICK') ||
    (hasMission(s, 'CLEANSING_GREED') && s.totalCurses > 0) ||
    activeNeedsChests;
}

function computeBeaconAxes(beaconId, tier, offerVibrant, s, metrics, pools, w) {
  const x = [0, 0, 0, 0, 0, 0, 0, 0];
  const tv = CALIB.beaconMechanics.tier_values;
  const headroom = metrics.headroomCap;
  const rem = Math.max(0, s.remainingChallenges || 0);
  const c = Math.max(0, s.challengesCompleted || 0);
  const choices = effectiveChoices(s);
  const lowTimer = isGreenTimerEmergency(s, w);

  const mObj = s.activeMission ? s.activeMission.objType : null;
  const tObj = s.activeTrial ? s.activeTrial.objType : null;

  const activeNeedsCurses = mObj === 'GAIN_CURSES' || tObj === 'GAIN_CURSES' || tObj === 'KILL_RADIANT_MOBS';
  const activeNeedsPulls = mObj === 'GAIN_PULLS' || tObj === 'GAIN_PULLS';
  const activeNeedsBoons = mObj === 'BLUE_BEACONS' || mObj === 'PURPLE_OR_BLUE' || tObj === 'BOON_POTENCY';
  const activeNeedsTime = mObj === 'GAIN_TIME';
  const activeNeedsChests = w.yellowAllowNormalChestMissionRush && mObj === 'OPEN_CHESTS';
  const activeNeedsChals = mObj === 'COMPLETE_CHALS' || tObj === 'SURVIVE_CHALS';
  const missionUnlockMult = (s.activeMission !== null && c <= 45) ? 1.35 : 1.0;

  switch (beaconId) {
    case 'WHITE': {
      const tierVal = tv.WHITE[tier];
      const chals = Math.min(headroom, tierVal);
      const capRatio = chals / tierVal;
      const aquaBoosted = isWhiteAquaBoosted(s);
      const emergencySave = isChallengeEmergencySave(s, headroom);
      const greenLowTimer = rem > 0 && rem < 3 && lowTimer;
      const saveMult = emergencySave ? (rem === 1 ? 2.4 : 1.7) : 1.0;

      if (emergencySave) {
        const eScale = (tier >= 3 && aquaBoosted) ? 1.30 : 1.0;
        x[0] = (12.0 + 3.5 * tier) * capRatio * eScale * saveMult;
        x[3] = (c <= 15 ? 24.0 : 18.0) * eScale;
        x[4] = (24.0 + 5.0 * tier) * capRatio * eScale * saveMult;
        if (activeNeedsChals) x[7] = 10.0;
      } else if (aquaBoosted || !w.requireAquaBeforeWhite || tier >= 1) {
        const tScale = tier >= 3 ? (aquaBoosted ? 1.30 : 1.15) : (tier === 2 ? 0.88 : (tier === 1 ? 0.86 : 0.85));
        x[0] = (12.0 + 3.5 * tier) * capRatio * tScale;
        x[3] = (c <= 15 ? 24.0 : 18.0) * tScale;
        x[4] = (24.0 + 5.0 * tier) * capRatio * tScale;
        if (activeNeedsChals) x[7] = 10.0;
      } else if (greenLowTimer) {
        x[0] = 10.0 * capRatio;
        x[3] = 10.0;
        x[4] = (24.0 + 3.0 * tier) * capRatio;
      } else if (c <= 10 || rem <= 3) {
        const earlyScale = 0.85;
        x[0] = 12.0 * capRatio * earlyScale;
        x[3] = (c <= 10 ? 20.0 : 16.0) * earlyScale;
        x[4] = 24.0 * capRatio * earlyScale;
      } else {
        const sScale = w.whiteUnboostedBaseScale;
        x[0] = (12.0 + 3.0 * tier) * capRatio * sScale;
        x[3] = 16.0 * sScale;
        x[4] = (24.0 + 4.0 * tier) * capRatio * sScale;
      }
      break;
    }
    case 'RAINBOW': {
      const chals = Math.min(Math.max(1, headroom + rem), tv.RAINBOW[tier]);
      const lastScale = rem === 1 ? 0.08 : 1.0;
      x[3] = 28.0 * pools.rainbowPoolMult * lastScale;
      x[4] = (18.0 + 3.5 * tier + Math.min(6.0, chals * 0.15)) * lastScale;
      if (rem !== 1 && ((s.activeTrial && s.activeTrial.id === 'DYING_LIGHT') || hasTrialDone(s, 'DYING_LIGHT'))) {
        x[2] = 24.0;
      }
      if (activeNeedsChals && rem !== 1) x[7] = 8.0;
      break;
    }
    case 'CRIMSON': {
      const isMaxWithRunway = tier >= 2 && rem >= w.crimsonMaxMinRemaining;
      const pool = Math.max(1.15, pools.crimsonPoolMult);
      x[0] = 12.0 + 2.0 * tier;
      x[1] = 11.0 + 2.0 * tier;
      x[2] = 12.0 + 2.5 * tier;
      x[3] = (isMaxWithRunway ? (54.0 + 4.0 * tier) : (25.0 + 3.0 * tier)) * pool;
      x[6] = -5.0;
      break;
    }
    case 'GRAY': {
      const grayMult = Math.max(1.15, pools.greyPoolMult);
      const missionsDone = (s.completedMissions || []).length;
      const maxTierSetup = (tier >= 2 && missionsDone < maxMissionSlots(s)) ? 10.0 : 0.0;
      x[0] = 10.0 + 1.5 * tier;
      x[3] = (28.0 + maxTierSetup) * grayMult;
      x[7] = 8.0 + 2.0 * tier;
      break;
    }
    case 'DARK_GRAY': {
      const hasDel = deletableMissions(s, w).size > 0;
      const mSlots = (s.completedMissions || []).length;
      x[3] = hasDel ? (20.0 + 3.0 * tier + (mSlots >= 3 ? 6.0 : 0.0)) : 8.0;
      x[0] = hasDel ? 5.0 : 1.0;
      break;
    }
    case 'ORANGE': {
      const lastScale = rem === 1 ? 0.08 : 1.0;
      if (choices < 6) {
        const room = choices === 5 ? w.orangeAt5ChoicesMult : (1.0 + 0.12 * (5 - choices));
        const durM = 1.0 + 0.10 * tier;
        x[3] = w.orangeChoiceBaseSetup * pools.orangePoolMult * room * durM * lastScale;
        x[4] = (10.0 + 3.5 * tier) * lastScale;
      } else {
        x[3] = w.orangeAt6ChoicesSetup * pools.orangePoolMult * lastScale;
        x[4] = 4.0 * lastScale;
      }
      break;
    }
    case 'AQUA': {
      const nextBoost = (offerVibrant || s.rainbowRemaining > 0) ? 2 : 1;
      const maxSat = (s.aquaStacks || 0) >= 3 || (s.rainbowRemaining > 0 && (s.aquaStacks || 0) >= 2);
      let capF = 1.0;
      if (maxSat) capF = 0.05;
      else if ((s.rainbowRemaining > 0 && s.aquaStacks === 1) || s.aquaStacks === 2) capF = 0.45;
      if (rem === 1) capF *= 0.08;
      const totalM = capF * (nextBoost >= 2 ? w.aquaVibrantTierBonus : 1.0) * (s.boons.length >= 2 ? w.aquaTwoPlusBoonsBoost : 1.0);
      x[0] = (7.5 + 4.5 * nextBoost) * totalM;
      x[3] = (10.5 + 7.5 * nextBoost) * totalM;
      if (rem !== 1 && !maxSat && w.requireAquaBeforeWhite && s.aquaStacks === 0 && headroom > 0 &&
          isOfferedInState(s, 'WHITE') && !isWhiteAquaBoosted(s)) {
        x[3] += 8.0;
      }
      break;
    }
    case 'RED': {
      const tierVal = tv.RED[tier];
      const chals = Math.min(headroom, tierVal);
      const capRatio = chals / tierVal;
      const emergencySave = isChallengeEmergencySave(s, headroom);
      const redLowTimer = isRedLowTimer(s, w);
      let remNeed;
      if (rem === 1) remNeed = (emergencySave && !redLowTimer) ? 3.2 : (redLowTimer ? 1.0 : 1.6);
      else if (rem === 2) remNeed = (emergencySave && !redLowTimer) ? 2.1 : 1.25;
      else if (rem <= 4) remNeed = 1.30;
      else if (rem <= 8) remNeed = 1.00;
      else if (rem <= 14) remNeed = 0.65;
      else if (rem <= 24) remNeed = 0.35;
      else remNeed = 0.20;
      const lowPen = redLowTimer ? 0.45 : 1.0;
      x[0] = (7.0 + 2.0 * tier) * capRatio * remNeed * lowPen;
      x[4] = (16.0 + 4.0 * tier) * capRatio * remNeed * lowPen;
      if (activeNeedsChals && rem <= 12) x[7] = 10.0 * remNeed;
      break;
    }
    case 'VIOLET': {
      const taBonus = hasMission(s, 'TRAINING_ARC') ? Math.min(15, Math.max(0, s.trainingArcVioletBonus || 0)) : 0;
      x[0] = (10.0 + taBonus) * 2.2;
      const baseC = tv.VIOLET_CURSES[tier];
      if (hasMission(s, 'EXORCIST')) {
        x[6] = (baseC - (hasMission(s, 'PORPHYROPHOBIA') ? 6 : 0)) * 3.5;
      } else if (s.requiemRemainingSec <= 0) {
        x[6] = -(baseC * (hasMission(s, 'INNER_PEACE') ? 0.67 : 1.0)) * 1.1;
      }
      if (s.activeTrial && s.activeTrial.id === 'SPREZZATURA' && !hasMission(s, 'EXORCIST')) {
        x[7] = rem > 2 ? -12.0 : 14.0;
      } else if (activeNeedsCurses && !hasMission(s, 'EXORCIST')) {
        const remObj = s.activeMission ? Math.max(1, s.activeMission.target - s.activeMission.progress) : 10;
        x[7] = (18.0 + 16.0 * Math.min(1.0, baseC / remObj)) * missionUnlockMult;
      } else if (activeNeedsPulls) {
        x[7] = 16.0 * missionUnlockMult;
      }
      break;
    }
    case 'PURPLE': {
      const mult = hasMission(s, 'PORPHYROPHOBIA') ? 2 : 1;
      const baseVal = tv.PURPLE[tier];
      x[0] = (baseVal * mult) * 3.4;
      if (rem !== 1 && s.requiemRemainingSec <= 0) {
        const curses = baseVal * (hasMission(s, 'INNER_PEACE') ? 0.67 : 1.0);
        x[6] = -curses * (s.totalCurses < 15 ? 0.55 : 0.95);
      }
      if (s.activeTrial && s.activeTrial.id === 'SPREZZATURA' && rem !== 1) {
        x[7] = rem > 2 ? -12.0 : 14.0;
      } else if (activeNeedsCurses && rem !== 1) {
        const remObj = s.activeMission ? Math.max(1, s.activeMission.target - s.activeMission.progress) : 10;
        x[7] = (14.0 + 16.0 * Math.min(1.0, baseVal / remObj)) * missionUnlockMult;
      } else if (activeNeedsPulls || mObj === 'PURPLE_OR_BLUE') {
        x[7] = 15.0 * missionUnlockMult;
      }
      break;
    }
    case 'PINK': {
      const rrs = tv.PINK[tier];
      const effRr = rrs <= 3.0 ? rrs : 3.0 + (rrs - 3.0) * 0.55;
      let needM = s.beaconRerolls <= 2 ? 1.35 : (s.beaconRerolls <= 5 ? 1.10 : (s.beaconRerolls <= 8 ? 0.80 : 0.50));
      const phaseB = c <= 10 ? 1.25 : (c <= 45 ? 1.10 : 0.85);
      if (hasMission(s, 'OPTIMISM') || hasMission(s, 'GOURMAND')) needM += 0.20;
      const lastS = rem === 1 ? 0.08 : 1.0;
      x[3] = (18.0 + effRr * 6.5) * needM * phaseB * lastS;
      x[0] = (4.0 + effRr * 1.6) * needM * lastS;
      break;
    }
    case 'BLUE': {
      const bc = s.boons.length;
      const boonNeed = bc === 0 ? w.blueZeroBoonsMult : (bc === 1 ? w.blueOneBoonMult : (bc >= 4 ? w.blueFourPlusBoonsMult : w.blueTwoPlusBoonsMult));
      const earlyDamp = c <= 4 ? w.blueEarlyC4Mult : 1.0;
      const mult = boonNeed * earlyDamp;
      x[0] = (8.0 + 3.0 * tier) * mult;
      x[3] = (9.0 + 3.8 * tier) * mult;
      x[6] = (9.0 + 4.5 * tier) * mult * (s.totalCurses >= 10 ? 1.15 : 1.0);
      if (offerVibrant || tier >= 3) x[3] += 3.0 * earlyDamp;
      if (activeNeedsBoons) x[7] = 24.0 * missionUnlockMult;
      break;
    }
    case 'GREEN': {
      const gSec = tv.GREEN_SEC[tier];
      x[4] = 1.5 + 0.5 * tier;
      const redSpurBurn = (isTemporalSpurActive(s) && s.redRemaining >= 2) ? s.redRemaining * 165 : 0;
      if (s.timerSec > 0 && s.timerSec < w.rerollLowTimerEmergencySec) x[4] = 84.0 + 8.0 * tier;
      else if (s.redRemaining > 0 && s.timerSec > 0 && s.timerSec < w.redActiveGreenTimerSec) x[4] = (s.timerSec < 240 ? 38.0 : 24.0) + 5.0 * tier;
      else if (redSpurBurn > 0 && s.timerSec > 0 && s.timerSec < redSpurBurn + 180) x[4] = Math.max(x[4], 28.0 + 6.0 * tier);

      if (hasTrialDone(s, 'CHRONOTRIGGER')) {
        const pctGain = 0.015 * (gSec / 120.0);
        x[0] = Math.min(45.0, s.currentPulls * pctGain * 1.4 + 10.0 * (tier + 1));
        x[4] = Math.max(x[4], 12.0 + 3.0 * tier);
      }
      if (hasMission(s, 'BACKUP_BEAT') || hasMission(s, 'TRAINING_ARC')) {
        x[4] = Math.max(x[4], 14.0 + 4.0 * tier);
        x[3] = 8.0;
        if (hasMission(s, 'TRAINING_ARC')) {
          const room = Math.max(0, 15 - (s.trainingArcVioletBonus || 0));
          const gain = Math.min(room, Math.floor(gSec / 120));
          if (gain > 0) x[0] = Math.max(x[0], gain * 3.0);
        }
      }
      if (activeNeedsTime) {
        x[4] = Math.max(x[4], 14.0 + 3.0 * tier);
        x[7] = 22.0 * missionUnlockMult;
      }
      if (s.redRemaining > 4 || ((s.usedCounts.WHITE || 0) >= 1 && rem > 0 && rem <= 10 && !hasActiveSacrificialRitual(s))) {
        x[4] = Math.max(x[4], 3.5 + 0.5 * tier);
      }
      break;
    }
    case 'YELLOW': {
      const chests = tv.YELLOW_CHESTS[tier];
      const trig = hasYellowTrigger(s, activeNeedsChests);
      const scale = trig ? 1.0 : w.yellowNoTriggerScale;
      x[0] = (8.0 + 2.5 * tier) * scale;
      x[5] = (24.0 + 8.5 * (chests - 2.0)) * scale;
      if (activeNeedsChests) x[7] = 20.0 * missionUnlockMult;
      break;
    }
  }
  return x;
}

export function scoreOfferBeacon(offer, s, stageInfo) {
  const w = DEFAULT_WEIGHTS;
  const ctx = computeWeightContext(s, w);
  const metrics = ctx.metrics;
  const beaconId = offer.type;
  const tier = offer.tier;

  // 1. 8-Axis Base Dot Product
  const rawAxes = computeBeaconAxes(beaconId, tier, offer.vibrant, s, metrics, ctx.poolMultipliers, w);
  const axisContributions = [0, 0, 0, 0, 0, 0, 0, 0];
  let axisSum = 0.0;
  const terms = [];
  for (let k = 0; k < 8; k++) {
    const contrib = ctx.effectiveWeights[k] * rawAxes[k];
    axisContributions[k] = contrib;
    axisSum += contrib;
    if (Math.abs(contrib) >= 0.1) {
      terms.push({ label: AXIS_LABELS[k], delta: Math.round(contrib * 10) / 10, layer: 'base' });
    }
  }

  // 2. Synergy Matrix (Normal capped ±60 + Emergency Override bypass)
  const syn = evaluateBeaconSynergy(beaconId, tier, offer.vibrant, s, w);
  for (const t of syn.terms) {
    terms.push({ label: t.label, delta: Math.round(t.delta * 10) / 10, layer: t.layer });
  }

  const tags = syn.tags.slice();
  const warnings = syn.warnings.slice();
  let extraDelta = 0.0;

  // Web-specific Warrior Ascendancy Divine Right fuel hook (keeps exact Synergy scale while rewarding HP/Boon scaling)
  if (beaconId === 'BLUE' && s.warriorBuild === 'ASCENDANCY') {
    extraDelta += 8.0;
    terms.push({ label: '[Build: Ascendancy Divine Right HP/Boon Fuel]', delta: 8.0, layer: 'syn' });
    tags.push('DIVINE RIGHT FUEL');
  }

  // User/AI Reinforced Weight Overrides (Tab 3)
  if (activeWeightOverrides && activeWeightOverrides[beaconId]) {
    extraDelta += activeWeightOverrides[beaconId];
    terms.push({ label: '[Reinforce Override]', delta: activeWeightOverrides[beaconId], layer: 'ovr' });
  }

  const rawBaseTotal = axisSum + syn.delta + extraDelta;
  let result = {
    locked: false,
    rawScore: rawBaseTotal,
    totalScore: Math.max(0, Math.round(rawBaseTotal * 10) / 10),
    axisContributions,
    terms,
    tags,
    warnings
  };

  // 3. Stage-Risk Overlay (v2.6.8 mode only; v2.6.6 keeps pure 8-axis + Synergy baseline!)
  if (s.advisorMode === 'v268' && stageInfo) {
    result = applyStageOverlayToBeacon(result, offer, s, stageInfo, w);
  }

  // Round deltas & assign S+/S/A/B/C/AVOID tier badge
  result.terms = result.terms
    .filter(t => Math.abs(t.delta) >= 0.05)
    .map(t => ({ label: t.label, delta: Math.round(t.delta * 10) / 10, layer: t.layer || 'base' }));
  result.totalScore = Math.max(0, Math.round(result.totalScore * 10) / 10);
  result.scoreTier = tierForScore(result.totalScore, result.locked);
  return result;
}
