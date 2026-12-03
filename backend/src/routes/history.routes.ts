import { Router, Response, NextFunction } from 'express';
import { prisma } from '../lib/prisma.js';
import { AuthRequest, requireAuth } from '../middleware/auth.js';

const router = Router();

router.get(
  '/',
  requireAuth,
  async (req: AuthRequest, res: Response, next: NextFunction) => {
    try {
      const userId = req.userId!;

      const [practiceSessions, testAttempts, savedQuestions, flashcardReviews] =
        await Promise.all([
          prisma.practiceSession.findMany({
            where: { userId },
            orderBy: { completedAt: 'desc' },
            take: 50,
          }),
          prisma.testAttempt.findMany({
            where: { userId },
            include: {
              test: { select: { id: true, title: true, totalQuestions: true } },
            },
            orderBy: { startedAt: 'desc' },
            take: 50,
          }),
          prisma.savedQuestion.findMany({
            where: { userId },
            include: {
              question: {
                include: {
                  options: { orderBy: { label: 'asc' } },
                  explanation: true,
                },
              },
            },
            orderBy: { savedAt: 'desc' },
            take: 50,
          }),
          prisma.flashcardReview.findMany({
            where: { userId },
            include: {
              vocabulary: {
                select: { id: true, word: true, viMeaning: true, topic: true },
              },
            },
            orderBy: { reviewedAt: 'desc' },
            take: 50,
          }),
        ]);

      res.json({
        success: true,
        data: {
          practiceSessions,
          testAttempts,
          savedQuestions,
          flashcardReviews,
        },
      });
    } catch (err) {
      next(err);
    }
  }
);

export default router;
