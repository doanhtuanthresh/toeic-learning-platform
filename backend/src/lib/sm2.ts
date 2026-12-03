import { FlashcardStatus, ReviewRating } from '@prisma/client';

export interface Sm2State {
  repetitions: number;
  intervalDays: number;
  easeFactor: number;
  status: FlashcardStatus;
  nextReviewAt: Date;
}

const RATING_QUALITY: Record<ReviewRating, number> = {
  AGAIN: 1,
  HARD: 3,
  GOOD: 4,
  EASY: 5,
};

/**
 * SM-2-style spaced repetition scheduler.
 */
export function calculateNextSm2(
  current: {
    repetitions: number;
    intervalDays: number;
    easeFactor: number;
  },
  rating: ReviewRating,
  now: Date = new Date()
): Sm2State {
  const quality = RATING_QUALITY[rating];
  let repetitions = current.repetitions;
  let intervalDays = current.intervalDays;
  let easeFactor = current.easeFactor;

  if (quality < 3) {
    repetitions = 0;
    intervalDays = 1;
  } else {
    if (repetitions === 0) {
      intervalDays = 1;
    } else if (repetitions === 1) {
      intervalDays = 6;
    } else {
      intervalDays = Math.round(intervalDays * easeFactor);
    }
    repetitions += 1;

    if (rating === 'HARD') {
      intervalDays = Math.max(1, Math.round(intervalDays * 0.8));
    } else if (rating === 'EASY') {
      intervalDays = Math.round(intervalDays * 1.3);
    }
  }

  easeFactor =
    easeFactor + (0.1 - (5 - quality) * (0.08 + (5 - quality) * 0.02));
  if (easeFactor < 1.3) {
    easeFactor = 1.3;
  }

  let status: FlashcardStatus = FlashcardStatus.LEARNING;
  if (rating === 'AGAIN') {
    status = FlashcardStatus.DIFFICULT;
  } else if (repetitions >= 3 && intervalDays >= 14) {
    status = FlashcardStatus.KNOWN;
  } else if (rating === 'HARD') {
    status = FlashcardStatus.DIFFICULT;
  }

  const nextReviewAt = new Date(now.getTime() + intervalDays * 24 * 60 * 60 * 1000);

  return {
    repetitions,
    intervalDays,
    easeFactor: Number(easeFactor.toFixed(2)),
    status,
    nextReviewAt,
  };
}
