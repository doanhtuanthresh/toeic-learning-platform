/**
 * Configurable TOEIC Listening & Reading raw-to-scaled score estimation table.
 *
 * IMPORTANT: Official ETS TOEIC scaled scoring uses proprietary equating tables
 * that vary by test form and are not a fixed linear formula. The table below is
 * a configurable approximation for educational estimation only and is NOT an
 * official ETS score.
 */

export interface ScaledScoreConfig {
  listeningAnchors: Array<[number, number]>;
  readingAnchors: Array<[number, number]>;
  disclaimer: string;
}

export const DEFAULT_TOEIC_SCORING_CONFIG: ScaledScoreConfig = {
  disclaimer:
    'Estimated TOEIC score based on a configurable raw-to-scaled conversion table. Not an official ETS score.',
  // [rawCorrect (0..100), scaledScore (5..495)]
  listeningAnchors: [
    [0, 5],
    [10, 20],
    [20, 55],
    [30, 100],
    [40, 155],
    [50, 215],
    [60, 275],
    [70, 335],
    [80, 395],
    [90, 455],
    [96, 495],
    [100, 495],
  ],
  readingAnchors: [
    [0, 5],
    [10, 15],
    [20, 45],
    [30, 90],
    [40, 145],
    [50, 205],
    [60, 265],
    [70, 325],
    [80, 385],
    [90, 445],
    [98, 495],
    [100, 495],
  ],
};

function interpolateScaledScore(
  rawScore: number,
  maxRaw: number,
  anchors: Array<[number, number]>
): number {
  if (maxRaw <= 0) return 5;
  const normalizedRaw = Math.max(0, Math.min(100, (rawScore / maxRaw) * 100));

  for (let i = 0; i < anchors.length - 1; i++) {
    const [r1, s1] = anchors[i];
    const [r2, s2] = anchors[i + 1];
    if (normalizedRaw >= r1 && normalizedRaw <= r2) {
      const ratio = r2 === r1 ? 0 : (normalizedRaw - r1) / (r2 - r1);
      const rawScaled = s1 + ratio * (s2 - s1);
      // Round to nearest 5, bounded between 5 and 495
      return Math.max(5, Math.min(495, Math.round(rawScaled / 5) * 5));
    }
  }
  return 5;
}

export function estimateToeicScores(
  listeningRaw: number,
  listeningMax: number,
  readingRaw: number,
  readingMax: number,
  config: ScaledScoreConfig = DEFAULT_TOEIC_SCORING_CONFIG
) {
  const estimatedListening = interpolateScaledScore(
    listeningRaw,
    listeningMax,
    config.listeningAnchors
  );
  const estimatedReading = interpolateScaledScore(
    readingRaw,
    readingMax,
    config.readingAnchors
  );

  return {
    estimatedListening,
    estimatedReading,
    estimatedTotal: estimatedListening + estimatedReading,
    isEstimate: true,
    disclaimer: config.disclaimer,
  };
}
