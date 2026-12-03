import React, { useEffect, useState } from 'react';
import {
  ResponsiveContainer,
  BarChart,
  Bar,
  XAxis,
  YAxis,
  Tooltip,
  CartesianGrid,
} from 'recharts';
import { AlertTriangle, Sparkles, Clock, Repeat } from 'lucide-react';
import { api } from '../api/client';
import { useDataCacheStore } from '../store/dataCacheStore';

export const MistakeAnalysisPage: React.FC = () => {
  const { getEntry, setEntry, isFresh } = useDataCacheStore();
  const cached = getEntry<any>('mistakes');
  const [data, setData] = useState<any>(cached);
  const [loading, setLoading] = useState(!cached);
  const [aiBreakdowns, setAiBreakdowns] = useState<Record<string, any>>({});
  const [explainingId, setExplainingId] = useState<string | null>(null);

  useEffect(() => {
    if (isFresh('mistakes', 60_000)) return;
    api
      .get('/analytics/mistakes')
      .then((res) => {
        setData(res.data.data);
        setEntry('mistakes', res.data.data);
      })
      .finally(() => setLoading(false));
  }, []);

  const handleExplain = async (answerId: string) => {
    setExplainingId(answerId);
    try {
      const res = await api.post(`/analytics/mistakes/${answerId}/explain`);
      setAiBreakdowns((prev) => ({ ...prev, [answerId]: res.data.data }));
    } finally {
      setExplainingId(null);
    }
  };

  if (loading) {
    return <div className="h-64 animate-pulse rounded-2xl bg-slate-200" />;
  }

  if (!data) return null;

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-bold text-slate-900">Mistake Analysis & Review</h1>
        <p className="text-sm text-slate-500">
          Classify recurring errors across grammar, vocabulary, listening, and reading comprehension.
        </p>
      </div>

      {/* Summary Row */}
      <div className="grid grid-cols-1 gap-6 lg:grid-cols-2">
        <div className="rounded-2xl border border-slate-200 bg-white p-6 shadow-sm">
          <h2 className="text-base font-semibold text-slate-900 mb-3">
            Error Classification Breakdown
          </h2>
          {data.errorClassification.length === 0 ? (
            <p className="text-sm text-slate-500">
              No mistakes recorded yet. Complete a practice set or mock test to analyze errors.
            </p>
          ) : (
            <div className="h-56">
              <ResponsiveContainer width="100%" height="100%">
                <BarChart data={data.errorClassification.slice(0, 8)}>
                  <CartesianGrid strokeDasharray="3 3" stroke="#e2e8f0" />
                  <XAxis dataKey="name" tick={{ fontSize: 11 }} />
                  <YAxis allowDecimals={false} tick={{ fontSize: 12 }} />
                  <Tooltip />
                  <Bar dataKey="count" name="Mistakes" fill="#ef4444" radius={[6, 6, 0, 0]} isAnimationActive={false} />
                </BarChart>
              </ResponsiveContainer>
            </div>
          )}
        </div>

        <div className="rounded-2xl border border-slate-200 bg-white p-6 shadow-sm space-y-4">
          <div className="flex items-center gap-2">
            <Repeat className="h-4 w-4 text-amber-600" />
            <h2 className="text-base font-semibold text-slate-900">
              Repeated Mistakes & Slow Questions
            </h2>
          </div>

          {data.repeatedMistakes.length === 0 && data.slowQuestions.length === 0 ? (
            <p className="text-sm text-slate-500">
              No repeated mistakes or slow-response flags detected yet.
            </p>
          ) : (
            <div className="space-y-3 text-sm">
              {data.repeatedMistakes.slice(0, 3).map((rm: any) => (
                <div key={rm.questionId} className="rounded-xl bg-amber-50 p-3 border border-amber-200">
                  <span className="text-xs font-bold text-amber-800">
                    Missed {rm.count}x · Part {rm.part}
                  </span>
                  <p className="text-xs text-slate-800 mt-0.5 line-clamp-2">{rm.prompt}</p>
                </div>
              ))}
              {data.slowQuestions.slice(0, 2).map((sq: any) => (
                <div key={sq.questionId} className="rounded-xl bg-slate-50 p-3 border border-slate-200 flex items-center justify-between">
                  <p className="text-xs text-slate-700 line-clamp-1 pr-3">{sq.prompt}</p>
                  <span className="inline-flex items-center gap-1 text-xs font-semibold text-slate-600 shrink-0">
                    <Clock className="h-3.5 w-3.5" />
                    {sq.timeSpentSec}s
                  </span>
                </div>
              ))}
            </div>
          )}
        </div>
      </div>

      {/* Detailed Mistake Cards */}
      <div className="space-y-4">
        <h2 className="text-lg font-bold text-slate-900">
          Incorrect Answers ({data.totalMistakes})
        </h2>

        {data.mistakes.length === 0 ? (
          <div className="rounded-2xl border border-dashed border-slate-300 bg-white p-10 text-center text-sm text-slate-500">
            Great job! You have no recorded mistakes yet.
          </div>
        ) : (
          data.mistakes.map((m: any) => {
            const breakdown = aiBreakdowns[m.answerId];
            return (
              <div
                key={m.answerId}
                className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm space-y-3"
              >
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div className="flex items-center gap-2">
                    <AlertTriangle className="h-4 w-4 text-red-500" />
                    <span className="text-sm font-bold text-slate-900">
                      Part {m.part} · {m.topic}
                    </span>
                    <span className="text-xs text-slate-500">({m.sourceLabel})</span>
                  </div>
                  <div className="flex flex-wrap gap-1.5">
                    {m.tags.map((t: any) => (
                      <span
                        key={t.name}
                        className="rounded-full bg-slate-100 px-2.5 py-0.5 text-xs font-medium text-slate-700"
                      >
                        {t.name}
                      </span>
                    ))}
                  </div>
                </div>

                <p className="text-sm font-medium text-slate-900">{m.prompt}</p>

                <div className="text-xs font-semibold">
                  Selected: <span className="text-red-600">{m.selectedOption || '—'}</span> ·
                  Correct: <span className="text-emerald-600">{m.correctOption}</span>
                </div>

                {m.explanation && (
                  <p className="text-xs text-slate-700 bg-slate-50 rounded-lg p-3 border border-slate-200">
                    <strong>Explanation:</strong> {m.explanation.summary}
                  </p>
                )}

                {breakdown ? (
                  <div className="rounded-xl border border-blue-200 bg-blue-50/60 p-4 text-xs space-y-1.5 text-slate-800">
                    <p className="font-bold text-blue-900">Detailed Comparison & Rule</p>
                    <p><strong>Why wrong:</strong> {breakdown.whyWrong}</p>
                    <p><strong>Comparison:</strong> {breakdown.comparison}</p>
                    <p><strong>Ghi chú ngữ pháp:</strong> {breakdown.grammarRuleVi}</p>
                  </div>
                ) : (
                  <button
                    type="button"
                    onClick={() => handleExplain(m.answerId)}
                    disabled={explainingId === m.answerId}
                    className="inline-flex items-center gap-1.5 rounded-lg border border-blue-200 bg-blue-50 px-3 py-1.5 text-xs font-semibold text-blue-700 hover:bg-blue-100"
                  >
                    <Sparkles className="h-3.5 w-3.5" />
                    {explainingId === m.answerId ? 'Analyzing...' : 'Explain Mistake in Detail'}
                  </button>
                )}
              </div>
            );
          })
        )}
      </div>
    </div>
  );
};
