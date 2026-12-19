/* State-Driven Cyclic Beacon Coordinator (Port of BeaconCycleController.java — v4.4) */
import { effectiveChoices, hasMission, hasTrialDone } from '../engine/state.js';
import { computeDerivedMetrics } from '../engine/challengeEngine.js';
import { isOfferedInState } from './synergyMatrix.js';

export function computeEquilibriumTargetPct(s, stage) {
  if (!s) return 250.0;
  const m = computeDerivedMetrics(s);
  const pressure = Math.max(0, s.totalCurses || 0) + Math.max(0, m.radPower || 0) * 2.0;
  let target = Math.max(250.0, Math.min(500.0, 250.0 + pressure * 3.5));
  if (stage && stage.survivalRisk >= 24 && m.totalBoonPotencyPct < 600) {
    target = Math.max(200.0, target - 80.0);
  }
  return target;
}

export function applyCycleWeights(beaconId, tier, offerVibrant, s, stage, terms, tags, warnings) {
  if (!beaconId || !s || !stage) return;
  if (stage.stage === 'EARLY_SETUP' ||
      stage.stage === 'LATE_SALVAGE_BAILOUT' ||
      stage.lowRunwayCritical ||
      s.remainingChallenges <= 1) {
    return;
  }

  const m = computeDerivedMetrics(s);
  const choices = effectiveChoices(s);
  const maxSat = (s.aquaStacks || 0) >= 3 || (s.rainbowRemaining > 0 && (s.aquaStacks || 0) >= 2);
  const purpleStreak = s.purpleStreak || (s.lastCompletedBeacon === 'PURPLE' ? 1 : 0);

  // 1. Porphy Carry Cycle (1P->1B standard, or dynamic Equilibrium threshold)
  if (hasMission(s, 'PORPHYROPHOBIA') &&
      stage.opalPhase !== 'STOCKPILE' &&
      stage.opalPhase !== 'SURGICAL_BURN' &&
      (s.blueUsed || 0) < 30) {
    const blueOffered = isOfferedInState(s, 'BLUE');

    if (hasMission(s, 'EQUILIBRIUM')) {
      const target = computeEquilibriumTargetPct(s, stage);
      const pending = Math.max(0, s.pendingEquilibriumBonusPct || 0);
      if (pending >= target) {
        if (beaconId === 'BLUE') {
          const bonus = 58.0 + Math.min(24.0, (pending - target) * 0.10);
          terms.push({ label: '[Cycle: Equi Ready -> Blue]', delta: bonus, layer: 'stage' });
          tags.push('CYCLE: BLUE (EQUI +' + Math.round(pending) + '% >= ' + Math.round(target) + '%)');
        } else if (beaconId === 'PURPLE' && blueOffered) {
          terms.push({ label: '[Cycle: Cash Equi on Blue First]', delta: -26.0, layer: 'stage' });
        }
      } else if (pending > 0) {
        if (beaconId === 'BLUE') {
          const partial = Math.min(12.0, (pending / Math.max(100.0, target)) * 12.0);
          terms.push({ label: '[Cycle: Partial Equi Blue]', delta: partial, layer: 'stage' });
        } else if (beaconId === 'PURPLE' && (purpleStreak < 2 || pending < target * 0.85)) {
          terms.push({ label: '[Cycle: Charge Equi w/ Purple]', delta: 14.0, layer: 'stage' });
        }
      } else if (beaconId === 'PURPLE' && purpleStreak === 0) {
        terms.push({ label: '[Cycle: Start Equi Charge (Purple)]', delta: 12.0, layer: 'stage' });
      }
    } else {
      const potency = m.totalBoonPotencyPct;
      const needsBlue = purpleStreak >= 2 ||
        (purpleStreak === 1 && (potency < Math.max(1100.0, s.totalCurses * 42.0) || tier >= 1));
      if (needsBlue) {
        if (beaconId === 'BLUE') {
          const bonus = purpleStreak >= 2 ? 64.0 : 52.0;
          terms.push({ label: '[Cycle: Porphy 1P->1B Blue]', delta: bonus, layer: 'stage' });
          tags.push('CYCLE: 1P->1B BLUE');
        } else if (beaconId === 'PURPLE' && blueOffered) {
          terms.push({ label: '[Cycle: Take Blue After Purple]', delta: purpleStreak >= 2 ? -28.0 : -22.0, layer: 'stage' });
        }
      } else if (purpleStreak === 0 && s.lastCompletedBeacon === 'BLUE' && beaconId === 'PURPLE') {
        terms.push({ label: '[Cycle: Post-Blue Purple Pulls]', delta: 16.0, layer: 'stage' });
      }
    }
  }

  // 2. Chronotrigger Alternating Cycle: Purple <-> Green
  if (hasTrialDone(s, 'CHRONOTRIGGER') && s.currentPulls >= 60) {
    const greenLocked = s.lastLock && s.lastLock.hadGreen;
    if (s.lastCompletedBeacon === 'PURPLE' && !greenLocked && beaconId === 'GREEN') {
      terms.push({ label: '[Cycle: Chrono Purple -> Green]', delta: 26.0, layer: 'stage' });
      tags.push('CYCLE: CHRONO GREEN');
    } else if (s.lastCompletedBeacon === 'GREEN') {
      if (beaconId === 'PURPLE') {
        terms.push({ label: '[Cycle: Chrono Green -> Purple]', delta: 22.0, layer: 'stage' });
        tags.push('CYCLE: CHRONO PURPLE');
      } else if (beaconId === 'AQUA' && !maxSat && s.aquaStacks < 2 && (hasMission(s, 'BELEZA_PURA') || choices >= 5)) {
        terms.push({ label: '[Cycle: Chrono Aqua -> Purple]', delta: 14.0, layer: 'stage' });
      }
    }
  }

  // 3. Jester's Scheme Cycle: Aqua -> Yellow
  if (stage.primaryCombo === 'JESTER_SCHEME') {
    if (beaconId === 'AQUA' && s.aquaStacks === 0 && choices >= 4 && !maxSat) {
      terms.push({ label: '[Cycle: Jester Aqua -> Yellow]', delta: 22.0, layer: 'stage' });
      tags.push('CYCLE: AQUA -> YELLOW');
    } else if (beaconId === 'YELLOW' && (s.aquaStacks >= 1 || offerVibrant || tier >= 2)) {
      terms.push({ label: '[Cycle: Jester Empowered Yellow]', delta: 28.0, layer: 'stage' });
      tags.push('CYCLE: JESTER YELLOW');
    }
  }

  // 4. Ostinato Cycle: Spam 30 Blue -> Dark Gray Delete
  if (stage.primaryCombo === 'OSTINATO_BLUE_SPAM') {
    const blueUsed = s.blueUsed || 0;
    if (blueUsed < 26) {
      if (beaconId === 'BLUE') {
        terms.push({ label: '[Cycle: Ostinato Spam Blue]', delta: 24.0, layer: 'stage' });
        tags.push('OSTINATO BLUE (' + blueUsed + '/30)');
      } else if (beaconId === 'AQUA' && choices >= 5 && s.aquaStacks < 2 && !maxSat) {
        terms.push({ label: '[Cycle: Ostinato Aqua -> Blue]', delta: 12.0, layer: 'stage' });
      }
    }
    if ((blueUsed >= 26 || (s.challengesCompleted >= 80 && blueUsed >= 20)) && beaconId === 'DARK_GRAY') {
      terms.push({ label: '[Cycle: Remove Finished Ostinato]', delta: 28.0, layer: 'stage' });
      tags.push('SWAP DONE OSTINATO');
    }
  }

  // 5. Gambling Beast Cycle: Aqua -> Green
  if (stage.primaryCombo === 'GAMBLING_BEAST_ENGINE' && (s.activeTrial && s.activeTrial.id === 'GAMBLING_BEAST')) {
    const greenLocked = s.lastLock && s.lastLock.hadGreen;
    if (beaconId === 'AQUA' && s.aquaStacks < 2 && choices >= 4 && !maxSat) {
      terms.push({ label: '[Cycle: GB Aqua -> Green]', delta: 24.0, layer: 'stage' });
      tags.push('GB AQUA -> GREEN');
    } else if (beaconId === 'GREEN' && !greenLocked && (s.aquaStacks >= 1 || offerVibrant)) {
      terms.push({ label: '[Cycle: GB Empowered Green]', delta: 34.0, layer: 'stage' });
      tags.push('GB EMPOWERED GREEN');
    }
  }
}
