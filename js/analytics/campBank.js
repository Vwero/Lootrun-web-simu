/* Persistent Per-Camp Sacrificed Pull Vault (Mirrors CampBankStore.java — S / (S + 1)) */
const BANK_STORAGE_KEY = 'wynnlootrun_v4_camp_banks';
const MIN_CHALLENGES_TO_CONSUME = 4;

export function sacrificeRetentionRatio(sacrifices) {
  const s = Math.max(0, Math.floor(Number(sacrifices) || 0));
  if (s <= 0) return 0;
  return s / (s + 1);
}

export function computeSacrificedPulls(totalPulls, sacrifices) {
  const p = Math.max(0, Math.floor(Number(totalPulls) || 0));
  const s = Math.max(0, Math.floor(Number(sacrifices) || 0));
  if (p <= 0 || s <= 0) return 0;
  return Math.floor((p * s) / (s + 1));
}

export function getAllCampBanks() {
  try {
    const raw = localStorage.getItem(BANK_STORAGE_KEY);
    return raw ? JSON.parse(raw) : {};
  } catch (e) {
    return {};
  }
}

function saveAllCampBanks(map) {
  try {
    localStorage.setItem(BANK_STORAGE_KEY, JSON.stringify(map || {}));
  } catch (e) {}
}

export function getCampBank(camp) {
  const all = getAllCampBanks();
  const entry = camp && all[camp];
  if (!entry) return { bankedPulls: 0, lastSacrificeCount: 0, lastUpdatedIso: '' };
  return {
    bankedPulls: Math.max(0, Number(entry.bankedPulls) || 0),
    lastSacrificeCount: Math.max(0, Number(entry.lastSacrificeCount) || 0),
    lastUpdatedIso: entry.lastUpdatedIso || ''
  };
}

export function recordCampSacrifice(camp, totalPulls, sacrifices) {
  if (!camp) return 0;
  const retained = computeSacrificedPulls(totalPulls, sacrifices);
  const all = getAllCampBanks();
  all[camp] = {
    bankedPulls: retained,
    lastSacrificeCount: Math.max(0, Math.floor(Number(sacrifices) || 0)),
    lastUpdatedIso: new Date().toISOString()
  };
  saveAllCampBanks(all);
  return retained;
}

export function consumeCampBankOnCompletion(camp, completedChallenges) {
  if (!camp || (completedChallenges || 0) < MIN_CHALLENGES_TO_CONSUME) {
    return false;
  }
  const all = getAllCampBanks();
  if (all[camp] && all[camp].bankedPulls > 0) {
    all[camp] = { bankedPulls: 0, lastSacrificeCount: 0, lastUpdatedIso: new Date().toISOString() };
    saveAllCampBanks(all);
    return true;
  }
  return false;
}

export function clearCampBank(camp) {
  const all = getAllCampBanks();
  if (camp) {
    delete all[camp];
    saveAllCampBanks(all);
  } else {
    saveAllCampBanks({});
  }
}
