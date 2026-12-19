/* Beacon Scoring Engine (v2.6.8 Stage-Risk & v2.6.6 Legacy + Live Weight Overrides) */
import { hasMission, hasTrialDone, maxUses, totalTrialsTaken } from '../engine/state.js';
import { computeDerivedMetrics } from '../engine/challengeEngine.js';

let activeWeightOverrides = {};

export function setWeightOverrides(overrides) {
  activeWeightOverrides = Object.assign({}, overrides || {});
}

export function getWeightOverrides() {
  return Object.assign({}, activeWeightOverrides);
}

export function scoreOfferBeacon(offer, s, stageInfo) {
  const bId = offer.type;
  const tier = offer.tier;
  const m = computeDerivedMetrics(s);
  const rem = s.remainingChallenges;
  const c = s.challengesCompleted;
  const terms = [];
  const tags = [];
  const warnings = [];

  function add(label, delta) {
    if (Math.abs(delta) >= 0.1) terms.push({ label: label, delta: Math.round(delta * 10) / 10 });
  }

  switch (bId) {
    case 'WHITE': {
      const gain = Math.min(m.headroomCap, [15, 20, 25, 30][tier]);
      const ratio = gain / [15, 20, 25, 30][tier];
      const emergency = rem <= 2 && m.headroomCap > 0;
      if (emergency) { add('Emergency Runway Save', 72 * ratio); tags.push('EMERGENCY SAVE'); }
      else if (s.aquaStacks >= 2 || tier >= 3) { add('Max-Tier +30 White Runway', 58 * ratio); tags.push('MAX WHITE +30'); }
      else add('White Runway Base', 34 * ratio);
      break;
    }
    case 'ORANGE': {
      if (s.choices < 6) { add('Expand Choices (' + s.choices + '/6)', c <= 10 ? 66 : 54); tags.push('+1 CHOICE'); }
      else if (s.orangeRemaining <= 2 && rem >= 6) { add('Refresh Expiring Orange (6->5)', 44); tags.push('REFRESH ORANGE'); }
      else add('Already at 6 Choices', 12);
      break;
    }
    case 'RAINBOW': {
      if (rem === 1) add('Last Challenge Lock', 4);
      else {
        const urg = s.rainbowRemaining === 0 ? 58 : (s.rainbowRemaining <= 3 ? 46 : 24);
        add('Vibrant Offer Uptime', urg + tier * 3);
        if (s.rainbowRemaining <= 3) tags.push('VIBRANT UPTIME');
      }
      break;
    }
    case 'CRIMSON': {
      add('Unlock Trial Slot (' + totalTrialsTaken(s) + '/' + maxUses(s, 'CRIMSON') + ')', 56 + tier * 5);
      tags.push('TRIAL SLOT');
      break;
    }
    case 'GRAY': {
      const skipBoost = s.greySkipCount >= 11 ? 24 : (s.greySkipCount >= 8 ? 12 : 0);
      add('Unlock Mission Slot', 52 + tier * 4 + skipBoost);
      tags.push('MISSION SLOT');
      if (s.greySkipCount >= 11) warnings.push('Gray sắp biến mất (' + s.greySkipCount + '/14 skips)');
      break;
    }
    case 'DARK_GRAY': {
      const hasExpendable = s.completedMissions.some(id => id === 'HIGH_ROLLER' || id === 'REDEMPTION' || (id === 'KINGS_COURT' && totalTrialsTaken(s) >= 3));
      if (hasExpendable) { add('Cycle Completed Keep-Mission', 56 + tier * 4); tags.push('SAFE CYCLE'); }
      else { add('Risky Mission Delete', 18); warnings.push('Không có Mission dư an toàn để xóa'); }
      break;
    }
    case 'AQUA': {
      const maxSat = s.aquaStacks >= 3 || (s.rainbowRemaining > 0 && s.aquaStacks >= 2);
      if (maxSat) add('Aqua Already Saturated', 12);
      else { add('Next-Offer Tier Boost (+' + [1, 2, 3, 3][tier] + ')', 36 + tier * 4); tags.push('NEXT TIER UP'); }
      break;
    }
    case 'BLUE': {
      const pot = Math.min(1000, [100, 200, 300, 400][tier] + s.pendingEquilibriumBonusPct);
      add('Boon Potency (+' + pot + '%)', 34 + pot * 0.065);
      // Ascendancy Divine Right: HP/EHP boons fuel BOTH bulk & Sacred Surge damage!
      if (s.warriorBuild === 'ASCENDANCY') {
        add('[Build: Ascendancy Divine Right HP/Boon Fuel]', 8);
        tags.push('DIVINE RIGHT FUEL');
      }
      if (s.pendingEquilibriumBonusPct >= 250) tags.push('XẢ EQUI +' + s.pendingEquilibriumBonusPct + '%');
      break;
    }
    case 'PURPLE': {
      const mult = hasMission(s, 'PORPHYROPHOBIA') ? 2 : 1;
      const pulls = [2, 4, 6, 8][tier] * mult;
      add('Raw Pulls (+' + pulls + 'P)', 28 + pulls * 2.6);
      if (mult === 2) tags.push('2X PORPHY');
      break;
    }
    case 'VIOLET': {
      const pulls = hasMission(s, 'TRAINING_ARC') ? 15 : 10;
      add('Violet Burst (+' + pulls + 'P)', 34 + pulls * 1.8);
      if (hasMission(s, 'EXORCIST')) { add('Exorcist Curse Cleanse', 22); tags.push('EXORCIST CLEANSE'); }
      break;
    }
    case 'GREEN': {
      const lowTimer = s.timerSec < 120 || (s.redRemaining > 0 && s.timerSec < 360);
      if (lowTimer) { add('Emergency Timer Save', 76); tags.push('TIMER SAVE'); }
      else if (hasTrialDone(s, 'CHRONOTRIGGER')) { add('Chronotrigger Pull Multiplier', 54); tags.push('CHRONO MULTI'); }
      else {
        add('Timer Buffer (+' + [210, 330, 450, 570][tier] + 's, Không scale quái)', 28 + tier * 3);
        tags.push('NO MOB SCALE');
      }
      break;
    }
    case 'RED': {
      const emergency = rem <= 2 && m.headroomCap > 0 && s.timerSec >= 360;
      if (emergency) { add('Emergency Red Runway', 68); tags.push('RUNWAY SAVE'); }
      else add('Extend Runway (+' + [6, 9, 12, 15][tier] + ' ch)', 30 + tier * 3);
      break;
    }
    case 'PINK': {
      add('Beacon Rerolls (+' + [2, 3, 4, 5][tier] + ' RR)', c <= 12 ? 44 : 28);
      break;
    }
    case 'YELLOW': {
      const chestCombo = hasMission(s, 'JESTERS_TRICK') || hasMission(s, 'INTEREST_SCHEME') || hasMission(s, 'CLEANSING_GREED');
      add('Flying Chests (+' + [2, 3, 4, 5][tier] + ')', chestCombo ? 48 : 22);
      if (chestCombo) tags.push('CHEST ENGINE');
      break;
    }
  }

  let advancesObj = false;
  if (s.activeMission) {
    const ot = s.activeMission.objType;
    if ((ot === 'BLUE_BEACONS' && bId === 'BLUE') ||
        (ot === 'PURPLE_OR_BLUE' && (bId === 'PURPLE' || bId === 'BLUE')) ||
        (ot === 'GAIN_PULLS' && (bId === 'PURPLE' || bId === 'VIOLET')) ||
        (ot === 'GAIN_CURSES' && (bId === 'PURPLE' || (bId === 'VIOLET' && !hasMission(s, 'EXORCIST')))) ||
        (ot === 'GAIN_TIME' && bId === 'GREEN')) {
      advancesObj = true;
      add('Advances Active Mission', 16);
    }
  }
  if (s.activeTrial) {
    const tot = s.activeTrial.objType;
    if ((tot === 'GAIN_PULLS' && (bId === 'PURPLE' || bId === 'VIOLET')) ||
        (tot === 'GAIN_CURSES' && (bId === 'PURPLE' || bId === 'VIOLET')) ||
        (tot === 'OPEN_CHESTS' && bId === 'YELLOW') ||
        (tot === 'BOON_POTENCY' && bId === 'BLUE')) {
      advancesObj = true;
      add('Advances Active Trial', 18);
    }
  }

  if (s.advisorMode === 'v268' && stageInfo) {
    if (stageInfo.holdActiveC4Mission && advancesObj && rem > 2) {
      add('[Stage: Hold C4 Gray]', -22);
      warnings.push('Giữ C4 Mission chưa xong để tránh Gray chiếm slot setup');
    }
    if (bId === 'CRIMSON' && stageInfo.stage !== 'EARLY_SETUP' && stageInfo.stage !== 'LATE_SALVAGE_BAILOUT') {
      const forced = s.crimsonSkipCount >= 5 || c >= 62;
      if (tier === 0 && !forced) {
        add('[Stage: Skip Crimson 1/2]', -55);
        warnings.push('Bỏ qua Crimson 1/2 (đợi 1/3 hoặc 1/4)');
      } else if (tier >= 2) {
        add('[Stage: Priority Crimson 1/4]', 22);
        tags.push('CRIMSON 1/4');
      }
    }
    if (hasMission(s, 'PORPHYROPHOBIA') && s.lastCompletedBeacon === 'PURPLE' && bId === 'BLUE') {
      add('[Cycle: Porphy 1P->1B Blue]', 36);
      tags.push('CYCLE 1P->1B');
    }
    if (stageInfo.opalPhase === 'STOCKPILE') {
      if (bId === 'BLUE') add('[Opal: Stockpile Blue]', 20);
      if ((bId === 'PURPLE' || bId === 'VIOLET') && s.requiemRemainingSec <= 0) {
        add('[Opal: Protect Boons Until C90]', -42);
        warnings.push('Opal Stockpile — tránh Curse đốt Boon trước C90');
      }
    } else if (stageInfo.opalPhase === 'CASHOUT' && (bId === 'PURPLE' || bId === 'VIOLET')) {
      add('[Opal: C90+ Cashout Burn]', 48);
      tags.push('OPAL CASHOUT');
    }
    if (stageInfo.madmanCurseTargetActive && (bId === 'PURPLE' || bId === 'VIOLET')) {
      add('[Stage: Push >=8 Curses (Madman)]', 15);
    }
    if (stageInfo.stage === 'LATE_SALVAGE_BAILOUT') {
      if (bId === 'PURPLE') { add('[Stage: Salvage Purple Bailout]', 46); tags.push('SALVAGE PURPLE'); }
      else if (['ORANGE', 'PINK', 'AQUA', 'GRAY', 'RAINBOW'].includes(bId)) add('[Stage: Bailout Skip Long Horizon]', -40);
    }
    if (offer.failProb >= 0.12) {
      add('[Risk: High Radiant Fail (' + (offer.failProb * 100).toFixed(1) + '%)]', -offer.failProb * 60);
      warnings.push('Rủi ro fail cao do Rad Power x Rad%');
    }
  }

  // Apply Reinforced Weight Overrides (from player logs / AI analysis)
  if (activeWeightOverrides && activeWeightOverrides[bId]) {
    add('[Reinforce Override]', activeWeightOverrides[bId]);
  }

  const rawSum = terms.reduce((acc, t) => acc + t.delta, 0);
  const totalScore = Math.max(0, Math.round(rawSum * 10) / 10);
  return { totalScore, terms, tags, warnings };
}
