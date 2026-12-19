/* Strategic Synergy Matrix with Normal-Cap (±60) vs Emergency Override Bypass (Port of SynergyMatrix.java — v4.4) */
import { effectiveChoices, hasMission, hasTrialDone, maxMissionSlots, maxUses, totalTrialsTaken } from '../engine/state.js';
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
      if (!greenEmergency && hasMission(s, 'TEMPORAL_SPUR') && s.redRemaining >= 2 && s.timerSec > 0) {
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
  const manyCurses = s.totalCurses >= 18;
  const isFlying = s.goal === 'FLYING_CHEST';

  switch (missionId) {
    case 'SACRIFICIAL_RITUAL':
      if (m.headroomCap === 0) {
        acc.addNormal('Challenge Cap Reached', -w.deltaStrong);
        acc.warnings.push('Cap reached — wasted slot');
      } else if (s.goal !== 'FLYING_CHEST') {
        acc.addNormal('Strong Runway Extension Engine', w.sacrificialRitualNonChestBonus);
        acc.tags.push('RUNWAY ENGINE');
      }
      break;
    case 'CLEANSING_GREED':
      if (hasMission(s, 'MATERIALISM') || hasMission(s, 'HOARDER')) {
        acc.addNormal('Flying Chest Cleanse Combo', w.deltaMedium);
        acc.tags.push('CHEST + CLEANSE');
      } else if (!isFlying) {
        acc.addNormal('Missing Chest Support', -w.deltaLight);
      }
      break;
    case 'MATERIALISM':
    case 'HOARDER':
      if (hasMission(s, 'CLEANSING_GREED')) {
        acc.addNormal('Cleansing Greed Synergy', w.deltaMedium + (manyCurses ? w.deltaLight : 0));
        acc.tags.push('SYNERGY: CHEST CLEANSE');
      } else if (!isFlying) {
        acc.addNormal('Weak Outside Chest Combo', -w.deltaLight);
      }
      break;
    case 'TEMPORAL_SPUR':
      if ((s.timerSec > 0 && s.timerSec < 600) || !isFrumaCamp(s.camp)) {
        acc.addNormal('Heavy -120s Drain Outside Fruma / Low Timer', -w.deltaStrong);
        acc.warnings.push('Heavy -120s timer drain');
      }
      if (hasTrialDone(s, 'CHRONOTRIGGER') || (s.activeTrial && s.activeTrial.id === 'CHRONOTRIGGER')) {
        acc.addNormal('Chronotrigger Timer Conflict', -w.deltaMedium);
      }
      break;
    case 'CHRONOKINESIS':
      if (isHighChestCamp(s.camp) && s.timerSec >= 600 && s.challengesCompleted <= 50) {
        acc.addNormal('High Chest Camp Synergy', w.deltaMedium);
      } else if (s.timerSec < 360 || (s.activeTrial && s.activeTrial.id === 'CHRONOTRIGGER')) {
        acc.addNormal('Timer Drain Risk', -w.deltaStrong);
      }
      break;
    case 'EQUILIBRIUM':
      if (hasMission(s, 'PORPHYROPHOBIA')) {
        acc.addNormal('Porphy + Equilibrium Combo', w.deltaStrong);
        acc.tags.push('COMBO: PORPHY + EQUI');
      }
      break;
    case 'OPAL_OFFERING':
      if (hasMission(s, 'ROUTE_INDIGO')) { acc.addNormal('Conflict: Route Indigo', -w.deltaExtreme); acc.warnings.push('AVOID: Conflicts with Indigo'); }
      if (hasMission(s, 'OSTINATO')) { acc.addNormal('Conflict: Ostinato', -w.deltaStrong); acc.warnings.push('AVOID: Ostinato cuts Opal pulls'); }
      break;
    case 'ROUTE_INDIGO':
      if (hasMission(s, 'OPAL_OFFERING')) { acc.addNormal('Conflict: Opal Offering', -w.deltaExtreme); acc.warnings.push('AVOID: Destroys Opal Boons'); }
      break;
    case 'OSTINATO':
      if (hasMission(s, 'OPAL_OFFERING')) { acc.addNormal('Conflict: Opal Offering', -w.deltaStrong); acc.warnings.push('Anti-synergy with Opal'); }
      if (hasTrialDone(s, 'DYING_LIGHT') || (s.activeTrial && s.activeTrial.id === 'DYING_LIGHT')) acc.addNormal('Conflict: Dying Light', -w.deltaExtreme);
      break;
    case 'TRAINING_ARC':
      if (isFrumaCamp(s.camp)) acc.addNormal('Fruma +300s Fuel', w.deltaMedium);
      if (hasMission(s, 'EXORCIST')) { acc.addNormal('Training Arc + Exorcist', w.deltaMedium); acc.tags.push('VIOLET LOOP'); }
      break;
    case 'GOURMAND':
      if (effectiveChoices(s) >= 6) { acc.addNormal('Already at 6 Choices', -w.deltaStrong); acc.warnings.push('Already at 6 choices'); }
      if (hasMission(s, 'OPTIMISM')) acc.addNormal('Optimism + Gourmand Synergy', w.deltaLight);
      break;
    case 'BRASS_TACKS':
      if (hasMission(s, 'PORPHYROPHOBIA') || manyCurses) acc.addNormal('Curse Cleanse via Orange', w.deltaMedium);
      if (effectiveChoices(s) >= 5) acc.addNormal('High Choice Multiplier (10-12 cleanse)', w.deltaMedium);
      break;
  }
  return acc.build(w);
}

export function evaluateTrialSynergy(trialId, s, wCfg) {
  const w = wCfg || DEFAULT_WEIGHTS;
  const m = computeDerivedMetrics(s);
  const acc = createAccumulator();
  const manyCurses = s.totalCurses >= 18;
  const hasSacRit = hasMission(s, 'SACRIFICIAL_RITUAL');

  switch (trialId) {
    case 'ALL_IN':
      if (s.goal === 'SACRIFICE_STACK') { acc.addNormal('Destroys Sacrifice Stack Goal', -w.deltaExtreme); acc.warnings.push('DESTROYS Sacrifice stacking!'); }
      else if (s.goal === 'CASHOUT' && (s.endSacrifices >= 1 || hasMission(s, 'REDEMPTION'))) {
        acc.addNormal('Cashout x3 Reroll Engine', w.deltaStrong);
        acc.tags.push('CASHOUT X3 REROLL');
      }
      break;
    case 'WARMTH_DEVOURER':
      if (hasSacRit) { acc.addNormal('Sacrificial Ritual + Warmth Devourer', w.deltaStrong); acc.tags.push('SACRIT + WARMTH'); }
      else if (s.remainingChallenges <= 10) { acc.addNormal('Low Rem Without Sacrificial Ritual', -w.deltaStrong); acc.warnings.push('Bleeds -3 chals/turn!'); }
      break;
    case 'CHRONOTRIGGER':
      if (hasSacRit && s.timerSec >= 360) {
        acc.addNormal('Sacrificial Ritual + Chronotrigger', s.timerSec >= w.sacrificialChronoMinTimerSec ? w.deltaStrong : Math.round(w.deltaStrong * 0.35));
        acc.tags.push('SACRIT + CHRONO');
      } else if (!hasSacRit && s.remainingChallenges < w.chronoNoSacLowRemThreshold) {
        acc.addNormal('Missing SacRit & Low Rem', w.chronoNoSacLowRemPenalty);
        acc.warnings.push('No SacRit runway');
      }
      if (s.currentPulls >= 120) acc.addNormal('High Base Pulls Compounding', Math.min(w.deltaModerateStrong, w.deltaMedium * (s.currentPulls / 180)));
      if (s.timerSec > 0 && s.timerSec < 540) { acc.addNormal('Timer < 9m Unsafe for Freeze', -w.deltaStrong); acc.warnings.push('Timer < 9m unsafe'); }
      if (hasMission(s, 'TEMPORAL_SPUR') || hasMission(s, 'CHRONOKINESIS')) acc.addNormal('Timer Drain Conflict', w.chronoTimerDrainPenalty);
      break;
    case 'TREASURY_BILL':
      if (s.currentPulls >= 250) acc.addNormal('Huge +60% Pull Multiplier', w.deltaStrong);
      else if (s.currentPulls >= 120) acc.addNormal('Solid +60% Pull Multiplier', w.deltaMedium);
      else if (s.currentPulls < 60) acc.addNormal('Low Base Pulls', -w.deltaMedium);
      break;
    case 'LIGHTS_OUT': {
      const radTot = (s.curseBuckets.RAD_POWER || 0) + (s.curseBuckets.RAD_CHANCE || 0);
      if (radTot >= 10) { acc.addNormal('High Radiant Curse Cashout (+' + (radTot * 3) + 'P)', w.deltaStrong); acc.tags.push('HIGH RAD PULLS'); }
      if (hasMission(s, 'INNER_PEACE')) acc.addNormal('Inner Peace Radiant Synergy', w.deltaMedium);
      break;
    }
    case 'HUBRIS':
      if (s.boons.length >= 5 || hasAnyCurseClear(s)) acc.addNormal('Safe Combat Foundation', w.deltaMedium);
      if (s.requiemRemainingSec >= 300) { acc.addNormal('Active Requiem Shield', w.deltaMedium); acc.tags.push('REQUIEM SHIELD'); }
      if (manyCurses) acc.addNormal('High Curse Death Risk', -w.deltaLight);
      break;
    case 'ULTIMATE_SACRIFICE':
      if (manyCurses) acc.addNormal('High Curse Risk w/ Boons Off', -w.deltaStrong);
      if (s.goal === 'SACRIFICE_STACK' || hasTrialDone(s, 'ALL_IN')) acc.addNormal('Sacrifice Stack / All In +2 Sac', w.deltaMedium);
      break;
    case 'DYING_LIGHT':
      if (s.goal === 'SACRIFICE_STACK' || hasTrialDone(s, 'ALL_IN')) acc.addNormal('Rainbow +1 Sac Engine', w.deltaMedium);
      if (hasMission(s, 'OSTINATO')) acc.addNormal('Conflict: Ostinato', -w.deltaExtreme);
      if (s.challengesCompleted > 65) acc.addNormal('Late Run Limited Rainbow Upside', -Math.min(w.deltaMedium, (s.challengesCompleted - 65) * 0.8));
      break;
    case 'GAMBLING_BEAST':
      if (s.goal !== 'CASHOUT') { acc.addNormal('Run-Killer -300s/chal Outside Cashout', -w.deltaExtreme); acc.warnings.push('Ends run fast (-300s/ch)'); }
      break;
    case 'IMPERITIA':
      acc.addNormal('Severe +5 Mana Cost Penalty', -w.deltaExtreme);
      acc.warnings.push('Worst Trial (+5 mana cost)');
      break;
  }
  return acc.build(w);
}
