/* WynnLootrun Tactical Simulator v4.7 — ES Module Entry Point */
import { CALIB } from './data/calibration.js';
import { createInitialState, rerollOffer, pickOffer, selectMenuOption } from './engine/beaconLogic.js';
import { computeDerivedMetrics, evaluateChallengeHazard } from './engine/challengeEngine.js';
import { openEndChest, rerollEndChest, sacrificeEndChest, autoRollEndChest, useLootrunToken } from './engine/chestEngine.js';
import { evaluateOfferAndAdvisor } from './advisor/rerollAdvisor.js';
import { autoStep } from './advisor/autoRunner.js';
import { setWeightOverrides } from './advisor/weightEngine.js';
import { saveRunToArchive, clearSavedRuns } from './analytics/runLogger.js';
import { clearCampBank } from './analytics/campBank.js';
import { exportCurrentRunJson, exportCurrentRunCsv, exportAllArchivedRunsJson, downloadText } from './analytics/exportService.js';
import { buildAiTokenBundle } from './analytics/tokenPacker.js';
import { renderStatsHeader } from './ui/statsHeader.js';
import { renderStatusSidebar } from './ui/statusSidebar.js';
import { renderMissionNotice, renderPendingMenu } from './ui/missionModal.js';
import { renderStageBanner, renderBeaconBoard } from './ui/beaconBoard.js';
import { renderChallengeSummary } from './ui/challengeSummary.js';
import { renderChestPanel } from './ui/chestPanel.js';
import { renderWarriorBreakdown, renderRunLog } from './ui/logPanel.js';
import { executeMonteCarlo, executeAbBenchmark, drawMcCharts } from './ui/mcLab.js';
import { renderAnalyticsTab, applyCurrentReinforce, runManualChestTest } from './ui/analyticsTab.js';

let state = createInitialState({ warriorBuild: 'ASCENDANCY', castCps: 12, aoeTargets: 6, initialTokens: 0 });
let activeTab = 'play';
let lastMcReport = null;

function showError(err) {
  const box = document.getElementById('err-banner');
  if (box) {
    box.classList.remove('hidden');
    box.textContent = '⚠️ Lỗi thực thi: ' + (err && err.message ? err.message : String(err));
  }
  if (window.console && console.error) console.error(err);
}

function clearError() {
  const box = document.getElementById('err-banner');
  if (box) {
    box.classList.add('hidden');
    box.textContent = '';
  }
}

function safeRun(fn) {
  clearError();
  try {
    fn();
  } catch (err) {
    showError(err);
  }
}

function scrollToChest() {
  const el = document.getElementById('end-chest-area');
  if (el && el.scrollIntoView) el.scrollIntoView({ behavior: 'smooth', block: 'nearest' });
}

function refreshOfferHazards() {
  if (!state.currentOffer) return;
  for (const off of state.currentOffer) {
    const hz = evaluateChallengeHazard(state, off.taskType);
    off.failProb = hz.failProb;
    off.estDurationSec = hz.estDurationSec;
    off.radTimeStretchPct = hz.radTimeStretchPct;
  }
}

function handleUseToken() {
  safeRun(function() {
    useLootrunToken(state);
    renderAll();
  });
}

function renderAll() {
  const metrics = computeDerivedMetrics(state);
  const adv = evaluateOfferAndAdvisor(state);

  renderStatsHeader(document.getElementById('wb-stats-strip'), state, metrics);
  renderMissionNotice(document.getElementById('mission-notice-area'), state, function() {
    state.lastCompletedMissionNotice = null;
    renderAll();
  });
  renderStageBanner(document.getElementById('stage-banner'), state, adv, function() {
    safeRun(function() {
      rerollOffer(state);
      renderAll();
    });
  });
  renderPendingMenu(document.getElementById('menu-area'), state, function(idx) {
    safeRun(function() {
      selectMenuOption(state, idx);
      renderAll();
    });
  });
  renderChestPanel(document.getElementById('end-chest-area'), state, {
    onReroll: function() { safeRun(function() { rerollEndChest(state); renderAll(); }); },
    onSacrifice: function() { safeRun(function() { sacrificeEndChest(state); saveRunToArchive(state); renderAll(); }); },
    onAutoMythic: function() { safeRun(function() { autoRollEndChest(state, true); renderAll(); }); },
    onBurnAll: function() { safeRun(function() { autoRollEndChest(state, false); renderAll(); }); },
    onUseToken: handleUseToken,
    onNextRunWithBank: function() {
      safeRun(function() {
        state = createInitialState(getSetupOptions());
        renderAll();
      });
    },
    onSaveExport: function() {
      safeRun(function() {
        saveRunToArchive(state);
        exportCurrentRunJson(state);
        if (activeTab === 'analytics') renderAnalyticsTab(state);
      });
    }
  });
  renderChallengeSummary(document.getElementById('challenge-summary-area'), state, function() {
    state.lastChallengeSummary = null;
    renderAll();
  });
  renderBeaconBoard(document.getElementById('offer-grid'), state, adv, function(idx) {
    safeRun(function() {
      pickOffer(state, idx, { top1: adv.best ? adv.best.offer.type : null, stage: adv.stageInfo.stage });
      if (state.runEnded) saveRunToArchive(state);
      renderAll();
      if (state.runEnded) scrollToChest();
    });
  });
  renderStatusSidebar(document.getElementById('status-sidebar'), state, metrics, handleUseToken);
  renderWarriorBreakdown(document.getElementById('warrior-panel'), state, metrics);
  renderRunLog(document.getElementById('log-box'), document.getElementById('log-count'), state);

  if (activeTab === 'analytics') renderAnalyticsTab(state);
}

function getSetupOptions() {
  return {
    camp: document.getElementById('sel-camp').value,
    goal: document.getElementById('sel-goal').value,
    warriorBuild: state.warriorBuild,
    castCps: Number(document.getElementById('inp-cps').value) || 12,
    aoeTargets: Number(document.getElementById('inp-targets').value) || 6,
    initialTokens: Number(document.getElementById('sel-tokens').value) || 0,
    calibMode: state.calibMode,
    advisorMode: state.advisorMode,
    patch226: document.getElementById('chk-p226').checked,
    antiHprTrap: document.getElementById('chk-hpr').checked,
    debugRevealObscured: document.getElementById('chk-reveal').checked,
    shinyHunt: document.getElementById('chk-shiny').checked
  };
}

function setWarriorBuild(buildId) {
  state.warriorBuild = buildId;
  document.getElementById('btn-bld-asc').className = 'pill-btn' + (buildId === 'ASCENDANCY' ? ' active-gold' : '');
  document.getElementById('btn-bld-idol').className = 'pill-btn' + (buildId === 'IDOL' ? ' active-gold' : '');
  refreshOfferHazards();
  renderAll();
}

function setAdvisorMode(mode) {
  state.advisorMode = mode;
  document.getElementById('btn-adv-v268').className = 'pill-btn' + (mode === 'v268' ? ' active' : '');
  document.getElementById('btn-adv-v266').className = 'pill-btn' + (mode === 'v266' ? ' active' : '');
  renderAll();
}

function setCalibMode(mode) {
  state.calibMode = mode;
  document.getElementById('btn-cal-elite').className = 'pill-btn' + (mode === 'elite' ? ' active-emerald' : '');
  document.getElementById('btn-cal-all').className = 'pill-btn' + (mode === 'all239' ? ' active-emerald' : '');
  refreshOfferHazards();
  renderAll();
}

function switchTab(tab) {
  activeTab = tab;
  for (const t of ['play', 'mc', 'analytics']) {
    document.getElementById('tab-' + t).classList.toggle('hidden', t !== tab);
    document.getElementById('tabbtn-' + t).classList.toggle('active', t === tab);
  }
  if (tab === 'analytics') renderAnalyticsTab(state);
  if (tab === 'mc' && lastMcReport) drawMcCharts(lastMcReport);
}

function init() {
  document.getElementById('btn-bld-asc').onclick = function() { safeRun(function() { setWarriorBuild('ASCENDANCY'); }); };
  document.getElementById('btn-bld-idol').onclick = function() { safeRun(function() { setWarriorBuild('IDOL'); }); };
  document.getElementById('btn-adv-v268').onclick = function() { safeRun(function() { setAdvisorMode('v268'); }); };
  document.getElementById('btn-adv-v266').onclick = function() { safeRun(function() { setAdvisorMode('v266'); }); };
  document.getElementById('btn-cal-elite').onclick = function() { safeRun(function() { setCalibMode('elite'); }); };
  document.getElementById('btn-cal-all').onclick = function() { safeRun(function() { setCalibMode('all239'); }); };

  document.getElementById('tabbtn-play').onclick = function() { safeRun(function() { switchTab('play'); }); };
  document.getElementById('tabbtn-mc').onclick = function() { safeRun(function() { switchTab('mc'); }); };
  document.getElementById('tabbtn-analytics').onclick = function() { safeRun(function() { switchTab('analytics'); }); };

  document.getElementById('btn-new-run').onclick = function() {
    safeRun(function() {
      state = createInitialState(getSetupOptions());
      renderAll();
    });
  };
  document.getElementById('btn-auto-1').onclick = function() {
    safeRun(function() {
      autoStep(state);
      if (state.runEnded) saveRunToArchive(state);
      renderAll();
      if (state.runEnded) scrollToChest();
    });
  };
  document.getElementById('btn-auto-all').onclick = function() {
    safeRun(function() {
      if (state.runEnded) {
        autoRollEndChest(state, true);
      } else {
        let g = 0;
        while (!state.runEnded && g < 800) { autoStep(state); g++; }
        if (!state.chestOpened) openEndChest(state);
        saveRunToArchive(state);
      }
      renderAll();
      scrollToChest();
    });
  };
  document.getElementById('btn-open-chest').onclick = function() {
    safeRun(function() {
      openEndChest(state);
      saveRunToArchive(state);
      renderAll();
      scrollToChest();
    });
  };

  document.getElementById('inp-cps').onchange = function() {
    state.castCps = Math.max(3, Math.min(18, Number(this.value) || 12));
    safeRun(function() { refreshOfferHazards(); renderAll(); });
  };
  document.getElementById('inp-targets').onchange = function() {
    state.aoeTargets = Math.max(2, Math.min(15, Number(this.value) || 6));
    safeRun(function() { refreshOfferHazards(); renderAll(); });
  };
  document.getElementById('chk-reveal').onchange = function() { state.debugRevealObscured = this.checked; safeRun(renderAll); };
  document.getElementById('chk-p226').onchange = function() { state.patch226 = this.checked; safeRun(renderAll); };
  document.getElementById('chk-hpr').onchange = function() { state.antiHprTrap = this.checked; safeRun(renderAll); };
  document.getElementById('chk-shiny').onchange = function() { state.shinyHunt = this.checked; safeRun(renderAll); };

  document.getElementById('btn-run-mc').onclick = function() {
    safeRun(function() {
      const opts = getSetupOptions();
      opts.count = Number(document.getElementById('mc-count').value) || 300;
      lastMcReport = executeMonteCarlo(opts);
    });
  };
  document.getElementById('btn-run-ab').onclick = function() {
    safeRun(function() { executeAbBenchmark(getSetupOptions()); });
  };

  document.getElementById('btn-exp-json').onclick = function() { safeRun(function() { saveRunToArchive(state); exportCurrentRunJson(state); renderAnalyticsTab(state); }); };
  document.getElementById('btn-exp-csv').onclick = function() { safeRun(function() { exportCurrentRunCsv(state); }); };
  document.getElementById('btn-exp-all').onclick = function() { safeRun(function() { exportAllArchivedRunsJson(); }); };
  document.getElementById('btn-clear-archive').onclick = function() { safeRun(function() { clearSavedRuns(); renderAnalyticsTab(state); }); };
  document.getElementById('btn-clear-banks').onclick = function() { safeRun(function() { clearCampBank(); renderAll(); }); };
  document.getElementById('btn-apply-reinforce').onclick = function() {
    safeRun(function() {
      applyCurrentReinforce(state);
      renderAll();
    });
  };
  document.getElementById('btn-reset-reinforce').onclick = function() {
    safeRun(function() {
      setWeightOverrides({});
      renderAll();
    });
  };
  document.getElementById('btn-copy-ai').onclick = function() {
    safeRun(function() {
      const ta = document.getElementById('ai-prompt-preview');
      ta.select();
      if (navigator.clipboard && navigator.clipboard.writeText) {
        navigator.clipboard.writeText(ta.value);
      }
    });
  };
  document.getElementById('btn-dl-ai').onclick = function() {
    safeRun(function() {
      const b = buildAiTokenBundle(state);
      downloadText(b.promptText, 'ai_weight_analysis_prompt.md', 'text/markdown');
    });
  };
  document.getElementById('btn-dl-elite').onclick = function() { downloadText(JSON.stringify(CALIB.elite, null, 2), 'sim_model_1000plus.json', 'application/json'); };
  document.getElementById('btn-dl-all').onclick = function() { downloadText(JSON.stringify(CALIB.all239, null, 2), 'sim_model_239.json', 'application/json'); };
  document.getElementById('btn-man-chest').onclick = function() { safeRun(runManualChestTest); };

  safeRun(renderAll);
}

if (document.readyState === 'loading') {
  document.addEventListener('DOMContentLoaded', init);
} else {
  init();
}
