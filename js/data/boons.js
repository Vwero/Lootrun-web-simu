/* 17 Boons Catalog (Patch 2.2.6_4 / 2.2.7) — Real Stat Contributions per 100% Potency */
export const BOONS = [
  { id: 'PERSNICKETY',         name: 'Persnickety',         group: 'EHP',           dynamic: 'STATIC',      hpPer100: 3600, drPer100: 3.5, spAdd: null,  sdPctPer100: 0,  desc: '+3,600 HP & DR / 100% Pot (Cực mạnh cho Ascendancy Divine Right!)' },
  { id: 'PICKY_LOOTER',        name: 'Picky Looter',        group: 'AGI_DEF',       dynamic: 'STATIC',      hpPer100: 1200, drPer100: 2.0, spAdd: 'DEF', sdPctPer100: 0,  desc: '+DEF/AGI Skill Points & +1,200 HP / 100% Pot' },
  { id: 'HEAVENSENT',          name: 'Heavensent',          group: 'EHP',           dynamic: 'HIGH_HP',     hpPer100: 4200, drPer100: 3.0, spAdd: null,  sdPctPer100: 0,  desc: '+4,200 HP & HPR / 100% Pot (Cẩn thận bẫy -HPR%)' },
  { id: 'SLOWRUNNER',          name: 'Slowrunner',          group: 'AGI_DEF',       dynamic: 'LOW_TIMER',   hpPer100: 1400, drPer100: 3.0, spAdd: 'AGI', sdPctPer100: 12, desc: 'Mạnh tối đa khi Timer < 6:00 (360s)' },
  { id: 'CLOCKWORKER',         name: 'Clockworker',         group: 'SPELL',         dynamic: 'HIGH_TIMER',  hpPer100: 0,    drPer100: 0,   spAdd: null,  sdPctPer100: 38, desc: '+38% Spell Dmg / 100% Pot (tăng theo Timer hiện tại)' },
  { id: 'LOOTER',              name: 'Looter',              group: 'LOOT',          dynamic: 'STATIC',      hpPer100: 600,  drPer100: 0,   spAdd: null,  sdPctPer100: 8,  desc: '+Loot Bonus & Chest Quality' },
  { id: 'SERENDIPITY',         name: 'Serendipity',         group: 'LOOT',          dynamic: 'STATIC',      hpPer100: 600,  drPer100: 0,   spAdd: null,  sdPctPer100: 8,  desc: '+Loot Quality & Rare drop chance' },
  { id: 'BAD_OMEN',            name: 'Bad Omen',            group: 'WEAKEN_ENEMY',  dynamic: 'CURSE_SCALE', hpPer100: 1000, drPer100: 4.5, spAdd: null,  sdPctPer100: 10, desc: 'Làm yếu quái tỉ lệ thuận với Curses' },
  { id: 'MIDAS_TOUCH',         name: 'Midas Touch',         group: 'DEX_STR',       dynamic: 'PULL_SCALE',  hpPer100: 0,    drPer100: 0,   spAdd: 'DEX', sdPctPer100: 26, desc: '+DEX/STR & Spell Dmg theo lượng Pulls' },
  { id: 'KILLSTREAK',          name: 'Killstreak',          group: 'SPELL',         dynamic: 'STATIC',      hpPer100: 0,    drPer100: 0,   spAdd: null,  sdPctPer100: 42, desc: '+42% Spell & Main Attack Dmg / 100% Pot' },
  { id: 'PERSISTENT_CHAMPION', name: 'Persistent Champion', group: 'EHP',           dynamic: 'CHAL_SCALE',  hpPer100: 3800, drPer100: 3.0, spAdd: null,  sdPctPer100: 10, desc: '+3,800 HP tăng dần theo số Challenge đã qua (Fuel Ascendancy!)' },
  { id: 'PATIENT_CHAMPION',    name: 'Patient Champion',    group: 'WEAKEN_ENEMY',  dynamic: 'STATIC',      hpPer100: 1200, drPer100: 4.0, spAdd: null,  sdPctPer100: 0,  desc: 'Giảm sát thương & tốc độ quái' },
  { id: 'PARSIMONIOUS',        name: 'Parsimonious',        group: 'SPELL',         dynamic: 'CHEST_SCALE', hpPer100: 0,    drPer100: 0,   spAdd: null,  sdPctPer100: 36, desc: '+36% Dmg theo số Rương đã mở' },
  { id: 'MADMAN',              name: 'Madman',              group: 'SPELL',         dynamic: 'MADMAN_8',    hpPer100: 0,    drPer100: 0,   spAdd: 'STR', sdPctPer100: 46, desc: '+46% Dmg & STR (đạt 100% sức mạnh khi có >= 8 Curses)' },
  { id: 'LIGHTBRINGER',        name: 'Lightbringer',        group: 'AGI_DEF',       dynamic: 'BOON_SCALE',  hpPer100: 2400, drPer100: 3.5, spAdd: 'DEF', sdPctPer100: 0,  desc: '+2,400 HP & DEF tăng theo tổng số Boon đang có' },
  { id: 'MOB_SLAUGHTER',       name: 'Mob Slaughter',       group: 'DEX_STR',       dynamic: 'STATIC',      hpPer100: 0,    drPer100: 0,   spAdd: 'STR', sdPctPer100: 32, desc: '+STR/DEX & +32% Dmg lên quái / 100% Pot' },
  { id: 'RETROGRADE_CHAMPION', name: 'Retrograde Champion', group: 'MOBILITY_MANA', dynamic: 'STATIC',      hpPer100: 800,  drPer100: 1.0, spAdd: 'INT', sdPctPer100: 15, desc: '+INT / Mana Regen / Walk Speed' }
];
