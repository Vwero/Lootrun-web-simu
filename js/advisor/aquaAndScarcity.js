/* 2-Turn Aqua Opportunity Cost & Low-Choice Scarcity Hold (Port of AquaAndScarcityEvaluator.java — v4.4) */
import { effectiveChoices, hasMission, hasTrialDone, maxMissionSlots, maxUses, totalTrialsTaken } from '../engine/state.js';
import { computeDerivedMetrics } from '../engine/challengeEngine.js';
import { probabilityNextOfferContains, survivalProbabilityNextChallenge } from './nextOfferProb.js';
import { deletableMissions, computeDarkGrayForcedBadDeleteProb, isOfferedInState, offeredEffectiveTier } from './synergyMatrix.js';

function isScarceTarget(beaconId, tier, s, stage, hasKnifeThrill) {
  const m = computeDerivedMetrics(s);
  switch (beaconId) {
    case 'BLUE':
      return (s.blueUsed || 0) < 30 && (m.totalBoonPotencyPct < 1000 ||
        hasMission(s, 'PORPHYROPHOBIA') || hasMission(s, 'OPAL_OFFERING') || hasMission(s, 'OSTINATO'));
    case 'WHITE':
      return !hasKnifeThrill && tier >= 2 && m.headroomCap > 0;
    case 'RAINBOW':
      return !hasKnifeThrill && s.rainbowRemaining <= 3 && s.challengesCompleted >= 10;
    case 'CRIMSON':
      return tier >= 2 && s.challengesCompleted >= 20 && s.challengesCompleted <= 70;
    case 'GRAY':
      return tier >= 2 && s.activeMission === null;
    default:
      return false;
  }
}

export function applyAquaAndScarcity(beaconId, tier, s, stage, w, terms, tags, warnings) {
  if (!beaconId || !s || !stage) return;
  if (stage.stage === 'LATE_SALVAGE_BAILOUT' || stage.lowRunwayCritical || s.remainingChallenges <= 2) return;

  const choices = effectiveChoices(s);
  const maxSat = (s.aquaStacks || 0) >= 3 || (s.rainbowRemaining > 0 && (s.aquaStacks || 0) >= 2);
  const hasKnifeThrill = stage.passiveCombos && stage.passiveCombos.has('KNIFE_THRILL');
  const pSurvive = survivalProbabilityNextChallenge(s, stage.survivalRisk);

  if (beaconId === 'AQUA' && !maxSat) {
    const m = computeDerivedMetrics(s);
    const c = s.challengesCompleted || 0;
    const headroom = m.headroomCap;
    const missionsDone = (s.completedMissions || []).length;
    const missionCap = Math.max(maxMissionSlots(s), missionsDone);

    const whiteWanted = !hasKnifeThrill && (s.usedCounts.WHITE || 0) < maxUses(s, 'WHITE') &&
      headroom >= 15 && offeredEffectiveTier(s, 'WHITE') < 3;
    const rainbowWanted = !hasKnifeThrill && c >= 10 && s.rainbowRemaining <= 5;
    const crimsonWanted = c >= 20 && c <= 70 && totalTrialsTaken(s) < maxUses(s, 'CRIMSON') && s.activeTrial === null;
    const grayWanted = missionsDone < missionCap && s.activeMission === null && s.greySkipCount < 10;
    const blueWanted = (s.blueUsed || 0) < 30 && (
      m.totalBoonPotencyPct < 1200 || stage.opalPhase === 'STOCKPILE' ||
      stage.primaryCombo === 'OSTINATO_BLUE_SPAM' || hasMission(s, 'PORPHYROPHOBIA')
    );
    const yellowJesterWanted = stage.primaryCombo === 'JESTER_SCHEME';
    const greenWanted = stage.primaryCombo === 'GAMBLING_BEAST_ENGINE' || (hasTrialDone(s, 'CHRONOTRIGGER') && s.currentPulls >= 80);
    const purpleMultWanted = stage.opalPhase === 'CASHOUT' || hasTrialDone(s, 'CHRONOTRIGGER');

    const cands = [
      ['WHITE', whiteWanted], ['RAINBOW', rainbowWanted], ['CRIMSON', crimsonWanted],
      ['GRAY', grayWanted], ['BLUE', blueWanted], ['YELLOW', yellowJesterWanted],
      ['GREEN', greenWanted], ['PURPLE', purpleMultWanted]
    ];
    let bestNextHit = 0.0;
    let bestTarget = null;
    for (const [b, flag] of cands) {
      if (!flag) continue;
      const pNext = probabilityNextOfferContains(b, s, 'AQUA');
      if (pNext > bestNextHit) { bestNextHit = pNext; bestTarget = b; }
    }

    // 1. Aqua -> Safe Dark Gray lookahead
    if (missionsDone >= missionCap && (s.usedCounts.DARK_GRAY || 0) < maxUses(s, 'DARK_GRAY')) {
      const safeTargets = deletableMissions(s, w);
      if (safeTargets.size > 0) {
        const curDgTier = Math.min(3, (s.rainbowRemaining > 0 ? 1 : 0) + (s.aquaStacks || 0));
        const aquaGain = (tier >= 1 || s.rainbowRemaining > 0) ? 2 : 1;
        const nextDgTier = Math.min(3, curDgTier + aquaGain);
        const pBefore = computeDarkGrayForcedBadDeleteProb(s, curDgTier, safeTargets);
        const pAfter = computeDarkGrayForcedBadDeleteProb(s, nextDgTier, safeTargets);
        if (pBefore > 0 && pAfter < pBefore) {
          terms.push({ label: '[Lookahead: Aqua -> Safe Dark Gray 1/' + Math.min(missionsDone, nextDgTier + 2) + ']', delta: 14.0, layer: 'stage' });
          tags.push('AQUA -> SAFE DARK GRAY');
          if (!bestTarget) bestTarget = 'DARK_GRAY';
        }
      }
    }

    // 2. Aqua -> Purple break-even penalty
    if (!bestTarget && isOfferedInState(s, 'PURPLE') && !purpleMultWanted) {
      terms.push({ label: '[Risk: Aqua->Purple = 2 Purple Break-Even]', delta: -16.0, layer: 'stage' });
      warnings.push('Aqua->Purple = 2 direct Purples');
    }

    // 3. Low-choice next-offer miss risk
    if (choices <= 4 && s.beaconRerolls <= 1 && bestNextHit < 0.45) {
      terms.push({ label: '[Risk: Low-Choice Aqua Miss Risk]', delta: -22.0, layer: 'stage' });
      warnings.push('Low choices (' + choices + ') — next offer risks missing target');
    }

    // 4. Death risk wipes Aqua stacks
    if (pSurvive < 0.80) {
      const deathPen = Math.round((0.85 - pSurvive) * 45.0);
      if (deathPen > 0) {
        terms.push({ label: '[Risk: Aqua Stack Lost on Death]', delta: -deathPen, layer: 'stage' });
        warnings.push('High death risk can wipe Aqua stacks');
      }
    }

    // 5. Cap-saving leverage bonus for Aqua -> 400% Blue
    const hasBeleza = hasMission(s, 'BELEZA_PURA');
    const needCapSave = !hasBeleza || (s.blueUsed || 0) >= 24 ||
      stage.opalPhase === 'STOCKPILE' || stage.primaryCombo === 'OSTINATO_BLUE_SPAM';
    if (blueWanted && needCapSave && (choices >= 5 || s.beaconRerolls >= 2) && pSurvive >= 0.82 && s.aquaStacks < 2) {
      const pBlue = probabilityNextOfferContains('BLUE', s, 'AQUA');
      const effP = Math.min(0.95, pBlue + (1.0 - pBlue) * Math.min(0.35, s.beaconRerolls * 0.12));
      const lev = Math.round(12.0 * effP * pSurvive);
      if (lev >= 4) {
        terms.push({ label: '[EV: Aqua -> 400% Blue Saves Cap]', delta: lev, layer: 'stage' });
        tags.push('AQUA->400% BLUE (' + Math.round(effP * 100) + '%)');
      }
    }

    // 6. Beleza Pura lowers direct Aqua pick value when no scarce T3 cap needs stacking
    if (hasBeleza && s.rainbowRemaining > 0 && !whiteWanted && !rainbowWanted && !greenWanted && bestTarget !== 'DARK_GRAY') {
      terms.push({ label: '[Synergy: Beleza Pura Lowers Aqua Value]', delta: -10.0, layer: 'stage' });
    }
    return;
  }

  // Bird-in-hand Scarcity Hold when choices <= 4
  if (choices <= 4 && beaconId !== 'ORANGE' && beaconId !== 'AQUA' && isScarceTarget(beaconId, tier, s, stage, hasKnifeThrill)) {
    const pNext = probabilityNextOfferContains(beaconId, s, beaconId);
    if (pNext < 0.48) {
      const hold = Math.round(Math.min(14.0, (0.50 - pNext) * 32.0));
      if (hold > 0) {
        terms.push({ label: '[Risk: Low-Choice Scarcity Hold]', delta: hold, layer: 'stage' });
        tags.push('SCARCE HOLD (next ' + Math.round(pNext * 100) + '%)');
      }
    }
  }
}
