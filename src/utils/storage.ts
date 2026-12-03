import type { AppDataState } from '../types/flashcards';
import { buildSeedData } from '../data/seedDecks';

const STORAGE_KEY = 'recall_srs_app_v1';

export function loadAppData(): AppDataState {
  if (typeof window === 'undefined') {
    return buildSeedData();
  }

  try {
    const raw = window.localStorage.getItem(STORAGE_KEY);
    if (!raw) {
      const seed = buildSeedData();
      saveAppData(seed);
      return seed;
    }

    const parsed = JSON.parse(raw) as Partial<AppDataState>;
    if (!Array.isArray(parsed.decks) || !Array.isArray(parsed.cards)) {
      const seed = buildSeedData();
      saveAppData(seed);
      return seed;
    }

    return {
      decks: parsed.decks,
      cards: parsed.cards,
      reviewLogs: Array.isArray(parsed.reviewLogs) ? parsed.reviewLogs : [],
    };
  } catch {
    return buildSeedData();
  }
}

export function saveAppData(state: AppDataState): void {
  if (typeof window === 'undefined') return;
  try {
    window.localStorage.setItem(STORAGE_KEY, JSON.stringify(state));
  } catch {
    // Ignore storage quota errors cleanly
  }
}

export function resetToSeedData(): AppDataState {
  const seed = buildSeedData();
  saveAppData(seed);
  return seed;
}
