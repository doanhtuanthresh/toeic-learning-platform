import React, { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import {
  ResponsiveContainer,
  LineChart,
  Line,
  XAxis,
  YAxis,
  Tooltip,
  CartesianGrid,
  BarChart,
  Bar,
} from 'recharts';
import {
  CheckCircle2,
  Flame,
  Clock,
  Target,
  BookOpen,
  ArrowRight,
  Layers,
  Award,
} from 'lucide-react';
import { api } from '../api/client';
import { useDataCacheStore } from '../store/dataCacheStore';
import { useAuthStore } from '../store/authStore';

interface DashboardData {
  summary: {
    totalQuestionsCompleted: number;
    overallAccuracy: number;
    learningStreak: number;
    totalStudyTimeSec: number;
    estimatedToeicScore: number | null;
    estimatedListeningScore: number | null;
    estimatedReadingScore: number | null;
    listeningAccuracy: number;
    readingAccuracy: number;
    listeningCompleted: number;
    readingCompleted: number;
    vocabularyLearned: number;
    vocabularyLearning: number;
    vocabularyDue: number;
    completedMockTests: number;
  };
  partPerformance: Array<{
    part: number;
    label: string;
    section: string;
    total: number;
    correct: number;
    accuracy: number;
    avgTimeSec: number;
  }>;
  scoreProgression: Array<{
    attemptId: string;
    date: string;
    title: string;
    estimatedTotalScore: number;
    estimatedListeningScore: number;
    estimatedReadingScore: number;
  }>;
  recentMockTests: Array<{
    id: string;
    title: string;
    completedAt: string;
    estimatedTotalScore: number;
    estimatedListeningScore: number;
    estimatedReadingScore: number;
    correctCount: number;
    totalQuestions: number;
  }>;
  weakestCategories: Array<{ name: string; accuracy: number; total: number }>;
  strongestCategories: Array<{ name: string; accuracy: number; total: number }>;
  recommendations: Array<{
    type: string;
    title: string;
    description: string;
    actionPath: string;
  }>;
}

function formatDuration(seconds: number): string {
  const mins = Math.floor(seconds / 60);
  if (mins < 60) return `${mins}m`;
  const hrs = Math.floor(mins / 60);
  const rem = mins % 60;
  return `${hrs}h ${rem}m`;
}

export const DashboardPage: React.FC = () => {
  const { getEntry, setEntry, isFresh } = useDataCacheStore();
  const user = useAuthStore((s) => s.user);
  const cached = getEntry<DashboardData>('dashboard');
  const [data, setData] = useState<DashboardData | null>(cached);
  const [loading, setLoading] = useState(!cached);
  const [error, setError] = useState('');

  useEffect(() => {
    if (isFresh('dashboard', 60_000)) return;
    api
      .get('/analytics/dashboard')
      .then((res) => {
        setData(res.data.data);
        setEntry('dashboard', res.data.data);
      })
      .catch((err) => {
        if (!cached) {
          setError(err.response?.data?.error?.message || 'Failed to load dashboard');
        }
      })
      .finally(() => setLoading(false));
  }, []);

  if (loading) {
    return (
      <div className="space-y-4">
        <div className="h-8 w-48 animate-pulse rounded-lg bg-slate-200" />
        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4">
          {[1, 2, 3, 4].map((i) => (
            <div key={i} className="h-28 animate-pulse rounded-2xl bg-slate-200" />
          ))}
        </div>
      </div>
    );
  }

  if (error || !data) {
    return (
      <div className="rounded-2xl border border-red-200 bg-red-50 p-6 text-sm text-red-700">
        {error || 'Unable to load dashboard data.'}
      </div>
    );
  }

  const { summary } = data;
  const targetScore = user?.targetScore ?? 750;
  const scorePct =
    summary.estimatedToeicScore !== null
      ? Math.min(100, Math.round((summary.estimatedToeicScore / targetScore) * 100))
      : 0;
  const lrComparisonData = [
    { name: 'Listening (Parts 1–4)', accuracy: summary.listeningAccuracy, count: summary.listeningCompleted },
    { name: 'Reading (Parts 5–7)', accuracy: summary.readingAccuracy, count: summary.readingCompleted },
  ];

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold text-slate-900 tracking-tight">Learning Dashboard</h1>
          <p className="text-sm text-slate-600 mt-0.5">
            Live progress across practice drills, mock exams, and spaced-repetition flashcards.
          </p>
        </div>
        <div className="flex gap-2">
          <Link
            to="/practice"
            className="inline-flex items-center gap-2 rounded-xl bg-blue-600 px-4 py-2.5 text-sm font-semibold text-white hover:bg-blue-700 transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-blue-600 focus-visible:ring-offset-2"
          >
            <BookOpen className="h-4 w-4" aria-hidden="true" />
            Practice Now
          </Link>
        </div>
      </div>

      {/* KPI Grid */}
      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-5 tabular-nums">
        <div className="rounded-2xl border border-slate-200 bg-white p-5">
          <div className="flex items-center justify-between text-slate-500 text-xs font-medium">
            <span>Estimated TOEIC</span>
            <Award className="h-4 w-4 text-blue-600" aria-hidden="true" />
          </div>
          <p className="mt-2 text-2xl font-bold text-slate-900">
            {summary.estimatedToeicScore !== null ? `${summary.estimatedToeicScore} / 990` : '—'}
          </p>
          {summary.estimatedToeicScore !== null ? (
            <div className="mt-2 space-y-1">
              <div className="h-1.5 w-full rounded-full bg-slate-100 overflow-hidden">
                <div
                  className="h-full rounded-full bg-blue-600 transition-all"
                  style={{ width: `${scorePct}%` }}
                />
              </div>
              <p className="text-xs text-slate-500">
                L: {summary.estimatedListeningScore} · R: {summary.estimatedReadingScore} · Goal: {targetScore}
              </p>
            </div>
          ) : (
            <p className="mt-1 text-xs text-slate-500">Goal: {targetScore} · Take a mock test</p>
          )}
        </div>

        <div className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm">
          <div className="flex items-center justify-between text-slate-500 text-xs font-medium">
            <span>Questions Completed</span>
            <CheckCircle2 className="h-4 w-4 text-emerald-600" />
          </div>
          <p className="mt-2 text-2xl font-bold text-slate-900">
            {summary.totalQuestionsCompleted}
          </p>
          <p className="mt-1 text-xs text-slate-500">
            Overall accuracy: {summary.overallAccuracy}%
          </p>
        </div>

        <div className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm">
          <div className="flex items-center justify-between text-slate-500 text-xs font-medium">
            <span>Learning Streak</span>
            <Flame className="h-4 w-4 text-amber-500" />
          </div>
          <p className="mt-2 text-2xl font-bold text-slate-900">
            {summary.learningStreak} {summary.learningStreak === 1 ? 'day' : 'days'}
          </p>
          <p className="mt-1 text-xs text-slate-500">Keep daily momentum</p>
        </div>

        <div className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm">
          <div className="flex items-center justify-between text-slate-500 text-xs font-medium">
            <span>Total Study Time</span>
            <Clock className="h-4 w-4 text-indigo-600" />
          </div>
          <p className="mt-2 text-2xl font-bold text-slate-900">
            {formatDuration(summary.totalStudyTimeSec)}
          </p>
          <p className="mt-1 text-xs text-slate-500">
            {summary.completedMockTests} mock tests completed
          </p>
        </div>

        <div className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm">
          <div className="flex items-center justify-between text-slate-500 text-xs font-medium">
            <span>Vocabulary Learned</span>
            <Layers className="h-4 w-4 text-blue-600" />
          </div>
          <p className="mt-2 text-2xl font-bold text-slate-900">
            {summary.vocabularyLearned}
          </p>
          <p className="mt-1 text-xs text-slate-500">
            {summary.vocabularyDue} due for review
          </p>
        </div>
      </div>

      {/* Charts Row 1 */}
      <div className="grid grid-cols-1 gap-6 lg:grid-cols-2">
        <div className="rounded-2xl border border-slate-200 bg-white p-6 shadow-sm">
          <h2 className="text-base font-semibold text-slate-900 mb-1">
            Score Progression Over Time
          </h2>
          <p className="text-xs text-slate-500 mb-4">
            Estimated total TOEIC scores across completed mock examinations
          </p>
          {data.scoreProgression.length === 0 ? (
            <div className="flex h-56 items-center justify-center rounded-xl bg-slate-50 text-sm text-slate-500">
              No mock test results yet. Take a mock test to track your score progression.
            </div>
          ) : (
            <div className="h-56">
              <ResponsiveContainer width="100%" height="100%">
                <LineChart data={data.scoreProgression}>
                  <CartesianGrid strokeDasharray="3 3" stroke="#e2e8f0" />
                  <XAxis dataKey="date" tick={{ fontSize: 12 }} />
                  <YAxis domain={[0, 990]} tick={{ fontSize: 12 }} />
                  <Tooltip />
                  <Line
                    type="monotone"
                    dataKey="estimatedTotalScore"
                    name="Total (Est.)"
                    stroke="#2563eb"
                    strokeWidth={2.5}
                    dot={{ r: 4 }}
                    isAnimationActive={false}
                  />
                </LineChart>
              </ResponsiveContainer>
            </div>
          )}
        </div>

        <div className="rounded-2xl border border-slate-200 bg-white p-6 shadow-sm">
          <h2 className="text-base font-semibold text-slate-900 mb-1">
            Accuracy by TOEIC Part (Parts 1–7)
          </h2>
          <p className="text-xs text-slate-500 mb-4">
            Percentage of correct answers per part
          </p>
          <div className="h-56">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart data={data.partPerformance}>
                <CartesianGrid strokeDasharray="3 3" stroke="#e2e8f0" />
                <XAxis dataKey="label" tick={{ fontSize: 12 }} />
                <YAxis domain={[0, 100]} tick={{ fontSize: 12 }} />
                <Tooltip />
                <Bar dataKey="accuracy" name="Accuracy (%)" fill="#2563eb" radius={[6, 6, 0, 0]} isAnimationActive={false} />
              </BarChart>
            </ResponsiveContainer>
          </div>
        </div>
      </div>

      {/* Charts Row 2: Listening vs Reading + Weakest/Strongest */}
      <div className="grid grid-cols-1 gap-6 lg:grid-cols-3">
        <div className="rounded-2xl border border-slate-200 bg-white p-6 shadow-sm">
          <h2 className="text-base font-semibold text-slate-900 mb-1">
            Listening vs. Reading
          </h2>
          <p className="text-xs text-slate-500 mb-4">Accuracy comparison</p>
          <div className="h-48">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart data={lrComparisonData} layout="vertical">
                <CartesianGrid strokeDasharray="3 3" stroke="#e2e8f0" />
                <XAxis type="number" domain={[0, 100]} tick={{ fontSize: 12 }} />
                <YAxis type="category" dataKey="name" width={130} tick={{ fontSize: 11 }} />
                <Tooltip />
                <Bar dataKey="accuracy" name="Accuracy (%)" fill="#3b82f6" radius={[0, 6, 6, 0]} isAnimationActive={false} />
              </BarChart>
            </ResponsiveContainer>
          </div>
        </div>

        <div className="rounded-2xl border border-slate-200 bg-white p-6 shadow-sm">
          <h2 className="text-base font-semibold text-slate-900 mb-3">
            Weakest Categories
          </h2>
          {data.weakestCategories.length === 0 ? (
            <p className="text-sm text-slate-500">Answer more questions to identify weak spots.</p>
          ) : (
            <ul className="space-y-2.5">
              {data.weakestCategories.map((c) => (
                <li key={c.name} className="flex items-center justify-between text-sm">
                  <span className="font-medium text-slate-700">{c.name}</span>
                  <span className="rounded-full bg-red-50 px-2.5 py-0.5 text-xs font-semibold text-red-700">
                    {c.accuracy}% ({c.total}q)
                  </span>
                </li>
              ))}
            </ul>
          )}
        </div>

        <div className="rounded-2xl border border-slate-200 bg-white p-6 shadow-sm">
          <h2 className="text-base font-semibold text-slate-900 mb-3">
            Strongest Categories
          </h2>
          {data.strongestCategories.length === 0 ? (
            <p className="text-sm text-slate-500">Answer more questions to see your strengths.</p>
          ) : (
            <ul className="space-y-2.5">
              {data.strongestCategories.map((c) => (
                <li key={c.name} className="flex items-center justify-between text-sm">
                  <span className="font-medium text-slate-700">{c.name}</span>
                  <span className="rounded-full bg-emerald-50 px-2.5 py-0.5 text-xs font-semibold text-emerald-700">
                    {c.accuracy}% ({c.total}q)
                  </span>
                </li>
              ))}
            </ul>
          )}
        </div>
      </div>

      {/* Recommendations & Recent Mock Tests */}
      <div className="grid grid-cols-1 gap-6 lg:grid-cols-2">
        <div className="rounded-2xl border border-slate-200 bg-white p-6 shadow-sm">
          <div className="flex items-center gap-2 mb-4">
            <Target className="h-5 w-5 text-blue-600" />
            <h2 className="text-base font-semibold text-slate-900">
              Recommended Next Activities
            </h2>
          </div>
          <div className="space-y-3">
            {data.recommendations.map((rec, i) => (
              <Link
                key={i}
                to={rec.actionPath}
                className="flex items-center justify-between rounded-xl border border-slate-200 p-4 hover:border-blue-300 hover:bg-blue-50/40 transition"
              >
                <div>
                  <h3 className="text-sm font-semibold text-slate-900">{rec.title}</h3>
                  <p className="text-xs text-slate-500 mt-0.5">{rec.description}</p>
                </div>
                <ArrowRight className="h-4 w-4 text-blue-600 shrink-0 ml-3" />
              </Link>
            ))}
          </div>
        </div>

        <div className="rounded-2xl border border-slate-200 bg-white p-6 shadow-sm">
          <h2 className="text-base font-semibold text-slate-900 mb-4">
            Recent Mock Test Results
          </h2>
          {data.recentMockTests.length === 0 ? (
            <div className="rounded-xl bg-slate-50 p-6 text-center text-sm text-slate-500">
              No mock tests completed yet.{' '}
              <Link to="/mock-tests" className="font-semibold text-blue-600 hover:underline">
                Start a mock test
              </Link>
            </div>
          ) : (
            <div className="space-y-3">
              {data.recentMockTests.map((t) => (
                <Link
                  key={t.id}
                  to={`/mock-tests/result/${t.id}`}
                  className="flex items-center justify-between rounded-xl border border-slate-200 p-4 hover:bg-slate-50 transition"
                >
                  <div>
                    <p className="text-sm font-semibold text-slate-900">{t.title}</p>
                    <p className="text-xs text-slate-500">
                      {t.correctCount}/{t.totalQuestions} correct · L {t.estimatedListeningScore} / R{' '}
                      {t.estimatedReadingScore}
                    </p>
                  </div>
                  <span className="rounded-xl bg-blue-50 px-3 py-1.5 text-sm font-bold text-blue-700">
                    {t.estimatedTotalScore}
                  </span>
                </Link>
              ))}
            </div>
          )}
        </div>
      </div>
    </div>
  );
};
