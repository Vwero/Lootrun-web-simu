/* Exact Wynncraft 2.2.7.0 Warrior Build Specs (Decoded from WynnBuilder 2.2.7.0) */
export const WARRIOR_BUILDS = {
  ASCENDANCY: {
    id: 'ASCENDANCY',
    name: 'Warrior — Ascendancy (Paladin / Fallen)',
    archetype: 'Paladin (Divine Right + Sacred Surge + Mantle + Radiance)',
    level: 121,
    urlHash: 'Cb0XJnDpKuGIyc3ccYE0y0W7x6Pz8tDJnr8JQeD-gVx+UZ2kZQ0',
    equipment: [
      'Shattered Aurora', 'Fidelius [W7W7W7W7]', "Champion's Valiance [F7F7]",
      'Boreal [A7A7]', 'Symbiont x2', 'Reverence', 'Valediction', 'Ascendancy [W7W7W7]'
    ],
    aspects: [
      'Aspect of Steel Chords (T3: +3.25 War Scream AoE)',
      'Aspect of Empowering Fantasy (T2: +1.65s Radiance)',
      'Aspect of Rallying Fervor (T2: +0.15 Holy Power/ability)',
      'Aspect of Skyward Strikes (T3: +1.65 Uppercut Range)',
      "Fallen's Embodiment of Blind Fury (T2: Blood Pact +6.65% dmg)"
    ],
    cycleDesc: 'Scream liên tục để gom quái (Steel Chords +3.25 AoE) -> Uppercut (Sacred Surge + Consecration + Fireworks) ngay khi đủ Holy Power',
    mobilityFactor: 1.00, // Standard movement
    defaultCastCps: 12,
    clicksPerSpell: 3,    // 12 CPS => 4.0 spells/sec theoretical, server/anim cap 3.6 spells/sec
    maxEffectiveSps: 3.6,
    radianceMult: 1.20,   // Radiance +20% positive IDs
    hasDivineRight: true, // -75% Max HP, +2% Sacred Surge Smite dmg per 100 HP lost (= 0.015 * preDivineHP)
    classDef: 1.0,        // Warrior Spear 100% base def
    atkSpd: 'FAST',
    atkSpdMult: 2.50,
    // Weapon damage after [W7W7W7] powders: [n, e, t, w, f, a]
    weaponDamages: [
      [0, 0],
      [0, 0],
      [0, 0],
      [113, 150],
      [50, 75],
      [25, 100]
    ],
    weaponPresent: [false, false, false, true, true, true],
    // Base aggregated stats (Level 121 + 9 items + armor powders + Radiance 1.2x on positive IDs + Auto SP)
    baseStats: {
      preDivineHp: 26130,
      str: 0, dex: 0, int: 65, def: 132, agi: 65,
      sdPct: 0, sdRaw: 300, damPct: 0, damRaw: 6,
      rSdPct: 48, rSdRaw: 207.6, rDamPct: 0, rDamRaw: 204,
      nSdPct: 0, eSdPct: 0, tSdPct: 0, wSdPct: 0, fSdPct: 0, aSdPct: 0,
      nDamPct: 0, eDamPct: -30, tDamPct: -30, wDamPct: 0, fDamPct: 69.6, aDamPct: 0,
      nSdRaw: 0, eSdRaw: 0, tSdRaw: 0, wSdRaw: 0, fSdRaw: 0, aSdRaw: 0,
      nDamRaw: 0, eDamRaw: -175, tDamRaw: 0, wDamRaw: 184.8, fDamRaw: 0, aDamRaw: 0,
      critDamPct: 0,
      hprRaw: 1964, hprPct: 88.8, mr: 32.4
    },
    // Active defense layers: Mythril Skin (5%), War Scream (20%), Mantle + Blessed Bulwark (70% avg uptime modeled at 62% sustained), Counter (25% situational)
    defLayers: {
      mythril: 5,
      warScream: 20,
      mantlePeak: 70,
      mantleSustained: 62,
      counter: 25
    },
    // Patch 2.2.7.0 exact Warrior spell conversions [N, E, T, W, F, A]
    spells: {
      uppercutBase:  [200, 40, 40, 30, 0, 0],   // Uppercut + Half-Moon Swipe
      fireworks:     [80, 0, 20, 0, 0, 0],
      flamingTick:   [65, 0, 0, 0, 45, 0],      // Flaming Uppercut + Hallowed Blaze (5 ticks)
      sacredSmite:   [445, 0, 0, 60, 0, 50],    // 2.2.7 nerfed Sacred Surge (255/40/30) + Consecration (190/20/20)
      warScream:     [75, 0, 0, 0, 25, 0],
      airShout:      [55, 0, 0, 0, 0, 20]
    },
    bloodPactMult: 31.65, // Blood Pact 25% + Fallen Embodiment T2 6.65% (ignored by Sacred Smite)
    warScreamDmgMult: 10,
    // Cycle parameters: Screams needed to charge Holy Power for 1 Sacred Surge Uppercut
    screamsPerUpperSingle: 5, // 1T: 5 Screams + 1 Uppercut = 6 casts
    screamsPerUpperMulti: 3,  // AoE: faster Holy Power via multi-mob Scream + Rallying Fervor + Mantle/Rejuv
    aoeCoverageSingle: 1.0,
    aoeCoverageMulti: 0.92    // Steel Chords +3.25 AoE groups almost all mobs tightly into Uppercut + Smite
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
    mobilityFactor: 0.86, // Charge-spam flight = ~14% faster travel/clear between objectives
    defaultCastCps: 12,
    clicksPerSpell: 3,    // 12 CPS => 4.0 spells/sec max, 3.6 spells/sec sustained
    maxEffectiveSps: 3.8, // Battle Monk Freestream Flow + Generalist casts extremely smoothly
    radianceMult: 1.00,
    hasDivineRight: false,
    classDef: 1.0,
    atkSpd: 'NORMAL',
    atkSpdMult: 2.05,
    // Idol weapon damage after [W7W7W7]: base wDam 220-300 + 3x W7 (11-15 each) = 253-345 Water
    weaponDamages: [
      [0, 0],
      [0, 0],
      [0, 0],
      [253, 345],
      [0, 0],
      [0, 0]
    ],
    weaponPresent: [false, false, false, true, false, false],
    baseStats: {
      preDivineHp: 18160, // Level 121 + items + 8x W7 armor powders (+600) + Tougher Skin (+100)
      str: 38, dex: 38, int: 143, def: 80, agi: 3,
      sdPct: 26, sdRaw: 324, damPct: 0, damRaw: 450, // includes Discombobulate 75x6 = +450 damRaw
      rSdPct: 0, rSdRaw: 0, rDamPct: 0, rDamRaw: 0,
      nSdPct: 0, eSdPct: 0, tSdPct: 0, wSdPct: 37, fSdPct: 0, aSdPct: 0,
      nDamPct: 0, eDamPct: 0, tDamPct: 0, wDamPct: 0, fDamPct: 0, aDamPct: 0,
      nSdRaw: 0, eSdRaw: 0, tSdRaw: 0, wSdRaw: 600, fSdRaw: 0, aSdRaw: 0,
      nDamRaw: 0, eDamRaw: -175, tDamRaw: 0, wDamRaw: 154, fDamRaw: 0, aDamRaw: 0,
      critDamPct: 0,
      hprRaw: 767, hprPct: 0, mr: 49
    },
    defLayers: {
      tougherSkin: 5,
      warScream: 20,
      flightEvasion: 32 // Airborne charge-flight avoids significant melee mob hits
    },
    // Patch 2.2.7.0 exact Battle Monk spell conversions [N, E, T, W, F, A]
    spells: {
      upperNormal:   [310, 40, 40, 30, 0, 40],  // Uppercut + Half-Moon + Whirlwind + Axe Kick
      upperPressure: [480, 85, 85, 75, 45, 85], // + Pressure (+170N, +45 ETWFA)
      flyingKick:    [275, 0, 0, 50, 0, 75],    // +150% Acceleration (15 stacks)
      bashSingle:    [170, 30, 30, 0, 0, 0],    // Double Bash + Crushing Blow + Thunderclap
      bashThunder:   [60, 0, 30, 0, 0, 0],      // Thunderclap Bonus (6 hits total under Pressure!)
      warScream:     [75, 0, 0, 0, 25, 0],
      airShout:      [75, 0, 10, 0, 0, 30],     // Air Shout + Reverberance (~2 hits avg)
      cycloneTick:   [40, 0, 0, 0, 10, 20]      // 2.857 ticks/sec continuous AoE
    },
    harmonyMult: 20,      // 5 stacks * 4%
    warScreamDmgMult: 10, // War Scream Strength +10% (max vs Pressure 8%)
    accelMult: 150,       // 15 stacks * 10% on Flying Kick
    aoeCoverageSingle: 1.0,
    aoeCoverageMulti: 0.78 // Good AoE (Bash+Thunderclap, Uppercut, Cyclone, Scream) though Flying Kick is tighter
  }
};
