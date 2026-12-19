/* Left Column: Advisor Stage-Risk Banner & Interactive Beacon Offer Board (v4.4) */
import { BEACONS } from '../data/beacons.js';
import { esc } from './uiHelpers.js';

export function renderStageBanner(container, s, adv, onReroll) {
  const st = adv.stageInfo;
  container.innerHTML =
    '<div>' +
      '<div style="font-size:12px;font-weight:800;color:#fff">' +
        (s.advisorMode === 'v268'
          ? '🧠 Stage: <span style="color:var(--gold)">' + esc(st.stageLabel) + '</span> · Risk: <span style="color:' + (st.riskIndex >= 65 ? '#fca5a5' : '#6ee7b7') + '">' + st.riskIndex + '/100</span> (Surv ' + st.survivalRisk + ' / Time ' + st.timerRunwayRisk + ' / Pool ' + st.poolWindowRisk + ' / Boon ' + st.boonDestructionRisk + ') · Combo: ' + esc(st.primaryCombo) + ' (' + st.comboPower + ')'
          : '📐 Chế độ v2.6.6 Legacy 8-Axis Baseline') +
      '</div>' +
      '<div style="font-size:11px;color:var(--muted);margin-top:2px">' +
        'Rush vs Delay: <b>' + esc(adv.rushVerdict) + '</b>' +
        ' · Ngưỡng RR: <b>' + Math.round(adv.threshold) + 'đ</b>' +
        (st.opalPhase !== 'NONE' ? ' · Opal: <b>' + st.opalPhase + '</b>' : '') +
        ' · ' + esc(adv.rerollReason) +
      '</div>' +
    '</div>' +
    '<div style="display:flex;align-items:center;gap:8px">' +
      '<span class="verdict-pill ' + adv.verdictClass + '">' + esc(adv.verdict) + '</span>' +
      '<button class="btn" id="btn-reroll" ' + (s.beaconRerolls <= 0 || s.runEnded || s.pendingMenu ? 'disabled' : '') + '>🎲 Reroll (' + s.beaconRerolls + ')</button>' +
    '</div>';

  const btn = container.querySelector('#btn-reroll');
  if (btn) btn.onclick = onReroll;
}

function tierBadgeClass(t) {
  if (t === 'S+') return 'tier-sp';
  if (t === 'S') return 'tier-s';
  if (t === 'A') return 'tier-a';
  if (t === 'B') return 'tier-b';
  if (t === 'C') return 'tier-c';
  return 'tier-avoid';
}

export function renderBeaconBoard(container, s, adv, onPickOffer) {
  const bestIndex = adv.best ? adv.best.offer.index : -1;
  container.innerHTML = adv.scored.map(item => {
    const off = item.offer;
    const bMeta = BEACONS[off.type];
    const hideDetails = off.obscured && !s.debugRevealObscured;
    const isRank1 = off.index === bestIndex;
    const cardCls = 'beacon-card' + (isRank1 ? ' rank-1' : '') + (off.vibrant && !hideDetails ? ' vibrant' : '') + (hideDetails ? ' obscured' : '');

    const titleText = hideDetails
      ? '❓ Obscured Beacon (' + esc(off.obscureSource) + ')'
      : (off.vibrant ? '✨ Vibrant ' : '') + esc(bMeta.name) + ' (T' + (off.tier + 1) + ')';
    const titleColor = hideDetails ? '#a1a1aa' : bMeta.color;
    const descText = hideDetails
      ? 'Màu & Tier bị che ẩn — tự giải mã sau khi hoàn thành challenge.'
      : esc(bMeta.tiers[off.tier]) + ' · ' + esc(bMeta.desc);

    const tagsHtml = hideDetails
      ? '<span class="tag">OBSCURED</span>'
      : item.tags.map(t => '<span class="tag tag-good">' + esc(t) + '</span>').join('') +
        item.warnings.map(w => '<span class="tag tag-warn">' + esc(w) + '</span>').join('');

    const bdHtml = item.terms.map(t => {
      const lCol = t.layer === 'ovr' ? '#fcd34d' : (t.layer === 'stage' ? '#7dd3fc' : (t.layer === 'syn' ? '#e9d5ff' : '#a1a1aa'));
      return '<div class="bd-row">' +
        '<span style="color:' + lCol + '">' + esc(t.label) + '</span>' +
        '<span style="color:' + (t.delta >= 0 ? '#6ee7b7' : '#fca5a5') + '">' + (t.delta >= 0 ? '+' : '') + t.delta + '</span>' +
      '</div>';
    }).join('');

    const failPct = (off.failProb * 100).toFixed(1);
    const failColor = off.failProb >= 0.12 ? '#fca5a5' : (off.failProb >= 0.05 ? '#fcd34d' : '#6ee7b7');
    const sTier = item.scoreTier || 'B';

    return '<div class="' + cardCls + '">' +
      '<div>' +
        '<div class="b-head">' +
          '<div class="b-name" style="color:' + titleColor + '">' + (isRank1 ? '🏆 ' : '') + titleText + '</div>' +
          '<div style="display:flex;align-items:center;gap:4px">' +
            '<span class="tier-badge ' + tierBadgeClass(sTier) + '">' + esc(sTier) + '</span>' +
            '<div class="b-score">' + item.totalScore + 'đ</div>' +
          '</div>' +
        '</div>' +
        '<div style="font-size:11px;color:#d4d4d8;margin:4px 0">' + descText + '</div>' +
        '<div class="b-tags">' + tagsHtml + '</div>' +
      '</div>' +
      '<div>' +
        '<div class="b-meta" style="margin-bottom:6px">' +
          '<span>' + esc(off.taskType) + ' · ~' + off.estDurationSec + 's' + (off.radTimeStretchPct > 0 ? ' (+' + off.radTimeStretchPct + '% Rad%)' : '') + '</span>' +
          '<span style="color:' + failColor + ';font-weight:700">Fail ' + failPct + '%</span>' +
        '</div>' +
        '<details class="bd-details"><summary>🔍 Chi tiết 6-Layer Weight (' + item.terms.length + ')</summary><div class="bd-list">' + bdHtml + '</div></details>' +
        '<button class="btn ' + (isRank1 ? 'btn-emerald' : '') + '" style="width:100%;margin-top:7px" data-oidx="' + off.index + '" ' + (s.runEnded || s.pendingMenu ? 'disabled' : '') + '>Chọn Beacon #' + (off.index + 1) + '</button>' +
      '</div>' +
    '</div>';
  }).join('');

  container.querySelectorAll('button[data-oidx]').forEach(btn => {
    btn.onclick = function() {
      onPickOffer(Number(btn.getAttribute('data-oidx')));
    };
  });
}
