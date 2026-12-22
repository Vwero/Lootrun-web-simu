/* Strategic Synergy Matrix with Normal-Cap (±60) vs Emergency Override Bypass (Port of SynergyMatrix.java — v4.7) */
import { effectiveChoices, hasMission, hasTrialDone, isSideHustleActive, isTemporalSpurActive, maxMissionSlots, maxUses, totalTrialsTaken } from '../engine/state.js';
import { computeDerivedMetrics } from '../engine/challengeEngine.js';
import { DEFAULT_WEIGHTS, clampModifier, isFrumaCamp, isHighChestCamp } from './weightsConfig.js';

function createAccumulator() {
  const tags = [];
  const warnings = [];
  const terms = [];
  let normalDelta = 0.0;
  let overrideDelta = 0.0;
  let bypassCap = false;

  return {
    tags,
    warnings,
    terms,
    addNormal(label, delta) {
      if (Math.abs(delta) < 1e-6) return;
      normalDelta += delta;
      terms.push({ label, delta, layer: 'syn' });
    },
    addOverride(label, delta) {
      if (Math.abs(delta) < 1e-6) return;
      overrideDelta += delta;
      bypassCap = true;
      terms.push({ label, delta, layer: 'ovr' });
    },
    setBypass() { bypassCap = true; },
    build(w) {
      const clampedNormal = clampModifier(w, normalDelta);
      const capAdj = clampedNormal - normalDelta;
      if (Math.abs(capAdj) >= 1e-6) {
        terms.push({ label: 'Strategic Modifier Cap Adjustment', delta: capAdj, layer: 'syn' });
      }
      const totalDelta = bypassCap ? (clampedNormal + overrideDelta) : clampedNormal;
      return { delta: totalDelta, tags, warnings, terms };
    }
  };
}

export function isOfferedInState(s, beaconId) {
  if (!s || !s.currentOffer) return false;
  return s.currentOffer.some(o => o && !o.obscured && o.type === beaconId);
}

export function offeredEffectiveTier(s, beaconId) {
  if (!s || !s.currentOffer) return -1;
  let best = -1;
  for (const o of s.currentOffer) {
    if (o && !o.obscured && o.type === beaconId) best = Math.max(best, o.tier);
  }
  return best;
}

export function hasActiveSacrificialRitual(s) {
  return Boolean(s && hasMission(s, 'SACRIFICIAL_RITUAL') && (s.currentPulls || 0) >= 1);
}

export function isChallengeEmergencySave(s, headroom) {
  if (!s || headroom <= 0 || s.remainingChallenges <= 0 || s.remainingChallenges > 2) return false;
  if (s.remainingChallenges === 1) return true;
  return !hasActiveSacrificialRitual(s);
}

export function isRedLowTimer(s, wCfg) {
  if (!s || s.timerSec <= 0) return false;
  const w = wCfg || DEFAULT_WEIGHTS;
  return s.timerSec < w.redActiveGreenTimerSec;
}

export function isGreenTimerEmergency(s, wCfg) {
  if (!s || s.timerSec <= 0) return false;
  const w = wCfg || DEFAULT_WEIGHTS;
  if (s.timerSec < w.rerollLowTimerEmergencySec) return true;
  return s.redRemaining > 0 && s.timerSec < w.redActiveGreenTimerSec;
}

export function isWhiteAquaBoosted(s) {
  if (!s) return false;
  if ((s.aquaStacks || 0) >= 1) return true;
  if (hasMission(s, 'BELEZA_PURA') && isOfferedInState(s, 'AQUA')) return true;
  return false;
}

export function hasAnyCurseClear(s) {
  return hasMission(s, 'BALANCING_ACT') || hasMission(s, 'EXORCIST') ||
    hasMission(s, 'CLEANSING_GREED') || hasMission(s, 'INNER_PEACE') ||
    hasMission(s, 'BRASS_TACKS') || (s.requiemRemainingSec > 0);
}

export function hasAnyBoonBoost(s) {
  return hasMission(s, 'ORPHIONS_GRACE') || hasMission(s, 'EQUILIBRIUM') || hasMission(s, 'ROUTE_INDIGO');
}

export function latePullRamp(c) {
  if (c < 60) return 0.0;
  return Math.min(1.0, (c - 60) / 30.0);
}

export function isCapExhaustedSacrificialDeleteTarget(missionId, s) {
  if (missionId !== 'SACRIFICIAL_RITUAL' || !s) return false;
  const hc = computeDerivedMetrics(s).headroomCap;
  return hc === 0 || (s.challengesCompleted + s.remainingChallenges >= 92);
}

export function isProtectedDeleteTarget(missionId, s, wCfg) {
  const w = wCfg || DEFAULT_WEIGHTS;
  if (missionId === 'KINGS_COURT') {
    const taken = totalTrialsTaken(s);
    if (w.allowDeleteKingsCourtAfterC70 && s.challengesCompleted > 70) return false;
    return taken < w.kingsCourtDeleteMinTrials;
  }
  if (missionId === 'REQUIEM') {
    return (s.requiemRemainingSec || 0) > 0;
  }
  return false;
}

export function isSafeDarkGrayDeleteTarget(missionId, s, wCfg) {
  const w = wCfg || DEFAULT_WEIGHTS;
  if (!s || !s.completedMissions || !s.completedMissions.includes(missionId)) return false;
  if (isProtectedDeleteTarget(missionId, s, w)) return false;
  if (missionId === 'HIGH_ROLLER' || missionId === 'REDEMPTION') return true;
  if (missionId === 'KINGS_COURT') return totalTrialsTaken(s) >= w.kingsCourtDeleteMinTrials;
  if (missionId === 'SACRIFICIAL_RITUAL') return isCapExhaustedSacrificialDeleteTarget(missionId, s);
  if (missionId === 'REQUIEM') return (s.requiemRemainingSec || 0) <= 0;
  if (missionId === 'BACKUP_BEAT') return s.challengesCompleted >= 50 || s.beaconRerolls >= 5;
  return false;
}

export function deletableMissions(s, wCfg) {
  const w = wCfg || DEFAULT_WEIGHTS;
  const out = new Set();
  for (const mid of (s.completedMissions || [])) {
    if (isSafeDarkGrayDeleteTarget(mid, s, w)) out.add(mid);
  }
  return out;
}

function comb(n, k) {
  if (k < 0 || k > n) return 0;
  if (k === 0 || k === n) return 1;
  let res = 1;
  for (let i = 1; i <= k; i++) res = (res * (n - i + 1)) / i;
  return res;
}

export function computeDarkGrayForcedBadDeleteProb(s, tier, safeSet) {
  const n = (s.completedMissions || []).length;
  if (n === 0) return 0.0;
  const safeCount = safeSet ? safeSet.size : 0;
  if (safeCount <= 0) return 1.0;
  const k = Math.min(n, Math.max(2, Math.min(5, tier + 2)));
  const bad = n - safeCount;
  if (bad < k) return 0.0;
  return comb(bad, k) / Math.max(1, comb(n, k));
}

function isCurrentOfferPoolWeak(s, w) {
  if (!s.currentOffer || s.currentOffer.length === 0) return false;
  const headroom = computeDerivedMetrics(s).headroomCap;
  const choices = effectiveChoices(s);
  for (const o of s.currentOffer) {
    if (!o || o.obscured || o.type === 'AQUA') continue;
    const t = o.type;
    const et = o.tier;
    if (t === 'CRIMSON' || t === 'GRAY' ||
        (t === 'WHITE' && (et >= 2 || headroom <= 2)) ||
        (t === 'DARK_GRAY' && deletableMissions(s, w).size > 0) ||
        (t === 'ORANGE' && choices < 6) ||
        (t === 'RAINBOW' && s.challengesCompleted + s.rainbowRemaining < 100) ||
        (t === 'PURPLE' && (et >= 2 || hasMission(s, 'PORPHYROPHOBIA'))) ||
        (t === 'VIOLET' && (et >= 1 || hasMission(s, 'TRAINING_ARC') || hasMission(s, 'EXORCIST'))) ||
        (t === 'BLUE' && s.boons.length < 4)) {
      return false;
    }
  }
  return true;
}

function hasBelezaHighValueBesidesAqua(s, w) {
  if (!s.currentOffer) return false;
  const choices = effectiveChoices(s);
  for (const o of s.currentOffer) {
    if (!o || o.obscured || o.type === 'AQUA') continue;
    const t = o.type;
    if (o.tier >= 2 && (t === 'CRIMSON' || t === 'WHITE' || t === 'GRAY' ||
        t === 'RAINBOW' || t === 'PURPLE' || t === 'VIOLET' ||
        (t === 'BLUE' && (s.blueUsed || 0) < 30) ||
        (t === 'ORANGE' && choices < 6) ||
        (t === 'DARK_GRAY' && deletableMissions(s, w).size > 0))) {
      return true;
    }
  }
  return false;
}

function evaluateAquaMatrix(s, w, offerVibrant, acc) {
  const stacks = Math.max(0, s.aquaStacks || 0);
  const nextVib = offerVibrant || s.rainbowRemaining > 0;
  const actualGain = Math.min(3 - stacks, nextVib ? 2 : 1);
  const baseNextTier = (s.rainbowRemaining > 0 ? 1 : 0) + stacks;

  if (actualGain <= 0 || baseNextTier >= 3 || stacks >= 3) {
    acc.warnings.push('Max Tier already active (Aqua wasted)');
    acc.addNormal('Maximum Tier Already Active Penalty', -w.deltaExtreme);
    return;
  }

  const c = Math.max(0, s.challengesCompleted || 0);
  const maxSlots = Math.max(maxMissionSlots(s), (s.completedMissions || []).length);
  const missionsDone = (s.completedMissions || []).length;

  const crimsonEligible = c >= 20 && c <= 70 &&
    totalTrialsTaken(s) < maxUses(s, 'CRIMSON') &&
    s.activeTrial === null && offeredEffectiveTier(s, 'CRIMSON') < 2;
  const grayEligible = (s.usedCounts.GRAY || 0) < maxUses(s, 'GRAY') &&
    s.greySkipCount < 10 && missionsDone < maxSlots &&
    s.activeMission === null && offeredEffectiveTier(s, 'GRAY') < 2;

  if (crimsonEligible || grayEligible) {
    if (baseNextTier < 2) {
      const steps = Math.min(2, baseNextTier + actualGain) - baseNextTier;
      if (steps > 0) {
        acc.addNormal('Empower Next Gray or Crimson Beacon Tier', steps * w.deltaMedium);
        if (actualGain >= 2 && baseNextTier === 0) {
          acc.addNormal('Single-Turn Vibrant Aqua Jump to Tier Two', w.deltaLight);
          acc.tags.push('AQUA VIB: T0->T2 FOR CRIMSON/GRAY');
        } else {
          acc.tags.push('T2 SETUP FOR CRIMSON/GRAY');
        }
      }
    }
    if (s.crimsonSkipCount > 3 || s.greySkipCount >= 6) {
      acc.addNormal('Boost Next Mission or Trial Before Phase-Out', w.deltaLight);
    }
  }

  const headroom = computeDerivedMetrics(s).headroomCap;
  const whiteEligible = (s.usedCounts.WHITE || 0) < maxUses(s, 'WHITE') && headroom > 0;
  const rainbowNeeded = c >= 10 && (c + s.rainbowRemaining < 100);
  const dgEligible = deletableMissions(s, w).size > 0 && (s.usedCounts.DARK_GRAY || 0) < maxUses(s, 'DARK_GRAY');
  const greenChrono = hasTrialDone(s, 'CHRONOTRIGGER');

  if ((whiteEligible || rainbowNeeded || dgEligible || greenChrono) && baseNextTier < 3) {
    const steps = Math.min(3, baseNextTier + actualGain) - baseNextTier;
    if (steps > 0) {
      acc.addNormal('Empower Next Key Beacon Toward Tier Three', steps * w.deltaLight);
      if (baseNextTier + actualGain >= 3) {
        acc.addNormal('Reaches Full Tier Three Cap on Next Offer', w.deltaLight);
        acc.tags.push('PUSHES NEXT BEACON TO T3');
      }
    }
  }

  if (whiteEligible && stacks === 0 && isOfferedInState(s, 'WHITE') && !isWhiteAquaBoosted(s)) {
    acc.addNormal('Stack Aqua Before Taking Offered White Beacon', w.deltaLight);
    acc.tags.push('STACK FOR MAX WHITE');
  }

  if (s.rainbowRemaining > 0 && s.aquaStacks === 1) {
    acc.addNormal('Limited Rainbow Tier Headroom Diminishing Return', -w.deltaLight);
    acc.warnings.push('Rainbow active — only +1 tier headroom left');
  }

  const belezaHigh = hasMission(s, 'BELEZA_PURA') && hasBelezaHighValueBesidesAqua(s, w);
  if (!belezaHigh && isCurrentOfferPoolWeak(s, w)) {
    acc.addNormal('Carry Tier Boost Past Weak Current Offer', w.deltaMedium);
    acc.tags.push('CARRY TIER PAST WEAK OFFER');
  }
  if (belezaHigh) {
    acc.addNormal('Beleza Pura Already Empowers Strong Current Offer', -w.deltaStrong);
    acc.warnings.push('Beleza Pura already buffs strong offer +1 Tier');
  }
}

export function evaluateBeaconSynergy(beaconId, tier, offerVibrant, s, wCfg) {
  const w = wCfg || DEFAULT_WEIGHTS;
  const m = computeDerivedMetrics(s);
  const rem = Math.max(0, s.remainingChallenges || 0);
  const c = Math.max(0, s.challengesCompleted || 0);
  const choices = effectiveChoices(s);
  const headroom = m.headroomCap;
  const ramp = latePullRamp(c);
  const acc = createAccumulator();

  switch (beaconId) {
    case 'AQUA': {
      if (rem === 1) {
        acc.addOverride('No Next Challenge on Final Challenge', -35.0);
        acc.warnings.push('No next challenge at Rem=1');
      } else {
        evaluateAquaMatrix(s, w, offerVibrant, acc);
      }
      break;
    }
    case 'WHITE': {
      const emergencySave = isChallengeEmergencySave(s, headroom);
      if (emergencySave) {
        acc.addOverride(
          rem === 1 ? 'Final Challenge Emergency Extension' : 'Emergency Challenge Extension',
          rem === 1 ? 115.0 : 75.0
        );
        acc.tags.push(rem === 1 ? 'EMERGENCY SAVE (LAST CHAL)' : 'EMERGENCY SAVE (BEATS RED)');
      }
      if (tier === 0 && !isWhiteAquaBoosted(s)) {
        const greenLowTimer = rem > 0 && rem < 3 && isGreenTimerEmergency(s, w);
        if (greenLowTimer) {
          acc.tags.push('LOW TIMER SAVE (BEATS RED)');
        } else if (!emergencySave && c > 10 && rem > 3) {
          acc.addNormal('Wait for Aqua Stack Before White Penalty', -w.deltaLight);
          acc.warnings.push('Wait for Aqua before taking White');
        }
      } else if (tier === 1) {
        acc.addNormal('Vibrant White Tier Bonus', w.deltaTiny);
        acc.tags.push('VIBRANT WHITE');
      } else if (tier === 2) {
        acc.addNormal('Aqua-Boosted White Tier Bonus', w.deltaLight);
        acc.tags.push('AQUA-BOOSTED WHITE');
      } else if (tier >= 3) {
        acc.addNormal('Maximum White Tier Extension Bonus', w.deltaStrong);
        acc.tags.push('MAX WHITE (+30 CHALS)');
      }
      break;
    }
    case 'RED': {
      const redLowTimer = isRedLowTimer(s, w);
      if (isChallengeEmergencySave(s, headroom) && !redLowTimer) {
        acc.setBypass();
        if (!isOfferedInState(s, 'WHITE')) {
          acc.addOverride(
            rem === 1 ? 'Final Challenge Emergency Extension' : 'Emergency Challenge Extension',
            rem === 1 ? 65.0 : 35.0
          );
          acc.tags.push(rem === 1 ? 'EMERGENCY SAVE (#1)' : 'EMERGENCY EXTEND');
        } else {
          acc.tags.push('BACKUP EXTEND (WHITE PREFERRED)');
        }
      }
      if (rem > 0 && rem <= 4) {
        acc.addNormal('Low Remaining Challenges Extension', w.deltaStrong);
        acc.tags.push('LOW CHAL EXTENSION');
      } else if ((s.usedCounts.WHITE || 0) >= 1 && rem >= 5 && rem <= 10 && headroom > 0 &&
          !hasActiveSacrificialRitual(s) && !redLowTimer) {
        acc.addNormal('Post-White Challenge Extension Window', w.deltaLight);
        acc.tags.push('POST-WHITE EXTEND');
      }
      if (hasMission(s, 'THRILL_SEEKER')) {
        acc.addNormal('Thrill Seeker Challenge Extension Synergy', w.deltaMedium);
        acc.tags.push('THRILL SEEKER EXTEND');
      }
      if (hasMission(s, 'SACRIFICIAL_RITUAL')) {
        acc.addNormal('Sacrificial Ritual Challenge Coverage Overlap', -w.deltaMedium);
        acc.warnings.push('Sacrificial Ritual already covers challenges');
      }
      if (hasMission(s, 'KNIFE_EDGE') && rem >= 4) {
        acc.addNormal('Knife Edge Delay Penalty from Added Challenges', -w.deltaLight);
        acc.warnings.push('Red pushes Rem >= 7 (delays Knife Edge)');
      }
      break;
    }
    case 'GREEN': {
      const greenEmergency = isGreenTimerEmergency(s, w);
      if (s.timerSec > 0 && s.timerSec < w.rerollLowTimerEmergencySec) {
        acc.addOverride('Emergency Low Timer Rescue', 115.0);
        acc.tags.push('LOW TIMER SAVE');
      } else if (s.redRemaining > 0 && s.timerSec > 0 && s.timerSec < w.redActiveGreenTimerSec) {
        acc.addOverride('Active Red Beacon Timer Protection', s.timerSec < 240 ? 45.0 : 28.0);
        acc.tags.push('RED TIMER PRESSURE');
      }
      if (!greenEmergency && s.redRemaining > 4) {
        acc.addNormal('Long Red Runway Timer Support', w.deltaTiny);
        acc.tags.push('RED RUNWAY > 4');
      }
      if (!greenEmergency && (s.usedCounts.WHITE || 0) >= 1 && rem > 0 && rem <= 10 && !hasActiveSacrificialRitual(s)) {
        acc.addNormal('Post-White Remaining Timer Support', rem <= 6 ? w.deltaLight : w.deltaTiny);
        acc.tags.push('POST-WHITE TIME');
      }
      if (!greenEmergency && isTemporalSpurActive(s) && s.redRemaining >= 2 && s.timerSec > 0) {
        const burnSec = s.redRemaining * 165;
        if (s.timerSec < burnSec + 60) {
          acc.addNormal('Temporal Spur + Red High Timer Burn Refill', w.deltaStrong);
          acc.tags.push('TEMPORAL SPUR + RED TIME');
        } else if (s.timerSec < burnSec + 180) {
          acc.addNormal('Temporal Spur + Red Timer Cushion', w.deltaMedium);
          acc.tags.push('TEMPORAL SPUR + RED TIME');
        }
      }
      if (hasMission(s, 'TRAINING_ARC') && (s.trainingArcVioletBonus || 0) <= 11 && s.timerSec < 900) {
        acc.addNormal('Training Arc Green Pull Charge', w.deltaLight);
        acc.tags.push('CHARGES TRAINING ARC');
      }
      if (hasTrialDone(s, 'CHRONOTRIGGER') && s.currentPulls >= 100) {
        acc.addNormal('Chronotrigger Green Pull Compounding', w.deltaStrong);
        acc.tags.push('CHRONOTRIGGER PULL MULT');
        if (ramp > 0) {
          acc.addNormal('Late Run Chronotrigger Compounding Bonus', Math.round(7.0 + 10.0 * ramp));
          acc.tags.push('C60+ CHRONO PULLS');
        }
      }
      if (hasMission(s, 'THRILL_SEEKER') && s.timerSec >= w.redActiveGreenTimerSec) {
        acc.addNormal('Thrill Seeker Timer Reset Penalty', -w.deltaLight);
        acc.warnings.push('Green resets Thrill Seeker');
      }
      break;
    }
    case 'YELLOW': {
      const hasChestTrigger = s.goal === 'FLYING_CHEST' ||
        hasMission(s, 'INTEREST_SCHEME') ||
        hasMission(s, 'JESTERS_TRICK') ||
        (hasMission(s, 'CLEANSING_GREED') && s.totalCurses > 0);
      if (s.goal === 'FLYING_CHEST') {
        acc.addNormal('Flying Chest Goal Synergy', w.deltaStrong);
        acc.tags.push('FLYING CHEST GOAL');
      } else if (!hasChestTrigger) {
        acc.tags.push('LOW EV OUTSIDE FLYING CHEST');
      }
      if (hasMission(s, 'INTEREST_SCHEME')) acc.addNormal('Interest Scheme Flying Chest Synergy', w.deltaLight);
      if (hasMission(s, 'CLEANSING_GREED') && s.totalCurses > 0) acc.addNormal('Cleansing Greed Curse Cleanse Synergy', w.deltaLight);
      break;
    }
    case 'BLUE': {
      if (s.totalCurses >= 18 || hasMission(s, 'OPAL_OFFERING')) {
        acc.addNormal('High Curse or Opal Offering Boon Scaling', w.deltaMedium);
        acc.tags.push('BOON SCALE VALUE');
      }
      if (c <= 20 || (s.activeTrial && s.activeTrial.id === 'DYING_LIGHT')) {
        const isDL = s.activeTrial && s.activeTrial.id === 'DYING_LIGHT';
        acc.addNormal(isDL ? 'Dying Light Boon Potency Synergy' : 'Early Run Boon Power Setup', w.deltaLight);
        acc.tags.push(isDL ? 'DYING LIGHT POTENCY' : 'EARLY BOON SETUP');
      }
      if (hasMission(s, 'ROUTE_INDIGO')) acc.tags.push('ROUTE INDIGO MIN T2');
      if (ramp > 0 && hasMission(s, 'OPAL_OFFERING')) {
        acc.addNormal('Late Run Opal Offering Pull Generation', Math.round(7.0 + 7.0 * ramp));
        acc.tags.push('C60+ OPAL PULLS');
      }
      break;
    }
    case 'PURPLE': {
      if (hasMission(s, 'PORPHYROPHOBIA') && (hasAnyCurseClear(s) || hasAnyBoonBoost(s))) {
        acc.addNormal('Porphyrophobia Double Pulls Synergy', w.deltaMedium);
        acc.tags.push('PORPHYROPHOBIA 2X PULLS');
      }
      if (s.boons.length >= 6 || m.totalBoonPotencyPct >= 1200) {
        acc.addNormal('Established Boon Scaling Pull Value', w.deltaLight);
      }
      if (hasMission(s, 'ROUTE_INDIGO')) {
        acc.addNormal('Route Indigo Guaranteed Tier Two Purple', w.deltaMedium);
        acc.tags.push('ROUTE INDIGO MIN T2');
      }
      if (ramp > 0) {
        const tf = (tier >= 2 || hasMission(s, 'PORPHYROPHOBIA') || hasMission(s, 'ROUTE_INDIGO'))
          ? 1.0 : (tier === 1 ? 0.75 : 0.55);
        let pb = Math.round((10.0 + 16.0 * ramp) * tf);
        if (m.radPower >= 12 && !hasAnyCurseClear(s) && s.requiemRemainingSec <= 0) pb = Math.round(pb * 0.6);
        acc.addNormal('Late Run Pull Scaling Bonus', pb);
        acc.tags.push('C60+ PULLS');
      }
      if (rem === 1) {
        const whiteSaves = headroom > 0 && isOfferedInState(s, 'WHITE');
        const redSaves = headroom > 0 && !isRedLowTimer(s, w) && isOfferedInState(s, 'RED');
        if (!whiteSaves && !redSaves) {
          acc.addNormal('Final Challenge Curse-Free Purple Bonus', w.deltaMedium);
          acc.tags.push('LAST CHAL NO CURSES');
        }
      }
      break;
    }
    case 'VIOLET': {
      const hasExorcist = hasMission(s, 'EXORCIST');
      const hasPorphy = hasMission(s, 'PORPHYROPHOBIA');
      const vCurses = [10, 8, 6, 4][tier];
      if (!hasExorcist && tier >= 2) {
        acc.addNormal('High Tier Reduced Curse Cost', w.deltaMedium);
        acc.tags.push('REDUCED CURSE VIOLET');
      } else if (hasExorcist) {
        const netCleanse = vCurses - (hasPorphy ? 6 : 0);
        if (s.totalCurses >= 18) acc.addNormal('High Curse Count Exorcist Cleanse Value', w.deltaMedium);
        acc.addNormal('Exorcist Curse Cleanse Tier Bonus', (3 - tier) * w.deltaLight);
        if (hasPorphy && netCleanse < 0) acc.warnings.push('T3 Violet nets +' + (-netCleanse) + ' curses under Exorcist+Porphy');
        else acc.tags.push('EXORCIST CLEANSE +' + vCurses);
      } else if (hasPorphy) {
        acc.warnings.push('Porphyrophobia adds +6 offer curses without Exorcist');
      }
      if (hasMission(s, 'TRAINING_ARC')) {
        acc.addNormal('Training Arc Bonus Violet Pulls', w.deltaMedium);
        acc.tags.push('TRAINING ARC +PULLS');
      }
      if (ramp > 0) {
        acc.addNormal('Late Run Pull Scaling Bonus', Math.round(14.0 + 14.0 * ramp));
        acc.tags.push('C60+ PULLS');
      }
      break;
    }
    case 'PINK': {
      if (c <= 15) {
        acc.addNormal('Early Run Reroll Stockpiling Bonus', choices < 6 ? w.deltaMedium : w.deltaLight);
        acc.tags.push('EARLY REROLL STOCK');
      } else if (c <= 39) {
        if (choices >= 5 || s.beaconRerolls >= 4) {
          acc.addNormal('Mid Run Excess Rerolls Diminishing Return', -w.deltaLight);
        }
      } else {
        let pen = c < 60
          ? (w.deltaMedium + (choices >= 5 || hasMission(s, 'BACKUP_BEAT') ? w.deltaLight : 0))
          : ((choices >= 6 || s.beaconRerolls >= 3 || c >= 75) ? w.deltaExtreme : w.deltaStrong);
        const zeroEx = s.beaconRerolls === 0 && (
          (c >= 45 && c <= 69 && totalTrialsTaken(s) < maxUses(s, 'CRIMSON')) ||
          (s.activeTrial && s.activeTrial.id === 'DYING_LIGHT') || hasTrialDone(s, 'DYING_LIGHT')
        );
        if (zeroEx) pen *= 0.5;
        acc.addNormal('Late Run Beacon Reroll Opportunity Cost', -pen);
      }
      if ((hasMission(s, 'OPTIMISM') || hasMission(s, 'GOURMAND')) && s.beaconRerolls <= 1) {
        acc.addNormal('Low Reroll Stock Refill for Optimism or Gourmand', w.deltaLight);
        acc.tags.push('REFILLS EMPTY REROLLS');
      }
      if (s.aquaStacks >= 1 && s.beaconRerolls >= 2) {
        acc.addNormal('Wasted Aqua Tier Boost on Pink Penalty', w.pinkAquaWastePenalty);
        acc.warnings.push('Wastes Aqua stack (+1 reroll only)');
      }
      if (rem === 1) {
        acc.addOverride('Wasted Rerolls on Final Challenge', -35.0);
        acc.warnings.push('Wasted on Last Challenge (Rem=1)');
      }
      break;
    }
    case 'ORANGE': {
      if (hasMission(s, 'BRASS_TACKS')) acc.addNormal('Brass Tacks Extra Choice Synergy', w.deltaMedium);
      if (choices < 3) {
        acc.addNormal('Critical Low Choice Slot Recovery', w.deltaStrong);
        acc.tags.push('CRITICAL CHOICE SLOT');
      } else if (choices < 6 && c <= 10) {
        acc.addNormal('Early Run Choice Expansion Bonus', w.deltaMedium);
      } else if (choices >= 6) {
        acc.addNormal('Already at Six Choices Cap Penalty', -w.deltaStrong);
        acc.warnings.push('Already at max 6 choices');
      }
      if (s.orangeRemaining > 0 && s.orangeRemaining <= 2) {
        acc.addNormal('Expiring Orange Choice Duration Refresh', w.deltaTiny);
      }
      if (rem === 1) {
        acc.addOverride('Wasted Choice Expansion on Final Challenge', -35.0);
        acc.warnings.push('Wasted on Last Challenge (Rem=1)');
      }
      break;
    }
    case 'RAINBOW': {
      if (tier >= 2) { acc.addNormal('Extended Vibrant Beacon Duration', w.deltaStrong); acc.tags.push('LONG VIBRANT BUFF'); }
      if (c >= 10 && c + s.rainbowRemaining < 100) { acc.addNormal('Full Run Vibrant Beacon Coverage', w.deltaMedium); acc.tags.push('EXTENDS RAINBOW'); }
      if ((s.activeTrial && s.activeTrial.id === 'DYING_LIGHT') || hasTrialDone(s, 'DYING_LIGHT')) {
        acc.addNormal('Dying Light Bonus End Reward Sacrifice', w.deltaExtreme);
        acc.tags.push('DYING LIGHT +1 SAC');
      }
      if (rem === 1) {
        acc.addOverride('Wasted Rainbow Buff on Final Challenge', -35.0);
        acc.warnings.push('Wasted on Last Challenge (Rem=1)');
      }
      break;
    }
    case 'GRAY': {
      if (tier >= 2) {
        acc.addNormal('Maximum Five-Choice Mission Selection', w.deltaMedium);
        if ((s.completedMissions || []).length < maxMissionSlots(s) && hasMission(s, 'BELEZA_PURA')) {
          acc.addNormal('Beleza Pura Mission Unlock Acceleration', w.deltaLight);
        }
        acc.tags.push('MAX-TIER MISSION (1/5)');
      }
      const gSkips = Math.max(0, s.greySkipCount || 0);
      if (gSkips >= 10) { acc.addNormal('Critical Gray Phase-Out Prevention', w.deltaExtreme); acc.warnings.push('Gray phase-out risk (' + gSkips + ' skips)'); }
      else if (gSkips >= 8) { acc.addNormal('High Gray Skip Counter Rescue', w.deltaStrong); acc.tags.push('GRAY SKIPS ' + gSkips + '/10'); }
      else if (gSkips >= 6) { acc.addNormal('Moderate Gray Skip Protection', w.deltaMedium); acc.tags.push('GRAY SKIPS ' + gSkips + '/10'); }
      if (c > 55) acc.addNormal('Late Run Mission Slot Priority', w.deltaLight);
      break;
    }
    case 'DARK_GRAY': {
      const del = deletableMissions(s, w);
      const forcedBad = computeDarkGrayForcedBadDeleteProb(s, tier, del);
      if (del.size > 0) {
        const mCnt = (s.completedMissions || []).length;
        const full = mCnt >= maxMissionSlots(s);
        const dgBonus = full ? Math.max(w.deltaStrong, w.darkGrayCycleSynergyBonus) : w.deltaMedium;
        if (forcedBad > 0) {
          const k = Math.min(mCnt, Math.max(2, Math.min(5, tier + 2)));
          acc.warnings.push('Risky 1/' + k + ' del (' + Math.round(forcedBad * 100) + '% miss safe)');
        }
        acc.addNormal(del.has('REQUIEM') ? 'Remove Expired Requiem Slot' : 'Safe Mission Slot Cycle Synergy', dgBonus);
        acc.tags.push(del.has('REQUIEM') ? 'DELETE EXPIRED REQUIEM' : 'DARK GREY CYCLE +' + Math.round(dgBonus));
      }
      if (isProtectedDeleteTarget('KINGS_COURT', s, w)) acc.warnings.push("King's Court locked until 3rd Crimson");
      if (isProtectedDeleteTarget('REQUIEM', s, w)) acc.warnings.push('Requiem active — keep!');
      break;
    }
    case 'CRIMSON': {
      if (choices <= 4) acc.addNormal('Low Choice Count Crimson Priority', w.deltaStrong);
      if (tier >= 2 && rem >= w.crimsonMaxMinRemaining) {
        acc.addNormal('Maximum Tier Crimson Four-Choice Trial', Math.max(w.deltaStrong, w.crimsonMaxTierBonus));
        acc.tags.push('MAX CRIMSON (1/4)');
      } else if (tier >= 2) {
        acc.addNormal('Maximum Tier Crimson Trial Upgrade', w.deltaMedium);
        acc.tags.push('MAX TIER TRIAL');
      }
      const cSkips = Math.max(0, s.crimsonSkipCount || 0);
      if (cSkips >= 6) { acc.addNormal('Critical Crimson Skip Recovery', w.deltaStrong); acc.warnings.push('Crimson skipped ' + cSkips + 'x'); }
      else if (cSkips > 3) { acc.addNormal('Elevated Crimson Skip Priority', w.deltaMedium); acc.tags.push('CRIMSON SKIPS ' + cSkips); }
      if (c >= 60) { acc.addNormal('Crimson Window Closing Before C70', w.deltaStrong); acc.tags.push('WINDOW CLOSING C65-70'); }
      if (hasMission(s, 'KINGS_COURT')) acc.tags.push("KING'S COURT +1 USE");
      break;
    }
  }
  return acc.build(w);
}

export function evaluateMissionSynergy(missionId, s, wCfg) {
  const w = wCfg || DEFAULT_WEIGHTS;
  const m = computeDerivedMetrics(s);
  const acc = createAccumulator();
  const c = Math.max(0, s.challengesCompleted || 0);
  const rem = Math.max(0, s.remainingChallenges || 0);
  const choices = effectiveChoices(s);
  const manyCurses = s.totalCurses >= 18;
  const manyBoons = s.boons.length >= 6 || m.totalBoonPotencyPct >= 1200;
  const isFlying = s.goal === 'FLYING_CHEST';
  const hasSacRit = hasMission(s, 'SACRIFICIAL_RITUAL');
  const hasAllIn = hasTrialDone(s, 'ALL_IN') || (s.activeTrial && s.activeTrial.id === 'ALL_IN');
  const chronoActive = Boolean(s.activeTrial && s.activeTrial.id === 'CHRONOTRIGGER');
  const chronoDone = hasTrialDone(s, 'CHRONOTRIGGER');
  const hasChrono = chronoActive || chronoDone;
  const hasDyingLight = hasTrialDone(s, 'DYING_LIGHT') || (s.activeTrial && s.activeTrial.id === 'DYING_LIGHT');
  const hasLightsOut = hasTrialDone(s, 'LIGHTS_OUT') || (s.activeTrial && s.activeTrial.id === 'LIGHTS_OUT');
  const hasSideHustle = hasTrialDone(s, 'SIDE_HUSTLE') || (s.activeTrial && s.activeTrial.id === 'SIDE_HUSTLE');
  const hasHubris = s.activeTrial && s.activeTrial.id === 'HUBRIS';
  const tokensUsed = Math.max(0, s.tokensUsed || 0);
  const effSac = metricsEffSac(s, m);
  const shinyHunt = Boolean(s.shinyHunt);

  switch (missionId) {
    case 'PORPHYROPHOBIA':
      if (hasMission(s, 'ROUTE_INDIGO')) acc.addNormal('Porphy + Route Indigo Synergy', w.deltaMedium);
      if (hasAnyCurseClear(s)) { acc.addNormal('Curse Cleanse Mitigation Support', w.deltaMedium); acc.tags.push('PORPHY SAFE ENGINE'); }
      if (hasMission(s, 'EXORCIST')) acc.addNormal('Exorcist Violet Cleanse Bonus', w.deltaLight);
      if (hasMission(s, 'EQUILIBRIUM')) { acc.addNormal('Combo: Porphy + Equilibrium', w.deltaStrong); acc.tags.push('COMBO: PORPHY + EQUI'); }
      if (hasMission(s, 'OPAL_OFFERING')) acc.addNormal('Competing Focus with Opal Offering', -w.deltaMedium);
      break;
    case 'EQUILIBRIUM':
      if (hasMission(s, 'PORPHYROPHOBIA')) { acc.addNormal('Combo: Porphy + Equilibrium', w.deltaStrong); acc.tags.push('COMBO: PORPHY + EQUI'); }
      if (hasMission(s, 'ROUTE_INDIGO')) acc.addNormal('Route Indigo Blue Potency Synergy', w.deltaLight);
      if (s.activeTrial && s.activeTrial.id === 'DYING_LIGHT') acc.addNormal('Accelerates Dying Light Potency', w.deltaMedium);
      break;
    case 'INNER_PEACE':
      if (hasMission(s, 'PORPHYROPHOBIA')) { acc.addNormal('Combo: Porphy + Inner Peace Cleanse', 18.0); acc.tags.push('COMBO: PORPHY + CLEANSE'); }
      if (hasMission(s, 'ROUTE_INDIGO')) acc.addNormal('Protects Route Indigo Curse Scaling', w.deltaStrong);
      if (manyCurses) acc.addNormal('High Curse Count Relief', w.deltaMedium);
      if (hasAllIn || hasLightsOut) { acc.addNormal('All In / Lights Out Radiant Synergy', w.deltaMedium); acc.tags.push('SYNERGY: TRIAL CURSE'); }
      break;
    case 'EXORCIST':
      if (hasMission(s, 'PORPHYROPHOBIA')) { acc.addNormal('Combo: Porphy + Exorcist Cleanse', w.deltaStrong); acc.tags.push('COMBO: PORPHY + EXORCIST'); }
      if (hasMission(s, 'ROUTE_INDIGO')) acc.addNormal('Route Indigo Curse Cleanse Synergy', w.deltaStrong);
      if (hasMission(s, 'TRAINING_ARC')) { acc.addNormal('Combo: Training Arc + Exorcist Violet Loop', 22.0); acc.tags.push('COMBO: VIOLET LOOP'); }
      if (manyCurses) acc.addNormal('High Curse Cleanse Demand', w.deltaMedium);
      break;
    case 'BALANCING_ACT':
      acc.addNormal('Steady Curse Cleanse Protection', w.deltaMedium);
      if (hasMission(s, 'PORPHYROPHOBIA')) { acc.addNormal('Combo: Porphy + Balancing Act Cleanse', 20.0); acc.tags.push('COMBO: PORPHY + CLEANSE'); }
      else if (manyCurses) acc.addNormal('High Curse Mitigation', w.deltaLight);
      break;
    case 'RADIANT_HUNTER':
      if (rem + m.headroomCap >= 30) acc.addNormal('Sufficient Runway Pull Scaling', w.deltaMedium);
      if (manyCurses || (s.curseBuckets.RAD_CHANCE || 0) >= 4) acc.addNormal('Radiant Chance Pull & Cleanse Support', w.deltaLight);
      if (hasLightsOut) { acc.addNormal('Lights Out Radiant Mob Synergy', w.deltaMedium); acc.tags.push('LIGHTS OUT + RAD HUNT'); }
      break;
    case 'ORPHIONS_GRACE': {
      const potBonus = (m.totalBoonPotencyPct / 400.0) * 2.5;
      if (s.boons.length > 0 || potBonus > 0) {
        acc.addNormal('Active Boon Potency Scaling', Math.min(w.deltaModerateStrong, Math.max(w.deltaLight, potBonus)));
        acc.tags.push('BOON POTENCY SCALE');
      }
      if (hasMission(s, 'OPAL_OFFERING')) {
        acc.addNormal("Combo: Opal + Orphion's Grace (+50% Fuel)", 24.0);
        acc.tags.push('COMBO: OPAL POTENCY');
      }
      if (manyCurses) acc.addNormal('High Curse Survival Support', w.deltaLight);
      break;
    }
    case 'BELEZA_PURA':
      if (hasMission(s, 'OPAL_OFFERING')) { acc.addNormal('Combo: Opal + Beleza Pura', 16.0); acc.tags.push('COMBO: OPAL SUPPORT'); }
      if (hasMission(s, 'PORPHYROPHOBIA')) acc.addNormal('Porphy Aqua Tier Synergy', w.deltaMedium);
      if (choices >= 5) acc.addNormal('High Choice Aqua Offer Frequency', w.deltaMedium);
      break;
    case 'SACRIFICIAL_RITUAL':
      if (m.headroomCap === 0) {
        acc.addNormal('Challenge Cap Reached Pull Drain Risk', -w.deltaStrong);
        acc.warnings.push('Cap reached — wasted slot');
      } else {
        if (m.headroomCap <= 12) acc.addNormal('Nearly at Challenge Cap Limited Upside', -w.deltaMedium);
        if (!isFlying) { acc.addNormal('Long Run Extension & Dark Gray Exit', w.sacrificialRitualNonChestBonus); acc.tags.push('RUNWAY ENGINE'); }
        if (hasMission(s, 'OPAL_OFFERING')) { acc.addNormal('Combo: Opal + Sacrificial Ritual Runway', 14.0); acc.tags.push('COMBO: OPAL SUPPORT'); }
        if (hasChrono && s.timerSec >= 360) {
          const scB = s.timerSec >= w.sacrificialChronoMinTimerSec ? w.sacrificialChronoSynergyBonus : Math.round(w.sacrificialChronoSynergyBonus * 0.35);
          acc.addNormal('Combo: Sacrificial Ritual + Chronotrigger', scB);
          acc.tags.push('COMBO: SACRIT + CHRONO');
        }
      }
      break;
    case 'CLEANSING_GREED':
      if (hasMission(s, 'INTEREST_SCHEME')) acc.addNormal('Interest Scheme Chest Scaling', w.deltaTiny);
      if (manyCurses) acc.addNormal('High Curse Cleanse Need', w.deltaLight);
      if (isFlying) acc.addNormal('Flying Chest Goal Synergy', w.deltaLight);
      if (hasMission(s, 'MATERIALISM')) { acc.addNormal('Combo: Cleansing Greed + Materialism', w.deltaMedium); acc.tags.push('COMBO: GREED + MAT'); }
      if (hasMission(s, 'HOARDER')) { acc.addNormal('Combo: Cleansing Greed + Hoarder', w.deltaMedium); acc.tags.push('COMBO: GREED + HOARDER'); }
      if (!isFlying && !hasMission(s, 'MATERIALISM') && !hasMission(s, 'HOARDER')) {
        acc.addNormal('Missing Flying Chest Support', -w.deltaLight);
        acc.warnings.push('Needs Materialism / Hoarder / Chest goal');
      }
      break;
    case 'MATERIALISM':
      if (isFlying) acc.addNormal('Flying Chest Goal Synergy', w.deltaLight);
      if (hasMission(s, 'CLEANSING_GREED')) {
        acc.addNormal('Combo: Materialism + Cleansing Greed', w.deltaMedium + (manyCurses ? w.deltaModerateStrong : 0));
        acc.tags.push('COMBO: MAT + GREED');
      } else if (hasMission(s, 'JESTERS_TRICK')) {
        acc.addNormal("Combo: Materialism + Jester's Trick (~0.8P/ch)", w.deltaMedium);
        acc.tags.push('COMBO: MAT + JESTER');
      } else if (!isFlying && !hasSideHustle) {
        acc.addNormal('Low EV Without Cleansing Greed / Jester', -w.deltaLight);
      }
      break;
    case 'HOARDER':
      if (isFlying) acc.addNormal('Flying Chest Goal Synergy', w.deltaMedium);
      if (hasMission(s, 'CLEANSING_GREED')) {
        acc.addNormal('Combo: Hoarder + Cleansing Greed', w.deltaMedium + (manyCurses ? w.deltaModerateStrong : 0));
        acc.tags.push('COMBO: HOARDER + GREED');
      } else if (!isFlying) {
        acc.addNormal('Weak Outside Flying Chest Engine', -w.deltaMedium);
      }
      break;
    case 'JESTERS_TRICK':
      if (isFlying) acc.addNormal('Flying Chest Goal Synergy', w.deltaLight);
      if (hasMission(s, 'INTEREST_SCHEME')) {
        acc.addNormal("Combo: Interest Scheme + Jester's Trick", 22.0);
        acc.tags.push("COMBO: JESTER'S SCHEME");
      } else if (hasMission(s, 'MATERIALISM')) {
        acc.addNormal("Combo: Materialism + Jester's Trick", 16.0);
        acc.tags.push('COMBO: MAT + JESTER');
      }
      break;
    case 'INTEREST_SCHEME':
      if (hasMission(s, 'CLEANSING_GREED')) acc.addNormal('Interest + Cleansing Greed Synergy', manyCurses ? w.deltaLight : w.deltaTiny);
      if (isFlying) acc.addNormal('Flying Chest Goal Synergy', w.deltaLight);
      if (hasMission(s, 'JESTERS_TRICK')) {
        acc.addNormal("Combo: Jester's Trick + Interest Scheme", 22.0);
        acc.tags.push("COMBO: JESTER'S SCHEME");
      }
      break;
    case 'OPAL_OFFERING':
      if (manyBoons) { acc.addNormal('Large Boon Fuel Pool', w.deltaStrong); acc.tags.push('OPAL BOON FUEL'); }
      if (hasMission(s, 'ORPHIONS_GRACE')) { acc.addNormal("Combo: Orphion's Grace + Opal Offering", 20.0); acc.tags.push('COMBO: OPAL POTENCY'); }
      if (hasMission(s, 'BELEZA_PURA')) { acc.addNormal('Combo: Beleza Pura + Opal Offering', 14.0); acc.tags.push('COMBO: OPAL SUPPORT'); }
      if (hasMission(s, 'ROUTE_INDIGO')) { acc.addNormal('Conflict: Route Indigo', -w.deltaExtreme); acc.warnings.push('AVOID: Conflicts with Indigo'); }
      if (hasMission(s, 'OSTINATO')) { acc.addNormal('Conflict: Ostinato', -w.deltaStrong); acc.warnings.push('AVOID: Ostinato cuts Opal pulls'); }
      if (hasMission(s, 'PORPHYROPHOBIA')) acc.addNormal('Competing Beacon Focus with Porphy', -w.deltaMedium);
      if (s.activeTrial && s.activeTrial.id === 'DYING_LIGHT') acc.addNormal('Conflict with Active Dying Light', -w.deltaStrong);
      break;
    case 'ROUTE_INDIGO':
      if (hasMission(s, 'OPAL_OFFERING')) { acc.addNormal('Conflict: Opal Offering', -w.deltaExtreme); acc.warnings.push('AVOID: Destroys Opal Boons'); }
      else {
        if (hasAnyCurseClear(s)) acc.addNormal('Curse Cleanse Safety Foundation', w.deltaStrong);
        else if (s.boons.length < w.routeIndigoMinCombatBoons) {
          acc.addNormal('Low Curse Safety Penalty', w.routeIndigoUnsafePenalty);
          acc.warnings.push('Unsafe obscured Blue/Purple without cleanse');
        }
        if (hasMission(s, 'PORPHYROPHOBIA')) acc.addNormal('Route Indigo + Porphy Synergy', w.deltaMedium);
        if (hasMission(s, 'EQUILIBRIUM')) acc.addNormal('Route Indigo + Equilibrium Synergy', w.deltaLight);
        if (s.activeTrial && s.activeTrial.id === 'ADRENALINE_JUNKIE') acc.addNormal('Adrenaline Junkie Obscured Penalty', w.adrenalineJunkieObscuredPenalty);
      }
      break;
    case 'OSTINATO':
      if (hasMission(s, 'OPAL_OFFERING')) { acc.addNormal('Conflict: Opal Offering', -w.deltaStrong); acc.warnings.push('Anti-synergy with Opal'); }
      if (hasMission(s, 'EQUILIBRIUM')) acc.addNormal('Equilibrium Potency Stacking', w.deltaLight);
      if (hasDyingLight) { acc.addNormal('Anti-Synergy with Dying Light', -w.deltaExtreme); acc.warnings.push('ANTI-SYNERGY: Dying Light'); }
      break;
    case 'TRAINING_ARC':
      if (isFrumaCamp(s.camp)) { acc.addNormal('Fruma +300s Time Fuel', w.deltaMedium); acc.tags.push('FRUMA +300S FUEL'); }
      if (hasMission(s, 'EXORCIST')) { acc.addNormal('Combo: Training Arc + Exorcist Violet Loop', 22.0); acc.tags.push('COMBO: VIOLET LOOP'); }
      if (c >= 80) acc.addNormal('Late Run Diminishing Horizon', -Math.min(w.deltaMedium, (c - 78) * 1.2));
      break;
    case 'BACKUP_BEAT':
      if (c <= 25) acc.addNormal('Early Run Long Time Fuel Horizon', w.deltaLight);
      else if (c > 55) acc.addNormal('Late Run Reduced Time Horizon', -Math.min(w.deltaMedium, (c - 55) * 0.4));
      if (isFrumaCamp(s.camp)) acc.addNormal('Fruma Camp High Time Fuel', w.deltaMedium);
      else if (s.camp === 'SILENT_EXPANSE') acc.addNormal('Silent Expanse Time Fuel', w.deltaTiny);
      if (hasChrono) acc.addNormal('Chronotrigger Green Reroll Synergy', w.chronoBackupBeatBonus);
      break;
    case 'STASIS':
      if (s.redRemaining >= 4) acc.addNormal('Red Beacon Timer Preservation', w.deltaLight);
      if (hasChrono) acc.addNormal('Protects Timer During Chronotrigger', w.chronoStasisBonus);
      break;
    case 'CHRONOKINESIS': {
      // v4.7: FORBIDDEN ONLY while Chronotrigger is ACTIVE (in progress); ALLOWED & synergized once Chronotrigger is COMPLETED!
      const chronoRunwayOk = hasSacRit || (rem + m.headroomCap) > 40;
      if (chronoActive) {
        acc.addNormal('FORBIDDEN: Chronotrigger In Progress (Timer Frozen)', -w.deltaExtreme);
        acc.warnings.push('CẤM: Đang làm Chronotrigger (chưa xong) — rút cạn Timer!');
      } else {
        if (chronoDone && chronoRunwayOk && (s.timerSec === 0 || s.timerSec >= 600)) {
          acc.addNormal('Combo: Chronotrigger (Done) + Chronokinesis', 20.0);
          acc.tags.push('CHRONO DONE + CHRONOKINESIS');
        }
        if (isHighChestCamp(s.camp) && s.timerSec >= 600 && c <= 50) acc.addNormal('High Chest Camp Synergy', w.deltaMedium);
        else if (s.timerSec >= 480) acc.addNormal('Steady Non-Flying Chest Pull Engine', w.deltaLight);
        if (s.timerSec > 0 && s.timerSec < 360) {
          acc.addNormal('Timer Drain Risk on Low Timer', -w.deltaStrong);
          acc.warnings.push('Timer < 6m — Chronokinesis rút giờ nguy hiểm');
        }
      }
      break;
    }
    case 'TEMPORAL_SPUR':
      if (isSideHustleActive(s)) {
        acc.addNormal('Disabled While Side Hustle Is Active', -w.deltaMedium);
        acc.warnings.push('Tạm bị vô hiệu hóa khi Side Hustle đang active');
      }
      if ((s.timerSec > 0 && s.timerSec < 600) || !isFrumaCamp(s.camp)) {
        acc.addNormal('Heavy -120s Drain Outside Fruma / Low Timer', -w.deltaStrong);
        acc.warnings.push('Heavy -120s timer drain');
      }
      if (hasChrono) acc.addNormal('Drains Timer During Chronotrigger', -w.deltaMedium);
      break;
    case 'THRILL_SEEKER':
      if (s.redRemaining >= 10) {
        acc.addNormal('Long Red Challenge Runway Synergy', w.deltaMedium);
        acc.tags.push('RED PULL ENGINE');
      } else if (s.redRemaining >= 6 && s.timerSec >= 600 && c >= 18) {
        acc.addNormal('Safe Timer Red Challenge Pull Engine', w.thrillSeekerSafeTimerBonus + (rem > 0 && rem <= 6 ? 8.0 : 0.0));
        acc.tags.push('SAFE TIMER RED ENGINE');
      }
      if (hasMission(s, 'KNIFE_EDGE') && !hasSacRit) {
        acc.addNormal('Combo: Knife Edge + Thrill Seeker', w.deltaMedium);
        acc.tags.push('COMBO: KNIFE + THRILL');
      }
      if (hasChrono || (s.timerSec > 0 && s.timerSec < 360)) {
        acc.addNormal('Chronotrigger or Low Timer Anti-Synergy', -w.deltaMedium);
        acc.warnings.push('Chronotrigger / low timer breaks Thrill Seeker');
      }
      break;
    case 'KNIFE_EDGE':
      if (!hasSacRit && rem > 0 && rem <= 6) {
        acc.addNormal('Low Remaining Challenges Pull Amplification', w.deltaMedium);
        acc.tags.push('LOW REM PULL BOOST');
      } else if (hasSacRit || rem >= 10) {
        acc.addNormal(hasSacRit ? 'Anti-Synergy with Sacrificial Ritual' : 'High Remaining Challenges Delay Penalty', -w.deltaStrong);
        acc.warnings.push(hasSacRit ? 'ANTI-SYNERGY vs Sacrificial Ritual' : 'Rem >= 10 lowers Knife Edge value');
      }
      if (hasMission(s, 'THRILL_SEEKER') && !hasSacRit) {
        acc.addNormal('Combo: Thrill Seeker + Knife Edge', w.deltaMedium);
        acc.tags.push('COMBO: KNIFE + THRILL');
      }
      break;
    case 'GOURMAND':
      if (s.beaconRerolls >= 2) acc.addNormal('Healthy Reroll Economy', w.deltaLight);
      if (choices >= 6) { acc.addNormal('Already at Six Choices Cap', -w.deltaExtreme); acc.warnings.push('Already at 6 choices'); }
      else if (choices === 5) acc.addNormal('Limited Upside at 5 Choices', -w.deltaMedium);
      if (hasMission(s, 'OPTIMISM')) { acc.addNormal('Gourmand + Optimism Reroll Combo', w.deltaLight); acc.tags.push('COMBO: OPT + GOURM'); }
      break;
    case 'OPTIMISM':
      if (hasMission(s, 'GOURMAND')) { acc.addNormal('Optimism + Gourmand Choice Synergy', w.deltaLight); acc.tags.push('COMBO: OPT + GOURM'); }
      if (choices <= 4) acc.addNormal('Extra Choice Coverage Needed', w.deltaMedium);
      if (hasMission(s, 'BACKUP_BEAT') || hasDyingLight) acc.addNormal('Reroll Fuel Synergy', w.deltaLight);
      break;
    case 'BRASS_TACKS':
      if (hasMission(s, 'PORPHYROPHOBIA') || hasMission(s, 'ROUTE_INDIGO')) { acc.addNormal('Combo: Porphy/Indigo + Brass Tacks Cleanse', 22.0); acc.tags.push('COMBO: CURSE + BRASS'); }
      else if (manyCurses) acc.addNormal('High Curse Cleanse via Orange', w.deltaMedium);
      if (choices >= 5) acc.addNormal('High Choice Multiplier (10-12 cleanse)', w.deltaMedium);
      if (hasMission(s, 'GOURMAND')) acc.addNormal('Gourmand Synergy', w.deltaLight);
      break;
    case 'HIGH_SPIRITS':
      if (c <= 15 && s.rainbowRemaining === 0) acc.addNormal('Early Vibrant Frequency Bonus', w.deltaMedium);
      if (s.rainbowRemaining > 0) {
        const fullCover = c + s.rainbowRemaining >= 95;
        acc.addNormal('Rainbow Already Provides Vibrant', fullCover ? -w.deltaExtreme : -w.deltaStrong);
        acc.warnings.push('Rainbow already covers Vibrant');
      }
      if (c > w.highSpiritsLateDecayStartChal) acc.addNormal('Late Run Diminishing Vibrant Value', -Math.min(w.deltaMedium, (c - 30) * 0.4));
      break;
    case 'REQUIEM':
      if (m.radPower >= 14) { acc.addNormal('Critical Radiant Power Survival Shield', w.deltaExtreme); acc.tags.push('EMERGENCY SHIELD'); }
      else if (m.radPower >= 8) { acc.addNormal('High Radiant Power Survival Shield', w.deltaStrong); acc.tags.push('RAD SHIELD'); }
      else if (hasMission(s, 'PORPHYROPHOBIA') || manyCurses) acc.addNormal('Shields Curse-Heavy Engine', 16.0);
      if (hasAllIn || hasHubris) acc.addNormal('All In / Hubris Survival Insurance', w.deltaMedium);
      break;
    case 'KINGS_COURT':
      if (c >= 68) { acc.addNormal('Crimson Window Nearly Closed', -w.deltaExtreme); acc.warnings.push('Crimson window closed (C>=68)'); }
      else if (c <= 55) { acc.addNormal('Unlocks 3rd Crimson Trial Slot', w.deltaMedium); acc.tags.push('+1 CRIMSON TRIAL'); }
      break;
    case 'COMPLETE_CHAOS':
      if (hasChrono && !hasSacRit && rem < 40) acc.addNormal('Random Green Consumes Chrono Timer', -w.deltaMedium);
      else acc.addNormal('Free Random Beacon Tempo Utility', w.deltaLight);
      break;
    case 'HIGH_ROLLER':
      if (s.goal === 'CASHOUT') { acc.addNormal('Cashout Goal Reroll Stacking', w.deltaLight); acc.tags.push('CASHOUT +1 RR'); }
      if (m.effRerolls <= 1) { acc.addNormal('High Marginal Value (+1 RR from low RR)', w.deltaMedium); acc.tags.push('DARK GRAY KEEP +1 RR'); }
      else if (m.effRerolls >= 6) acc.addNormal('Diminishing Marginal +1 RR (High RR)', -w.deltaTiny);
      break;
    case 'REDEMPTION':
      if (hasAllIn) {
        acc.addNormal('All In Converts Redemption -> +3 End Rerolls', w.deltaStrong);
        acc.tags.push('ALL IN: +3 END RR');
      } else if (s.goal === 'SACRIFICE_STACK') {
        acc.addNormal('Sacrifice Stack Goal Synergy', w.deltaStrong);
        acc.tags.push('SACRIFICE STACK');
      } else if (shinyHunt && effSac < 4) {
        const shBonus = effSac === 0 ? 28.0 : (effSac === 1 ? 22.0 : (effSac === 2 ? 16.0 : 10.0));
        acc.addNormal('Shiny Hunt Stop-Loss Insurance (S=' + effSac + '->' + (effSac + 1) + ')', shBonus);
        acc.tags.push('SHINY INSURANCE S=' + effSac + '->' + (effSac + 1));
      } else if (effSac === 0) {
        const insBonus = w.deltaModerateStrong + (tokensUsed > 0 ? tokensUsed * 4.0 : 0.0);
        acc.addNormal('First Sacrifice Insurance (50% Stop-Loss' + (tokensUsed > 0 ? ', protects ' + tokensUsed + ' Token' : '') + ')', insBonus);
        acc.tags.push('INSURANCE S=0->1 (50%)');
      } else if (effSac === 1) {
        acc.addNormal('Second Sacrifice Upgrade (50%->66.7%)', w.deltaLight);
        acc.tags.push('INSURANCE S=1->2');
      } else if (effSac >= 3) {
        acc.addNormal('Sacrifice Saturated (75%+ Retained)', -w.deltaLight);
      }
      break;
  }
  return acc.build(w);
}

function metricsEffSac(s, m) {
  return m ? m.effSac : (hasTrialDone(s, 'ALL_IN') ? 0 : (s.endSacrifices || 0));
}

export function evaluateTrialSynergy(trialId, s, wCfg) {
  const w = wCfg || DEFAULT_WEIGHTS;
  const m = computeDerivedMetrics(s);
  const acc = createAccumulator();
  const c = Math.max(0, s.challengesCompleted || 0);
  const rem = Math.max(0, s.remainingChallenges || 0);
  const choices = effectiveChoices(s);
  const manyCurses = s.totalCurses >= 18;
  const hasSacRit = hasMission(s, 'SACRIFICIAL_RITUAL');
  const hasAllIn = hasTrialDone(s, 'ALL_IN') || (s.activeTrial && s.activeTrial.id === 'ALL_IN');
  const hasLightsOutDone = hasTrialDone(s, 'LIGHTS_OUT');
  const hasTreasuryDone = hasTrialDone(s, 'TREASURY_BILL');
  const tokensUsed = Math.max(0, s.tokensUsed || 0);
  const effSac = metricsEffSac(s, m);
  const shinyHunt = Boolean(s.shinyHunt);

  switch (trialId) {
    case 'ALL_IN':
      if (s.goal === 'SACRIFICE_STACK') {
        acc.addNormal('Destroys Sacrifice Stack Goal', -w.deltaExtreme);
        acc.warnings.push('DESTROYS Sacrifice stacking!');
      } else if (shinyHunt) {
        acc.addNormal('Shiny Hunt Prefers Retaining Sacrifice Bank', -w.deltaMedium);
        acc.warnings.push('Săn Shiny cần giữ Sacrifice (All In xóa hết Bank)');
      } else {
        const hasSacFuel = s.endSacrifices >= 1 || hasMission(s, 'REDEMPTION') ||
          hasTrialDone(s, 'DYING_LIGHT') || hasTrialDone(s, 'HUBRIS') ||
          hasTrialDone(s, 'WARMTH_DEVOURER') || hasTrialDone(s, 'ULTIMATE_SACRIFICE');
        if (hasSacFuel) {
          acc.addNormal('Sacrifice -> x3 End Reroll Engine', s.goal === 'CASHOUT' ? w.deltaStrong : w.deltaModerateStrong);
          acc.tags.push('COMBO: X3 REROLL ENGINE');
        }
        if (hasTrialDone(s, 'DYING_LIGHT')) acc.addNormal('Dying Light Sacrifice Fuel Synergy', w.deltaMedium);
        if (s.totalCurses >= 30 && !hasMission(s, 'INNER_PEACE') && s.requiemRemainingSec <= 0) {
          acc.addNormal('Double Curse Gain Risk', -w.deltaMedium);
          acc.warnings.push('2x curse gain risky without Inner Peace / Requiem');
        }
      }
      break;
    case 'WARMTH_DEVOURER':
      if (hasSacRit) { acc.addNormal('Combo: Sacrificial Ritual + Warmth Devourer', w.deltaStrong); acc.tags.push('COMBO: SACRIT + WARMTH'); }
      else if (rem <= 10) { acc.addNormal('Low Rem Without Sacrificial Ritual', -w.deltaStrong); acc.warnings.push('Bleeds -3 chals/turn!'); }
      if (!hasAllIn && shinyHunt && effSac < 4) {
        acc.addNormal('Shiny Hunt +1 Sac & +1 RR Insurance', 20.0);
        acc.tags.push('SHINY +1 SAC & +1 RR');
      } else if (!hasAllIn && effSac === 0) {
        acc.addNormal('First Sacrifice Insurance + 1 RR', w.deltaMedium + (tokensUsed > 0 ? tokensUsed * 3.0 : 0.0));
        acc.tags.push('INSURANCE +1 SAC & +1 RR');
      } else if (hasAllIn) {
        acc.addNormal('All In Bonus (+4 Effective End RR)', w.deltaMedium);
      }
      break;
    case 'CHRONOTRIGGER':
      if (hasSacRit && s.timerSec >= 360) {
        acc.addNormal('Combo: Sacrificial Ritual + Chronotrigger', s.timerSec >= w.sacrificialChronoMinTimerSec ? w.deltaStrong : Math.round(w.deltaStrong * 0.35));
        acc.tags.push('COMBO: SACRIT + CHRONO');
      } else if (!hasSacRit && rem < w.chronoNoSacLowRemThreshold) {
        acc.addNormal('Missing SacRit & Low Rem', w.chronoNoSacLowRemPenalty);
        acc.warnings.push('No SacRit runway');
      }
      if (s.currentPulls >= 120) acc.addNormal('High Base Pulls Compounding', Math.min(w.deltaModerateStrong, w.deltaMedium * (s.currentPulls / 180)));
      if (s.timerSec >= 720) acc.addNormal('Safe 12m Timer Buffer', w.deltaMedium);
      else if (s.timerSec > 0 && s.timerSec < 540) { acc.addNormal('Timer < 9m Unsafe for Freeze', -w.deltaStrong); acc.warnings.push('Timer < 9m unsafe'); }
      if (s.redRemaining > 12) acc.addNormal('High Remaining Red No-Time Chals', -w.deltaMedium);
      if (c > 82) acc.addNormal('Late Challenge Count Limits Compounding', -w.deltaStrong);
      if (hasMission(s, 'STASIS')) acc.addNormal('Stasis Timer Freeze Synergy', w.chronoStasisBonus);
      if (hasMission(s, 'BACKUP_BEAT')) acc.addNormal('Backup Beat Green Reroll Synergy', w.chronoBackupBeatBonus);
      if (hasMission(s, 'THRILL_SEEKER')) acc.addNormal('Thrill Seeker Anti-Synergy', w.chronoThrillSeekerPenalty);
      if (hasMission(s, 'TEMPORAL_SPUR')) acc.addNormal('Temporal Spur Drains Timer During Freeze', w.chronoTimerDrainPenalty);
      if (hasMission(s, 'CHRONOKINESIS') && s.timerSec < 720) {
        acc.addNormal('Chronokinesis Drains Timer During 12-Chal Freeze', w.chronoTimerDrainPenalty);
        acc.warnings.push('Đang có Chronokinesis — cần Timer >= 12p để chịu đóng băng');
      }
      break;
    case 'TREASURY_BILL':
      if (hasLightsOutDone) { acc.addNormal('Combo: Lights Out + Treasury Bill (+60% Pulls)', w.deltaStrong); acc.tags.push('COMBO: LO + TB'); }
      if (s.currentPulls >= 250) acc.addNormal('Huge +60% Pull Multiplier', w.deltaStrong);
      else if (s.currentPulls >= 120) acc.addNormal('Solid +60% Pull Multiplier', w.deltaMedium);
      else if (s.currentPulls < 60) acc.addNormal('Low Base Pulls', -w.deltaMedium);
      if (rem < 6) acc.addNormal('Too Few Challenges Left', -w.deltaStrong);
      if (tokensUsed > 0) acc.addNormal('Token Multiplier Boosts +60% Pulls', tokensUsed * 4.0);
      break;
    case 'LIGHTS_OUT': {
      const radTot = (s.curseBuckets.RAD_POWER || 0) + (s.curseBuckets.RAD_CHANCE || 0);
      if (radTot >= 10) { acc.addNormal('High Radiant Curse Cashout (+' + (radTot * 3) + 'P)', w.deltaStrong); acc.tags.push('HIGH RAD PULLS'); }
      if (hasMission(s, 'INNER_PEACE')) { acc.addNormal('Combo: Inner Peace + Lights Out', w.deltaStrong); acc.tags.push('COMBO: INNER + LO'); }
      if (hasMission(s, 'RADIANT_HUNTER')) { acc.addNormal('Radiant Hunter Synergy', w.deltaLight); acc.tags.push('RAD HUNT + LO'); }
      if (hasTreasuryDone) { acc.addNormal('Combo: Treasury Bill + Lights Out', 22.0); acc.tags.push('COMBO: TB + LO'); }
      if (tokensUsed > 0) acc.addNormal('Token Multiplier Boosts Radiant Pulls', tokensUsed * 3.0);
      break;
    }
    case 'HUBRIS':
      if (s.boons.length >= 5 || hasAnyCurseClear(s)) acc.addNormal('Safe Combat Foundation', w.deltaMedium);
      if (s.requiemRemainingSec >= 300) { acc.addNormal('Active Requiem Shield', w.deltaMedium); acc.tags.push('REQUIEM SHIELD'); }
      if (manyCurses) acc.addNormal('High Curse Death Risk', -w.deltaLight);
      if (!hasAllIn && shinyHunt && effSac < 4) {
        acc.addNormal('Shiny Hunt +1 Sac & +1 RR Insurance', 20.0);
        acc.tags.push('SHINY +1 SAC & +1 RR');
      } else if (!hasAllIn && effSac === 0) {
        acc.addNormal('First Sacrifice Insurance + 1 RR', w.deltaMedium + (tokensUsed > 0 ? tokensUsed * 3.0 : 0.0));
        acc.tags.push('INSURANCE +1 SAC & +1 RR');
      } else if (hasAllIn) {
        acc.addNormal('All In Bonus (+4 Effective End RR)', w.deltaMedium);
      }
      break;
    case 'ULTIMATE_SACRIFICE':
      if (manyCurses) acc.addNormal('High Curse Risk w/ Boons Off', -w.deltaStrong);
      if (hasAnyCurseClear(s)) acc.addNormal('Curse Cleanse Safety Support', w.deltaMedium);
      if (c < 60) acc.addNormal('Early Completion Window', w.deltaLight);
      if (s.goal === 'SACRIFICE_STACK' || hasAllIn) {
        acc.addNormal(hasAllIn ? 'All In: +2 Sac -> +6 End Rerolls!' : 'Sacrifice Stack +2 Sac', w.deltaStrong);
        acc.tags.push(hasAllIn ? 'ALL IN +6 RR' : 'STACKING +2 SAC');
      } else if (shinyHunt && effSac < 4) {
        acc.addNormal('Shiny Hunt +2 Sac Stop-Loss Engine', 24.0);
        acc.tags.push('SHINY +2 SAC');
      } else if (effSac === 0) {
        acc.addNormal('Zero-Sac Insurance (+2 Sac = 66.7% Retain)', w.deltaLight + (tokensUsed > 0 ? tokensUsed * 2.5 : 0.0));
        acc.tags.push('INSURANCE 66.7%');
      } else if (effSac >= 2) {
        acc.addNormal('Already Insured (S>=2) — Redundant Pure Sac', -w.deltaMedium);
        acc.warnings.push('Đã có >=2 Sac (66.7%+) — nên ưu tiên Trial nhân Pull/RR');
      }
      break;
    case 'DYING_LIGHT':
      if (s.goal === 'SACRIFICE_STACK' || hasAllIn) {
        acc.addNormal(hasAllIn ? 'All In + Dying Light (+3 RR/Rainbow)' : 'Rainbow +1 Sac Engine', w.deltaStrong);
        acc.tags.push('COMBO: DL + ALL IN');
      } else if (shinyHunt && effSac < 4) {
        acc.addNormal('Shiny Hunt Rainbow +1 Sac Engine', 22.0);
        acc.tags.push('SHINY +1 SAC/RB');
      } else if (effSac >= 2) {
        acc.addNormal('Already Insured (S>=2) — Low Rainbow Sac Marginal', -w.deltaLight);
      }
      if (hasMission(s, 'OSTINATO')) { acc.addNormal('Conflict: Ostinato', -w.deltaExtreme); acc.warnings.push('ANTI-SYNERGY: Ostinato'); }
      if (c > 65) acc.addNormal('Late Run Limited Rainbow Upside', -Math.min(w.deltaMedium, (c - 65) * 0.8));
      break;
    case 'ADRENALINE_JUNKIE':
      if (hasMission(s, 'ROUTE_INDIGO')) { acc.addNormal('Route Indigo Obscured Slowdown', -w.deltaStrong); acc.warnings.push('ANTI-SYNERGY: Route Indigo'); }
      if (s.totalCurses >= 30) acc.addNormal('High Curse Combat Slowdown', -w.deltaMedium);
      if (s.boons.length <= 3) acc.addNormal('Low Boon Buffer', -w.deltaMedium);
      if (m.effRerolls <= 2) { acc.addNormal('High Marginal +2 End Rerolls', w.deltaLight); acc.tags.push('HIGH MARGINAL +2 RR'); }
      break;
    case 'SIDE_HUSTLE':
      if (s.goal === 'FLYING_CHEST' || hasMission(s, 'MATERIALISM')) { acc.addNormal('Flying Chest / Materialism Synergy', w.deltaStrong); acc.tags.push('COMBO: MAT + SIDE HUSTLE'); }
      if (hasMission(s, 'HOARDER')) acc.addNormal('Hoarder Chest Synergy', w.deltaMedium);
      if (manyCurses) acc.addNormal('75s Timer Cap Risk Under High Curses', -w.deltaLight);
      if (rem < 8) acc.addNormal('Too Few Challenges for 30 Chests', -w.deltaMedium);
      if (hasMission(s, 'TEMPORAL_SPUR')) { acc.addNormal('Temporarily Disables Temporal Spur While Active', -w.deltaLight); acc.warnings.push('Tạm vô hiệu hóa Temporal Spur đến khi xong 30 rương'); }
      break;
    case 'SPREZZATURA':
      if (manyCurses) acc.addNormal('Curse Fuel Ready When Finishing', w.deltaLight);
      if (m.radPower >= 10 && s.requiemRemainingSec <= 0) acc.addNormal('High RadPower Stall Risk', -w.deltaLight);
      if (hasMission(s, 'EXORCIST')) acc.warnings.push('Exorcist turns Violet into cleanse');
      break;
    case 'MONOCHROMOKOPIA':
      if (choices <= 4) acc.addNormal('Obscures Beacons at Low Choices', -w.deltaMedium);
      if (c >= 65) acc.addNormal('Very Late Run Reduced Utility', -w.deltaLight);
      if (c <= 45 && (s.completedMissions || []).length >= 3) { acc.addNormal('+1 Extra Mission Slot + White/Gray/DG', w.deltaMedium); acc.tags.push('+1 MISSION SLOT'); }
      break;
    case 'GAMBLING_BEAST':
      if (s.goal !== 'CASHOUT') {
        acc.addNormal('Run-Killer -300s/chal Outside Cashout', -w.deltaExtreme);
        acc.warnings.push('Ends run fast (-300s/ch)');
      } else {
        if ((s.completedTrials || []).length === 0) acc.addNormal('Too Early as First Trial', -w.deltaStrong);
        else acc.addNormal('Cashout End Reroll Rush', w.deltaMedium);
        if (s.timerSec > 900) acc.addNormal('Excess Timer Runway (>15m)', w.deltaMedium);
      }
      break;
    case 'IMPERITIA':
      acc.addNormal('Severe +5 Mana Cost Penalty', -w.deltaExtreme);
      acc.warnings.push('Worst Trial (+5 mana cost)');
      break;
  }
  return acc.build(w);
}
