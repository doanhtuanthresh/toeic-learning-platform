import { Router, Response, NextFunction } from 'express';
import { Difficulty } from '@prisma/client';
import { z } from 'zod';
import { prisma } from '../lib/prisma.js';
import { AuthRequest, requireAuth } from '../middleware/auth.js';
import { validateBody } from '../middleware/validate.js';
import { AppError } from '../middleware/errorHandler.js';

const router = Router();

/**
 * GET /api/questions
 * Supports filtering by part, difficulty, topic, random, and pagination.
 * Does NOT expose correctOption when mode=practice_blind; returns questions for study.
 */
router.get('/', requireAuth, async (req: AuthRequest, res: Response, next: NextFunction) => {
  try {
    const part = req.query.part ? parseInt(String(req.query.part), 10) : undefined;
    const difficulty = req.query.difficulty
      ? (String(req.query.difficulty).toUpperCase() as Difficulty)
      : undefined;
    const topic = req.query.topic ? String(req.query.topic) : undefined;
    const random = req.query.random === 'true';
    const page = Math.max(1, parseInt(String(req.query.page || '1'), 10));
    const limit = Math.min(50, Math.max(1, parseInt(String(req.query.limit || '10'), 10)));

    const where = {
      ...(part && !Number.isNaN(part) ? { part } : {}),
      ...(difficulty && ['EASY', 'MEDIUM', 'HARD'].includes(difficulty)
        ? { difficulty }
        : {}),
      ...(topic && topic !== 'ALL' ? { topic } : {}),
    };

    const total = await prisma.question.count({ where });
    let questions = await prisma.question.findMany({
      where,
      skip: random ? 0 : (page - 1) * limit,
      take: random ? Math.min(total, 50) : limit,
      orderBy: [{ part: 'asc' }, { questionNumber: 'asc' }],
      select: {
        id: true,
        part: true,
        questionNumber: true,
        questionType: true,
        difficulty: true,
        topic: true,
        prompt: true,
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
            audioAsset: { select: { url: true, mimeType: true, durationS: true } },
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

    if (random && questions.length > limit) {
      questions = questions.sort(() => Math.random() - 0.5).slice(0, limit);
    }

    res.json({
      success: true,
      data: {
        items: questions,
        pagination: {
          page,
          limit,
          total,
          totalPages: Math.ceil(total / limit),
        },
      },
    });
  } catch (err) {
    next(err);
  }
});

router.get('/topics', requireAuth, async (_req: AuthRequest, res: Response, next: NextFunction) => {
  try {
    const topics = await prisma.question.findMany({
      distinct: ['topic'],
      select: { topic: true },
      orderBy: { topic: 'asc' },
    });
    res.json({ success: true, data: topics.map((t) => t.topic) });
  } catch (err) {
    next(err);
  }
});

router.get('/:id', requireAuth, async (req: AuthRequest, res: Response, next: NextFunction) => {
  try {
    const id = String(req.params.id);
    const question = await prisma.question.findUnique({
      where: { id },
      select: {
        id: true,
        part: true,
        questionNumber: true,
        questionType: true,
        difficulty: true,
        topic: true,
        prompt: true,
        source: true,
        license: true,
        audioAsset: true,
        imageAsset: true,
        questionGroup: {
          select: {
            id: true,
            part: true,
            title: true,
            passageText: true,
            passageType: true,
            audioAsset: true,
            imageAsset: true,
          },
        },
        options: { orderBy: { label: 'asc' } },
        questionTags: { select: { tag: true } },
      },
    });
    if (!question) {
      throw new AppError('Question not found', 404, 'NOT_FOUND');
    }
    res.json({ success: true, data: question });
  } catch (err) {
    next(err);
  }
});

const importQuestionsSchema = z.object({
  questions: z.array(
    z.object({
      part: z.number().int().min(1).max(7),
      questionNumber: z.number().int().min(1).optional(),
      questionType: z.string().min(1),
      difficulty: z.enum(['EASY', 'MEDIUM', 'HARD']).default('MEDIUM'),
      topic: z.string().min(1).default('Business'),
      prompt: z.string().min(1),
      transcript: z.string().optional(),
      correctOption: z.enum(['A', 'B', 'C', 'D']),
      source: z.string().default('JSON Import'),
      license: z.string().default('CC-BY-4.0'),
      options: z
        .array(
          z.object({
            label: z.enum(['A', 'B', 'C', 'D']),
            content: z.string().min(1),
          })
        )
        .min(3)
        .max(4),
      explanation: z.object({
        summary: z.string().min(1),
        distractorAnalysis: z.record(z.string()).default({}),
        grammarNote: z.string().optional(),
        vocabularyNote: z.string().optional(),
        viSummary: z.string().optional(),
      }),
      tags: z.array(z.string()).default([]),
    })
  ),
});

/**
 * POST /api/questions/import
 * Supports importing legally reusable TOEIC-style questions via JSON.
 */
router.post(
  '/import',
  requireAuth,
  validateBody(importQuestionsSchema),
  async (req: AuthRequest, res: Response, next: NextFunction) => {
    try {
      const { questions } = req.body as z.infer<typeof importQuestionsSchema>;
      let createdCount = 0;

      for (const q of questions) {
        await prisma.question.create({
          data: {
            part: q.part,
            questionNumber: q.questionNumber ?? 1,
            questionType: q.questionType,
            difficulty: q.difficulty,
            topic: q.topic,
            prompt: q.prompt,
            transcript: q.transcript,
            correctOption: q.correctOption,
            source: q.source,
            license: q.license,
            options: {
              create: q.options,
            },
            explanation: {
              create: {
                summary: q.explanation.summary,
                distractorAnalysis: q.explanation.distractorAnalysis,
                grammarNote: q.explanation.grammarNote,
                vocabularyNote: q.explanation.vocabularyNote,
                viSummary: q.explanation.viSummary,
              },
            },
          },
        });
        createdCount++;
      }

      res.status(201).json({
        success: true,
        data: { imported: createdCount },
      });
    } catch (err) {
      next(err);
    }
  }
);

/**
 * POST /api/questions/:id/save
 * Save or unsave a question to user's saved_questions.
 */
router.post(
  '/:id/save',
  requireAuth,
  async (req: AuthRequest, res: Response, next: NextFunction) => {
    try {
      const questionId = String(req.params.id);
      const userId = req.userId!;
      const existing = await prisma.savedQuestion.findUnique({
        where: { userId_questionId: { userId, questionId } },
      });

      if (existing) {
        await prisma.savedQuestion.delete({ where: { id: existing.id } });
        res.json({ success: true, data: { saved: false } });
        return;
      }

      await prisma.savedQuestion.create({
        data: { userId, questionId, note: req.body?.note },
      });
      res.json({ success: true, data: { saved: true } });
    } catch (err) {
      next(err);
    }
  }
);

export default router;
