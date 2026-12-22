/* 33 Missions Catalog — Verified Against Real Logs & Patch 2.2.7 */
export const OBJECTIVE_LABELS = {
  COMPLETE_CHALS:    'Hoàn thành {n} Challenges',
  BLUE_BEACONS:      'Lấy {n} Blue Beacon (2.2.7: 1 Boon)',
  PURPLE_OR_BLUE:    'Lấy {n} Purple hoặc Blue',
  GAIN_PULLS:        'Kiếm thêm {n} Pulls',
  GAIN_CURSES:       'Nhận thêm {n} Curses',
  GAIN_TIME:         'Tích lũy thêm {n}s Timer (2.2.7: 7-10p)',
  OPEN_CHESTS:       'Mở {n} Rương (2.2.7: 7-10 chests)',
  SURVIVE_CHALS:     'Sống sót qua {n} Challenges',
  KILL_RADIANT_MOBS: 'Hạ gục {n} quái Radiant',
  BOON_POTENCY:      'Tích lũy thêm {n}% Boon Potency'
};

export function formatObjective(objType, target) {
  const tpl = OBJECTIVE_LABELS[objType] || 'Hoàn thành mục tiêu ({n})';
  return tpl.replace('{n}', String(target != null ? target : ''));
}

export function rollMissionTarget(objType) {
  switch (objType) {
    case 'GAIN_TIME':      return 420 + Math.floor(Math.random() * 4) * 60; // 7-10 mins (2.2.7)
    case 'BLUE_BEACONS':   return 1;                                       // 1 boon (2.2.7)
    case 'OPEN_CHESTS':    return 7 + Math.floor(Math.random() * 4);       // 7-10 chests (2.2.7)
    case 'COMPLETE_CHALS': return 4 + Math.floor(Math.random() * 3);
    case 'PURPLE_OR_BLUE': return 2 + Math.floor(Math.random() * 2);
    case 'GAIN_PULLS':     return 14 + Math.floor(Math.random() * 7);
    case 'GAIN_CURSES':    return 10 + Math.floor(Math.random() * 5);
    default:               return 5;
  }
}

export const MISSIONS = {
  PORPHYROPHOBIA:     { id: 'PORPHYROPHOBIA',     name: 'Porphyrophobia',     cat: 'CURSE',  baseEv: 86, objPool: ['COMPLETE_CHALS', 'BLUE_BEACONS', 'PURPLE_OR_BLUE'], desc: '2x Pulls từ Purple; +6 Curses phẳng mỗi khi Violet xuất hiện trong offer.' },
  BALANCING_ACT:      { id: 'BALANCING_ACT',      name: 'Balancing Act',      cat: 'CURSE',  baseEv: 84, objPool: ['COMPLETE_CHALS', 'BLUE_BEACONS', 'GAIN_CURSES'],    desc: 'Tẩy 2 Curse thuộc nhóm cao nhất sau mỗi challenge.' },
  ORPHIONS_GRACE:     { id: 'ORPHIONS_GRACE',     name: "Orphion's Grace",    cat: 'BUFF',   baseEv: 82, objPool: ['BLUE_BEACONS', 'COMPLETE_CHALS', 'PURPLE_OR_BLUE'], desc: '+50% hiệu lực toàn bộ Boon đang có và nhận mới.' },
  RADIANT_HUNTER:     { id: 'RADIANT_HUNTER',     name: 'Radiant Hunter',     cat: 'LOOT',   baseEv: 84, objPool: ['COMPLETE_CHALS', 'GAIN_PULLS', 'OPEN_CHESTS'],      desc: 'Hạ quái Radiant nhận +1 Pull (max 5/chall); cứ 15 Pulls từ đây tẩy 1 Radiant Chance Curse.' },
  INNER_PEACE:        { id: 'INNER_PEACE',        name: 'Inner Peace',        cat: 'CURSE',  baseEv: 74, objPool: ['GAIN_CURSES', 'COMPLETE_CHALS', 'BLUE_BEACONS'],    desc: 'Giảm 33% lượng Curse nhận vào (trừ Porphyrophobia +6 phẳng).' },
  HIGH_ROLLER:        { id: 'HIGH_ROLLER',        name: 'High Roller',        cat: 'LOOT',   baseEv: 80, objPool: ['OPEN_CHESTS', 'COMPLETE_CHALS', 'GAIN_PULLS'],      desc: '+1 End Reward Reroll ngay khi hoàn thành (giữ vĩnh viễn khi xóa bằng Dark Gray).' },
  REDEMPTION:         { id: 'REDEMPTION',         name: 'Redemption',         cat: 'LIFE',   baseEv: 80, objPool: ['COMPLETE_CHALS', 'GAIN_TIME', 'BLUE_BEACONS'],      desc: '+1 End Reward Sacrifice ngay khi hoàn thành (giữ vĩnh viễn khi xóa bằng Dark Gray).' },
  EQUILIBRIUM:        { id: 'EQUILIBRIUM',        name: 'Equilibrium',        cat: 'BUFF',   baseEv: 74, objPool: ['GAIN_CURSES', 'BLUE_BEACONS', 'COMPLETE_CHALS'],    desc: 'Mỗi Curse nhận vào tích +100% Potency (cap +600%) xả vào Blue kế tiếp (max 1000%).' },
  ROUTE_INDIGO:       { id: 'ROUTE_INDIGO',       name: 'Route Indigo',       cat: 'BUFF',   baseEv: 68, objPool: ['PURPLE_OR_BLUE', 'BLUE_BEACONS', 'COMPLETE_CHALS'], desc: 'Tự nâng Purple & Blue lên tối thiểu Tier 2 (+2 Tier), nhưng che ẩn cả 2 màu.' },
  COMPLETE_CHAOS:     { id: 'COMPLETE_CHAOS',     name: 'Complete Chaos',     cat: 'BUFF',   baseEv: 88, objPool: ['COMPLETE_CHALS', 'PURPLE_OR_BLUE', 'GAIN_PULLS'],   desc: 'Kích hoạt thêm 1 hiệu ứng Beacon ngẫu nhiên miễn phí mỗi challenge.' },
  CHRONOKINESIS:      { id: 'CHRONOKINESIS',      name: 'Chronokinesis',      cat: 'LOOT',   baseEv: 75, objPool: ['GAIN_TIME', 'OPEN_CHESTS', 'COMPLETE_CHALS'],       desc: 'Mở rương thường (non-flying) cho +1 Pull nhưng trừ 10s (+5s/rương) từ Timer; xong chall giảm 15s phạt.' },
  SACRIFICIAL_RITUAL: { id: 'SACRIFICIAL_RITUAL', name: 'Sacrificial Ritual', cat: 'LIFE',   baseEv: 82, objPool: ['COMPLETE_CHALS', 'GAIN_PULLS', 'BLUE_BEACONS'],     desc: '2.2.7: Sau mỗi challenge tiêu 1 Pull để nhận +2 Remaining Challenges (dừng khi chạm trần 100 hoặc Rem=1).' },
  OPAL_OFFERING:      { id: 'OPAL_OFFERING',      name: 'Opal Offering',      cat: 'LOOT',   baseEv: 76, objPool: ['BLUE_BEACONS', 'GAIN_CURSES', 'COMPLETE_CHALS'],    desc: 'Mỗi Curse nhận vào đốt 1 Boon yếu nhất để đổi thành Pulls theo Potency.' },
  EXORCIST:           { id: 'EXORCIST',           name: 'Exorcist',           cat: 'CURSE',  baseEv: 74, objPool: ['PURPLE_OR_BLUE', 'COMPLETE_CHALS', 'GAIN_CURSES'],  desc: 'Violet tẩy 10/8/6/4 Curses thay vì cộng thêm Curse.' },
  TRAINING_ARC:       { id: 'TRAINING_ARC',       name: 'Training Arc',       cat: 'LIFE',   baseEv: 75, objPool: ['COMPLETE_CHALS', 'PURPLE_OR_BLUE', 'GAIN_TIME'],    desc: 'Cứ 120s thời gian nhận thêm tích +1 Pull (max +15) dồn vào lần chọn Violet kế tiếp rồi reset.' },
  BELEZA_PURA:        { id: 'BELEZA_PURA',        name: 'Beleza Pura',        cat: 'BUFF',   baseEv: 78, objPool: ['BLUE_BEACONS', 'COMPLETE_CHALS', 'PURPLE_OR_BLUE'], desc: 'Khi Aqua xuất hiện trong offer hiện tại, toàn bộ lựa chọn khác được +1 Tier.' },
  KINGS_COURT:        { id: 'KINGS_COURT',        name: "King's Court",       cat: 'BUFF',   baseEv: 82, objPool: ['COMPLETE_CHALS', 'PURPLE_OR_BLUE', 'GAIN_PULLS'],   desc: 'Tăng giới hạn Crimson Beacon từ 2 lên 3 lần/run (mất nếu xóa sớm).' },
  HIGH_SPIRITS:       { id: 'HIGH_SPIRITS',       name: 'High Spirits',       cat: 'BUFF',   baseEv: 68, objPool: ['BLUE_BEACONS', 'COMPLETE_CHALS', 'PURPLE_OR_BLUE'], desc: 'Tăng mạnh tỉ lệ Vibrant tự nhiên của offer lên ~44%.' },
  KNIFE_EDGE:         { id: 'KNIFE_EDGE',         name: 'Knife Edge',         cat: 'HUNT',   baseEv: 76, objPool: ['COMPLETE_CHALS', 'GAIN_PULLS', 'PURPLE_OR_BLUE'],   desc: '+1..7 Pulls/chall khi Remaining Challenges <= 7.' },
  THRILL_SEEKER:      { id: 'THRILL_SEEKER',      name: 'Thrill Seeker',      cat: 'HUNT',   baseEv: 72, objPool: ['COMPLETE_CHALS', 'GAIN_PULLS', 'BLUE_BEACONS'],     desc: 'Tích chuỗi không lấy Green; mỗi Red challenge thưởng +1..4 Pulls (reset khi lấy Green).' },
  CLEANSING_GREED:    { id: 'CLEANSING_GREED',    name: 'Cleansing Greed',    cat: 'LOOT',   baseEv: 74, objPool: ['OPEN_CHESTS', 'GAIN_CURSES', 'COMPLETE_CHALS'],     desc: 'Mỗi Flying Chest mở ra sẽ tẩy 1 Curse.' },
  MATERIALISM:        { id: 'MATERIALISM',        name: 'Materialism',        cat: 'LOOT',   baseEv: 76, objPool: ['OPEN_CHESTS', 'GAIN_PULLS', 'COMPLETE_CHALS'],      desc: 'Mọi Challenge sau khi hoàn thành đều tự spawn thêm 2 Flying Chests.' },
  INTEREST_SCHEME:    { id: 'INTEREST_SCHEME',    name: 'Interest Scheme',    cat: 'LOOT',   baseEv: 68, objPool: ['OPEN_CHESTS', 'GAIN_PULLS', 'COMPLETE_CHALS'],      desc: 'Cứ 2 Pulls kiếm được tích +1 Flying Chest (max +15) xả vào lần lấy Yellow kế tiếp.' },
  JESTERS_TRICK:      { id: 'JESTERS_TRICK',      name: "Jester's Trick",     cat: 'LOOT',   baseEv: 74, objPool: ['OPEN_CHESTS', 'COMPLETE_CHALS', 'PURPLE_OR_BLUE'],  desc: 'Flying Chests có tỉ lệ (~40%, TB 2-3 rương/lần) cộng thêm +1 End Reward Pull (mặc định Flying Chest chỉ rơi đồ theo LQ/LB).' },
  HOARDER:            { id: 'HOARDER',            name: 'Hoarder',            cat: 'LOOT',   baseEv: 60, objPool: ['OPEN_CHESTS', 'COMPLETE_CHALS', 'GAIN_PULLS'],      desc: 'Mỗi 8 Flying Chests mở ra tặng 1 lựa chọn Boon (1/2) ở 300% Potency.' },
  BACKUP_BEAT:        { id: 'BACKUP_BEAT',        name: 'Backup Beat',        cat: 'LIFE',   baseEv: 72, objPool: ['GAIN_TIME', 'COMPLETE_CHALS', 'BLUE_BEACONS'],      desc: 'Tích lũy đủ 300s thời gian nhận thêm (Camp + Green) -> +1 Beacon Reroll.' },
  STASIS:             { id: 'STASIS',             name: 'Stasis',             cat: 'LIFE',   baseEv: 60, objPool: ['GAIN_TIME', 'COMPLETE_CHALS', 'BLUE_BEACONS'],      desc: 'Đóng băng tụt Timer trong lúc chọn Beacon giữa các challenge (tiết kiệm ~12s/lượt).' },
  TEMPORAL_SPUR:      { id: 'TEMPORAL_SPUR',      name: 'Temporal Spur',      cat: 'HUNT',   baseEv: 25, objPool: ['GAIN_TIME', 'COMPLETE_CHALS', 'GAIN_PULLS'],        desc: 'Khi Timer > 120s (trừ lượt cuối & bị vô hiệu hóa khi Side Hustle đang active): trừ -120s Timer để nhận ngẫu nhiên 1-2 Flying Chests, +3 Pulls hoặc +1 Challenge.' },
  GOURMAND:           { id: 'GOURMAND',           name: 'Gourmand',           cat: 'BUFF',   baseEv: 72, objPool: ['COMPLETE_CHALS', 'BLUE_BEACONS', 'OPEN_CHESTS'],    desc: 'Mỗi lần bấm Reroll Beacon tăng +2 Beacon Choices (max 6) trong lượt hiện tại; reset khi nhận challenge.' },
  OPTIMISM:           { id: 'OPTIMISM',           name: 'Optimism',           cat: 'BUFF',   baseEv: 73, objPool: ['COMPLETE_CHALS', 'BLUE_BEACONS', 'PURPLE_OR_BLUE'], desc: 'Khi Reroll, các Beacon đã xuất hiện trên offer sẽ KHÔNG hiện lại nữa (trừ khi cạn pool).' },
  OSTINATO:           { id: 'OSTINATO',           name: 'Ostinato',           cat: 'BUFF',   baseEv: 32, objPool: ['BLUE_BEACONS', 'COMPLETE_CHALS', 'PURPLE_OR_BLUE'], desc: 'Lấy trùng Boon thưởng +1 Pull mỗi bản trùng đã có, nhưng giảm 50% hiệu lực của Boon trùng.' },
  BRASS_TACKS:        { id: 'BRASS_TACKS',        name: 'Brass Tacks',        cat: 'CURSE',  baseEv: 64, objPool: ['GAIN_CURSES', 'COMPLETE_CHALS', 'BLUE_BEACONS'],    desc: 'Mỗi khi lấy Orange Beacon sẽ tẩy 2 Curses nhân với số Beacon Choices hiện có.' },
  REQUIEM:            { id: 'REQUIEM',            name: 'Requiem',            cat: 'LIFE',   baseEv: 76, objPool: ['COMPLETE_CHALS', 'BLUE_BEACONS', 'GAIN_TIME'],      desc: 'Đóng băng nhận Curse & scale quái trong 15:00 (900s); MẤT NGAY nếu xóa sớm bằng Dark Gray!' }
};
