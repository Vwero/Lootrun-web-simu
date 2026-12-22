/* Full 8-Axis Mission & Trial Scorer with Combo & Token/Insurance Balance (v4.5) */
import { MISSIONS } from '../data/missions.js';
import { TRIALS } from '../data/trials.js';
import { effectiveChoices, hasMission, hasTrialDone } from '../engine/state.js';
import { computeDerivedMetrics } from '../engine/challengeEngine.js';
import { DEFAULT_WEIGHTS, tierForScore } from './weightsConfig.js';
import { AXIS_LABELS, computeWeightContext } from './dynamicWeights.js';
import { evaluateMissionSynergy, evaluateTrialSynergy } from './synergyMatrix.js';
import { applyStageOverlayToMission, applyStageOverlayToTrial } from './stageRiskOverlay.js';

const PROFILE_WEIGHT_NORM = 1.15;

// 8-Axis Profiles: [0:Pulls, 1:EndRR, 2:EndSac, 3:Setup, 4:Longevity, 5:Chests, 6:Survival, 7:ObjRush]
const MISSION_PROFILES = {
  HIGH_ROLLER:        [0.25, 0.55, 0.00, 0.20, 0.00, 0.00, 0.00, 0.00],
  REDEMPTION:         [0.20, 0.10, 0.50, 0.20, 0.00, 0.00, 0.00, 0.00],
  KINGS_COURT:        [0.35, 0.20, 0.20, 0.25, 0.00, 0.00, 0.00, 0.00],
  SACRIFICIAL_RITUAL: [0.35, 0.10, 0.00, 0.25, 0.30, 0.00, 0.00, 0.00],
  ROUTE_INDIGO:       [0.30, 0.05, 0.05, 0.45, 0.00, 0.00, 0.15, 0.00],
  PORPHYROPHOBIA:     [0.55, 0.10, 0.05, 0.30, 0.00, 0.00, 0.00, 0.00],
  BELEZA_PURA:        [0.25, 0.15, 0.05, 0.50, 0.05, 0.00, 0.00, 0.00],
  EXORCIST:           [0.25, 0.00, 0.00, 0.15, 0.00, 0.00, 0.60, 0.00],
  ORPHIONS_GRACE:     [0.25, 0.10, 0.00, 0.35, 0.00, 0.00, 0.30, 0.00],
  COMPLETE_CHAOS:     [0.40, 0.15, 0.05, 0.35, 0.05, 0.00, 0.00, 0.00],
  CLEANSING_GREED:    [0.20, 0.10, 0.00, 0.00, 0.00, 0.30, 0.40, 0.00],
  MATERIALISM:        [0.25, 0.15, 0.00, 0.00, 0.00, 0.60, 0.00, 0.00],
  BALANCING_ACT:      [0.20, 0.10, 0.00, 0.25, 0.00, 0.00, 0.45, 0.00],
  HIGH_SPIRITS:       [0.20, 0.10, 0.00, 0.35, 0.25, 0.00, 0.00, 0.10],
  RADIANT_HUNTER:     [0.45, 0.15, 0.00, 0.20, 0.00, 0.00, 0.20, 0.00],
  KNIFE_EDGE:         [0.35, 0.25, 0.00, 0.15, 0.00, 0.00, 0.10, 0.15],
  TRAINING_ARC:       [0.30, 0.00, 0.00, 0.15, 0.45, 0.00, 0.10, 0.00],
  BACKUP_BEAT:        [0.15, 0.35, 0.00, 0.25, 0.25, 0.00, 0.00, 0.00],
  JESTERS_TRICK:      [0.35, 0.20, 0.00, 0.10, 0.00, 0.35, 0.00, 0.00],
  OSTINATO:           [0.25, 0.10, 0.00, 0.35, 0.00, 0.00, 0.30, 0.00],
  OPTIMISM:           [0.10, 0.25, 0.10, 0.55, 0.00, 0.00, 0.00, 0.00],
  GOURMAND:           [0.10, 0.25, 0.10, 0.55, 0.00, 0.00, 0.00, 0.00],
  INNER_PEACE:        [0.00, 0.00, 0.00, 0.15, 0.00, 0.00, 0.85, 0.00],
  CHRONOKINESIS:      [0.30, 0.00, 0.00, 0.00, 0.50, 0.20, 0.00, 0.00],
  INTEREST_SCHEME:    [0.35, 0.10, 0.00, 0.00, 0.00, 0.55, 0.00, 0.00],
  EQUILIBRIUM:        [0.15, 0.10, 0.00, 0.20, 0.00, 0.00, 0.55, 0.00],
  THRILL_SEEKER:      [0.30, 0.15, 0.10, 0.15, 0.15, 0.00, 0.15, 0.00],
  OPAL_OFFERING:      [0.20, 0.10, 0.00, 0.40, 0.00, 0.00, 0.30, 0.00],
  REQUIEM:            [0.00, 0.00, 0.00, 0.10, 0.10, 0.00, 0.80, 0.00],
  TEMPORAL_SPUR:      [0.20, 0.10, 0.00, 0.00, 0.50, 0.00, 0.00, 0.20],
  BRASS_TACKS:        [0.20, 0.15, 0.00, 0.10, 0.00, 0.00, 0.55, 0.00],
  STASIS:             [0.05, 0.00, 0.00, 0.00, 0.85, 0.00, 0.10, 0.00],
  HOARDER:            [0.15, 0.05, 0.00, 0.00, 0.00, 0.80, 0.00, 0.00]
};

const TRIAL_PROFILES = {
  ALL_IN:             [0.20, 0.45, 0.35, 0.00, 0.00, 0.00, 0.00, 0.00],
  TREASURY_BILL:      [0.65, 0.25, 0.00, 0.10, 0.00, 0.00, 0.00, 0.00],
  CHRONOTRIGGER:      [0.55, 0.15, 0.05, 0.00, 0.25, 0.00, 0.00, 0.00],
  ADRENALINE_JUNKIE:  [0.35, 0.65, 0.00, 0.00, 0.00, 0.00, 0.00, 0.00],
  HUBRIS:             [0.25, 0.35, 0.40, 0.00, 0.00, 0.00, 0.00, 0.00],
  IMPERITIA:          [0.25, 0.00, 0.75, 0.00, 0.00, 0.00, 0.00, 0.00],
  WARMTH_DEVOURER:    [0.20, 0.40, 0.40, 0.00, 0.00, 0.00, 0.00, 0.00],
  ULTIMATE_SACRIFICE: [0.20, 0.00, 0.80, 0.00, 0.00, 0.00, 0.00, 0.00],
  DYING_LIGHT:        [0.00, 0.00, 0.70, 0.30, 0.00, 0.00, 0.00, 0.00],
  MONOCHROMOKOPIA:    [0.15, 0.10, 0.00, 0.55, 0.20, 0.00, 0.00, 0.00],
  SIDE_HUSTLE:        [0.25, 0.55, 0.00, 0.12, 0.00, 0.08, 0.00, 0.00],
  LIGHTS_OUT:         [0.45, 0.25, 0.00, 0.00, 0.00, 0.00, 0.30, 0.00],
  SPREZZATURA:        [0.20, 0.50, 0.10, 0.10, 0.00, 0.00, 0.10, 0.00],
  GAMBLING_BEAST:     [0.40, 0.60, 0.00, 0.00, 0.00, 0.00, 0.00, 0.00]
};

const EARLY_DECAY_MISSIONS = new Set([
  'SACRIFICIAL_RITUAL', 'ROUTE_INDIGO', 'PORPHYROPHOBIA', 'BELEZA_PURA',
  'COMPLETE_CHAOS', 'HIGH_SPIRITS', 'BACKUP_BEAT', 'OPTIMISM', 'GOURMAND'
]);

function computeMissionFeasibility(item, s) {
  const rem = Math.max(0, s.remainingChallenges || 0);
  const ot = item.objType;
  let feas = 90.0;
  if (ot === 'COMPLETE_CHALS') feas = 95.0;
  else if (ot === 'GAIN_PULLS') feas = s.challengesCompleted >= 10 ? 90.0 : 75.0;
  else if (ot === 'BLUE_BEACONS') feas = (s.blueUsed || 0) < 28 ? 88.0 : 45.0;
  else if (ot === 'PURPLE_OR_BLUE') feas = 92.0;
  else if (ot === 'OPEN_CHESTS') feas = rem >= 5 ? 86.0 : 65.0;
  else if (ot === 'GAIN_CURSES') feas = s.requiemRemainingSec > 0 ? 55.0 : 88.0;
  else if (ot === 'GAIN_TIME') feas = 88.0;
  if (rem <= 3 && (item.target || 1) > 1) feas *= 0.65;
  return Math.max(10.0, Math.min(100.0, feas));
}

function computeDynamicChronoEv(s, m, w) {
  let timerAdj = s.timerSec >= 840 ? 6.0 : (s.timerSec >= 540 ? -10.0 : (s.timerSec >= 360 ? -28.0 : -45.0));
  const playable = Math.max(0, (s.remainingChallenges || 0) + m.headroomCap);
  const hasSac = hasMission(s, 'SACRIFICIAL_RITUAL') || (s.activeMission && s.activeMission.id === 'SACRIFICIAL_RITUAL');
  let post = Math.max(0, playable - 12);
  if (hasSac && m.headroomCap > 0) post = Math.min(100 - s.challengesCompleted - 12, post + 16);
  const choices = effectiveChoices(s);
  const estGreens = Math.min(post / 3.5, post * (choices / 13.0) * 0.70);
  const campFuel = m.campSpec.time_per_chal_sec >= 300 ? 1.25 : (m.campSpec.time_per_chal_sec >= 180 ? 1.05 : 0.90);
  const effGreens = Math.min(hasSac ? 12.0 : 10.0, estGreens * campFuel);
  const avgSec = (s.rainbowRemaining > 0 && hasMission(s, 'BELEZA_PURA')) ? 390.0 : (s.rainbowRemaining > 0 ? 330.0 : 240.0);
  let rate = 2.0 + (hasMission(s, 'PORPHYROPHOBIA') ? 1.0 : 0) + (hasMission(s, 'RADIANT_HUNTER') ? 0.6 : 0) + (hasTrialDone(s, 'TREASURY_BILL') ? 0.5 : 0);
  const projPulls = Math.max(30.0, (s.currentPulls || 0) + post * rate);
  const extraPulls = projPulls * (Math.pow(1.0 + 0.015 * (avgSec / 120.0), effGreens) - 1.0);
  let ev = 44.0 + Math.min(50.0, extraPulls * 0.70) + timerAdj;
  if (m.radPower >= 10) ev -= 18.0;
  else if (m.radPower >= 5 || s.totalCurses >= 25) ev -= 8.0;
  if (post < 15) ev -= 12.0;
  if (!hasSac && s.remainingChallenges < w.chronoNoSacLowRemThreshold) ev += w.chronoNoSacLowRemBaseEvPenalty;
  return Math.max(22.0, Math.min(95.0, ev));
}

function computeTrialFeasibility(trialId, s, m) {
  const rem = Math.max(0, s.remainingChallenges || 0);
  const capRoom = rem + m.headroomCap;
  const spec = TRIALS[trialId];
  const ot = spec ? spec.objType : 'GAIN_PULLS';
  let feas = 85.0;
  if (ot === 'SURVIVE_CHALS') {
    feas = rem >= 12 ? 90.0 : (capRoom >= 12 ? 70.0 : 25.0);
    if (trialId === 'HUBRIS') feas -= Math.min(35.0, m.radPower * 2.0 + (m.mobEhp > 5 ? 12.0 : 0));
    else if (trialId === 'ALL_IN' && s.requiemRemainingSec <= 0) feas -= Math.min(30.0, s.totalCurses * (hasMission(s, 'INNER_PEACE') ? 0.55 : 0.8));
    else if (trialId === 'CHRONOTRIGGER') {
      if (s.timerSec < 360) feas -= 42.0;
      else if (s.timerSec < 540) feas -= 20.0;
      if (m.radPower >= 10) feas -= 20.0;
    }
  } else if (ot === 'GAIN_PULLS') {
    feas = (rem >= 8 ? 88.0 : 65.0) + (effectiveChoices(s) >= 4 ? 6.0 : 0);
    if (trialId === 'WARMTH_DEVOURER' && !hasMission(s, 'SACRIFICIAL_RITUAL')) feas = rem >= 7 ? feas - 6.0 : (rem >= 4 ? 55.0 : 25.0);
  } else if (ot === 'BOON_POTENCY') {
    feas = ((30 - (s.blueUsed || 0)) >= 6 && rem >= 8) ? 85.0 : 52.0;
    if (hasMission(s, 'OSTINATO')) feas -= 22.0;
  } else if (ot === 'OPEN_CHESTS') {
    feas = (rem >= 8 ? 78.0 : 48.0) + (s.goal === 'FLYING_CHEST' ? 14.0 : 0);
  } else if (ot === 'KILL_RADIANT_MOBS') {
    feas = m.radChanceFraction >= 0.15 ? 88.0 : (m.radChanceFraction > 0 ? 74.0 : 55.0);
  } else if (ot === 'GAIN_CURSES') {
    feas = (s.challengesCompleted >= 10 && rem >= 5) ? 82.0 : 50.0;
    if (s.requiemRemainingSec > 0 || hasMission(s, 'EXORCIST')) feas -= 25.0;
  } else if (ot === 'END_CHALS') {
    feas = (s.challengesCompleted >= 65 || rem <= 6) ? 90.0 : 40.0;
  }
  return Math.max(5.0, Math.min(100.0, feas));
}

export function scoreMissionChoice(item, s, stageInfo) {
  const w = DEFAULT_WEIGHTS;
  const ctx = computeWeightContext(s, w);
  const spec = MISSIONS[item.id] || { baseEv: 60 };
  const feas = computeMissionFeasibility(item, s);
  const decay = (EARLY_DECAY_MISSIONS.has(item.id) && s.challengesCompleted > 45)
    ? Math.max(0.70, 1.0 - (s.challengesCompleted - 45) * 0.012)
    : 1.0;
  const effectiveEv = Math.max(10.0, spec.baseEv) * decay * (0.75 + 0.25 * (feas / 100.0));
  const profile = MISSION_PROFILES[item.id] || [0.35, 0.15, 0.05, 0.25, 0.10, 0.0, 0.10, 0.0];

  const terms = [];
  let axisSum = 0.0;
  const scalar = effectiveEv / PROFILE_WEIGHT_NORM;
  for (let k = 0; k < 8; k++) {
    const contrib = ctx.effectiveWeights[k] * (profile[k] * scalar);
    axisSum += contrib;
    if (Math.abs(contrib) >= 0.5) {
      terms.push({ label: AXIS_LABELS[k], delta: Math.round(contrib * 10) / 10, layer: 'base' });
    }
  }

  const syn = evaluateMissionSynergy(item.id, s, w);
  for (const t of syn.terms) {
    terms.push({ label: t.label, delta: Math.round(t.delta * 10) / 10, layer: t.layer });
  }

  const rawBase = axisSum + syn.delta;
  let result = {
    locked: false,
    rawScore: rawBase,
    totalScore: Math.max(0, Math.round(rawBase * 10) / 10),
    terms,
    tags: syn.tags.slice(),
    warnings: syn.warnings.slice(),
    feasibility: Math.round(feas)
  };

  if (s.advisorMode === 'v268' && stageInfo) {
    result = applyStageOverlayToMission(result, item.id, s, stageInfo, w);
  }

  result.terms = result.terms
    .filter(t => Math.abs(t.delta) >= 0.05)
    .map(t => ({ label: t.label, delta: Math.round(t.delta * 10) / 10, layer: t.layer || 'base' }));
  result.totalScore = Math.max(0, Math.round(result.totalScore * 10) / 10);
  result.scoreTier = tierForScore(result.totalScore, false);
  return result;
}

export function scoreTrialChoice(item, s, stageInfo) {
  const w = DEFAULT_WEIGHTS;
  const ctx = computeWeightContext(s, w);
  const m = ctx.metrics;
  const tid = item.id;
  const spec = TRIALS[tid] || { baseEv: 60 };
  const feas = computeTrialFeasibility(tid, s, m);

  let dynEv = spec.baseEv;
  if (tid === 'IMPERITIA') dynEv = 15.0;
  else if (tid === 'GAMBLING_BEAST') dynEv = s.goal === 'CASHOUT' ? 70.0 : 18.0;
  else if (tid === 'DYING_LIGHT') dynEv = w.dyingLightStandardBaseEv;
  else if (tid === 'CHRONOTRIGGER') dynEv = computeDynamicChronoEv(s, m, w);
  else if (tid === 'LIGHTS_OUT') {
    const radCur = (s.curseBuckets.RAD_POWER || 0) + (s.curseBuckets.RAD_CHANCE || 0);
    dynEv = Math.max(58.0, Math.min(96.0, 62.0 + Math.min(34.0, 3.0 * (radCur + 8.0) * 0.48)));
  } else if (tid === 'ADRENALINE_JUNKIE') {
    dynEv = s.currentPulls < 40 ? 79.0 : (s.currentPulls < 70 ? 83.0 : 86.0);
  }

  const effectiveEv = Math.max(15.0, dynEv) * (0.55 + 0.45 * (feas / 100.0));
  const profile = TRIAL_PROFILES[tid] || [0.40, 0.30, 0.15, 0.15, 0, 0, 0, 0];

  const terms = [];
  let axisSum = 0.0;
  const scalar = effectiveEv / PROFILE_WEIGHT_NORM;
  for (let k = 0; k < 8; k++) {
    let rawAxis = profile[k] * scalar;
    if (tid === 'GAMBLING_BEAST' && k === 1 && s.goal === 'CASHOUT' && s.challengesCompleted >= 65) rawAxis += 10.0;
    const contrib = ctx.effectiveWeights[k] * rawAxis;
    axisSum += contrib;
    if (Math.abs(contrib) >= 0.5) {
      terms.push({ label: AXIS_LABELS[k], delta: Math.round(contrib * 10) / 10, layer: 'base' });
    }
  }

  const syn = evaluateTrialSynergy(tid, s, w);
  for (const t of syn.terms) {
    terms.push({ label: t.label, delta: Math.round(t.delta * 10) / 10, layer: t.layer });
  }

  const rawBase = axisSum + syn.delta;
  let result = {
    locked: false,
    rawScore: rawBase,
    totalScore: Math.max(0, Math.round(rawBase * 10) / 10),
    terms,
    tags: syn.tags.slice(),
    warnings: syn.warnings.slice(),
    feasibility: Math.round(feas)
  };

  if (s.advisorMode === 'v268' && stageInfo) {
    result = applyStageOverlayToTrial(result, tid, s, stageInfo, w);
  }

  result.terms = result.terms
    .filter(t => Math.abs(t.delta) >= 0.05)
    .map(t => ({ label: t.label, delta: Math.round(t.delta * 10) / 10, layer: t.layer || 'base' }));
  result.totalScore = Math.max(0, Math.round(result.totalScore * 10) / 10);
  result.scoreTier = tierForScore(result.totalScore, false);
  return result;
}
