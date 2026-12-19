/* 3-Tier Reroll Advisor, Rush-vs-Delay & Menu Ranking (ES Module — v4.3) */
import { BEACONS } from '../data/beacons.js';
import { MISSIONS } from '../data/missions.js';
import { TRIALS } from '../data/trials.js';
import { effectiveChoices, hasMission, totalTrialsTaken } from '../engine/state.js';
import { computeDerivedMetrics } from '../engine/challengeEngine.js';
import { evaluateStage } from './stageEvaluator.js';
import { scoreOfferBeacon } from './weightEngine.js';

export function evaluateOfferAndAdvisor(s) {
  const stageInfo = evaluateStage(s);
  const scored = (s.currentOffer || []).map(off => Object.assign({ offer: off }, scoreOfferBeacon(off, s, stageInfo)));
  const ranked = scored.slice().sort((a, b) => b.totalScore - a.totalScore);
  const best = ranked[0] || null;

  const effCh = effectiveChoices(s);
  const optBonus = hasMission(s, 'OPTIMISM') ? 6 : 0;
  const threshold = (effCh >= 5 ? 72 : 64) + optBonus - (s.beaconRerolls === 1 ? 14 : 0);
  let verdict = 'KEEP #1';
  let verdictClass = 'v-keep';
  let rerollReason = best ? ('Chọn #' + (best.offer.index + 1) + ' ' + BEACONS[best.offer.type].name + ' (' + best.totalScore + 'đ)') : '';

  if (s.beaconRerolls > 0 && best) {
    const lowTimer = s.timerSec < 120 || (s.redRemaining > 0 && s.timerSec < 360);
    const hasGreen = s.currentOffer.some(o => o.type === 'GREEN');
    const hasPhaseGuard = (s.currentOffer.some(o => o.type === 'GRAY' && !o.obscured) && s.greySkipCount >= 11) ||
                          (s.currentOffer.some(o => o.type === 'CRIMSON' && !o.obscured) && s.crimsonSkipCount >= 5);

    if (lowTimer && !hasGreen && !s.lastLock.hadGreen) {
      verdict = 'REROLL NOW'; verdictClass = 'v-now';
      rerollReason = 'Khẩn cấp Timer thấp — Reroll tìm Green!';
    } else if (!hasPhaseGuard && best.totalScore < threshold - 6) {
      verdict = 'REROLL NOW'; verdictClass = 'v-now';
      rerollReason = 'Điểm cao nhất (' + best.totalScore + ') << ngưỡng ' + threshold + (optBonus ? ' (Optimism +6)' : '');
    } else if (!hasPhaseGuard && best.totalScore < threshold) {
      verdict = 'REROLL?'; verdictClass = 'v-soft';
      rerollReason = 'Sát ngưỡng (' + best.totalScore + ' < ' + threshold + ') — cân nhắc Reroll';
    }
  }

  let rushVerdict = 'NONE';
  if (s.activeMission || s.activeTrial) {
    if (stageInfo.holdActiveC4Mission) rushVerdict = 'DELAY (Hold C4)';
    else if (s.activeTrial && s.activeTrial.id === 'SPREZZATURA' && s.remainingChallenges > 4) rushVerdict = 'DELAY (Farm RR 6ch)';
    else if (s.remainingChallenges <= 4) rushVerdict = 'RUSH (Deadline)';
    else rushVerdict = 'RUSH';
  }

  return { stageInfo, scored, ranked, best, verdict, verdictClass, rerollReason, rushVerdict };
}

export function rankMenuItems(s) {
  if (!s.pendingMenu) return [];
  const menu = s.pendingMenu;
  const headroom = computeDerivedMetrics(s).headroomCap;

  return menu.options.map((item, idx) => {
    let score = 50;
    let note = '';
    if (menu.type === 'MISSION') {
      score = (MISSIONS[item.id] && MISSIONS[item.id].baseEv) || 60;
      if (hasMission(s, 'PORPHYROPHOBIA') && (item.id === 'EQUILIBRIUM' || item.id === 'BALANCING_ACT' || item.id === 'EXORCIST')) {
        score += 26; note = 'Combo Porphyrophobia';
      }
      if (hasMission(s, 'OPAL_OFFERING') && (item.id === 'ROUTE_INDIGO' || item.id === 'OSTINATO')) {
        score -= 65; note = 'TRÁNH: Xung đột Opal';
      }
      if (hasMission(s, 'CLEANSING_GREED') && (item.id === 'MATERIALISM' || item.id === 'HOARDER')) {
        score += 22; note = 'Combo Flying Chest + Cleanse';
      }
      if (item.id === 'SACRIFICIAL_RITUAL' && headroom === 0) {
        score -= 55; note = 'Đã chạm trần C100';
      }
    } else if (menu.type === 'TRIAL') {
      score = (TRIALS[item.id] && TRIALS[item.id].baseEv) || 60;
      if (item.id === 'GAMBLING_BEAST' && s.goal !== 'CASHOUT') {
        score -= 40; note = 'Tránh ngoài Cashout (-300s/chall)';
      }
      if (item.id === 'WARMTH_DEVOURER' && hasMission(s, 'SACRIFICIAL_RITUAL')) {
        score += 18; note = 'Combo Sacrificial Ritual bù -3 chals';
      }
    } else if (menu.type === 'DELETE_MISSION') {
      if (item.id === 'HIGH_ROLLER' || item.id === 'REDEMPTION') { score = 95; note = 'Xóa an toàn (giữ thưởng)'; }
      else if (item.id === 'SACRIFICIAL_RITUAL' && headroom === 0) {
        score = 92; note = 'ĐÃ CHẠM TRẦN C100 — xóa để mở slot!';
      } else if (item.id === 'KINGS_COURT') {
        score = totalTrialsTaken(s) >= 3 ? 90 : 12;
        note = totalTrialsTaken(s) >= 3 ? 'Đã dùng 3 Crimson — xóa được' : 'GIỮ đến khi dùng 3 Crimson';
      } else if (item.id === 'REQUIEM' && s.requiemRemainingSec > 0) {
        score = 5; note = 'GIỮ (đang còn hiệu lực 15p)';
      } else { score = 45; note = 'Xóa để mở slot mới'; }
    } else if (menu.type === 'BOON') {
      const gPower = { EHP: 92, AGI_DEF: 86, WEAKEN_ENEMY: 82, SPELL: 78, DEX_STR: 72, MOBILITY_MANA: 62, LOOT: 48 };
      score = gPower[item.group] || 65;
      if (s.warriorBuild === 'ASCENDANCY' && item.group === 'EHP') {
        score += 24; note = 'Ưu tiên #1 cho Ascendancy (Divine Right +HP -> Damage & Bulk!)';
      }
      if (item.id === 'MADMAN' && s.totalCurses >= 8) { score += 18; note = 'Madman 100% (8+ Curses)'; }
      if (item.id === 'SLOWRUNNER' && s.timerSec < 360) { score += 16; note = 'Slowrunner kích hoạt (<6p)'; }
      if (item.id === 'HEAVENSENT' && s.antiHprTrap) { score -= 50; note = 'CẢNH BÁO bẫy -HPR%'; }
    }
    return { item, idx, score, note };
  }).sort((a, b) => b.score - a.score);
}
