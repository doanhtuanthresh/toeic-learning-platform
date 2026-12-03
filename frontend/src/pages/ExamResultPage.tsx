import React, { useEffect, useState } from 'react';
import { useParams, Link } from 'react-router-dom';
import { CheckCircle2, XCircle, MinusCircle, ArrowLeft, Info } from 'lucide-react';
import { api } from '../api/client';

export const ExamResultPage: React.FC = () => {
  const { attemptId } = useParams<{ attemptId: string }>();
  const [data, setData] = useState<any>(null);
  const [filter, setFilter] = useState<'ALL' | 'INCORRECT' | 'UNANSWERED'>('ALL');
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    if (!attemptId) return;
    api
      .get(`/attempts/${attemptId}/result`)
      .then((res) => setData(res.data.data))
      .finally(() => setLoading(false));
  }, [attemptId]);

  if (loading) {
    return <div className="h-64 animate-pulse rounded-2xl bg-slate-200" />;
  }

  if (!data) {
    return <div className="text-sm text-red-600">Unable to load exam result.</div>;
  }

  const { attempt, partBreakdown, scoreDisclaimer } = data;
  const filteredAnswers = (attempt.userAnswers || []).filter((ua: any) => {
    if (filter === 'INCORRECT') return !ua.isCorrect && ua.selectedOption;
    if (filter === 'UNANSWERED') return !ua.selectedOption;
    return true;
  });

  return (
    <div className="space-y-6">
      <div className="flex items-center justify-between">
        <Link
          to="/mock-tests"
          className="inline-flex items-center gap-1.5 text-sm font-medium text-slate-600 hover:text-slate-900"
        >
          <ArrowLeft className="h-4 w-4" />
          Back to Mock Tests
        </Link>
      </div>

      {/* Overall Score Banner */}
      <div className="rounded-2xl border border-slate-200 bg-white p-6 shadow-sm space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-4">
          <div>
            <p className="text-xs font-semibold uppercase tracking-wide text-blue-600">
              Mock Examination Result
            </p>
            <h1 className="text-2xl font-bold text-slate-900">{attempt.test.title}</h1>
          </div>
          <div className="rounded-2xl bg-blue-50 px-6 py-3 text-center border border-blue-100">
            <span className="block text-xs font-semibold text-blue-700">
              Estimated Total Score
            </span>
            <span className="text-3xl font-extrabold text-blue-700">
              {attempt.estimatedTotalScore}
            </span>
            <span className="text-sm text-blue-600"> / 990</span>
          </div>
        </div>

        <div className="flex items-center gap-2 rounded-xl bg-slate-50 px-3.5 py-2 text-xs text-slate-600 border border-slate-200">
          <Info className="h-4 w-4 text-blue-600 shrink-0" />
          <span>{scoreDisclaimer}</span>
        </div>

        <div className="grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-6">
          <div className="rounded-xl bg-slate-50 p-3">
            <span className="text-xs text-slate-500">Listening (Est.)</span>
            <p className="text-lg font-bold text-slate-900">
              {attempt.estimatedListeningScore} / 495
            </p>
            <span className="text-[11px] text-slate-500">Raw: {attempt.listeningRawScore}</span>
          </div>
          <div className="rounded-xl bg-slate-50 p-3">
            <span className="text-xs text-slate-500">Reading (Est.)</span>
            <p className="text-lg font-bold text-slate-900">
              {attempt.estimatedReadingScore} / 495
            </p>
            <span className="text-[11px] text-slate-500">Raw: {attempt.readingRawScore}</span>
          </div>
          <div className="rounded-xl bg-emerald-50 p-3">
            <span className="text-xs text-emerald-700">Correct</span>
            <p className="text-lg font-bold text-emerald-800">{attempt.correctCount}</p>
          </div>
          <div className="rounded-xl bg-red-50 p-3">
            <span className="text-xs text-red-700">Incorrect</span>
            <p className="text-lg font-bold text-red-800">{attempt.incorrectCount}</p>
          </div>
          <div className="rounded-xl bg-slate-100 p-3">
            <span className="text-xs text-slate-600">Unanswered</span>
            <p className="text-lg font-bold text-slate-800">{attempt.unansweredCount}</p>
          </div>
          <div className="rounded-xl bg-slate-50 p-3">
            <span className="text-xs text-slate-500">Completion Time</span>
            <p className="text-lg font-bold text-slate-900">
              {Math.floor((attempt.totalTimeSpentSec || 0) / 60)}m {(attempt.totalTimeSpentSec || 0) % 60}s
            </p>
          </div>
        </div>

        <div className="grid grid-cols-2 gap-2 sm:grid-cols-4 lg:grid-cols-7 pt-2">
          {partBreakdown.map((p: any) => (
            <div key={p.part} className="rounded-xl border border-slate-200 p-2.5 text-center">
              <p className="text-xs font-semibold text-slate-800">Part {p.part}</p>
              <p className="text-sm font-bold text-blue-600">{p.accuracy}%</p>
              <p className="text-[11px] text-slate-500">
                {p.correct}/{p.total}
              </p>
            </div>
          ))}
        </div>
      </div>

      {/* Detailed Question Review */}
      <div className="rounded-2xl border border-slate-200 bg-white p-6 shadow-sm space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <h2 className="text-lg font-bold text-slate-900">Detailed Question Review</h2>
          <div className="flex gap-2">
            {(['ALL', 'INCORRECT', 'UNANSWERED'] as const).map((f) => (
              <button
                key={f}
                onClick={() => setFilter(f)}
                className={`rounded-lg px-3 py-1.5 text-xs font-semibold transition ${
                  filter === f
                    ? 'bg-blue-600 text-white'
                    : 'bg-slate-100 text-slate-700 hover:bg-slate-200'
                }`}
              >
                {f === 'ALL' ? 'All Questions' : f === 'INCORRECT' ? 'Incorrect Only' : 'Unanswered'}
              </button>
            ))}
          </div>
        </div>

        <div className="space-y-4">
          {filteredAnswers.map((ua: any) => {
            const q = ua.question;
            const transcript = q.transcript || q.questionGroup?.transcript;
            const passage = q.questionGroup?.passageText;

            return (
              <div
                key={ua.id}
                className={`rounded-xl border p-5 space-y-3 ${
                  ua.isCorrect
                    ? 'border-emerald-200 bg-emerald-50/30'
                    : 'border-red-200 bg-red-50/30'
                }`}
              >
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div className="flex items-center gap-2">
                    {ua.isCorrect ? (
                      <CheckCircle2 className="h-5 w-5 text-emerald-600" />
                    ) : ua.selectedOption ? (
                      <XCircle className="h-5 w-5 text-red-600" />
                    ) : (
                      <MinusCircle className="h-5 w-5 text-slate-400" />
                    )}
                    <span className="text-sm font-bold text-slate-900">
                      Q{q.questionNumber} · Part {q.part}
                    </span>
                    <span className="rounded-md bg-white px-2 py-0.5 text-xs text-slate-600 border border-slate-200">
                      {q.questionType}
                    </span>
                  </div>
                  <div className="text-xs font-semibold">
                    Your Answer:{' '}
                    <span className={ua.isCorrect ? 'text-emerald-700' : 'text-red-700'}>
                      {ua.selectedOption || '—'}
                    </span>{' '}
                    · Correct:{' '}
                    <span className="text-emerald-700">{q.correctOption}</span>
                  </div>
                </div>

                {passage && (
                  <details className="rounded-lg border border-slate-200 bg-white p-3 text-xs text-slate-700">
                    <summary className="cursor-pointer font-semibold text-slate-800">
                      View Passage Reference
                    </summary>
                    <p className="mt-2 whitespace-pre-line">{passage}</p>
                  </details>
                )}

                <p className="text-sm font-medium text-slate-900">{q.prompt}</p>

                <div className="grid grid-cols-1 gap-1.5 sm:grid-cols-2">
                  {q.options.map((opt: any) => (
                    <div
                      key={opt.id}
                      className={`rounded-lg border px-3 py-2 text-xs ${
                        opt.label === q.correctOption
                          ? 'border-emerald-400 bg-emerald-50 font-semibold text-emerald-900'
                          : opt.label === ua.selectedOption
                            ? 'border-red-300 bg-red-50 text-red-900'
                            : 'border-slate-200 bg-white text-slate-600'
                      }`}
                    >
                      <strong>({opt.label})</strong> {opt.content}
                    </div>
                  ))}
                </div>

                {transcript && (
                  <div className="rounded-lg border border-slate-200 bg-white p-3 text-xs text-slate-700 whitespace-pre-line">
                    <strong className="block text-slate-900 mb-1">Audio Transcript:</strong>
                    {transcript}
                  </div>
                )}

                {q.explanation && (
                  <div className="rounded-lg border border-blue-100 bg-white p-3 text-xs text-slate-700 space-y-1">
                    <p>
                      <strong className="text-slate-900">Explanation:</strong> {q.explanation.summary}
                    </p>
                    {q.explanation.grammarNote && (
                      <p>
                        <strong className="text-slate-900">Grammar/Vocab:</strong>{' '}
                        {q.explanation.grammarNote}
                      </p>
                    )}
                    {q.explanation.viSummary && (
                      <p className="text-blue-800">
                        <strong>Ghi chú:</strong> {q.explanation.viSummary}
                      </p>
                    )}
                  </div>
                )}
              </div>
            );
          })}
        </div>
      </div>
    </div>
  );
};
