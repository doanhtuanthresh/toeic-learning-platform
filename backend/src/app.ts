import express from 'express';
import cors from 'cors';
import helmet from 'helmet';
import { env } from './config/env.js';
import { apiRateLimiter } from './middleware/rateLimit.js';
import { errorHandler } from './middleware/errorHandler.js';

import authRoutes from './routes/auth.routes.js';
import testsRoutes from './routes/tests.routes.js';
import questionsRoutes from './routes/questions.routes.js';
import practiceRoutes from './routes/practice.routes.js';
import flashcardsRoutes from './routes/flashcards.routes.js';
import analyticsRoutes from './routes/analytics.routes.js';
import historyRoutes from './routes/history.routes.js';

export function createApp() {
  const app = express();

  app.use(helmet({ crossOriginResourcePolicy: { policy: 'cross-origin' } }));
  app.use(
    cors({
      origin: env.corsOrigin.split(',').map((s) => s.trim()),
      credentials: true,
    })
  );
  app.use(express.json({ limit: '5mb' }));
  app.use('/api', apiRateLimiter);

  app.get('/api/health', (_req, res) => {
    res.json({
      success: true,
      data: {
        status: 'ok',
        timestamp: new Date().toISOString(),
        environment: env.nodeEnv,
      },
    });
  });

  app.use('/api/auth', authRoutes);
  app.use('/api/tests', testsRoutes);
  app.use('/api', testsRoutes); // mounts /api/attempts/:id/progress, /api/attempts/:id/submit, /api/attempts/:id/result
  app.use('/api/questions', questionsRoutes);
  app.use('/api/practice', practiceRoutes);
  app.use('/api', flashcardsRoutes); // mounts /api/vocabulary/* and /api/flashcards/*
  app.use('/api/analytics', analyticsRoutes);
  app.use('/api/history', historyRoutes);

  app.use((_req, res) => {
    res.status(404).json({
      success: false,
      error: { message: 'Endpoint not found', code: 'NOT_FOUND' },
    });
  });

  app.use(errorHandler);

  return app;
}

export const app = createApp();
