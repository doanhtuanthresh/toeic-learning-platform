import { Router, Response, NextFunction } from 'express';
import bcrypt from 'bcryptjs';
import { z } from 'zod';
import { prisma } from '../lib/prisma.js';
import { signToken } from '../lib/jwt.js';
import { AuthRequest, requireAuth } from '../middleware/auth.js';
import { validateBody } from '../middleware/validate.js';
import { authRateLimiter } from '../middleware/rateLimit.js';
import { AppError } from '../middleware/errorHandler.js';

const router = Router();

const registerSchema = z.object({
  email: z.string().email().toLowerCase().trim(),
  name: z.string().min(2).max(80).trim(),
  password: z.string().min(6).max(100),
  targetScore: z.number().int().min(10).max(990).optional(),
});

const loginSchema = z.object({
  email: z.string().email().toLowerCase().trim(),
  password: z.string().min(1),
});

const updateProfileSchema = z.object({
  name: z.string().min(2).max(80).trim().optional(),
  targetScore: z.number().int().min(10).max(990).optional(),
  dailyGoal: z.number().int().min(5).max(200).optional(),
});

const changePasswordSchema = z.object({
  currentPassword: z.string().min(1),
  newPassword: z.string().min(6).max(100),
});

router.post(
  '/register',
  authRateLimiter,
  validateBody(registerSchema),
  async (req, res: Response, next: NextFunction) => {
    try {
      const { email, name, password, targetScore } = req.body;
      const existing = await prisma.user.findUnique({ where: { email } });
      if (existing) {
        throw new AppError('Email is already registered', 409, 'EMAIL_EXISTS');
      }

      const passwordHash = await bcrypt.hash(password, 10);
      const user = await prisma.user.create({
        data: {
          email,
          name,
          passwordHash,
          targetScore: targetScore ?? 750,
        },
        select: {
          id: true,
          email: true,
          name: true,
          targetScore: true,
          dailyGoal: true,
          createdAt: true,
        },
      });

      const token = signToken({ userId: user.id, email: user.email });
      res.status(201).json({ success: true, data: { user, token } });
    } catch (err) {
      next(err);
    }
  }
);

router.post(
  '/login',
  authRateLimiter,
  validateBody(loginSchema),
  async (req, res: Response, next: NextFunction) => {
    try {
      const { email, password } = req.body;
      const user = await prisma.user.findUnique({ where: { email } });
      if (!user) {
        throw new AppError('Invalid email or password', 401, 'INVALID_CREDENTIALS');
      }

      const valid = await bcrypt.compare(password, user.passwordHash);
      if (!valid) {
        throw new AppError('Invalid email or password', 401, 'INVALID_CREDENTIALS');
      }

      const token = signToken({ userId: user.id, email: user.email });
      res.json({
        success: true,
        data: {
          user: {
            id: user.id,
            email: user.email,
            name: user.name,
            targetScore: user.targetScore,
            dailyGoal: user.dailyGoal,
            createdAt: user.createdAt,
          },
          token,
        },
      });
    } catch (err) {
      next(err);
    }
  }
);

router.get('/me', requireAuth, async (req: AuthRequest, res: Response, next: NextFunction) => {
  try {
    const user = await prisma.user.findUnique({
      where: { id: req.userId },
      select: {
        id: true,
        email: true,
        name: true,
        targetScore: true,
        dailyGoal: true,
        createdAt: true,
      },
    });
    if (!user) {
      throw new AppError('User not found', 404, 'NOT_FOUND');
    }
    res.json({ success: true, data: user });
  } catch (err) {
    next(err);
  }
});

router.patch(
  '/profile',
  requireAuth,
  validateBody(updateProfileSchema),
  async (req: AuthRequest, res: Response, next: NextFunction) => {
    try {
      const updated = await prisma.user.update({
        where: { id: req.userId },
        data: req.body,
        select: {
          id: true,
          email: true,
          name: true,
          targetScore: true,
          dailyGoal: true,
          createdAt: true,
        },
      });
      res.json({ success: true, data: updated });
    } catch (err) {
      next(err);
    }
  }
);

router.post(
  '/change-password',
  requireAuth,
  validateBody(changePasswordSchema),
  async (req: AuthRequest, res: Response, next: NextFunction) => {
    try {
      const { currentPassword, newPassword } = req.body;
      const user = await prisma.user.findUnique({ where: { id: req.userId } });
      if (!user) {
        throw new AppError('User not found', 404, 'NOT_FOUND');
      }
      const valid = await bcrypt.compare(currentPassword, user.passwordHash);
      if (!valid) {
        throw new AppError('Current password is incorrect', 400, 'WRONG_PASSWORD');
      }
      const passwordHash = await bcrypt.hash(newPassword, 10);
      await prisma.user.update({
        where: { id: req.userId },
        data: { passwordHash },
      });
      res.json({ success: true, data: { message: 'Password updated successfully' } });
    } catch (err) {
      next(err);
    }
  }
);

export default router;
