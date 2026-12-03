import React, { useState } from 'react';
import { Plus, Trash2, X } from 'lucide-react';

interface DraftCard {
  front: string;
  back: string;
  hint: string;
}

interface CreateDeckModalProps {
  existingTopics: string[];
  onClose: () => void;
  onCreateDeck: (params: {
    title: string;
    topic: string;
    description: string;
    initialCards: Array<{ front: string; back: string; hint?: string }>;
  }) => void;
}

export const CreateDeckModal: React.FC<CreateDeckModalProps> = ({
  existingTopics,
  onClose,
  onCreateDeck,
}) => {
  const [title, setTitle] = useState('');
  const [topic, setTopic] = useState('');
  const [description, setDescription] = useState('');
  const [draftCards, setDraftCards] = useState<DraftCard[]>([
    { front: '', back: '', hint: '' },
  ]);
  const [error, setError] = useState('');

  const handleAddRow = () => {
    setDraftCards((prev) => [...prev, { front: '', back: '', hint: '' }]);
  };

  const handleRemoveRow = (index: number) => {
    setDraftCards((prev) => prev.filter((_, idx) => idx !== index));
  };

  const handleChangeRow = (index: number, field: keyof DraftCard, value: string) => {
    setDraftCards((prev) =>
      prev.map((row, idx) => (idx === index ? { ...row, [field]: value } : row))
    );
  };

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!title.trim()) {
      setError('Deck title is required.');
      return;
    }

    const partialRow = draftCards.some(
      (c) => (c.front.trim() && !c.back.trim()) || (!c.front.trim() && c.back.trim())
    );
    if (partialRow) {
      setError('Complete both front and back for every started card row, or clear it.');
      return;
    }

    const validCards = draftCards
      .filter((c) => c.front.trim() && c.back.trim())
      .map((c) => ({
        front: c.front.trim(),
        back: c.back.trim(),
        hint: c.hint.trim() || undefined,
      }));

    setError('');
    onCreateDeck({
      title: title.trim(),
      topic: topic.trim() || 'General',
      description: description.trim(),
      initialCards: validCards,
    });
  };

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-labelledby="create-deck-title"
      className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/45 p-4 backdrop-blur-[2px]"
    >
      <div className="max-h-[90vh] w-full max-w-2xl overflow-y-auto rounded-2xl border border-slate-200 bg-white p-6 shadow-xl">
        <div className="flex items-center justify-between border-b border-slate-100 pb-4">
          <h2 id="create-deck-title" className="text-lg font-bold text-slate-900">
            Create New Deck
          </h2>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close create deck dialog"
            className="rounded-lg p-1.5 text-slate-400 hover:bg-slate-100 hover:text-slate-700"
          >
            <X className="h-5 w-5" aria-hidden="true" />
          </button>
        </div>

        <form onSubmit={handleSubmit} className="mt-5 space-y-5">
          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
            <div>
              <label htmlFor="deck-title-input" className="block text-xs font-medium text-slate-700">
                Deck Title *
              </label>
              <input
                id="deck-title-input"
                type="text"
                value={title}
                onChange={(e) => setTitle(e.target.value)}
                placeholder="e.g. Organic Chemistry Mechanisms"
                className="mt-1.5 w-full rounded-lg border border-slate-200 px-3 py-2 text-sm text-slate-900 focus:border-blue-700 focus:outline-none"
                autoFocus
              />
            </div>

            <div>
              <label htmlFor="deck-topic-input" className="block text-xs font-medium text-slate-700">
                Topic
              </label>
              <input
                id="deck-topic-input"
                type="text"
                list="topic-suggestions"
                value={topic}
                onChange={(e) => setTopic(e.target.value)}
                placeholder="e.g. Chemistry"
                className="mt-1.5 w-full rounded-lg border border-slate-200 px-3 py-2 text-sm text-slate-900 focus:border-blue-700 focus:outline-none"
              />
              <datalist id="topic-suggestions">
                {existingTopics.map((t) => (
                  <option key={t} value={t} />
                ))}
              </datalist>
            </div>
          </div>

          <div>
            <label htmlFor="deck-desc-input" className="block text-xs font-medium text-slate-700">
              Description
            </label>
            <input
              id="deck-desc-input"
              type="text"
              value={description}
              onChange={(e) => setDescription(e.target.value)}
              placeholder="Optional summary of what this deck covers"
              className="mt-1.5 w-full rounded-lg border border-slate-200 px-3 py-2 text-sm text-slate-900 focus:border-blue-700 focus:outline-none"
            />
          </div>

          {/* Initial Cards */}
          <div className="border-t border-slate-100 pt-4">
            <div className="flex items-center justify-between">
              <span className="text-xs font-semibold text-slate-800">
                Initial Cards (Optional)
              </span>
              <button
                type="button"
                onClick={handleAddRow}
                className="inline-flex items-center gap-1 rounded-md px-2 py-1 text-xs font-medium text-blue-700 hover:bg-blue-50"
              >
                <Plus className="h-3.5 w-3.5" aria-hidden="true" />
                Add Card Row
              </button>
            </div>

            <div className="mt-3 space-y-3">
              {draftCards.map((row, idx) => (
                <div
                  key={idx}
                  className="grid grid-cols-1 gap-2 rounded-xl border border-slate-200 bg-slate-50/70 p-3 sm:grid-cols-12"
                >
                  <div className="sm:col-span-5">
                    <label
                      htmlFor={`draft-front-${idx}`}
                      className="block text-[11px] font-medium text-slate-500"
                    >
                      Front #{idx + 1}
                    </label>
                    <input
                      id={`draft-front-${idx}`}
                      type="text"
                      value={row.front}
                      onChange={(e) => handleChangeRow(idx, 'front', e.target.value)}
                      placeholder="Question or term"
                      className="mt-1 w-full rounded-md border border-slate-200 bg-white px-2.5 py-1.5 text-sm"
                    />
                  </div>
                  <div className="sm:col-span-6">
                    <label
                      htmlFor={`draft-back-${idx}`}
                      className="block text-[11px] font-medium text-slate-500"
                    >
                      Back #{idx + 1}
                    </label>
                    <input
                      id={`draft-back-${idx}`}
                      type="text"
                      value={row.back}
                      onChange={(e) => handleChangeRow(idx, 'back', e.target.value)}
                      placeholder="Answer or definition"
                      className="mt-1 w-full rounded-md border border-slate-200 bg-white px-2.5 py-1.5 text-sm"
                    />
                  </div>
                  <div className="flex items-end justify-end sm:col-span-1">
                    {draftCards.length > 1 && (
                      <button
                        type="button"
                        onClick={() => handleRemoveRow(idx)}
                        aria-label={`Remove card row ${idx + 1}`}
                        className="rounded-md p-1.5 text-slate-400 hover:bg-white hover:text-red-600"
                      >
                        <Trash2 className="h-4 w-4" aria-hidden="true" />
                      </button>
                    )}
                  </div>
                </div>
              ))}
            </div>
          </div>

          {error && (
            <p role="alert" className="text-xs font-medium text-red-600">
              {error}
            </p>
          )}

          <div className="flex items-center justify-end gap-3 border-t border-slate-100 pt-4">
            <button
              type="button"
              onClick={onClose}
              className="rounded-lg border border-slate-300 bg-white px-4 py-2 text-sm font-medium text-slate-700 hover:bg-slate-50"
            >
              Cancel
            </button>
            <button
              type="submit"
              className="rounded-lg bg-blue-700 px-5 py-2 text-sm font-medium text-white hover:bg-blue-800"
            >
              Create Deck
            </button>
          </div>
        </form>
      </div>
    </div>
  );
};
