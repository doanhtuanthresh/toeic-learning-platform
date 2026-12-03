import { Router, Response, NextFunction } from 'express';
import { Difficulty, FlashcardStatus, ReviewRating } from '@prisma/client';
import { z } from 'zod';
import { prisma } from '../lib/prisma.js';
import { calculateNextSm2 } from '../lib/sm2.js';
import { AuthRequest, requireAuth } from '../middleware/auth.js';
import { validateBody } from '../middleware/validate.js';
import { AppError } from '../middleware/errorHandler.js';

const router = Router();

const reviewSchema = z.object({
  vocabularyId: z.string().min(1),
  rating: z.enum(['AGAIN', 'HARD', 'GOOD', 'EASY']).optional(),
  status: z.enum(['NEW', 'LEARNING', 'KNOWN', 'DIFFICULT']).optional(),
  isFavorite: z.boolean().optional(),
});

const createCollectionSchema = z.object({
  name: z.string().min(2).max(80).trim(),
  description: z.string().max(250).optional(),
  topic: z.string().min(2).max(50).default('Custom'),
});

/**
 * GET /api/vocabulary
 */
router.get(
  '/vocabulary',
  requireAuth,
  async (req: AuthRequest, res: Response, next: NextFunction) => {
    try {
      const userId = req.userId!;
      const topic = req.query.topic ? String(req.query.topic) : undefined;
      const difficulty = req.query.difficulty
        ? (String(req.query.difficulty).toUpperCase() as Difficulty)
        : undefined;
      const search = req.query.search ? String(req.query.search).trim() : undefined;
      const collectionId = req.query.collectionId
        ? String(req.query.collectionId)
        : undefined;
      const favoritesOnly = req.query.favorites === 'true';

      const where = {
        ...(topic && topic !== 'ALL' ? { topic } : {}),
        ...(difficulty && ['EASY', 'MEDIUM', 'HARD'].includes(difficulty)
          ? { difficulty }
          : {}),
        ...(search
          ? {
              OR: [
                { word: { contains: search, mode: 'insensitive' as const } },
                { viMeaning: { contains: search, mode: 'insensitive' as const } },
                { enDefinition: { contains: search, mode: 'insensitive' as const } },
              ],
            }
          : {}),
        ...(collectionId
          ? { collectionWords: { some: { collectionId } } }
          : {}),
        ...(favoritesOnly
          ? { flashcardProgress: { some: { userId, isFavorite: true } } }
          : {}),
      };

      const words = await prisma.vocabulary.findMany({
        where,
        orderBy: { word: 'asc' },
        include: {
          flashcardProgress: {
            where: { userId },
            take: 1,
          },
        },
      });

      res.json({
        success: true,
        data: words.map((w) => ({
          ...w,
          progress: w.flashcardProgress[0] ?? null,
          flashcardProgress: undefined,
        })),
      });
    } catch (err) {
      next(err);
    }
  }
);

/**
 * GET /api/vocabulary/:id
 */
router.get(
  '/vocabulary/:id',
  requireAuth,
  async (req: AuthRequest, res: Response, next: NextFunction) => {
    try {
      const id = String(req.params.id);
      const word = await prisma.vocabulary.findUnique({
        where: { id },
        include: {
          flashcardProgress: {
            where: { userId: req.userId! },
            take: 1,
          },
        },
      });
      if (!word) {
        throw new AppError('Vocabulary word not found', 404, 'NOT_FOUND');
      }
      res.json({
        success: true,
        data: {
          ...word,
          progress: word.flashcardProgress[0] ?? null,
          flashcardProgress: undefined,
        },
      });
    } catch (err) {
      next(err);
    }
  }
);

/**
 * POST /api/flashcards/review
 * Updates SM-2 scheduling or manual status/favorite toggle.
 */
router.post(
  '/flashcards/review',
  requireAuth,
  validateBody(reviewSchema),
  async (req: AuthRequest, res: Response, next: NextFunction) => {
    try {
      const userId = req.userId!;
      const { vocabularyId, rating, status, isFavorite } = req.body as z.infer<
        typeof reviewSchema
      >;

      const existing = await prisma.flashcardProgress.findUnique({
        where: { userId_vocabularyId: { userId, vocabularyId } },
      });

      let nextState = {
        repetitions: existing?.repetitions ?? 0,
        intervalDays: existing?.intervalDays ?? 0,
        easeFactor: existing?.easeFactor ?? 2.5,
        status: existing?.status ?? FlashcardStatus.NEW,
        nextReviewAt: existing?.nextReviewAt ?? new Date(),
      };

      if (rating) {
        nextState = calculateNextSm2(nextState, rating as ReviewRating);
        await prisma.flashcardReview.create({
          data: {
            userId,
            vocabularyId,
            rating: rating as ReviewRating,
          },
        });
      }

      if (status) {
        nextState.status = status as FlashcardStatus;
      }

      const progress = await prisma.flashcardProgress.upsert({
        where: { userId_vocabularyId: { userId, vocabularyId } },
        create: {
          userId,
          vocabularyId,
          status: nextState.status,
          isFavorite: isFavorite ?? false,
          repetitions: nextState.repetitions,
          intervalDays: nextState.intervalDays,
          easeFactor: nextState.easeFactor,
          nextReviewAt: nextState.nextReviewAt,
          lastReviewAt: rating ? new Date() : null,
        },
        update: {
          status: nextState.status,
          ...(isFavorite !== undefined ? { isFavorite } : {}),
          repetitions: nextState.repetitions,
          intervalDays: nextState.intervalDays,
          easeFactor: nextState.easeFactor,
          nextReviewAt: nextState.nextReviewAt,
          ...(rating ? { lastReviewAt: new Date() } : {}),
        },
      });

      res.json({ success: true, data: progress });
    } catch (err) {
      next(err);
    }
  }
);

/**
 * GET /api/flashcards/due
 */
router.get(
  '/flashcards/due',
  requireAuth,
  async (req: AuthRequest, res: Response, next: NextFunction) => {
    try {
      const userId = req.userId!;
      const now = new Date();

      const [dueProgress, unseenWords, allProgress, reviews] = await Promise.all([
        prisma.flashcardProgress.findMany({
          where: { userId, nextReviewAt: { lte: now } },
          include: { vocabulary: true },
          orderBy: { nextReviewAt: 'asc' },
          take: 30,
        }),
        prisma.vocabulary.findMany({
          where: { flashcardProgress: { none: { userId } } },
          take: 20,
        }),
        prisma.flashcardProgress.findMany({ where: { userId } }),
        prisma.flashcardReview.findMany({
          where: { userId },
          orderBy: { reviewedAt: 'desc' },
          take: 200,
        }),
      ]);

      const dueCards = [
        ...dueProgress.map((p) => ({ ...p.vocabulary, progress: p })),
        ...unseenWords.map((w) => ({ ...w, progress: null })),
      ];

      const goodOrEasy = reviews.filter(
        (r) => r.rating === 'GOOD' || r.rating === 'EASY'
      ).length;
      const reviewAccuracy =
        reviews.length > 0 ? Math.round((goodOrEasy / reviews.length) * 100) : 0;

      const wordsLearned = allProgress.filter((p) => p.status === 'KNOWN').length;
      const retention =
        allProgress.length > 0
          ? Math.round(
              (allProgress.filter((p) => p.repetitions >= 1).length /
                allProgress.length) *
                100
            )
          : 0;

      res.json({
        success: true,
        data: {
          dueCards,
          stats: {
            wordsLearned,
            wordsDue: dueProgress.length + unseenWords.length,
            reviewAccuracy,
            retention,
            totalReviews: reviews.length,
          },
        },
      });
    } catch (err) {
      next(err);
    }
  }
);

/**
 * GET /api/flashcards/collections
 */
router.get(
  '/flashcards/collections',
  requireAuth,
  async (req: AuthRequest, res: Response, next: NextFunction) => {
    try {
      const userId = req.userId!;
      const collections = await prisma.vocabularyCollection.findMany({
        where: {
          OR: [{ isSystem: true }, { userId }],
        },
        include: {
          _count: { select: { words: true } },
        },
        orderBy: [{ isSystem: 'desc' }, { name: 'asc' }],
      });

      res.json({ success: true, data: collections });
    } catch (err) {
      next(err);
    }
  }
);

/**
 * POST /api/flashcards/collections
 */
router.post(
  '/flashcards/collections',
  requireAuth,
  validateBody(createCollectionSchema),
  async (req: AuthRequest, res: Response, next: NextFunction) => {
    try {
      const { name, description, topic } = req.body as z.infer<
        typeof createCollectionSchema
      >;
      const collection = await prisma.vocabularyCollection.create({
        data: {
          name,
          description,
          topic,
          isSystem: false,
          userId: req.userId!,
        },
        include: { _count: { select: { words: true } } },
      });
      res.status(201).json({ success: true, data: collection });
    } catch (err) {
      next(err);
    }
  }
);

/**
 * POST /api/flashcards/collections/:id/words
 */
router.post(
  '/flashcards/collections/:id/words',
  requireAuth,
  async (req: AuthRequest, res: Response, next: NextFunction) => {
    try {
      const collectionId = String(req.params.id);
      const vocabularyId = String(req.body?.vocabularyId || '');
      const collection = await prisma.vocabularyCollection.findFirst({
        where: { id: collectionId, userId: req.userId! },
      });
      if (!collection) {
        throw new AppError('Custom collection not found', 404, 'NOT_FOUND');
      }

      const existing = await prisma.collectionWord.findUnique({
        where: { collectionId_vocabularyId: { collectionId, vocabularyId } },
      });

      if (existing) {
        await prisma.collectionWord.delete({
          where: { collectionId_vocabularyId: { collectionId, vocabularyId } },
        });
        res.json({ success: true, data: { added: false } });
        return;
      }

      await prisma.collectionWord.create({
        data: { collectionId, vocabularyId },
      });
      res.json({ success: true, data: { added: true } });
    } catch (err) {
      next(err);
    }
  }
);

export default router;
