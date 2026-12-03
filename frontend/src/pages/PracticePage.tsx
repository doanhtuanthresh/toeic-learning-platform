import React, { useEffect, useMemo, useState } from 'react';
import { useSearchParams } from 'react-router-dom';
import {
  Bookmark,
  CheckCircle2,
  XCircle,
  Play,
  RotateCcw,
  Sparkles,
} from 'lucide-react';
import { api } from '../api/client';
import { AudioPlayer } from '../components/AudioPlayer';
import { useDataCacheStore } from '../store/dataCacheStore';

interface QuestionItem {
  id: string;
  part: number;
  questionNumber: number;
  questionType: string;
  difficulty: string;
  topic: string;
  prompt: string;
  transcript?: string | null;
  audioAsset?: { url: string } | null;
  imageAsset?: { url: string; altText?: string | null } | null;
  questionGroup?: {
    id: string;
    title?: string | null;
    passageText?: string | null;
    passageType?: string | null;
    transcript?: string | null;
    audioAsset?: { url: string } | null;
    imageAsset?: { url: string; altText?: string | null } | null;
  } | null;
  options: Array<{ id: string; label: string; content: string }>;
}

interface FeedbackResult {
  questionId: string;
  selectedOption: string;
  correctOption: string;
  isCorrect: boolean;
  transcript: string | null;
  explanation?: {
    summary: string;
    distractorAnalysis: Record<string, string>;
    grammarNote?: string | null;
    vocabularyNote?: string | null;
    viSummary?: string | null;
  } | null;
}

interface PracticeUnit {
  key: string;
  part: number;
  group: QuestionItem['questionGroup'];
  questions: QuestionItem[];
}

const PART_INFO = [
  { part: 1, name: 'Part 1: Photographs' },
  { part: 2, name: 'Part 2: Question-Response' },
  { part: 3, name: 'Part 3: Conversations' },
  { part: 4, name: 'Part 4: Talks' },
  { part: 5, name: 'Part 5: Incomplete Sentences' },
  { part: 6, name: 'Part 6: Text Completion' },
  { part: 7, name: 'Part 7: Reading Comprehension' },
];

export const PracticePage: React.FC = () => {
  const [searchParams] = useSearchParams();
  const initialPart = Number(searchParams.get('part') || 5);

  const { getEntry, setEntry, isFresh, invalidate } = useDataCacheStore();
  const cachedTopics = getEntry<string[]>('practiceTopics');
  const [part, setPart] = useState<number>(initialPart >= 1 && initialPart <= 7 ? initialPart : 5);
  const [difficulty, setDifficulty] = useState<string>('ALL');
  const [topic, setTopic] = useState<string>('ALL');
  const [topics, setTopics] = useState<string[]>(cachedTopics || []);
  const [limit, setLimit] = useState<number>(10);
  const [random, setRandom] = useState<boolean>(true);

  const [sessionId, setSessionId] = useState<string | null>(null);
  const [questions, setQuestions] = useState<QuestionItem[]>([]);
  const [unitIndex, setUnitIndex] = useState(0);
  const [feedbackMap, setFeedbackMap] = useState<Record<string, FeedbackResult>>({});
  const [pendingOption, setPendingOption] = useState<{ questionId: string; label: string } | null>(null);
  const [savedIds, setSavedIds] = useState<Record<string, boolean>>({});
  const [loading, setLoading] = useState(false);
  const [sessionStartedAt, setSessionStartedAt] = useState<number>(0);
  const [questionStartedAt, setQuestionStartedAt] = useState<number>(0);
  const [completedSummary, setCompletedSummary] = useState<{
    correct: number;
    total: number;
    timeSec: number;
  } | null>(null);

  useEffect(() => {
    if (isFresh('practiceTopics', 120_000)) return;
    api.get('/questions/topics').then((res) => {
      const list = res.data.data || [];
      setTopics(list);
      setEntry('practiceTopics', list);
    });
  }, []);

  const units = useMemo<PracticeUnit[]>(() => {
    const map = new Map<string, PracticeUnit>();
    for (const q of questions) {
      const key = q.questionGroup?.id || q.id;
      const existing = map.get(key);
      if (existing) {
        existing.questions.push(q);
      } else {
        map.set(key, {
          key,
          part: q.part,
          group: q.questionGroup ?? null,
          questions: [q],
        });
      }
    }
    return Array.from(map.values());
  }, [questions]);

  const startSession = async () => {
    setLoading(true);
    setCompletedSummary(null);
    setFeedbackMap({});
    setUnitIndex(0);
    try {
      const res = await api.post('/practice/sessions', {
        part,
        difficulty: difficulty === 'ALL' ? undefined : difficulty,
        topic: topic === 'ALL' ? undefined : topic,
        limit,
        random,
      });
      setSessionId(res.data.data.session.id);
      setQuestions(res.data.data.questions);
      const now = Date.now();
      setSessionStartedAt(now);
      setQuestionStartedAt(now);
    } finally {
      setLoading(false);
    }
  };

  const handleSelectOption = async (questionId: string, label: string) => {
    if (!sessionId || feedbackMap[questionId] || pendingOption) return;
    setPendingOption({ questionId, label });
    const elapsed = Math.max(1, Math.round((Date.now() - questionStartedAt) / 1000));
    try {
      const res = await api.post(`/practice/sessions/${sessionId}/answer`, {
        questionId,
        selectedOption: label,
        timeSpentSec: elapsed,
      });
      setFeedbackMap((prev) => ({ ...prev, [questionId]: res.data.data }));
    } finally {
      setPendingOption(null);
    }
  };

  const handleCompleteSession = async () => {
    if (!sessionId) return;
    const totalSec = Math.max(1, Math.round((Date.now() - sessionStartedAt) / 1000));
    const res = await api.post(`/practice/sessions/${sessionId}/complete`, {
      timeSpentSec: totalSec,
    });
    invalidate(['dashboard', 'mistakes', 'history']);
    setCompletedSummary({
      correct: res.data.data.correctCount,
      total: res.data.data.totalQuestions,
      timeSec: totalSec,
    });
  };

  const handleToggleSave = async (questionId: string) => {
    const res = await api.post(`/questions/${questionId}/save`);
    setSavedIds((prev) => ({ ...prev, [questionId]: res.data.data.saved }));
  };

  const currentUnit = units[unitIndex];
  const primaryQuestion = currentUnit?.questions[0];
  const imageUrl =
    primaryQuestion?.imageAsset?.url || currentUnit?.group?.imageAsset?.url;
  const audioUrl =
    primaryQuestion?.audioAsset?.url || currentUnit?.group?.audioAsset?.url;
  const hasPassage = Boolean(currentUnit?.group?.passageText);
  const anyAnsweredInUnit = Boolean(
    currentUnit?.questions.some((q) => Boolean(feedbackMap[q.id]))
  );
  const sharedTranscript =
    currentUnit?.group?.transcript || primaryQuestion?.transcript || null;

  const renderQuestionBlock = (q: QuestionItem, idxInUnit: number) => {
    const fb = feedbackMap[q.id];
    return (
      <div
        key={q.id}
        className="rounded-2xl border border-slate-200 bg-white p-5 space-y-4"
      >
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div className="flex items-center gap-2">
            <span className="rounded-lg bg-blue-50 px-2.5 py-1 text-xs font-semibold text-blue-700">
              {currentUnit && currentUnit.questions.length > 1
                ? `Question ${idxInUnit + 1}`
                : `Part ${q.part}`}
            </span>
            <span className="rounded-lg bg-slate-100 px-2.5 py-1 text-xs font-medium text-slate-700">
              {q.difficulty}
            </span>
            <span className="rounded-lg bg-slate-100 px-2.5 py-1 text-xs font-medium text-slate-700">
              {q.topic}
            </span>
          </div>
          <button
            type="button"
            onClick={() => handleToggleSave(q.id)}
            className={`inline-flex items-center gap-1 rounded-lg border px-2.5 py-1 text-xs font-medium transition-colors ${
              savedIds[q.id]
                ? 'border-blue-300 bg-blue-50 text-blue-700'
                : 'border-slate-200 text-slate-600 hover:bg-slate-50'
            }`}
          >
            <Bookmark className="h-3.5 w-3.5" aria-hidden="true" />
            {savedIds[q.id] ? 'Saved' : 'Save'}
          </button>
        </div>

        <p className="text-base font-semibold text-slate-900">{q.prompt}</p>

        <div className="space-y-2">
          {q.options.map((opt) => {
            const isSelected = fb?.selectedOption === opt.label;
            const isCorrectOpt = fb?.correctOption === opt.label;
            const isPendingThis =
              pendingOption?.questionId === q.id &&
              pendingOption?.label === opt.label;

            let btnClass =
              'border-slate-200 bg-white hover:border-blue-400 hover:bg-blue-50/40 text-slate-800';
            if (fb) {
              if (isCorrectOpt) {
                btnClass = 'border-emerald-500 bg-emerald-50 text-emerald-900';
              } else if (isSelected && !fb.isCorrect) {
                btnClass = 'border-red-400 bg-red-50 text-red-900';
              } else {
                btnClass = 'border-slate-200 bg-slate-50 text-slate-500';
              }
            } else if (isPendingThis) {
              btnClass = 'border-blue-500 bg-blue-50 text-blue-900';
            }

            return (
              <button
                key={opt.id}
                type="button"
                disabled={Boolean(fb) || Boolean(pendingOption)}
                onClick={() => handleSelectOption(q.id, opt.label)}
                className={`flex w-full min-h-[44px] items-center justify-between rounded-xl border px-4 py-2.5 text-left text-sm transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-blue-500 ${btnClass}`}
              >
                <div className="flex items-center gap-3">
                  <span className="flex h-7 w-7 shrink-0 items-center justify-center rounded-full border border-current text-xs font-bold">
                    {opt.label}
                  </span>
                  <span>{opt.content}</span>
                </div>
                {isPendingThis && (
                  <span className="text-xs font-medium text-blue-600">Checking…</span>
                )}
                {fb && isCorrectOpt && (
                  <CheckCircle2 className="h-5 w-5 text-emerald-600 shrink-0" aria-hidden="true" />
                )}
                {fb && isSelected && !fb.isCorrect && (
                  <XCircle className="h-5 w-5 text-red-600 shrink-0" aria-hidden="true" />
                )}
              </button>
            );
          })}
        </div>

        {fb && (
          <div className="rounded-xl border border-blue-200 bg-blue-50/50 p-4 space-y-2">
            <div className="flex items-center gap-2 text-sm font-bold text-slate-900">
              <Sparkles className="h-4 w-4 text-blue-600" aria-hidden="true" />
              <span>
                {fb.isCorrect
                  ? 'Correct!'
                  : `Incorrect — Answer is (${fb.correctOption})`}
              </span>
            </div>
            {fb.transcript && !currentUnit?.group?.transcript && (
              <div className="rounded-lg bg-white p-3 text-xs text-slate-700 border border-slate-200 whitespace-pre-line">
                <strong className="block text-slate-900 mb-1">Audio Transcript:</strong>
                {fb.transcript}
              </div>
            )}
            {fb.explanation && (
              <div className="space-y-1 text-sm text-slate-700">
                <p>
                  <strong>Explanation:</strong> {fb.explanation.summary}
                </p>
                {fb.explanation.grammarNote && (
                  <p className="text-xs text-slate-600">
                    <strong>Grammar Note:</strong> {fb.explanation.grammarNote}
                  </p>
                )}
                {fb.explanation.viSummary && (
                  <p className="text-xs text-blue-800">
                    <strong>Ghi chú:</strong> {fb.explanation.viSummary}
                  </p>
                )}
              </div>
            )}
          </div>
        )}
      </div>
    );
  };

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-bold text-slate-900 tracking-tight">
          Learn &amp; Practice (Parts 1–7)
        </h1>
        <p className="text-sm text-slate-600 mt-0.5">
          Practice individual TOEIC parts with grouped dialogues/passages, split-screen reading, and instant explanations.
        </p>
      </div>

      {/* Filter Bar */}
      <div className="rounded-2xl border border-slate-200 bg-white p-5">
        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-5">
          <div>
            <label htmlFor="practice-part" className="block text-xs font-semibold text-slate-600 mb-1">
              TOEIC Part
            </label>
            <select
              id="practice-part"
              value={part}
              onChange={(e) => setPart(Number(e.target.value))}
              className="w-full rounded-xl border border-slate-300 bg-white px-3 py-2 text-sm text-slate-900"
            >
              {PART_INFO.map((p) => (
                <option key={p.part} value={p.part}>
                  {p.name}
                </option>
              ))}
            </select>
          </div>

          <div>
            <label htmlFor="practice-difficulty" className="block text-xs font-semibold text-slate-600 mb-1">
              Difficulty
            </label>
            <select
              id="practice-difficulty"
              value={difficulty}
              onChange={(e) => setDifficulty(e.target.value)}
              className="w-full rounded-xl border border-slate-300 bg-white px-3 py-2 text-sm text-slate-900"
            >
              <option value="ALL">All Levels</option>
              <option value="EASY">Easy</option>
              <option value="MEDIUM">Medium</option>
              <option value="HARD">Hard</option>
            </select>
          </div>

          <div>
            <label htmlFor="practice-topic" className="block text-xs font-semibold text-slate-600 mb-1">
              Topic
            </label>
            <select
              id="practice-topic"
              value={topic}
              onChange={(e) => setTopic(e.target.value)}
              className="w-full rounded-xl border border-slate-300 bg-white px-3 py-2 text-sm text-slate-900"
            >
              <option value="ALL">All Topics</option>
              {topics.map((t) => (
                <option key={t} value={t}>
                  {t}
                </option>
              ))}
            </select>
          </div>

          <div>
            <label htmlFor="practice-limit" className="block text-xs font-semibold text-slate-600 mb-1">
              Questions
            </label>
            <select
              id="practice-limit"
              value={limit}
              onChange={(e) => setLimit(Number(e.target.value))}
              className="w-full rounded-xl border border-slate-300 bg-white px-3 py-2 text-sm text-slate-900"
            >
              <option value={5}>5 questions</option>
              <option value={10}>10 questions</option>
              <option value={20}>20 questions</option>
            </select>
          </div>

          <div className="flex items-end">
            <button
              type="button"
              onClick={startSession}
              disabled={loading}
              className="flex w-full min-h-[40px] items-center justify-center gap-2 rounded-xl bg-blue-600 px-4 py-2 text-sm font-semibold text-white hover:bg-blue-700 transition-colors disabled:opacity-60"
            >
              <Play className="h-4 w-4" aria-hidden="true" />
              {loading ? 'Loading…' : 'Start Practice'}
            </button>
          </div>
        </div>

        <label className="mt-3 inline-flex items-center gap-2 text-xs text-slate-600 cursor-pointer">
          <input
            type="checkbox"
            checked={random}
            onChange={(e) => setRandom(e.target.checked)}
            className="rounded border-slate-300 text-blue-600"
          />
          Randomize question selection
        </label>
      </div>

      {/* Session Completed Summary */}
      {completedSummary && (
        <div className="rounded-2xl border border-emerald-200 bg-emerald-50 p-6">
          <h2 className="text-lg font-bold text-emerald-900">Practice Session Saved!</h2>
          <p className="mt-1 text-sm text-emerald-800 tabular-nums">
            Score: <strong>{completedSummary.correct} / {completedSummary.total}</strong> (
            {Math.round((completedSummary.correct / Math.max(1, completedSummary.total)) * 100)}%) · Time spent: {completedSummary.timeSec}s
          </p>
          <button
            type="button"
            onClick={startSession}
            className="mt-4 inline-flex items-center gap-2 rounded-xl bg-emerald-600 px-4 py-2 text-sm font-semibold text-white hover:bg-emerald-700"
          >
            <RotateCcw className="h-4 w-4" aria-hidden="true" />
            Practice Another Set
          </button>
        </div>
      )}

      {/* Empty State */}
      {!currentUnit && !completedSummary && (
        <div className="rounded-2xl border border-dashed border-slate-300 bg-white p-12 text-center text-sm text-slate-500">
          Select a TOEIC Part above and click <strong>Start Practice</strong> to begin.
        </div>
      )}

      {/* Question / Group Workspace */}
      {currentUnit && primaryQuestion && !completedSummary && (
        <div className="space-y-5">
          <div className="flex flex-wrap items-center justify-between gap-2 rounded-2xl border border-slate-200 bg-white px-5 py-3">
            <div className="flex items-center gap-2">
              <span className="rounded-lg bg-blue-50 px-2.5 py-1 text-xs font-semibold text-blue-700">
                Part {currentUnit.part}
              </span>
              {currentUnit.group?.title && (
                <span className="text-sm font-semibold text-slate-800">
                  {currentUnit.group.title}
                </span>
              )}
            </div>
            <span className="text-xs font-medium text-slate-500 tabular-nums">
              {units.length > 1
                ? `Set ${unitIndex + 1} of ${units.length} (${questions.length} questions total)`
                : `${questions.length} question(s)`}
            </span>
          </div>

          {/* Part 1 Image */}
          {imageUrl && (
            <div className="overflow-hidden rounded-2xl border border-slate-200 bg-white p-3 max-w-lg">
              <img
                src={imageUrl}
                alt={primaryQuestion.imageAsset?.altText || 'TOEIC Part 1 photograph'}
                width={640}
                height={400}
                className="w-full h-auto rounded-xl object-contain"
              />
            </div>
          )}

          {/* Listening Audio Player (Parts 1-4) */}
          {currentUnit.part <= 4 && (
            <div className="space-y-3">
              <AudioPlayer
                audioUrl={audioUrl}
                speechText={
                  sharedTranscript ||
                  `TOEIC Part ${currentUnit.part} audio track.`
                }
                label={`Part ${currentUnit.part} Audio`}
              />
              {anyAnsweredInUnit && currentUnit.group?.transcript && (
                <div className="rounded-xl border border-slate-200 bg-white p-4 text-xs text-slate-700 whitespace-pre-line">
                  <strong className="block text-slate-900 mb-1">Shared Audio Transcript:</strong>
                  {currentUnit.group.transcript}
                </div>
              )}
            </div>
          )}

          {/* Split-Screen Layout for Reading Passages (Parts 6 & 7) */}
          {hasPassage ? (
            <div className="grid grid-cols-1 gap-6 lg:grid-cols-12 items-start">
              <div className="lg:col-span-6 rounded-2xl border border-slate-200 bg-white p-6 text-sm leading-relaxed text-slate-800 whitespace-pre-line lg:sticky lg:top-6 lg:max-h-[calc(100vh-10rem)] lg:overflow-y-auto">
                {currentUnit.group?.title && (
                  <p className="font-bold text-slate-900 mb-3 pb-2 border-b border-slate-200">
                    {currentUnit.group.title}
                  </p>
                )}
                <div className="max-w-[70ch]">{currentUnit.group?.passageText}</div>
              </div>

              <div className="lg:col-span-6 space-y-4">
                {currentUnit.questions.map((q, idx) => renderQuestionBlock(q, idx))}
              </div>
            </div>
          ) : (
            <div className="space-y-4">
              {currentUnit.questions.map((q, idx) => renderQuestionBlock(q, idx))}
            </div>
          )}

          {/* Group / Unit Navigation */}
          <div className="flex items-center justify-between pt-2">
            <button
              type="button"
              disabled={unitIndex === 0}
              onClick={() => {
                setUnitIndex((i) => i - 1);
                setQuestionStartedAt(Date.now());
              }}
              className="rounded-xl border border-slate-300 bg-white px-4 py-2.5 text-sm font-medium text-slate-700 hover:bg-slate-50 disabled:opacity-40"
            >
              Previous
            </button>

            {unitIndex < units.length - 1 ? (
              <button
                type="button"
                onClick={() => {
                  setUnitIndex((i) => i + 1);
                  setQuestionStartedAt(Date.now());
                }}
                className="rounded-xl bg-blue-600 px-5 py-2.5 text-sm font-semibold text-white hover:bg-blue-700"
              >
                Next Set
              </button>
            ) : (
              <button
                type="button"
                onClick={handleCompleteSession}
                className="rounded-xl bg-emerald-600 px-5 py-2.5 text-sm font-semibold text-white hover:bg-emerald-700"
              >
                Finish &amp; Save Session
              </button>
            )}
          </div>
        </div>
      )}
    </div>
  );
};
