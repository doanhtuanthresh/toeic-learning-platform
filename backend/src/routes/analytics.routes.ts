import { Router, Response, NextFunction } from 'express';
import { prisma } from '../lib/prisma.js';
import { AuthRequest, requireAuth } from '../middleware/auth.js';
import {
  getDashboardAnalytics,
  getMistakeAnalytics,
} from '../services/analytics.service.js';
import { aiExplanationService } from '../services/aiExplanation.service.js';
import { AppError } from '../middleware/errorHandler.js';

const router = Router();

router.get(
  '/dashboard',
  requireAuth,
  async (req: AuthRequest, res: Response, next: NextFunction) => {
    try {
      const data = await getDashboardAnalytics(req.userId!);
      res.json({ success: true, data });
    } catch (err) {
      next(err);
    }
  }
);

router.get(
  '/performance',
  requireAuth,
  async (req: AuthRequest, res: Response, next: NextFunction) => {
    try {
      const data = await getDashboardAnalytics(req.userId!);
      res.json({
        success: true,
        data: {
          partPerformance: data.partPerformance,
          scoreProgression: data.scoreProgression,
          weakestCategories: data.weakestCategories,
          strongestCategories: data.strongestCategories,
        },
      });
    } catch (err) {
      next(err);
    }
  }
);

router.get(
  '/mistakes',
  requireAuth,
  async (req: AuthRequest, res: Response, next: NextFunction) => {
    try {
      const data = await getMistakeAnalytics(req.userId!);
      res.json({ success: true, data });
    } catch (err) {
      next(err);
    }
  }
);

router.post(
  '/mistakes/:answerId/explain',
  requireAuth,
  async (req: AuthRequest, res: Response, next: NextFunction) => {
    try {
      const answerId = String(req.params.answerId);
      const ans = await prisma.userAnswer.findFirst({
        where: { id: answerId, userId: req.userId! },
        include: {
          question: {
            include: {
              options: { orderBy: { label: 'asc' } },
              explanation: true,
            },
          },
        },
      });

      if (!ans) {
        throw new AppError('Answer record not found', 404, 'NOT_FOUND');
      }

      const explanation = await aiExplanationService.explainMistake({
        questionPrompt: ans.question.prompt,
        part: ans.question.part,
        selectedOption: ans.selectedOption,
        correctOption: ans.question.correctOption,
        options: ans.question.options,
        storedSummary: ans.question.explanation?.summary,
        storedDistractorAnalysis:
          (ans.question.explanation?.distractorAnalysis as Record<
            string,
            string
          >) ?? null,
        grammarNote: ans.question.explanation?.grammarNote,
        vocabularyNote: ans.question.explanation?.vocabularyNote,
        viSummary: ans.question.explanation?.viSummary,
      });

      res.json({ success: true, data: explanation });
    } catch (err) {
      next(err);
    }
  }
);

export default router;
