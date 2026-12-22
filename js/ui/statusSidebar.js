/* Right Sidebar: TOP = Remain + Token/Bank + Mission Trackers, BOTTOM = Active/Complete Gray & Crimson (v4.3) */
import { MISSIONS, formatObjective } from '../data/missions.js';
import { TRIALS } from '../data/trials.js';
import {
  MAX_TOKENS_PER_RUN, effectiveChoices, formatTime,
  hasMission, isSideHustleActive, maxMissionSlots, maxUses, totalTrialsTaken
} from '../engine/state.js';
import { getCampBank } from '../analytics/campBank.js';
import { esc } from './uiHelpers.js';

export function renderStatusSidebar(container, s, metrics, onUseToken) {
  const monoCols = Object.entries(s.monoObscuredColors || {});
  const monoHtml = monoCols.length > 0
    ? '<div class="remain-row" style="border-color:#6b21a8"><span style="color:#e9d5ff">🎭 Mono Ẩn Màu</span><span class="remain-val" style="font-size:11px;color:#e9d5ff">' +
        monoCols.map(([k, v]) => k + '(' + v + 'ch)').join(', ') + '</span></div>'
    : '';

  const optHtml = (hasMission(s, 'OPTIMISM') && s.optimismExcluded && s.optimismExcluded.length > 0)
    ? '<div class="remain-row" style="border-left:3px solid #38bdf8"><span style="color:#7dd3fc">🚫 Optimism Đã Loại</span><span class="remain-val" style="font-size:10.5px;color:#7dd3fc">' +
        esc(s.optimismExcluded.join(', ')) + '</span></div>'
    : '';

  // Compact Mission Passive Trackers (only shown when relevant mission is active)
  const trackers = [];
  if (hasMission(s, 'TRAINING_ARC')) trackers.push('🟣 Training Arc: +' + (s.trainingArcVioletBonus || 0) + '/15P');
  if (hasMission(s, 'INTEREST_SCHEME')) trackers.push('🟡 Interest: +' + (s.interestSchemeYellowBonus || 0) + '/15 Chest');
  if (hasMission(s, 'HOARDER')) trackers.push('🎒 Hoarder: ' + (s.hoarderFlyingChestsAcc || 0) + '/8');
  if (hasMission(s, 'BACKUP_BEAT')) trackers.push('🎵 Backup: ' + (s.backupBeatTimeAcc || 0) + '/300s');
  if (hasMission(s, 'RADIANT_HUNTER')) trackers.push('✨ RadHunt: ' + (s.radiantHunterPullsAcc || 0) + '/15P');
  if (hasMission(s, 'GOURMAND') && (s.gourmandBonusChoices || 0) > 0) trackers.push('🍽️ Gourmand: ' + effectiveChoices(s) + '/6 Ch');
  if (hasMission(s, 'TEMPORAL_SPUR') && isSideHustleActive(s)) trackers.push('⏸️ Temporal Spur: Tạm tắt (Side Hustle)');
  if ((s.flyingChestItemsFound || 0) > 0) trackers.push('📦 Flying Loot: ' + s.flyingChestItemsFound + ' đồ' + ((s.jesterProcsTotal || 0) > 0 ? ' (🃏+' + s.jesterProcsTotal + 'P)' : ''));
  if (s.shinyHunt) trackers.push('✨ Mode: Săn Shiny (Ưu tiên Sac S=1..4)');

  const trackersHtml = trackers.length > 0
    ? '<div style="display:flex;flex-wrap:wrap;gap:4px;margin:6px 0 2px">' +
        trackers.map(t => '<span class="chip" style="font-size:10px">' + esc(t) + '</span>').join('') +
      '</div>'
    : '';

  const bankEntry = getCampBank(s.camp);
  const canUseToken = (s.tokensUsed || 0) < MAX_TOKENS_PER_RUN && !(s.chestState && s.chestState.sacrificed);
  const sacPct = (metrics.sacrificeRetentionRatio * 100).toFixed(1);
  const sacInfo = metrics.effSac > 0
    ? (metrics.effSac + 'x (' + metrics.effSac + '/' + (metrics.effSac + 1) + ' = ' + sacPct + '% → +' + metrics.sacrificeBankedPulls + 'P)')
    : '0 (0%)';

  const remainBlock =
    '<div class="panel">' +
      '<div class="panel-title"><span>⏱️ Trạng Thái Remain &amp; Buff</span><span style="font-size:10px;color:var(--muted)">Ch: ' + effectiveChoices(s) + '/6 · Aqua: ' + s.aquaStacks + '/3 · RR: ' + s.beaconRerolls + '</span></div>' +
      '<div class="remain-row" style="border-left:3px solid #ef4444">' +
        '<span style="color:#fca5a5">🔴 Red Remain</span>' +
        '<span class="remain-val" style="color:#fca5a5">' + s.redRemaining + ' ch</span>' +
      '</div>' +
      '<div class="remain-row" style="border-left:3px solid #fb923c">' +
        '<span style="color:#fdba74">🟠 Orange Remain</span>' +
        '<span class="remain-val" style="color:#fdba74">' + s.orangeRemaining + ' ch' + (s.orangeStacks.length ? ' [' + s.orangeStacks.join(',') + ']' : '') + '</span>' +
      '</div>' +
      '<div class="remain-row" style="border-left:3px solid #f59e0b">' +
        '<span style="color:#fcd34d">🌈 Rainbow Remain</span>' +
        '<span class="remain-val" style="color:#fcd34d">' + s.rainbowRemaining + ' ch</span>' +
      '</div>' +
      '<div class="remain-row" style="border-left:3px solid ' + (s.requiemRemainingSec > 0 ? '#10b981' : '#3f3f46') + '">' +
        '<span style="color:' + (s.requiemRemainingSec > 0 ? '#6ee7b7' : 'var(--muted)') + '">🛡️ Requiem Remain</span>' +
        '<span class="remain-val" style="color:' + (s.requiemRemainingSec > 0 ? '#6ee7b7' : 'var(--muted)') + '">' + (s.requiemRemainingSec > 0 ? formatTime(s.requiemRemainingSec) : 'Tắt') + '</span>' +
      '</div>' +
      monoHtml +
      optHtml +
      trackersHtml +
      '<div style="border-top:1px solid var(--border);margin-top:8px;padding-top:8px">' +
        '<div class="remain-row" style="border-left:3px solid #2dd4bf">' +
          '<span style="color:#5eead4">🎟️ Lootrun Token</span>' +
          '<span class="remain-val" style="color:#5eead4">' + (s.tokensUsed || 0) + ' / ' + MAX_TOKENS_PER_RUN + '</span>' +
        '</div>' +
        '<button class="btn btn-emerald" id="btn-sidebar-token" style="width:100%;margin-bottom:6px" ' + (canUseToken ? '' : 'disabled') + '>🎟️ Dùng 1 Token (+1 End RR &amp; +10 Pulls)</button>' +
        '<div class="remain-row" style="border-left:3px solid #c084fc">' +
          '<span style="color:#e9d5ff">🩸 Sacrifice Retain</span>' +
          '<span class="remain-val" style="font-size:11px;color:#e9d5ff">' + sacInfo + '</span>' +
        '</div>' +
        '<div style="font-size:10.5px;color:var(--muted);padding:2px 2px 0">🏦 Camp Bank (' + esc(s.camp) + '): <b>' + bankEntry.bankedPulls + 'P</b>' + (s.bankedPullsFromPrevRun > 0 ? ' (đã nạp +' + s.bankedPullsFromPrevRun + 'P vào run này)' : '') + '</div>' +
      '</div>' +
    '</div>';

  let activeGrayHtml = '<div style="font-size:11px;color:var(--muted);margin-bottom:8px">Chưa có Active Gray (Mission đang chạy)</div>';
  if (s.activeMission) {
    const am = s.activeMission;
    const pct = Math.min(100, Math.round((am.progress / Math.max(1, am.target)) * 100));
    activeGrayHtml =
      '<div style="padding:8px;border-radius:7px;background:var(--panel-2);border:1px solid var(--emerald);margin-bottom:8px">' +
        '<div style="display:flex;justify-content:space-between;font-size:12px;font-weight:800;color:#6ee7b7">' +
          '<span>⬜ Active Gray: ' + esc(am.name) + '</span><span>' + am.progress + '/' + am.target + '</span>' +
        '</div>' +
        '<div style="font-size:11px;margin-top:2px">' + esc(formatObjective(am.objType, am.target)) + '</div>' +
        '<div class="prog-wrap"><div class="prog-fill" style="width:' + pct + '%"></div></div>' +
        '<div style="font-size:10px;color:var(--muted)">' + esc(am.desc) + '</div>' +
      '</div>';
  }

  const compGrayChips = s.completedMissions.length > 0
    ? s.completedMissions.map(id => '<span class="chip chip-emerald" title="' + esc(MISSIONS[id].desc) + '">' + esc(MISSIONS[id].name) + '</span>').join(' ')
    : '<span style="font-size:11px;color:var(--muted)">Chưa hoàn thành Mission nào</span>';

  let activeCrimsonHtml = '<div style="font-size:11px;color:var(--muted);margin-bottom:6px">Chưa có Active Crimson (Trial đang chạy)</div>';
  if (s.activeTrial) {
    const at = s.activeTrial;
    const pct = at.objType === 'END_CHALS' ? 100 : Math.min(100, Math.round((at.progress / Math.max(1, at.target)) * 100));
    const progText = at.objType === 'END_CHALS' ? 'Tới hết run' : (at.progress + '/' + at.target);
    activeCrimsonHtml =
      '<div style="padding:8px;border-radius:7px;background:var(--panel-2);border:1px solid var(--crimson);margin-bottom:8px">' +
        '<div style="display:flex;justify-content:space-between;font-size:12px;font-weight:800;color:#fca5a5">' +
          '<span>🟥 Active Crimson: ' + esc(at.name) + '</span><span>' + progText + '</span>' +
        '</div>' +
        '<div style="font-size:11px;margin-top:2px">' + (at.objType === 'END_CHALS' ? 'Chạy đến khi kết thúc run (+1 End RR/chall, -300s/chall)' : esc(formatObjective(at.objType, at.target))) + '</div>' +
        '<div class="prog-wrap"><div class="prog-fill crimson" style="width:' + pct + '%"></div></div>' +
        '<div style="font-size:10px;color:#fca5a5">' + esc(at.desc) + '</div>' +
      '</div>';
  }

  const compCrimsonChips = s.completedTrials.length > 0
    ? s.completedTrials.map(id => '<span class="chip chip-gold" title="' + esc(TRIALS[id].desc) + '">' + esc(TRIALS[id].name) + '</span>').join(' ')
    : '<span style="font-size:11px;color:var(--muted)">Chưa hoàn thành Trial nào</span>';

  const grayGate = (s.challengesCompleted >= 5 && s.freeMissionC4Done) ? 'MỞ' : 'Sau C4+M1';
  const crimGate = ((s.challengesCompleted >= 20 && s.challengesCompleted <= 70) || hasMission(s, 'KINGS_COURT')) ? 'MỞ' : 'C20–70';

  const grayCrimsonBlock =
    '<div class="panel">' +
      '<div class="panel-title"><span>📜 Gray (Mission) &amp; Crimson (Trial)</span></div>' +
      activeGrayHtml +
      '<div style="display:flex;justify-content:space-between;align-items:center;font-size:10.5px;color:var(--muted);margin-bottom:4px">' +
        '<span>COMPLETE GRAY (' + s.completedMissions.length + '/' + maxMissionSlots(s) + ') · Gate: ' + grayGate + '</span>' +
        '<span class="' + (s.greySkipCount > 14 ? 'chip-dead' : '') + '">Skip: ' + s.greySkipCount + '/14</span>' +
      '</div>' +
      '<div style="display:flex;flex-wrap:wrap;gap:5px;margin-bottom:10px">' + compGrayChips + '</div>' +
      '<div style="border-top:1px solid var(--border);padding-top:9px;margin-top:4px">' +
        activeCrimsonHtml +
        '<div style="display:flex;justify-content:space-between;align-items:center;font-size:10.5px;color:var(--muted);margin-bottom:4px">' +
          '<span>CRIMSON TRIALS (' + totalTrialsTaken(s) + '/' + maxUses(s, 'CRIMSON') + ') · Gate: ' + crimGate + '</span>' +
          '<span class="' + (s.crimsonSkipCount >= 7 ? 'chip-dead' : '') + '">Skip: ' + s.crimsonSkipCount + '/7</span>' +
        '</div>' +
        '<div style="display:flex;flex-wrap:wrap;gap:5px">' + compCrimsonChips + '</div>' +
      '</div>' +
    '</div>';

  container.innerHTML = remainBlock + grayCrimsonBlock;

  const btnTok = container.querySelector('#btn-sidebar-token');
  if (btnTok && onUseToken) btnTok.onclick = onUseToken;
}
