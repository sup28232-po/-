import React from 'react';
import {
  AlertCircle,
  Award,
  CheckCircle2,
  Clock,
  Flame,
  RotateCcw,
  Scissors,
  Sparkles,
  Target,
} from 'lucide-react';
import { useApp } from '../../context/AppContext';
import type { SessionResult } from '../../types';
import { formatDuration } from '../../utils/date';
import { SpeakButton } from '../common/SpeakButton';

interface SessionSummaryProps {
  result: SessionResult;
  onRetryAll: () => void;
  onRetryWrongOnly: (wrongWordIds: string[]) => void;
  onExit: () => void;
}

export const SessionSummary: React.FC<SessionSummaryProps> = ({
  result,
  onRetryAll,
  onRetryWrongOnly,
  onExit,
}) => {
  const { data, wordMap, removeFromMistakes, pushToast } = useApp();

  const accuracy =
    result.total > 0 ? Math.round((result.correct / result.total) * 100) : 0;

  const wrongWords = result.wrongWordIds
    .map((id) => wordMap.get(id))
    .filter((w): w is NonNullable<typeof w> => Boolean(w));

  const remainingGraduates = result.graduatedCandidateIds
    .filter((id) => Boolean(data.mistakes[id]))
    .map((id) => wordMap.get(id))
    .filter((w): w is NonNullable<typeof w> => Boolean(w));

  const handleGraduateAll = () => {
    remainingGraduates.forEach((w) => removeFromMistakes(w.id));
    pushToast(`已將 ${remainingGraduates.length} 個連續答對單字移出錯題本！`, 'success');
  };

  return (
    <div className="mx-auto max-w-2xl space-y-5 px-1 pb-8">
      {/* All-Cleared Retry Round Celebration */}
      {result.isRetryRound && wrongWords.length === 0 && (
        <div className="rounded-2xl border border-emerald-300 bg-gradient-to-r from-emerald-600 to-teal-500 p-5 text-white shadow-lg">
          <div className="flex items-center gap-3">
            <div className="flex h-12 w-12 shrink-0 items-center justify-center rounded-2xl bg-white/20 backdrop-blur">
              <Flame className="h-7 w-7 text-white" />
            </div>
            <div>
              <p className="text-xs font-semibold tracking-wide text-emerald-100 uppercase">
                本輪錯題回馬槍成功！
              </p>
              <h2 className="text-lg font-extrabold">太讚了！這批錯題已全數過關 🎉</h2>
              <p className="text-xs text-emerald-50">
                立刻複習答錯的單字能大幅強化短期轉長期記憶。
              </p>
            </div>
          </div>
        </div>
      )}

      {/* Weekly Challenge Completed Celebration */}
      {result.weeklyJustCompleted && (
        <div className="relative overflow-hidden rounded-2xl border border-teal-300 bg-gradient-to-r from-sky-600 to-teal-500 p-5 text-white shadow-lg">
          <div className="flex items-center gap-3">
            <div className="flex h-12 w-12 shrink-0 items-center justify-center rounded-2xl bg-white/20 backdrop-blur">
              <Award className="h-7 w-7 text-white" />
            </div>
            <div>
              <p className="text-xs font-semibold tracking-wide text-emerald-100 uppercase">
                每週 7000 單挑戰達成！
              </p>
              <h2 className="text-lg font-extrabold">
                太棒了！本週 10 個 L5/L6 單字已全數掌握 🎉
              </h2>
              <p className="text-xs text-emerald-50">
                系統已為你頒發本週挑戰里程碑徽章，繼續保持連續打卡吧！
              </p>
            </div>
          </div>
        </div>
      )}

      {/* Main Summary Card */}
      <div className="rounded-3xl border border-slate-200/90 bg-white p-5 shadow-xs sm:p-6 dark:border-slate-800 dark:bg-[#111E33]">
        <div className="text-center">
          <div className="mx-auto mb-3 flex h-14 w-14 items-center justify-center rounded-2xl bg-sky-50 text-sky-600 dark:bg-sky-950/70 dark:text-sky-400">
            <Sparkles className="h-7 w-7" />
          </div>
          <p className="text-xs font-semibold text-sky-600 dark:text-sky-400">
            {result.scopeLabel}
          </p>
          <h2 className="mt-1 text-2xl font-extrabold text-slate-900 dark:text-white">
            本輪練習完成！
          </h2>
        </div>

        {/* Instant Wrong-Words Retry Banner (回馬槍) */}
        {wrongWords.length > 0 && (
          <div className="mt-5 rounded-2xl border border-rose-300 bg-gradient-to-r from-rose-50 to-orange-50/70 p-4 dark:border-rose-800/80 dark:from-rose-950/50 dark:to-rose-950/20">
            <div className="flex flex-col justify-between gap-3 sm:flex-row sm:items-center">
              <div>
                <p className="text-sm font-extrabold text-rose-700 dark:text-rose-300">
                  🔥 本輪錯題即時回馬槍（尚餘 {wrongWords.length} 題未過關）
                </p>
                <p className="mt-0.5 text-xs text-rose-600/90 dark:text-rose-300/80">
                  趁印象最新鮮，立即針對本輪答錯／按「忘記」的單字反覆重刷直到全對！
                </p>
              </div>
              <button
                type="button"
                onClick={() => onRetryWrongOnly(result.wrongWordIds)}
                className="inline-flex shrink-0 items-center justify-center gap-2 rounded-xl bg-rose-600 px-4 py-2.5 text-xs font-extrabold text-white shadow-sm transition hover:bg-rose-700"
              >
                <RotateCcw className="h-4 w-4" />
                立即重刷本輪錯題（{wrongWords.length} 題）
              </button>
            </div>
          </div>
        )}

        {/* Metrics */}
        <div className="mt-5 grid grid-cols-3 gap-2.5 sm:gap-3">
          <div className="rounded-xl border border-slate-200 bg-slate-50/70 p-3 text-center dark:border-slate-800 dark:bg-slate-800/40">
            <div className="flex items-center justify-center gap-1 text-xs text-slate-500 dark:text-slate-400">
              <Target className="h-3.5 w-3.5 text-emerald-500" />
              答對率
            </div>
            <p className="mt-1 text-2xl font-extrabold text-slate-900 dark:text-white">
              {accuracy}%
            </p>
          </div>

          <div className="rounded-xl border border-slate-200 bg-slate-50/70 p-3 text-center dark:border-slate-800 dark:bg-slate-800/40">
            <div className="flex items-center justify-center gap-1 text-xs text-slate-500 dark:text-slate-400">
              <CheckCircle2 className="h-3.5 w-3.5 text-sky-500" />
              過關／總題數
            </div>
            <p className="mt-1 text-2xl font-extrabold text-slate-900 dark:text-white">
              {result.correct}
              <span className="text-sm font-medium text-slate-400"> / {result.total}</span>
            </p>
          </div>

          <div className="rounded-xl border border-slate-200 bg-slate-50/70 p-3 text-center dark:border-slate-800 dark:bg-slate-800/40">
            <div className="flex items-center justify-center gap-1 text-xs text-slate-500 dark:text-slate-400">
              <Clock className="h-3.5 w-3.5 text-cyan-500" />
              本次耗時
            </div>
            <p className="mt-1 text-lg font-extrabold text-slate-900 dark:text-white">
              {formatDuration(result.durationMs)}
            </p>
          </div>
        </div>

        {/* Auto-graduation prompt */}
        {remainingGraduates.length > 0 && (
          <div className="mt-5 rounded-xl border border-emerald-200 bg-emerald-50/80 p-4 dark:border-emerald-900/60 dark:bg-emerald-950/30">
            <div className="flex flex-col justify-between gap-2 sm:flex-row sm:items-center">
              <div>
                <p className="flex items-center gap-1.5 text-sm font-bold text-emerald-800 dark:text-emerald-200">
                  <Scissors className="h-4 w-4" />
                  斬詞提示：{remainingGraduates.length} 字在錯題複習中已連續答對 2 次
                </p>
                <p className="text-xs text-emerald-700/90 dark:text-emerald-300/80">
                  建議移出錯題本，把時間留給真正不熟的單字！
                </p>
              </div>
              <button
                type="button"
                onClick={handleGraduateAll}
                className="shrink-0 rounded-xl bg-emerald-600 px-3 py-1.5 text-xs font-semibold text-white transition hover:bg-emerald-700"
              >
                一鍵全數移出
              </button>
            </div>
            <div className="mt-3 flex flex-wrap gap-2">
              {remainingGraduates.map((w) => (
                <button
                  key={w.id}
                  type="button"
                  onClick={() => {
                    removeFromMistakes(w.id);
                    pushToast(`已將「${w.word}」移出錯題本`, 'success');
                  }}
                  className="inline-flex items-center gap-1.5 rounded-lg border border-emerald-300 bg-white px-2.5 py-1 text-xs font-semibold text-emerald-800 transition hover:bg-emerald-100 dark:border-emerald-800 dark:bg-slate-900 dark:text-emerald-300"
                >
                  <span>{w.word}</span>
                  <span className="text-[10px] opacity-75">移出</span>
                </button>
              ))}
            </div>
          </div>
        )}

        {/* Wrong Words List */}
        {wrongWords.length > 0 && (
          <div className="mt-5">
            <h3 className="mb-2.5 flex items-center gap-1.5 text-sm font-bold text-rose-600 dark:text-rose-400">
              <AlertCircle className="h-4 w-4" />
              本輪待加強單字 ({wrongWords.length})（已自動收入錯題本）
            </h3>
            <div className="max-h-56 space-y-2 overflow-y-auto pr-1">
              {wrongWords.map((w) => (
                <div
                  key={w.id}
                  className="flex items-center justify-between gap-3 rounded-xl border border-rose-200/70 bg-rose-50/40 px-3.5 py-2.5 dark:border-rose-900/50 dark:bg-rose-950/20"
                >
                  <div className="min-w-0">
                    <div className="flex items-center gap-2">
                      <span className="font-bold text-slate-900 dark:text-white">{w.word}</span>
                      <span className="text-xs text-slate-500 dark:text-slate-400">{w.pos}</span>
                    </div>
                    <p className="truncate text-xs text-slate-600 dark:text-slate-300">
                      {w.meaning}
                    </p>
                  </div>
                  <SpeakButton text={w.word} />
                </div>
              ))}
            </div>
          </div>
        )}

        {/* Action Buttons */}
        <div className="mt-6 flex flex-col gap-2.5 sm:flex-row">
          {wrongWords.length > 0 && (
            <button
              type="button"
              onClick={() => onRetryWrongOnly(result.wrongWordIds)}
              className="inline-flex flex-1 items-center justify-center gap-2 rounded-xl bg-rose-600 px-4 py-2.5 text-sm font-bold text-white shadow-xs transition hover:bg-rose-700"
            >
              <RotateCcw className="h-4 w-4" />
              立即重刷本輪錯題 ({wrongWords.length})
            </button>
          )}
          <button
            type="button"
            onClick={onRetryAll}
            className="inline-flex flex-1 items-center justify-center gap-2 rounded-xl bg-sky-600 px-4 py-2.5 text-sm font-bold text-white shadow-xs transition hover:bg-sky-700"
          >
            <RotateCcw className="h-4 w-4" />
            再練一輪
          </button>
          <button
            type="button"
            onClick={onExit}
            className="inline-flex items-center justify-center rounded-xl border border-slate-200 bg-white px-4 py-2.5 text-sm font-semibold text-slate-700 transition hover:bg-slate-50 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-200 dark:hover:bg-slate-700"
          >
            返回
          </button>
        </div>
      </div>
    </div>
  );
};
