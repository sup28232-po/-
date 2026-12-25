import React, { useMemo, useState } from 'react';
import {
  Award,
  CheckCircle2,
  Headphones,
  History,
  Keyboard,
  Layers,
  ListChecks,
  RefreshCw,
  Sparkles,
  Trophy,
} from 'lucide-react';
import { useApp } from '../../context/AppContext';
import type { StudyMode, WeeklyPreference } from '../../types';
import { MasteryBadge } from '../common/MasteryBadge';
import { SpeakButton } from '../common/SpeakButton';

interface WeeklyChallengeCardProps {
  compact?: boolean;
}

const PREF_OPTIONS: { value: WeeklyPreference; label: string }[] = [
  { value: 'mixed', label: '綜合混合 (L5+L6)' },
  { value: 'level5', label: '僅 Level 5' },
  { value: 'level6', label: '僅 Level 6' },
];

export const WeeklyChallengeCard: React.FC<WeeklyChallengeCardProps> = ({ compact = false }) => {
  const {
    data,
    currentWeek,
    wordMap,
    swapWeeklyWord,
    updateWeeklyPreference,
    startStudySession,
    pushToast,
  } = useApp();

  const [showHistory, setShowHistory] = useState(false);

  const weeklyWords = useMemo(() => {
    return currentWeek.wordIds
      .map((id) => wordMap.get(id))
      .filter((w): w is NonNullable<typeof w> => Boolean(w));
  }, [currentWeek.wordIds, wordMap]);

  const completedSet = useMemo(
    () => new Set(currentWeek.completedWordIds),
    [currentWeek.completedWordIds]
  );

  const totalCount = weeklyWords.length || 10;
  const doneCount = currentWeek.completedWordIds.filter((id) =>
    currentWeek.wordIds.includes(id)
  ).length;
  const progressPct = Math.min(100, Math.round((doneCount / totalCount) * 100));
  const isCompleted = doneCount >= totalCount && totalCount > 0;

  const historyWeeks = useMemo(() => {
    return Object.values(data.weeklyChallenges).sort((a, b) =>
      b.weekKey.localeCompare(a.weekKey)
    );
  }, [data.weeklyChallenges]);

  const completedWeeksCount = useMemo(
    () => historyWeeks.filter((w) => Boolean(w.completedAt) || w.completedWordIds.length >= w.wordIds.length).length,
    [historyWeeks]
  );

  const handleSwap = (wordId: string, wordText: string) => {
    const ok = swapWeeklyWord(wordId);
    if (ok) {
      pushToast(`已將「${wordText}」替換為新的本週挑戰單字`, 'info');
    } else {
      pushToast('目前篩選條件下沒有更多可替換的單字', 'warning');
    }
  };

  const handlePrefChange = (pref: WeeklyPreference) => {
    if (pref === currentWeek.preference) return;
    updateWeeklyPreference(pref, true);
    const label = PREF_OPTIONS.find((o) => o.value === pref)?.label ?? pref;
    pushToast(`已切換為「${label}」，並更新尚未完成的本週單字`, 'success');
  };

  const launchMode = (mode: StudyMode) => {
    startStudySession(mode, { type: 'weekly', label: `本週 7000 單挑戰 (${currentWeek.weekKey})` });
  };

  return (
    <div className="overflow-hidden rounded-2xl border border-slate-200/90 bg-white shadow-xs dark:border-slate-800 dark:bg-[#111E33]">
      {/* Header Banner */}
      <div className="border-b border-slate-100 bg-gradient-to-r from-sky-50/90 via-white to-teal-50/70 p-5 dark:border-slate-800 dark:from-sky-950/40 dark:via-[#111E33] dark:to-teal-950/30">
        <div className="flex flex-col justify-between gap-4 md:flex-row md:items-center">
          <div>
            <div className="flex flex-wrap items-center gap-2">
              <span className="inline-flex items-center gap-1 rounded-full bg-gradient-to-r from-sky-600 to-teal-600 px-2.5 py-0.5 text-xs font-semibold text-white">
                <Trophy className="h-3.5 w-3.5" />
                每週 7000 單挑戰
              </span>
              <span className="text-xs font-medium text-slate-500 dark:text-slate-400">
                {currentWeek.weekKey}（{currentWeek.startDate} ~ {currentWeek.endDate} · 每週一重置）
              </span>
            </div>
            <h2 className="mt-2 text-lg font-bold text-slate-900 dark:text-white sm:text-xl">
              {isCompleted ? '恭喜達成！本週 10 字挑戰已全數掌握 🎉' : '本週精選 10 個 L5/L6 核心單字'}
            </h2>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <button
              type="button"
              onClick={() => setShowHistory((v) => !v)}
              className="inline-flex items-center gap-1.5 rounded-xl border border-slate-200 bg-white px-3 py-1.5 text-xs font-medium text-slate-600 transition hover:bg-slate-50 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-300 dark:hover:bg-slate-700"
            >
              <History className="h-3.5 w-3.5" />
              歷史週次 ({completedWeeksCount} 徽章)
            </button>
          </div>
        </div>

        {/* Progress Bar */}
        <div className="mt-4">
          <div className="mb-1.5 flex items-center justify-between text-xs font-semibold">
            <span className="text-slate-700 dark:text-slate-200">
              本週進度 <span className="text-sky-600 dark:text-sky-400">{doneCount} / {totalCount}</span>
            </span>
            <span className={isCompleted ? 'text-teal-600 dark:text-teal-400' : 'text-slate-500 dark:text-slate-400'}>
              {progressPct}%
            </span>
          </div>
          <div className="h-2.5 w-full overflow-hidden rounded-full bg-slate-200/80 dark:bg-slate-800">
            <div
              className={`h-full rounded-full transition-all duration-500 ${
                isCompleted
                  ? 'bg-gradient-to-r from-teal-500 to-emerald-400'
                  : 'bg-gradient-to-r from-sky-600 to-teal-500'
              }`}
              style={{ width: `${progressPct}%` }}
            />
          </div>
        </div>

        {/* Celebration Banner */}
        {isCompleted && (
          <div className="mt-4 flex items-center gap-3 rounded-xl border border-emerald-200 bg-emerald-50/90 px-4 py-3 text-emerald-900 dark:border-emerald-800/70 dark:bg-emerald-950/50 dark:text-emerald-200">
            <Award className="h-6 w-6 shrink-0 text-emerald-600 dark:text-emerald-400" />
            <div className="text-xs sm:text-sm">
              <p className="font-semibold">已解鎖 {currentWeek.weekKey} 週挑戰徽章！</p>
              <p className="text-emerald-700/90 dark:text-emerald-300/80">
                你仍可隨時點擊下方「換一字」或進入測驗模式持續鞏固記憶。
              </p>
            </div>
          </div>
        )}

        {/* Controls: Preference + Quick Start */}
        <div className="mt-4 flex flex-col justify-between gap-3 sm:flex-row sm:items-center">
          {!compact && (
            <div className="inline-flex rounded-xl border border-slate-200 bg-slate-100/80 p-1 dark:border-slate-700 dark:bg-slate-800/70">
              {PREF_OPTIONS.map((opt) => (
                <button
                  key={opt.value}
                  type="button"
                  onClick={() => handlePrefChange(opt.value)}
                  className={`rounded-lg px-2.5 py-1 text-xs font-medium transition ${
                    currentWeek.preference === opt.value
                      ? 'bg-white text-sky-700 shadow-xs dark:bg-slate-700 dark:text-sky-300'
                      : 'text-slate-600 hover:text-slate-900 dark:text-slate-400 dark:hover:text-slate-200'
                  }`}
                >
                  {opt.label}
                </button>
              ))}
            </div>
          )}

          <div className="flex flex-wrap items-center gap-2">
            <button
              type="button"
              onClick={() => launchMode('flashcard')}
              className="inline-flex items-center gap-1.5 rounded-xl bg-sky-600 px-3.5 py-2 text-xs font-semibold text-white shadow-xs transition hover:bg-sky-700"
            >
              <Layers className="h-3.5 w-3.5" />
              翻卡背誦
            </button>
            <button
              type="button"
              onClick={() => launchMode('multiple-choice')}
              className="inline-flex items-center gap-1.5 rounded-xl border border-slate-200 bg-white px-3 py-2 text-xs font-semibold text-slate-700 transition hover:bg-slate-50 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-200 dark:hover:bg-slate-700"
            >
              <ListChecks className="h-3.5 w-3.5 text-sky-500" />
              選擇題測驗
            </button>
            <button
              type="button"
              onClick={() => launchMode('typing')}
              className="inline-flex items-center gap-1.5 rounded-xl border border-slate-200 bg-white px-3 py-2 text-xs font-semibold text-slate-700 transition hover:bg-slate-50 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-200 dark:hover:bg-slate-700"
            >
              <Keyboard className="h-3.5 w-3.5 text-teal-500" />
              打字填空
            </button>
            <button
              type="button"
              onClick={() => launchMode('audio-autoplay')}
              className="inline-flex items-center gap-1.5 rounded-xl border border-teal-200 bg-teal-50 px-3 py-2 text-xs font-bold text-teal-700 transition hover:bg-teal-100 dark:border-teal-800 dark:bg-teal-950/60 dark:text-teal-300"
            >
              <Headphones className="h-3.5 w-3.5" />
              聽力連播
            </button>
          </div>
        </div>
      </div>

      {/* History drawer */}
      {showHistory && (
        <div className="border-b border-slate-200 bg-slate-50/70 p-4 dark:border-slate-800 dark:bg-slate-950/40">
          <h3 className="mb-3 flex items-center gap-1.5 text-xs font-semibold tracking-wide text-slate-500 uppercase dark:text-slate-400">
            <Sparkles className="h-3.5 w-3.5 text-amber-500" />
            每週挑戰歷史與徽章紀錄
          </h3>
          <div className="grid gap-2 sm:grid-cols-2 lg:grid-cols-3">
            {historyWeeks.map((wk) => {
              const wkDone = wk.completedWordIds.length;
              const wkTotal = wk.wordIds.length || 10;
              const achieved = Boolean(wk.completedAt) || wkDone >= wkTotal;
              return (
                <div
                  key={wk.weekKey}
                  className={`flex items-center justify-between rounded-xl border px-3.5 py-2.5 text-xs ${
                    achieved
                      ? 'border-emerald-200 bg-emerald-50/60 dark:border-emerald-900/60 dark:bg-emerald-950/30'
                      : 'border-slate-200 bg-white dark:border-slate-800 dark:bg-slate-900'
                  }`}
                >
                  <div>
                    <p className="font-semibold text-slate-800 dark:text-slate-100">{wk.weekKey}</p>
                    <p className="text-[11px] text-slate-500 dark:text-slate-400">
                      {wk.startDate} ~ {wk.endDate}
                    </p>
                  </div>
                  <div className="text-right">
                    <span
                      className={`inline-flex items-center gap-1 rounded-full px-2 py-0.5 font-semibold ${
                        achieved
                          ? 'bg-emerald-100 text-emerald-700 dark:bg-emerald-900/60 dark:text-emerald-300'
                          : 'bg-slate-100 text-slate-600 dark:bg-slate-800 dark:text-slate-300'
                      }`}
                    >
                      {achieved && <Award className="h-3 w-3" />}
                      {wkDone}/{wkTotal}
                    </span>
                  </div>
                </div>
              );
            })}
          </div>
        </div>
      )}

      {/* Word List */}
      <div className={`grid gap-2.5 p-4 sm:p-5 ${compact ? 'sm:grid-cols-2' : 'sm:grid-cols-2 lg:grid-cols-2'}`}>
        {weeklyWords.map((w, idx) => {
          const isDone = completedSet.has(w.id);
          return (
            <div
              key={w.id}
              className={`group flex items-start justify-between gap-3 rounded-xl border p-3.5 transition ${
                isDone
                  ? 'border-teal-200/80 bg-teal-50/40 dark:border-teal-900/50 dark:bg-teal-950/20'
                  : 'border-slate-200/90 bg-white hover:border-sky-300/80 dark:border-slate-800 dark:bg-[#0F1B2E]/70 dark:hover:border-sky-700/70'
              }`}
            >
              <div className="min-w-0 flex-1">
                <div className="flex flex-wrap items-center gap-1.5">
                  <span className="text-xs font-mono text-slate-400">
                    {String(idx + 1).padStart(2, '0')}
                  </span>
                  <span className="text-base font-bold text-slate-900 dark:text-white">
                    {w.word}
                  </span>
                  <span
                    className={`rounded-md px-1.5 py-0.5 text-[10px] font-bold ${
                      w.level === 6
                        ? 'bg-cyan-100 text-cyan-800 dark:bg-cyan-950 dark:text-cyan-300'
                        : 'bg-sky-100 text-sky-700 dark:bg-sky-950 dark:text-sky-300'
                    }`}
                  >
                    L{w.level}
                  </span>
                  <span className="text-xs text-slate-500 dark:text-slate-400">{w.pos}</span>
                  {isDone && (
                    <span className="inline-flex items-center gap-0.5 text-xs font-medium text-emerald-600 dark:text-emerald-400">
                      <CheckCircle2 className="h-3.5 w-3.5" /> 已掌握
                    </span>
                  )}
                </div>
                <p className="mt-1 text-sm text-slate-600 dark:text-slate-300">{w.meaning}</p>
                {!compact && (
                  <div className="mt-2 flex items-center gap-2">
                    <MasteryBadge progress={data.progress[w.id]} />
                    {w.phonetic && (
                      <span className="text-xs font-mono text-slate-400">{w.phonetic}</span>
                    )}
                  </div>
                )}
              </div>

              <div className="flex shrink-0 items-center gap-1.5">
                <SpeakButton text={w.word} />
                <button
                  type="button"
                  onClick={() => handleSwap(w.id, w.word)}
                  title="換一字"
                  className="inline-flex items-center gap-1 rounded-lg border border-slate-200 bg-white px-2 py-1 text-xs font-medium text-slate-600 transition hover:border-sky-300 hover:bg-sky-50 hover:text-sky-700 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-300 dark:hover:border-sky-500/50 dark:hover:text-sky-300"
                >
                  <RefreshCw className="h-3 w-3" />
                  <span className="hidden sm:inline">換一字</span>
                </button>
              </div>
            </div>
          );
        })}
      </div>
    </div>
  );
};
