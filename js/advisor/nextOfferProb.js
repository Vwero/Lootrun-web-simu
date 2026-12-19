/* Next-Offer Without-Replacement Probability Model (Port of NextOfferProbabilityModel.java) */
import { clamp, effectiveChoices, hasMission, maxMissionSlots, maxUses, totalTrialsTaken } from '../engine/state.js';
import { computeDerivedMetrics } from '../engine/challengeEngine.js';

const EARLY_WEIGHTS = {
  YELLOW: 19.4, PURPLE: 17.5, BLUE: 15.7, AQUA: 12.3,
  ORANGE: 9.5, PINK: 8.4, RED: 6.7, GREEN: 6.3, WHITE: 3.2, GRAY: 1.8
};

const POST10_WEIGHTS = {
  YELLOW: 19.4, PURPLE: 16.5, AQUA: 16.1, BLUE: 12.2,
  GREEN: 8.1, RED: 6.6, PINK: 5.0, ORANGE: 4.3,
  VIOLET: 4.1, DARK_GRAY: 3.6, GRAY: 3.4, CRIMSON: 2.2,
  RAINBOW: 1.35, WHITE: 1.25
};

const ALL_BEACONS = [
  'WHITE', 'RAINBOW', 'CRIMSON', 'GRAY', 'DARK_GRAY', 'ORANGE',
  'AQUA', 'RED', 'VIOLET', 'PURPLE', 'PINK', 'BLUE', 'GREEN', 'YELLOW'
];

export function rawSpawnWeight(beaconId, challengesCompleted) {
  const table = (challengesCompleted || 0) <= 10 ? EARLY_WEIGHTS : POST10_WEIGHTS;
  return table[beaconId] || 0.0;
}

export function isBeaconEligibleNext(beaconId, s, headroom) {
  const c = Math.max(0, s.challengesCompleted || 0);
  const rem = Math.max(0, s.remainingChallenges || 0);
  const used = (s.usedCounts && s.usedCounts[beaconId]) || 0;

  if (beaconId === 'WHITE') {
    return used < maxUses(s, 'WHITE') && headroom > 0;
  }
  if (beaconId === 'RED') {
    if (s.lastLock && s.lastLock.hadRed) return false;
    return c >= 1 && headroom > 0;
  }
  if (beaconId === 'GREEN') {
    if (s.lastLock && s.lastLock.hadGreen) return false;
    return c >= 1;
  }
  if (beaconId === 'AQUA') return c >= 1;
  if (beaconId === 'VIOLET' || beaconId === 'RAINBOW') return c >= 10;
  if (beaconId === 'BLUE') return (s.blueUsed || 0) < maxUses(s, 'BLUE');
  if (beaconId === 'GRAY') {
    return c >= 5 && s.freeMissionC4Done && s.activeMission === null &&
      s.completedMissions.length < maxMissionSlots(s) &&
      used < maxUses(s, 'GRAY') && (s.greySkipCount || 0) < 10 && rem !== 1;
  }
  if (beaconId === 'CRIMSON') {
    const inWin = (c >= 20 && c <= 70) || (hasMission(s, 'KINGS_COURT') && c >= 5);
    return inWin && s.activeTrial === null &&
      totalTrialsTaken(s) < maxUses(s, 'CRIMSON') && (s.crimsonSkipCount || 0) < 7 && rem !== 1;
  }
  if (beaconId === 'DARK_GRAY') {
    const minC = s.patch226 ? 15 : 20;
    return c >= minC && s.completedMissions.length > 0 && used < maxUses(s, 'DARK_GRAY') && rem !== 1;
  }
  return true;
}

export function eligibleWeight(beaconId, s, headroom) {
  if (!isBeaconEligibleNext(beaconId, s, headroom)) return 0.0;
  return rawSpawnWeight(beaconId, s.challengesCompleted || 0);
}

export function probabilityNextOfferContains(target, s, assumedTakenThisTurn) {
  if (!target || !s) return 0.0;
  const sim = {
    challengesCompleted: (s.challengesCompleted || 0) + (assumedTakenThisTurn ? 1 : 0),
    remainingChallenges: Math.max(0, (s.remainingChallenges || 0) - (assumedTakenThisTurn ? 1 : 0)),
    maxBaseChallenges: s.maxBaseChallenges || 100,
    failedChallenges: s.failedChallenges || 0,
    choices: clamp(effectiveChoices(s) + (assumedTakenThisTurn === 'ORANGE' && effectiveChoices(s) < 6 ? 1 : 0), 2, 6),
    gourmandBonusChoices: 0,
    freeMissionC4Done: s.freeMissionC4Done,
    activeMission: s.activeMission,
    activeTrial: s.activeTrial,
    completedMissions: s.completedMissions || [],
    completedTrials: s.completedTrials || [],
    greySkipCount: s.greySkipCount || 0,
    crimsonSkipCount: s.crimsonSkipCount || 0,
    patch226: s.patch226,
    blueUsed: (s.blueUsed || 0) + (assumedTakenThisTurn === 'BLUE' ? 1 : 0),
    usedCounts: Object.assign({}, s.usedCounts || {}),
    lastLock: assumedTakenThisTurn
      ? { hadRed: assumedTakenThisTurn === 'RED', hadGreen: assumedTakenThisTurn === 'GREEN' }
      : Object.assign({}, s.lastLock || {})
  };
  if (assumedTakenThisTurn) {
    sim.usedCounts[assumedTakenThisTurn] = (sim.usedCounts[assumedTakenThisTurn] || 0) + 1;
  }
  const headroom = Math.max(0, (sim.maxBaseChallenges - sim.failedChallenges) - (sim.challengesCompleted + sim.remainingChallenges));

  const wTarget = eligibleWeight(target, sim, headroom);
  if (wTarget <= 0.0) return 0.0;

  const k = clamp(sim.choices, 2, 6);
  let totalWeight = 0.0;
  let eligibleCount = 0;
  for (const b of ALL_BEACONS) {
    const w = eligibleWeight(b, sim, headroom);
    if (w > 0.0) {
      totalWeight += w;
      eligibleCount++;
    }
  }
  if (totalWeight <= 0.0 || eligibleCount <= 1) return wTarget > 0.0 ? 1.0 : 0.0;
  if (k >= eligibleCount) return 1.0;

  const avgOther = (totalWeight - wTarget) / (eligibleCount - 1);
  let pMiss = 1.0;
  for (let i = 0; i < k; i++) {
    const remW = Math.max(wTarget, totalWeight - i * avgOther);
    const drawMiss = Math.max(0.0, 1.0 - (wTarget / remW));
    pMiss *= drawMiss;
  }
  return clamp(1.0 - pMiss, 0.0, 1.0);
}

export function probabilityWithinRerolls(target, s, extraRerolls) {
  const p1 = probabilityNextOfferContains(target, s, null);
  if (p1 <= 0.0) return 0.0;
  const attempts = 1 + Math.max(0, extraRerolls || 0);
  return clamp(1.0 - Math.pow(1.0 - p1, attempts), 0.0, 1.0);
}

export function survivalProbabilityNextChallenge(s, survivalRisk) {
  if (s && s.requiemRemainingSec > 0) return 0.99;
  const p = 0.98 - Math.max(0, survivalRisk || 0) * 0.009;
  return clamp(p, 0.58, 0.99);
}
