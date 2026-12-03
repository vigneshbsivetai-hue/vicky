import React, { useMemo, useState } from 'react';
import { ArrowRight, BookOpen, FolderOpen, Search, Trash2, Upload } from 'lucide-react';
import type { Deck, Flashcard, OverallStats } from '../types/flashcards';
import { getCardMasteryBucket, isCardDue } from '../utils/sm2';

interface DecksViewProps {
  decks: Deck[];
  cards: Flashcard[];
  overallStats: OverallStats;
  onStudyDeck: (deckId: string, includeAll?: boolean) => void;
  onStudyAllDue: () => void;
  onOpenDeck: (deckId: string) => void;
  onDeleteDeck: (deckId: string) => void;
  onOpenCreateDeck: () => void;
  onOpenImport: () => void;
}

export const DecksView: React.FC<DecksViewProps> = ({
  decks,
  cards,
  overallStats,
  onStudyDeck,
  onStudyAllDue,
  onOpenDeck,
  onDeleteDeck,
  onOpenCreateDeck,
  onOpenImport,
}) => {
  const [selectedTopic, setSelectedTopic] = useState<string>('All');
  const [searchQuery, setSearchQuery] = useState<string>('');
  const [confirmDeleteId, setConfirmDeleteId] = useState<string | null>(null);

  const topics = useMemo(() => {
    const unique = Array.from(new Set(decks.map((d) => d.topic.trim() || 'General'))).sort();
    return ['All', ...unique];
  }, [decks]);

  const deckMetrics = useMemo(() => {
    const now = Date.now();
    const map = new Map<
      string,
      {
        total: number;
        due: number;
        newCount: number;
        mastered: number;
        masteryPercent: number;
      }
    >();

    for (const deck of decks) {
      const deckCards = cards.filter((c) => c.deckId === deck.id);
      let due = 0;
      let newCount = 0;
      let mastered = 0;
      let weighted = 0;

      for (const c of deckCards) {
        if (isCardDue(c, now)) due += 1;
        const bucket = getCardMasteryBucket(c);
        if (bucket === 'new') newCount += 1;
        else if (bucket === 'learning') weighted += 0.25;
        else if (bucket === 'young') weighted += 0.65;
        else {
          mastered += 1;
          weighted += 1.0;
        }
      }

      map.set(deck.id, {
        total: deckCards.length,
        due,
        newCount,
        mastered,
        masteryPercent: deckCards.length === 0 ? 0 : Math.round((weighted / deckCards.length) * 100),
      });
    }
    return map;
  }, [decks, cards]);

  const filteredDecks = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return decks.filter((deck) => {
      const topicMatch =
        selectedTopic === 'All' || (deck.topic.trim() || 'General') === selectedTopic;
      if (!topicMatch) return false;
      if (!q) return true;
      return (
        deck.title.toLowerCase().includes(q) ||
        deck.topic.toLowerCase().includes(q) ||
        deck.description.toLowerCase().includes(q)
      );
    });
  }, [decks, selectedTopic, searchQuery]);

  return (
    <main className="mx-auto max-w-6xl px-6 py-8">
      {/* Hero Summary Band */}
      <section className="border-b border-slate-200 pb-8">
        <div className="flex flex-col gap-6 lg:flex-row lg:items-end lg:justify-between">
          <div className="max-w-2xl">
            <h1 className="text-3xl font-bold tracking-tight text-slate-900 text-balance">
              Daily Recall Queue
            </h1>
            <p className="mt-2 text-base text-slate-600">
              Review scheduled cards right as memory decays. Flip with Space and rate recall confidence 1–4.
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-3">
            <button
              type="button"
              onClick={onStudyAllDue}
              disabled={overallStats.dueCards === 0}
              className="inline-flex items-center gap-2 rounded-lg bg-blue-700 px-5 py-2.5 text-sm font-medium text-white transition-colors hover:bg-blue-800 disabled:cursor-not-allowed disabled:bg-slate-300 disabled:text-slate-600 whitespace-nowrap shrink-0 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-blue-700"
            >
              <span>
                {overallStats.dueCards > 0
                  ? `Study ${overallStats.dueCards} Due Cards`
                  : 'All Caught Up'}
              </span>
              {overallStats.dueCards > 0 && <ArrowRight className="h-4 w-4" aria-hidden="true" />}
            </button>

            <button
              type="button"
              onClick={onOpenImport}
              className="inline-flex items-center gap-2 rounded-lg border border-slate-300 bg-white px-4 py-2.5 text-sm font-medium text-slate-700 transition-colors hover:bg-slate-50 whitespace-nowrap shrink-0 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-blue-700"
            >
              <Upload className="h-4 w-4" aria-hidden="true" />
              Import Cards
            </button>
          </div>
        </div>

        {/* 4-column summary metrics strip */}
        <dl className="mt-8 grid grid-cols-2 gap-6 border-t border-slate-200 pt-6 sm:grid-cols-4">
          <div>
            <dt className="text-xs font-medium text-slate-500">Due Today</dt>
            <dd className="mt-1 font-mono text-2xl font-semibold tabular-nums text-slate-900">
              {overallStats.dueCards}
            </dd>
          </div>
          <div>
            <dt className="text-xs font-medium text-slate-500">Reviewed Today</dt>
            <dd className="mt-1 font-mono text-2xl font-semibold tabular-nums text-slate-900">
              {overallStats.reviewsToday}
            </dd>
          </div>
          <div>
            <dt className="text-xs font-medium text-slate-500">Overall Mastery</dt>
            <dd className="mt-1 font-mono text-2xl font-semibold tabular-nums text-slate-900">
              {overallStats.masteryPercent}%
            </dd>
          </div>
          <div>
            <dt className="text-xs font-medium text-slate-500">Study Streak</dt>
            <dd className="mt-1 font-mono text-2xl font-semibold tabular-nums text-slate-900">
              {overallStats.streakDays} {overallStats.streakDays === 1 ? 'day' : 'days'}
            </dd>
          </div>
        </dl>
      </section>

      {/* Filter & Search Toolbar */}
      <section className="mt-8 flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
        <div
          role="tablist"
          aria-label="Filter decks by topic"
          className="flex flex-wrap items-center gap-1 rounded-lg bg-slate-100 p-1"
        >
          {topics.map((topic) => {
            const active = selectedTopic === topic;
            return (
              <button
                key={topic}
                type="button"
                role="tab"
                aria-selected={active}
                onClick={() => setSelectedTopic(topic)}
                className={`rounded-md px-3 py-1.5 text-xs font-medium transition-colors whitespace-nowrap shrink-0 focus-visible:outline-2 focus-visible:outline-blue-700 ${
                  active
                    ? 'bg-white text-slate-900 shadow-xs'
                    : 'text-slate-600 hover:text-slate-900'
                }`}
              >
                {topic}
              </button>
            );
          })}
        </div>

        <div className="relative w-full sm:w-72">
          <Search
            className="pointer-events-none absolute top-1/2 left-3 h-4 w-4 -translate-y-1/2 text-slate-400"
            aria-hidden="true"
          />
          <label htmlFor="deck-search" className="sr-only">
            Search decks
          </label>
          <input
            id="deck-search"
            type="search"
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            placeholder="Filter decks or topics..."
            className="w-full rounded-lg border border-slate-200 bg-white py-2 pr-3 pl-9 text-sm text-slate-900 placeholder:text-slate-400 focus:border-blue-700 focus:outline-none"
          />
        </div>
      </section>

      {/* Deck Grid */}
      {filteredDecks.length === 0 ? (
        <div className="mt-8 rounded-xl border border-dashed border-slate-300 bg-white px-6 py-16 text-center">
          <FolderOpen className="mx-auto h-8 w-8 text-slate-400" aria-hidden="true" />
          <h2 className="mt-3 text-base font-semibold text-slate-900">
            {decks.length === 0 ? 'No decks yet' : 'No decks match your filter'}
          </h2>
          <p className="mt-1 text-sm text-slate-600">
            {decks.length === 0
              ? 'Create a fresh flashcard deck or import an existing CSV, TSV, or JSON list.'
              : 'Try clearing your search query or switching to All topics.'}
          </p>
          <div className="mt-5 flex justify-center gap-3">
            {decks.length === 0 ? (
              <>
                <button
                  type="button"
                  onClick={onOpenCreateDeck}
                  className="rounded-lg bg-blue-700 px-4 py-2 text-sm font-medium text-white hover:bg-blue-800"
                >
                  Create First Deck
                </button>
                <button
                  type="button"
                  onClick={onOpenImport}
                  className="rounded-lg border border-slate-300 bg-white px-4 py-2 text-sm font-medium text-slate-700 hover:bg-slate-50"
                >
                  Import Deck
                </button>
              </>
            ) : (
              <button
                type="button"
                onClick={() => {
                  setSelectedTopic('All');
                  setSearchQuery('');
                }}
                className="rounded-lg border border-slate-300 bg-white px-4 py-2 text-sm font-medium text-slate-700 hover:bg-slate-50"
              >
                Reset Filters
              </button>
            )}
          </div>
        </div>
      ) : (
        <section
          aria-label="Flashcard decks"
          data-testid="deck-grid"
          className="mt-6 grid grid-cols-1 gap-5 md:grid-cols-2"
        >
          {filteredDecks.map((deck) => {
            const m = deckMetrics.get(deck.id) ?? {
              total: 0,
              due: 0,
              newCount: 0,
              mastered: 0,
              masteryPercent: 0,
            };
            const isDeleting = confirmDeleteId === deck.id;

            return (
              <article
                key={deck.id}
                data-testid={`deck-card-${deck.id}`}
                className="flex flex-col justify-between rounded-xl border border-slate-200 bg-white p-6 transition-colors hover:border-slate-300"
              >
                <div>
                  {/* Quiet unboxed metadata line */}
                  <div className="flex items-center justify-between gap-4">
                    <div className="flex items-center gap-2 text-xs text-slate-500">
                      <span className="font-medium text-slate-700">{deck.topic || 'General'}</span>
                      <span aria-hidden="true">·</span>
                      <span className="font-mono tabular-nums">{m.total} cards</span>
                      <span aria-hidden="true">·</span>
                      <span
                        className={`font-mono tabular-nums ${
                          m.due > 0 ? 'font-semibold text-blue-700' : 'text-slate-500'
                        }`}
                      >
                        {m.due} due
                      </span>
                    </div>

                    <button
                      type="button"
                      onClick={() =>
                        setConfirmDeleteId(isDeleting ? null : deck.id)
                      }
                      aria-label={`Delete deck ${deck.title}`}
                      className="rounded-md p-1.5 text-slate-400 transition-colors hover:bg-slate-100 hover:text-red-600 focus-visible:outline-2 focus-visible:outline-blue-700"
                    >
                      <Trash2 className="h-4 w-4" aria-hidden="true" />
                    </button>
                  </div>

                  <h2 className="mt-2 text-lg font-semibold text-slate-900">
                    {deck.title}
                  </h2>
                  {deck.description && (
                    <p className="mt-1.5 line-clamp-2 text-sm leading-relaxed text-slate-600">
                      {deck.description}
                    </p>
                  )}

                  {/* Mastery progress bar */}
                  <div className="mt-5">
                    <div className="flex items-center justify-between text-xs text-slate-500">
                      <span>Topic mastery</span>
                      <span className="font-mono font-medium tabular-nums text-slate-700">
                        {m.masteryPercent}% ({m.mastered}/{m.total} mastered)
                      </span>
                    </div>
                    <div
                      className="mt-1.5 h-1.5 w-full overflow-hidden rounded-full bg-slate-100"
                      role="progressbar"
                      aria-valuenow={m.masteryPercent}
                      aria-valuemin={0}
                      aria-valuemax={100}
                      aria-label={`${deck.title} mastery`}
                    >
                      <div
                        className="h-full rounded-full bg-blue-700 transition-all duration-300"
                        style={{ width: `${m.masteryPercent}%` }}
                      />
                    </div>
                  </div>
                </div>

                {/* Inline delete confirmation or primary actions */}
                {isDeleting ? (
                  <div className="mt-5 flex items-center justify-between gap-3 border-t border-slate-100 pt-4">
                    <span className="text-xs font-medium text-red-700">
                      Delete deck and all {m.total} cards?
                    </span>
                    <div className="flex items-center gap-2">
                      <button
                        type="button"
                        onClick={() => setConfirmDeleteId(null)}
                        className="rounded-md border border-slate-200 px-3 py-1.5 text-xs font-medium text-slate-700 hover:bg-slate-50"
                      >
                        Cancel
                      </button>
                      <button
                        type="button"
                        onClick={() => {
                          setConfirmDeleteId(null);
                          onDeleteDeck(deck.id);
                        }}
                        className="rounded-md bg-red-600 px-3 py-1.5 text-xs font-medium text-white hover:bg-red-700"
                      >
                        Confirm Delete
                      </button>
                    </div>
                  </div>
                ) : (
                  <div className="mt-5 flex items-center justify-between gap-3 border-t border-slate-100 pt-4">
                    <button
                      type="button"
                      onClick={() => onOpenDeck(deck.id)}
                      className="inline-flex items-center gap-1.5 rounded-lg px-3 py-2 text-sm font-medium text-slate-700 transition-colors hover:bg-slate-100 whitespace-nowrap shrink-0 focus-visible:outline-2 focus-visible:outline-blue-700"
                    >
                      <BookOpen className="h-4 w-4" aria-hidden="true" />
                      Manage Cards
                    </button>

                    {m.total === 0 ? (
                      <button
                        type="button"
                        onClick={() => onOpenDeck(deck.id)}
                        className="rounded-lg border border-slate-300 bg-white px-4 py-2 text-sm font-medium text-slate-700 hover:bg-slate-50 whitespace-nowrap shrink-0"
                      >
                        Add Cards
                      </button>
                    ) : m.due > 0 ? (
                      <button
                        type="button"
                        onClick={() => onStudyDeck(deck.id, false)}
                        className="inline-flex items-center gap-1.5 rounded-lg bg-blue-700 px-4 py-2 text-sm font-medium text-white transition-colors hover:bg-blue-800 whitespace-nowrap shrink-0 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-blue-700"
                      >
                        Study ({m.due})
                        <ArrowRight className="h-4 w-4" aria-hidden="true" />
                      </button>
                    ) : (
                      <button
                        type="button"
                        onClick={() => onStudyDeck(deck.id, true)}
                        className="rounded-lg border border-slate-300 bg-white px-4 py-2 text-sm font-medium text-slate-700 transition-colors hover:bg-slate-50 whitespace-nowrap shrink-0 focus-visible:outline-2 focus-visible:outline-blue-700"
                      >
                        Practice All
                      </button>
                    )}
                  </div>
                )}
              </article>
            );
          })}
        </section>
      )}
    </main>
  );
};
