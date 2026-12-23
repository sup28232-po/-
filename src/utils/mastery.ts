import type { MasteryLevel, WordProgress } from '../types';

export function getMasteryLevel(progress?: WordProgress): MasteryLevel {
  if (!progress || (progress.correctCount === 0 && progress.wrongCount === 0)) {
    return 'unlearned';
  }
  const total = progress.correctCount + progress.wrongCount;
  const accuracy = progress.correctCount / total;

  if (progress.correctCount >= 3 && progress.streak >= 2 && accuracy >= 0.75) {
    return 'mastered';
  }
  if (progress.lastResult === 'wrong' || accuracy < 0.5 || progress.streak === 0) {
    return 'needs-work';
  }
  return 'familiar';
}

export const MASTERY_META: Record<
  MasteryLevel,
  { label: string; className: string; dotClass: string }
> = {
  unlearned: {
    label: '未學習',
    className:
      'bg-slate-100 text-slate-600 border-slate-200 dark:bg-slate-800 dark:text-slate-300 dark:border-slate-700',
    dotClass: 'bg-slate-400',
  },
  'needs-work': {
    label: '需加強',
    className:
      'bg-rose-50 text-rose-700 border-rose-200 dark:bg-rose-950/60 dark:text-rose-300 dark:border-rose-800/70',
    dotClass: 'bg-rose-500',
  },
  familiar: {
    label: '熟悉',
    className:
      'bg-amber-50 text-amber-700 border-amber-200 dark:bg-amber-950/60 dark:text-amber-300 dark:border-amber-800/70',
    dotClass: 'bg-amber-500',
  },
  mastered: {
    label: '已精熟',
    className:
      'bg-emerald-50 text-emerald-700 border-emerald-200 dark:bg-emerald-950/60 dark:text-emerald-300 dark:border-emerald-800/70',
    dotClass: 'bg-emerald-500',
  },
};
