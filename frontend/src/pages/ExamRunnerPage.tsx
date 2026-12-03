import React, { useEffect, useMemo, useRef, useState } from 'react';
import { useNavigate, useParams, useSearchParams } from 'react-router-dom';
import { Clock, Flag, CheckSquare, AlertCircle } from 'lucide-react';
import { api } from '../api/client';
import { AudioPlayer } from '../components/AudioPlayer';
import { useDataCacheStore } from '../store/dataCacheStore';

interface ExamQuestion {
  id: string;
  part: number;
  questionNumber: number;
  prompt: string;
  transcript?: string | null;
  questionGroupId?: string | null;
  audioAsset?: { url: string } | null;
  imageAsset?: { url: string; altText?: string | null } | null;
  options: Array<{ id: string; label: string; content: string }>;
}

interface QuestionGroup {
  id: string;
  part: number;
  title?: string | null;
  passageText?: string | null;
  passageType?: string | null;
  transcript?: string | null;
  audioAsset?: { url: string } | null;
  imageAsset?: { url: string; altText?: string | null } | null;
}

function formatClock(sec: number): string {
  const m = Math.floor(sec / 60);
  const s = sec % 60;
  return `${String(m).padStart(2, '0')}:${String(s).padStart(2, '0')}`;
}

export const ExamRunnerPage: React.FC = () => {
  const { testId } = useParams<{ testId: string }>();
  const [searchParams] = useSearchParams();
  const forceNew = searchParams.get('new') === 'true';
  const navigate = useNavigate();

  const [attemptId, setAttemptId] = useState<string | null>(null);
  const [testTitle, setTestTitle] = useState('');
  const [questions, setQuestions] = useState<ExamQuestion[]>([]);
  const [groupMap, setGroupMap] = useState<Record<string, QuestionGroup>>({});
  const [answers, setAnswers] = useState<Record<string, string>>({});
  const [marked, setMarked] = useState<Record<string, boolean>>({});
  const [currentIdx, setCurrentIdx] = useState(0);
  const [listeningSec, setListeningSec] = useState(2700);
  const [readingSec, setReadingSec] = useState(4500);
  const [elapsedSec, setElapsedSec] = useState(0);
  const [showConfirm, setShowConfirm] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [loading, setLoading] = useState(true);

  const submittedRef = useRef(false);

  useEffect(() => {
    if (!testId) return;
    api
      .post(`/tests/${testId}/start`, { forceNew })
      .then((res) => {
        const { attempt, test } = res.data.data;
        setAttemptId(attempt.id);
        setTestTitle(test.title);
        setListeningSec(attempt.listeningTimeLeftSec);
        setReadingSec(attempt.readingTimeLeftSec);
        setElapsedSec(attempt.totalTimeSpentSec || 0);
        setCurrentIdx(attempt.currentQuestionIndex || 0);

        const gMap: Record<string, QuestionGroup> = {};
        const allQ: ExamQuestion[] = [];
        for (const sec of test.sections) {
          for (const g of sec.questionGroups || []) {
            gMap[g.id] = g;
          }
          for (const q of sec.questions || []) {
            allQ.push(q);
          }
        }
        setGroupMap(gMap);
        setQuestions(allQ);

        const ansMap: Record<string, string> = {};
        const markMap: Record<string, boolean> = {};
        for (const ua of attempt.userAnswers || []) {
          if (ua.selectedOption) ansMap[ua.questionId] = ua.selectedOption;
          if (ua.isMarkedForReview) markMap[ua.questionId] = true;
        }
        if (Array.isArray(attempt.markedQuestionIds)) {
          for (const id of attempt.markedQuestionIds) markMap[id] = true;
        }
        setAnswers(ansMap);
        setMarked(markMap);
      })
      .finally(() => setLoading(false));
  }, [testId, forceNew]);

  const currentQ = questions[currentIdx];
  const isListeningPhase = currentQ ? currentQ.part <= 4 : true;

  // Warn before closing tab during active exam
  useEffect(() => {
    const handler = (e: BeforeUnloadEvent) => {
      if (!submittedRef.current && attemptId) {
        e.preventDefault();
        e.returnValue = '';
      }
    };
    window.addEventListener('beforeunload', handler);
    return () => window.removeEventListener('beforeunload', handler);
  }, [attemptId]);

  // Countdown timer
  useEffect(() => {
    if (loading || !attemptId) return;
    const timer = setInterval(() => {
      setElapsedSec((e) => e + 1);
      if (isListeningPhase) {
        setListeningSec((s) => Math.max(0, s - 1));
      } else {
        setReadingSec((s) => {
          if (s <= 1 && !submittedRef.current) {
            submittedRef.current = true;
            handleSubmitExam();
            return 0;
          }
          return Math.max(0, s - 1);
        });
      }
    }, 1000);
    return () => clearInterval(timer);
  }, [loading, attemptId, isListeningPhase]);

  // Periodic autosave every 15 seconds
  useEffect(() => {
    if (!attemptId || loading) return;
    const interval = setInterval(() => {
      saveProgress();
    }, 15000);
    return () => clearInterval(interval);
  }, [attemptId, loading, answers, marked, currentIdx, listeningSec, readingSec]);

  const saveProgress = async (overrideAnswers?: Record<string, string>) => {
    if (!attemptId) return;
    const activeAnswers = overrideAnswers || answers;
    const payloadAnswers = Object.entries(activeAnswers).map(([questionId, selectedOption]) => ({
      questionId,
      selectedOption,
      timeSpentSec: 0,
      isMarkedForReview: Boolean(marked[questionId]),
    }));

    await api.put(`/attempts/${attemptId}/progress`, {
      currentQuestionIndex: currentIdx,
      listeningTimeLeftSec: listeningSec,
      readingTimeLeftSec: readingSec,
      totalTimeSpentSec: elapsedSec,
      markedQuestionIds: Object.keys(marked).filter((k) => marked[k]),
      answers: payloadAnswers,
    });
  };

  const handleSelectAnswer = (questionId: string, label: string) => {
    const next = { ...answers, [questionId]: label };
    setAnswers(next);
    saveProgress(next);
  };

  const handleToggleMark = (questionId: string) => {
    setMarked((prev) => ({ ...prev, [questionId]: !prev[questionId] }));
  };

  const handleSubmitExam = async () => {
    if (!attemptId || submitting) return;
    setSubmitting(true);
    try {
      const payloadAnswers = questions.map((q) => ({
        questionId: q.id,
        selectedOption: (answers[q.id] as 'A' | 'B' | 'C' | 'D') ?? null,
        timeSpentSec: 0,
        isMarkedForReview: Boolean(marked[q.id]),
      }));
      await api.post(`/attempts/${attemptId}/submit`, {
        totalTimeSpentSec: elapsedSec,
        answers: payloadAnswers,
      });
      useDataCacheStore.getState().invalidate(['dashboard', 'tests', 'mistakes', 'history']);
      navigate(`/mock-tests/result/${attemptId}`);
    } finally {
      setSubmitting(false);
    }
  };

  const unansweredCount = useMemo(
    () => questions.filter((q) => !answers[q.id]).length,
    [questions, answers]
  );

  if (loading || !currentQ) {
    return <div className="h-64 animate-pulse rounded-2xl bg-slate-200" />;
  }

  const group = currentQ.questionGroupId ? groupMap[currentQ.questionGroupId] : undefined;
  const imgUrl = currentQ.imageAsset?.url || group?.imageAsset?.url;
  const audioUrl = currentQ.audioAsset?.url || group?.audioAsset?.url;

  return (
    <div className="space-y-4">
      {/* Exam Header */}
      <div className="sticky top-0 z-20 flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-slate-200 bg-white px-5 py-3 shadow-sm">
        <div>
          <p className="text-xs font-semibold uppercase tracking-wide text-blue-600">
            {currentQ.part <= 4 ? 'Listening Section' : 'Reading Section'} · Part {currentQ.part}
          </p>
          <h1 className="text-sm font-bold text-slate-900">{testTitle}</h1>
        </div>

        <div className="flex items-center gap-4">
          <div className="flex items-center gap-1.5 rounded-xl bg-slate-100 px-3 py-1.5 text-sm font-mono font-semibold tabular-nums text-slate-800">
            <Clock className="h-4 w-4 text-blue-600" />
            <span>
              {isListeningPhase
                ? `L ${formatClock(listeningSec)}`
                : `R ${formatClock(readingSec)}`}
            </span>
          </div>

          <button
            type="button"
            onClick={() => setShowConfirm(true)}
            className="inline-flex items-center gap-1.5 rounded-xl bg-blue-600 px-4 py-2 text-sm font-semibold text-white hover:bg-blue-700"
          >
            <CheckSquare className="h-4 w-4" />
            Submit Exam
          </button>
        </div>
      </div>

      <div className="grid grid-cols-1 gap-6 lg:grid-cols-4">
        {/* Question Canvas */}
        <div className="lg:col-span-3 rounded-2xl border border-slate-200 bg-white p-6 shadow-sm space-y-5">
          <div className="flex items-center justify-between">
            <span className="text-sm font-bold text-slate-900">
              Question {currentQ.questionNumber} of {questions.length}
            </span>
            <button
              type="button"
              onClick={() => handleToggleMark(currentQ.id)}
              className={`inline-flex items-center gap-1.5 rounded-lg border px-3 py-1.5 text-xs font-medium transition ${
                marked[currentQ.id]
                  ? 'border-amber-400 bg-amber-50 text-amber-800'
                  : 'border-slate-200 text-slate-600 hover:bg-slate-50'
              }`}
            >
              <Flag className="h-3.5 w-3.5" />
              {marked[currentQ.id] ? 'Marked for Review' : 'Mark for Review'}
            </button>
          </div>

          {imgUrl && (
            <div className="max-w-lg overflow-hidden rounded-xl border border-slate-200">
              <img src={imgUrl} alt="TOEIC Photograph" width={640} height={400} className="w-full h-auto" />
            </div>
          )}

          {currentQ.part <= 4 && (
            <AudioPlayer
              audioUrl={audioUrl}
              speechText={
                currentQ.transcript ||
                group?.transcript ||
                `Question ${currentQ.questionNumber}. Listen carefully and select the best answer.`
              }
              label={`Listening Track — Question ${currentQ.questionNumber}`}
              lockReplay
            />
          )}

          {group?.passageText ? (
            <div className="grid grid-cols-1 gap-6 lg:grid-cols-2 items-start">
              <div className="rounded-xl border border-slate-200 bg-slate-50 p-5 text-sm leading-relaxed text-slate-800 whitespace-pre-line lg:max-h-[520px] lg:overflow-y-auto">
                {group.title && (
                  <p className="font-bold text-slate-900 mb-3 pb-2 border-b border-slate-200">
                    {group.title}
                  </p>
                )}
                {group.passageText}
              </div>

              <div className="space-y-4">
                <p className="text-base font-semibold text-slate-900">{currentQ.prompt}</p>
                <div className="space-y-2.5">
                  {currentQ.options.map((opt) => {
                    const selected = answers[currentQ.id] === opt.label;
                    return (
                      <button
                        key={opt.id}
                        type="button"
                        onClick={() => handleSelectAnswer(currentQ.id, opt.label)}
                        className={`flex w-full items-center gap-3 rounded-xl border px-4 py-3 text-left text-sm transition-colors ${
                          selected
                            ? 'border-blue-600 bg-blue-50 text-blue-900 font-medium'
                            : 'border-slate-200 bg-white hover:border-blue-300 text-slate-800'
                        }`}
                      >
                        <span
                          className={`flex h-7 w-7 shrink-0 items-center justify-center rounded-full border text-xs font-bold ${
                            selected
                              ? 'border-blue-600 bg-blue-600 text-white'
                              : 'border-slate-300 text-slate-600'
                          }`}
                        >
                          {opt.label}
                        </span>
                        <span>{opt.content}</span>
                      </button>
                    );
                  })}
                </div>
              </div>
            </div>
          ) : (
            <>
              <p className="text-base font-semibold text-slate-900">{currentQ.prompt}</p>

              <div className="space-y-2.5">
                {currentQ.options.map((opt) => {
                  const selected = answers[currentQ.id] === opt.label;
                  return (
                    <button
                      key={opt.id}
                      type="button"
                      onClick={() => handleSelectAnswer(currentQ.id, opt.label)}
                      className={`flex w-full items-center gap-3 rounded-xl border px-4 py-3 text-left text-sm transition-colors ${
                        selected
                          ? 'border-blue-600 bg-blue-50 text-blue-900 font-medium'
                          : 'border-slate-200 bg-white hover:border-blue-300 text-slate-800'
                      }`}
                    >
                      <span
                        className={`flex h-7 w-7 shrink-0 items-center justify-center rounded-full border text-xs font-bold ${
                          selected
                            ? 'border-blue-600 bg-blue-600 text-white'
                            : 'border-slate-300 text-slate-600'
                        }`}
                      >
                        {opt.label}
                      </span>
                      <span>{opt.content}</span>
                    </button>
                  );
                })}
              </div>
            </>
          )}

          <div className="flex items-center justify-between pt-3">
            <button
              type="button"
              disabled={currentIdx === 0}
              onClick={() => setCurrentIdx((i) => i - 1)}
              className="rounded-xl border border-slate-300 px-4 py-2 text-sm font-medium text-slate-700 hover:bg-slate-50 disabled:opacity-40"
            >
              Previous
            </button>
            <button
              type="button"
              disabled={currentIdx === questions.length - 1}
              onClick={() => setCurrentIdx((i) => i + 1)}
              className="rounded-xl bg-blue-600 px-5 py-2 text-sm font-semibold text-white hover:bg-blue-700 disabled:opacity-40"
            >
              Next
            </button>
          </div>
        </div>

        {/* Question Navigator */}
        <div className="rounded-2xl border border-slate-200 bg-white p-4 shadow-sm h-fit">
          <h2 className="text-xs font-bold uppercase tracking-wide text-slate-500 mb-3">
            Navigator ({questions.length - unansweredCount}/{questions.length} answered)
          </h2>
          <div className="grid grid-cols-5 gap-1.5 max-h-[420px] overflow-y-auto pr-1">
            {questions.map((q, idx) => {
              const isCurrent = idx === currentIdx;
              const isAnswered = Boolean(answers[q.id]);
              const isMarked = Boolean(marked[q.id]);

              let cls = 'bg-slate-100 text-slate-700 border-slate-200';
              if (isMarked) cls = 'bg-amber-100 text-amber-800 border-amber-400';
              else if (isAnswered) cls = 'bg-blue-600 text-white border-blue-600';
              if (isCurrent) cls += ' ring-2 ring-blue-400 ring-offset-1';

              return (
                <button
                  key={q.id}
                  type="button"
                  onClick={() => setCurrentIdx(idx)}
                  className={`h-8 rounded-lg border text-xs font-semibold transition ${cls}`}
                >
                  {q.questionNumber}
                </button>
              );
            })}
          </div>
        </div>
      </div>

      {/* Confirm Submit Modal */}
      {showConfirm && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/50 px-4 overscroll-contain">
          <div className="w-full max-w-md rounded-2xl bg-white p-6 shadow-xl space-y-4">
            <div className="flex items-center gap-2 text-slate-900">
              <AlertCircle className="h-5 w-5 text-blue-600" />
              <h3 className="text-lg font-bold">Submit Mock Examination?</h3>
            </div>
            <p className="text-sm text-slate-600">
              You have <strong>{unansweredCount}</strong> unanswered question(s) out of{' '}
              <strong>{questions.length}</strong>. Once submitted, your answers will be graded and you can review all explanations.
            </p>
            <div className="flex justify-end gap-3 pt-2">
              <button
                type="button"
                onClick={() => setShowConfirm(false)}
                className="rounded-xl border border-slate-300 px-4 py-2 text-sm font-medium text-slate-700 hover:bg-slate-50"
              >
                Continue Exam
              </button>
              <button
                type="button"
                disabled={submitting}
                onClick={handleSubmitExam}
                className="rounded-xl bg-blue-600 px-5 py-2 text-sm font-semibold text-white hover:bg-blue-700 disabled:opacity-60"
              >
                {submitting ? 'Grading...' : 'Confirm & Submit'}
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
