import test from 'node:test';
import assert from 'node:assert/strict';
import {
  buildStudyQueue,
  createNewCard,
  DAY_MS,
  formatInterval,
  getCardMasteryBucket,
  previewIntervals,
  scheduleCard,
} from './sm2';

const BASE_TIME = 1_700_000_000_000;

test('SM-2 scheduleCard progresses new cards appropriately across all 4 ratings', () => {
  const card = createNewCard({
    id: 'c1',
    deckId: 'd1',
    front: 'What is ATP?',
    back: 'Adenosine triphosphate',
    now: BASE_TIME,
  });

  const againCard = scheduleCard(card, 'again', BASE_TIME);
  assert.equal(againCard.repetitions, 0);
  assert.equal(formatInterval(againCard.intervalDays), '< 1m');
  assert.equal(againCard.easeFactor, 2.3);
  assert.equal(againCard.correctReviews, 0);
  assert.equal(againCard.totalReviews, 1);

  const hardCard = scheduleCard(card, 'hard', BASE_TIME);
  assert.equal(hardCard.repetitions, 1);
  assert.equal(formatInterval(hardCard.intervalDays), '10m');
  assert.equal(hardCard.easeFactor, 2.35);
  assert.equal(hardCard.correctReviews, 1);

  const goodCard = scheduleCard(card, 'good', BASE_TIME);
  assert.equal(goodCard.repetitions, 1);
  assert.equal(goodCard.intervalDays, 1);
  assert.equal(formatInterval(goodCard.intervalDays), '1d');

  const easyCard = scheduleCard(card, 'easy', BASE_TIME);
  assert.equal(easyCard.repetitions, 2);
  assert.equal(easyCard.intervalDays, 4);
  assert.equal(easyCard.easeFactor, 2.65);
  assert.equal(formatInterval(easyCard.intervalDays), '4d');
});

test('SM-2 good progression moves 1d -> 6d -> ~15d -> mastered', () => {
  let card = createNewCard({
    id: 'c2',
    deckId: 'd1',
    front: 'Mitosis phases',
    back: 'PMAT',
    now: BASE_TIME,
  });

  card = scheduleCard(card, 'good', BASE_TIME);
  assert.equal(card.intervalDays, 1);
  assert.equal(getCardMasteryBucket(card), 'young');

  card = scheduleCard(card, 'good', BASE_TIME + 1 * DAY_MS);
  assert.equal(card.intervalDays, 6);
  assert.equal(getCardMasteryBucket(card), 'young');

  card = scheduleCard(card, 'good', BASE_TIME + 7 * DAY_MS);
  assert.equal(card.intervalDays, 15);
  assert.equal(getCardMasteryBucket(card), 'young');

  card = scheduleCard(card, 'good', BASE_TIME + 22 * DAY_MS);
  assert.ok(card.intervalDays >= 21);
  assert.equal(getCardMasteryBucket(card), 'mastered');
});

test('SM-2 lapse resets repetitions, increments lapses, and respects minimum ease factor 1.3', () => {
  let card = createNewCard({
    id: 'c3',
    deckId: 'd1',
    front: 'Q',
    back: 'A',
    now: BASE_TIME,
  });

  card = scheduleCard(card, 'good', BASE_TIME);
  card = scheduleCard(card, 'good', BASE_TIME + DAY_MS);
  assert.equal(card.repetitions, 2);

  for (let i = 0; i < 10; i++) {
    card = scheduleCard(card, 'again', BASE_TIME + 2 * DAY_MS + i * 60_000);
  }
  assert.equal(card.repetitions, 0);
  assert.equal(card.easeFactor, 1.3);
  assert.equal(card.lapses, 1);
});

test('previewIntervals returns distinct readable labels', () => {
  const card = createNewCard({
    id: 'c4',
    deckId: 'd1',
    front: 'Front',
    back: 'Back',
    now: BASE_TIME,
  });
  const previews = previewIntervals(card, BASE_TIME);
  assert.deepEqual(previews, {
    again: '< 1m',
    hard: '10m',
    good: '1d',
    easy: '4d',
  });
});

test('buildStudyQueue orders learning cards first, then overdue reviews, then new cards', () => {
  const newCard = createNewCard({
    id: 'new',
    deckId: 'd1',
    front: 'New',
    back: 'B',
    now: BASE_TIME,
  });

  const learningCard = scheduleCard(
    createNewCard({ id: 'learn', deckId: 'd1', front: 'Learn', back: 'B', now: BASE_TIME - 5000 }),
    'again',
    BASE_TIME - 120_000
  );

  const overdueCard = {
    ...createNewCard({ id: 'overdue', deckId: 'd1', front: 'Overdue', back: 'B', now: BASE_TIME - 5 * DAY_MS }),
    repetitions: 2,
    intervalDays: 3,
    totalReviews: 2,
    correctReviews: 2,
    dueAt: BASE_TIME - 10_000,
  };

  const futureCard = {
    ...createNewCard({ id: 'future', deckId: 'd1', front: 'Future', back: 'B', now: BASE_TIME }),
    repetitions: 1,
    intervalDays: 5,
    totalReviews: 1,
    correctReviews: 1,
    dueAt: BASE_TIME + 5 * DAY_MS,
  };

  const queue = buildStudyQueue([newCard, futureCard, overdueCard, learningCard], { now: BASE_TIME });
  assert.deepEqual(
    queue.map((c) => c.id),
    ['learn', 'overdue', 'new']
  );
});
