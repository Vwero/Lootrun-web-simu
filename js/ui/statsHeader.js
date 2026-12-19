/* Wynnbuilder-Style Stats Strip (Displayed ABOVE Beacon Selection — v4.2) */
import { MAX_TOKENS_PER_RUN, formatTime, hasTrialDone } from '../engine/state.js';
import { esc, fmtNum } from './uiHelpers.js';

export function renderStatsHeader(container, s, metrics) {
  const p = metrics.playerStats;
  const cpsNote = p.cpsThrottled
    ? ('HPR-bal: ' + p.effectiveCps1T + ' / ' + p.effectiveCpsAoE + ' CPS (từ ' + p.castCps + ')')
    : (p.effectiveCps1T + ' CPS (' + p.effectiveSps + ' sp/s)');

  const ehpSub = p.buildId === 'ASCENDANCY'
    ? ('HP: ' + fmtNum(p.activeHp) + ' (gốc ' + fmtNum(p.preDivineHp) + ') · Peak: ' + fmtNum(p.peakEhp))
    : ('HP: ' + fmtNum(p.activeHp) + ' · Gốc eHP: ' + fmtNum(p.baseEhp));

  const potencySub = p.boonsDisabled
    ? '<span style="color:#fca5a5">BỊ TẮT (Ultimate Sacrifice)</span>'
    : (s.boons.length + '/30 Boons · Score ' + p.boonScore.toFixed(2) + (s.pendingEquilibriumBonusPct > 0 ? ' · ⚡+' + s.pendingEquilibriumBonusPct + '% Equi' : ''));

  const sacText = hasTrialDone(s, 'ALL_IN')
    ? ('Sac: 0 (All In→+3RR)')
    : ('Sac: ' + metrics.effSac + (metrics.effSac > 0 ? ' (' + (metrics.sacrificeRetentionRatio * 100).toFixed(1) + '%)' : ''));
  const tokenBankNote = '🎟️ ' + (s.tokensUsed || 0) + '/' + MAX_TOKENS_PER_RUN + (s.bankedPullsFromPrevRun > 0 ? (' · 🏦+' + s.bankedPullsFromPrevRun + 'P') : '');

  const cards = [
    {
      cls: 'accent-gold',
      lbl: 'DPS (1T / AoE ' + p.packSize + ' mobs)',
      val: fmtNum(p.dpsSingle) + ' / ' + fmtNum(p.dpsMulti),
      sub: cpsNote
    },
    {
      cls: 'accent-emerald',
      lbl: 'eHP (Scale theo Boon)',
      val: fmtNum(p.scaledEhp),
      sub: ehpSub
    },
    {
      cls: 'accent-purple',
      lbl: 'Boon Potency',
      val: Math.round(p.totalBoonPotencyPct).toLocaleString('en-US') + '%',
      sub: potencySub
    },
    {
      cls: 'accent-crimson',
      lbl: 'Curse & Quái Scale',
      val: s.totalCurses + 'C · ' + metrics.mobEhp.toFixed(1) + 'x EHP',
      sub: 'Mob Lv.' + metrics.scaleDepth + ' (Green cứu ' + s.greenNoScaleCount + ') · DMG ' + metrics.mobDmg.toFixed(1) + 'x'
    },
    {
      cls: 'accent-gold',
      lbl: 'Radiance Power',
      val: 'RP ' + metrics.radPower,
      sub: 'DR Quái: ' + Math.round(metrics.drFraction * 100) + '%/70% · HP/DMG C: ' + s.curseBuckets.HEALTH + '/' + s.curseBuckets.DAMAGE
    },
    {
      cls: 'accent-teal',
      lbl: 'Radiance Chance',
      val: Math.round(metrics.radChanceFraction * 100) + '%',
      sub: 'Tích RP×R%: ' + (metrics.radPower * metrics.radChanceFraction).toFixed(1) + ' (ảnh hưởng Time & Fail)'
    },
    {
      cls: '',
      lbl: 'Challenges & Timer',
      val: s.challengesCompleted + '/' + (s.challengesCompleted + s.remainingChallenges) + ' · ' + formatTime(s.timerSec),
      sub: 'Rem: ' + s.remainingChallenges + ' · Trần dư: ' + metrics.headroomCap + ' · Fail: ' + s.failedChallenges
    },
    {
      cls: 'accent-emerald',
      lbl: 'Pulls → Effective',
      val: s.currentPulls + 'P → ' + metrics.effectivePulls.toLocaleString('en-US'),
      sub: 'RR: ' + metrics.effRerolls + ' · ' + sacText + ' · ' + tokenBankNote
    }
  ];

  container.innerHTML = cards.map(c =>
    '<div class="stat-card ' + c.cls + '">' +
      '<div class="lbl">' + esc(c.lbl) + '</div>' +
      '<div class="val">' + c.val + '</div>' +
      '<div class="sub">' + c.sub + '</div>' +
    '</div>'
  ).join('');
}
