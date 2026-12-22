/* RunState Factory & Core Helpers (ES Module — v4.7) */
export const MAX_TOKENS_PER_RUN = 3;
export const TOKEN_PULLS_BONUS = 10;
export const TOKEN_REROLL_BONUS = 1;

export const CURSE_LABELS = {
  HEALTH:     { add: '[+25% Enemy Health]',      remove: '[-25% Enemy Health]' },
  DAMAGE:     { add: '[+25% Enemy Damage]',      remove: '[-25% Enemy Damage]' },
  RESISTANCE: { add: '[+2.5% Enemy Resistance]', remove: '[-2.5% Enemy Resistance]' },
  RAD_POWER:  { add: '[+1 Radiance Power]',      remove: '[-1 Radiance Power]' },
  RAD_CHANCE: { add: '[+2.5% Radiance Chance]',  remove: '[-2.5% Radiance Chance]' }
};

export function clamp(v, lo, hi) {
  return Math.max(lo, Math.min(hi, v));
}

export function sigmoid(z) {
  if (z > 30) return 1;
  if (z < -30) return 0;
  return 1 / (1 + Math.exp(-z));
}

export function hasMission(s, id) {
  return Boolean(
    (s.completedMissions && s.completedMissions.includes(id)) ||
    (s.activeMission && s.activeMission.id === id && id === 'KINGS_COURT')
  );
}

export function isSideHustleActive(s) {
  return Boolean(s && s.activeTrial && s.activeTrial.id === 'SIDE_HUSTLE');
}

export function isTemporalSpurActive(s) {
  return Boolean(s && hasMission(s, 'TEMPORAL_SPUR') && !isSideHustleActive(s));
}

export function hasTrialDone(s, id) {
  return Boolean(s.completedTrials && s.completedTrials.includes(id));
}

export function effectiveChoices(s) {
  return clamp((s.choices || 3) + (s.gourmandBonusChoices || 0), 2, 6);
}

export function maxMissionSlots(s) {
  return 4 + (hasTrialDone(s, 'MONOCHROMOKOPIA') ? 1 : 0);
}

export function maxUses(s, beaconId) {
  const monoBonus = hasTrialDone(s, 'MONOCHROMOKOPIA') ? 1 : 0;
  switch (beaconId) {
    case 'WHITE':     return 1 + monoBonus;
    case 'CRIMSON':   return 2 + (hasMission(s, 'KINGS_COURT') ? 1 : 0);
    case 'GRAY':      return 3 + (s.usedCounts.DARK_GRAY || 0) + monoBonus;
    case 'DARK_GRAY': return 2 + monoBonus;
    case 'BLUE':      return 30;
    default:          return 999;
  }
}

export function totalTrialsTaken(s) {
  const tracked = (s.completedTrials ? s.completedTrials.length : 0) + (s.activeTrial ? 1 : 0);
  return Math.max(tracked, s.usedCounts.CRIMSON || 0);
}

export function formatTime(sec) {
  const v = Math.max(0, Math.round(sec));
  const m = Math.floor(v / 60);
  const r = v % 60;
  return m + ':' + (r < 10 ? '0' : '') + r;
}

export function addLog(s, text, cls) {
  s.logs.unshift({ text: text, cls: cls || '' });
  if (s.logs.length > 140) s.logs.length = 140;
}

export function createBaseState(opts) {
  const o = opts || {};
  return {
    runId: 'sim-' + Date.now() + '-' + Math.floor(Math.random() * 9000 + 1000),
    startedAtIso: new Date().toISOString(),
    camp: o.camp || 'SILENT_EXPANSE',
    goal: o.goal || 'MAX_PULL',
    warriorBuild: o.warriorBuild || 'ASCENDANCY',
    castCps: Math.max(3, Math.min(18, Number(o.castCps) || 12)),
    aoeTargets: Math.max(2, Math.min(15, Number(o.aoeTargets) || 6)),
    calibMode: o.calibMode || 'elite',
    advisorMode: o.advisorMode || 'v268',
    patch226: Boolean(o.patch226),
    antiHprTrap: Boolean(o.antiHprTrap),
    shinyHunt: Boolean(o.shinyHunt),
    debugRevealObscured: Boolean(o.debugRevealObscured),
    ignoreCampBank: Boolean(o.ignoreCampBank),

    challengesCompleted: 0,
    remainingChallenges: 12,
    maxBaseChallenges: 100,
    failedChallenges: 0,
    mobScaleLevel: 0,
    greenNoScaleCount: 0,

    timerSec: 300,
    choices: 3,
    gourmandBonusChoices: 0,
    beaconRerolls: 2,

    tokensUsed: 0,
    bankedPullsFromPrevRun: 0,
    currentPulls: 0,
    endRerolls: 0,
    endSacrifices: 0,

    totalCurses: 0,
    curseBuckets: { HEALTH: 0, DAMAGE: 0, RESISTANCE: 0, RAD_POWER: 0, RAD_CHANCE: 0 },

    aquaStacks: 0,
    redRemaining: 0,
    orangeRemaining: 0,
    orangeStacks: [],
    rainbowRemaining: 0,
    requiemRemainingSec: 0,

    greySkipCount: 0,
    crimsonSkipCount: 0,

    monoObscuredColors: {},
    optimismExcluded: [],
    pendingEquilibriumBonusPct: 0,

    // Live Mission Accumulators (v4.7)
    trainingArcTimeAcc: 0,
    trainingArcVioletBonus: 0,
    backupBeatTimeAcc: 0,
    radiantHunterPullsAcc: 0,
    hoarderFlyingChestsAcc: 0,
    interestSchemePullsAcc: 0,
    interestSchemeYellowBonus: 0,

    lastLock: { hadRed: false, hadGreen: false },
    usedCounts: {},
    blueUsed: 0,

    completedMissions: [],
    deletedMissions: [],
    activeMission: null,
    lastCompletedMissionNotice: null,

    completedTrials: [],
    activeTrial: null,

    boons: [],
    pendingMenu: null,
    pendingMenuQueue: [],

    freeMissionC4Done: false,
    chalsSinceMissionDone: 0,
    graySeenInCurrentOpenSlot: false,
    prevOfferHadGray: false,
    prevOfferHadCrimson: false,
    prevOfferHadDarkGray: false,
    lastActionWasReroll: false,

    sprezDelayCounter: 0,
    treasuryTickSec: 0,
    greenStreakFreeChals: 0,
    chestsOpenedTotal: 0,
    flyingChestItemsFound: 0,
    jesterProcsTotal: 0,
    radiantMobsKilledTotal: 0,
    hprTrapTriggered: false,

    lastCompletedBeacon: null,
    purpleStreak: 0,
    lastChallengeSummary: null,
    _turnCursesAdded: [],
    _turnCursesRemoved: [],
    _turnExtraLines: [],
    currentOffer: [],
    decisionTrace: [],
    runEnded: false,
    endReason: '',
    chestOpened: false,
    chestState: null,
    chestRewards: null,
    logs: []
  };
}
