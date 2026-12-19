/* 33 Missions Catalog — Updated for Wynncraft Patch 2.2.7 */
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
  RADIANT_HUNTER:     { id: 'RADIANT_HUNTER',     name: 'Radiant Hunter',     cat: 'LOOT',   baseEv: 84, objPool: ['COMPLETE_CHALS', 'GAIN_PULLS', 'OPEN_CHESTS'],      desc: '+1 Pull mỗi quái Radiant hạ gục & tẩy nhẹ Rad Power.' },
  INNER_PEACE:        { id: 'INNER_PEACE',        name: 'Inner Peace',        cat: 'CURSE',  baseEv: 74, objPool: ['GAIN_CURSES', 'COMPLETE_CHALS', 'BLUE_BEACONS'],    desc: 'Giảm 33% lượng Curse nhận vào (trừ Porphyrophobia +6 phẳng).' },
  HIGH_ROLLER:        { id: 'HIGH_ROLLER',        name: 'High Roller',        cat: 'LOOT',   baseEv: 80, objPool: ['OPEN_CHESTS', 'COMPLETE_CHALS', 'GAIN_PULLS'],      desc: '+2 End Reward Rerolls ngay khi hoàn thành (giữ vĩnh viễn).' },
  REDEMPTION:         { id: 'REDEMPTION',         name: 'Redemption',         cat: 'LIFE',   baseEv: 80, objPool: ['COMPLETE_CHALS', 'GAIN_TIME', 'BLUE_BEACONS'],      desc: '+1 End Reward Sacrifice ngay khi hoàn thành (giữ vĩnh viễn).' },
  EQUILIBRIUM:        { id: 'EQUILIBRIUM',        name: 'Equilibrium',        cat: 'BUFF',   baseEv: 74, objPool: ['GAIN_CURSES', 'BLUE_BEACONS', 'COMPLETE_CHALS'],    desc: 'Mỗi Curse nhận vào tích +100% Potency (cap +600%) xả vào Blue kế tiếp (max 1000%).' },
  ROUTE_INDIGO:       { id: 'ROUTE_INDIGO',       name: 'Route Indigo',       cat: 'BUFF',   baseEv: 68, objPool: ['PURPLE_OR_BLUE', 'BLUE_BEACONS', 'COMPLETE_CHALS'], desc: 'Tự nâng Purple & Blue lên tối thiểu Tier 2 (+1 Tier), nhưng che ẩn cả 2 màu.' },
  COMPLETE_CHAOS:     { id: 'COMPLETE_CHAOS',     name: 'Complete Chaos',     cat: 'BUFF',   baseEv: 88, objPool: ['COMPLETE_CHALS', 'PURPLE_OR_BLUE', 'GAIN_PULLS'],   desc: 'Kích hoạt thêm 1 hiệu ứng Beacon ngẫu nhiên miễn phí mỗi challenge.' },
  CHRONOKINESIS:      { id: 'CHRONOKINESIS',      name: 'Chronokinesis',      cat: 'LOOT',   baseEv: 75, objPool: ['GAIN_TIME', 'OPEN_CHESTS', 'COMPLETE_CHALS'],       desc: 'Tăng thêm Pulls từ rương khi Timer duy trì mức cao.' },
  SACRIFICIAL_RITUAL: { id: 'SACRIFICIAL_RITUAL', name: 'Sacrificial Ritual', cat: 'LIFE',   baseEv: 75, objPool: ['COMPLETE_CHALS', 'GAIN_PULLS', 'BLUE_BEACONS'],     desc: '2.2.7: -1 Pull/chall nhưng +2 Remaining Challenges mỗi khi xong Mission/Trial.' },
  OPAL_OFFERING:      { id: 'OPAL_OFFERING',      name: 'Opal Offering',      cat: 'LOOT',   baseEv: 76, objPool: ['BLUE_BEACONS', 'GAIN_CURSES', 'COMPLETE_CHALS'],    desc: 'Mỗi Curse nhận vào đốt 1 Boon yếu nhất để đổi thành Pulls theo Potency.' },
  EXORCIST:           { id: 'EXORCIST',           name: 'Exorcist',           cat: 'CURSE',  baseEv: 74, objPool: ['PURPLE_OR_BLUE', 'COMPLETE_CHALS', 'GAIN_CURSES'],  desc: 'Violet tẩy 10/8/6/4 Curses thay vì cộng thêm Curse.' },
  TRAINING_ARC:       { id: 'TRAINING_ARC',       name: 'Training Arc',       cat: 'LIFE',   baseEv: 70, objPool: ['COMPLETE_CHALS', 'PURPLE_OR_BLUE', 'GAIN_TIME'],    desc: 'Violet cho +15 Pulls thay vì +10 Pulls.' },
  BELEZA_PURA:        { id: 'BELEZA_PURA',        name: 'Beleza Pura',        cat: 'BUFF',   baseEv: 78, objPool: ['BLUE_BEACONS', 'COMPLETE_CHALS', 'PURPLE_OR_BLUE'], desc: 'Khi Aqua xuất hiện trong offer, toàn bộ lựa chọn khác được +1 Tier.' },
  KINGS_COURT:        { id: 'KINGS_COURT',        name: "King's Court",       cat: 'BUFF',   baseEv: 82, objPool: ['COMPLETE_CHALS', 'PURPLE_OR_BLUE', 'GAIN_PULLS'],   desc: 'Tăng giới hạn Crimson Beacon từ 2 lên 3 lần/run (mất nếu xóa sớm).' },
  HIGH_SPIRITS:       { id: 'HIGH_SPIRITS',       name: 'High Spirits',       cat: 'BUFF',   baseEv: 68, objPool: ['BLUE_BEACONS', 'COMPLETE_CHALS', 'PURPLE_OR_BLUE'], desc: 'Tăng mạnh tỉ lệ Vibrant tự nhiên của offer lên ~44%.' },
  KNIFE_EDGE:         { id: 'KNIFE_EDGE',         name: 'Knife Edge',         cat: 'HUNT',   baseEv: 70, objPool: ['COMPLETE_CHALS', 'GAIN_PULLS', 'PURPLE_OR_BLUE'],   desc: '+1..7 Pulls/chall khi Remaining Challenges <= 7.' },
  THRILL_SEEKER:      { id: 'THRILL_SEEKER',      name: 'Thrill Seeker',      cat: 'HUNT',   baseEv: 72, objPool: ['COMPLETE_CHALS', 'GAIN_PULLS', 'BLUE_BEACONS'],     desc: 'Cộng dồn +1..4 Pulls/chall theo chuỗi lượt không lấy Green.' },
  CLEANSING_GREED:    { id: 'CLEANSING_GREED',    name: 'Cleansing Greed',    cat: 'LOOT',   baseEv: 64, objPool: ['OPEN_CHESTS', 'GAIN_CURSES', 'COMPLETE_CHALS'],     desc: 'Mở Flying Chest (Yellow) sẽ tẩy Curse và chuyển hóa thành Pulls.' },
  MATERIALISM:        { id: 'MATERIALISM',        name: 'Materialism',        cat: 'LOOT',   baseEv: 62, objPool: ['OPEN_CHESTS', 'GAIN_PULLS', 'COMPLETE_CHALS'],      desc: 'Tăng lượng rương và cộng thêm Curses mỗi lần mở Flying Chest.' },
  INTEREST_SCHEME:    { id: 'INTEREST_SCHEME',    name: 'Interest Scheme',    cat: 'LOOT',   baseEv: 66, objPool: ['OPEN_CHESTS', 'GAIN_PULLS', 'COMPLETE_CHALS'],      desc: 'Tăng lãi suất Pulls mỗi khi kích hoạt Yellow Flying Chest.' },
  JESTERS_TRICK:      { id: 'JESTERS_TRICK',      name: "Jester's Trick",     cat: 'LOOT',   baseEv: 66, objPool: ['OPEN_CHESTS', 'COMPLETE_CHALS', 'PURPLE_OR_BLUE'],  desc: 'Nhân đôi phần thưởng rương ngẫu nhiên trên Yellow.' },
  HOARDER:            { id: 'HOARDER',            name: 'Hoarder',            cat: 'LOOT',   baseEv: 58, objPool: ['OPEN_CHESTS', 'COMPLETE_CHALS', 'GAIN_PULLS'],      desc: 'Tích trữ vật phẩm để tăng điểm Boon Parsimonious & rương.' },
  BACKUP_BEAT:        { id: 'BACKUP_BEAT',        name: 'Backup Beat',        cat: 'LIFE',   baseEv: 60, objPool: ['GAIN_TIME', 'COMPLETE_CHALS', 'BLUE_BEACONS'],      desc: '+1 Beacon Reroll mỗi khi tích lũy đủ 300s thời gian.' },
  STASIS:             { id: 'STASIS',             name: 'Stasis',             cat: 'LIFE',   baseEv: 64, objPool: ['GAIN_TIME', 'COMPLETE_CHALS', 'BLUE_BEACONS'],      desc: 'Giảm tốc độ tụt Timer mỗi challenge đi 30%.' },
  TEMPORAL_SPUR:      { id: 'TEMPORAL_SPUR',      name: 'Temporal Spur',      cat: 'HUNT',   baseEv: 45, objPool: ['GAIN_TIME', 'COMPLETE_CHALS', 'GAIN_PULLS'],        desc: 'Đốt thêm Timer mỗi lượt để tăng +2 Pulls/chall.' },
  GOURMAND:           { id: 'GOURMAND',           name: 'Gourmand',           cat: 'BUFF',   baseEv: 62, objPool: ['COMPLETE_CHALS', 'BLUE_BEACONS', 'OPEN_CHESTS'],    desc: '+1 Choice Slot vĩnh viễn và tăng ngưỡng Reroll.' },
  OPTIMISM:           { id: 'OPTIMISM',           name: 'Optimism',           cat: 'BUFF',   baseEv: 64, objPool: ['COMPLETE_CHALS', 'BLUE_BEACONS', 'PURPLE_OR_BLUE'], desc: 'Tăng chất lượng Tier trung bình của offer.' },
  OSTINATO:           { id: 'OSTINATO',           name: 'Ostinato',           cat: 'BUFF',   baseEv: 48, objPool: ['BLUE_BEACONS', 'COMPLETE_CHALS', 'PURPLE_OR_BLUE'], desc: 'Tăng mạnh sức mạnh khi lấy trùng loại Boon nhưng giảm nhẹ phòng thủ.' },
  BRASS_TACKS:        { id: 'BRASS_TACKS',        name: 'Brass Tacks',        cat: 'CURSE',  baseEv: 56, objPool: ['GAIN_CURSES', 'COMPLETE_CHALS', 'BLUE_BEACONS'],    desc: 'Chuyển hóa bớt Curse thành sát thương/pull thẳng.' },
  REQUIEM:            { id: 'REQUIEM',            name: 'Requiem',            cat: 'LIFE',   baseEv: 76, objPool: ['COMPLETE_CHALS', 'BLUE_BEACONS', 'GAIN_TIME'],      desc: 'Đóng băng nhận Curse & scale quái trong 15:00 (900s); MẤT NGAY nếu xóa sớm bằng Dark Gray!' }
};
