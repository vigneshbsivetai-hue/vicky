import React from 'react';
import { BarChart3 } from 'lucide-react';
import type {
  ForecastDay,
  OverallStats,
  ReviewLog,
  TopicMasteryStat,
} from '../types/flashcards';

interface MasteryViewProps {
  overallStats: OverallStats;
  topicStats: TopicMasteryStat[];
  forecast: ForecastDay[];
  reviewLogs: ReviewLog[];
  onOpenDecks: () => void;
}

export const MasteryView: React.FC<MasteryViewProps> = ({
  overallStats,
  topicStats,
  forecast,
  reviewLogs,
  onOpenDecks,
}) => {
  const maxForecast = Math.max(1, ...forecast.map((d) => d.dueCount));

  const ratingBreakdown = {
    again: reviewLogs.filter((l) => l.rating === 'again').length,
    hard: reviewLogs.filter((l) => l.rating === 'hard').length,
    good: reviewLogs.filter((l) => l.rating === 'good').length,
    easy: reviewLogs.filter((l) => l.rating === 'easy').length,
  };
  const totalLogged = reviewLogs.length;

  return (
    <main className="mx-auto max-w-6xl px-6 py-8">
      <section className="border-b border-slate-200 pb-6">
        <h1 className="text-3xl font-bold tracking-tight text-slate-900">
          Topic Mastery & Retention
        </h1>
        <p className="mt-2 text-base text-slate-600">
          Long-term memory strength across topics, upcoming 7-day review load, and recall confidence balance.
        </p>

        <dl className="mt-8 grid grid-cols-2 gap-6 border-t border-slate-200 pt-6 sm:grid-cols-4">
          <div>
            <dt className="text-xs font-medium text-slate-500">Retention Rate</dt>
            <dd className="mt-1 font-mono text-2xl font-semibold tabular-nums text-slate-900">
              {overallStats.retentionPercent !== null
                ? `${overallStats.retentionPercent}%`
                : '—'}
            </dd>
          </div>
          <div>
            <dt className="text-xs font-medium text-slate-500">Mastered Cards</dt>
            <dd className="mt-1 font-mono text-2xl font-semibold tabular-nums text-slate-900">
              {overallStats.masteredCards} / {overallStats.totalCards}
            </dd>
          </div>
          <div>
            <dt className="text-xs font-medium text-slate-500">Total Reviews</dt>
            <dd className="mt-1 font-mono text-2xl font-semibold tabular-nums text-slate-900">
              {overallStats.totalReviews}
            </dd>
          </div>
          <div>
            <dt className="text-xs font-medium text-slate-500">Active Streak</dt>
            <dd className="mt-1 font-mono text-2xl font-semibold tabular-nums text-slate-900">
              {overallStats.streakDays} {overallStats.streakDays === 1 ? 'day' : 'days'}
            </dd>
          </div>
        </dl>
      </section>

      {topicStats.length === 0 ? (
        <section className="mt-10 rounded-xl border border-dashed border-slate-300 bg-white p-12 text-center">
          <BarChart3 className="mx-auto h-8 w-8 text-slate-400" aria-hidden="true" />
          <h2 className="mt-3 text-base font-semibold text-slate-900">No topic data yet</h2>
          <p className="mt-1 text-sm text-slate-600">
            Create or import a deck to begin tracking mastery across subjects.
          </p>
          <button
            type="button"
            onClick={onOpenDecks}
            className="mt-5 rounded-lg bg-blue-700 px-4 py-2 text-sm font-medium text-white hover:bg-blue-800"
          >
            Go to Decks
          </button>
        </section>
      ) : (
        <div className="mt-8 grid grid-cols-1 gap-8 lg:grid-cols-3">
          {/* Left 2 columns: Topic Mastery Breakdown */}
          <section className="lg:col-span-2">
            <div className="flex flex-wrap items-center justify-between gap-4">
              <h2 className="text-lg font-semibold text-slate-900">
                Mastery by Topic
              </h2>

              {/* Legend */}
              <div className="flex flex-wrap items-center gap-4 text-xs text-slate-600">
                <span className="inline-flex items-center gap-1.5">
                  <span className="h-2.5 w-2.5 rounded-xs bg-blue-700" aria-hidden="true" />
                  Mastered (21d+)
                </span>
                <span className="inline-flex items-center gap-1.5">
                  <span className="h-2.5 w-2.5 rounded-xs bg-sky-500" aria-hidden="true" />
                  Young (1–20d)
                </span>
                <span className="inline-flex items-center gap-1.5">
                  <span className="h-2.5 w-2.5 rounded-xs bg-amber-500" aria-hidden="true" />
                  Learning
                </span>
                <span className="inline-flex items-center gap-1.5">
                  <span className="h-2.5 w-2.5 rounded-xs bg-slate-200" aria-hidden="true" />
                  New
                </span>
              </div>
            </div>

            <div className="mt-4 divide-y divide-slate-200 rounded-xl border border-slate-200 bg-white">
              {topicStats.map((topic) => {
                const total = Math.max(1, topic.totalCards);
                const masteredPct = (topic.masteredCount / total) * 100;
                const youngPct = (topic.youngCount / total) * 100;
                const learningPct = (topic.learningCount / total) * 100;
                const newPct = (topic.newCount / total) * 100;

                return (
                  <div key={topic.topic} data-testid={`topic-row-${topic.topic}`} className="p-5">
                    <div className="flex flex-wrap items-baseline justify-between gap-4">
                      <div>
                        <h3 className="text-base font-semibold text-slate-900">
                          {topic.topic}
                        </h3>
                        <p className="mt-0.5 text-xs text-slate-500">
                          <span className="font-mono tabular-nums">
                            {topic.deckCount} {topic.deckCount === 1 ? 'deck' : 'decks'}
                          </span>
                          <span className="mx-1.5" aria-hidden="true">
                            ·
                          </span>
                          <span className="font-mono tabular-nums">
                            {topic.totalCards} cards
                          </span>
                          <span className="mx-1.5" aria-hidden="true">
                            ·
                          </span>
                          <span className="font-mono tabular-nums">
                            {topic.dueCards} due
                          </span>
                          <span className="mx-1.5" aria-hidden="true">
                            ·
                          </span>
                          <span className="font-mono tabular-nums">
                            Avg ease {topic.averageEase.toFixed(2)}
                          </span>
                        </p>
                      </div>

                      <div className="text-right">
                        <span className="font-mono text-lg font-semibold tabular-nums text-slate-900">
                          {topic.masteryPercent}%
                        </span>
                        <p className="font-mono text-xs tabular-nums text-slate-500">
                          {topic.retentionPercent !== null
                            ? `${topic.retentionPercent}% retention`
                            : 'No reviews yet'}
                        </p>
                      </div>
                    </div>

                    {/* Stacked maturity bar */}
                    <div
                      className="mt-3 flex h-2.5 w-full overflow-hidden rounded-full bg-slate-100"
                      aria-label={`${topic.topic} card maturity distribution`}
                    >
                      {masteredPct > 0 && (
                        <div
                          className="h-full bg-blue-700"
                          style={{ width: `${masteredPct}%` }}
                          title={`Mastered: ${topic.masteredCount}`}
                        />
                      )}
                      {youngPct > 0 && (
                        <div
                          className="h-full bg-sky-500"
                          style={{ width: `${youngPct}%` }}
                          title={`Young: ${topic.youngCount}`}
                        />
                      )}
                      {learningPct > 0 && (
                        <div
                          className="h-full bg-amber-500"
                          style={{ width: `${learningPct}%` }}
                          title={`Learning: ${topic.learningCount}`}
                        />
                      )}
                      {newPct > 0 && (
                        <div
                          className="h-full bg-slate-200"
                          style={{ width: `${newPct}%` }}
                          title={`New: ${topic.newCount}`}
                        />
                      )}
                    </div>

                    <div className="mt-2.5 flex flex-wrap gap-x-5 gap-y-1 font-mono text-xs tabular-nums text-slate-600">
                      <span>Mastered: {topic.masteredCount}</span>
                      <span>Young: {topic.youngCount}</span>
                      <span>Learning: {topic.learningCount}</span>
                      <span>New: {topic.newCount}</span>
                    </div>
                  </div>
                );
              })}
            </div>
          </section>

          {/* Right column: 7-Day Forecast & Confidence Distribution */}
          <aside className="space-y-6">
            <section className="rounded-xl border border-slate-200 bg-white p-6">
              <h2 className="text-base font-semibold text-slate-900">7-Day Due Forecast</h2>
              <p className="mt-1 text-xs text-slate-500">
                Scheduled workload based on current intervals
              </p>

              <div className="mt-6 flex h-36 items-end justify-between gap-2">
                {forecast.map((day) => {
                  const heightPct =
                    day.dueCount === 0 ? 4 : Math.max(12, Math.round((day.dueCount / maxForecast) * 100));
                  return (
                    <div
                      key={day.dateKey}
                      className="flex flex-1 flex-col items-center justify-end gap-2"
                    >
                      <span className="font-mono text-xs tabular-nums text-slate-600">
                        {day.dueCount}
                      </span>
                      <div className="flex h-24 w-full items-end justify-center">
                        <div
                          className={`w-full max-w-[28px] rounded-t-md transition-all ${
                            day.dayOffset === 0 ? 'bg-blue-700' : 'bg-slate-300'
                          }`}
                          style={{ height: `${heightPct}%` }}
                        />
                      </div>
                      <span className="text-[11px] font-medium text-slate-500">
                        {day.label}
                      </span>
                    </div>
                  );
                })}
              </div>
            </section>

            <section className="rounded-xl border border-slate-200 bg-white p-6">
              <h2 className="text-base font-semibold text-slate-900">
                Recall Confidence Mix
              </h2>
              <p className="mt-1 text-xs text-slate-500">
                Distribution across {totalLogged} logged review{totalLogged === 1 ? '' : 's'}
              </p>

              {totalLogged === 0 ? (
                <p className="mt-4 text-sm text-slate-500">
                  Complete a study session to see your rating distribution.
                </p>
              ) : (
                <dl className="mt-5 space-y-3">
                  {(
                    [
                      { key: 'again', label: 'Again', bar: 'bg-red-600', count: ratingBreakdown.again },
                      { key: 'hard', label: 'Hard', bar: 'bg-amber-500', count: ratingBreakdown.hard },
                      { key: 'good', label: 'Good', bar: 'bg-blue-700', count: ratingBreakdown.good },
                      { key: 'easy', label: 'Easy', bar: 'bg-emerald-600', count: ratingBreakdown.easy },
                    ] as const
                  ).map((row) => {
                    const pct = Math.round((row.count / totalLogged) * 100);
                    return (
                      <div key={row.key}>
                        <div className="flex items-center justify-between text-xs">
                          <dt className="font-medium text-slate-700">{row.label}</dt>
                          <dd className="font-mono tabular-nums text-slate-600">
                            {row.count} ({pct}%)
                          </dd>
                        </div>
                        <div className="mt-1 h-1.5 w-full overflow-hidden rounded-full bg-slate-100">
                          <div
                            className={`h-full rounded-full ${row.bar}`}
                            style={{ width: `${pct}%` }}
                          />
                        </div>
                      </div>
                    );
                  })}
                </dl>
              )}
            </section>
          </aside>
        </div>
      )}
    </main>
  );
};
