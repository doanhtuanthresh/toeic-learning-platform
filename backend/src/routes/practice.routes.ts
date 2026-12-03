import { Router, Response, NextFunction } from 'express';
import { Difficulty } from '@prisma/client';
import { z } from 'zod';
import { prisma } from '../lib/prisma.js';
import { AuthRequest, requireAuth } from '../middleware/auth.js';
import { validateBody } from '../middleware/validate.js';
import { AppError } from '../middleware/errorHandler.js';

const router = Router();

const createSessionSchema = z.object({
  part: z.number().int().min(1).max(7).optional(),
  difficulty: z.enum(['EASY', 'MEDIUM', 'HARD']).optional(),
  topic: z.string().optional(),
  limit: z.number().int().min(1).max(50).default(10),
  random: z.boolean().default(true),
});

const submitAnswerSchema = z.object({
  questionId: z.string().min(1),
  selectedOption: z.enum(['A', 'B', 'C', 'D']),
  timeSpentSec: z.number().int().min(0).default(0),
});

const completeSessionSchema = z.object({
  timeSpentSec: z.number().int().min(0).default(0),
});

/**
 * POST /api/practice/sessions
 * Creates a practice session and returns the selected questions (without answer keys).
 */
router.post(
  '/sessions',
  requireAuth,
  validateBody(createSessionSchema),
  async (req: AuthRequest, res: Response, next: NextFunction) => {
    try {
      const { part, difficulty, topic, limit, random } = req.body as z.infer<
        typeof createSessionSchema
      >;

      const where = {
        ...(part ? { part } : {}),
        ...(difficulty ? { difficulty: difficulty as Difficulty } : {}),
        ...(topic && topic !== 'ALL' ? { topic } : {}),
      };

      let questions = await prisma.question.findMany({
        where,
        take: random ? Math.min(limit * 3, 40) : limit,
        orderBy: [{ part: 'asc' }, { questionNumber: 'asc' }],
        select: {
          id: true,
          part: true,
          questionNumber: true,
          questionType: true,
          difficulty: true,
          topic: true,
          prompt: true,
          transcript: true,
          source: true,
          license: true,
          audioAsset: { select: { url: true, mimeType: true, durationS: true } },
          imageAsset: { select: { url: true, altText: true } },
          questionGroup: {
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
          options: {
            orderBy: { label: 'asc' },
            select: { id: true, label: true, content: true },
          },
          questionTags: {
            select: { tag: { select: { name: true, category: true } } },
          },
        },
      });

      if (random) {
        if (part && [3, 4, 6, 7].includes(part)) {
          // Shuffle by questionGroupId so multi-question conversations/passages stay together
          const groupOrder = new Map<string, number>();
          questions.forEach((q) => {
            const key = q.questionGroup?.id || q.id;
            if (!groupOrder.has(key)) groupOrder.set(key, Math.random());
          });
          questions = questions
            .sort((a, b) => {
              const ga = groupOrder.get(a.questionGroup?.id || a.id) ?? 0;
              const gb = groupOrder.get(b.questionGroup?.id || b.id) ?? 0;
              if (ga !== gb) return ga - gb;
              return a.questionNumber - b.questionNumber;
            })
            .slice(0, limit);
        } else {
          questions = questions.sort(() => Math.random() - 0.5).slice(0, limit);
        }
      }

      const session = await prisma.practiceSession.create({
        data: {
          userId: req.userId!,
          part: part ?? null,
          difficulty: difficulty ? (difficulty as Difficulty) : null,
          topic: topic && topic !== 'ALL' ? topic : null,
          totalQuestions: questions.length,
        },
      });

      res.status(201).json({
        success: true,
        data: {
          session,
          questions,
        },
      });
    } catch (err) {
      next(err);
    }
  }
);

/**
 * POST /api/practice/sessions/:id/answer
 * Submits one answer in a practice session and returns immediate feedback + explanation.
 */
router.post(
  '/sessions/:id/answer',
  requireAuth,
  validateBody(submitAnswerSchema),
  async (req: AuthRequest, res: Response, next: NextFunction) => {
    try {
      const sessionId = String(req.params.id);
      const userId = req.userId!;
      const { questionId, selectedOption, timeSpentSec } = req.body as z.infer<
        typeof submitAnswerSchema
      >;

      const [session, question, existing] = await Promise.all([
        prisma.practiceSession.findFirst({
          where: { id: sessionId, userId },
          select: { id: true },
        }),
        prisma.question.findUnique({
          where: { id: questionId },
          select: {
            id: true,
            correctOption: true,
            transcript: true,
            explanation: true,
            questionGroup: { select: { transcript: true } },
            questionTags: { select: { tag: { select: { name: true, category: true } } } },
          },
        }),
        prisma.userAnswer.findFirst({
          where: { userId, practiceSessionId: sessionId, questionId },
          select: { id: true, isCorrect: true },
        }),
      ]);

      if (!session) {
        throw new AppError('Practice session not found', 404, 'NOT_FOUND');
      }
      if (!question) {
        throw new AppError('Question not found', 404, 'NOT_FOUND');
      }

      const isCorrect = question.correctOption === selectedOption;
      const correctDelta = existing
        ? (isCorrect ? 1 : 0) - (existing.isCorrect ? 1 : 0)
        : isCorrect
          ? 1
          : 0;

      await Promise.all([
        existing
          ? prisma.userAnswer.update({
              where: { id: existing.id },
              data: { selectedOption, isCorrect, timeSpentSec },
            })
          : prisma.userAnswer.create({
              data: {
                userId,
                questionId,
                practiceSessionId: sessionId,
                selectedOption,
                isCorrect,
                timeSpentSec,
              },
            }),
        correctDelta !== 0
          ? prisma.practiceSession.update({
              where: { id: sessionId },
              data: { correctCount: { increment: correctDelta } },
            })
          : Promise.resolve(),
      ]);

      res.json({
        success: true,
        data: {
          questionId,
          selectedOption,
          correctOption: question.correctOption,
          isCorrect,
          transcript:
            question.transcript || question.questionGroup?.transcript || null,
          explanation: question.explanation,
          tags: question.questionTags.map((qt) => qt.tag),
        },
      });
    } catch (err) {
      next(err);
    }
  }
);

/**
 * POST /api/practice/sessions/:id/complete
 * Finalizes practice session time spent.
 */
router.post(
  '/sessions/:id/complete',
  requireAuth,
  validateBody(completeSessionSchema),
  async (req: AuthRequest, res: Response, next: NextFunction) => {
    try {
      const sessionId = String(req.params.id);
      const userId = req.userId!;
      const { timeSpentSec } = req.body as z.infer<typeof completeSessionSchema>;

      const session = await prisma.practiceSession.findFirst({
        where: { id: sessionId, userId },
      });
      if (!session) {
        throw new AppError('Practice session not found', 404, 'NOT_FOUND');
      }

      const correctCount = await prisma.userAnswer.count({
        where: { practiceSessionId: sessionId, isCorrect: true },
      });

      const updated = await prisma.practiceSession.update({
        where: { id: sessionId },
        data: {
          correctCount,
          timeSpentSec,
          completedAt: new Date(),
        },
      });

      res.json({ success: true, data: updated });
    } catch (err) {
      next(err);
    }
  }
);

/**
 * GET /api/practice/sessions/:id
 */
router.get(
  '/sessions/:id',
  requireAuth,
  async (req: AuthRequest, res: Response, next: NextFunction) => {
    try {
      const sessionId = String(req.params.id);
      const session = await prisma.practiceSession.findFirst({
        where: { id: sessionId, userId: req.userId! },
        include: {
          userAnswers: {
            include: {
              question: {
                include: {
                  options: { orderBy: { label: 'asc' } },
                  explanation: true,
                },
              },
            },
          },
        },
      });

      if (!session) {
        throw new AppError('Practice session not found', 404, 'NOT_FOUND');
      }

      res.json({ success: true, data: session });
    } catch (err) {
      next(err);
    }
  }
);

export default router;
