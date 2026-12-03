import test from 'node:test';
import assert from 'node:assert/strict';
import { computeForecast7Days, computeOverallStats, computeStreakDays, computeTopicStats } from './stats';
import { createNewCard, DAY_MS } from './sm2';
import type { Deck, ReviewLog } from '../types/flashcards';

const NOW = new Date(2026, 11, 2, 12, 0, 0).getTime();

test('computeStreakDays counts consecutive study days ending today or yesterday', () => {
  const logs: ReviewLog[] = [
    { id: '1', cardId: 'c1', deckId: 'd1', topic: 'Bio', rating: 'good', reviewedAt: NOW, intervalBeforeDays: 0, intervalAfterDays: 1 },
    { id: '2', cardId: 'c1', deckId: 'd1', topic: 'Bio', rating: 'good', reviewedAt: NOW - DAY_MS, intervalBeforeDays: 1, intervalAfterDays: 6 },
    { id: '3', cardId: 'c1', deckId: 'd1', topic: 'Bio', rating: 'hard', reviewedAt: NOW - 2 * DAY_MS, intervalBeforeDays: 0, intervalAfterDays: 1 },
    // gap at -3 days
    { id: '4', cardId: 'c1', deckId: 'd1', topic: 'Bio', rating: 'good', reviewedAt: NOW - 4 * DAY_MS, intervalBeforeDays: 0, intervalAfterDays: 1 },
  ];

  assert.equal(computeStreakDays(logs, NOW), 3);
  assert.equal(computeStreakDays([], NOW), 0);
});

test('computeTopicStats and computeOverallStats aggregate mastery and retention accurately', () => {
  const decks: Deck[] = [
    { id: 'd1', title: 'Cell Bio', topic: 'Biology', description: '', createdAt: NOW, updatedAt: NOW },
    { id: 'd2', title: 'HTTP', topic: 'Systems', description: '', createdAt: NOW, updatedAt: NOW },
  ];

  const cards = [
    {
      ...createNewCard({ id: 'c1', deckId: 'd1', front: 'F1', back: 'B1', now: NOW }),
      totalReviews: 4,
      correctReviews: 4,
      repetitions: 4,
      intervalDays: 28,
      dueAt: NOW + 10 * DAY_MS,
    },
    createNewCard({ id: 'c2', deckId: 'd1', front: 'F2', back: 'B2', now: NOW - 1000 }), // due, new
    {
      ...createNewCard({ id: 'c3', deckId: 'd2', front: 'F3', back: 'B3', now: NOW }),
      totalReviews: 2,
      correctReviews: 1,
      repetitions: 1,
      intervalDays: 5,
      dueAt: NOW + 2 * DAY_MS,
    },
  ];

  const logs: ReviewLog[] = [
    { id: 'l1', cardId: 'c1', deckId: 'd1', topic: 'Biology', rating: 'good', reviewedAt: NOW, intervalBeforeDays: 6, intervalAfterDays: 28 },
    { id: 'l2', cardId: 'c3', deckId: 'd2', topic: 'Systems', rating: 'again', reviewedAt: NOW, intervalBeforeDays: 1, intervalAfterDays: 0.001 },
    { id: 'l3', cardId: 'c3', deckId: 'd2', topic: 'Systems', rating: 'good', reviewedAt: NOW, intervalBeforeDays: 0.001, intervalAfterDays: 5 },
  ];

  const topics = computeTopicStats(decks, cards, logs, NOW);
  const bio = topics.find((t) => t.topic === 'Biology')!;
  const sys = topics.find((t) => t.topic === 'Systems')!;

  assert.equal(bio.masteredCount, 1);
  assert.equal(bio.newCount, 1);
  assert.equal(bio.dueCards, 1);
  assert.equal(bio.masteryPercent, 50);
  assert.equal(bio.retentionPercent, 100);

  assert.equal(sys.youngCount, 1);
  assert.equal(sys.retentionPercent, 50);

  const overall = computeOverallStats(decks, cards, logs, NOW);
  assert.equal(overall.totalDecks, 2);
  assert.equal(overall.totalCards, 3);
  assert.equal(overall.dueCards, 1);
  assert.equal(overall.masteredCards, 1);
  assert.equal(overall.reviewsToday, 3);
  assert.equal(overall.retentionPercent, 67);

  const forecast = computeForecast7Days(cards, NOW);
  assert.equal(forecast.length, 7);
  assert.equal(forecast[0].label, 'Today');
  assert.equal(forecast[0].dueCount, 1);
  assert.equal(forecast[2].dueCount, 1);
});
