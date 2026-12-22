/* Stage-Aware & Risk-Adaptive Weight Overlay (Port of StageRiskWeightOverlay.java — v4.7) */
import { effectiveChoices, hasMission, hasTrialDone, isSideHustleActive, maxUses, totalTrialsTaken } from '../engine/state.js';
import { computeDerivedMetrics } from '../engine/challengeEngine.js';
import { DEFAULT_WEIGHTS, isFrumaCamp } from './weightsConfig.js';
import {
  hasAnyCurseClear, isChallengeEmergencySave, isGreenTimerEmergency, isRedLowTimer, isWhiteAquaBoosted,
  isProtectedDeleteTarget, isSafeDarkGrayDeleteTarget, computeDarkGrayForcedBadDeleteProb, offeredEffectiveTier
} from './synergyMatrix.js';
import { applyCycleWeights } from './beaconCycleController.js';
import { applyAquaAndScarcity } from './aquaAndScarcity.js';

export function isStageExpendableForDarkGray(missionId, s, stage, w) {
  if (!missionId || !s || !stage) return false;
  if (isProtectedDeleteTarget(missionId, s, w)) return false;
  if (isSafeDarkGrayDeleteTarget(missionId, s, w)) return true;
  if (missionId === 'OSTINATO' && ((s.blueUsed || 0) >= 26 || (s.challengesCompleted >= 80 && (s.blueUsed || 0) >= 20))) return true;
  if (stage.stage === 'MID_3_CONSOLIDATE' && stage.comboPower < 65) {
    return missionId === 'OPTIMISM' || missionId === 'GOURMAND' ||
      (missionId === 'BACKUP_BEAT' && s.beaconRerolls >= 4) ||
      (missionId === 'HIGH_SPIRITS' && s.rainbowRemaining > 0);
  }
  return false;
}

function expendableDarkGrayTargets(s, stage, w) {
  const out = new Set();
  for (const mid of (s.completedMissions || [])) {
    if (isStageExpendableForDarkGray(mid, s, stage, w)) out.add(mid);
  }
  return out;
}

function advancesHeldMission(beaconId, s, w) {
  if (!s.activeMission) return false;
  const ot = s.activeMission.objType;
  if (ot === 'BLUE_BEACONS') return beaconId === 'BLUE';
  if (ot === 'PURPLE_OR_BLUE') return beaconId === 'PURPLE' || beaconId === 'BLUE';
  if (ot === 'GAIN_PULLS') return beaconId === 'PURPLE' || beaconId === 'VIOLET';
  if (ot === 'GAIN_CURSES') return beaconId === 'PURPLE' || (beaconId === 'VIOLET' && !hasMission(s, 'EXORCIST'));
  if (ot === 'GAIN_TIME') return beaconId === 'GREEN';
  if (ot === 'OPEN_CHESTS') return w.yellowAllowNormalChestMissionRush && beaconId === 'YELLOW';
  return false;
}

export function applyStageOverlayToBeacon(baseResult, offer, s, stage, wCfg) {
  if (!baseResult || baseResult.locked || !stage || !offer) return baseResult;
  const w = wCfg || DEFAULT_WEIGHTS;
  const beaconId = offer.type;
  const tier = offer.tier;
  const m = computeDerivedMetrics(s);
  const rem = Math.max(0, s.remainingChallenges || 0);
  const c = Math.max(0, s.challengesCompleted || 0);
  const choices = effectiveChoices(s);
  const headroom = m.headroomCap;
  const emergencyChal = isChallengeEmergencySave(s, headroom);
  const lowTimer = isGreenTimerEmergency(s, w);
  const redLowTimer = isRedLowTimer(s, w);
  const maxSat = (s.aquaStacks || 0) >= 3 || (s.rainbowRemaining > 0 && (s.aquaStacks || 0) >= 2);
  const potency = m.totalBoonPotencyPct;

  const addedTerms = [];
  const addedTags = [];
  const addedWarnings = [];

  // 1. Early C4 Gray Hold: cancel Axis 8 rush so non-setup C4 mission stays uncompleted
  if (stage.holdActiveC4Mission && s.activeMission && rem > 2) {
    const axis8 = baseResult.axisContributions[7] || 0;
    if (advancesHeldMission(beaconId, s, w) && axis8 > 0.01) {
      addedTerms.push({ label: '[Stage: Hold C4 Gray]', delta: -axis8, layer: 'stage' });
      addedWarnings.push('Giữ C4 Mission chưa xong để tránh Gray chiếm slot setup');
    }
  }

  // 2. Stage-specific Beacon Shaping
  if (stage.stage === 'EARLY_SETUP') {
    if (beaconId === 'ORANGE' && choices < 6) {
      addedTerms.push({ label: '[Stage: Early Push 6 Choices]', delta: 26.0, layer: 'stage' });
      addedTags.push('EARLY 6-CHOICE');
    } else if (beaconId === 'PINK' && rem !== 1) {
      addedTerms.push({ label: '[Stage: Early Reroll Bank]', delta: 18.0, layer: 'stage' });
      addedTags.push('EARLY REROLL BANK');
    } else if (beaconId === 'AQUA' && rem > 2 && !maxSat) {
      addedTerms.push({ label: '[Lookahead: Early Aqua -> White/Rainbow]', delta: 14.0, layer: 'stage' });
    } else if (beaconId === 'WHITE' && headroom > 0 && (tier >= 2 || s.aquaStacks >= 2)) {
      addedTerms.push({ label: '[Stage: Early White Runway]', delta: 20.0, layer: 'stage' });
    } else if (beaconId === 'RAINBOW' && c >= 10 && s.rainbowRemaining === 0 && rem > 2) {
      addedTerms.push({ label: '[Stage: Early Activate Rainbow]', delta: 20.0, layer: 'stage' });
    }
  } else if (stage.stage === 'MID_1_TRANSITION' || stage.stage === 'MID_2_TRIAL_WINDOW' || stage.stage === 'MID_3_CONSOLIDATE') {
    if (stage.missingRainbowDebt && !(stage.rainbowRefreshNeeded && rem > 4) && beaconId === 'RAINBOW' && rem > 2) {
      addedTerms.push({ label: '[Debt: Recover Missing Rainbow]', delta: 32.0, layer: 'stage' });
      addedTags.push('MISSING RAINBOW DEBT');
    }
    if (stage.missingRunwayDebt && !stage.lowRunwayWarning && !stage.lowRunwayCritical && headroom > 0) {
      if (beaconId === 'WHITE') addedTerms.push({ label: '[Debt: Recover Challenge Runway]', delta: 26.0, layer: 'stage' });
      else if (beaconId === 'RED' && !redLowTimer) addedTerms.push({ label: '[Debt: Red Runway Recovery]', delta: 18.0, layer: 'stage' });
    }
    if (!stage.lowRunwayCritical) {
      if (beaconId === 'BLUE') {
        if (stage.stage === 'MID_1_TRANSITION' && potency < 400) {
          addedTerms.push({ label: '[Stage: Mid1 Push 400% Potency]', delta: 24.0, layer: 'stage' });
          addedTags.push('PUSH 400% POTENCY');
        } else if (potency < 800) {
          addedTerms.push({
            label: stage.stage === 'MID_3_CONSOLIDATE' ? '[Stage: Mid3 Push 800% Floor]' : '[Stage: Build Toward 800%]',
            delta: stage.stage === 'MID_3_CONSOLIDATE' ? 22.0 : 12.0,
            layer: 'stage'
          });
        }
      }
      if (beaconId === 'AQUA' && rem > 2 && !maxSat) {
        if (stage.stage === 'MID_2_TRIAL_WINDOW' && totalTrialsTaken(s) < maxUses(s, 'CRIMSON') && offeredEffectiveTier(s, 'CRIMSON') < 2) {
          addedTerms.push({ label: '[Lookahead: Aqua -> Crimson 1/4]', delta: 16.0, layer: 'stage' });
        } else if ((stage.stage === 'MID_1_TRANSITION' || stage.stage === 'MID_3_CONSOLIDATE') && potency < 800 && c >= 10) {
          addedTerms.push({ label: '[Lookahead: Aqua -> Blue Potency]', delta: 14.0, layer: 'stage' });
        }
      }
    }
    if (stage.madmanCurseTargetActive && ((beaconId === 'PURPLE' && rem > 1) || (beaconId === 'VIOLET' && !hasMission(s, 'EXORCIST')))) {
      addedTerms.push({ label: '[Stage: Push >=8 Curses (Madman)]', delta: 14.0, layer: 'stage' });
      addedTags.push('MADMAN 8-CURSE');
    }
    if (stage.stage === 'MID_3_CONSOLIDATE' && beaconId === 'DARK_GRAY') {
      const exp = expendableDarkGrayTargets(s, stage, w);
      if (exp.size > 0) {
        const fb = computeDarkGrayForcedBadDeleteProb(s, tier, exp);
        if (fb <= 0) { addedTerms.push({ label: '[Stage: Mid3 Dark Gray Cycle]', delta: 24.0, layer: 'stage' }); addedTags.push('CYCLE MISSION SLOT'); }
        else if (fb <= 0.20) addedTerms.push({ label: '[Stage: Mid3 Dark Gray Cycle (Partial)]', delta: 8.0, layer: 'stage' });
      }
    }
  } else if (stage.stage === 'LATE_FULL_COMBO') {
    if (beaconId === 'PURPLE' && stage.primaryCombo === 'PORPHY_CARRY') addedTerms.push({ label: '[Combo: Cycle Porphy Purple]', delta: 16.0, layer: 'stage' });
    else if (beaconId === 'VIOLET' && stage.primaryCombo === 'VIOLET_TIME_LOOP') addedTerms.push({ label: '[Combo: Cycle Violet Time Loop]', delta: 22.0, layer: 'stage' });
    else if (beaconId === 'YELLOW' && stage.primaryCombo === 'GREED_CHEST_LOOP') addedTerms.push({ label: '[Combo: Cycle Greed Yellow]', delta: 22.0, layer: 'stage' });
    else if (beaconId === 'GREEN' && stage.primaryCombo === 'CHRONO_GREEN_LOOP') addedTerms.push({ label: '[Combo: Cycle Chrono Green]', delta: 18.0, layer: 'stage' });
    if (headroom > 0 && rem <= 12 && !redLowTimer && beaconId === 'RED') {
      addedTerms.push({ label: '[Stage: Push Late C100 Runway]', delta: 10.0, layer: 'stage' });
    }
  } else if (stage.stage === 'LATE_SEMI_COMBO') {
    if (beaconId === 'BLUE') {
      addedTerms.push({ label: potency < 800 ? '[Risk: Low Potency Defense]' : '[Stage: Semi-Combo Stability]', delta: potency < 800 ? 18.0 : 10.0, layer: 'stage' });
    } else if (beaconId === 'GREEN') {
      addedTerms.push({ label: '[Stage: Semi-Combo Timer Margin]', delta: 10.0, layer: 'stage' });
    } else if ((beaconId === 'PURPLE' || (beaconId === 'VIOLET' && !hasMission(s, 'EXORCIST'))) && stage.survivalRisk >= 24 && !hasMission(s, 'BALANCING_ACT')) {
      addedTerms.push({ label: '[Risk: Dampen Semi-Combo Curse Spike]', delta: -14.0, layer: 'stage' });
    }
  } else if (stage.stage === 'LATE_SALVAGE_BAILOUT') {
    if (beaconId === 'PURPLE') addedTerms.push({ label: '[Stage: Salvage Purple Bailout]', delta: 48.0, layer: 'stage' });
    else if (beaconId === 'VIOLET' && (hasMission(s, 'EXORCIST') || hasMission(s, 'TRAINING_ARC'))) addedTerms.push({ label: '[Stage: Salvage Violet Pulls]', delta: 30.0, layer: 'stage' });
    else if (['ORANGE', 'PINK', 'AQUA', 'GRAY', 'DARK_GRAY', 'RAINBOW'].includes(beaconId)) {
      addedTerms.push({ label: '[Stage: Bailout Skip Long Horizon]', delta: -45.0, layer: 'stage' });
      addedWarnings.push('Bailout — lấy Purple và kết thúc run');
    } else if ((beaconId === 'RED' || beaconId === 'WHITE') && !emergencyChal && rem > 2) {
      addedTerms.push({ label: '[Stage: Bailout Do Not Extend]', delta: -38.0, layer: 'stage' });
      addedWarnings.push('Bailout — không kéo dài run yếu');
    } else if (lowTimer && beaconId === 'GREEN') {
      addedTerms.push({ label: '[Risk: Avoid Timeout Before Cashout]', delta: 8.0, layer: 'stage' });
    }
  }

  // 3. Cross-Stage Crimson Filter (Skip Crimson 1/2, Priority 1/4)
  if (beaconId === 'CRIMSON' && stage.stage !== 'EARLY_SETUP' && stage.stage !== 'LATE_SALVAGE_BAILOUT') {
    const forced = (s.crimsonSkipCount || 0) >= 5 || c >= 62;
    if (tier === 0 && !forced) {
      addedTerms.push({ label: '[Stage: Skip Crimson 1/2]', delta: -68.0, layer: 'stage' });
      addedWarnings.push('Bỏ qua Crimson 1/2 (đợi 1/3 hoặc 1/4)');
    } else if (tier >= 2) {
      addedTerms.push({ label: '[Stage: Priority Crimson 1/4]', delta: 26.0, layer: 'stage' });
      addedTags.push('PRIORITY CRIMSON 1/4');
    } else if (tier === 1) {
      addedTerms.push({ label: '[Stage: Solid Crimson 1/3]', delta: 8.0, layer: 'stage' });
    }
  }

  // 4. 14-Trial Rush vs Delay Modulation
  if (s.activeTrial && stage.stage !== 'LATE_SALVAGE_BAILOUT') {
    const tid = s.activeTrial.id;
    const posture = stage.trialPosture;
    const axis8 = baseResult.axisContributions[7] || 0;
    const curseB = (beaconId === 'PURPLE' && rem > 1) || (beaconId === 'VIOLET' && !hasMission(s, 'EXORCIST'));
    const pullB = beaconId === 'PURPLE' || beaconId === 'VIOLET';

    if (tid === 'SPREZZATURA' && curseB) {
      if (posture === 'DELAY_FARM') {
        addedTerms.push({ label: '[Trial: Delay Sprezzatura Rerolls]', delta: -28.0, layer: 'stage' });
        addedWarnings.push('Hoãn Curse để farm Sprezzatura End RR');
      } else if (posture === 'RUSH') {
        addedTerms.push({ label: '[Trial: Finish Sprezzatura Now]', delta: 22.0, layer: 'stage' });
      }
    } else if (tid === 'TREASURY_BILL' && pullB) {
      if (posture === 'DELAY_FARM') {
        if (axis8 > 0.01) addedTerms.push({ label: '[Trial: Cancel Pull Rush (Treasury Delay)]', delta: -axis8, layer: 'stage' });
        addedTerms.push({ label: '[Trial: Delay Treasury Bill Setup]', delta: -26.0, layer: 'stage' });
        addedWarnings.push('Setup trước khi +60% Pulls kích hoạt');
      } else if (posture === 'RUSH') {
        addedTerms.push({ label: '[Trial: Rush Treasury Bill]', delta: 22.0, layer: 'stage' });
        addedTags.push('RUSH TREASURY BILL');
      }
    } else if (tid === 'LIGHTS_OUT') {
      if (posture === 'DELAY_FARM' && curseB) {
        addedTerms.push({ label: '[Trial: Feed Rad Curses -> Lights Out]', delta: 12.0, layer: 'stage' });
        addedTags.push('FARM RAD +3P');
      } else if (posture === 'RUSH' && curseB) {
        addedTerms.push({ label: '[Risk: High Rad — Finish Lights Out]', delta: -18.0, layer: 'stage' });
      }
      if (posture === 'DELAY_FARM') {
        if (offer.taskType === 'Loot Chests' || offer.taskType === 'Destroy Objective') {
          addedTerms.push({ label: '[Trial: Lights Out Safe Task (' + offer.taskType + ')]', delta: 12.0, layer: 'stage' });
          addedTags.push('SAFE LOOT/OBJ TASK');
        } else {
          addedTerms.push({ label: '[Trial: Lights Out High-Mob (' + offer.taskType + ')]', delta: -18.0, layer: 'stage' });
        }
      }
    } else if (tid === 'DYING_LIGHT') {
      if (beaconId === 'BLUE') addedTerms.push({ label: '[Trial: Rush Dying Light Blue]', delta: 24.0, layer: 'stage' });
      else if (beaconId === 'AQUA' && s.aquaStacks < 2) addedTerms.push({ label: '[Trial: Aqua -> Dying Light Blue]', delta: 14.0, layer: 'stage' });
    } else if (tid === 'SIDE_HUSTLE' && posture === 'DELAY_HOLD' && beaconId === 'YELLOW') {
      if (axis8 > 0.01) addedTerms.push({ label: '[Combo: Cancel Side Hustle Rush]', delta: -axis8, layer: 'stage' });
      addedTerms.push({ label: '[Combo: Hold Side Hustle (Knife Thrill)]', delta: -32.0, layer: 'stage' });
    } else if ((tid === 'WARMTH_DEVOURER' || tid === 'MONOCHROMOKOPIA' || tid === 'ADRENALINE_JUNKIE' || tid === 'IMPERITIA') && posture === 'RUSH' && pullB) {
      addedTerms.push({ label: '[Trial: Rush Pull Trial]', delta: 18.0, layer: 'stage' });
    } else if (tid === 'ULTIMATE_SACRIFICE' && curseB && s.totalCurses >= 14) {
      addedTerms.push({ label: '[Risk: Boons Off — Avoid Curse Spike]', delta: -16.0, layer: 'stage' });
    } else if ((tid === 'HUBRIS' || tid === 'ALL_IN') && beaconId === 'BLUE') {
      addedTerms.push({ label: '[Trial: 12-Chal Survival Boon]', delta: 12.0, layer: 'stage' });
    }
  }

  // 5. 3-State Opal Offering Lifecycle
  if (stage.opalPhase === 'STOCKPILE') {
    if (beaconId === 'BLUE') { addedTerms.push({ label: '[Opal: Stockpile Boon Potency]', delta: 22.0, layer: 'stage' }); addedTags.push('OPAL STOCKPILE BLUE'); }
    else if (beaconId === 'AQUA' && s.aquaStacks < 2 && rem > 2) addedTerms.push({ label: '[Opal: Aqua -> Stockpile Blue]', delta: 12.0, layer: 'stage' });
    else if (s.requiemRemainingSec <= 0 && ((beaconId === 'PURPLE' && rem !== 1) || (beaconId === 'VIOLET' && !hasMission(s, 'EXORCIST')))) {
      addedTerms.push({ label: '[Opal: Protect Boons Until C90]', delta: -48.0, layer: 'stage' });
      addedWarnings.push('Giữ Boon đến C90 (tránh Curse đốt Boon)');
    }
  } else if (stage.opalPhase === 'CASHOUT' && (beaconId === 'PURPLE' || (beaconId === 'VIOLET' && !hasMission(s, 'EXORCIST')))) {
    addedTerms.push({ label: '[Opal: C90+ Cashout Burn]', delta: 48.0, layer: 'stage' });
    addedTags.push('OPAL CASHOUT');
  }

  // 6. Cross-Stage Maintenance Overrides (Low-Runway, Choices<4, Rainbow<=3, Expiring Orange 6->5)
  if (stage.lowRunwayCritical && !emergencyChal) {
    if (beaconId === 'WHITE' && headroom > 0) {
      const boost = !isWhiteAquaBoosted(s) && rem > 3 ? 56.0 : 44.0;
      addedTerms.push({ label: '[Maint: Critical Runway White]', delta: boost, layer: 'ovr' });
      addedTags.push('LOW RUNWAY SAVE');
    } else if (beaconId === 'RED' && headroom > 0 && !redLowTimer) {
      addedTerms.push({ label: '[Maint: Critical Runway Red]', delta: 46.0, layer: 'ovr' });
      addedTags.push('LOW RUNWAY EXTEND');
    }
  } else if (stage.lowRunwayWarning && !emergencyChal) {
    if (beaconId === 'WHITE' && headroom > 0) {
      addedTerms.push({ label: '[Maint: Runway White Warning]', delta: 20.0, layer: 'stage' });
    } else if (beaconId === 'RED' && headroom > 0 && !redLowTimer) {
      addedTerms.push({ label: '[Maint: Runway Red Warning]', delta: 18.0, layer: 'stage' });
    }
  }

  if (stage.criticalChoiceRecovery && beaconId === 'ORANGE' && rem > 4) {
    addedTerms.push({ label: '[Maint: Recover Choices < 4]', delta: 36.0, layer: 'stage' });
    addedTags.push('CRITICAL CHOICE RECOVERY');
  }

  if (stage.rainbowRefreshNeeded && beaconId === 'RAINBOW' && rem > 4) {
    addedTerms.push({ label: '[Maint: Vibrant Uptime Refresh]', delta: s.rainbowRemaining === 0 ? 32.0 : 22.0, layer: 'stage' });
    addedTags.push('REFRESH RAINBOW');
  }

  if (beaconId === 'ORANGE' && stage.expiringOrangeChoicesTier > 0) {
    if (stage.expiringOrangeChoicesTier === 3) {
      addedTerms.push({ label: '[Maint: Orange Expires Ch<=4]', delta: 42.0, layer: 'stage' });
      addedTags.push('ORANGE EXPIRING');
    } else if (stage.expiringOrangeChoicesTier === 2) {
      addedTerms.push({ label: '[Maint: Orange Expires 5->4]', delta: 30.0, layer: 'stage' });
      addedTags.push('ORANGE EXPIRING (5->4)');
    } else if (stage.expiringOrangeChoicesTier === 1) {
      addedTerms.push({ label: '[Maint: Orange Expires 6->5]', delta: w.deltaStrong + 72.0, layer: 'ovr' });
      addedTags.push('REFRESH ORANGE (6->5)');
    }
  }

  // 7 & 8. Forward Risk & Pace-Aware Green Weighting + Warrior Combat Fail Hazard
  if (stage.timerRunwayRisk >= 15 && beaconId === 'GREEN' && !lowTimer) {
    addedTerms.push({ label: '[Risk: Forward Timer Drain]', delta: 14.0, layer: 'stage' });
  }
  if (stage.paceTimerPressure > 0 && beaconId === 'GREEN' && !lowTimer) {
    const paceBonus = Math.min(30.0, 8.0 + stage.paceTimerPressure * 1.8 + (m.radPower >= 8 ? 6.0 : 0.0));
    addedTerms.push({ label: '[Risk: High Curse/Rad Pace -> Green]', delta: paceBonus, layer: 'stage' });
    addedTags.push('PACE GREEN TIME');
  }
  if (offer.failProb >= 0.12) {
    addedTerms.push({ label: '[Risk: High Radiant Fail (' + (offer.failProb * 100).toFixed(1) + '%)]', delta: -Math.round(offer.failProb * 60), layer: 'stage' });
    addedWarnings.push('Rủi ro fail cao (' + (offer.failProb * 100).toFixed(1) + '%)');
  }

  // 8.5 Dark Gray Combinatorial Lockout Risk
  if (beaconId === 'DARK_GRAY' && (s.completedMissions || []).length > 0) {
    const exp = expendableDarkGrayTargets(s, stage, w);
    if (exp.size === 0) {
      addedTerms.push({ label: '[Risk: No Expendable Mission for Dark Gray]', delta: -36.0, layer: 'stage' });
      addedWarnings.push('Không có Mission an toàn để xóa');
    } else {
      const fb = computeDarkGrayForcedBadDeleteProb(s, tier, exp);
      if (fb > 0) {
        const hasProt = isProtectedDeleteTarget('KINGS_COURT', s, w) || isProtectedDeleteTarget('REQUIEM', s, w);
        const pen = -Math.round((22.0 + 55.0 * fb) + (hasProt ? 12.0 : 0.0));
        const k = Math.min(s.completedMissions.length, Math.max(2, Math.min(5, tier + 2)));
        addedTerms.push({ label: '[Risk: Dark Gray 1/' + k + ' Misses Safe (' + Math.round(fb * 100) + '%)]', delta: pen, layer: 'stage' });
      }
    }
  }

  // 9. State-Driven Cyclic Coordinator & 2-Turn Aqua/Scarcity Opportunity Cost
  applyCycleWeights(beaconId, tier, offer.vibrant, s, stage, addedTerms, addedTags, addedWarnings);
  applyAquaAndScarcity(beaconId, tier, s, stage, w, addedTerms, addedTags, addedWarnings);

  // Merge back into ScoreBreakdown
  const mergedTerms = baseResult.terms.concat(addedTerms);
  const deltaSum = addedTerms.reduce((acc, t) => acc + t.delta, 0);
  const rawTotal = baseResult.rawScore + deltaSum;
  const totalScore = Math.max(0, Math.round(rawTotal * 10) / 10);

  return Object.assign({}, baseResult, {
    rawScore: rawTotal,
    totalScore,
    terms: mergedTerms,
    tags: Array.from(new Set(baseResult.tags.concat(addedTags))),
    warnings: Array.from(new Set(baseResult.warnings.concat(addedWarnings)))
  });
}


const EARLY_RUSH_SET = new Set([
  'SACRIFICIAL_RITUAL', 'HIGH_SPIRITS', 'BACKUP_BEAT', 'GOURMAND',
  'OPTIMISM', 'BELEZA_PURA', 'COMPLETE_CHAOS', 'KINGS_COURT'
]);

function hasMissionOrActive(s, id) {
  return hasMission(s, id) || (s.activeMission && s.activeMission.id === id);
}

function hasTrialOrActive(s, id) {
  return hasTrialDone(s, id) || (s.activeTrial && s.activeTrial.id === id);
}

export function applyStageOverlayToMission(baseResult, missionId, s, stage, wCfg) {
  if (!baseResult || !stage || !missionId) return baseResult;
  const addedTerms = [];
  const addedTags = [];
  const addedWarnings = [];

  const hasOpal = hasMissionOrActive(s, 'OPAL_OFFERING');
  const hasIndigo = hasMissionOrActive(s, 'ROUTE_INDIGO');
  const hasPorphy = hasMissionOrActive(s, 'PORPHYROPHOBIA');
  const hasEqui = hasMissionOrActive(s, 'EQUILIBRIUM');
  const chronoDone = hasTrialDone(s, 'CHRONOTRIGGER');
  const chronoActive = Boolean(s.activeTrial && s.activeTrial.id === 'CHRONOTRIGGER');
  const hasOstinato = hasMissionOrActive(s, 'OSTINATO');
  const hasInterest = hasMissionOrActive(s, 'INTEREST_SCHEME');
  const hasJester = hasMissionOrActive(s, 'JESTERS_TRICK');
  const hasMat = hasMissionOrActive(s, 'MATERIALISM');
  const hasGreed = hasMissionOrActive(s, 'CLEANSING_GREED');
  const hasCleanse = hasAnyCurseClear(s);
  const tokensUsed = Math.max(0, s.tokensUsed || 0);

  // 1. Hard Anti-Synergy Separation (Opal vs Indigo / Ostinato)
  if ((missionId === 'ROUTE_INDIGO' && hasOpal) || (missionId === 'OPAL_OFFERING' && hasIndigo)) {
    addedTerms.push({ label: '[Risk: Avoid Opal + Route Indigo]', delta: -75.0, layer: 'stage' });
    addedWarnings.push('TRÁNH: Route Indigo che ẩn Blue/Purple và phá Opal Boons');
  }
  if ((missionId === 'OSTINATO' && hasOpal) || (missionId === 'OPAL_OFFERING' && hasOstinato)) {
    addedTerms.push({ label: '[Risk: Avoid Opal + Ostinato]', delta: -50.0, layer: 'stage' });
    addedWarnings.push('TRÁNH: Ostinato giảm Potency làm mất Pull của Opal');
  }
  if ((missionId === 'EQUILIBRIUM' && hasOpal && !hasPorphy) || (missionId === 'OPAL_OFFERING' && hasEqui && !hasPorphy)) {
    addedTerms.push({ label: '[Stage: Neutralize Opal+Equi]', delta: -14.0, layer: 'stage' });
  }
  if (missionId === 'ROUTE_INDIGO' && !hasOpal && !(hasPorphy && hasCleanse)) {
    addedTerms.push({ label: '[Risk: Obscured Blue/Purple Risk]', delta: -26.0, layer: 'stage' });
  }

  // 2. 3-Piece Combo Completion Escalation ONLY (pairwise combos are cleanly in SynergyMatrix with zero double-counting!)
  if (hasPorphy && hasEqui && !hasCleanse && ['EXORCIST', 'BALANCING_ACT', 'INNER_PEACE', 'REQUIEM', 'BRASS_TACKS'].includes(missionId)) {
    addedTerms.push({ label: '[Combo Finish: Chốt Bộ 3 Porphy+Equi+Cleanse]', delta: 12.0, layer: 'stage' });
    addedTags.push('CHỐT BỘ 3 PORPHY');
  }
  if (hasOpal && hasMissionOrActive(s, 'ORPHIONS_GRACE') && (missionId === 'BELEZA_PURA' || missionId === 'SACRIFICIAL_RITUAL')) {
    addedTerms.push({ label: '[Combo Finish: Chốt Bộ 3 Opal]', delta: 10.0, layer: 'stage' });
    addedTags.push('CHỐT BỘ 3 OPAL');
  }
  if (hasMat && hasGreed && (missionId === 'JESTERS_TRICK' || missionId === 'INTEREST_SCHEME' || missionId === 'HOARDER')) {
    addedTerms.push({ label: '[Combo Finish: Chốt Bộ 3 Greed Chest Loop]', delta: 14.0, layer: 'stage' });
    addedTags.push('CHỐT BỘ 3 CHEST');
  }

  // Flex pull amplifiers (skip Chronokinesis when Chronotrigger is active in progress!)
  if (missionId === 'RADIANT_HUNTER' || (missionId === 'CHRONOKINESIS' && !chronoActive && (s.timerSec === 0 || s.timerSec >= 420))) {
    addedTerms.push({ label: '[Combo: Flex Pull Booster]', delta: 14.0, layer: 'stage' });
    addedTags.push('FLEX PULL AMPLIFIER');
  }
  if (stage.stage === 'EARLY_SETUP' && EARLY_RUSH_SET.has(missionId)) {
    addedTerms.push({ label: '[Stage: Early Setup Rush Priority]', delta: 14.0, layer: 'stage' });
  }

  // 3. Chronotrigger Cross-Combos (non-overlapping with SynergyMatrix)
  const chronoRunwayOk = hasMissionOrActive(s, 'SACRIFICIAL_RITUAL') || (s.remainingChallenges + computeDerivedMetrics(s).headroomCap) > 40;
  if (chronoDone || chronoActive) {
    if (missionId === 'PORPHYROPHOBIA') {
      addedTerms.push({ label: '[Combo: Chrono + Porphyrophobia]', delta: 22.0, layer: 'stage' });
      addedTags.push('CHRONO PULL ENGINE');
    } else if (missionId === 'COMPLETE_CHAOS' && chronoRunwayOk) {
      addedTerms.push({ label: '[Combo: Chrono + Complete Chaos]', delta: 22.0, layer: 'stage' });
      addedTags.push('CHRONO + CHAOS');
    }
  }

  if (hasOstinato && !hasOpal && !hasPorphy) {
    if (missionId === 'ROUTE_INDIGO') addedTerms.push({ label: '[Combo: Ostinato + Route Indigo]', delta: 14.0, layer: 'stage' });
    else if (missionId === 'BELEZA_PURA') addedTerms.push({ label: '[Combo: Ostinato + Beleza Pura]', delta: 12.0, layer: 'stage' });
    else if (missionId === 'OPTIMISM') addedTerms.push({ label: '[Combo: Ostinato + Optimism]', delta: 10.0, layer: 'stage' });
  }

  // v4.7 fix: guard Temporal Spur bonus with !isSideHustleActive(s)
  if ((hasInterest || hasJester) && missionId === 'TEMPORAL_SPUR' && isFrumaCamp(s.camp) && !isSideHustleActive(s)) {
    addedTerms.push({ label: "[Combo: Jester's Scheme + Temporal Spur (Fruma)]", delta: 20.0, layer: 'stage' });
  }

  if (stage.passiveCombos && stage.passiveCombos.has('KNIFE_THRILL')) {
    if (missionId === 'HIGH_SPIRITS') addedTerms.push({ label: '[Combo: Knife Thrill Avoids Vibrant Red]', delta: -20.0, layer: 'stage' });
    else if (missionId === 'SACRIFICIAL_RITUAL') addedTerms.push({ label: '[Combo: Knife Thrill Avoids Sacrificial]', delta: -22.0, layer: 'stage' });
  }

  // 4. Token Multiplier Pull Engine Boost (1..3 Tokens amplify Raw Pull Engines!)
  if (tokensUsed > 0 && ['PORPHYROPHOBIA', 'OPAL_OFFERING', 'RADIANT_HUNTER', 'COMPLETE_CHAOS', 'SACRIFICIAL_RITUAL'].includes(missionId)) {
    const tokBonus = tokensUsed * 3.0;
    addedTerms.push({ label: '[Token Scale: ' + tokensUsed + ' Token nhân Pull Engine]', delta: tokBonus, layer: 'ovr' });
  }

  const mergedTerms = baseResult.terms.concat(addedTerms);
  const deltaSum = addedTerms.reduce((acc, t) => acc + t.delta, 0);
  const rawTotal = baseResult.rawScore + deltaSum;
  return Object.assign({}, baseResult, {
    rawScore: rawTotal,
    totalScore: Math.max(0, Math.round(rawTotal * 10) / 10),
    terms: mergedTerms,
    tags: Array.from(new Set(baseResult.tags.concat(addedTags))),
    warnings: Array.from(new Set(baseResult.warnings.concat(addedWarnings)))
  });
}

export function applyStageOverlayToTrial(baseResult, trialId, s, stage, wCfg) {
  if (!baseResult || !stage || !trialId) return baseResult;
  const m = computeDerivedMetrics(s);
  const c = Math.max(0, s.challengesCompleted || 0);
  const addedTerms = [];
  const addedTags = [];
  const addedWarnings = [];

  const hasPorphy = hasMissionOrActive(s, 'PORPHYROPHOBIA');
  const hasOpal = hasMissionOrActive(s, 'OPAL_OFFERING');
  const hasSacRit = hasMissionOrActive(s, 'SACRIFICIAL_RITUAL');
  const hasLightsOut = hasTrialOrActive(s, 'LIGHTS_OUT');

  if (trialId === 'GAMBLING_BEAST' && ((stage.stage !== 'EARLY_SETUP' && c < 65) || s.goal !== 'CASHOUT')) {
    addedTerms.push({ label: '[Stage: Skip Gambling Beast Mid]', delta: -45.0, layer: 'stage' });
    addedWarnings.push('Tránh ở Mid (kết thúc run quá sớm)');
  } else if (trialId === 'CHRONOTRIGGER' && stage.stage === 'MID_2_TRIAL_WINDOW' && s.timerSec >= 600) {
    addedTerms.push({ label: '[Stage: Early Mid2 Chrono Runway]', delta: 14.0, layer: 'stage' });
    addedTags.push('EARLY CHRONO COMPOUNDING');
  } else if (trialId === 'LIGHTS_OUT' && m.radPower >= 8 && !hasMissionOrActive(s, 'INNER_PEACE')) {
    addedTerms.push({ label: '[Stage: Lights Out Cleanse Upside]', delta: 14.0, layer: 'stage' });
  } else if (trialId === 'IMPERITIA') {
    addedTerms.push({ label: '[Risk: Avoid Imperitia +5 Mana]', delta: -35.0, layer: 'stage' });
  } else if (trialId === 'DYING_LIGHT' && s.goal === 'MAX_PULL' && hasOpal) {
    addedTerms.push({ label: '[Combo: Opal + Dying Light]', delta: 10.0, layer: 'stage' });
  }

  if (trialId === 'CHRONOTRIGGER' && hasMissionOrActive(s, 'COMPLETE_CHAOS') && (hasSacRit || (s.remainingChallenges + m.headroomCap) > 40)) {
    addedTerms.push({ label: '[Combo: Chrono + Complete Chaos]', delta: 20.0, layer: 'stage' });
    addedTags.push('COMBO: CHRONO + CHAOS');
  }

  // Non-overlapping Combo Escalation for Pull Multiplier Trials
  if (trialId === 'TREASURY_BILL' && !hasLightsOut && (stage.comboPower >= 60 || hasPorphy || hasOpal)) {
    addedTerms.push({ label: '[Combo Finish: Treasury Bill nhân +60% Combo Pull]', delta: 12.0, layer: 'stage' });
    addedTags.push('NHÂN +60% COMBO PULL');
  }
  if (trialId === 'LIGHTS_OUT' && (hasPorphy || hasMissionOrActive(s, 'ROUTE_INDIGO'))) {
    addedTerms.push({ label: '[Combo Finish: Curse Engine + Lights Out]', delta: 12.0, layer: 'stage' });
    addedTags.push('CURSE + LIGHTS OUT');
  }

  if (trialId === 'SIDE_HUSTLE') {
    if (!isFrumaCamp(s.camp) && s.totalCurses < 15 && m.radPower < 6) {
      addedTerms.push({ label: '[Stage: Easy Map Chests (Non-Fruma)]', delta: 10.0, layer: 'stage' });
      addedTags.push('EASY MAP CHESTS +2 RR');
    } else if (isFrumaCamp(s.camp) && (s.totalCurses >= 12 || m.radPower >= 5)) {
      addedTerms.push({ label: '[Risk: Fruma 75s Cap Pressure]', delta: -8.0, layer: 'stage' });
    }
  } else if (trialId === 'SPREZZATURA' && s.totalCurses < 15) {
    addedTerms.push({ label: '[Risk: Minimum %HP Chip Damage]', delta: -4.0, layer: 'stage' });
  }

  const mergedTerms = baseResult.terms.concat(addedTerms);
  const deltaSum = addedTerms.reduce((acc, t) => acc + t.delta, 0);
  const rawTotal = baseResult.rawScore + deltaSum;
  return Object.assign({}, baseResult, {
    rawScore: rawTotal,
    totalScore: Math.max(0, Math.round(rawTotal * 10) / 10),
    terms: mergedTerms,
    tags: Array.from(new Set(baseResult.tags.concat(addedTags))),
    warnings: Array.from(new Set(baseResult.warnings.concat(addedWarnings)))
  });
}
