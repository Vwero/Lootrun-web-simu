/* Player Stats Engine — Exact WynnBuilder 2.2.7.0 Formulas for Warrior Ascendancy & Idol */
import { CALIB } from '../data/calibration.js';
import { BOONS } from '../data/boons.js';
import { WARRIOR_BUILDS } from '../data/warriorBuilds.js';
import { clamp, hasMission } from './state.js';

const BOON_MAP = Object.fromEntries(BOONS.map(b => [b.id, b]));
const ELEMS = ['e', 't', 'w', 'f', 'a'];
const SP_DMG_MULT = [1.0, 1.0, 1.0, 0.867, 0.951];

export function spToPct(sp) {
  if (sp <= 0) return 0.0;
  const s = Math.min(150, sp);
  const r = 0.9908;
  return (r / (1.0 - r) * (1.0 - Math.pow(r, s))) / 100.0;
}

const SP_FINAL_MULT = [1.0, 1.0, 0.5 / spToPct(150), 0.867, 0.951];

function calcSpellPartAvg(stats, build, conversions, extraDamMults) {
  const atkMult = build.atkSpdMult;
  const dmgElems = ['n'].concat(ELEMS);
  const damages = [[0, 0], [0, 0], [0, 0], [0, 0], [0, 0], [0, 0]];
  const pres = build.weaponPresent.slice();
  const nConv = conversions[0] / 100.0;
  if (nConv === 0) {
    for (let i = 0; i < 6; i++) pres[i] = false;
  }

  let wMin = 0;
  let wMax = 0;
  for (let i = 0; i < 6; i++) {
    wMin += build.weaponDamages[i][0];
    wMax += build.weaponDamages[i][1];
    damages[i][0] = build.weaponDamages[i][0] * nConv;
    damages[i][1] = build.weaponDamages[i][1] * nConv;
  }

  let totConv = nConv;
  for (let i = 1; i <= 5; i++) {
    if (conversions[i] > 0) {
      const cf = conversions[i] / 100.0;
      damages[i][0] += cf * wMin;
      damages[i][1] += cf * wMax;
      pres[i] = true;
      totConv += cf;
    }
  }
  for (let i = 0; i < 6; i++) {
    damages[i][0] *= atkMult;
    damages[i][1] *= atkMult;
  }

  const spKeys = ['str', 'dex', 'int', 'def', 'agi'];
  const skillBoost = [0];
  for (let i = 0; i < 5; i++) {
    skillBoost.push(spToPct(stats[spKeys[i]]) * SP_DMG_MULT[i]);
  }
  const staticBoost = (stats.sdPct + stats.damPct) / 100.0;

  const saveProp = damages.map(d => [d[0], d[1]]);
  let totMin = 0;
  let totMax = 0;
  for (let i = 0; i < 6; i++) {
    totMin += saveProp[i][0];
    totMax += saveProp[i][1];
  }
  const totEMin = totMin - saveProp[0][0];
  const totEMax = totMax - saveProp[0][1];

  for (let i = 0; i < 6; i++) {
    const el = dmgElems[i];
    let boost = 1.0 + skillBoost[i] + staticBoost + ((stats[el + 'SdPct'] || 0) + (stats[el + 'DamPct'] || 0)) / 100.0;
    if (i > 0) {
      boost += (stats.rSdPct + stats.rDamPct) / 100.0;
    }
    damages[i][0] *= boost;
    damages[i][1] *= boost;
  }

  const propRaw = stats.sdRaw + stats.damRaw;
  const rainRaw = stats.rSdRaw + stats.rDamRaw;
  for (let i = 0; i < 6; i++) {
    const el = dmgElems[i];
    const rawB = pres[i] ? ((stats[el + 'SdRaw'] || 0) + (stats[el + 'DamRaw'] || 0)) : 0;
    let mnB = rawB;
    let mxB = rawB;
    if (totMax > 0) {
      mnB += (totMin === 0 ? saveProp[i][1] / totMax : saveProp[i][0] / totMin) * propRaw;
      mxB += (saveProp[i][1] / totMax) * propRaw;
    }
    if (i > 0 && totEMax > 0) {
      mnB += (totEMin === 0 ? saveProp[i][1] / totEMax : saveProp[i][0] / totEMin) * rainRaw;
      mxB += (saveProp[i][1] / totEMax) * rainRaw;
    }
    damages[i][0] += mnB * totConv;
    damages[i][1] += mxB * totConv;
  }

  const strB = 1.0 + skillBoost[1];
  const critChance = skillBoost[2];
  const critMult = 1.0 + (stats.critDamPct || 0) / 100.0;
  let dMult = 1.0;
  if (extraDamMults) {
    for (const m of extraDamMults) {
      dMult *= (1.0 + m / 100.0);
    }
  }

  let avgSum = 0;
  for (let i = 0; i < 6; i++) {
    avgSum += Math.max(0, (damages[i][0] + damages[i][1]) / 2.0);
  }
  const avgNorm = avgSum * strB * dMult;
  const avgCrit = avgSum * (strB + critMult) * dMult;
  return avgNorm * (1.0 - critChance) + avgCrit * critChance;
}

function calcEhpWynn(totalHp, defSp, agiSp, defMults, classDef) {
  const defPct = spToPct(defSp) * SP_FINAL_MULT[3];
  const agiPct = spToPct(agiSp) * SP_FINAL_MULT[4];
  let dm = 2.0 - (classDef || 1.0);
  for (const v of defMults) {
    dm *= (1.0 - clamp(v, 0, 85) / 100.0);
  }
  const agiReduction = 0.10; // 90% dodge damage mitigation
  const denom = (agiReduction * agiPct + (1.0 - agiPct) * (1.0 - defPct)) * dm;
  return Math.round(totalHp / Math.max(0.01, denom));
}

export function evaluateWarriorStats(s) {
  const build = WARRIOR_BUILDS[s.warriorBuild] || WARRIOR_BUILDS.ASCENDANCY;
  const boonsDisabled = Boolean(s.activeTrial && s.activeTrial.id === 'ULTIMATE_SACRIFICE');
  const orphionMult = hasMission(s, 'ORPHIONS_GRACE') ? 1.5 : 1.0;
  const statGroups = CALIB.boonModel.stat_groups;

  const stats = Object.assign({}, build.baseStats);
  let boonHpAdd = 0;
  let boonDrPct = 0;
  let boonSdPctAdd = 0;
  let boonScore = 0;
  let totalBoonPotencyPct = 0;

  if (!boonsDisabled) {
    const seenTypes = {};
    for (const b of s.boons) {
      const spec = BOON_MAP[b.id];
      if (!spec) continue;
      seenTypes[b.id] = (seenTypes[b.id] || 0) + 1;
      const effPot = Math.min(1000, b.potencyPct * orphionMult);
      totalBoonPotencyPct += effPot;
      const units = effPot / 100.0;

      let dynMult = 1.0;
      if (b.id === 'SLOWRUNNER') dynMult = s.timerSec < 360 ? 1.38 : 0.72;
      else if (b.id === 'CLOCKWORKER') dynMult = 0.75 + 0.55 * clamp(s.timerSec / 900, 0, 1);
      else if (b.id === 'MADMAN') dynMult = s.totalCurses >= 8 ? 1.38 : 0.50;
      else if (b.id === 'BAD_OMEN') dynMult = 0.85 + Math.min(0.55, s.totalCurses * 0.012);
      else if (b.id === 'LIGHTBRINGER') dynMult = 0.85 + Math.min(0.50, s.boons.length * 0.03);
      else if (b.id === 'PARSIMONIOUS') dynMult = 0.85 + Math.min(0.45, s.chestsOpenedTotal * 0.01);
      else if (b.id === 'PERSISTENT_CHAMPION') dynMult = 0.85 + Math.min(0.50, s.challengesCompleted * 0.006);
      else if (b.id === 'HEAVENSENT' && s.hprTrapTriggered) dynMult = -0.50;

      if (hasMission(s, 'OSTINATO') && seenTypes[b.id] > 1) dynMult *= 1.30;

      const effUnits = units * Math.max(0, dynMult);
      boonHpAdd += spec.hpPer100 * effUnits;
      boonDrPct += spec.drPer100 * effUnits;
      boonSdPctAdd += spec.sdPctPer100 * effUnits;

      if (spec.spAdd === 'STR') stats.str += Math.round(12 * effUnits);
      else if (spec.spAdd === 'DEX') stats.dex += Math.round(12 * effUnits);
      else if (spec.spAdd === 'DEF') stats.def += Math.round(12 * effUnits);
      else if (spec.spAdd === 'AGI') stats.agi += Math.round(12 * effUnits);
      else if (spec.spAdd === 'INT') stats.int += Math.round(12 * effUnits);

      const gPower = (statGroups[b.group] && statGroups[b.group].combat_defense_power) || 1.0;
      boonScore += units * gPower * dynMult;
    }
  }

  stats.sdPct += boonSdPctAdd;
  const totalPreDivineHp = Math.round(stats.preDivineHp + boonHpAdd);
  const effectiveDrFromBoons = Math.min(55, boonDrPct);

  // Cast Speed at user CPS (default 12 CPS -> 3 clicks/spell = 4.0 raw, capped by animation/server tick)
  const castCps = s.castCps || build.defaultCastCps;
  const sps = Math.min(build.maxEffectiveSps, castCps / build.clicksPerSpell);
  const packSize = s.aoeTargets || 6;

  if (build.id === 'ASCENDANCY') {
    const activeHp = Math.max(5, Math.round(totalPreDivineHp * 0.25)); // Divine Right -75% Max HP
    const divineRightBonusPct = totalPreDivineHp * 0.015;             // +2% Smite dmg per 100 HP lost

    const baseDefLayers = [build.defLayers.mythril, build.defLayers.warScream, build.defLayers.mantleSustained];
    const baseEhp = calcEhpWynn(Math.round(build.baseStats.preDivineHp * 0.25), build.baseStats.def, build.baseStats.agi, baseDefLayers, build.classDef);

    const activeDefLayers = baseDefLayers.concat(effectiveDrFromBoons > 0 ? [effectiveDrFromBoons] : []);
    const scaledEhp = calcEhpWynn(activeHp, stats.def, stats.agi, activeDefLayers, build.classDef);
    const peakMantleCounterEhp = calcEhpWynn(activeHp, stats.def, stats.agi, [build.defLayers.mythril, build.defLayers.warScream, build.defLayers.mantlePeak, build.defLayers.counter, effectiveDrFromBoons], build.classDef);

    // Patch 2.2.7.0 Spells (Sacred Surge ignores Blood Pact; other spells gain Blood Pact + Fallen Embodiment T2)
    const smiteDmg = calcSpellPartAvg(stats, build, build.spells.sacredSmite, [build.warScreamDmgMult, divineRightBonusPct]);
    const upperBaseDmg = calcSpellPartAvg(stats, build, build.spells.uppercutBase, [build.warScreamDmgMult, build.bloodPactMult]);
    const fwDmg = calcSpellPartAvg(stats, build, build.spells.fireworks, [build.warScreamDmgMult, build.bloodPactMult]);
    const flamDmg = calcSpellPartAvg(stats, build, build.spells.flamingTick, [build.warScreamDmgMult, build.bloodPactMult]) * 5;
    const upperTotal = upperBaseDmg + fwDmg + flamDmg + smiteDmg;

    const screamDmg = calcSpellPartAvg(stats, build, build.spells.warScream, [build.warScreamDmgMult, build.bloodPactMult])
                    + calcSpellPartAvg(stats, build, build.spells.airShout, [build.warScreamDmgMult, build.bloodPactMult]);

    // Cycle: Scream repeatedly -> Uppercut when Holy Power full
    const cycle1T = build.screamsPerUpperSingle * screamDmg + upperTotal;
    const casts1T = build.screamsPerUpperSingle + 1;
    const dpsSingle = Math.round(cycle1T / (casts1T / sps));

    const cycleMultiPerMob = build.screamsPerUpperMulti * screamDmg + upperTotal;
    const castsMulti = build.screamsPerUpperMulti + 1;
    const dpsMulti = Math.round((cycleMultiPerMob / (castsMulti / sps)) * packSize * build.aoeCoverageMulti);

    return {
      buildId: build.id,
      buildName: build.name,
      castCps: castCps,
      effectiveSps: Number(sps.toFixed(2)),
      packSize: packSize,
      preDivineHp: totalPreDivineHp,
      activeHp: activeHp,
      baseEhp: baseEhp,
      scaledEhp: scaledEhp,
      peakEhp: peakMantleCounterEhp,
      dpsSingle: dpsSingle,
      dpsMulti: dpsMulti,
      boonScore: boonScore,
      totalBoonPotencyPct: totalBoonPotencyPct,
      boonsDisabled: boonsDisabled,
      divineRightBonusPct: Math.round(divineRightBonusPct),
      mobilityFactor: build.mobilityFactor,
      spellBreakdown: [
        { name: 'Uppercut (Sacred Surge Smite + FW + Blaze)', val: Math.round(upperTotal), highlight: true },
        { name: '↳ Riêng Sacred Surge Smite (Divine Right +' + Math.round(divineRightBonusPct) + '%)', val: Math.round(smiteDmg) },
        { name: 'War Scream + Air Shout (Gom quái)', val: Math.round(screamDmg) },
        { name: 'Cycle 1T (5 Scream → 1 Uppercut @ ' + castCps + ' CPS)', val: dpsSingle, suffix: '/s' },
        { name: 'Cycle AoE (' + packSize + ' mobs, 3 Scream → 1 Upper)', val: dpsMulti, suffix: '/s' }
      ]
    };
  } else {
    // WARRIOR IDOL (Battle Monk Generalist Triplets)
    const baseDefLayers = [build.defLayers.tougherSkin, build.defLayers.warScream, build.defLayers.flightEvasion];
    const baseEhp = calcEhpWynn(build.baseStats.preDivineHp, build.baseStats.def, build.baseStats.agi, baseDefLayers, build.classDef);

    const activeDefLayers = baseDefLayers.concat(effectiveDrFromBoons > 0 ? [effectiveDrFromBoons] : []);
    const scaledEhp = calcEhpWynn(totalPreDivineHp, stats.def, stats.agi, activeDefLayers, build.classDef);

    const commonMults = [build.harmonyMult, build.warScreamDmgMult];
    const uNorm = calcSpellPartAvg(stats, build, build.spells.upperNormal, commonMults);
    const uPres = calcSpellPartAvg(stats, build, build.spells.upperPressure, commonMults);
    const fKick = calcSpellPartAvg(stats, build, build.spells.flyingKick, commonMults.concat([build.accelMult]));
    const bashPres = (calcSpellPartAvg(stats, build, build.spells.bashSingle, commonMults)
                    + calcSpellPartAvg(stats, build, build.spells.bashThunder, commonMults)) * 6;
    const screamTot = calcSpellPartAvg(stats, build, build.spells.warScream, commonMults)
                    + calcSpellPartAvg(stats, build, build.spells.airShout, commonMults) * 2.0;
    const cycDps = calcSpellPartAvg(stats, build, build.spells.cycloneTick, commonMults) * 2.857;

    // Main Cycle: [Bash(P) > Upper > Charge] + 2x [Upper(P) > Charge > Scream] = 9 casts
    const mainCycle1T = bashPres + uNorm + fKick + 2 * (uPres + fKick + screamTot);
    const dpsSingle = Math.round(mainCycle1T / (9.0 / sps) + cycDps);

    // Simplified Upper Triplet Only: [Upper(P) > Charge > Scream] = 3 casts
    const upperTripletDps = Math.round((uPres + fKick + screamTot) / (3.0 / sps) + cycDps);

    // Multi-target AoE (packSize mobs): Bash/Upper/Scream/Cyclone hit pack * 0.78, Flying Kick hits up to 3 mobs
    const fkMobs = Math.min(packSize, 3);
    const aoeMobs = packSize * build.aoeCoverageMulti;
    const mainCycleMulti = (bashPres + uNorm + 2 * (uPres + screamTot)) * aoeMobs + (3 * fKick) * fkMobs;
    const dpsMulti = Math.round(mainCycleMulti / (9.0 / sps) + cycDps * aoeMobs);

    return {
      buildId: build.id,
      buildName: build.name,
      castCps: castCps,
      effectiveSps: Number(sps.toFixed(2)),
      packSize: packSize,
      preDivineHp: totalPreDivineHp,
      activeHp: totalPreDivineHp,
      baseEhp: baseEhp,
      scaledEhp: scaledEhp,
      peakEhp: scaledEhp,
      dpsSingle: dpsSingle,
      dpsMulti: dpsMulti,
      boonScore: boonScore,
      totalBoonPotencyPct: totalBoonPotencyPct,
      boonsDisabled: boonsDisabled,
      divineRightBonusPct: 0,
      mobilityFactor: build.mobilityFactor,
      spellBreakdown: [
        { name: 'Bash (Pressure 6x + Thunderclap)', val: Math.round(bashPres), highlight: true },
        { name: 'Uppercut (Pressure) / Thường', val: Math.round(uPres), extra: 'Thường: ' + Math.round(uNorm).toLocaleString() },
        { name: 'Flying Kick (15x Acceleration)', val: Math.round(fKick) },
        { name: 'War Scream + Air Shout + Cyclone', val: Math.round(screamTot), extra: 'Cyclone: ' + Math.round(cycDps).toLocaleString() + '/s' },
        { name: 'Main Cycle 1T @ ' + castCps + ' CPS / Upper Triplet', val: dpsSingle, suffix: '/s', extra: 'Upper Triplet: ' + upperTripletDps.toLocaleString() + '/s' }
      ]
    };
  }
}
