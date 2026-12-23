import React, { useEffect, useMemo, useState } from 'react';
import {
  AlertCircle,
  BookOpen,
  GraduationCap,
  Keyboard,
  Layers,
  ListChecks,
  NotebookPen,
  Play,
  Shuffle,
  Trophy,
} from 'lucide-react';
import { useApp } from '../../context/AppContext';
import type { SessionResult, StudyMode, StudyScope, VocabWord } from '../../types';
import { shuffleArray } from '../../utils/quizHelpers';
import { FlashcardMode } from './FlashcardMode';
import { MultipleChoiceMode } from './MultipleChoiceMode';
import { SessionSummary } from './SessionSummary';
import { TypingClozeMode } from './TypingClozeMode';

export const StudyHubPage: React.FC = () => {
  const {
    data,
    currentWeek,
    vocab7000Words,
    activeStudySession,
    startStudySession,
    exitStudySession,
    getWordsForScope,
    pushToast,
  } = useApp();

  const [selectedScopeType, setSelectedScopeType] = useState<
    'weekly' | 'deck' | 'all-custom' | 'mistakes' | 'vocab7000'
  >('weekly');
  const [selectedDeckId, setSelectedDeckId] = useState<string>(data.decks[0]?.id || '');
  const [selected7000Level, setSelected7000Level] = useState<'all' | 5 | 6>('all');
  const [selectedMode, setSelectedMode] = useState<StudyMode>('flashcard');
  const [shuffleOrder, setShuffleOrder] = useState(true);
  const [limitCount, setLimitCount] = useState<number>(0); // 0 = all

  const [sessionWords, setSessionWords] = useState<VocabWord[]>([]);
  const [sessionResult, setSessionResult] = useState<SessionResult | null>(null);

  // Sync sessionWords whenever activeStudySession changes
  useEffect(() => {
    if (!activeStudySession) {
      setSessionWords([]);
      setSessionResult(null);
      return;
    }
    const baseWords = getWordsForScope(activeStudySession.scope);
    const ordered = shuffleOrder ? shuffleArray(baseWords) : baseWords;
    const sliced = limitCount > 0 && activeStudySession.scope.type === 'vocab7000'
      ? ordered.slice(0, limitCount)
      : ordered;
    setSessionWords(sliced);
    setSessionResult(null);
  }, [activeStudySession, getWordsForScope, shuffleOrder, limitCount]);

  const currentScopeObject = useMemo<StudyScope>(() => {
    if (selectedScopeType === 'deck') {
      const deck = data.decks.find((d) => d.id === selectedDeckId) ?? data.decks[0];
      return {
        type: 'deck',
        deckId: deck?.id ?? '',
        label: deck ? `筆記卡組：${deck.name}` : '筆記卡組',
      };
    }
    if (selectedScopeType === 'all-custom') {
      return { type: 'all-custom', label: '全部自建筆記單字' };
    }
    if (selectedScopeType === 'mistakes') {
      return { type: 'mistakes', label: '錯題斬詞本' };
    }
    if (selectedScopeType === 'vocab7000') {
      return {
        type: 'vocab7000',
        level: selected7000Level,
        label:
          selected7000Level === 'all'
            ? '7000 單 L5/L6 全部詞庫'
            : `7000 單 Level ${selected7000Level}`,
      };
    }
    return { type: 'weekly', label: `本週 7000 單挑戰 (${currentWeek.weekKey})` };
  }, [selectedScopeType, selectedDeckId, selected7000Level, data.decks, currentWeek.weekKey]);

  const previewCount = useMemo(
    () => getWordsForScope(currentScopeObject).length,
    [getWordsForScope, currentScopeObject]
  );

  const handleStart = () => {
    const words = getWordsForScope(currentScopeObject);
    if (words.length === 0) {
      pushToast('所選範圍目前沒有單字，請先匯入或選擇其他範圍！', 'warning');
      return;
    }
    startStudySession(selectedMode, currentScopeObject);
  };

  // Active Study Mode Render
  if (activeStudySession) {
    if (sessionResult) {
      return (
        <SessionSummary
          result={sessionResult}
          onRetryAll={() => {
            startStudySession(activeStudySession.mode, activeStudySession.scope);
          }}
          onRetryWrongOnly={(wrongIds) => {
            startStudySession(activeStudySession.mode, {
              type: 'custom-list',
              wordIds: wrongIds,
              label: `${activeStudySession.scope.label}（本次錯題加強）`,
              isMistakeReview: true,
            });
          }}
          onExit={() => {
            setSessionResult(null);
            exitStudySession();
          }}
        />
      );
    }

    if (sessionWords.length === 0) {
      return (
        <div className="mx-auto max-w-lg rounded-2xl border border-slate-200 bg-white p-8 text-center dark:border-slate-800 dark:bg-slate-900">
          <p className="text-base font-bold text-slate-900 dark:text-white">此範圍目前沒有可測驗的單字</p>
          <button
            type="button"
            onClick={exitStudySession}
            className="mt-4 rounded-xl bg-indigo-600 px-4 py-2 text-sm font-semibold text-white"
          >
            返回選擇範圍
          </button>
        </div>
      );
    }

    if (activeStudySession.mode === 'flashcard') {
      return (
        <FlashcardMode
          key={activeStudySession.sessionKey}
          words={sessionWords}
          scopeLabel={activeStudySession.scope.label}
          onComplete={setSessionResult}
          onExit={exitStudySession}
        />
      );
    }

    if (activeStudySession.mode === 'multiple-choice') {
      return (
        <MultipleChoiceMode
          key={activeStudySession.sessionKey}
          words={sessionWords}
          scopeLabel={activeStudySession.scope.label}
          onComplete={setSessionResult}
          onExit={exitStudySession}
        />
      );
    }

    return (
      <TypingClozeMode
        key={activeStudySession.sessionKey}
        words={sessionWords}
        scopeLabel={activeStudySession.scope.label}
        onComplete={setSessionResult}
        onExit={exitStudySession}
      />
    );
  }

  // Study Configuration Hub
  const mistakeCount = Object.keys(data.mistakes).length;

  return (
    <div className="mx-auto max-w-4xl space-y-6">
      <div>
        <h1 className="text-2xl font-extrabold tracking-tight text-slate-900 dark:text-white">
          背誦與測驗中心
        </h1>
        <p className="mt-1 text-sm text-slate-500 dark:text-slate-400">
          自由組合測驗範圍與三種記憶模式，所有答題紀錄皆自動追蹤並同步更新熟練度與錯題本。
        </p>
      </div>

      {/* Step 1: Scope */}
      <div className="rounded-2xl border border-slate-200 bg-white p-5 shadow-xs dark:border-slate-800 dark:bg-slate-900">
        <h2 className="text-xs font-bold tracking-wide text-slate-500 uppercase dark:text-slate-400">
          1. 選擇測驗範圍
        </h2>

        <div className="mt-3 grid gap-2.5 sm:grid-cols-2 lg:grid-cols-3">
          {[
            {
              id: 'weekly' as const,
              title: '7000 單本週任務',
              desc: `${currentWeek.completedWordIds.length} / ${currentWeek.wordIds.length} 字已完成`,
              icon: Trophy,
              accent: 'text-indigo-500',
            },
            {
              id: 'mistakes' as const,
              title: '錯題斬詞本',
              desc: `${mistakeCount} 個待複習錯題`,
              icon: AlertCircle,
              accent: 'text-rose-500',
            },
            {
              id: 'deck' as const,
              title: '單一筆記卡組',
              desc: `${data.decks.length} 個自建卡組`,
              icon: NotebookPen,
              accent: 'text-sky-500',
            },
            {
              id: 'all-custom' as const,
              title: '全部自建單字',
              desc: `共 ${data.customWords.length} 個筆記單字`,
              icon: BookOpen,
              accent: 'text-emerald-500',
            },
            {
              id: 'vocab7000' as const,
              title: '7000 單 L5/L6 題庫',
              desc: `共 ${vocab7000Words.length} 個進階字`,
              icon: GraduationCap,
              accent: 'text-violet-500',
            },
          ].map((item) => {
            const Icon = item.icon;
            const active = selectedScopeType === item.id;
            return (
              <button
                key={item.id}
                type="button"
                onClick={() => setSelectedScopeType(item.id)}
                className={`flex items-start gap-3 rounded-xl border p-3.5 text-left transition ${
                  active
                    ? 'border-indigo-500 bg-indigo-50/70 ring-1 ring-indigo-500 dark:bg-indigo-950/50'
                    : 'border-slate-200 bg-white hover:bg-slate-50 dark:border-slate-800 dark:bg-slate-900 dark:hover:bg-slate-800/70'
                }`}
              >
                <Icon className={`mt-0.5 h-5 w-5 shrink-0 ${item.accent}`} />
                <div>
                  <p className="text-sm font-bold text-slate-900 dark:text-white">{item.title}</p>
                  <p className="mt-0.5 text-xs text-slate-500 dark:text-slate-400">{item.desc}</p>
                </div>
              </button>
            );
          })}
        </div>

        {/* Sub-selectors */}
        {selectedScopeType === 'deck' && data.decks.length > 0 && (
          <div className="mt-4">
            <label className="mb-1.5 block text-xs font-medium text-slate-600 dark:text-slate-300">
              指定卡組
            </label>
            <select
              value={selectedDeckId}
              onChange={(e) => setSelectedDeckId(e.target.value)}
              className="w-full rounded-xl border border-slate-200 bg-slate-50 px-3.5 py-2.5 text-sm text-slate-900 outline-none focus:border-indigo-500 dark:border-slate-700 dark:bg-slate-800 dark:text-white"
            >
              {data.decks.map((d) => {
                const cnt = data.customWords.filter((w) => w.deckId === d.id).length;
                return (
                  <option key={d.id} value={d.id}>
                    {d.name}（{cnt} 字）
                  </option>
                );
              })}
            </select>
          </div>
        )}

        {selectedScopeType === 'vocab7000' && (
          <div className="mt-4 flex flex-wrap items-center gap-3">
            <div className="inline-flex rounded-xl border border-slate-200 bg-slate-100/70 p-0.5 text-xs dark:border-slate-700 dark:bg-slate-800">
              {(
                [
                  { id: 'all', label: 'L5 + L6 混合' },
                  { id: 5, label: '僅 Level 5' },
                  { id: 6, label: '僅 Level 6' },
                ] as const
              ).map((opt) => (
                <button
                  key={String(opt.id)}
                  type="button"
                  onClick={() => setSelected7000Level(opt.id)}
                  className={`rounded-lg px-3 py-1.5 font-semibold transition ${
                    selected7000Level === opt.id
                      ? 'bg-white text-indigo-700 shadow-xs dark:bg-slate-700 dark:text-indigo-300'
                      : 'text-slate-600 dark:text-slate-400'
                  }`}
                >
                  {opt.label}
                </button>
              ))}
            </div>

            <select
              value={limitCount}
              onChange={(e) => setLimitCount(Number(e.target.value))}
              className="rounded-xl border border-slate-200 bg-slate-50 px-3 py-1.5 text-xs font-medium text-slate-700 outline-none dark:border-slate-700 dark:bg-slate-800 dark:text-slate-200"
            >
              <option value={10}>每次抽 10 題</option>
              <option value={20}>每次抽 20 題</option>
              <option value={30}>每次抽 30 題</option>
              <option value={0}>全部題目</option>
            </select>
          </div>
        )}
      </div>

      {/* Step 2: Mode */}
      <div className="rounded-2xl border border-slate-200 bg-white p-5 shadow-xs dark:border-slate-800 dark:bg-slate-900">
        <h2 className="text-xs font-bold tracking-wide text-slate-500 uppercase dark:text-slate-400">
          2. 選擇學習模式
        </h2>

        <div className="mt-3 grid gap-3 sm:grid-cols-3">
          {[
            {
              id: 'flashcard' as const,
              title: '翻卡模式',
              desc: '3D 翻轉動畫、發音朗讀、快捷鍵快速篩選認識與不認識',
              icon: Layers,
            },
            {
              id: 'multiple-choice' as const,
              title: '選擇題模式',
              desc: '四選一智慧干擾選項，支援英選中／中選英即時解析',
              icon: ListChecks,
            },
            {
              id: 'typing' as const,
              title: '打字填空模式',
              desc: '拼寫與例句克漏字填空，答錯提供紅綠字元差異對照',
              icon: Keyboard,
            },
          ].map((mode) => {
            const Icon = mode.icon;
            const active = selectedMode === mode.id;
            return (
              <button
                key={mode.id}
                type="button"
                onClick={() => setSelectedMode(mode.id)}
                className={`flex flex-col rounded-2xl border p-4 text-left transition ${
                  active
                    ? 'border-indigo-500 bg-indigo-50/70 ring-1 ring-indigo-500 dark:bg-indigo-950/50'
                    : 'border-slate-200 bg-white hover:bg-slate-50 dark:border-slate-800 dark:bg-slate-900 dark:hover:bg-slate-800/70'
                }`}
              >
                <div className="flex h-9 w-9 items-center justify-center rounded-xl bg-indigo-100 text-indigo-600 dark:bg-indigo-950 dark:text-indigo-400">
                  <Icon className="h-5 w-5" />
                </div>
                <p className="mt-3 text-sm font-bold text-slate-900 dark:text-white">
                  {mode.title}
                </p>
                <p className="mt-1 text-xs leading-relaxed text-slate-500 dark:text-slate-400">
                  {mode.desc}
                </p>
              </button>
            );
          })}
        </div>

        {/* Options & Launch */}
        <div className="mt-5 flex flex-col items-stretch justify-between gap-3 border-t border-slate-100 pt-4 sm:flex-row sm:items-center dark:border-slate-800">
          <label className="inline-flex cursor-pointer items-center gap-2 text-xs font-medium text-slate-600 dark:text-slate-300">
            <input
              type="checkbox"
              checked={shuffleOrder}
              onChange={(e) => setShuffleOrder(e.target.checked)}
              className="h-4 w-4 rounded accent-indigo-600"
            />
            <Shuffle className="h-3.5 w-3.5 text-slate-400" />
            隨機打亂出題順序
          </label>

          <button
            type="button"
            onClick={handleStart}
            disabled={previewCount === 0}
            className="inline-flex items-center justify-center gap-2 rounded-xl bg-indigo-600 px-6 py-3 text-sm font-bold text-white shadow-sm shadow-indigo-600/20 transition hover:bg-indigo-700 disabled:cursor-not-allowed disabled:opacity-50"
          >
            <Play className="h-4 w-4 fill-current" />
            開始練習（{selectedScopeType === 'vocab7000' && limitCount > 0 ? Math.min(limitCount, previewCount) : previewCount} 題）
          </button>
        </div>
      </div>
    </div>
  );
};
