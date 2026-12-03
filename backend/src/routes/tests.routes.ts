import { Router, Response, NextFunction } from 'express';
import { z } from 'zod';
import { prisma } from '../lib/prisma.js';
import { estimateToeicScores } from '../config/scoring.js';
import { AuthRequest, requireAuth } from '../middleware/auth.js';
import { validateBody } from '../middleware/validate.js';
import { AppError } from '../middleware/errorHandler.js';

const router = Router();

const saveProgressSchema = z.object({
  currentQuestionIndex: z.number().int().min(0).optional(),
  listeningTimeLeftSec: z.number().int().min(0).optional(),
  readingTimeLeftSec: z.number().int().min(0).optional(),
  totalTimeSpentSec: z.number().int().min(0).optional(),
  markedQuestionIds: z.array(z.string()).optional(),
  answers: z
    .array(
      z.object({
        questionId: z.string(),
        selectedOption: z.enum(['A', 'B', 'C', 'D']).nullable(),
        timeSpentSec: z.number().int().min(0).default(0),
        isMarkedForReview: z.boolean().default(false),
      })
    )
    .optional(),
});

const submitAttemptSchema = z.object({
  totalTimeSpentSec: z.number().int().min(0).default(0),
  answers: z
    .array(
      z.object({
        questionId: z.string(),
        selectedOption: z.enum(['A', 'B', 'C', 'D']).nullable(),
        timeSpentSec: z.number().int().min(0).default(0),
        isMarkedForReview: z.boolean().default(false),
      })
    )
    .optional(),
});

/**
 * GET /api/tests
 * Lists published mock tests and any active/latest attempt for the user.
 */
router.get('/', requireAuth, async (req: AuthRequest, res: Response, next: NextFunction) => {
  try {
    const userId = req.userId!;
    const tests = await prisma.test.findMany({
      where: { isPublished: true },
      orderBy: { createdAt: 'desc' },
      include: {
        sections: {
          orderBy: { orderIndex: 'asc' },
          select: {
            id: true,
            sectionType: true,
            part: true,
            title: true,
            _count: { select: { questions: true } },
          },
        },
        testAttempts: {
          where: { userId },
          orderBy: { startedAt: 'desc' },
          take: 1,
          select: {
            id: true,
            status: true,
            startedAt: true,
            completedAt: true,
            estimatedTotalScore: true,
            currentQuestionIndex: true,
          },
        },
      },
    });

    res.json({ success: true, data: tests });
  } catch (err) {
    next(err);
  }
});

/**
 * GET /api/tests/:id
 */
router.get('/:id', requireAuth, async (req: AuthRequest, res: Response, next: NextFunction) => {
  try {
    const testId = String(req.params.id);
    const test = await prisma.test.findUnique({
      where: { id: testId },
      include: {
        sections: {
          orderBy: { orderIndex: 'asc' },
          select: {
            id: true,
            sectionType: true,
            part: true,
            title: true,
            orderIndex: true,
            _count: { select: { questions: true } },
          },
        },
      },
    });

    if (!test) {
      throw new AppError('Test not found', 404, 'NOT_FOUND');
    }

    res.json({ success: true, data: test });
  } catch (err) {
    next(err);
  }
});

/**
 * POST /api/tests/:id/start
 * Starts a new mock test attempt or resumes an existing IN_PROGRESS attempt.
 * Strictly omits correctOption, explanation, and transcript during examination.
 */
router.post(
  '/:id/start',
  requireAuth,
  async (req: AuthRequest, res: Response, next: NextFunction) => {
    try {
      const testId = String(req.params.id);
      const userId = req.userId!;
      const forceNew = req.body?.forceNew === true;

      const test = await prisma.test.findUnique({
        where: { id: testId },
        include: {
          sections: {
            orderBy: { orderIndex: 'asc' },
            include: {
              questionGroups: {
                orderBy: { orderIndex: 'asc' },
                select: {
                  id: true,
                  part: true,
                  title: true,
                  passageText: true,
                  passageType: true,
                  transcript: true,
                  audioAsset: {
                    select: { url: true, mimeType: true, durationS: true },
                  },
                  imageAsset: { select: { url: true, altText: true } },
                },
              },
              questions: {
                orderBy: { questionNumber: 'asc' },
                select: {
                  id: true,
                  part: true,
                  questionNumber: true,
                  questionType: true,
                  difficulty: true,
                  topic: true,
                  prompt: true,
                  transcript: true,
                  questionGroupId: true,
                  audioAsset: {
                    select: { url: true, mimeType: true, durationS: true },
                  },
                  imageAsset: { select: { url: true, altText: true } },
                  options: {
                    orderBy: { label: 'asc' },
                    select: { id: true, label: true, content: true },
                  },
                },
              },
            },
          },
        },
      });

      if (!test) {
        throw new AppError('Test not found', 404, 'NOT_FOUND');
      }

      let attempt = !forceNew
        ? await prisma.testAttempt.findFirst({
            where: { userId, testId, status: 'IN_PROGRESS' },
            include: {
              userAnswers: {
                select: {
                  questionId: true,
                  selectedOption: true,
                  timeSpentSec: true,
                  isMarkedForReview: true,
                },
              },
            },
          })
        : null;

      if (!attempt) {
        if (forceNew) {
          await prisma.testAttempt.updateMany({
            where: { userId, testId, status: 'IN_PROGRESS' },
            data: { status: 'ABANDONED' },
          });
        }
        attempt = await prisma.testAttempt.create({
          data: {
            userId,
            testId,
            listeningTimeLeftSec: test.listeningDurationM * 60,
            readingTimeLeftSec: test.readingDurationM * 60,
          },
          include: {
            userAnswers: {
              select: {
                questionId: true,
                selectedOption: true,
                timeSpentSec: true,
                isMarkedForReview: true,
              },
            },
          },
        });
      }

      res.json({
        success: true,
        data: {
          attempt,
          test,
        },
      });
    } catch (err) {
      next(err);
    }
  }
);

/**
 * PUT /api/attempts/:id/progress
 * Autosaves answers, timers, and marked-for-review state.
 */
router.put(
  '/attempts/:id/progress',
  requireAuth,
  validateBody(saveProgressSchema),
  async (req: AuthRequest, res: Response, next: NextFunction) => {
    try {
      const attemptId = String(req.params.id);
      const userId = req.userId!;
      const body = req.body as z.infer<typeof saveProgressSchema>;

      const attempt = await prisma.testAttempt.findFirst({
        where: { id: attemptId, userId, status: 'IN_PROGRESS' },
      });
      if (!attempt) {
        throw new AppError('Active test attempt not found', 404, 'NOT_FOUND');
      }

      if (body.answers && body.answers.length > 0) {
        for (const ans of body.answers) {
          const existing = await prisma.userAnswer.findFirst({
            where: { testAttemptId: attemptId, questionId: ans.questionId },
          });
          if (existing) {
            await prisma.userAnswer.update({
              where: { id: existing.id },
              data: {
                selectedOption: ans.selectedOption,
                timeSpentSec: ans.timeSpentSec,
                isMarkedForReview: ans.isMarkedForReview,
              },
            });
          } else {
            await prisma.userAnswer.create({
              data: {
                userId,
                questionId: ans.questionId,
                testAttemptId: attemptId,
                selectedOption: ans.selectedOption,
                timeSpentSec: ans.timeSpentSec,
                isMarkedForReview: ans.isMarkedForReview,
                isCorrect: false,
              },
            });
          }
        }
      }

      const updated = await prisma.testAttempt.update({
        where: { id: attemptId },
        data: {
          ...(body.currentQuestionIndex !== undefined
            ? { currentQuestionIndex: body.currentQuestionIndex }
            : {}),
          ...(body.listeningTimeLeftSec !== undefined
            ? { listeningTimeLeftSec: body.listeningTimeLeftSec }
            : {}),
          ...(body.readingTimeLeftSec !== undefined
            ? { readingTimeLeftSec: body.readingTimeLeftSec }
            : {}),
          ...(body.totalTimeSpentSec !== undefined
            ? { totalTimeSpentSec: body.totalTimeSpentSec }
            : {}),
          ...(body.markedQuestionIds !== undefined
            ? { markedQuestionIds: body.markedQuestionIds }
            : {}),
        },
      });

      res.json({ success: true, data: updated });
    } catch (err) {
      next(err);
    }
  }
);

/**
 * POST /api/attempts/:id/submit
 * Grades the test attempt, calculates raw & estimated scaled TOEIC scores, and marks COMPLETED.
 */
router.post(
  '/attempts/:id/submit',
  requireAuth,
  validateBody(submitAttemptSchema),
  async (req: AuthRequest, res: Response, next: NextFunction) => {
    try {
      const attemptId = String(req.params.id);
      const userId = req.userId!;
      const body = req.body as z.infer<typeof submitAttemptSchema>;

      const attempt = await prisma.testAttempt.findFirst({
        where: { id: attemptId, userId },
        include: {
          test: {
            include: {
              sections: {
                include: {
                  questions: {
                    select: {
                      id: true,
                      part: true,
                      correctOption: true,
                    },
                  },
                },
              },
            },
          },
        },
      });

      if (!attempt) {
        throw new AppError('Test attempt not found', 404, 'NOT_FOUND');
      }

      if (attempt.status === 'COMPLETED') {
        res.json({ success: true, data: attempt });
        return;
      }

      if (body.answers && body.answers.length > 0) {
        for (const ans of body.answers) {
          const existing = await prisma.userAnswer.findFirst({
            where: { testAttemptId: attemptId, questionId: ans.questionId },
          });
          if (existing) {
            await prisma.userAnswer.update({
              where: { id: existing.id },
              data: {
                selectedOption: ans.selectedOption,
                timeSpentSec: ans.timeSpentSec,
                isMarkedForReview: ans.isMarkedForReview,
              },
            });
          } else {
            await prisma.userAnswer.create({
              data: {
                userId,
                questionId: ans.questionId,
                testAttemptId: attemptId,
                selectedOption: ans.selectedOption,
                timeSpentSec: ans.timeSpentSec,
                isMarkedForReview: ans.isMarkedForReview,
                isCorrect: false,
              },
            });
          }
        }
      }

      const allQuestions = attempt.test.sections.flatMap((s) => s.questions);
      const savedAnswers = await prisma.userAnswer.findMany({
        where: { testAttemptId: attemptId },
      });
      const answerMap = new Map(savedAnswers.map((a) => [a.questionId, a]));

      let listeningRaw = 0;
      let listeningMax = 0;
      let readingRaw = 0;
      let readingMax = 0;
      let correctCount = 0;
      let incorrectCount = 0;
      let unansweredCount = 0;

      for (const q of allQuestions) {
        const isListening = q.part <= 4;
        if (isListening) listeningMax++;
        else readingMax++;

        const ans = answerMap.get(q.id);
        if (!ans || !ans.selectedOption) {
          unansweredCount++;
          if (!ans) {
            await prisma.userAnswer.create({
              data: {
                userId,
                questionId: q.id,
                testAttemptId: attemptId,
                selectedOption: null,
                isCorrect: false,
              },
            });
          }
          continue;
        }

        const isCorrect = ans.selectedOption === q.correctOption;
        if (ans.isCorrect !== isCorrect) {
          await prisma.userAnswer.update({
            where: { id: ans.id },
            data: { isCorrect },
          });
        }

        if (isCorrect) {
          correctCount++;
          if (isListening) listeningRaw++;
          else readingRaw++;
        } else {
          incorrectCount++;
        }
      }

      const scaled = estimateToeicScores(
        listeningRaw,
        listeningMax,
        readingRaw,
        readingMax
      );

      const completed = await prisma.testAttempt.update({
        where: { id: attemptId },
        data: {
          status: 'COMPLETED',
          completedAt: new Date(),
          totalTimeSpentSec: body.totalTimeSpentSec || attempt.totalTimeSpentSec,
          listeningRawScore: listeningRaw,
          readingRawScore: readingRaw,
          estimatedListeningScore: scaled.estimatedListening,
          estimatedReadingScore: scaled.estimatedReading,
          estimatedTotalScore: scaled.estimatedTotal,
          correctCount,
          incorrectCount,
          unansweredCount,
        },
      });

      res.json({
        success: true,
        data: {
          ...completed,
          scoreDisclaimer: scaled.disclaimer,
        },
      });
    } catch (err) {
      next(err);
    }
  }
);

/**
 * GET /api/attempts/:id/result
 * Full post-exam review with explanations, distractor analysis, transcripts, and part breakdown.
 */
router.get(
  '/attempts/:id/result',
  requireAuth,
  async (req: AuthRequest, res: Response, next: NextFunction) => {
    try {
      const attemptId = String(req.params.id);
      const attempt = await prisma.testAttempt.findFirst({
        where: { id: attemptId, userId: req.userId! },
        include: {
          test: { select: { id: true, title: true, totalQuestions: true } },
          userAnswers: {
            include: {
              question: {
                include: {
                  options: { orderBy: { label: 'asc' } },
                  explanation: true,
                  questionTags: { include: { tag: true } },
                  audioAsset: true,
                  imageAsset: true,
                  questionGroup: {
                    include: { audioAsset: true, imageAsset: true },
                  },
                },
              },
            },
            orderBy: {
              question: { questionNumber: 'asc' },
            },
          },
        },
      });

      if (!attempt) {
        throw new AppError('Test attempt not found', 404, 'NOT_FOUND');
      }

      const partBreakdown = Array.from({ length: 7 }, (_, i) => {
        const part = i + 1;
        const answers = attempt.userAnswers.filter(
          (a) => a.question.part === part
        );
        const correct = answers.filter((a) => a.isCorrect).length;
        return {
          part,
          total: answers.length,
          correct,
          accuracy:
            answers.length > 0 ? Math.round((correct / answers.length) * 100) : 0,
        };
      });

      res.json({
        success: true,
        data: {
          attempt,
          partBreakdown,
          scoreDisclaimer:
            'Estimated TOEIC score based on a configurable raw-to-scaled conversion table. Not an official ETS score.',
        },
      });
    } catch (err) {
      next(err);
    }
  }
);

export default router;
