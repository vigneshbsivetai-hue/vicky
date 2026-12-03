export type ReviewRating = 'again' | 'hard' | 'good' | 'easy';

export type MasteryBucket = 'new' | 'learning' | 'young' | 'mastered';

export interface Flashcard {
  id: string;
  deckId: string;
  front: string;
  back: string;
  hint?: string;
  createdAt: number;
  /** SM-2 repetitions count (consecutive successful recalls >= good) */
  repetitions: number;
  /** Current interval in days (fractional for intraday minutes) */
  intervalDays: number;
  /** SM-2 ease factor (starts at 2.5, min 1.3) */
  easeFactor: number;
  /** Number of times rated 'again' after being learned */
  lapses: number;
  /** Total reviews recorded for this card */
  totalReviews: number;
  /** Successful reviews (hard/good/easy) */
  correctReviews: number;
  /** Epoch ms when card is next due */
  dueAt: number;
  /** Epoch ms of most recent review */
  lastReviewedAt?: number;
}

export interface Deck {
  id: string;
  title: string;
  topic: string;
  description: string;
  createdAt: number;
  updatedAt: number;
}

export interface ReviewLog {
  id: string;
  cardId: string;
  deckId: string;
  topic: string;
  rating: ReviewRating;
  reviewedAt: number;
  intervalBeforeDays: number;
  intervalAfterDays: number;
}

export interface TopicMasteryStat {
  topic: string;
  deckCount: number;
  totalCards: number;
  dueCards: number;
  newCount: number;
  learningCount: number;
  youngCount: number;
  masteredCount: number;
  masteryPercent: number;
  retentionPercent: number | null;
  averageEase: number;
  totalReviews: number;
}

export interface OverallStats {
  totalDecks: number;
  totalCards: number;
  dueCards: number;
  masteredCards: number;
  masteryPercent: number;
  retentionPercent: number | null;
  totalReviews: number;
  reviewsToday: number;
  streakDays: number;
}

export interface ForecastDay {
  dayOffset: number;
  label: string;
  dateKey: string;
  dueCount: number;
}

export interface AppDataState {
  decks: Deck[];
  cards: Flashcard[];
  reviewLogs: ReviewLog[];
}
