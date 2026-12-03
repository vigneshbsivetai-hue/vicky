import { useEffect, useMemo, useState } from 'react';
import { Header, type ActiveTab } from './components/Header';
import { DecksView } from './components/DecksView';
import { StudyView } from './components/StudyView';
import { DeckDetailView } from './components/DeckDetailView';
import { MasteryView } from './components/MasteryView';
import { CreateDeckModal } from './components/CreateDeckModal';
import { ImportDeckModal } from './components/ImportDeckModal';
import type { AppDataState, Flashcard, ReviewLog, ReviewRating } from './types/flashcards';
import { buildStudyQueue, createNewCard, DEFAULT_EASE_FACTOR } from './utils/sm2';
import {
  computeForecast7Days,
  computeOverallStats,
  computeTopicStats,
} from './utils/stats';
import { loadAppData, saveAppData } from './utils/storage';

type AppRoute =
  | { view: 'decks' }
  | { view: 'mastery' }
  | { view: 'deck-detail'; deckId: string }
  | {
      view: 'study';
      deckId: string | 'all';
      practiceAll: boolean;
      queueSnapshot: Flashcard[];
    };

function makeId(prefix: string): string {
  return `${prefix}-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 7)}`;
}

export default function App() {
  const [data, setData] = useState<AppDataState>(() => loadAppData());
  const [route, setRoute] = useState<AppRoute>({ view: 'decks' });
  const [isCreateOpen, setIsCreateOpen] = useState(false);
  const [isImportOpen, setIsImportOpen] = useState(false);

  useEffect(() => {
    saveAppData(data);
  }, [data]);

  const decksById = useMemo(
    () => new Map(data.decks.map((d) => [d.id, d])),
    [data.decks]
  );

  const cardsById = useMemo(
    () => new Map(data.cards.map((c) => [c.id, c])),
    [data.cards]
  );

  const existingTopics = useMemo(
    () => Array.from(new Set(data.decks.map((d) => d.topic.trim() || 'General'))).sort(),
    [data.decks]
  );

  const overallStats = useMemo(
    () => computeOverallStats(data.decks, data.cards, data.reviewLogs),
    [data.decks, data.cards, data.reviewLogs]
  );

  const topicStats = useMemo(
    () => computeTopicStats(data.decks, data.cards, data.reviewLogs),
    [data.decks, data.cards, data.reviewLogs]
  );

  const forecast7Days = useMemo(
    () => computeForecast7Days(data.cards),
    [data.cards]
  );

  const startStudy = (deckId: string | 'all', practiceAll: boolean = false) => {
    const pool =
      deckId === 'all'
        ? data.cards
        : data.cards.filter((c) => c.deckId === deckId);
    const queue = buildStudyQueue(pool, { includeAll: practiceAll });
    setRoute({
      view: 'study',
      deckId,
      practiceAll,
      queueSnapshot: queue,
    });
  };

  const handleRateCard = (
    updatedCard: Flashcard,
    rating: ReviewRating,
    beforeIntervalDays: number
  ) => {
    const deck = decksById.get(updatedCard.deckId);
    const newLog: ReviewLog = {
      id: makeId('log'),
      cardId: updatedCard.id,
      deckId: updatedCard.deckId,
      topic: deck?.topic || 'General',
      rating,
      reviewedAt: updatedCard.lastReviewedAt ?? Date.now(),
      intervalBeforeDays: beforeIntervalDays,
      intervalAfterDays: updatedCard.intervalDays,
    };

    setData((prev) => ({
      ...prev,
      cards: prev.cards.map((c) => (c.id === updatedCard.id ? updatedCard : c)),
      reviewLogs: [...prev.reviewLogs, newLog],
    }));
  };

  const handleUndoLastReview = (previousCard: Flashcard) => {
    setData((prev) => {
      const idx = [...prev.reviewLogs]
        .reverse()
        .findIndex((l) => l.cardId === previousCard.id);
      const nextLogs =
        idx === -1
          ? prev.reviewLogs
          : prev.reviewLogs.filter((_, i) => i !== prev.reviewLogs.length - 1 - idx);

      return {
        ...prev,
        cards: prev.cards.map((c) => (c.id === previousCard.id ? previousCard : c)),
        reviewLogs: nextLogs,
      };
    });
  };

  const handleCreateDeck = (params: {
    title: string;
    topic: string;
    description: string;
    initialCards: Array<{ front: string; back: string; hint?: string }>;
  }) => {
    const now = Date.now();
    const deckId = makeId('deck');
    const newDeck = {
      id: deckId,
      title: params.title,
      topic: params.topic,
      description: params.description,
      createdAt: now,
      updatedAt: now,
    };
    const newCards = params.initialCards.map((c, idx) =>
      createNewCard({
        id: `${deckId}-c${idx}-${now}`,
        deckId,
        front: c.front,
        back: c.back,
        hint: c.hint,
        now: now + idx,
      })
    );

    setData((prev) => ({
      ...prev,
      decks: [newDeck, ...prev.decks],
      cards: [...prev.cards, ...newCards],
    }));
    setIsCreateOpen(false);
    setRoute({ view: 'deck-detail', deckId });
  };

  const handleImportDeck = (params: {
    targetDeckId: string | 'new';
    newDeckTitle: string;
    newDeckTopic: string;
    newDeckDescription: string;
    cards: Array<{ front: string; back: string; hint?: string }>;
  }) => {
    const now = Date.now();

    if (params.targetDeckId === 'new') {
      const deckId = makeId('deck');
      const newDeck = {
        id: deckId,
        title: params.newDeckTitle,
        topic: params.newDeckTopic,
        description: params.newDeckDescription,
        createdAt: now,
        updatedAt: now,
      };
      const newCards = params.cards.map((c, idx) =>
        createNewCard({
          id: `${deckId}-imp-${idx}-${now}`,
          deckId,
          front: c.front,
          back: c.back,
          hint: c.hint,
          now: now + idx,
        })
      );
      setData((prev) => ({
        ...prev,
        decks: [newDeck, ...prev.decks],
        cards: [...prev.cards, ...newCards],
      }));
      setIsImportOpen(false);
      setRoute({ view: 'decks' });
    } else {
      const deckId = params.targetDeckId;
      const newCards = params.cards.map((c, idx) =>
        createNewCard({
          id: `${deckId}-imp-${idx}-${now}`,
          deckId,
          front: c.front,
          back: c.back,
          hint: c.hint,
          now: now + idx,
        })
      );
      setData((prev) => ({
        ...prev,
        decks: prev.decks.map((d) => (d.id === deckId ? { ...d, updatedAt: now } : d)),
        cards: [...prev.cards, ...newCards],
      }));
      setIsImportOpen(false);
      setRoute({ view: 'deck-detail', deckId });
    }
  };

  const handleDeleteDeck = (deckId: string) => {
    setData((prev) => ({
      decks: prev.decks.filter((d) => d.id !== deckId),
      cards: prev.cards.filter((c) => c.deckId !== deckId),
      reviewLogs: prev.reviewLogs.filter((l) => l.deckId !== deckId),
    }));
    if (route.view === 'deck-detail' && route.deckId === deckId) {
      setRoute({ view: 'decks' });
    }
  };

  const handleAddCard = (deckId: string, front: string, back: string, hint?: string) => {
    const now = Date.now();
    const card = createNewCard({
      id: makeId('card'),
      deckId,
      front,
      back,
      hint,
      now,
    });
    setData((prev) => ({
      ...prev,
      decks: prev.decks.map((d) => (d.id === deckId ? { ...d, updatedAt: now } : d)),
      cards: [...prev.cards, card],
    }));
  };

  const handleUpdateCard = (cardId: string, front: string, back: string, hint?: string) => {
    setData((prev) => ({
      ...prev,
      cards: prev.cards.map((c) =>
        c.id === cardId
          ? {
              ...c,
              front: front.trim(),
              back: back.trim(),
              hint: hint?.trim() || undefined,
            }
          : c
      ),
    }));
  };

  const handleDeleteCard = (cardId: string) => {
    setData((prev) => ({
      ...prev,
      cards: prev.cards.filter((c) => c.id !== cardId),
      reviewLogs: prev.reviewLogs.filter((l) => l.cardId !== cardId),
    }));
  };

  const handleResetDeckProgress = (deckId: string) => {
    const now = Date.now();
    setData((prev) => ({
      ...prev,
      cards: prev.cards.map((c) =>
        c.deckId === deckId
          ? {
              ...c,
              repetitions: 0,
              intervalDays: 0,
              easeFactor: DEFAULT_EASE_FACTOR,
              lapses: 0,
              totalReviews: 0,
              correctReviews: 0,
              dueAt: now,
              lastReviewedAt: undefined,
            }
          : c
      ),
    }));
  };

  const activeTab: ActiveTab =
    route.view === 'study'
      ? 'study'
      : route.view === 'mastery'
        ? 'mastery'
        : 'decks';

  const activeDetailDeck =
    route.view === 'deck-detail' ? decksById.get(route.deckId) : undefined;

  const activeStudyDeck =
    route.view === 'study' && route.deckId !== 'all'
      ? decksById.get(route.deckId)
      : undefined;

  return (
    <div className="min-h-screen bg-slate-50 text-slate-900">
      <Header
        activeTab={activeTab}
        dueTotal={overallStats.dueCards}
        onSelectTab={(tab) => {
          if (tab === 'decks') setRoute({ view: 'decks' });
          else if (tab === 'mastery') setRoute({ view: 'mastery' });
          else if (tab === 'study') startStudy('all', false);
        }}
        onStartStudyDue={() => startStudy('all', false)}
        onOpenImport={() => setIsImportOpen(true)}
        onOpenCreateDeck={() => setIsCreateOpen(true)}
      />

      {route.view === 'decks' && (
        <DecksView
          decks={data.decks}
          cards={data.cards}
          overallStats={overallStats}
          onStudyDeck={(deckId, includeAll) => startStudy(deckId, includeAll)}
          onStudyAllDue={() => startStudy('all', false)}
          onOpenDeck={(deckId) => setRoute({ view: 'deck-detail', deckId })}
          onDeleteDeck={handleDeleteDeck}
          onOpenCreateDeck={() => setIsCreateOpen(true)}
          onOpenImport={() => setIsImportOpen(true)}
        />
      )}

      {route.view === 'study' && (
        <StudyView
          deckTitle={
            route.deckId === 'all'
              ? 'All Due Cards'
              : activeStudyDeck?.title ?? 'Deck Study'
          }
          deckTopic={activeStudyDeck?.topic}
          decksById={decksById}
          initialQueue={route.queueSnapshot}
          allCardsMap={cardsById}
          isPracticeMode={route.practiceAll}
          onRateCard={handleRateCard}
          onUndoLastReview={handleUndoLastReview}
          onExit={() => setRoute({ view: 'decks' })}
          onPracticeAll={
            route.deckId !== 'all' || data.cards.length > 0
              ? () => startStudy(route.deckId, true)
              : undefined
          }
        />
      )}

      {route.view === 'deck-detail' && activeDetailDeck && (
        <DeckDetailView
          deck={activeDetailDeck}
          cards={data.cards.filter((c) => c.deckId === activeDetailDeck.id)}
          onBack={() => setRoute({ view: 'decks' })}
          onStudyDeck={(deckId, includeAll) => startStudy(deckId, includeAll)}
          onAddCard={handleAddCard}
          onUpdateCard={handleUpdateCard}
          onDeleteCard={handleDeleteCard}
          onResetDeckProgress={handleResetDeckProgress}
        />
      )}

      {route.view === 'mastery' && (
        <MasteryView
          overallStats={overallStats}
          topicStats={topicStats}
          forecast={forecast7Days}
          reviewLogs={data.reviewLogs}
          onOpenDecks={() => setRoute({ view: 'decks' })}
        />
      )}

      {isCreateOpen && (
        <CreateDeckModal
          existingTopics={existingTopics}
          onClose={() => setIsCreateOpen(false)}
          onCreateDeck={handleCreateDeck}
        />
      )}

      {isImportOpen && (
        <ImportDeckModal
          decks={data.decks}
          onClose={() => setIsImportOpen(false)}
          onImport={handleImportDeck}
        />
      )}
    </div>
  );
}
