/* Exact Wynncraft 2.2.7.0 Warrior Build Specs (Decoded from WynnBuilder 2.2.7.0) */
export const WARRIOR_BUILDS = {
  ASCENDANCY: {
    id: 'ASCENDANCY',
    name: 'Warrior — Ascendancy (Paladin / Fallen)',
    archetype: 'Paladin (Divine Right + Sacred Surge + Mantle + Radiance + Blood Pact)',
    level: 121,
    urlHash: 'Cb0XJnDpKuGIyc3ccYE0y0W7x6Pz8tDJnr8JQeD-gVx+UZ2kZQ0',
    equipment: [
      'Shattered Aurora', 'Fidelius [W7W7W7W7]', "Champion's Valiance [F7F7]",
      'Boreal [A7A7]', 'Symbiont x2', 'Reverence', 'Valediction', 'Ascendancy [W7W7W7]'
    ],
    aspects: [
      'Aspect of Steel Chords (T3: +3.25 War Scream AoE)',
      'Aspect of Empowering Fantasy (T2: +1.65s Radiance -> 9.65s/15s)',
      'Aspect of Rallying Fervor (T2: +0.15 Holy Power/ability)',
      'Aspect of Skyward Strikes (T3: +1.65 Uppercut Range)',
      "Fallen's Embodiment of Blind Fury (T2: Blood Pact -15% HP cost, +6.65% dmg)"
    ],
    cycleDesc: 'Scream liên tục để gom quái (giữ nguyên combo, tự điều tiết CPS cân bằng Blood Pact & HPR) -> Uppercut (Sacred Surge) ngay khi đủ 25 Holy Power',
    mobilityFactor: 1.00,
    defaultCastCps: 12,
    clicksPerSpell: 3,
    maxEffectiveSps: 4.0,
    radianceUptime: 9.65 / 15.0, // 64.33% uptime (+12% positive IDs -> avg 1.0772x)
    radianceBonusPct: 12,
    hasDivineRight: true,        // -75% Max HP, +2% Sacred Surge Smite dmg per 100 HP lost
    hasBloodPact: true,
    bloodPactHpPctPerMana: 0.0035 * 0.85, // 0.2975% Max HP per mana deficit (Fallen Embodiment T2)
    manachismManaPerSec: 6.0,    // Avg combat procs from Manachism (+10 mana / 1s CD on light hits)
    classDef: 1.0,
    atkSpd: 'FAST',
    atkSpdMult: 2.50,
    weaponDamages: [
      [0, 0], [0, 0], [0, 0], [113, 150], [50, 75], [25, 100]
    ],
    weaponPresent: [false, false, false, true, true, true],
    // Base stats WITHOUT Radiance (Radiance +12% * 64.33% uptime applied dynamically in playerStats.js)
    baseStats: {
      preDivineHp: 25592,
      hpBonusFromItems: 2692,
      str: 0, dex: 0, int: 65, def: 132, agi: 65,
      sdPct: 0, sdRaw: 250, damPct: 0, damRaw: 5,
      rSdPct: 40, rSdRaw: 173, rDamPct: 0, rDamRaw: 170,
      nSdPct: 0, eSdPct: 0, tSdPct: 0, wSdPct: 0, fSdPct: 0, aSdPct: 0,
      nDamPct: 0, eDamPct: -10, tDamPct: -20, wDamPct: 15, fDamPct: 73, aDamPct: 0,
      nSdRaw: 0, eSdRaw: 0, tSdRaw: 0, wSdRaw: 0, fSdRaw: 0, aSdRaw: 0,
      nDamRaw: 0, eDamRaw: -175, tDamRaw: 0, wDamRaw: 154, fDamRaw: 0, aDamRaw: 0,
      nDamAddMin: 0, nDamAddMax: 0, eDamAddMin: 2, eDamAddMax: 4, tDamAddMin: 1, tDamAddMax: 8,
      wDamAddMin: 2, wDamAddMax: 4, fDamAddMin: 3, fDamAddMax: 5, aDamAddMin: 0, aDamAddMax: 0,
      critDamPct: 0,
      hprRaw: 1637, hprPct: 74, mr: 27,
      spRaw4: -4
    },
    defLayers: {
      mythril: 5,
      warScream: 25, // War Scream 20% + Emboldening Cry 5%
      mantlePeak: 70,
      mantleSustained: 62,
      counter: 25
    },
    // Patch 2.2.7.0 exact Warrior spell conversions [N, E, T, W, F, A]
    spells: {
      uppercutBase: [200, 40, 40, 30, 0, 0],  // Uppercut + Half-Moon Swipe
      fireworks:    [80, 0, 20, 0, 0, 0],
      flamingTick:  [65, 0, 0, 0, 45, 0],     // Flaming Uppercut + Hallowed Blaze (0.6s/tick)
      sacredSmite:  [445, 0, 0, 60, 0, 50],   // 2.2.7 nerfed Sacred Surge (255/40/30) + Consecration (190/20/20)
      warScream:    [105, 0, 0, 0, 25, 30],   // War Scream + Iron Lungs (+30N, +30A)
      airShout:     [55, 0, 0, 0, 0, 20]
    },
    bloodPactMult: 31.65,
    warScreamDmgMult: 8, // Emboldening Cry +8%
    screamsPerUpperSingle: 5,
    screamsPerUpperMulti: 3,
    aoeCoverageMulti: 0.92
  },

  IDOL: {
    id: 'IDOL',
    name: 'Warrior — Idol (Battle Monk Generalist)',
    archetype: 'Battle Monk (Generalist Triplets + Pressure + Cyclone + Charge Flight)',
    level: 121,
    urlHash: 'Cb0Q0Jv0GCb39nKEsQIvaSZaRqw4sZeg95dZ0710j7VnimaDDB0',
    equipment: [
      'Resolution [W7W7]', 'Drown [W7W7]', "Champion's Valiance [W7W7]",
      'Resurgence [W7W7]', 'Yang x2', 'Shattershard', 'Malocchio', 'Idol [W7W7W7]'
    ],
    aspects: ['Không gắn Aspect (Base 0 Aspects)'],
    cycleDesc: 'Main: [Bash(P) > Upper > Charge] + 2x [Upper(P) > Charge > Scream] (mỗi 10s: [Scream > Upper > Charge] giữ buff)',
    mobilityFactor: 0.86,
    defaultCastCps: 12,
    clicksPerSpell: 3,
    maxEffectiveSps: 3.8,
    radianceUptime: 0,
    radianceBonusPct: 0,
    hasDivineRight: false,
    hasBloodPact: false,
    bloodPactHpPctPerMana: 0,
    manachismManaPerSec: 0,
    classDef: 1.0,
    atkSpd: 'NORMAL',
    atkSpdMult: 2.05,
    weaponDamages: [
      [0, 0], [0, 0], [0, 0], [253, 345], [0, 0], [0, 0]
    ],
    weaponPresent: [false, false, false, true, false, false],
    baseStats: {
      preDivineHp: 18160,
      hpBonusFromItems: 0,
      str: 38, dex: 38, int: 143, def: 80, agi: 3,
      sdPct: 26, sdRaw: 324, damPct: 0, damRaw: 450,
      rSdPct: 0, rSdRaw: 0, rDamPct: 0, rDamRaw: 0,
      nSdPct: 0, eSdPct: 0, tSdPct: 0, wSdPct: 37, fSdPct: 0, aSdPct: 0,
      nDamPct: 0, eDamPct: 0, tDamPct: 0, wDamPct: 15, fDamPct: 0, aDamPct: 0,
      nSdRaw: 0, eSdRaw: 0, tSdRaw: 0, wSdRaw: 600, fSdRaw: 0, aSdRaw: 0,
      nDamRaw: 0, eDamRaw: -175, tDamRaw: 0, wDamRaw: 154, fDamRaw: 0, aDamRaw: 0,
      nDamAddMin: 0, nDamAddMax: 0, eDamAddMin: 0, eDamAddMax: 0, tDamAddMin: 0, tDamAddMax: 0,
      wDamAddMin: 2, wDamAddMax: 4, fDamAddMin: 0, fDamAddMax: 0, aDamAddMin: 0, aDamAddMax: 0,
      critDamPct: 0,
      hprRaw: 767, hprPct: 0, mr: 49,
      spRaw4: -4
    },
    defLayers: {
      tougherSkin: 5,
      warScream: 20,
      flightEvasion: 32
    },
    spells: {
      upperNormal:   [310, 40, 40, 30, 0, 40],
      upperPressure: [480, 85, 85, 75, 45, 85],
      flyingKick:    [275, 0, 0, 50, 0, 75],
      bashSingle:    [170, 30, 30, 0, 0, 0],
      bashThunder:   [60, 0, 30, 0, 0, 0],
      warScream:     [75, 0, 0, 0, 25, 0],
      airShout:      [75, 0, 10, 0, 0, 30],
      cycloneTick:   [40, 0, 0, 0, 10, 20]
    },
    harmonyMult: 20,
    warScreamDmgMult: 10,
    accelMult: 150,
    aoeCoverageMulti: 0.78
  }
};
