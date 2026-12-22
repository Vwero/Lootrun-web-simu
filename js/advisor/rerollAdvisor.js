/* 3-Tier Reroll Advisor, White/Red Emergency Fishing & Menu Ranking (Port of RerollAdvisor.java — v4.6) */
import { BEACONS } from '../data/beacons.js';
import { tierForScore } from './weightsConfig.js';
import { scoreMissionChoice, scoreTrialChoice } from './menuScorer.js';
import { effectiveChoices, hasMission, isTemporalSpurActive, totalTrialsTaken } from '../engine/state.js';
import { computeDerivedMetrics } from '../engine/challengeEngine.js';
import { DEFAULT_WEIGHTS, isFrumaCamp } from './weightsConfig.js';
import { evaluateStage } from './stageEvaluator.js';
import { scoreOfferBeacon } from './weightEngine.js';
import { probabilityWithinRerolls } from './nextOfferProb.js';
import {
  isChallengeEmergencySave, isGreenTimerEmergency, isRedLowTimer,
  isOfferedInState, isProtectedDeleteTarget, isSafeDarkGrayDeleteTarget
} from './synergyMatrix.js';

export function computeRerollThreshold(s, wCfg) {
  const w = wCfg || DEFAULT_WEIGHTS;
  const choices = effectiveChoices(s);
  const c = Math.max(0, s.challengesCompleted || 0);

  let threshold = choices >= 5 ? w.rerollBaseThreshold5PlusChoices : w.rerollBaseThresholdLowChoices;
  if (hasMission(s, 'OPTIMISM')) threshold += w.rerollOptimismBonus;
  if (hasMission(s, 'GOURMAND')) threshold += w.rerollGourmandBonus;
  if (isFrumaCamp(s.camp) && hasMission(s, 'BACKUP_BEAT')) threshold += w.rerollFrumaBackupBeatBonus;
  if (c <= 10 && choices < 6) threshold += 3.0;
  else if (c >= 45 && c <= 69 && s.activeTrial === null) threshold += 3.0;
  if (s.beaconRerolls === 1) threshold -= w.rerollLastRerollPenalty;
  return threshold;
}

export function evaluateOfferAndAdvisor(s) {
  const w = DEFAULT_WEIGHTS;
  const m = computeDerivedMetrics(s);
  const stageInfo = evaluateStage(s);
  const scored = (s.currentOffer || []).map(off => Object.assign({ offer: off }, scoreOfferBeacon(off, s, stageInfo)));
  const ranked = scored.slice().sort((a, b) => b.totalScore - a.totalScore);
  const best = ranked[0] || null;

  const choices = effectiveChoices(s);
  const threshold = computeRerollThreshold(s, w);
  let verdict = 'KEEP #1';
  let verdictClass = 'v-keep';
  let rerollReason = best
    ? ('Chọn #' + (best.offer.index + 1) + ' ' + BEACONS[best.offer.type].name + ' (' + best.totalScore + 'đ · ' + best.scoreTier + ')')
    : '';

  if (s.beaconRerolls > 0 && best) {
    const headroom = m.headroomCap;
    const emergencyChal = isChallengeEmergencySave(s, headroom);
    const lowTimer = isGreenTimerEmergency(s, w);
    const redLowTimer = isRedLowTimer(s, w);
    const hasGreen = isOfferedInState(s, 'GREEN');
    const hasWhite = isOfferedInState(s, 'WHITE');
    const hasRed = isOfferedInState(s, 'RED');

    const hasPhaseGuard =
      (isOfferedInState(s, 'GRAY') && (s.greySkipCount || 0) >= 8) ||
      (isOfferedInState(s, 'CRIMSON') && (s.crimsonSkipCount || 0) >= 5);

    // 1. Emergency Challenge Save: NEVER reroll away an offered White (or Red when timer safe)!
    if (emergencyChal) {
      if (hasWhite || (hasRed && !redLowTimer)) {
        verdict = 'KEEP #1'; verdictClass = 'v-keep';
        rerollReason = 'Khẩn cấp Rem<=' + s.remainingChallenges + ': Giữ ' + (hasWhite ? 'WHITE' : 'RED') + ' cứu run!';
      } else {
        const canFishWhite = (s.usedCounts.WHITE || 0) < 1 && choices >= w.minChoicesToFishWhite;
        const canFishRed = !(s.lastLock && s.lastLock.hadRed) && !redLowTimer;
        if (canFishWhite || canFishRed) {
          const pW = canFishWhite ? Math.round(probabilityWithinRerolls('WHITE', s, s.beaconRerolls - 1) * 100) : 0;
          verdict = 'REROLL NOW'; verdictClass = 'v-now';
          rerollReason = 'Khẩn cấp Rem<=' + s.remainingChallenges + ': Reroll câu ' + (canFishWhite ? 'White (' + pW + '%)' : 'Red') + '!';
        }
      }
    } else if (lowTimer && !hasGreen && !(s.lastLock && s.lastLock.hadGreen)) {
      // 2. Low Timer Emergency: Reroll to find Green
      verdict = 'REROLL NOW'; verdictClass = 'v-now';
      rerollReason = 'Khẩn cấp Timer thấp — Reroll tìm Green!';
    } else if (isTemporalSpurActive(s) && s.redRemaining >= 2 && s.timerSec > 0 && s.timerSec < s.redRemaining * 165 + 180 && !hasGreen && !(s.lastLock && s.lastLock.hadGreen)) {
      verdict = 'REROLL NOW'; verdictClass = 'v-now';
      rerollReason = 'Temporal Spur + Red đốt giờ — Reroll tìm Green!';
    } else if (!hasPhaseGuard && best.totalScore < threshold - w.rerollSoftMargin) {
      verdict = 'REROLL NOW'; verdictClass = 'v-now';
      rerollReason = 'Điểm cao nhất (' + best.totalScore + ') << ngưỡng ' + threshold;
    } else if (!hasPhaseGuard && best.totalScore < threshold) {
      verdict = 'REROLL?'; verdictClass = 'v-soft';
      rerollReason = 'Sát ngưỡng (' + best.totalScore + ' < ' + threshold + ') — cân nhắc Reroll';
    }
  }

  let rushVerdict = 'NONE';
  if (s.activeMission || s.activeTrial) {
    if (stageInfo.holdActiveC4Mission) rushVerdict = 'DELAY (Hold C4)';
    else if (stageInfo.trialPosture && stageInfo.trialPosture !== 'NONE') rushVerdict = stageInfo.trialPosture;
    else if (s.remainingChallenges <= 4) rushVerdict = 'RUSH (Deadline)';
    else rushVerdict = 'RUSH';
  }

  return { stageInfo, scored, ranked, best, verdict, verdictClass, rerollReason, rushVerdict, threshold };
}

export function rankMenuItems(s) {
  if (!s.pendingMenu) return [];
  const menu = s.pendingMenu;
  const w = DEFAULT_WEIGHTS;
  const stageInfo = evaluateStage(s);

  return menu.options.map((item, idx) => {
    if (menu.type === 'MISSION') {
      const res = scoreMissionChoice(item, s, stageInfo);
      const note = res.warnings[0] || res.tags[0] || ('Khả thi: ' + res.feasibility + '%');
      return { item, idx, score: res.totalScore, scoreTier: res.scoreTier, note, terms: res.terms, tags: res.tags, warnings: res.warnings };
    }
    if (menu.type === 'TRIAL') {
      const res = scoreTrialChoice(item, s, stageInfo);
      const note = res.warnings[0] || res.tags[0] || ('Khả thi: ' + res.feasibility + '%');
      return { item, idx, score: res.totalScore, scoreTier: res.scoreTier, note, terms: res.terms, tags: res.tags, warnings: res.warnings };
    }
    if (menu.type === 'DELETE_MISSION') {
      let score = 40;
      let note = 'Xóa để mở slot mới';
      if (isProtectedDeleteTarget(item.id, s, w)) {
        score = 5;
        note = item.id === 'KINGS_COURT' ? 'GIỮ đến khi dùng 3 Crimson' : 'GIỮ (đang còn hiệu lực 15p)';
      } else if (isSafeDarkGrayDeleteTarget(item.id, s, w)) {
        score = (item.id === 'HIGH_ROLLER' || item.id === 'REDEMPTION') ? 95 : 92;
        note = item.id === 'SACRIFICIAL_RITUAL' ? 'ĐÃ CHẠM TRẦN C100 — xóa ngay!' : 'Xóa an toàn (giữ thưởng / hết tác dụng)';
      } else if (item.id === 'OSTINATO' && (s.blueUsed || 0) >= 26) {
        score = 88;
        note = 'Đã dùng 26+ Blue — có thể xóa Ostinato';
      }
      return { item, idx, score, scoreTier: tierForScore(score, false), note, terms: [], tags: [], warnings: [] };
    }
    // BOON
    const gPower = { EHP: 92, AGI_DEF: 86, WEAKEN_ENEMY: 82, SPELL: 78, DEX_STR: 72, MOBILITY_MANA: 62, LOOT: 48 };
    let score = gPower[item.group] || 65;
    let note = '';
    const terms = [{ label: 'Boon Stat Group (' + item.group + ')', delta: score, layer: 'base' }];
    if (s.warriorBuild === 'ASCENDANCY' && item.group === 'EHP') {
      score += 24;
      terms.push({ label: '[Build: Ascendancy Divine Right HP Fuel]', delta: 24, layer: 'syn' });
      note = 'Ưu tiên #1 cho Ascendancy (Divine Right +HP -> Damage & Bulk!)';
    }
    if (item.id === 'MADMAN' && s.totalCurses >= 8) { score += 18; terms.push({ label: '[Boon: Madman 100% (>=8 Curses)]', delta: 18, layer: 'syn' }); note = 'Madman 100% (8+ Curses)'; }
    if (item.id === 'SLOWRUNNER' && s.timerSec < 360) { score += 16; terms.push({ label: '[Boon: Slowrunner Active (<6m)]', delta: 16, layer: 'syn' }); note = 'Slowrunner kích hoạt (<6p)'; }
    if (item.id === 'HEAVENSENT' && s.antiHprTrap) { score -= 50; terms.push({ label: '[Risk: Anti-HPR Trap]', delta: -50, layer: 'ovr' }); note = 'CẢNH BÁO bẫy -HPR%'; }
    score = Math.max(0, Math.round(score * 10) / 10);
    return { item, idx, score, scoreTier: tierForScore(score, false), note, terms, tags: [], warnings: [] };
  }).sort((a, b) => b.score - a.score);
}
