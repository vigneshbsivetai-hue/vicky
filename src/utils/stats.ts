import type {
  Deck,
  Flashcard,
  ForecastDay,
  OverallStats,
  ReviewLog,
  TopicMasteryStat,
} from '../types/flashcards';
import { DAY_MS, getCardMasteryBucket, isCardDue } from './sm2';

function toLocalDateKey(epochMs: number): string {
  const d = new Date(epochMs);
  const year = d.getFullYear();
  const month = String(d.getMonth() + 1).padStart(2, '0');
  const day = String(d.getDate()).padStart(2, '0');
  return `${year}-${month}-${day}`;
}

export function computeStreakDays(reviewLogs: ReviewLog[], now: number = Date.now()): number {
  if (reviewLogs.length === 0) return 0;

  const reviewedDates = new Set(reviewLogs.map((log) => toLocalDateKey(log.reviewedAt)));
  const todayKey = toLocalDateKey(now);
  const yesterdayKey = toLocalDateKey(now - DAY_MS);

  // Streak stays alive if user reviewed today OR yesterday
  let cursorMs: number;
  if (reviewedDates.has(todayKey)) {
    cursorMs = now;
  } else if (reviewedDates.has(yesterdayKey)) {
    cursorMs = now - DAY_MS;
  } else {
    return 0;
  }

  let streak = 0;
  while (reviewedDates.has(toLocalDateKey(cursorMs))) {
    streak += 1;
    cursorMs -= DAY_MS;
  }
  return streak;
}

export function computeTopicStats(
  decks: Deck[],
  cards: Flashcard[],
  reviewLogs: ReviewLog[],
  now: number = Date.now()
): TopicMasteryStat[] {
  const topicMap = new Map<
    string,
    {
      decks: Set<string>;
      cards: Flashcard[];
      logs: ReviewLog[];
    }
  >();

  for (const deck of decks) {
    const key = deck.topic.trim() || 'General';
    if (!topicMap.has(key)) {
      topicMap.set(key, { decks: new Set(), cards: [], logs: [] });
    }
    topicMap.get(key)!.decks.add(deck.id);
  }

  const deckTopicById = new Map(decks.map((d) => [d.id, d.topic.trim() || 'General']));

  for (const card of cards) {
    const topic = deckTopicById.get(card.deckId) ?? 'General';
    if (!topicMap.has(topic)) {
      topicMap.set(topic, { decks: new Set([card.deckId]), cards: [], logs: [] });
    }
    topicMap.get(topic)!.cards.push(card);
  }

  for (const log of reviewLogs) {
    const topic = deckTopicById.get(log.deckId) ?? (log.topic.trim() || 'General');
    if (topicMap.has(topic)) {
      topicMap.get(topic)!.logs.push(log);
    }
  }

  const stats: TopicMasteryStat[] = [];

  for (const [topic, entry] of topicMap.entries()) {
    let newCount = 0;
    let learningCount = 0;
    let youngCount = 0;
    let masteredCount = 0;
    let dueCards = 0;
    let easeSum = 0;
    let weightedScoreSum = 0;

    for (const card of entry.cards) {
      const bucket = getCardMasteryBucket(card);
      if (bucket === 'new') {
        newCount += 1;
      } else if (bucket === 'learning') {
        learningCount += 1;
        weightedScoreSum += 0.25;
      } else if (bucket === 'young') {
        youngCount += 1;
        weightedScoreSum += 0.65;
      } else {
        masteredCount += 1;
        weightedScoreSum += 1.0;
      }

      if (isCardDue(card, now)) dueCards += 1;
      easeSum += card.easeFactor;
    }

    const totalCards = entry.cards.length;
    const masteryPercent =
      totalCards === 0 ? 0 : Math.round((weightedScoreSum / totalCards) * 100);

    const totalReviewsFromLogs = entry.logs.length;
    const cardReviewsFallback = entry.cards.reduce((s, c) => s + c.totalReviews, 0);
    const totalReviews = Math.max(totalReviewsFromLogs, cardReviewsFallback);

    let retentionPercent: number | null = null;
    if (totalReviewsFromLogs > 0) {
      const passed = entry.logs.filter((l) => l.rating !== 'again').length;
      retentionPercent = Math.round((passed / totalReviewsFromLogs) * 100);
    } else if (cardReviewsFallback > 0) {
      const passed = entry.cards.reduce((s, c) => s + c.correctReviews, 0);
      retentionPercent = Math.round((passed / cardReviewsFallback) * 100);
    }

    stats.push({
      topic,
      deckCount: entry.decks.size,
      totalCards,
      dueCards,
      newCount,
      learningCount,
      youngCount,
      masteredCount,
      masteryPercent,
      retentionPercent,
      averageEase: totalCards === 0 ? 2.5 : Number((easeSum / totalCards).toFixed(2)),
      totalReviews,
    });
  }

  return stats.sort((a, b) => b.dueCards - a.dueCards || b.totalCards - a.totalCards);
}

export function computeOverallStats(
  decks: Deck[],
  cards: Flashcard[],
  reviewLogs: ReviewLog[],
  now: number = Date.now()
): OverallStats {
  const totalCards = cards.length;
  const dueCards = cards.filter((c) => isCardDue(c, now)).length;

  let weightedScoreSum = 0;
  let masteredCards = 0;

  for (const card of cards) {
    const bucket = getCardMasteryBucket(card);
    if (bucket === 'learning') weightedScoreSum += 0.25;
    else if (bucket === 'young') weightedScoreSum += 0.65;
    else if (bucket === 'mastered') {
      weightedScoreSum += 1.0;
      masteredCards += 1;
    }
  }

  const masteryPercent =
    totalCards === 0 ? 0 : Math.round((weightedScoreSum / totalCards) * 100);

  const todayKey = toLocalDateKey(now);
  const reviewsToday = reviewLogs.filter(
    (log) => toLocalDateKey(log.reviewedAt) === todayKey
  ).length;

  const totalReviews = Math.max(
    reviewLogs.length,
    cards.reduce((sum, c) => sum + c.totalReviews, 0)
  );

  let retentionPercent: number | null = null;
  if (reviewLogs.length > 0) {
    const passed = reviewLogs.filter((l) => l.rating !== 'again').length;
    retentionPercent = Math.round((passed / reviewLogs.length) * 100);
  } else {
    const cardTotal = cards.reduce((s, c) => s + c.totalReviews, 0);
    if (cardTotal > 0) {
      const cardCorrect = cards.reduce((s, c) => s + c.correctReviews, 0);
      retentionPercent = Math.round((cardCorrect / cardTotal) * 100);
    }
  }

  return {
    totalDecks: decks.length,
    totalCards,
    dueCards,
    masteredCards,
    masteryPercent,
    retentionPercent,
    totalReviews,
    reviewsToday,
    streakDays: computeStreakDays(reviewLogs, now),
  };
}

export function computeForecast7Days(
  cards: Flashcard[],
  now: number = Date.now()
): ForecastDay[] {
  const startOfToday = new Date(now);
  startOfToday.setHours(0, 0, 0, 0);
  const startMs = startOfToday.getTime();

  const days: ForecastDay[] = [];
  const weekdayFormatter = new Intl.DateTimeFormat('en-US', { weekday: 'short' });

  for (let offset = 0; offset < 7; offset++) {
    const dayStart = startMs + offset * DAY_MS;
    const dayEnd = dayStart + DAY_MS;
    const dateKey = toLocalDateKey(dayStart);
    const label = offset === 0 ? 'Today' : weekdayFormatter.format(new Date(dayStart));

    const dueCount = cards.filter((card) => {
      if (offset === 0) {
        // Everything overdue or due before end of today
        return card.dueAt < dayEnd;
      }
      return card.dueAt >= dayStart && card.dueAt < dayEnd;
    }).length;

    days.push({
      dayOffset: offset,
      label,
      dateKey,
      dueCount,
    });
  }

  return days;
}
