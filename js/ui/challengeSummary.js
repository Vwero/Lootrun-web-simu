/* Post-Challenge Wynncraft Chat Summary Panel (Pulls, Mob Buffs, Curses Added/Removed, Complete Chaos) */
import { CURSE_LABELS } from '../engine/state.js';
import { esc } from './uiHelpers.js';

export function renderChallengeSummary(container, s, onDismiss) {
  const sum = s.lastChallengeSummary;
  if (!sum) {
    container.innerHTML = '';
    return;
  }

  const pullWord = Math.abs(sum.pullsDelta) === 1 ? 'Reward Pull' : 'Reward Pulls';
  const pullText = sum.pullsDelta >= 0
    ? ('[+' + sum.pullsDelta + ' ' + pullWord + ']')
    : ('[' + sum.pullsDelta + ' ' + pullWord + ']');
  const pullColor = sum.pullsDelta > 0 ? '#e4e4e7' : (sum.pullsDelta < 0 ? '#fca5a5' : '#9ca3af');

  let mobBuffHtml = '';
  if (sum.mobScaled) {
    mobBuffHtml =
      '<div class="wc-line">[+' + sum.mobDmgAddedPct + '% Mob Damage]</div>' +
      '<div class="wc-line">[+' + sum.mobHpAddedPct + '% Mob Health]</div>';
  } else {
    mobBuffHtml =
      '<div class="wc-line wc-safe">[+0% Mob Damage / Health — ' + esc(sum.noScaleReason) + ']</div>';
  }

  const extraHtml = (sum.extraLines || []).map(l => {
    const cls = l.cls === 'fail' ? 'wc-fail' : (l.cls === 'curse' ? 'wc-curse-txt' : (l.cls === 'good' ? 'wc-safe' : 'wc-gold'));
    return '<div class="wc-line ' + cls + '">' + esc(l.text) + '</div>';
  }).join('');

  let cursesBlockHtml = '';
  const hasAdded = sum.cursesAdded && sum.cursesAdded.length > 0;
  const hasRemoved = sum.cursesRemoved && sum.cursesRemoved.length > 0;
  if (hasAdded || hasRemoved) {
    const addedLines = hasAdded
      ? sum.cursesAdded.map(c => {
          const lbl = (CURSE_LABELS[c.key] && CURSE_LABELS[c.key].add) || ('[+' + c.key + ']');
          const src = c.source ? ' <span style="font-size:10px;color:#e879f9">(' + esc(c.source) + ')</span>' : '';
          return '<div class="wc-curse-row">' + esc(lbl) + src + '</div>';
        }).join('')
      : '<div class="wc-curse-row" style="opacity:0.45">—</div>';

    const removedLines = hasRemoved
      ? sum.cursesRemoved.map(c => {
          const lbl = (CURSE_LABELS[c.key] && CURSE_LABELS[c.key].remove) || ('[-' + c.key + ']');
          return '<div class="wc-cleanse-row">' + esc(lbl) + '</div>';
        }).join('')
      : '<div class="wc-cleanse-row" style="opacity:0.45">—</div>';

    cursesBlockHtml =
      '<div class="wc-curses-grid">' +
        '<div class="wc-curses-col">' +
          '<div class="wc-curses-title">Curses' + (hasAdded ? ' (+' + sum.cursesAdded.length + ')' : '') + '</div>' +
          addedLines +
        '</div>' +
        '<div class="wc-curses-col">' +
          '<div class="wc-cleanse-title">Cleansed' + (hasRemoved ? ' (-' + sum.cursesRemoved.length + ')' : '') + '</div>' +
          removedLines +
        '</div>' +
      '</div>';
  }

  let chaosHtml = '';
  if (sum.completeChaos) {
    const cc = sum.completeChaos;
    chaosHtml =
      '<div class="wc-chaos-box">' +
        '<div class="wc-chaos-title">Complete Chaos</div>' +
        '<div class="wc-chaos-beacon" style="color:' + esc(cc.color) + '">' + esc(cc.title) + '</div>' +
        '<div class="wc-chaos-desc">' + esc(cc.effectText) + '</div>' +
      '</div>';
  }

  const statusBadge = sum.failed
    ? '<span class="tag tag-warn">FAIL · -' + sum.timeSpent + 's</span>'
    : '<span class="tag tag-good">PASS · -' + sum.timeSpent + 's</span>';

  container.innerHTML =
    '<div class="wc-summary-panel ' + (sum.failed ? 'wc-panel-fail' : '') + '">' +
      '<div class="wc-summary-head">' +
        '<div>' +
          '<span style="font-weight:800;color:' + esc(sum.beaconColor) + '">C' + sum.challengeNumber + ' · ' + esc(sum.beaconTitle) + '</span> ' +
          '<span style="font-size:11px;color:var(--muted)">(' + esc(sum.taskType) + ')</span> ' +
          statusBadge +
        '</div>' +
        '<button class="btn" id="btn-dismiss-summary" style="padding:2px 7px;font-size:11px">✖</button>' +
      '</div>' +
      '<div class="wc-center-block">' +
        '<div class="wc-line" style="color:' + pullColor + ';font-weight:700">' + pullText + '</div>' +
        mobBuffHtml +
        extraHtml +
      '</div>' +
      cursesBlockHtml +
      chaosHtml +
    '</div>';

  const btn = container.querySelector('#btn-dismiss-summary');
  if (btn) btn.onclick = onDismiss;
}
