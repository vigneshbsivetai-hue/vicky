import React, { useCallback, useEffect, useMemo, useState } from 'react';
import { ArrowLeft, CheckCircle2, Eye, Lightbulb, RotateCcw, Undo2 } from 'lucide-react';
import type { Deck, Flashcard, ReviewRating } from '../types/flashcards';
import { formatInterval, previewIntervals, scheduleCard } from '../utils/sm2';

interface StudyViewProps {
  deckTitle: string;
  deckTopic?: string;
  decksById: Map<string, Deck>;
  initialQueue: Flashcard[];
  allCardsMap: Map<string, Flashcard>;
  isPracticeMode: boolean;
  onRateCard: (updatedCard: Flashcard, rating: ReviewRating, beforeIntervalDays: number) => void;
  onUndoLastReview: (previousCard: Flashcard) => void;
  onExit: () => void;
  onPracticeAll?: () => void;
}

interface SessionHistoryEntry {
  cardSnapshot: Flashcard;
  rating: ReviewRating;
  insertedAgain: boolean;
}

const RATING_CONFIG: Array<{
  rating: ReviewRating;
  keyHint: string;
  label: string;
  sublabel: string;
  buttonClass: string;
}> = [
  {
    rating: 'again',
    keyHint: '1',
    label: 'Again',
    sublabel: 'Reset & retry',
    buttonClass:
      'border-red-200 bg-red-50/70 text-red-900 hover:bg-red-100 hover:border-red-300',
  },
  {
    rating: 'hard',
    keyHint: '2',
    label: 'Hard',
    sublabel: 'Struggled',
    buttonClass:
      'border-amber-200 bg-amber-50/70 text-amber-900 hover:bg-amber-100 hover:border-amber-300',
  },
  {
    rating: 'good',
    keyHint: '3',
    label: 'Good',
    sublabel: 'Recalled',
    buttonClass:
      'border-blue-200 bg-blue-50/80 text-blue-950 hover:bg-blue-100 hover:border-blue-300',
  },
  {
    rating: 'easy',
    keyHint: '4',
    label: 'Easy',
    sublabel: 'Effortless',
    buttonClass:
      'border-emerald-200 bg-emerald-50/70 text-emerald-900 hover:bg-emerald-100 hover:border-emerald-300',
  },
];

export const StudyView: React.FC<StudyViewProps> = ({
  deckTitle,
  deckTopic,
  decksById,
  initialQueue,
  allCardsMap,
  isPracticeMode,
  onRateCard,
  onUndoLastReview,
  onExit,
  onPracticeAll,
}) => {
  const [queue, setQueue] = useState<string[]>(() => initialQueue.map((c) => c.id));
  const [cursor, setCursor] = useState<number>(0);
  const [isFlipped, setIsFlipped] = useState<boolean>(false);
  const [showHint, setShowHint] = useState<boolean>(false);
  const [history, setHistory] = useState<SessionHistoryEntry[]>([]);
  const [completedCount, setCompletedCount] = useState<number>(0);
  const [ratingCounts, setRatingCounts] = useState<Record<ReviewRating, number>>({
    again: 0,
    hard: 0,
    good: 0,
    easy: 0,
  });

  // Sync queue if initialQueue identity changes (e.g. switching to Practice All)
  useEffect(() => {
    setQueue(initialQueue.map((c) => c.id));
    setCursor(0);
    setIsFlipped(false);
    setShowHint(false);
    setHistory([]);
    setCompletedCount(0);
    setRatingCounts({ again: 0, hard: 0, good: 0, easy: 0 });
  }, [initialQueue]);

  const currentCardId = queue[cursor];
  const currentCard = currentCardId ? allCardsMap.get(currentCardId) : undefined;
  const isFinished = !currentCard;

  const intervals = useMemo(() => {
    if (!currentCard) return null;
    return previewIntervals(currentCard);
  }, [currentCard]);

  const handleFlip = useCallback(() => {
    if (isFinished) return;
    setIsFlipped((prev) => !prev);
  }, [isFinished]);

  const handleRate = useCallback(
    (rating: ReviewRating) => {
      if (!currentCard || !isFlipped) return;

      const beforeInterval = currentCard.intervalDays;
      const updated = scheduleCard(currentCard, rating);

      // Re-queue lapsed cards ("Again") 2 positions ahead in non-practice or practice sessions (max 1 re-insertion per consecutive lapse)
      let insertedAgain = false;
      if (rating === 'again') {
        setQueue((prev) => {
          const next = [...prev];
          const insertPos = Math.min(cursor + 3, next.length);
          next.splice(insertPos, 0, currentCard.id);
          return next;
        });
        insertedAgain = true;
      }

      setHistory((prev) => [
        ...prev,
        {
          cardSnapshot: currentCard,
          rating,
          insertedAgain,
        },
      ]);

      setRatingCounts((prev) => ({
        ...prev,
        [rating]: prev[rating] + 1,
      }));
      setCompletedCount((c) => c + 1);

      onRateCard(updated, rating, beforeInterval);
      setIsFlipped(false);
      setShowHint(false);
      setCursor((c) => c + 1);
    },
    [currentCard, cursor, isFlipped, onRateCard]
  );

  const handleUndo = useCallback(() => {
    if (history.length === 0) return;
    const last = history[history.length - 1];
    setHistory((prev) => prev.slice(0, -1));

    if (last.insertedAgain) {
      setQueue((prev) => {
        const next = [...prev];
        // Remove the extra copy inserted after cursor - 1
        const removeIdx = next.indexOf(last.cardSnapshot.id, cursor);
        if (removeIdx !== -1) {
          next.splice(removeIdx, 1);
        }
        return next;
      });
    }

    setRatingCounts((prev) => ({
      ...prev,
      [last.rating]: Math.max(0, prev[last.rating] - 1),
    }));
    setCompletedCount((c) => Math.max(0, c - 1));
    setCursor((c) => Math.max(0, c - 1));
    setIsFlipped(true);
    setShowHint(false);
    onUndoLastReview(last.cardSnapshot);
  }, [cursor, history, onUndoLastReview]);

  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      const target = e.target as HTMLElement | null;
      if (
        target &&
        (target.tagName === 'INPUT' ||
          target.tagName === 'TEXTAREA' ||
          target.tagName === 'SELECT' ||
          target.isContentEditable)
      ) {
        return;
      }

      if (e.key === 'Escape') {
        e.preventDefault();
        onExit();
        return;
      }

      if (isFinished) return;

      if (e.code === 'Space' || e.key === 'Enter') {
        e.preventDefault();
        handleFlip();
      } else if (e.key === 'h' || e.key === 'H') {
        if (currentCard?.hint) {
          e.preventDefault();
          setShowHint((prev) => !prev);
        }
      } else if ((e.key === 'z' || e.key === 'Z') && history.length > 0) {
        e.preventDefault();
        handleUndo();
      } else if (isFlipped) {
        if (e.key === '1') {
          e.preventDefault();
          handleRate('again');
        } else if (e.key === '2') {
          e.preventDefault();
          handleRate('hard');
        } else if (e.key === '3') {
          e.preventDefault();
          handleRate('good');
        } else if (e.key === '4') {
          e.preventDefault();
          handleRate('easy');
        }
      }
    };

    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [currentCard, handleFlip, handleRate, handleUndo, history.length, isFinished, isFlipped, onExit]);

  const progressPercent =
    queue.length === 0 ? 100 : Math.min(100, Math.round((cursor / queue.length) * 100));

  const cardDeck = currentCard ? decksById.get(currentCard.deckId) : undefined;

  return (
    <main className="mx-auto max-w-4xl px-6 py-8">
      {/* Study top bar */}
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div className="flex items-center gap-3">
          <button
            type="button"
            onClick={onExit}
            className="inline-flex items-center gap-1.5 rounded-lg border border-slate-200 bg-white px-3 py-1.5 text-sm font-medium text-slate-700 transition-colors hover:bg-slate-50 whitespace-nowrap shrink-0 focus-visible:outline-2 focus-visible:outline-blue-700"
          >
            <ArrowLeft className="h-4 w-4" aria-hidden="true" />
            Back to Decks
          </button>

          <div className="flex items-center gap-2 text-sm text-slate-600">
            <span className="font-semibold text-slate-900">{deckTitle}</span>
            {deckTopic && (
              <>
                <span aria-hidden="true">·</span>
                <span>{deckTopic}</span>
              </>
            )}
            {isPracticeMode && (
              <>
                <span aria-hidden="true">·</span>
                <span className="text-blue-700">Practice Mode</span>
              </>
            )}
          </div>
        </div>

        <div className="flex items-center gap-3">
          {history.length > 0 && (
            <button
              type="button"
              onClick={handleUndo}
              className="inline-flex items-center gap-1.5 rounded-lg border border-slate-200 bg-white px-3 py-1.5 text-xs font-medium text-slate-700 transition-colors hover:bg-slate-50 whitespace-nowrap shrink-0"
            >
              <Undo2 className="h-3.5 w-3.5" aria-hidden="true" />
              Undo (Z)
            </button>
          )}
          <span
            data-testid="study-progress-label"
            className="font-mono text-xs font-medium tabular-nums text-slate-600"
          >
            {isFinished
              ? `${queue.length} / ${queue.length}`
              : `${cursor + 1} / ${queue.length}`}
          </span>
        </div>
      </div>

      {/* Session progress bar */}
      <div className="mt-4 h-1.5 w-full overflow-hidden rounded-full bg-slate-200">
        <div
          className="h-full rounded-full bg-blue-700 transition-all duration-300"
          style={{ width: `${progressPercent}%` }}
        />
      </div>

      {/* Finished or Active Card Stage */}
      {isFinished ? (
        <section
          data-testid="study-complete"
          className="mt-10 rounded-2xl border border-slate-200 bg-white p-10 text-center"
        >
          <CheckCircle2 className="mx-auto h-10 w-10 text-emerald-600" aria-hidden="true" />
          <h1 className="mt-4 text-2xl font-bold text-slate-900">
            {queue.length === 0 ? 'No Cards Due Right Now' : 'Session Complete'}
          </h1>
          <p className="mx-auto mt-2 max-w-md text-sm text-slate-600">
            {queue.length === 0
              ? 'All scheduled cards in this selection are up to date. Return to your library or run an unscheduled practice pass.'
              : `You completed ${completedCount} review${completedCount === 1 ? '' : 's'} and updated your SM-2 recall intervals.`}
          </p>

          {completedCount > 0 && (
            <dl className="mx-auto mt-8 grid max-w-lg grid-cols-4 gap-4 border-t border-b border-slate-200 py-5">
              <div>
                <dt className="text-xs text-slate-500">Again</dt>
                <dd className="mt-1 font-mono text-xl font-semibold tabular-nums text-red-700">
                  {ratingCounts.again}
                </dd>
              </div>
              <div>
                <dt className="text-xs text-slate-500">Hard</dt>
                <dd className="mt-1 font-mono text-xl font-semibold tabular-nums text-amber-700">
                  {ratingCounts.hard}
                </dd>
              </div>
              <div>
                <dt className="text-xs text-slate-500">Good</dt>
                <dd className="mt-1 font-mono text-xl font-semibold tabular-nums text-blue-700">
                  {ratingCounts.good}
                </dd>
              </div>
              <div>
                <dt className="text-xs text-slate-500">Easy</dt>
                <dd className="mt-1 font-mono text-xl font-semibold tabular-nums text-emerald-700">
                  {ratingCounts.easy}
                </dd>
              </div>
            </dl>
          )}

          <div className="mt-8 flex flex-wrap justify-center gap-3">
            <button
              type="button"
              onClick={onExit}
              className="rounded-lg bg-blue-700 px-5 py-2.5 text-sm font-medium text-white transition-colors hover:bg-blue-800"
            >
              Return to Decks
            </button>
            {onPracticeAll && (
              <button
                type="button"
                onClick={onPracticeAll}
                className="inline-flex items-center gap-1.5 rounded-lg border border-slate-300 bg-white px-4 py-2.5 text-sm font-medium text-slate-700 transition-colors hover:bg-slate-50"
              >
                <RotateCcw className="h-4 w-4" aria-hidden="true" />
                Practice All Cards
              </button>
            )}
          </div>
        </section>
      ) : (
        <section className="mt-8">
          {/* 3D Flip Card Stage */}
          <div className="flashcard-perspective">
            <div
              data-testid="study-card"
              data-flipped={isFlipped ? 'true' : 'false'}
              className={`flashcard-inner grid min-h-[340px] w-full grid-cols-1 ${
                isFlipped ? 'is-flipped' : ''
              }`}
            >
              {/* FRONT FACE */}
              <div
                className={`flashcard-face [grid-area:1/1] flex min-h-[340px] flex-col justify-between rounded-2xl border border-slate-200 bg-white p-6 sm:p-8 shadow-sm ${
                  isFlipped ? 'pointer-events-none' : ''
                }`}
              >
                <div className="flex flex-wrap items-center justify-between gap-2 text-xs text-slate-500">
                  <div className="flex flex-wrap items-center gap-2">
                    <span>Question</span>
                    {cardDeck && (
                      <>
                        <span aria-hidden="true">·</span>
                        <span>{cardDeck.topic}</span>
                      </>
                    )}
                    <span aria-hidden="true">·</span>
                    <span className="font-mono tabular-nums">
                      {currentCard.totalReviews === 0
                        ? 'New card'
                        : `Interval ${formatInterval(currentCard.intervalDays)} · Ease ${currentCard.easeFactor.toFixed(2)}`}
                    </span>
                  </div>

                  {currentCard.hint && (
                    <button
                      type="button"
                      onClick={() => setShowHint((prev) => !prev)}
                      className="inline-flex items-center gap-1 rounded-md px-2 py-1 text-xs font-medium text-slate-600 hover:bg-slate-100 hover:text-slate-900"
                    >
                      <Lightbulb className="h-3.5 w-3.5" aria-hidden="true" />
                      {showHint ? 'Hide Hint (H)' : 'Hint (H)'}
                    </button>
                  )}
                </div>

                <div className="my-auto py-6">
                  <p className="text-center text-xl leading-snug font-semibold text-slate-900 sm:text-2xl text-balance">
                    {currentCard.front}
                  </p>
                  {showHint && currentCard.hint && (
                    <p className="mx-auto mt-4 max-w-lg text-center text-sm text-slate-500">
                      Hint: {currentCard.hint}
                    </p>
                  )}
                </div>

                <div className="flex items-center justify-between border-t border-slate-100 pt-4 text-xs text-slate-400">
                  <span>Click Reveal or press Space to flip</span>
                  <span className="font-mono">Space</span>
                </div>
              </div>

              {/* BACK FACE — Cobalt studio card matching reference aesthetic */}
              <div
                className={`flashcard-face flashcard-face-back [grid-area:1/1] flex min-h-[340px] flex-col justify-between rounded-2xl bg-[#1854D6] p-6 sm:p-8 text-white shadow-md ${
                  !isFlipped ? 'pointer-events-none' : ''
                }`}
              >
                <div className="flex flex-wrap items-center justify-between gap-2 text-xs text-blue-100">
                  <div className="flex items-center gap-2">
                    <span>Answer</span>
                    {cardDeck && (
                      <>
                        <span aria-hidden="true">·</span>
                        <span>{cardDeck.title}</span>
                      </>
                    )}
                  </div>
                  <button
                    type="button"
                    onClick={handleFlip}
                    className="rounded-md px-2 py-1 text-xs font-medium text-blue-100 hover:bg-white/10 hover:text-white"
                  >
                    Show Question (Space)
                  </button>
                </div>

                <div className="my-auto py-6">
                  <p className="text-center font-mono text-base leading-relaxed text-white sm:text-xl">
                    {currentCard.back}
                  </p>
                </div>

                <div className="flex items-center justify-between border-t border-white/15 pt-4 text-xs text-blue-100">
                  <span>Rate your recall confidence below</span>
                  <span className="font-mono">Keys 1 – 4</span>
                </div>
              </div>
            </div>
          </div>

          {/* Interactive Controls Below Card */}
          <div className="mt-6">
            {!isFlipped ? (
              <div className="flex flex-col items-center gap-3">
                <button
                  type="button"
                  onClick={handleFlip}
                  data-testid="flip-card-btn"
                  className="inline-flex w-full max-w-sm items-center justify-center gap-2 rounded-xl bg-blue-700 px-6 py-3.5 text-sm font-semibold text-white transition-colors hover:bg-blue-800 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-blue-700"
                >
                  <Eye className="h-4 w-4" aria-hidden="true" />
                  Show Answer
                  <kbd className="ml-1 rounded bg-white/15 px-1.5 py-0.5 font-mono text-xs font-normal">
                    Space
                  </kbd>
                </button>
              </div>
            ) : (
              <div
                role="group"
                aria-label="Rate recall confidence"
                data-testid="rating-buttons"
                className="grid grid-cols-2 gap-3 sm:grid-cols-4"
              >
                {RATING_CONFIG.map((item) => (
                  <button
                    key={item.rating}
                    type="button"
                    onClick={() => handleRate(item.rating)}
                    className={`flex flex-col items-start rounded-xl border px-4 py-3 text-left transition-colors focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-blue-700 ${item.buttonClass}`}
                  >
                    <div className="flex w-full items-center justify-between">
                      <span className="text-sm font-semibold">{item.label}</span>
                      <kbd className="font-mono text-xs opacity-70">{item.keyHint}</kbd>
                    </div>
                    <div className="mt-1 flex w-full items-center justify-between text-xs opacity-80">
                      <span>{item.sublabel}</span>
                      <span className="font-mono font-medium tabular-nums">
                        {intervals?.[item.rating]}
                      </span>
                    </div>
                  </button>
                ))}
              </div>
            )}
          </div>

          {/* Keyboard shortcut legend */}
          <div className="mt-6 flex flex-wrap items-center justify-center gap-x-6 gap-y-2 text-xs text-slate-500">
            <span>
              <kbd className="rounded border border-slate-200 bg-white px-1.5 py-0.5 font-mono text-slate-700">
                Space
              </kbd>{' '}
              Flip card
            </span>
            <span>
              <kbd className="rounded border border-slate-200 bg-white px-1.5 py-0.5 font-mono text-slate-700">
                1–4
              </kbd>{' '}
              Rate recall
            </span>
            {currentCard.hint && (
              <span>
                <kbd className="rounded border border-slate-200 bg-white px-1.5 py-0.5 font-mono text-slate-700">
                  H
                </kbd>{' '}
                Toggle hint
              </span>
            )}
            <span>
              <kbd className="rounded border border-slate-200 bg-white px-1.5 py-0.5 font-mono text-slate-700">
                Z
              </kbd>{' '}
              Undo
            </span>
            <span>
              <kbd className="rounded border border-slate-200 bg-white px-1.5 py-0.5 font-mono text-slate-700">
                Esc
              </kbd>{' '}
              Exit
            </span>
          </div>
        </section>
      )}
    </main>
  );
};
