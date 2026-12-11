import { ALL_CAMPAIGN_LEVELS, DEFAULT_SETTINGS, WEAPON_ORDER } from './constants.js';

const KEYS = {
  PROGRESS: 'deadsector_progress_v1',
  SETTINGS: 'deadsector_settings_v1',
  SURVIVAL: 'deadsector_survival_v1',
  CONTROLLER: 'deadsector_controller_v1'
};

export function loadProgress() {
  try {
    const raw = localStorage.getItem(KEYS.PROGRESS);
    if (raw) {
      const parsed = JSON.parse(raw);
      const unlockedChapterIndex = Math.max(1, Number(parsed.unlockedChapterIndex || 1));
      const derivedMinLevel = Math.min(ALL_CAMPAIGN_LEVELS.length, (unlockedChapterIndex - 1) * 3 + 1);
      const unlockedLevelIndex = Math.max(
        derivedMinLevel,
        Number(parsed.unlockedLevelIndex || derivedMinLevel)
      );
      return {
        unlockedChapterIndex,
        unlockedLevelIndex,
        completedChapters: Array.isArray(parsed.completedChapters) ? parsed.completedChapters : [],
        completedLevels: Array.isArray(parsed.completedLevels) ? parsed.completedLevels : [],
        collectedIntel: Array.isArray(parsed.collectedIntel) ? parsed.collectedIntel : [],
        unlockedWeapons: Array.isArray(parsed.unlockedWeapons)
          ? parsed.unlockedWeapons.filter((w) => WEAPON_ORDER.includes(w))
          : ['pistol'],
        bestChapterScores: parsed.bestChapterScores || {},
        bestLevelScores: parsed.bestLevelScores || {}
      };
    }
  } catch {
    // ignore corrupted local storage
  }
  return {
    unlockedChapterIndex: 1,
    unlockedLevelIndex: 1,
    completedChapters: [],
    completedLevels: [],
    collectedIntel: [],
    unlockedWeapons: ['pistol'],
    bestChapterScores: {},
    bestLevelScores: {}
  };
}

export function recordIntelCollected(progress, intelId) {
  if (!intelId) return progress;
  if (progress.collectedIntel?.includes(intelId)) return progress;
  const next = {
    ...progress,
    collectedIntel: [...(progress.collectedIntel || []), intelId]
  };
  saveProgress(next);
  return next;
}

export function saveProgress(progress) {
  try {
    localStorage.setItem(KEYS.PROGRESS, JSON.stringify(progress));
  } catch {
    // ignore quota errors
  }
}

export function unlockWeaponInProgress(progress, weaponId) {
  if (!WEAPON_ORDER.includes(weaponId)) return progress;
  if (progress.unlockedWeapons.includes(weaponId)) return progress;
  const next = {
    ...progress,
    unlockedWeapons: [...progress.unlockedWeapons, weaponId]
  };
  saveProgress(next);
  return next;
}

export function recordLevelClear(progress, levelId, score, rewardWeapon = null) {
  const levelIdx = ALL_CAMPAIGN_LEVELS.findIndex((l) => l.id === levelId);
  const globalOrder = levelIdx >= 0 ? levelIdx + 1 : 1;
  const levelMeta = levelIdx >= 0 ? ALL_CAMPAIGN_LEVELS[levelIdx] : null;

  const completedLevels = progress.completedLevels.includes(levelId)
    ? progress.completedLevels
    : [...progress.completedLevels, levelId];

  const completedChapters =
    rewardWeapon && levelMeta && !progress.completedChapters.includes(levelMeta.chapterId)
      ? [...progress.completedChapters, levelMeta.chapterId]
      : progress.completedChapters;

  const unlockedWeapons =
    rewardWeapon && !progress.unlockedWeapons.includes(rewardWeapon)
      ? [...progress.unlockedWeapons, rewardWeapon]
      : progress.unlockedWeapons;

  const nextUnlockedLevel = Math.min(
    ALL_CAMPAIGN_LEVELS.length,
    Math.max(progress.unlockedLevelIndex || 1, globalOrder + 1)
  );
  const nextUnlockedChapter = Math.min(
    4,
    Math.max(progress.unlockedChapterIndex || 1, Math.ceil(nextUnlockedLevel / 3))
  );

  const prevBestLevel = progress.bestLevelScores?.[levelId] || 0;
  const prevBestChapter = levelMeta ? progress.bestChapterScores?.[levelMeta.chapterId] || 0 : 0;

  const next = {
    unlockedChapterIndex: nextUnlockedChapter,
    unlockedLevelIndex: nextUnlockedLevel,
    completedChapters,
    completedLevels,
    collectedIntel: progress.collectedIntel || [],
    unlockedWeapons,
    bestChapterScores: levelMeta
      ? {
          ...progress.bestChapterScores,
          [levelMeta.chapterId]: Math.max(prevBestChapter, score)
        }
      : progress.bestChapterScores,
    bestLevelScores: {
      ...progress.bestLevelScores,
      [levelId]: Math.max(prevBestLevel, score)
    }
  };
  saveProgress(next);
  return next;
}

export function loadSettings() {
  try {
    const raw = localStorage.getItem(KEYS.SETTINGS);
    if (raw) {
      return { ...DEFAULT_SETTINGS, ...JSON.parse(raw) };
    }
  } catch {
    // ignore
  }
  return { ...DEFAULT_SETTINGS };
}

export function saveSettings(settings) {
  try {
    localStorage.setItem(KEYS.SETTINGS, JSON.stringify(settings));
  } catch {
    // ignore
  }
}

export function loadSurvivalScores() {
  try {
    const raw = localStorage.getItem(KEYS.SURVIVAL);
    if (raw) {
      const arr = JSON.parse(raw);
      return Array.isArray(arr) ? arr : [];
    }
  } catch {
    // ignore
  }
  return [];
}

export function saveSurvivalScore(entry) {
  const existing = loadSurvivalScores();
  const next = [...existing, { ...entry, date: new Date().toISOString() }]
    .sort((a, b) => b.score - a.score)
    .slice(0, 10);
  try {
    localStorage.setItem(KEYS.SURVIVAL, JSON.stringify(next));
  } catch {
    // ignore
  }
  return next;
}

export function loadControllerPrefs() {
  try {
    const raw = localStorage.getItem(KEYS.CONTROLLER);
    if (raw) {
      return {
        sensitivityX: 1.25,
        sensitivityY: 1.1,
        smoothing: 0.24,
        deadZone: 0.14,
        invertY: false,
        haptics: true,
        ...JSON.parse(raw)
      };
    }
  } catch {
    // ignore
  }
  return {
    sensitivityX: 1.25,
    sensitivityY: 1.1,
    smoothing: 0.24,
    deadZone: 0.14,
    invertY: false,
    haptics: true
  };
}

export function saveControllerPrefs(prefs) {
  try {
    localStorage.setItem(KEYS.CONTROLLER, JSON.stringify(prefs));
  } catch {
    // ignore
  }
}
