import type { SrsRating, VocabWord, WordProgress } from '../types';

const MINUTE_MS = 60 * 1000;
const DAY_MS = 24 * 60 * 60 * 1000;

export interface SrsNormalized {
  interval: number;
  easeFactor: number;
  repetitions: number;
  nextReviewAt: number;
}

/**
 * Seamlessly backfills default SRS values for legacy v1 WordProgress records
 * without mutating or losing existing correct/wrong/streak counters.
 */
export function normalizeSrsProgress(progress?: WordProgress): SrsNormalized {
  if (!progress) {
    return {
      interval: 0,
      easeFactor: 2.5,
      repetitions: 0,
      nextReviewAt: 0,
    };
  }
  const easeFactor =
    typeof progress.easeFactor === 'number' && Number.isFinite(progress.easeFactor)
      ? Math.max(1.3, Math.min(3.0, progress.easeFactor))
      : 2.5;
  const repetitions =
    typeof progress.repetitions === 'number' && progress.repetitions >= 0
      ? progress.repetitions
      : Math.max(0, progress.streak || 0);
  const interval =
    typeof progress.interval === 'number' && progress.interval >= 0
      ? progress.interval
      : progress.lastResult === 'wrong'
        ? 0
        : repetitions >= 3
          ? 7
          : repetitions === 2
            ? 3
            : repetitions === 1
              ? 1
              : 0;
  const nextReviewAt =
    typeof progress.nextReviewAt === 'number' && progress.nextReviewAt > 0
      ? progress.nextReviewAt
      : progress.lastReviewedAt
        ? progress.lastReviewedAt + interval * DAY_MS
        : 0;

  return { interval, easeFactor, repetitions, nextReviewAt };
}

/**
 * Three-level SRS calculation:
 * - forgot (忘記): resets repetitions, due in 10 minutes
 * - fuzzy  (模糊): short interval (1 day or 1.2x), gentle ease reduction
 * - easy   (秒答): expands interval (3d -> 7d -> interval * ef * 1.15)
 */
export function calculateNextSrs(
  progress: WordProgress | undefined,
  rating: SrsRating,
  now: number = Date.now()
): {
  nextReviewAt: number;
  interval: number;
  easeFactor: number;
  repetitions: number;
  lastRating: SrsRating;
} {
  const cur = normalizeSrsProgress(progress);

  if (rating === 'forgot') {
    const easeFactor = Number(Math.max(1.3, cur.easeFactor - 0.2).toFixed(2));
    return {
      interval: 0,
      easeFactor,
      repetitions: 0,
      nextReviewAt: now + 10 * MINUTE_MS,
      lastRating: 'forgot',
    };
  }

  if (rating === 'fuzzy') {
    const easeFactor = Number(Math.max(1.3, cur.easeFactor - 0.1).toFixed(2));
    const repetitions = Math.max(1, cur.repetitions);
    const interval =
      cur.interval <= 0
        ? 1
        : Math.max(1, Math.min(14, Math.round(cur.interval * 1.2)));
    return {
      interval,
      easeFactor,
      repetitions,
      nextReviewAt: now + interval * DAY_MS,
      lastRating: 'fuzzy',
    };
  }

  // rating === 'easy'
  const easeFactor = Number(Math.min(3.0, cur.easeFactor + 0.1).toFixed(2));
  const repetitions = cur.repetitions + 1;
  let interval: number;
  if (cur.repetitions === 0) {
    interval = 3;
  } else if (cur.repetitions === 1) {
    interval = 7;
  } else {
    interval = Math.max(cur.interval + 2, Math.round(cur.interval * easeFactor * 1.15));
  }
  interval = Math.min(180, interval);

  return {
    interval,
    easeFactor,
    repetitions,
    nextReviewAt: now + interval * DAY_MS,
    lastRating: 'easy',
  };
}

export function previewSrsIntervalLabel(
  progress: WordProgress | undefined,
  rating: SrsRating
): string {
  if (rating === 'forgot') return '本輪重出';
  const res = calculateNextSrs(progress, rating);
  if (res.interval < 1) return '今天';
  if (res.interval === 1) return '1 天後';
  if (res.interval < 30) return `${res.interval} 天後`;
  const months = Math.round(res.interval / 30);
  return `${months} 個月後`;
}

export function isWordDueForReview(progress?: WordProgress, now: number = Date.now()): boolean {
  if (!progress) return false;
  if (progress.correctCount === 0 && progress.wrongCount === 0) return false;
  if (progress.lastResult === 'wrong' || progress.lastRating === 'forgot') return true;
  const srs = normalizeSrsProgress(progress);
  return srs.nextReviewAt <= now;
}

export function getDueSrsWords(
  allWords: VocabWord[],
  progressMap: Record<string, WordProgress>,
  now: number = Date.now()
): VocabWord[] {
  return allWords
    .filter((w) => isWordDueForReview(progressMap[w.id], now))
    .sort((a, b) => {
      const srsA = normalizeSrsProgress(progressMap[a.id]);
      const srsB = normalizeSrsProgress(progressMap[b.id]);
      return srsA.nextReviewAt - srsB.nextReviewAt;
    });
}
