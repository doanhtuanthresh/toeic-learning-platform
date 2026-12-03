import test from 'node:test';
import assert from 'node:assert/strict';
import http from 'node:http';
import { estimateToeicScores } from '../src/config/scoring.js';
import { calculateNextSm2 } from '../src/lib/sm2.js';
import { signToken, verifyToken } from '../src/lib/jwt.js';
import { aiExplanationService } from '../src/services/aiExplanation.service.js';
import { app } from '../src/app.js';

test('estimateToeicScores returns bounded estimated scores with disclaimer', () => {
  const zero = estimateToeicScores(0, 100, 0, 100);
  assert.equal(zero.estimatedListening, 5);
  assert.equal(zero.estimatedReading, 5);
  assert.equal(zero.estimatedTotal, 10);
  assert.equal(zero.isEstimate, true);
  assert.ok(zero.disclaimer.includes('Not an official ETS score'));

  const perfect = estimateToeicScores(100, 100, 100, 100);
  assert.equal(perfect.estimatedListening, 495);
  assert.equal(perfect.estimatedReading, 495);
  assert.equal(perfect.estimatedTotal, 990);

  const mid = estimateToeicScores(60, 100, 60, 100);
  assert.equal(mid.estimatedListening, 275);
  assert.equal(mid.estimatedReading, 265);
  assert.equal(mid.estimatedTotal, 540);
});

test('calculateNextSm2 schedules intervals and resets on AGAIN', () => {
  const now = new Date('2026-01-01T00:00:00Z');
  const firstGood = calculateNextSm2(
    { repetitions: 0, intervalDays: 0, easeFactor: 2.5 },
    'GOOD',
    now
  );
  assert.equal(firstGood.repetitions, 1);
  assert.equal(firstGood.intervalDays, 1);

  const secondGood = calculateNextSm2(firstGood, 'GOOD', now);
  assert.equal(secondGood.repetitions, 2);
  assert.equal(secondGood.intervalDays, 6);

  const resetAgain = calculateNextSm2(secondGood, 'AGAIN', now);
  assert.equal(resetAgain.repetitions, 0);
  assert.equal(resetAgain.intervalDays, 1);
  assert.equal(resetAgain.status, 'DIFFICULT');
  assert.ok(resetAgain.easeFactor >= 1.3);
});

test('JWT signToken and verifyToken round-trip and reject invalid tokens', () => {
  const token = signToken({ userId: 'user_123', email: 'test@example.com' });
  const decoded = verifyToken(token);
  assert.equal(decoded.userId, 'user_123');
  assert.equal(decoded.email, 'test@example.com');
  assert.throws(() => verifyToken('invalid.jwt.token'));
});

test('aiExplanationService returns structured fallback explanation', async () => {
  const res = await aiExplanationService.explainMistake({
    questionPrompt: 'The report must be _______ by Friday.',
    part: 5,
    selectedOption: 'A',
    correctOption: 'B',
    options: [
      { label: 'A', content: 'submit' },
      { label: 'B', content: 'submitted' },
    ],
    storedSummary: 'Passive voice requires past participle.',
    grammarNote: 'be + V3/ed',
  });
  assert.equal(res.provider, 'structured-local');
  assert.ok(res.comparison.includes('(B)'));
  assert.ok(res.grammarRuleVi.includes('be + V3/ed'));
});

test('Express API /api/health returns 200 and protected routes enforce 401', async () => {
  const server = http.createServer(app);
  await new Promise<void>((resolve) => server.listen(0, resolve));
  const addr = server.address() as { port: number };
  const baseUrl = `http://127.0.0.1:${addr.port}`;

  try {
    const healthRes = await fetch(`${baseUrl}/api/health`);
    assert.equal(healthRes.status, 200);
    const healthJson = (await healthRes.json()) as any;
    assert.equal(healthJson.success, true);
    assert.equal(healthJson.data.status, 'ok');

    const protectedRes = await fetch(`${baseUrl}/api/analytics/dashboard`);
    assert.equal(protectedRes.status, 401);
  } finally {
    await new Promise<void>((resolve) => server.close(() => resolve()));
  }
});
