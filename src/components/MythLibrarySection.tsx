import React, { useMemo, useState } from 'react';
import { BookOpen, ExternalLink, Search, Send } from 'lucide-react';
import { MYTH_LIBRARY } from '../lib/myths.ts';
import type { MythAnswerResult, MythEntry } from '../types/cleanbreath.ts';

export const MythLibrarySection: React.FC = () => {
  const [searchTerm, setSearchTerm] = useState('');
  const [verdictFilter, setVerdictFilter] = useState<'all' | MythEntry['verdict']>('all');
  const [claimInput, setClaimInput] = useState('');
  const [claimLoading, setClaimLoading] = useState(false);
  const [claimResult, setClaimResult] = useState<MythAnswerResult | null>(null);
  const [claimError, setClaimError] = useState<string | null>(null);

  const filteredMyths = useMemo(() => {
    const q = searchTerm.trim().toLowerCase();
    return MYTH_LIBRARY.filter((item) => {
      if (verdictFilter !== 'all' && item.verdict !== verdictFilter) return false;
      if (!q) return true;
      return (
        item.belief.toLowerCase().includes(q) ||
        item.explanation.toLowerCase().includes(q) ||
        item.keywords.some((kw) => kw.includes(q))
      );
    });
  }, [searchTerm, verdictFilter]);

  const handleCheckClaim = async (e: React.FormEvent) => {
    e.preventDefault();
    const q = claimInput.trim();
    if (q.length < 2) return;
    setClaimLoading(true);
    setClaimError(null);
    setClaimResult(null);

    try {
      const res = await fetch('/api/ai/myth-answer', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ question: q }),
      });
      const data = await res.json();
      if (!res.ok) {
        setClaimError(data.error || 'Could not verify claim.');
        return;
      }
      setClaimResult(data.result as MythAnswerResult);
    } catch {
      setClaimError('Network error checking claim.');
    } finally {
      setClaimLoading(false);
    }
  };

  const verdictStyle = (verdict: string) => {
    if (verdict === 'Fact') return 'text-emerald-700 dark:text-emerald-300';
    if (verdict === 'Partially True') return 'text-amber-700 dark:text-amber-300';
    if (verdict === 'Myth') return 'text-rose-700 dark:text-rose-300';
    return 'text-slate-600 dark:text-slate-300';
  };

  return (
    <section
      aria-labelledby="myth-library-heading"
      className="rounded-lg border border-slate-200 bg-white p-5 dark:border-slate-800 dark:bg-slate-900 space-y-5"
    >
      <div className="flex flex-wrap items-start justify-between gap-4">
        <div>
          <div className="flex items-center gap-2">
            <BookOpen className="w-4 h-4 text-amber-600 dark:text-amber-400" aria-hidden="true" />
            <h2
              id="myth-library-heading"
              className="font-display text-base font-bold text-slate-900 dark:text-white"
            >
              Myth or Fact: Smog Science Library
            </h2>
          </div>
          <p className="mt-1 text-xs text-slate-500 dark:text-slate-400">
            Evidence-checked answers on jaggery, steam, indoor plants, wet cloth, oil in nose, and masks. Uncovered claims honestly return “Not Sure”.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-1.5">
          {(['all', 'Fact', 'Partially True', 'Myth'] as const).map((v) => (
            <button
              key={v}
              type="button"
              onClick={() => setVerdictFilter(v)}
              className={`rounded-md border px-3 py-1 text-xs font-medium min-h-[32px] ${
                verdictFilter === v
                  ? 'border-amber-400 bg-amber-50 text-amber-900 font-semibold dark:border-amber-500 dark:bg-amber-950/60 dark:text-amber-200'
                  : 'border-slate-200 text-slate-700 hover:bg-slate-50 dark:border-slate-700 dark:text-slate-200'
              }`}
            >
              {v === 'all' ? 'All (16)' : v}
            </button>
          ))}
        </div>
      </div>

      {/* Live Claim Checker */}
      <form
        onSubmit={handleCheckClaim}
        className="rounded-lg border border-slate-200 bg-slate-50 p-3.5 dark:border-slate-800 dark:bg-slate-950 space-y-3"
      >
        <div className="flex flex-col sm:flex-row gap-2">
          <div className="relative flex-1">
            <label htmlFor="myth-claim-input" className="sr-only">
              Check a smog myth or filter search
            </label>
            <Search className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" aria-hidden="true" />
            <input
              id="myth-claim-input"
              type="text"
              value={claimInput}
              onChange={(e) => {
                setClaimInput(e.target.value);
                setSearchTerm(e.target.value);
              }}
              placeholder="Ask or filter claims (e.g., Does jaggery clean lungs? Does wet cloth work?)..."
              className="w-full rounded-md border border-slate-300 bg-white pl-9 pr-3.5 py-2 text-sm text-slate-900 dark:border-slate-700 dark:bg-slate-900 dark:text-white min-h-[40px]"
            />
          </div>
          <button
            type="submit"
            disabled={claimLoading || claimInput.trim().length < 2}
            className="inline-flex items-center justify-center gap-1.5 rounded-md bg-slate-900 px-4 py-2 text-xs font-semibold text-white hover:bg-slate-800 disabled:opacity-50 dark:bg-amber-600 dark:hover:bg-amber-700 min-h-[40px] shrink-0"
          >
            <Send className="w-3.5 h-3.5" aria-hidden="true" />
            {claimLoading ? 'Checking...' : 'Check Claim'}
          </button>
        </div>

        {claimError && (
          <p role="alert" className="text-xs text-rose-600 dark:text-rose-400">
            {claimError}
          </p>
        )}

        {claimResult && (
          <div className="rounded-xl border border-slate-200 bg-white p-3.5 dark:border-slate-800 dark:bg-slate-900 text-xs space-y-1.5">
            <div className="flex items-center justify-between gap-2">
              <span className={`font-bold text-sm ${verdictStyle(claimResult.verdict)}`}>
                Verdict: {claimResult.verdict}
              </span>
              <span className="font-mono text-[11px] text-slate-500 dark:text-slate-400">
                Confidence: {claimResult.confidence}
              </span>
            </div>
            <p className="text-slate-700 dark:text-slate-200 leading-relaxed">
              {claimResult.explanation}
            </p>
            <p className="text-[11px] text-slate-500 dark:text-slate-400">
              Source: {claimResult.sourceLabel}
              {claimResult.sourceUrl && (
                <>
                  {' '}
                  ·{' '}
                  <a
                    href={claimResult.sourceUrl}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="text-teal-700 dark:text-teal-300 underline"
                  >
                    Reference link
                  </a>
                </>
              )}
            </p>
          </div>
        )}
      </form>

      {/* Verified Cards Grid */}
      <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
        {filteredMyths.map((item) => (
          <article
            key={item.id}
            className="rounded-lg border border-slate-200 p-4 dark:border-slate-800 flex flex-col justify-between space-y-2.5"
          >
            <div>
              <div className="flex items-center justify-between gap-2">
                <span className={`text-xs font-bold uppercase tracking-wide ${verdictStyle(item.verdict)}`}>
                  {item.verdict}
                </span>
                <a
                  href={item.sourceUrl}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="inline-flex items-center gap-1 text-[11px] font-medium text-slate-500 hover:text-amber-700 dark:text-slate-400 dark:hover:text-amber-300"
                >
                  {item.sourceLabel}
                  <ExternalLink className="w-3 h-3" aria-hidden="true" />
                </a>
              </div>
              <h3 className="mt-1 font-display text-sm font-bold text-slate-900 dark:text-white">
                “{item.belief}”
              </h3>
              <p className="mt-1.5 text-xs text-slate-600 dark:text-slate-300 leading-relaxed">
                {item.explanation}
              </p>
            </div>
          </article>
        ))}
      </div>
    </section>
  );
};
