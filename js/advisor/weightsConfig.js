/* Central WeightsConfig — Exact Constants Ported from WeightsConfig.java (v4.4) */
export const DEFAULT_WEIGHTS = {
  deltaTiny: 3.0,
  deltaLight: 7.0,
  deltaMedium: 14.0,
  deltaModerateStrong: 20.0,
  deltaStrong: 28.0,
  deltaExtreme: 45.0,
  maxModifierCap: 60.0,

  orangeEarlyC10Boost: 1.65,
  orangeMidBoost: 1.30,
  orangeAt5ChoicesMult: 0.92,
  orangeChoiceBaseSetup: 34.0,
  orangeAt6ChoicesSetup: 6.0,

  blueEarlyC4Mult: 0.68,
  blueZeroBoonsMult: 1.30,
  blueOneBoonMult: 1.15,
  blueTwoPlusBoonsMult: 0.88,
  blueFourPlusBoonsMult: 0.72,

  aquaVibrantTierBonus: 1.22,
  aquaTwoPlusBoonsBoost: 1.15,
  aquaRainbowWastePenalty: -45.0,
  aquaRainbowNearCapPenalty: -28.0,

  requireAquaBeforeWhite: true,
  whiteUnboostedPenalty: -28.0,
  whiteUnboostedBaseScale: 0.25,
  whiteAquaBoostedSynergyBonus: 24.0,
  aquaPairWithWhiteBonus: 18.0,

  yellowAllowNormalChestMissionRush: false,
  yellowNoTriggerScale: 0.14,

  crimsonMaxTierBonus: 28.0,
  crimsonMaxMinRemaining: 10,
  grayAquaSynergyBonus: 26.0,
  pinkAquaWastePenalty: -22.0,

  kingsCourtDeleteMinTrials: 3,
  allowDeleteKingsCourtAfterC70: false,
  darkGrayCycleSynergyBonus: 40.0,

  routeIndigoMinCombatBoons: 3,
  routeIndigoUnsafePenalty: -42.0,
  highSpiritsRainbowBasePenalty: -28.0,
  highSpiritsRainbowCoveragePenalty: -22.0,
  highSpiritsLateDecayStartChal: 30,

  thrillSeekerSafeTimerBonus: 14.0,
  sacrificialRitualNonChestBonus: 18.0,
  cleansingGreedNonChestPenalty: -36.0,

  dyingLightStandardBaseEv: 56.0,
  dyingLightSacrificeOrAllInBonus: 30.0,
  dyingLightLatePenalty: -18.0,

  adrenalineJunkieLowBoonPenalty: -24.0,
  adrenalineJunkieObscuredPenalty: -22.0,
  lightsOutCurseEngineBonus: 14.0,

  sacrificialChronoSynergyBonus: 32.0,
  sacrificialChronoMinTimerSec: 540,
  chronoStasisBonus: 14.0,
  chronoBackupBeatBonus: 6.0,
  chronoThrillSeekerPenalty: -16.0,
  chronoTimerDrainPenalty: -28.0,
  chronoNoSacLowRemThreshold: 30,
  chronoNoSacLowRemPenalty: -45.0,
  chronoNoSacLowRemBaseEvPenalty: -15.0,

  rerollBaseThreshold5PlusChoices: 74.0,
  rerollBaseThresholdLowChoices: 66.0,
  rerollSoftMargin: 6.0,
  rerollLastRerollPenalty: 16.0,
  rerollOptimismBonus: 6.0,
  rerollGourmandBonus: 5.0,
  rerollFrumaBackupBeatBonus: 4.0,
  rerollLowTimerEmergencySec: 120,
  redActiveGreenTimerSec: 360,
  minChoicesToFishWhite: 5
};

export function clampModifier(w, val) {
  const cap = (w && w.maxModifierCap) || DEFAULT_WEIGHTS.maxModifierCap;
  return Math.max(-cap, Math.min(cap, val));
}

export function tierForScore(score, locked) {
  if (locked) return 'LOCK';
  if (score >= 95.0) return 'S+';
  if (score >= 82.0) return 'S';
  if (score >= 68.0) return 'A';
  if (score >= 52.0) return 'B';
  if (score >= 35.0) return 'C';
  return 'AVOID';
}

export function isFrumaCamp(camp) {
  return camp === 'FRUMA_EAST' || camp === 'FRUMA_WEST';
}

export function isHighChestCamp(camp) {
  return camp === 'CORKUS' || camp === 'COTL_SOUTH' || camp === 'COTL_NORTH';
}
