import type { Flashcard, MasteryBucket, ReviewRating } from '../types/flashcards';

export const MINUTE_MS = 60 * 1000;
export const DAY_MS = 24 * 60 * 60 * 1000;
export const DEFAULT_EASE_FACTOR = 2.5;
export const MIN_EASE_FACTOR = 1.3;

export function createNewCard(params: {
  id: string;
  deckId: string;
  front: string;
  back: string;
  hint?: string;
  now?: number;
}): Flashcard {
  const now = params.now ?? Date.now();
  return {
    id: params.id,
    deckId: params.deckId,
    front: params.front.trim(),
    back: params.back.trim(),
    hint: params.hint?.trim() || undefined,
    createdAt: now,
    repetitions: 0,
    intervalDays: 0,
    easeFactor: DEFAULT_EASE_FACTOR,
    lapses: 0,
    totalReviews: 0,
    correctReviews: 0,
    dueAt: now,
  };
}

/**
 * Pure SM-2 inspired spaced repetition scheduler.
 * - Again: resets repetitions, short intraday re-learn (1 minute), drops ease factor by 0.20.
 * - Hard: keeps learning short (10m) on first pass, or 1.2x current interval with slight ease penalty (-0.15).
 * - Good: standard progression (1d -> 6d -> interval * easeFactor).
 * - Easy: accelerated progression (4d on new card, or interval * easeFactor * 1.3) and +0.15 ease boost.
 */
export function scheduleCard(
  card: Flashcard,
  rating: ReviewRating,
  now: number = Date.now()
): Flashcard {
  let repetitions = card.repetitions;
  let intervalDays = card.intervalDays;
  let easeFactor = card.easeFactor || DEFAULT_EASE_FACTOR;
  let lapses = card.lapses;

  const isSuccess = rating !== 'again';

  if (rating === 'again') {
    if (card.totalReviews > 0 && card.repetitions > 0) {
      lapses += 1;
    }
    repetitions = 0;
    // 1 minute re-queue interval expressed in days
    intervalDays = 1 / (24 * 60);
    easeFactor = Math.max(MIN_EASE_FACTOR, Number((easeFactor - 0.2).toFixed(2)));
  } else if (rating === 'hard') {
    if (repetitions === 0) {
      // 10 minutes intraday step
      intervalDays = 10 / (24 * 60);
      repetitions = 1;
    } else if (repetitions === 1 && intervalDays < 1) {
      intervalDays = 0.5; // 12 hours
      repetitions = 1;
    } else {
      intervalDays = Math.max(1, Number((Math.max(1, intervalDays) * 1.2).toFixed(2)));
      repetitions += 1;
    }
    easeFactor = Math.max(MIN_EASE_FACTOR, Number((easeFactor - 0.15).toFixed(2)));
  } else if (rating === 'good') {
    if (repetitions === 0 || intervalDays < 1) {
      intervalDays = 1;
      repetitions = 1;
    } else if (repetitions === 1) {
      intervalDays = 6;
      repetitions = 2;
    } else {
      intervalDays = Math.max(
        Math.round(intervalDays) + 1,
        Math.round(intervalDays * easeFactor)
      );
      repetitions += 1;
    }
  } else if (rating === 'easy') {
    if (repetitions === 0 || intervalDays < 1) {
      intervalDays = 4;
      repetitions = 2;
    } else if (repetitions === 1) {
      intervalDays = 8;
      repetitions = 2;
    } else {
      intervalDays = Math.max(
        Math.round(intervalDays) + 2,
        Math.round(intervalDays * easeFactor * 1.3)
      );
      repetitions += 1;
    }
    easeFactor = Number(Math.min(3.2, easeFactor + 0.15).toFixed(2));
  }

  const dueAt = now + Math.round(intervalDays * DAY_MS);

  return {
    ...card,
    repetitions,
    intervalDays,
    easeFactor,
    lapses,
    totalReviews: card.totalReviews + 1,
    correctReviews: card.correctReviews + (isSuccess ? 1 : 0),
    dueAt,
    lastReviewedAt: now,
  };
}

export function previewIntervals(
  card: Flashcard,
  now: number = Date.now()
): Record<ReviewRating, string> {
  const ratings: ReviewRating[] = ['again', 'hard', 'good', 'easy'];
  return {
    again: formatInterval(scheduleCard(card, 'again', now).intervalDays),
    hard: formatInterval(scheduleCard(card, 'hard', now).intervalDays),
    good: formatInterval(scheduleCard(card, 'good', now).intervalDays),
    easy: formatInterval(scheduleCard(card, 'easy', now).intervalDays),
  };
}

export function formatInterval(intervalDays: number): string {
  if (intervalDays <= 0) return 'Now';
  const totalMinutes = Math.round(intervalDays * 24 * 60);
  if (totalMinutes < 2) return '< 1m';
  if (totalMinutes < 60) return `${totalMinutes}m`;
  const totalHours = Math.round(intervalDays * 24);
  if (totalHours < 24) return `${totalHours}h`;
  const days = Math.round(intervalDays);
  if (days < 30) return `${days}d`;
  if (days < 365) {
    const months = Number((days / 30).toFixed(1));
    return `${months % 1 === 0 ? months.toFixed(0) : months}mo`;
  }
  const years = Number((days / 365).toFixed(1));
  return `${years % 1 === 0 ? years.toFixed(0) : years}y`;
}

export function isCardDue(card: Flashcard, now: number = Date.now()): boolean {
  return card.dueAt <= now;
}

/**
 * Classifies a card into mastery buckets:
 * - new: never reviewed
 * - learning: reviewed, interval < 1 day (intraday steps or lapsed)
 * - young: interval >= 1 day and < 21 days
 * - mastered: interval >= 21 days
 */
export function getCardMasteryBucket(card: Flashcard): MasteryBucket {
  if (card.totalReviews === 0) return 'new';
  if (card.intervalDays < 1) return 'learning';
  if (card.intervalDays < 21) return 'young';
  return 'mastered';
}

/**
 * Orders due cards for optimal study:
 * 1. Learning/lapsed cards (due intraday) first
 * 2. Overdue review cards (earliest dueAt first)
 * 3. Never-seen new cards (oldest createdAt first)
 */
export function buildStudyQueue(
  cards: Flashcard[],
  options: { includeAll?: boolean; now?: number } = {}
): Flashcard[] {
  const now = options.now ?? Date.now();
  const pool = options.includeAll ? [...cards] : cards.filter((c) => isCardDue(c, now));

  return pool.sort((a, b) => {
    const bucketWeight = (c: Flashcard) => {
      const bucket = getCardMasteryBucket(c);
      if (bucket === 'learning') return 0;
      if (bucket === 'young' || bucket === 'mastered') return 1;
      return 2; // new
    };

    const wa = bucketWeight(a);
    const wb = bucketWeight(b);
    if (wa !== wb) return wa - wb;
    if (a.dueAt !== b.dueAt) return a.dueAt - b.dueAt;
    return a.createdAt - b.createdAt;
  });
}
