import React, { useMemo, useState } from 'react';
import {
  AlertCircle,
  CheckCircle2,
  FileText,
  Headphones,
  Keyboard,
  Layers,
  Link2,
  ListChecks,
  Scissors,
  Sparkles,
} from 'lucide-react';
import { useApp } from '../../context/AppContext';
import type { StudyMode, WordSource } from '../../types';
import { formatRelativeTime } from '../../utils/date';
import { EmptyState } from '../common/EmptyState';
import { HighlightedExample } from '../common/HighlightedExample';
import { MasteryBadge } from '../common/MasteryBadge';
import { SpeakButton } from '../common/SpeakButton';

export const MistakeBookPage: React.FC = () => {
  const { data, wordMap, removeFromMistakes, startStudySession, pushToast, setActiveTab } =
    useApp();

  const [sortBy, setSortBy] = useState<'most-wrong' | 'recent'>('most-wrong');
  const [sourceFilter, setSourceFilter] = useState<'all' | WordSource>('all');

  const mistakeItems = useMemo(() => {
    const list = Object.values(data.mistakes)
      .map((entry) => {
        const word = wordMap.get(entry.wordId);
        return word ? { entry, word } : null;
      })
      .filter((item): item is NonNullable<typeof item> => Boolean(item));

    const filtered = list.filter((item) =>
      sourceFilter === 'all' ? true : item.word.source === sourceFilter
    );

    return filtered.sort((a, b) => {
      if (sortBy === 'most-wrong') {
        return b.entry.wrongCount - a.entry.wrongCount || b.entry.lastWrongAt - a.entry.lastWrongAt;
      }
      return b.entry.lastWrongAt - a.entry.lastWrongAt;
    });
  }, [data.mistakes, wordMap, sortBy, sourceFilter]);

  const readyToGraduate = useMemo(
    () => mistakeItems.filter((item) => item.entry.consecutiveCorrectInReview >= 2),
    [mistakeItems]
  );

  const handleLaunchMistakeReview = (mode: StudyMode) => {
    if (mistakeItems.length === 0) {
      pushToast('目前篩選條件下沒有錯題需要複習！', 'info');
      return;
    }
    startStudySession(mode, {
      type: 'custom-list',
      wordIds: mistakeItems.map((i) => i.word.id),
      label:
        sourceFilter === 'all'
          ? '錯題斬詞本複習'
          : sourceFilter === 'custom'
            ? '錯題複習（自建筆記）'
            : '錯題複習（7000單）',
      isMistakeReview: true,
    });
  };

  return (
    <div className="space-y-5">
      {/* Header */}
      <div className="space-y-3">
        <div>
          <h1 className="text-2xl font-extrabold tracking-tight text-slate-900 dark:text-white">
            錯題本與斬詞複習
          </h1>
          <p className="mt-1 text-sm text-slate-500 dark:text-slate-400">
            在翻卡按「忘記」、各模式測驗或對戰大廳答錯的單字皆會自動收錄於此；連續答對 2 次即可斬詞移出。
          </p>
        </div>

        {/* One-click Review CTA Bar: 翻卡 / 選擇題 / 克漏字 / 搭配詞 / 打字 / 連播 */}
        {mistakeItems.length > 0 && (
          <div className="flex flex-wrap items-center gap-2">
            <button
              type="button"
              onClick={() => handleLaunchMistakeReview('flashcard')}
              className="inline-flex items-center gap-1.5 rounded-xl bg-rose-600 px-3.5 py-2 text-xs font-bold text-white shadow-xs transition hover:bg-rose-700"
            >
              <Layers className="h-3.5 w-3.5" />
              錯題翻卡 ({mistakeItems.length})
            </button>
            <button
              type="button"
              onClick={() => handleLaunchMistakeReview('multiple-choice')}
              className="inline-flex items-center gap-1.5 rounded-xl border border-slate-200 bg-white px-3 py-2 text-xs font-semibold text-slate-700 transition hover:bg-slate-50 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-200"
            >
              <ListChecks className="h-3.5 w-3.5 text-sky-500" />
              選擇題
            </button>
            <button
              type="button"
              onClick={() => handleLaunchMistakeReview('sentence-cloze')}
              className="inline-flex items-center gap-1.5 rounded-xl border border-slate-200 bg-white px-3 py-2 text-xs font-semibold text-slate-700 transition hover:bg-slate-50 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-200"
            >
              <FileText className="h-3.5 w-3.5 text-cyan-500" />
              例句克漏字
            </button>
            <button
              type="button"
              onClick={() => handleLaunchMistakeReview('collocation')}
              className="inline-flex items-center gap-1.5 rounded-xl border border-slate-200 bg-white px-3 py-2 text-xs font-semibold text-slate-700 transition hover:bg-slate-50 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-200"
            >
              <Link2 className="h-3.5 w-3.5 text-teal-500" />
              搭配詞
            </button>
            <button
              type="button"
              onClick={() => handleLaunchMistakeReview('typing')}
              className="inline-flex items-center gap-1.5 rounded-xl border border-slate-200 bg-white px-3 py-2 text-xs font-semibold text-slate-700 transition hover:bg-slate-50 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-200"
            >
              <Keyboard className="h-3.5 w-3.5 text-slate-500" />
              打字填空
            </button>
            <button
              type="button"
              onClick={() => handleLaunchMistakeReview('audio-autoplay')}
              className="inline-flex items-center gap-1.5 rounded-xl border border-teal-200 bg-teal-50 px-3 py-2 text-xs font-bold text-teal-700 transition hover:bg-teal-100 dark:border-teal-800 dark:bg-teal-950/60 dark:text-teal-300"
            >
              <Headphones className="h-3.5 w-3.5" />
              錯題聽力連播
            </button>
          </div>
        )}
      </div>

      {/* Ready to Graduate Banner */}
      {readyToGraduate.length > 0 && (
        <div className="flex flex-col justify-between gap-3 rounded-2xl border border-emerald-200 bg-emerald-50/80 p-4 sm:flex-row sm:items-center dark:border-emerald-900/60 dark:bg-emerald-950/30">
          <div className="flex items-start gap-2.5">
            <Sparkles className="mt-0.5 h-5 w-5 shrink-0 text-emerald-600 dark:text-emerald-400" />
            <div>
              <p className="text-sm font-bold text-emerald-900 dark:text-emerald-200">
                有 {readyToGraduate.length} 個單字已連續答對 2 次，達到斬詞標準！
              </p>
              <p className="text-xs text-emerald-700 dark:text-emerald-300/80">
                點擊右側按鈕即可一次移出這些已精熟的單字。
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={() => {
              readyToGraduate.forEach((item) => removeFromMistakes(item.word.id));
              pushToast(`太棒了！已斬除 ${readyToGraduate.length} 個已掌握單字！`, 'success');
            }}
            className="inline-flex shrink-0 items-center justify-center gap-1.5 rounded-xl bg-emerald-600 px-4 py-2 text-xs font-semibold text-white transition hover:bg-emerald-700"
          >
            <Scissors className="h-3.5 w-3.5" />
            一鍵斬除已達標單字 ({readyToGraduate.length})
          </button>
        </div>
      )}

      {/* Filter Controls */}
      <div className="flex flex-col justify-between gap-3 rounded-2xl border border-slate-200/90 bg-white p-4 sm:flex-row sm:items-center dark:border-slate-800 dark:bg-[#111E33]">
        <div className="flex flex-wrap items-center gap-2">
          <span className="text-xs font-semibold text-slate-500 dark:text-slate-400">排序：</span>
          <div className="inline-flex rounded-xl border border-slate-200 bg-slate-100/80 p-0.5 text-xs dark:border-slate-700 dark:bg-slate-800">
            <button
              type="button"
              onClick={() => setSortBy('most-wrong')}
              className={`rounded-lg px-2.5 py-1 font-semibold transition ${
                sortBy === 'most-wrong'
                  ? 'bg-white text-sky-700 shadow-xs dark:bg-slate-700 dark:text-sky-300'
                  : 'text-slate-600 dark:text-slate-400'
              }`}
            >
              錯誤次數最多
            </button>
            <button
              type="button"
              onClick={() => setSortBy('recent')}
              className={`rounded-lg px-2.5 py-1 font-semibold transition ${
                sortBy === 'recent'
                  ? 'bg-white text-sky-700 shadow-xs dark:bg-slate-700 dark:text-sky-300'
                  : 'text-slate-600 dark:text-slate-400'
              }`}
            >
              最近答錯
            </button>
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <span className="text-xs font-semibold text-slate-500 dark:text-slate-400">來源：</span>
          <div className="inline-flex rounded-xl border border-slate-200 bg-slate-100/80 p-0.5 text-xs dark:border-slate-700 dark:bg-slate-800">
            {(
              [
                { id: 'all', label: '全部來源' },
                { id: 'custom', label: '我的筆記' },
                { id: 'vocab7000', label: '7000單' },
              ] as const
            ).map((opt) => (
              <button
                key={opt.id}
                type="button"
                onClick={() => setSourceFilter(opt.id)}
                className={`rounded-lg px-2.5 py-1 font-semibold transition ${
                  sourceFilter === opt.id
                    ? 'bg-white text-sky-700 shadow-xs dark:bg-slate-700 dark:text-sky-300'
                    : 'text-slate-600 dark:text-slate-400'
                }`}
              >
                {opt.label}
              </button>
            ))}
          </div>
        </div>
      </div>

      {/* Mistake List */}
      {mistakeItems.length === 0 ? (
        <EmptyState
          icon={<CheckCircle2 className="h-6 w-6 text-emerald-500" />}
          title="目前沒有待複習的錯題！"
          description="太棒了！當你在翻卡標記「忘記」或在測驗／對戰答錯時，系統會自動把該單字收進這裡集中加強。"
          action={
            <button
              type="button"
              onClick={() => setActiveTab('dashboard')}
              className="rounded-xl bg-sky-600 px-4 py-2 text-sm font-semibold text-white hover:bg-sky-700"
            >
              前往總覽快速開測
            </button>
          }
        />
      ) : (
        <div className="space-y-3">
          {mistakeItems.map(({ entry, word }) => {
            const canGraduate = entry.consecutiveCorrectInReview >= 2;
            const deckName =
              word.source === 'custom'
                ? data.decks.find((d) => d.id === word.deckId)?.name ?? '我的筆記'
                : `7000單 Level ${word.level}`;

            return (
              <div
                key={word.id}
                className={`rounded-2xl border bg-white p-4 shadow-xs transition dark:bg-[#111E33] ${
                  canGraduate
                    ? 'border-emerald-300 dark:border-emerald-800'
                    : 'border-slate-200 dark:border-slate-800'
                }`}
              >
                <div className="flex flex-col justify-between gap-4 sm:flex-row sm:items-start">
                  <div className="min-w-0 flex-1">
                    <div className="flex flex-wrap items-center gap-2">
                      <h3 className="text-lg font-bold text-slate-900 dark:text-white">
                        {word.word}
                      </h3>
                      {word.phonetic && (
                        <span className="font-mono text-xs text-slate-400">{word.phonetic}</span>
                      )}
                      <span className="rounded-md bg-slate-100 px-1.5 py-0.5 text-xs font-medium text-slate-600 dark:bg-slate-800 dark:text-slate-300">
                        {word.pos}
                      </span>
                      <span className="inline-flex items-center gap-1 rounded-full bg-rose-100 px-2 py-0.5 text-xs font-bold text-rose-700 dark:bg-rose-950 dark:text-rose-300">
                        <AlertCircle className="h-3 w-3" />
                        錯 {entry.wrongCount} 次
                      </span>
                      <span className="rounded-md bg-sky-50 px-2 py-0.5 text-[11px] font-medium text-sky-700 dark:bg-sky-950/60 dark:text-sky-300">
                        {deckName}
                      </span>
                      <MasteryBadge progress={data.progress[word.id]} />
                    </div>

                    <p className="mt-1.5 text-sm font-medium text-slate-800 dark:text-slate-200">
                      {word.meaning}
                    </p>

                    {word.example && (
                      <p className="mt-2 text-xs leading-relaxed text-slate-500 dark:text-slate-400">
                        例句：<HighlightedExample word={word.word} example={word.example} />
                      </p>
                    )}

                    <div className="mt-2.5 flex flex-wrap items-center gap-3 text-xs text-slate-400">
                      <span>最近答錯：{formatRelativeTime(entry.lastWrongAt)}</span>
                      <span
                        className={
                          canGraduate
                            ? 'font-semibold text-emerald-600 dark:text-emerald-400'
                            : 'text-slate-500 dark:text-slate-400'
                        }
                      >
                        複習連續答對：{Math.min(2, entry.consecutiveCorrectInReview)} / 2
                        {canGraduate && '（已達斬詞條件）'}
                      </span>
                    </div>
                  </div>

                  <div className="flex shrink-0 items-center gap-2">
                    <SpeakButton text={word.word} />
                    <button
                      type="button"
                      onClick={() => {
                        removeFromMistakes(word.id);
                        pushToast(`已將「${word.word}」標記已精熟並移出錯題本`, 'success');
                      }}
                      className={`inline-flex items-center gap-1.5 rounded-xl px-3 py-1.5 text-xs font-semibold transition ${
                        canGraduate
                          ? 'bg-emerald-600 text-white hover:bg-emerald-700'
                          : 'border border-slate-200 bg-white text-slate-600 hover:border-emerald-300 hover:bg-emerald-50 hover:text-emerald-700 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-300 dark:hover:border-emerald-700 dark:hover:text-emerald-300'
                      }`}
                    >
                      <Scissors className="h-3.5 w-3.5" />
                      已精熟移出
                    </button>
                  </div>
                </div>
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
};
