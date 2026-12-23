import React, { useMemo, useState } from 'react';
import {
  AlertCircle,
  ArrowRight,
  BookOpenCheck,
  Flame,
  GraduationCap,
  Layers,
  Swords,
  Trophy,
  Wand2,
} from 'lucide-react';
import { useApp } from '../../context/AppContext';
import { getRankTier } from '../../utils/battleEngine';
import { calculateStreak, getThisWeekReviewedCount } from '../../utils/date';
import { ImportModal } from '../notes/ImportModal';

export const DashboardPage: React.FC = () => {
  const { data, user, currentWeek, setActiveTab } = useApp();
  const [importOpen, setImportOpen] = useState(false);

  const stats = useMemo(() => {
    const streak = calculateStreak(data.dailyActivity);
    const weeklyReviewed = getThisWeekReviewedCount(data.dailyActivity);
    const mistakeCount = Object.keys(data.mistakes).length;

    const weeklyDone = currentWeek.completedWordIds.filter((id) =>
      currentWeek.wordIds.includes(id)
    ).length;
    const weeklyTotal = currentWeek.wordIds.length || 10;
    const weeklyPct = Math.min(100, Math.round((weeklyDone / weeklyTotal) * 100));

    return {
      streak,
      weeklyReviewed,
      mistakeCount,
      weeklyDone,
      weeklyTotal,
      weeklyPct,
    };
  }, [data, currentWeek]);

  const tierInfo = getRankTier(data.rankProfile.rp);

  return (
    <div className="mx-auto max-w-5xl space-y-6">
      {/* Clean Hero Card */}
      <div className="rounded-2xl border border-sky-200/70 bg-gradient-to-r from-white via-sky-50/40 to-teal-50/40 p-6 shadow-xs dark:border-slate-800 dark:from-[#111E33] dark:via-[#112238] dark:to-[#0F242E]">
        <p className="text-xs font-semibold tracking-wide text-sky-600 uppercase dark:text-sky-400">
          高中英文單字記憶與對戰系統
        </p>
        <h1 className="mt-1 text-2xl font-extrabold tracking-tight text-slate-900 dark:text-white">
          {user?.displayName ? `嗨，${user.displayName}，今天想從哪裡開始？` : '歡迎來到字匯研習所'}
        </h1>
        <p className="mt-1 text-sm text-slate-500 dark:text-slate-400">
          每個功能各自獨立清爽呈現——背單字、整理筆記、斬錯題或跟同學連線 PK 爬排位。
        </p>
      </div>

      {/* 4 Focused KPI Cards */}
      <div className="grid grid-cols-2 gap-3 sm:gap-4 lg:grid-cols-4">
        <button
          type="button"
          onClick={() => setActiveTab('arena')}
          className="rounded-2xl border border-slate-200/90 bg-white p-4 text-left shadow-xs transition hover:border-sky-300 dark:border-slate-800 dark:bg-[#111E33] dark:hover:border-sky-700"
        >
          <div className="flex items-center justify-between text-slate-500 dark:text-slate-400">
            <span className="text-xs font-medium">目前排位段位</span>
            <Trophy className="h-4 w-4 text-sky-500" />
          </div>
          <p className="mt-2 text-lg font-extrabold text-slate-900 dark:text-white">
            {tierInfo.current.badgeEmoji} {tierInfo.current.name}
          </p>
          <p className="mt-1 text-xs font-semibold text-sky-600 dark:text-sky-400">
            {data.rankProfile.rp} RP
          </p>
        </button>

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
            {stats.streak > 0 ? '保持每日節奏！' : '完成 1 題即開啟打卡'}
          </p>
        </div>

        <div className="rounded-2xl border border-slate-200/90 bg-white p-4 shadow-xs dark:border-slate-800 dark:bg-[#111E33]">
          <div className="flex items-center justify-between text-slate-500 dark:text-slate-400">
            <span className="text-xs font-medium">本週累計練習</span>
            <BookOpenCheck className="h-4 w-4 text-cyan-500" />
          </div>
          <p className="mt-2 text-2xl font-extrabold text-slate-900 dark:text-white">
            {stats.weeklyReviewed}
            <span className="ml-1 text-xs font-medium text-slate-400">題</span>
          </p>
          <p className="mt-1 text-[11px] text-slate-500 dark:text-slate-400">
            自建單字 {data.customWords.length} 字
          </p>
        </div>

        <button
          type="button"
          onClick={() => setActiveTab('mistakes')}
          className="rounded-2xl border border-rose-200/80 bg-rose-50/40 p-4 text-left shadow-xs transition hover:border-rose-300 dark:border-rose-900/50 dark:bg-rose-950/20"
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
            前往斬詞 <ArrowRight className="h-3 w-3" />
          </p>
        </button>
      </div>

      {/* Compact Weekly 7000 Summary Bar (no duplicate 10-word list!) */}
      <div className="flex flex-col justify-between gap-4 rounded-2xl border border-slate-200/90 bg-white p-5 shadow-xs sm:flex-row sm:items-center dark:border-slate-800 dark:bg-[#111E33]">
        <div className="flex-1 space-y-2">
          <div className="flex items-center justify-between text-sm">
            <span className="flex items-center gap-2 font-bold text-slate-900 dark:text-white">
              <GraduationCap className="h-4 w-4 text-sky-500" />
              本週 7000 單 L5/L6 挑戰進度
            </span>
            <span className="font-bold text-sky-600 dark:text-sky-400">
              {stats.weeklyDone} / {stats.weeklyTotal}（{stats.weeklyPct}%）
            </span>
          </div>
          <div className="h-2.5 w-full overflow-hidden rounded-full bg-slate-200 dark:bg-slate-800">
            <div
              className="h-full rounded-full bg-gradient-to-r from-sky-600 to-teal-500 transition-all duration-500"
              style={{ width: `${stats.weeklyPct}%` }}
            />
          </div>
        </div>

        <button
          type="button"
          onClick={() => setActiveTab('vocab7000')}
          className="inline-flex shrink-0 items-center justify-center gap-1.5 rounded-xl border border-sky-200 bg-sky-50 px-4 py-2 text-xs font-bold text-sky-700 transition hover:bg-sky-100 dark:border-sky-800 dark:bg-sky-950/60 dark:text-sky-300"
        >
          查看本週 10 字
          <ArrowRight className="h-3.5 w-3.5" />
        </button>
      </div>

      {/* 3 Clean Primary Entry Cards */}
      <div className="grid gap-4 sm:grid-cols-3">
        <button
          type="button"
          onClick={() => setActiveTab('arena')}
          className="group flex flex-col justify-between rounded-2xl border border-sky-200/80 bg-gradient-to-br from-sky-600 to-teal-600 p-5 text-left text-white shadow-sm transition hover:from-sky-700 hover:to-teal-700"
        >
          <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-white/20 backdrop-blur">
            <Swords className="h-5 w-5" />
          </div>
          <div className="mt-4">
            <h2 className="text-base font-extrabold">4000–5000 單連線對戰</h2>
            <p className="mt-1 text-xs text-sky-50/90">
              跟同學開房 PK、多人混戰或無盡排位賽，衝刺高連擊與全站排行榜！
            </p>
          </div>
          <span className="mt-4 inline-flex items-center gap-1 text-xs font-bold">
            進入對戰大廳 <ArrowRight className="h-3.5 w-3.5 transition group-hover:translate-x-0.5" />
          </span>
        </button>

        <button
          type="button"
          onClick={() => setActiveTab('study')}
          className="group flex flex-col justify-between rounded-2xl border border-slate-200/90 bg-white p-5 text-left shadow-xs transition hover:border-sky-300 dark:border-slate-800 dark:bg-[#111E33] dark:hover:border-sky-700"
        >
          <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-sky-50 text-sky-600 dark:bg-sky-950 dark:text-sky-400">
            <Layers className="h-5 w-5" />
          </div>
          <div className="mt-4">
            <h2 className="text-base font-extrabold text-slate-900 dark:text-white">
              三模式背誦測驗
            </h2>
            <p className="mt-1 text-xs text-slate-500 dark:text-slate-400">
              自由選擇卡組或題庫，進行 3D 翻卡、四選一選擇題與克漏字打字練習。
            </p>
          </div>
          <span className="mt-4 inline-flex items-center gap-1 text-xs font-bold text-sky-600 dark:text-sky-400">
            開始背誦 <ArrowRight className="h-3.5 w-3.5 transition group-hover:translate-x-0.5" />
          </span>
        </button>

        <button
          type="button"
          onClick={() => setImportOpen(true)}
          className="group flex flex-col justify-between rounded-2xl border border-slate-200/90 bg-white p-5 text-left shadow-xs transition hover:border-teal-300 dark:border-slate-800 dark:bg-[#111E33] dark:hover:border-teal-700"
        >
          <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-teal-50 text-teal-600 dark:bg-teal-950 dark:text-teal-400">
            <Wand2 className="h-5 w-5" />
          </div>
          <div className="mt-4">
            <h2 className="text-base font-extrabold text-slate-900 dark:text-white">
              AI 讀圖匯入筆記
            </h2>
            <p className="mt-1 text-xs text-slate-500 dark:text-slate-400">
              一鍵複製 AI 讀圖指令，將考卷或手寫單字筆記快速轉成專屬卡組。
            </p>
          </div>
          <span className="mt-4 inline-flex items-center gap-1 text-xs font-bold text-teal-600 dark:text-teal-400">
            立即匯入 <ArrowRight className="h-3.5 w-3.5 transition group-hover:translate-x-0.5" />
          </span>
        </button>
      </div>

      <ImportModal open={importOpen} onClose={() => setImportOpen(false)} />
    </div>
  );
};
