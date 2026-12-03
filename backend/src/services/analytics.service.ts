import { prisma } from '../lib/prisma.js';

function computeStreakDays(dates: Date[]): number {
  if (dates.length === 0) return 0;
  const uniqueDays = Array.from(
    new Set(dates.map((d) => d.toISOString().slice(0, 10)))
  ).sort((a, b) => (a > b ? -1 : 1));

  const today = new Date().toISOString().slice(0, 10);
  const yesterday = new Date(Date.now() - 86400000).toISOString().slice(0, 10);

  if (uniqueDays[0] !== today && uniqueDays[0] !== yesterday) {
    return 0;
  }

  let streak = 1;
  for (let i = 1; i < uniqueDays.length; i++) {
    const prev = new Date(uniqueDays[i - 1]);
    const curr = new Date(uniqueDays[i]);
    const diffDays = Math.round((prev.getTime() - curr.getTime()) / 86400000);
    if (diffDays === 1) {
      streak++;
    } else {
      break;
    }
  }
  return streak;
}

export async function getDashboardAnalytics(userId: string) {
  const [
    userAnswers,
    completedAttempts,
    practiceSessions,
    flashcardProgress,
    flashcardReviews,
  ] = await Promise.all([
    prisma.userAnswer.findMany({
      where: { userId },
      select: {
        isCorrect: true,
        timeSpentSec: true,
        answeredAt: true,
        question: {
          select: {
            part: true,
            questionTags: {
              select: { tag: { select: { name: true, category: true } } },
            },
          },
        },
      },
      orderBy: { answeredAt: 'desc' },
    }),
    prisma.testAttempt.findMany({
      where: { userId, status: 'COMPLETED' },
      include: { test: { select: { title: true } } },
      orderBy: { completedAt: 'asc' },
    }),
    prisma.practiceSession.findMany({
      where: { userId },
      orderBy: { completedAt: 'desc' },
    }),
    prisma.flashcardProgress.findMany({
      where: { userId },
    }),
    prisma.flashcardReview.findMany({
      where: { userId },
      select: { reviewedAt: true },
    }),
  ]);

  const totalQuestionsCompleted = userAnswers.length;
  const correctAnswers = userAnswers.filter((a) => a.isCorrect).length;
  const overallAccuracy =
    totalQuestionsCompleted > 0
      ? Math.round((correctAnswers / totalQuestionsCompleted) * 100)
      : 0;

  const activityDates = [
    ...userAnswers.map((a) => a.answeredAt),
    ...flashcardReviews.map((r) => r.reviewedAt),
  ];
  const learningStreak = computeStreakDays(activityDates);

  const attemptTime = completedAttempts.reduce(
    (sum, a) => sum + a.totalTimeSpentSec,
    0
  );
  const practiceTime = practiceSessions.reduce(
    (sum, s) => sum + s.timeSpentSec,
    0
  );
  const totalStudyTimeSec = attemptTime + practiceTime;

  const latestAttempt =
    completedAttempts.length > 0
      ? completedAttempts[completedAttempts.length - 1]
      : null;

  const listeningAnswers = userAnswers.filter((a) => a.question.part <= 4);
  const readingAnswers = userAnswers.filter((a) => a.question.part >= 5);

  const listeningAccuracy =
    listeningAnswers.length > 0
      ? Math.round(
          (listeningAnswers.filter((a) => a.isCorrect).length /
            listeningAnswers.length) *
            100
        )
      : 0;
  const readingAccuracy =
    readingAnswers.length > 0
      ? Math.round(
          (readingAnswers.filter((a) => a.isCorrect).length /
            readingAnswers.length) *
            100
        )
      : 0;

  const partPerformance = Array.from({ length: 7 }, (_, idx) => {
    const part = idx + 1;
    const items = userAnswers.filter((a) => a.question.part === part);
    const correct = items.filter((a) => a.isCorrect).length;
    const avgTimeSec =
      items.length > 0
        ? Math.round(
            items.reduce((s, a) => s + a.timeSpentSec, 0) / items.length
          )
        : 0;
    return {
      part,
      label: `Part ${part}`,
      section: part <= 4 ? 'Listening' : 'Reading',
      total: items.length,
      correct,
      accuracy: items.length > 0 ? Math.round((correct / items.length) * 100) : 0,
      avgTimeSec,
    };
  });

  const tagMap = new Map<
    string,
    { name: string; category: string; total: number; correct: number }
  >();
  for (const ans of userAnswers) {
    for (const qt of ans.question.questionTags) {
      const existing = tagMap.get(qt.tag.name) ?? {
        name: qt.tag.name,
        category: qt.tag.category,
        total: 0,
        correct: 0,
      };
      existing.total += 1;
      if (ans.isCorrect) existing.correct += 1;
      tagMap.set(qt.tag.name, existing);
    }
  }

  const categoryPerformance = Array.from(tagMap.values())
    .map((c) => ({
      ...c,
      accuracy: c.total > 0 ? Math.round((c.correct / c.total) * 100) : 0,
    }))
    .sort((a, b) => a.accuracy - b.accuracy);

  const weakestCategories = categoryPerformance.slice(0, 5);
  const strongestCategories = [...categoryPerformance]
    .sort((a, b) => b.accuracy - a.accuracy)
    .slice(0, 5);

  const scoreProgression = completedAttempts.map((a) => ({
    attemptId: a.id,
    date: (a.completedAt ?? a.startedAt).toISOString().slice(0, 10),
    title: a.test.title,
    estimatedTotalScore: a.estimatedTotalScore,
    estimatedListeningScore: a.estimatedListeningScore,
    estimatedReadingScore: a.estimatedReadingScore,
  }));

  const recentMockTests = [...completedAttempts]
    .reverse()
    .slice(0, 5)
    .map((a) => ({
      id: a.id,
      testId: a.testId,
      title: a.test.title,
      completedAt: a.completedAt,
      estimatedTotalScore: a.estimatedTotalScore,
      estimatedListeningScore: a.estimatedListeningScore,
      estimatedReadingScore: a.estimatedReadingScore,
      correctCount: a.correctCount,
      totalQuestions: a.correctCount + a.incorrectCount + a.unansweredCount,
    }));

  const vocabularyLearned = flashcardProgress.filter(
    (p) => p.status === 'KNOWN'
  ).length;
  const vocabularyLearning = flashcardProgress.filter(
    (p) => p.status === 'LEARNING' || p.status === 'DIFFICULT'
  ).length;
  const now = new Date();
  const vocabularyDue = flashcardProgress.filter(
    (p) => p.nextReviewAt <= now
  ).length;

  const weakestPart = [...partPerformance]
    .filter((p) => p.total > 0)
    .sort((a, b) => a.accuracy - b.accuracy)[0];

  const recommendations: Array<{
    type: string;
    title: string;
    description: string;
    actionPath: string;
  }> = [];

  if (weakestPart) {
    recommendations.push({
      type: 'PART_PRACTICE',
      title: `Practice TOEIC Part ${weakestPart.part}`,
      description: `Your current accuracy in Part ${weakestPart.part} is ${weakestPart.accuracy}%. Focused drills will raise your score.`,
      actionPath: `/practice?part=${weakestPart.part}`,
    });
  } else {
    recommendations.push({
      type: 'START_PRACTICE',
      title: 'Start with Part 5 Incomplete Sentences',
      description: 'Complete a quick 10-question grammar & vocabulary set to establish your baseline.',
      actionPath: '/practice?part=5',
    });
  }

  if (weakestCategories.length > 0) {
    recommendations.push({
      type: 'GRAMMAR_REVIEW',
      title: `Review "${weakestCategories[0].name}"`,
      description: `Accuracy on ${weakestCategories[0].name} is ${weakestCategories[0].accuracy}%. Check Mistake Analysis for targeted rules.`,
      actionPath: '/mistakes',
    });
  }

  if (vocabularyDue > 0 || vocabularyLearned === 0) {
    recommendations.push({
      type: 'VOCABULARY',
      title:
        vocabularyDue > 0
          ? `Review ${vocabularyDue} Due Flashcards`
          : 'Study Business TOEIC Vocabulary',
      description: 'Use spaced repetition flashcards to lock in high-frequency TOEIC terms.',
      actionPath: '/vocabulary',
    });
  }

  if (completedAttempts.length === 0) {
    recommendations.push({
      type: 'MOCK_TEST',
      title: 'Take a Diagnostic Mock Test',
      description: 'Get an initial estimated TOEIC score across Listening and Reading.',
      actionPath: '/mock-tests',
    });
  }

  return {
    summary: {
      totalQuestionsCompleted,
      overallAccuracy,
      learningStreak,
      totalStudyTimeSec,
      estimatedToeicScore: latestAttempt?.estimatedTotalScore ?? null,
      estimatedListeningScore: latestAttempt?.estimatedListeningScore ?? null,
      estimatedReadingScore: latestAttempt?.estimatedReadingScore ?? null,
      listeningAccuracy,
      readingAccuracy,
      listeningCompleted: listeningAnswers.length,
      readingCompleted: readingAnswers.length,
      vocabularyLearned,
      vocabularyLearning,
      vocabularyDue,
      completedMockTests: completedAttempts.length,
    },
    partPerformance,
    scoreProgression,
    recentMockTests,
    weakestCategories,
    strongestCategories,
    recommendations,
  };
}

export async function getMistakeAnalytics(userId: string) {
  const wrongAnswers = await prisma.userAnswer.findMany({
    where: { userId, isCorrect: false },
    include: {
      question: {
        include: {
          options: { orderBy: { label: 'asc' } },
          explanation: true,
          questionTags: { include: { tag: true } },
          questionGroup: {
            select: {
              id: true,
              title: true,
              passageText: true,
              transcript: true,
              audioAsset: true,
              imageAsset: true,
            },
          },
          audioAsset: true,
          imageAsset: true,
        },
      },
      testAttempt: {
        select: { id: true, startedAt: true, test: { select: { title: true } } },
      },
      practiceSession: {
        select: { id: true, completedAt: true },
      },
    },
    orderBy: { answeredAt: 'desc' },
    take: 200,
  });

  const errorTagCounts = new Map<
    string,
    { name: string; category: string; count: number }
  >();
  const partMistakeCounts = new Map<number, number>();
  const questionMistakeCounts = new Map<
    string,
    { questionId: string; prompt: string; part: number; count: number }
  >();

  for (const ans of wrongAnswers) {
    partMistakeCounts.set(
      ans.question.part,
      (partMistakeCounts.get(ans.question.part) ?? 0) + 1
    );

    const existingQ = questionMistakeCounts.get(ans.questionId) ?? {
      questionId: ans.questionId,
      prompt: ans.question.prompt,
      part: ans.question.part,
      count: 0,
    };
    existingQ.count += 1;
    questionMistakeCounts.set(ans.questionId, existingQ);

    for (const qt of ans.question.questionTags) {
      const existing = errorTagCounts.get(qt.tag.name) ?? {
        name: qt.tag.name,
        category: qt.tag.category,
        count: 0,
      };
      existing.count += 1;
      errorTagCounts.set(qt.tag.name, existing);
    }
  }

  const repeatedMistakes = Array.from(questionMistakeCounts.values())
    .filter((q) => q.count > 1)
    .sort((a, b) => b.count - a.count);

  const slowQuestions = wrongAnswers
    .filter((a) => a.timeSpentSec >= 45)
    .sort((a, b) => b.timeSpentSec - a.timeSpentSec)
    .slice(0, 10)
    .map((a) => ({
      questionId: a.questionId,
      part: a.question.part,
      prompt: a.question.prompt,
      timeSpentSec: a.timeSpentSec,
      selectedOption: a.selectedOption,
      correctOption: a.question.correctOption,
    }));

  const errorClassification = Array.from(errorTagCounts.values()).sort(
    (a, b) => b.count - a.count
  );

  const partBreakdown = Array.from(partMistakeCounts.entries())
    .map(([part, count]) => ({ part, count }))
    .sort((a, b) => b.count - a.count);

  return {
    totalMistakes: wrongAnswers.length,
    errorClassification,
    partBreakdown,
    repeatedMistakes,
    slowQuestions,
    mistakes: wrongAnswers.map((a) => ({
      answerId: a.id,
      questionId: a.questionId,
      part: a.question.part,
      topic: a.question.topic,
      difficulty: a.question.difficulty,
      questionType: a.question.questionType,
      prompt: a.question.prompt,
      selectedOption: a.selectedOption,
      correctOption: a.question.correctOption,
      timeSpentSec: a.timeSpentSec,
      answeredAt: a.answeredAt,
      sourceLabel: a.testAttempt
        ? a.testAttempt.test.title
        : a.practiceSession
          ? 'Practice Session'
          : 'Practice',
      options: a.question.options,
      explanation: a.question.explanation,
      transcript:
        a.question.transcript || a.question.questionGroup?.transcript || null,
      passageText: a.question.questionGroup?.passageText || null,
      tags: a.question.questionTags.map((qt) => ({
        name: qt.tag.name,
        category: qt.tag.category,
      })),
    })),
  };
}
