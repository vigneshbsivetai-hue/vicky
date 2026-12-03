import React from 'react';
import { Plus } from 'lucide-react';

export type ActiveTab = 'decks' | 'study' | 'mastery';

interface HeaderProps {
  activeTab: ActiveTab;
  dueTotal: number;
  onSelectTab: (tab: ActiveTab) => void;
  onStartStudyDue: () => void;
  onOpenImport: () => void;
  onOpenCreateDeck: () => void;
}

export const Header: React.FC<HeaderProps> = ({
  activeTab,
  dueTotal,
  onSelectTab,
  onStartStudyDue,
  onOpenImport,
  onOpenCreateDeck,
}) => {
  return (
    <header className="md:sticky md:top-0 z-30 border-b border-slate-200 bg-white/95 backdrop-blur-sm">
      <div className="mx-auto flex max-w-6xl flex-wrap items-center justify-between gap-x-8 gap-y-2 px-4 py-3 sm:px-6 md:flex-nowrap md:py-4">
        {/* Zone 1: Single-line brand wordmark */}
        <button
          type="button"
          onClick={() => onSelectTab('decks')}
          className="text-xl font-bold tracking-tight text-slate-900 whitespace-nowrap shrink-0 focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-blue-700"
        >
          Recall
        </button>

        {/* Zone 3 (ordered 2nd on mobile so top row stays clean, 3rd on desktop) */}
        <div className="shrink-0 md:order-3">
          <button
            type="button"
            onClick={onOpenCreateDeck}
            className="inline-flex items-center gap-1.5 rounded-lg bg-blue-700 px-4 py-2 text-sm font-medium text-white transition-colors hover:bg-blue-800 whitespace-nowrap shrink-0 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-blue-700"
          >
            <Plus className="h-4 w-4" aria-hidden="true" />
            New Deck
          </button>
        </div>

        {/* Zone 2: Clean single-line navigation links */}
        <nav
          aria-label="Primary"
          className="order-3 flex w-full items-center justify-between gap-4 border-t border-slate-100 pt-2.5 md:order-2 md:w-auto md:justify-center md:gap-6 md:border-t-0 md:pt-0"
        >
          <button
            type="button"
            onClick={() => onSelectTab('decks')}
            aria-current={activeTab === 'decks' ? 'page' : undefined}
            className={`border-b-2 py-1 text-sm font-medium transition-colors whitespace-nowrap shrink-0 focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-blue-700 ${
              activeTab === 'decks'
                ? 'border-blue-700 text-blue-700'
                : 'border-transparent text-slate-600 hover:text-slate-900'
            }`}
          >
            Decks
          </button>

          <button
            type="button"
            onClick={onStartStudyDue}
            aria-current={activeTab === 'study' ? 'page' : undefined}
            className={`border-b-2 py-1 text-sm font-medium transition-colors whitespace-nowrap shrink-0 focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-blue-700 ${
              activeTab === 'study'
                ? 'border-blue-700 text-blue-700'
                : 'border-transparent text-slate-600 hover:text-slate-900'
            }`}
          >
            <span>Study Due</span>
            <span className="ml-1 font-mono text-xs tabular-nums text-slate-500">
              ({dueTotal})
            </span>
          </button>

          <button
            type="button"
            onClick={() => onSelectTab('mastery')}
            aria-current={activeTab === 'mastery' ? 'page' : undefined}
            className={`border-b-2 py-1 text-sm font-medium transition-colors whitespace-nowrap shrink-0 focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-blue-700 ${
              activeTab === 'mastery'
                ? 'border-blue-700 text-blue-700'
                : 'border-transparent text-slate-600 hover:text-slate-900'
            }`}
          >
            Mastery
          </button>

          <button
            type="button"
            onClick={onOpenImport}
            className="border-b-2 border-transparent py-1 text-sm font-medium text-slate-600 transition-colors hover:text-slate-900 whitespace-nowrap shrink-0 focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-blue-700"
          >
            Import
          </button>
        </nav>
      </div>
    </header>
  );
};
