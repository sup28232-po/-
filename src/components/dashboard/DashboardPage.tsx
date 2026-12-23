import React, { useMemo, useState } from 'react';
import {
  AlertCircle,
  ArrowRight,
  Award,
  BookOpenCheck,
  Flame,
  Layers,
  Target,
  Trophy,
  Wand2,
} from 'lucide-react';
import { useApp } from '../../context/AppContext';
import { calculateStreak, getThisWeekReviewedCount } from '../../utils/date';
import { getMasteryLevel } from '../../utils/mastery';
import { ImportModal } from '../notes/ImportModal';
import { WeeklyChallengeCard } from '../vocab7000/WeeklyChallengeCard';

export const DashboardPage: React.FC = () => {
  const {
    data,
    user,
    currentWeek,
    vocab7000Words,
    setActiveTab,
    startStudySession,
  } = useApp();

  const [importOpen, setImportOpen] = useState(false);

  const stats = useMemo(() => {
    const streak = calculateStreak(data.dailyActivity);
    const weeklyReviewed = getThisWeekReviewedCount(data.dailyActivity);
    const mistakeCount = Object.keys(data.mistakes).length;

    let totalCorrect = 0;
    let totalWrong = 0;
    let masteredCount = 0;

    for (const prog of Object.values(data.progress)) {
      totalCorrect += prog.correctCount;
      totalWrong += prog.wrongCount;
      if (getMasteryLevel(prog) === 'mastered') {
        masteredCount += 1;
      }
    }

    const totalAttempts = totalCorrect + totalWrong;
    const accuracy = totalAttempts > 0 ? Math.round((totalCorrect / totalAttempts) * 100) : null;

    const weeklyDone = currentWeek.completedWordIds.filter((id) =>
      currentWeek.wordIds.includes(id)
    ).length;
    const weeklyTotal = currentWeek.wordIds.length || 10;

    const completedBadges = Object.values(data.weeklyChallenges).filter(
      (wk) => Boolean(wk.completedAt) || wk.completedWordIds.length >= wk.wordIds.length
    ).length;

    return {
      streak,
      weeklyReviewed,
      mistakeCount,
      accuracy,
      masteredCount,
      weeklyDone,
      weeklyTotal,
      completedBadges,
    };
  }, [data, currentWeek]);

  return (
    <div className="space-y-6">
      {/* Hero Greeting & Primary CTAs */}
      <div className="flex flex-col justify-between gap-4 rounded-2xl border border-sky-200/70 bg-gradient-to-r from-white via-sky-50/40 to-teal-50/40 p-6 shadow-xs sm:flex-row sm:items-center dark:border-slate-800 dark:from-[#111E33] dark:via-[#112238] dark:to-[#0F242E]">
        <div>
          <p className="text-xs font-semibold tracking-wide text-sky-600 uppercase dark:text-sky-400">
            學測 · 分科測驗高效率記憶系統
          </p>
          <h1 className="mt-1 text-2xl font-extrabold tracking-tight text-slate-900 dark:text-white">
            {user?.displayName ? `嗨，${user.displayName}，今天也來斬幾個單字吧！` : '歡迎來到字匯研習所'}
          </h1>
          <p className="mt-1 text-sm text-slate-500 dark:text-slate-400">
            結合 AI 讀圖匯入筆記、7000 單 L5/L6 每週挑戰與錯題斬詞本，穩健累積大考實力。
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2.5">
          <button
            type="button"
            onClick={() => setImportOpen(true)}
            className="inline-flex items-center gap-2 rounded-xl bg-sky-600 px-4 py-2.5 text-sm font-semibold text-white shadow-sm shadow-sky-600/20 transition hover:bg-sky-700"
          >
            <Wand2 className="h-4 w-4" />
            AI 匯入筆記
          </button>
          <button
            type="button"
            onClick={() => setActiveTab('study')}
            className="inline-flex items-center gap-2 rounded-xl border border-slate-200 bg-white px-4 py-2.5 text-sm font-semibold text-slate-700 transition hover:border-sky-300 hover:bg-sky-50/50 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-200 dark:hover:bg-slate-700"
          >
            <Layers className="h-4 w-4 text-sky-500" />
            開始測驗
          </button>
        </div>
      </div>

      {/* KPI Metrics Grid */}
      <div className="grid grid-cols-2 gap-3 sm:gap-4 lg:grid-cols-5">
        <div className="rounded-2xl border border-slate-200/90 bg-white p-4 shadow-xs dark:border-slate-800 dark:bg-[#111E33]">
          <div className="flex items-center justify-between text-slate-500 dark:text-slate-400">
            <span className="text-xs font-medium">本週 7000 單進度</span>
            <Trophy className="h-4 w-4 text-sky-500" />
          </div>
          <p className="mt-2 text-2xl font-extrabold text-slate-900 dark:text-white">
            {stats.weeklyDone}
            <span className="text-base font-semibold text-slate-400"> / {stats.weeklyTotal}</span>
          </p>
          <p className="mt-1 text-[11px] text-slate-500 dark:text-slate-400">
            累計達成 {stats.completedBadges} 週徽章
          </p>
        </div>

        <div className="rounded-2xl border border-slate-200/90 bg-white p-4 shadow-xs dark:border-slate-800 dark:bg-[#111E33]">
          <div className="flex items-center justify-between text-slate-500 dark:text-slate-400">
            <span className="text-xs font-medium">本週累計複習</span>
            <BookOpenCheck className="h-4 w-4 text-cyan-500" />
          </div>
          <p className="mt-2 text-2xl font-extrabold text-slate-900 dark:text-white">
            {stats.weeklyReviewed}
            <span className="ml-1 text-xs font-medium text-slate-400">次</span>
          </p>
          <p className="mt-1 text-[11px] text-slate-500 dark:text-slate-400">
            已精熟 {stats.masteredCount} 個單字
          </p>
        </div>

        <div className="rounded-2xl border border-slate-200/90 bg-white p-4 shadow-xs dark:border-slate-800 dark:bg-[#111E33]">
          <div className="flex items-center justify-between text-slate-500 dark:text-slate-400">
            <span className="text-xs font-medium">連續打卡天數</span>
            <Flame className="h-4 w-4 text-teal-500" />
          </div>
          <p className="mt-2 text-2xl font-extrabold text-slate-900 dark:text-white">
            {stats.streak}
            <span className="ml-1 text-xs font-medium text-slate-400">天</span>
          </p>
          <p className="mt-1 text-[11px] text-slate-500 dark:text-slate-400">
            {stats.streak > 0 ? '保持節奏，繼續累積！' : '今天完成 1 題即開啟連續紀錄'}
          </p>
        </div>

        <div className="rounded-2xl border border-slate-200/90 bg-white p-4 shadow-xs dark:border-slate-800 dark:bg-[#111E33]">
          <div className="flex items-center justify-between text-slate-500 dark:text-slate-400">
            <span className="text-xs font-medium">整體答對率</span>
            <Target className="h-4 w-4 text-emerald-500" />
          </div>
          <p className="mt-2 text-2xl font-extrabold text-slate-900 dark:text-white">
            {stats.accuracy !== null ? `${stats.accuracy}%` : '—'}
          </p>
          <p className="mt-1 text-[11px] text-slate-500 dark:text-slate-400">
            含翻卡、選擇與打字測驗
          </p>
        </div>

        <button
          type="button"
          onClick={() => setActiveTab('mistakes')}
          className="col-span-2 rounded-2xl border border-rose-200/80 bg-rose-50/50 p-4 text-left shadow-xs transition hover:border-rose-300 hover:bg-rose-50 lg:col-span-1 dark:border-rose-900/50 dark:bg-rose-950/20 dark:hover:border-rose-800"
        >
          <div className="flex items-center justify-between text-rose-600 dark:text-rose-400">
            <span className="text-xs font-semibold">待複習錯題</span>
            <AlertCircle className="h-4 w-4" />
          </div>
          <p className="mt-2 text-2xl font-extrabold text-rose-700 dark:text-rose-300">
            {stats.mistakeCount}
            <span className="ml-1 text-xs font-medium opacity-75">字</span>
          </p>
          <p className="mt-1 inline-flex items-center gap-1 text-[11px] font-medium text-rose-600 dark:text-rose-400">
            前往錯題斬詞本 <ArrowRight className="h-3 w-3" />
          </p>
        </button>
      </div>

      {/* Main Content Grid: Weekly Challenge + Quick Deck Access */}
      <div className="grid gap-6 lg:grid-cols-12">
        <div className="lg:col-span-8">
          <WeeklyChallengeCard compact />
        </div>

        <div className="space-y-4 lg:col-span-4">
          {/* Custom Decks Summary */}
          <div className="rounded-2xl border border-slate-200/90 bg-white p-5 shadow-xs dark:border-slate-800 dark:bg-[#111E33]">
            <div className="flex items-center justify-between">
              <h2 className="text-sm font-bold text-slate-900 dark:text-white">我的筆記卡組</h2>
              <button
                type="button"
                onClick={() => setActiveTab('notes')}
                className="text-xs font-semibold text-sky-600 hover:underline dark:text-sky-400"
              >
                管理全部
              </button>
            </div>

            <div className="mt-3 space-y-2">
              {data.decks.slice(0, 4).map((deck) => {
                const count = data.customWords.filter((w) => w.deckId === deck.id).length;
                return (
                  <div
                    key={deck.id}
                    className="flex items-center justify-between rounded-xl border border-slate-100 bg-slate-50/70 px-3.5 py-2.5 dark:border-slate-800 dark:bg-slate-800/50"
                  >
                    <div className="min-w-0 pr-2">
                      <p className="truncate text-sm font-semibold text-slate-800 dark:text-slate-100">
                        {deck.name}
                      </p>
                      <p className="text-xs text-slate-500 dark:text-slate-400">{count} 個單字</p>
                    </div>
                    <button
                      type="button"
                      disabled={count === 0}
                      onClick={() =>
                        startStudySession('flashcard', {
                          type: 'deck',
                          deckId: deck.id,
                          label: deck.name,
                        })
                      }
                      className="shrink-0 rounded-lg bg-sky-600 px-2.5 py-1 text-xs font-semibold text-white transition hover:bg-sky-700 disabled:opacity-40"
                    >
                      翻卡
                    </button>
                  </div>
                );
              })}

              {data.decks.length === 0 && (
                <p className="py-4 text-center text-xs text-slate-500 dark:text-slate-400">
                  尚未建立筆記卡組，點上方「AI 匯入筆記」立刻建立！
                </p>
              )}
            </div>
          </div>

          {/* 7000 Vocab Milestone Card */}
          <div className="rounded-2xl border border-slate-200/90 bg-white p-5 shadow-xs dark:border-slate-800 dark:bg-[#111E33]">
            <div className="flex items-center gap-2">
              <Award className="h-5 w-5 text-teal-500" />
              <h2 className="text-sm font-bold text-slate-900 dark:text-white">7000 單 L5/L6 專區</h2>
            </div>
            <p className="mt-2 text-xs leading-relaxed text-slate-500 dark:text-slate-400">
              已內建 {vocab7000Words.length} 個嚴選台灣大考中心 Level 5 與 Level 6 單字，零基礎字干擾，專攻學測與分科關鍵分數。
            </p>
            <button
              type="button"
              onClick={() => setActiveTab('vocab7000')}
              className="mt-3.5 inline-flex w-full items-center justify-center gap-1.5 rounded-xl border border-slate-200 bg-slate-50 py-2 text-xs font-semibold text-slate-700 transition hover:bg-slate-100 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-200 dark:hover:bg-slate-700"
            >
              瀏覽 L5/L6 詞庫與每週任務
              <ArrowRight className="h-3.5 w-3.5" />
            </button>
          </div>
        </div>
      </div>

      <ImportModal open={importOpen} onClose={() => setImportOpen(false)} />
    </div>
  );
};
