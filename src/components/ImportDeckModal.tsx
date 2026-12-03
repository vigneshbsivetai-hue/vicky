import React, { useMemo, useState } from 'react';
import { FileUp, X } from 'lucide-react';
import type { Deck } from '../types/flashcards';
import { parseImportText } from '../utils/importer';

interface ImportDeckModalProps {
  decks: Deck[];
  onClose: () => void;
  onImport: (params: {
    targetDeckId: string | 'new';
    newDeckTitle: string;
    newDeckTopic: string;
    newDeckDescription: string;
    cards: Array<{ front: string; back: string; hint?: string }>;
  }) => void;
}

const SAMPLE_CSV = `front,back,hint
"What is Bayes' theorem?","P(A|B) = P(B|A) * P(A) / P(B)","Conditional probability"
"What is the Central Limit Theorem?","The sampling distribution of the mean approaches normality as sample size grows, regardless of population shape.","n >= 30 rule of thumb"
"Define p-value","Probability of observing data at least as extreme as the sample result, assuming the null hypothesis is true.","Hypothesis testing"`;

export const ImportDeckModal: React.FC<ImportDeckModalProps> = ({
  decks,
  onClose,
  onImport,
}) => {
  const [targetDeckId, setTargetDeckId] = useState<string>('new');
  const [newDeckTitle, setNewDeckTitle] = useState<string>('');
  const [newDeckTopic, setNewDeckTopic] = useState<string>('');
  const [rawText, setRawText] = useState<string>('');
  const [delimiter, setDelimiter] = useState<'auto' | '\t' | ',' | ';' | '::'>('auto');
  const [submitError, setSubmitError] = useState<string>('');

  const parsed = useMemo(() => {
    if (!rawText.trim()) return null;
    return parseImportText(rawText, delimiter);
  }, [rawText, delimiter]);

  const handleFileUpload = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    const reader = new FileReader();
    reader.onload = () => {
      const content = String(reader.result ?? '');
      setRawText(content);
      if (!newDeckTitle && targetDeckId === 'new') {
        const cleanName = file.name.replace(/\.[^.]+$/, '').replace(/[_-]+/g, ' ');
        setNewDeckTitle(cleanName);
      }
    };
    reader.readAsText(file);
  };

  const handleLoadSample = () => {
    setRawText(SAMPLE_CSV);
    if (!newDeckTitle) setNewDeckTitle('Probability & Statistics');
    if (!newDeckTopic) setNewDeckTopic('Mathematics');
    setSubmitError('');
  };

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!rawText.trim()) {
      setSubmitError('Paste flashcard rows or upload a CSV, TSV, TXT, or JSON file.');
      return;
    }

    const res = parseImportText(rawText, delimiter);
    if (res.cards.length === 0) {
      setSubmitError(res.errors[0] ?? 'No valid flashcards found to import.');
      return;
    }

    const effectiveTitle = newDeckTitle.trim() || res.deckTitle || '';
    if (targetDeckId === 'new' && !effectiveTitle) {
      setSubmitError('Enter a deck title for the newly imported deck.');
      return;
    }

    setSubmitError('');
    onImport({
      targetDeckId,
      newDeckTitle: effectiveTitle,
      newDeckTopic: newDeckTopic.trim() || res.deckTopic || 'General',
      newDeckDescription: res.deckDescription || 'Imported flashcard deck',
      cards: res.cards,
    });
  };

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-labelledby="import-deck-title"
      className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/45 p-4 backdrop-blur-[2px]"
    >
      <div className="max-h-[90vh] w-full max-w-2xl overflow-y-auto rounded-2xl border border-slate-200 bg-white p-6 shadow-xl">
        <div className="flex items-center justify-between border-b border-slate-100 pb-4">
          <h2 id="import-deck-title" className="text-lg font-bold text-slate-900">
            Import Flashcards
          </h2>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close import dialog"
            className="rounded-lg p-1.5 text-slate-400 hover:bg-slate-100 hover:text-slate-700"
          >
            <X className="h-5 w-5" aria-hidden="true" />
          </button>
        </div>

        <form onSubmit={handleSubmit} className="mt-5 space-y-5">
          {/* Destination */}
          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
            <div>
              <label htmlFor="import-target" className="block text-xs font-medium text-slate-700">
                Import Destination
              </label>
              <select
                id="import-target"
                value={targetDeckId}
                onChange={(e) => setTargetDeckId(e.target.value)}
                className="mt-1.5 w-full rounded-lg border border-slate-200 bg-white px-3 py-2 text-sm text-slate-900 focus:border-blue-700 focus:outline-none"
              >
                <option value="new">Create a new deck</option>
                {decks.map((deck) => (
                  <option key={deck.id} value={deck.id}>
                    Append to: {deck.title}
                  </option>
                ))}
              </select>
            </div>

            <div>
              <label htmlFor="import-delimiter" className="block text-xs font-medium text-slate-700">
                Format / Delimiter
              </label>
              <select
                id="import-delimiter"
                value={delimiter}
                onChange={(e) =>
                  setDelimiter(e.target.value as 'auto' | '\t' | ',' | ';' | '::')
                }
                className="mt-1.5 w-full rounded-lg border border-slate-200 bg-white px-3 py-2 text-sm text-slate-900 focus:border-blue-700 focus:outline-none"
              >
                <option value="auto">Auto-detect (CSV, TSV, ::, JSON)</option>
                <option value=",">Comma-separated (CSV)</option>
                <option value={'\t'}>Tab-separated (Anki TSV)</option>
                <option value="::">Double colon (front :: back)</option>
                <option value=";">Semicolon (;)</option>
              </select>
            </div>
          </div>

          {targetDeckId === 'new' && (
            <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
              <div>
                <label htmlFor="import-deck-name" className="block text-xs font-medium text-slate-700">
                  New Deck Title *
                </label>
                <input
                  id="import-deck-name"
                  type="text"
                  value={newDeckTitle}
                  onChange={(e) => setNewDeckTitle(e.target.value)}
                  placeholder={parsed?.deckTitle ?? 'e.g. Probability & Statistics'}
                  className="mt-1.5 w-full rounded-lg border border-slate-200 px-3 py-2 text-sm text-slate-900 focus:border-blue-700 focus:outline-none"
                />
              </div>
              <div>
                <label htmlFor="import-deck-topic" className="block text-xs font-medium text-slate-700">
                  Topic
                </label>
                <input
                  id="import-deck-topic"
                  type="text"
                  value={newDeckTopic}
                  onChange={(e) => setNewDeckTopic(e.target.value)}
                  placeholder={parsed?.deckTopic ?? 'e.g. Mathematics'}
                  className="mt-1.5 w-full rounded-lg border border-slate-200 px-3 py-2 text-sm text-slate-900 focus:border-blue-700 focus:outline-none"
                />
              </div>
            </div>
          )}

          {/* File upload or paste */}
          <div>
            <div className="flex flex-wrap items-center justify-between gap-2">
              <label htmlFor="import-textarea" className="text-xs font-medium text-slate-700">
                Paste Cards or Upload File (.csv, .tsv, .txt, .json)
              </label>
              <div className="flex items-center gap-3">
                <button
                  type="button"
                  onClick={handleLoadSample}
                  className="text-xs font-medium text-blue-700 hover:underline"
                >
                  Load sample CSV
                </button>
                <label className="inline-flex cursor-pointer items-center gap-1.5 rounded-md border border-slate-200 bg-slate-50 px-2.5 py-1 text-xs font-medium text-slate-700 hover:bg-slate-100">
                  <FileUp className="h-3.5 w-3.5" aria-hidden="true" />
                  <span>Choose file</span>
                  <input
                    type="file"
                    accept=".csv,.tsv,.txt,.json"
                    onChange={handleFileUpload}
                    className="sr-only"
                  />
                </label>
              </div>
            </div>

            <textarea
              id="import-textarea"
              rows={6}
              value={rawText}
              onChange={(e) => setRawText(e.target.value)}
              placeholder={`Paste rows like:\nfront,back,hint\n"Mitosis","Cell division yielding two identical cells","Biology"\n\nOr use tabs, ::, or JSON { "title": "...", "cards": [...] }`}
              className="mt-2 w-full rounded-lg border border-slate-200 px-3 py-2.5 font-mono text-xs leading-relaxed text-slate-900 focus:border-blue-700 focus:outline-none"
            />
          </div>

          {/* Live parse preview */}
          {parsed && (
            <div className="rounded-xl border border-slate-200 bg-slate-50 p-4">
              <div className="flex items-center justify-between text-xs">
                <span className="font-semibold text-slate-800">
                  Preview ({parsed.cards.length} valid card{parsed.cards.length === 1 ? '' : 's'})
                </span>
                <span className="font-mono text-slate-500">
                  Format: {parsed.formatDetected.toUpperCase()}
                </span>
              </div>

              {parsed.errors.length > 0 && (
                <p className="mt-2 text-xs text-amber-700">
                  {parsed.errors[0]}
                  {parsed.errors.length > 1 ? ` (+${parsed.errors.length - 1} more)` : ''}
                </p>
              )}

              {parsed.cards.length > 0 && (
                <div className="mt-3 max-h-36 divide-y divide-slate-200 overflow-y-auto rounded-lg border border-slate-200 bg-white">
                  {parsed.cards.slice(0, 5).map((c, idx) => (
                    <div key={idx} className="grid grid-cols-2 gap-3 px-3 py-2 text-xs">
                      <span className="truncate font-medium text-slate-900">{c.front}</span>
                      <span className="truncate text-slate-600">{c.back}</span>
                    </div>
                  ))}
                  {parsed.cards.length > 5 && (
                    <div className="px-3 py-1.5 text-center text-[11px] text-slate-500">
                      + {parsed.cards.length - 5} more cards
                    </div>
                  )}
                </div>
              )}
            </div>
          )}

          {submitError && (
            <p role="alert" className="text-xs font-medium text-red-600">
              {submitError}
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
              Import {parsed && parsed.cards.length > 0 ? `${parsed.cards.length} Cards` : 'Cards'}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
};
