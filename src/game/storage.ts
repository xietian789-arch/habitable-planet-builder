/** storage.ts —— localStorage 存档（关卡进度 + 最近创造的星球 + 设置） */
import type { SaveData, SavedPlanet } from './types';

const KEY = 'habitable-planet-builder-save-v1';

export function defaultSave(): SaveData {
  return {
    levels: {
      1: { unlocked: true, bestScore: 0, stars: 0, attempts: 0 },
      2: { unlocked: false, bestScore: 0, stars: 0, attempts: 0 },
      3: { unlocked: false, bestScore: 0, stars: 0, attempts: 0 },
      4: { unlocked: false, bestScore: 0, stars: 0, attempts: 0 },
      5: { unlocked: false, bestScore: 0, stars: 0, attempts: 0 },
    },
    lastPlanets: {},
    settings: { sound: true, tutorialDone: false },
  };
}

export function loadSave(): SaveData {
  try {
    const raw = localStorage.getItem(KEY);
    if (!raw) return defaultSave();
    const parsed = JSON.parse(raw) as SaveData;
    const base = defaultSave();
    return {
      levels: { ...base.levels, ...parsed.levels },
      lastPlanets: parsed.lastPlanets ?? {},
      settings: { ...base.settings, ...parsed.settings },
    };
  } catch {
    return defaultSave();
  }
}

export function persistSave(data: SaveData): void {
  try {
    localStorage.setItem(KEY, JSON.stringify(data));
  } catch {
    /* 存储不可用时静默失败 */
  }
}

export function recordResult(
  save: SaveData,
  levelId: number,
  score: number,
  stars: number,
  pass: boolean
): SaveData {
  const next: SaveData = { ...save, levels: { ...save.levels } };
  const cur = next.levels[levelId] ?? { unlocked: true, bestScore: 0, stars: 0, attempts: 0 };
  next.levels[levelId] = {
    unlocked: true,
    bestScore: Math.max(cur.bestScore, score),
    stars: Math.max(cur.stars, stars),
    attempts: cur.attempts + 1,
  };
  if (pass && levelId < 5) {
    const nxt = next.levels[levelId + 1];
    next.levels[levelId + 1] = { ...(nxt ?? { bestScore: 0, stars: 0, attempts: 0 }), unlocked: true };
  }
  return next;
}

export function savePlanet(save: SaveData, levelId: number, planet: SavedPlanet): SaveData {
  return { ...save, lastPlanets: { ...save.lastPlanets, [levelId]: planet } };
}

/** 生成行星编号 */
export function genSerial(seed: number): string {
  const n = Math.abs(seed % 9973) + 117;
  return `HAB-${String(n).padStart(4, '0')}${String.fromCharCode(65 + (seed % 26))}`;
}
