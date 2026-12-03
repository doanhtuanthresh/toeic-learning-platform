import React, { useEffect, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { Clock, FileText, Play, RotateCcw, CheckCircle2 } from 'lucide-react';
import { api } from '../api/client';
import { useDataCacheStore } from '../store/dataCacheStore';

interface MockTest {
  id: string;
  title: string;
  description: string | null;
  totalQuestions: number;
  listeningDurationM: number;
  readingDurationM: number;
  source: string;
  license: string;
  sections: Array<{
    id: string;
    sectionType: string;
    part: number;
    title: string;
    _count: { questions: number };
  }>;
  testAttempts: Array<{
    id: string;
    status: string;
    estimatedTotalScore: number;
    completedAt: string | null;
  }>;
}

export const MockTestsPage: React.FC = () => {
  const { getEntry, setEntry, isFresh } = useDataCacheStore();
  const cached = getEntry<MockTest[]>('tests');
  const [tests, setTests] = useState<MockTest[]>(cached || []);
  const [loading, setLoading] = useState(!cached);
  const navigate = useNavigate();

  useEffect(() => {
    if (isFresh('tests', 60_000)) return;
    api
      .get('/tests')
      .then((res) => {
        const list = res.data.data || [];
        setTests(list);
        setEntry('tests', list);
      })
      .finally(() => setLoading(false));
  }, []);

  if (loading) {
    return <div className="h-40 animate-pulse rounded-2xl bg-slate-200" />;
  }

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-bold text-slate-900">Full-Length Mock Examinations</h1>
        <p className="text-sm text-slate-500">
          Simulate the 200-question TOEIC Listening (45 min) & Reading (75 min) exam with automatic grading and estimated scaled scores.
        </p>
      </div>

      <div className="grid grid-cols-1 gap-6">
        {tests.map((test) => {
          const latestAttempt = test.testAttempts[0];
          const inProgress = latestAttempt?.status === 'IN_PROGRESS';

          return (
            <div
              key={test.id}
              className="rounded-2xl border border-slate-200 bg-white p-6 shadow-sm space-y-4"
            >
              <div className="flex flex-wrap items-start justify-between gap-4">
                <div>
                  <span className="inline-block rounded-lg bg-blue-50 px-2.5 py-1 text-xs font-semibold text-blue-700 mb-2">
                    {test.source} · {test.license}
                  </span>
                  <h2 className="text-lg font-bold text-slate-900">{test.title}</h2>
                  <p className="text-sm text-slate-600 mt-1">{test.description}</p>
                </div>

                <div className="flex flex-wrap gap-2">
                  {inProgress && (
                    <button
                      onClick={() => navigate(`/mock-tests/exam/${test.id}`)}
                      className="inline-flex items-center gap-2 rounded-xl bg-amber-500 px-4 py-2.5 text-sm font-semibold text-white hover:bg-amber-600"
                    >
                      <RotateCcw className="h-4 w-4" />
                      Resume Exam
                    </button>
                  )}
                  <button
                    onClick={() =>
                      navigate(`/mock-tests/exam/${test.id}${inProgress ? '?new=true' : ''}`)
                    }
                    className="inline-flex items-center gap-2 rounded-xl bg-blue-600 px-5 py-2.5 text-sm font-semibold text-white hover:bg-blue-700"
                  >
                    <Play className="h-4 w-4" />
                    {inProgress ? 'Start New Attempt' : 'Start Mock Test'}
                  </button>
                </div>
              </div>

              <div className="flex flex-wrap gap-4 text-xs text-slate-600">
                <span className="inline-flex items-center gap-1.5">
                  <FileText className="h-4 w-4 text-blue-600" />
                  {test.totalQuestions} Questions
                </span>
                <span className="inline-flex items-center gap-1.5">
                  <Clock className="h-4 w-4 text-blue-600" />
                  Listening {test.listeningDurationM}m + Reading {test.readingDurationM}m (Total{' '}
                  {test.listeningDurationM + test.readingDurationM}m)
                </span>
                {latestAttempt?.status === 'COMPLETED' && (
                  <button
                    onClick={() => navigate(`/mock-tests/result/${latestAttempt.id}`)}
                    className="inline-flex items-center gap-1.5 font-semibold text-emerald-700 hover:underline"
                  >
                    <CheckCircle2 className="h-4 w-4" />
                    Last Estimated Score: {latestAttempt.estimatedTotalScore} / 990 (View Review)
                  </button>
                )}
              </div>

              <div className="grid grid-cols-2 gap-2 sm:grid-cols-4 lg:grid-cols-7 pt-2">
                {test.sections.map((sec) => (
                  <div
                    key={sec.id}
                    className="rounded-xl border border-slate-100 bg-slate-50 px-3 py-2 text-center"
                  >
                    <p className="text-xs font-semibold text-slate-800">Part {sec.part}</p>
                    <p className="text-[11px] text-slate-500">
                      {sec._count.questions} Qs · {sec.sectionType === 'LISTENING' ? 'L' : 'R'}
                    </p>
                  </div>
                ))}
              </div>
            </div>
          );
        })}
      </div>
    </div>
  );
};
