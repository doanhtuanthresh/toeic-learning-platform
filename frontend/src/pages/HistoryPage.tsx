import React, { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { ClipboardCheck, BookOpen, Bookmark, Layers } from 'lucide-react';
import { api } from '../api/client';
import { useDataCacheStore } from '../store/dataCacheStore';

export const HistoryPage: React.FC = () => {
  const { getEntry, setEntry, isFresh } = useDataCacheStore();
  const cached = getEntry<any>('history');
  const [data, setData] = useState<any>(cached);
  const [tab, setTab] = useState<'MOCK' | 'PRACTICE' | 'SAVED' | 'VOCAB'>('MOCK');
  const [loading, setLoading] = useState(!cached);

  useEffect(() => {
    if (isFresh('history', 60_000)) return;
    api
      .get('/history')
      .then((res) => {
        setData(res.data.data);
        setEntry('history', res.data.data);
      })
      .finally(() => setLoading(false));
  }, []);

  if (loading) {
    return <div className="h-64 animate-pulse rounded-2xl bg-slate-200" />;
  }

  if (!data) return null;

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-bold text-slate-900">Learning History</h1>
        <p className="text-sm text-slate-500">
          Reopen past mock test results, review practice sessions, saved questions, and vocabulary logs.
        </p>
      </div>

      <div className="flex flex-wrap gap-2">
        {[
          { key: 'MOCK', label: `Mock Tests (${data.testAttempts.length})`, icon: ClipboardCheck },
          { key: 'PRACTICE', label: `Practice Sessions (${data.practiceSessions.length})`, icon: BookOpen },
          { key: 'SAVED', label: `Saved Questions (${data.savedQuestions.length})`, icon: Bookmark },
          { key: 'VOCAB', label: `Vocab Reviews (${data.flashcardReviews.length})`, icon: Layers },
        ].map((item) => {
          const Icon = item.icon;
          return (
            <button
              key={item.key}
              onClick={() => setTab(item.key as any)}
              className={`inline-flex items-center gap-2 rounded-xl px-4 py-2 text-sm font-semibold transition ${
                tab === item.key
                  ? 'bg-blue-600 text-white'
                  : 'bg-white border border-slate-200 text-slate-700 hover:bg-slate-50'
              }`}
            >
              <Icon className="h-4 w-4" />
              {item.label}
            </button>
          );
        })}
      </div>

      <div className="rounded-2xl border border-slate-200 bg-white p-6 shadow-sm">
        {tab === 'MOCK' && (
          <div className="space-y-3">
            {data.testAttempts.length === 0 ? (
              <p className="text-sm text-slate-500">No mock tests taken yet.</p>
            ) : (
              data.testAttempts.map((a: any) => (
                <div
                  key={a.id}
                  className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-slate-200 p-4"
                >
                  <div>
                    <p className="text-sm font-bold text-slate-900">{a.test.title}</p>
                    <p className="text-xs text-slate-500">
                      Status: {a.status} · Started {new Date(a.startedAt).toLocaleDateString()}
                    </p>
                  </div>
                  {a.status === 'COMPLETED' ? (
                    <Link
                      to={`/mock-tests/result/${a.id}`}
                      className="rounded-xl bg-blue-50 px-4 py-2 text-xs font-bold text-blue-700 hover:bg-blue-100"
                    >
                      Score {a.estimatedTotalScore} · View Review
                    </Link>
                  ) : (
                    <Link
                      to={`/mock-tests/exam/${a.testId}`}
                      className="rounded-xl bg-amber-50 px-4 py-2 text-xs font-bold text-amber-700 hover:bg-amber-100"
                    >
                      Resume Exam
                    </Link>
                  )}
                </div>
              ))
            )}
          </div>
        )}

        {tab === 'PRACTICE' && (
          <div className="space-y-3">
            {data.practiceSessions.length === 0 ? (
              <p className="text-sm text-slate-500">No practice sessions completed yet.</p>
            ) : (
              data.practiceSessions.map((s: any) => (
                <div
                  key={s.id}
                  className="flex items-center justify-between rounded-xl border border-slate-200 p-4"
                >
                  <div>
                    <p className="text-sm font-bold text-slate-900">
                      {s.part ? `TOEIC Part ${s.part}` : 'Mixed Practice'} ·{' '}
                      {s.difficulty || 'All Levels'}
                    </p>
                    <p className="text-xs text-slate-500">
                      {new Date(s.completedAt).toLocaleString()} · {s.timeSpentSec}s
                    </p>
                  </div>
                  <span className="rounded-xl bg-emerald-50 px-3 py-1.5 text-xs font-bold text-emerald-700">
                    {s.correctCount}/{s.totalQuestions} correct
                  </span>
                </div>
              ))
            )}
          </div>
        )}

        {tab === 'SAVED' && (
          <div className="space-y-3">
            {data.savedQuestions.length === 0 ? (
              <p className="text-sm text-slate-500">No saved questions yet.</p>
            ) : (
              data.savedQuestions.map((sq: any) => (
                <div key={sq.id} className="rounded-xl border border-slate-200 p-4 space-y-1.5">
                  <span className="text-xs font-semibold text-blue-600">
                    Part {sq.question.part} · {sq.question.topic}
                  </span>
                  <p className="text-sm font-medium text-slate-900">{sq.question.prompt}</p>
                  <p className="text-xs text-emerald-700 font-semibold">
                    Correct Answer: ({sq.question.correctOption})
                  </p>
                </div>
              ))
            )}
          </div>
        )}

        {tab === 'VOCAB' && (
          <div className="space-y-2">
            {data.flashcardReviews.length === 0 ? (
              <p className="text-sm text-slate-500">No flashcard reviews recorded yet.</p>
            ) : (
              data.flashcardReviews.map((r: any) => (
                <div
                  key={r.id}
                  className="flex items-center justify-between rounded-xl border border-slate-100 px-4 py-2.5 text-sm"
                >
                  <div>
                    <span className="font-semibold text-slate-900">{r.vocabulary.word}</span>
                    <span className="text-xs text-slate-500 ml-2">({r.vocabulary.viMeaning})</span>
                  </div>
                  <span className="rounded-lg bg-slate-100 px-2.5 py-0.5 text-xs font-semibold text-slate-700">
                    {r.rating}
                  </span>
                </div>
              ))
            )}
          </div>
        )}
      </div>
    </div>
  );
};
