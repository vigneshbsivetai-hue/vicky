import React, { useState } from 'react';
import {
  ArrowLeft,
  ArrowRight,
  Download,
  Edit3,
  Plus,
  RotateCcw,
  Trash2,
} from 'lucide-react';
import type { Deck, Flashcard } from '../types/flashcards';
import { formatInterval, getCardMasteryBucket, isCardDue } from '../utils/sm2';
import { exportDeckToCsv, exportDeckToJson } from '../utils/importer';

interface DeckDetailViewProps {
  deck: Deck;
  cards: Flashcard[];
  onBack: () => void;
  onStudyDeck: (deckId: string, includeAll: boolean) => void;
  onAddCard: (deckId: string, front: string, back: string, hint?: string) => void;
  onUpdateCard: (cardId: string, front: string, back: string, hint?: string) => void;
  onDeleteCard: (cardId: string) => void;
  onResetDeckProgress: (deckId: string) => void;
}

const BUCKET_LABELS: Record<string, string> = {
  new: 'New',
  learning: 'Learning',
  young: 'Young',
  mastered: 'Mastered',
};

function triggerDownload(filename: string, content: string, mimeType: string) {
  const blob = new Blob([content], { type: mimeType });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = filename;
  document.body.appendChild(a);
  a.click();
  document.body.removeChild(a);
  URL.revokeObjectURL(url);
}

export const DeckDetailView: React.FC<DeckDetailViewProps> = ({
  deck,
  cards,
  onBack,
  onStudyDeck,
  onAddCard,
  onUpdateCard,
  onDeleteCard,
  onResetDeckProgress,
}) => {
  const [front, setFront] = useState('');
  const [back, setBack] = useState('');
  const [hint, setHint] = useState('');
  const [formError, setFormError] = useState('');

  const [editingId, setEditingId] = useState<string | null>(null);
  const [editFront, setEditFront] = useState('');
  const [editBack, setEditBack] = useState('');
  const [editHint, setEditHint] = useState('');
  const [editError, setEditError] = useState('');

  const dueCount = cards.filter((c) => isCardDue(c)).length;

  const handleAddSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!front.trim() || !back.trim()) {
      setFormError('Both front question and back answer are required.');
      return;
    }
    setFormError('');
    onAddCard(deck.id, front, back, hint);
    setFront('');
    setBack('');
    setHint('');
  };

  const startEdit = (card: Flashcard) => {
    setEditingId(card.id);
    setEditFront(card.front);
    setEditBack(card.back);
    setEditHint(card.hint ?? '');
    setEditError('');
  };

  const saveEdit = (cardId: string) => {
    if (!editFront.trim() || !editBack.trim()) {
      setEditError('Front and back cannot be empty.');
      return;
    }
    onUpdateCard(cardId, editFront, editBack, editHint);
    setEditingId(null);
  };

  const slug = deck.title
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/(^-|-$)/g, '');

  return (
    <main className="mx-auto max-w-5xl px-6 py-8">
      <div className="flex flex-wrap items-center justify-between gap-4 border-b border-slate-200 pb-6">
        <div>
          <button
            type="button"
            onClick={onBack}
            className="inline-flex items-center gap-1.5 text-sm font-medium text-slate-600 hover:text-slate-900"
          >
            <ArrowLeft className="h-4 w-4" aria-hidden="true" />
            All Decks
          </button>
          <h1 className="mt-2 text-2xl font-bold text-slate-900">{deck.title}</h1>
          <div className="mt-1 flex flex-wrap items-center gap-2 text-xs text-slate-500">
            <span className="font-medium text-slate-700">{deck.topic || 'General'}</span>
            <span aria-hidden="true">·</span>
            <span className="font-mono tabular-nums">{cards.length} cards</span>
            <span aria-hidden="true">·</span>
            <span className="font-mono tabular-nums text-blue-700">{dueCount} due</span>
          </div>
          {deck.description && (
            <p className="mt-2 max-w-2xl text-sm text-slate-600">{deck.description}</p>
          )}
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            onClick={() =>
              triggerDownload(`${slug || 'deck'}.csv`, exportDeckToCsv(cards), 'text/csv')
            }
            disabled={cards.length === 0}
            className="inline-flex items-center gap-1.5 rounded-lg border border-slate-200 bg-white px-3 py-2 text-xs font-medium text-slate-700 hover:bg-slate-50 disabled:opacity-50"
          >
            <Download className="h-3.5 w-3.5" aria-hidden="true" />
            Export CSV
          </button>
          <button
            type="button"
            onClick={() =>
              triggerDownload(
                `${slug || 'deck'}.json`,
                exportDeckToJson(deck, cards),
                'application/json'
              )
            }
            disabled={cards.length === 0}
            className="inline-flex items-center gap-1.5 rounded-lg border border-slate-200 bg-white px-3 py-2 text-xs font-medium text-slate-700 hover:bg-slate-50 disabled:opacity-50"
          >
            <Download className="h-3.5 w-3.5" aria-hidden="true" />
            Export JSON
          </button>
          <button
            type="button"
            onClick={() => onResetDeckProgress(deck.id)}
            disabled={cards.length === 0}
            className="inline-flex items-center gap-1.5 rounded-lg border border-slate-200 bg-white px-3 py-2 text-xs font-medium text-slate-700 hover:bg-slate-50 disabled:opacity-50"
          >
            <RotateCcw className="h-3.5 w-3.5" aria-hidden="true" />
            Reset Progress
          </button>
          {cards.length > 0 && (
            <button
              type="button"
              onClick={() => onStudyDeck(deck.id, dueCount === 0)}
              className="inline-flex items-center gap-1.5 rounded-lg bg-blue-700 px-4 py-2 text-xs font-medium text-white hover:bg-blue-800"
            >
              {dueCount > 0 ? `Study Due (${dueCount})` : 'Practice All'}
              <ArrowRight className="h-3.5 w-3.5" aria-hidden="true" />
            </button>
          )}
        </div>
      </div>

      {/* Add Card Form */}
      <section className="mt-8 rounded-xl border border-slate-200 bg-white p-6">
        <h2 className="text-base font-semibold text-slate-900">Add Card to Deck</h2>
        <form onSubmit={handleAddSubmit} className="mt-4 grid grid-cols-1 gap-4 md:grid-cols-2">
          <div>
            <label htmlFor="new-card-front" className="block text-xs font-medium text-slate-700">
              Front (Prompt / Question)
            </label>
            <textarea
              id="new-card-front"
              rows={2}
              value={front}
              onChange={(e) => setFront(e.target.value)}
              placeholder="e.g. What is the time complexity of binary search?"
              className="mt-1.5 w-full rounded-lg border border-slate-200 px-3 py-2 text-sm text-slate-900 focus:border-blue-700 focus:outline-none"
            />
          </div>

          <div>
            <label htmlFor="new-card-back" className="block text-xs font-medium text-slate-700">
              Back (Answer / Explanation)
            </label>
            <textarea
              id="new-card-back"
              rows={2}
              value={back}
              onChange={(e) => setBack(e.target.value)}
              placeholder="e.g. O(log n) on a sorted random-access array."
              className="mt-1.5 w-full rounded-lg border border-slate-200 px-3 py-2 text-sm text-slate-900 focus:border-blue-700 focus:outline-none"
            />
          </div>

          <div className="md:col-span-2 flex flex-col gap-3 sm:flex-row sm:items-end sm:justify-between">
            <div className="flex-1">
              <label htmlFor="new-card-hint" className="block text-xs font-medium text-slate-700">
                Optional Hint
              </label>
              <input
                id="new-card-hint"
                type="text"
                value={hint}
                onChange={(e) => setHint(e.target.value)}
                placeholder="Optional memory cue shown before flipping"
                className="mt-1.5 w-full rounded-lg border border-slate-200 px-3 py-2 text-sm text-slate-900 focus:border-blue-700 focus:outline-none"
              />
            </div>

            <button
              type="submit"
              className="inline-flex items-center justify-center gap-1.5 rounded-lg bg-blue-700 px-4 py-2 text-sm font-medium text-white hover:bg-blue-800 whitespace-nowrap shrink-0"
            >
              <Plus className="h-4 w-4" aria-hidden="true" />
              Add Card
            </button>
          </div>

          {formError && (
            <p role="alert" className="md:col-span-2 text-xs font-medium text-red-600">
              {formError}
            </p>
          )}
        </form>
      </section>

      {/* Card List Table */}
      <section className="mt-8">
        <h2 className="text-base font-semibold text-slate-900">
          Cards in Deck ({cards.length})
        </h2>

        {cards.length === 0 ? (
          <div className="mt-4 rounded-xl border border-dashed border-slate-300 bg-white p-10 text-center text-sm text-slate-600">
            No cards in this deck yet. Add your first card above to start studying.
          </div>
        ) : (
          <div className="mt-4 divide-y divide-slate-200 overflow-hidden rounded-xl border border-slate-200 bg-white">
            {cards.map((card) => {
              const bucket = getCardMasteryBucket(card);
              const due = isCardDue(card);

              if (editingId === card.id) {
                return (
                  <div key={card.id} className="space-y-3 bg-slate-50 p-5">
                    <div className="grid grid-cols-1 gap-3 md:grid-cols-2">
                      <div>
                        <label
                          htmlFor={`edit-front-${card.id}`}
                          className="block text-xs font-medium text-slate-700"
                        >
                          Front
                        </label>
                        <textarea
                          id={`edit-front-${card.id}`}
                          rows={2}
                          value={editFront}
                          onChange={(e) => setEditFront(e.target.value)}
                          className="mt-1 w-full rounded-lg border border-slate-200 bg-white px-3 py-2 text-sm"
                        />
                      </div>
                      <div>
                        <label
                          htmlFor={`edit-back-${card.id}`}
                          className="block text-xs font-medium text-slate-700"
                        >
                          Back
                        </label>
                        <textarea
                          id={`edit-back-${card.id}`}
                          rows={2}
                          value={editBack}
                          onChange={(e) => setEditBack(e.target.value)}
                          className="mt-1 w-full rounded-lg border border-slate-200 bg-white px-3 py-2 text-sm"
                        />
                      </div>
                    </div>
                    <div>
                      <label
                        htmlFor={`edit-hint-${card.id}`}
                        className="block text-xs font-medium text-slate-700"
                      >
                        Hint
                      </label>
                      <input
                        id={`edit-hint-${card.id}`}
                        type="text"
                        value={editHint}
                        onChange={(e) => setEditHint(e.target.value)}
                        className="mt-1 w-full rounded-lg border border-slate-200 bg-white px-3 py-2 text-sm"
                      />
                    </div>
                    {editError && (
                      <p role="alert" className="text-xs font-medium text-red-600">
                        {editError}
                      </p>
                    )}
                    <div className="flex justify-end gap-2">
                      <button
                        type="button"
                        onClick={() => setEditingId(null)}
                        className="rounded-lg border border-slate-300 bg-white px-3 py-1.5 text-xs font-medium text-slate-700"
                      >
                        Cancel
                      </button>
                      <button
                        type="button"
                        onClick={() => saveEdit(card.id)}
                        className="rounded-lg bg-blue-700 px-3 py-1.5 text-xs font-medium text-white hover:bg-blue-800"
                      >
                        Save Card
                      </button>
                    </div>
                  </div>
                );
              }

              return (
                <div
                  key={card.id}
                  className="flex flex-col gap-3 p-5 sm:flex-row sm:items-start sm:justify-between"
                >
                  <div className="min-w-0 flex-1">
                    <div className="flex flex-wrap items-center gap-2 text-xs text-slate-500">
                      <span className="font-medium text-slate-700">
                        {BUCKET_LABELS[bucket]}
                      </span>
                      <span aria-hidden="true">·</span>
                      <span className="font-mono tabular-nums">
                        {due
                          ? 'Due now'
                          : `Next in ${formatInterval(card.intervalDays)}`}
                      </span>
                      <span aria-hidden="true">·</span>
                      <span className="font-mono tabular-nums">
                        Ease {card.easeFactor.toFixed(2)}
                      </span>
                    </div>

                    <p className="mt-1.5 text-sm font-medium text-slate-900">{card.front}</p>
                    <p className="mt-1 text-sm text-slate-600">{card.back}</p>
                    {card.hint && (
                      <p className="mt-1 text-xs text-slate-500">Hint: {card.hint}</p>
                    )}
                  </div>

                  <div className="flex shrink-0 items-center gap-1">
                    <button
                      type="button"
                      onClick={() => startEdit(card)}
                      aria-label={`Edit card ${card.front}`}
                      className="rounded-md p-2 text-slate-400 hover:bg-slate-100 hover:text-slate-700"
                    >
                      <Edit3 className="h-4 w-4" aria-hidden="true" />
                    </button>
                    <button
                      type="button"
                      onClick={() => onDeleteCard(card.id)}
                      aria-label={`Delete card ${card.front}`}
                      className="rounded-md p-2 text-slate-400 hover:bg-slate-100 hover:text-red-600"
                    >
                      <Trash2 className="h-4 w-4" aria-hidden="true" />
                    </button>
                  </div>
                </div>
              );
            })}
          </div>
        )}
      </section>
    </main>
  );
};
