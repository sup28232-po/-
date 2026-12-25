import React, { useMemo, useState } from 'react';
import {
  AlertCircle,
  ArrowRight,
  Clock,
  FileText,
  Flame,
  GraduationCap,
  Headphones,
  Keyboard,
  Layers,
  Link2,
  ListChecks,
  Play,
  Shuffle,
  Swords,
  Trophy,
  Wand2,
} from 'lucide-react';
import { useApp } from '../../context/AppContext';
import type { StudyMode, StudyScope, VocabLevel } from '../../types';
import { getRankTier } from '../../utils/battleEngine';
import { calculateStreak } from '../../utils/date';
import { getMasteryLevel } from '../../utils/mastery';
import { ImportModal } from '../notes/ImportModal';
import { ActivityHeatmap } from './ActivityHeatmap';

type QuickSource = 'srs-due' | 'custom' | 'vocab7000' | 'mistakes';

const MODE_OPTIONS: Array<{
  id: StudyMode;
  label: string;
  shortDesc: string;
  icon: React.ComponentType<{ className?: string }>;
}> = [
  { id: 'flashcard', label: 'SRS 翻卡', shortDesc: '忘記/模糊/秒答', icon: Layers },
  { id: 'multiple-choice', label: '選擇題', shortDesc: '四選一快測', icon: ListChecks },
  { id: 'sentence-cloze', label: '例句克漏字', shortDesc: '易混淆字實戰', icon: FileText },
  { id: 'collocation', label: '搭配詞填空', shortDesc: '片語搭配快刷', icon: Link2 },
  { id: 'typing', label: '打字拼寫', shortDesc: '拼字紅綠對照', icon: Keyboard },
  { id: 'audio-autoplay', label: '聽力連播', shortDesc: '通勤閉眼自動念', icon: Headphones },
];

export const DashboardPage: React.FC = () => {
  const {
    data,
    user,
    vocab7000Words,
    dueSrsWords,
    getWordsForScope,
    startStudySession,
    setActiveTab,
    openVocab7000Level,
    updateSettings,
    pushToast,
  } = useApp();

  const [quickSource, setQuickSource] = useState<QuickSource>(() =>
    dueSrsWords.length > 0 ? 'srs-due' : data.customWords.length > 0 ? 'custom' : 'vocab7000'
  );
  const [selectedDeckId, setSelectedDeckId] = useState<string>('all');
  const [selectedLevel, setSelectedLevel] = useState<'all' | VocabLevel>(5);
  const [selectedMode, setSelectedMode] = useState<StudyMode>('flashcard');
  const [limitCount, setLimitCount] = useState<number>(20);
  const [importOpen, setImportOpen] = useState(false);

  const streak = useMemo(() => calculateStreak(data.dailyActivity), [data.dailyActivity]);
  const mistakeCount = Object.keys(data.mistakes).length;
  const tierInfo = getRankTier(data.rankProfile.rp);

  // Level 1 - Level 6 Mastery Breakdown
  const levelStats = useMemo(() => {
    const levels: VocabLevel[] = [1, 2, 3, 4, 5, 6];
    return levels.map((lv) => {
      const wordsInLevel = vocab7000Words.filter((w) => w.level === lv);
      const masteredCount = wordsInLevel.filter((w) => {
        const m = getMasteryLevel(data.progress[w.id]);
        return m === 'mastered' || m === 'familiar';
      }).length;
      const pct =
        wordsInLevel.length > 0
          ? Math.round((masteredCount / wordsInLevel.length) * 100)
          : 0;
      return {
        level: lv,
        total: wordsInLevel.length,
        mastered: masteredCount,
        pct,
      };
    });
  }, [vocab7000Words, data.progress]);

  const resolvedScope = useMemo<StudyScope>(() => {
    if (quickSource === 'srs-due') {
      return { type: 'srs-due', label: '今日 SRS 到期複習' };
    }
    if (quickSource === 'mistakes') {
      return { type: 'mistakes', label: '錯題本集中複習' };
    }
    if (quickSource === 'custom') {
      if (selectedDeckId === 'all') {
        return { type: 'all-custom', label: '全部我的筆記單字' };
      }
      const deck = data.decks.find((d) => d.id === selectedDeckId);
      return {
        type: 'deck',
        deckId: selectedDeckId,
        label: deck ? deck.name : '我的筆記卡組',
      };
    }
    return {
      type: 'vocab7000',
      level: selectedLevel,
      label: selectedLevel === 'all' ? '7000單（Level 1–6）' : `7000單 Level ${selectedLevel}`,
    };
  }, [quickSource, selectedDeckId, selectedLevel, data.decks]);

  const availableCount = useMemo(
    () => getWordsForScope(resolvedScope).length,
    [getWordsForScope, resolvedScope]
  );

  const effectiveLaunchCount =
    limitCount > 0 ? Math.min(limitCount, availableCount) : availableCount;

  const handleLaunchQuickStudy = () => {
    if (availableCount === 0) {
      pushToast('所選字庫目前沒有單字，請切換其他字庫或先匯入筆記！', 'warning');
      return;
    }
    startStudySession(selectedMode, resolvedScope, {
      limit: limitCount > 0 ? limitCount : 0,
    });
  };

  return (
    <div className="mx-auto max-w-5xl space-y-5">
      {/* Compact Welcome Strip */}
      <div className="flex flex-col justify-between gap-3 rounded-2xl border border-sky-200/70 bg-gradient-to-r from-white via-sky-50/50 to-teal-50/40 px-5 py-4 shadow-xs sm:flex-row sm:items-center dark:border-slate-800 dark:from-[#111E33] dark:via-[#112238] dark:to-[#0F242E]">
        <div>
          <h1 className="text-xl font-extrabold tracking-tight text-slate-900 sm:text-2xl dark:text-white">
            {user?.displayName ? `嗨，${user.displayName}！今天繼續推進進度` : '歡迎來到字匯研習所'}
          </h1>
          <p className="mt-0.5 text-xs text-slate-500 sm:text-sm dark:text-slate-400">
            透過間隔重複（SRS）、實戰克漏字與 HP 單字對戰，打造考前最強記憶力。
          </p>
        </div>

        <div className="flex shrink-0 items-center gap-2">
          <button
            type="button"
            onClick={() => setImportOpen(true)}
            className="inline-flex items-center gap-1.5 rounded-xl border border-sky-200 bg-white px-3.5 py-2 text-xs font-bold text-sky-700 shadow-2xs transition hover:bg-sky-50 dark:border-sky-800 dark:bg-slate-800 dark:text-sky-300"
          >
            <Wand2 className="h-3.5 w-3.5" />
            AI 快速建卡
          </button>
          <button
            type="button"
            onClick={() => setActiveTab('arena')}
            className="inline-flex items-center gap-1.5 rounded-xl bg-gradient-to-r from-sky-600 to-teal-600 px-3.5 py-2 text-xs font-bold text-white shadow-xs transition hover:from-sky-700 hover:to-teal-700"
          >
            <Swords className="h-3.5 w-3.5" />
            進入對戰
          </button>
        </div>
      </div>

      {/* 1. Prominent Quick Start Learning / Quiz Launcher */}
      <section className="rounded-3xl border border-sky-200/90 bg-white p-5 shadow-sm sm:p-6 dark:border-slate-800 dark:bg-[#111E33]">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div>
            <span className="inline-flex items-center gap-1 rounded-full bg-sky-100 px-2.5 py-0.5 text-[11px] font-extrabold text-sky-700 dark:bg-sky-950 dark:text-sky-300">
              ⚡ 快速開始學習 / 測驗
            </span>
            <h2 className="mt-1 text-lg font-extrabold text-slate-900 dark:text-white">
              選字庫、選模式，一鍵沉浸開跑
            </h2>
          </div>

          <button
            type="button"
            onClick={() => updateSettings({ shuffleOrder: !data.settings.shuffleOrder })}
            className={`inline-flex items-center gap-1.5 rounded-xl border px-3 py-1.5 text-xs font-bold transition ${
              data.settings.shuffleOrder
                ? 'border-teal-300 bg-teal-50 text-teal-700 dark:border-teal-700 dark:bg-teal-950/60 dark:text-teal-300'
                : 'border-slate-200 bg-slate-50 text-slate-600 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-300'
            }`}
          >
            <Shuffle className="h-3.5 w-3.5" />
            {data.settings.shuffleOrder ? '隨機洗牌：開' : '順序出題'}
          </button>
        </div>

        {/* Step A: Pick Source */}
        <div className="mt-4 grid grid-cols-2 gap-2 sm:grid-cols-4">
          {[
            {
              id: 'srs-due' as const,
              title: '今日 SRS 待複習',
              sub: `${dueSrsWords.length} 字到期`,
            },
            {
              id: 'custom' as const,
              title: '我的筆記',
              sub: `${data.customWords.length} 字 · ${data.decks.length} 卡組`,
            },
            {
              id: 'vocab7000' as const,
              title: '7000單（L1–L6）',
              sub: `共 ${vocab7000Words.length} 字`,
            },
            {
              id: 'mistakes' as const,
              title: '錯題本',
              sub: `${mistakeCount} 字待斬`,
            },
          ].map((src) => {
            const active = quickSource === src.id;
            return (
              <button
                key={src.id}
                type="button"
                onClick={() => setQuickSource(src.id)}
                className={`rounded-2xl border p-3 text-left transition ${
                  active
                    ? 'border-sky-500 bg-sky-50/80 ring-1 ring-sky-500 dark:bg-sky-950/60'
                    : 'border-slate-200 bg-slate-50/50 hover:border-sky-300 dark:border-slate-800 dark:bg-[#0B1526]/60'
                }`}
              >
                <p className="text-xs font-extrabold text-slate-900 sm:text-sm dark:text-white">
                  {src.title}
                </p>
                <p className="mt-0.5 text-[11px] text-slate-500 dark:text-slate-400">{src.sub}</p>
              </button>
            );
          })}
        </div>

        {/* Sub-scope picker when custom or vocab7000 */}
        {quickSource === 'custom' && data.decks.length > 0 && (
          <div className="mt-3 flex flex-wrap items-center gap-2">
            <span className="text-xs font-semibold text-slate-500 dark:text-slate-400">卡組：</span>
            <select
              value={selectedDeckId}
              onChange={(e) => setSelectedDeckId(e.target.value)}
              className="rounded-xl border border-slate-200 bg-slate-50 px-3 py-1.5 text-xs font-semibold text-slate-800 outline-none focus:border-sky-500 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-100"
            >
              <option value="all">全部自建筆記 ({data.customWords.length} 字)</option>
              {data.decks.map((d) => {
                const cnt = data.customWords.filter((w) => w.deckId === d.id).length;
                return (
                  <option key={d.id} value={d.id}>
                    {d.name} ({cnt} 字)
                  </option>
                );
              })}
            </select>
          </div>
        )}

        {quickSource === 'vocab7000' && (
          <div className="mt-3 flex flex-wrap items-center gap-1.5">
            <span className="mr-1 text-xs font-semibold text-slate-500 dark:text-slate-400">
              級數：
            </span>
            {(['all', 1, 2, 3, 4, 5, 6] as const).map((lv) => (
              <button
                key={String(lv)}
                type="button"
                onClick={() => setSelectedLevel(lv)}
                className={`rounded-lg px-2.5 py-1 text-xs font-bold transition ${
                  selectedLevel === lv
                    ? 'bg-sky-600 text-white'
                    : 'bg-slate-100 text-slate-600 hover:bg-slate-200 dark:bg-slate-800 dark:text-slate-300'
                }`}
              >
                {lv === 'all' ? '全部' : `L${lv}`}
              </button>
            ))}
          </div>
        )}

        {/* Step B: Pick Mode (6 Modes) */}
        <div className="mt-4 grid grid-cols-2 gap-2 sm:grid-cols-3 lg:grid-cols-6">
          {MODE_OPTIONS.map((m) => {
            const Icon = m.icon;
            const active = selectedMode === m.id;
            return (
              <button
                key={m.id}
                type="button"
                onClick={() => setSelectedMode(m.id)}
                className={`flex flex-col items-start rounded-2xl border p-3 text-left transition ${
                  active
                    ? 'border-sky-500 bg-sky-50/90 text-sky-900 ring-1 ring-sky-500 dark:bg-sky-950/60 dark:text-sky-100'
                    : 'border-slate-200 bg-white text-slate-700 hover:border-sky-300 dark:border-slate-800 dark:bg-[#0D192C] dark:text-slate-200'
                }`}
              >
                <Icon
                  className={`h-4 w-4 ${
                    active ? 'text-sky-600 dark:text-sky-400' : 'text-slate-400'
                  }`}
                />
                <p className="mt-2 text-xs font-extrabold">{m.label}</p>
                <p className="mt-0.5 text-[10px] text-slate-500 dark:text-slate-400">
                  {m.shortDesc}
                </p>
              </button>
            );
          })}
        </div>

        {/* Launch Footer */}
        <div className="mt-4 flex flex-col items-stretch justify-between gap-3 border-t border-slate-100 pt-4 sm:flex-row sm:items-center dark:border-slate-800">
          <div className="flex flex-wrap items-center gap-2 text-xs text-slate-500 dark:text-slate-400">
            <span>每輪題數：</span>
            <select
              value={limitCount}
              onChange={(e) => setLimitCount(Number(e.target.value))}
              className="rounded-lg border border-slate-200 bg-slate-50 px-2.5 py-1 text-xs font-bold text-slate-700 outline-none dark:border-slate-700 dark:bg-slate-800 dark:text-slate-200"
            >
              <option value={10}>10 題快刷</option>
              <option value={20}>20 題標準</option>
              <option value={30}>30 題強化</option>
              <option value={0}>全部 ({availableCount} 字)</option>
            </select>
          </div>

          <button
            type="button"
            onClick={handleLaunchQuickStudy}
            disabled={availableCount === 0}
            className="inline-flex items-center justify-center gap-2 rounded-2xl bg-gradient-to-r from-sky-600 to-teal-600 px-6 py-3 text-sm font-extrabold text-white shadow-sm shadow-sky-600/20 transition hover:from-sky-700 hover:to-teal-700 disabled:cursor-not-allowed disabled:opacity-50"
          >
            <Play className="h-4 w-4 fill-current" />
            立即開始（{effectiveLaunchCount} 題）
          </button>
        </div>
      </section>

      {/* 2. 4 Key Metric Cards (including Today's SRS Due) */}
      <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
        <button
          type="button"
          onClick={() => {
            if (dueSrsWords.length === 0) {
              pushToast('今日所有 SRS 到期單字都已複習完畢！', 'success');
              return;
            }
            startStudySession('flashcard', { type: 'srs-due', label: '今日 SRS 到期複習' });
          }}
          className="rounded-2xl border border-sky-200/90 bg-sky-50/50 p-4 text-left shadow-xs transition hover:border-sky-400 dark:border-sky-900/60 dark:bg-sky-950/30"
        >
          <div className="flex items-center justify-between text-sky-700 dark:text-sky-300">
            <span className="text-xs font-bold">今日待複習 (SRS)</span>
            <Clock className="h-4 w-4" />
          </div>
          <p className="mt-2 text-2xl font-extrabold text-sky-800 dark:text-sky-200">
            {dueSrsWords.length}
            <span className="ml-1 text-xs font-medium opacity-75">字</span>
          </p>
          <p className="mt-1 inline-flex items-center gap-1 text-[11px] font-semibold text-sky-600 dark:text-sky-400">
            {dueSrsWords.length > 0 ? '點此立即複習' : '今日進度已清空'}
            <ArrowRight className="h-3 w-3" />
          </p>
        </button>

        <div className="rounded-2xl border border-slate-200/90 bg-white p-4 shadow-xs dark:border-slate-800 dark:bg-[#111E33]">
          <div className="flex items-center justify-between text-slate-500 dark:text-slate-400">
            <span className="text-xs font-medium">連續打卡天數</span>
            <Flame className="h-4 w-4 text-teal-500" />
          </div>
          <p className="mt-2 text-2xl font-extrabold text-slate-900 dark:text-white">
            {streak}
            <span className="ml-1 text-xs font-medium text-slate-400">天</span>
          </p>
          <p className="mt-1 text-[11px] text-slate-500 dark:text-slate-400">
            {streak > 0 ? '保持每日記憶曲線！' : '完成 1 題即啟動打卡'}
          </p>
        </div>

        <button
          type="button"
          onClick={() => setActiveTab('mistakes')}
          className="rounded-2xl border border-rose-200/80 bg-rose-50/40 p-4 text-left shadow-xs transition hover:border-rose-300 dark:border-rose-900/50 dark:bg-rose-950/20"
        >
          <div className="flex items-center justify-between text-rose-600 dark:text-rose-400">
            <span className="text-xs font-semibold">錯題本待斬</span>
            <AlertCircle className="h-4 w-4" />
          </div>
          <p className="mt-2 text-2xl font-extrabold text-rose-700 dark:text-rose-300">
            {mistakeCount}
            <span className="ml-1 text-xs font-medium opacity-75">字</span>
          </p>
          <p className="mt-1 inline-flex items-center gap-1 text-[11px] font-medium text-rose-600 dark:text-rose-400">
            前往集中複習 <ArrowRight className="h-3 w-3" />
          </p>
        </button>

        <button
          type="button"
          onClick={() => setActiveTab('arena')}
          className="rounded-2xl border border-slate-200/90 bg-white p-4 text-left shadow-xs transition hover:border-sky-300 dark:border-slate-800 dark:bg-[#111E33] dark:hover:border-sky-700"
        >
          <div className="flex items-center justify-between text-slate-500 dark:text-slate-400">
            <span className="text-xs font-medium">對戰排位段位</span>
            <Trophy className="h-4 w-4 text-sky-500" />
          </div>
          <p className="mt-2 text-lg font-extrabold text-slate-900 dark:text-white">
            {tierInfo.current.badgeEmoji} {tierInfo.current.name}
          </p>
          <p className="mt-1 text-xs font-semibold text-sky-600 dark:text-sky-400">
            {data.rankProfile.rp} RP
          </p>
        </button>
      </div>

      {/* 3. Daily Study Activity Heatmap */}
      <ActivityHeatmap dailyActivity={data.dailyActivity} />

      {/* 4. 7000單 Level 1 - Level 6 Mastery Progress Bars */}
      <section className="rounded-2xl border border-slate-200/90 bg-white p-5 shadow-xs dark:border-slate-800 dark:bg-[#111E33]">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div className="flex items-center gap-2">
            <GraduationCap className="h-5 w-5 text-sky-500" />
            <div>
              <h2 className="text-sm font-extrabold text-slate-900 dark:text-white">
                7000 單分級掌握度（Level 1 – Level 6）
              </h2>
              <p className="text-xs text-slate-500 dark:text-slate-400">
                點擊任一級數即可前往瀏覽該級詞庫，或點右側按鈕直接開刷翻卡
              </p>
            </div>
          </div>

          <button
            type="button"
            onClick={() => openVocab7000Level('all')}
            className="inline-flex items-center gap-1 rounded-xl border border-slate-200 px-3 py-1.5 text-xs font-bold text-slate-600 transition hover:bg-slate-50 dark:border-slate-700 dark:text-slate-300 dark:hover:bg-slate-800"
          >
            進入 7000 單專區
            <ArrowRight className="h-3.5 w-3.5" />
          </button>
        </div>

        <div className="mt-4 grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
          {levelStats.map((item) => (
            <div
              key={item.level}
              className="group flex flex-col justify-between rounded-2xl border border-slate-200/80 bg-slate-50/60 p-3.5 transition hover:border-sky-300 hover:bg-white dark:border-slate-800 dark:bg-[#0B1526]/60 dark:hover:border-sky-700"
            >
              <div className="flex items-center justify-between gap-2">
                <button
                  type="button"
                  onClick={() => openVocab7000Level(item.level)}
                  className="flex items-center gap-2 text-left"
                >
                  <span
                    className={`rounded-lg px-2 py-0.5 text-xs font-extrabold ${
                      item.level >= 5
                        ? 'bg-sky-100 text-sky-700 dark:bg-sky-950 dark:text-sky-300'
                        : 'bg-teal-100 text-teal-700 dark:bg-teal-950 dark:text-teal-300'
                    }`}
                  >
                    Level {item.level}
                  </span>
                  <span className="text-xs font-bold text-slate-700 group-hover:text-sky-600 dark:text-slate-200 dark:group-hover:text-sky-300">
                    {item.mastered} / {item.total} 字
                  </span>
                </button>

                <button
                  type="button"
                  onClick={() =>
                    startStudySession(
                      'flashcard',
                      {
                        type: 'vocab7000',
                        level: item.level,
                        label: `7000單 Level ${item.level}`,
                      },
                      { limit: 20 }
                    )
                  }
                  title={`直接開始複習 Level ${item.level}`}
                  className="inline-flex items-center gap-1 rounded-lg bg-sky-600 px-2.5 py-1 text-[11px] font-bold text-white transition hover:bg-sky-700"
                >
                  <Play className="h-3 w-3 fill-current" />
                  複習
                </button>
              </div>

              <button
                type="button"
                onClick={() => openVocab7000Level(item.level)}
                className="mt-3 w-full text-left"
              >
                <div className="h-2 w-full overflow-hidden rounded-full bg-slate-200 dark:bg-slate-800">
                  <div
                    className="h-full rounded-full bg-gradient-to-r from-sky-600 to-teal-500 transition-all duration-500"
                    style={{ width: `${item.pct}%` }}
                  />
                </div>
                <div className="mt-1.5 flex items-center justify-between text-[11px] text-slate-400">
                  <span>熟悉與精熟比例</span>
                  <span className="font-mono font-bold text-sky-600 dark:text-sky-400">
                    {item.pct}%
                  </span>
                </div>
              </button>
            </div>
          ))}
        </div>
      </section>

      <ImportModal open={importOpen} onClose={() => setImportOpen(false)} />
    </div>
  );
};
