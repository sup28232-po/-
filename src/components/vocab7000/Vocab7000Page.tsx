import React, { useMemo, useState } from 'react';
import {
  FileJson,
  FileText,
  GraduationCap,
  Headphones,
  Layers,
  ListChecks,
  Search,
  Upload,
  X,
} from 'lucide-react';
import { useApp } from '../../context/AppContext';
import type { MasteryLevel, StudyMode, VocabLevel } from '../../types';
import { parseVocab7000ExtensionJson } from '../../utils/importParser';
import { getMasteryLevel } from '../../utils/mastery';
import { HighlightedExample } from '../common/HighlightedExample';
import { MasteryBadge } from '../common/MasteryBadge';
import { SpeakButton } from '../common/SpeakButton';
import { WeeklyChallengeCard } from './WeeklyChallengeCard';

const EXTENSION_SAMPLE_JSON = `[
  {
    "word": "ubiquitous",
    "level": 6,
    "phonetic": "/juːˈbɪk.wɪ.təs/",
    "pos": "adj.",
    "meaning": "無所不在的、隨處可見的",
    "example": "Convenience stores are ubiquitous across Taiwan.",
    "exampleZh": "便利商店在台灣隨處可見。"
  }
]`;

export const Vocab7000Page: React.FC = () => {
  const {
    data,
    vocab7000Words,
    vocab7000LevelFilter,
    setVocab7000LevelFilter,
    importExtraVocab7000,
    startStudySession,
    pushToast,
  } = useApp();

  const [masteryFilter, setMasteryFilter] = useState<'all' | MasteryLevel>('all');
  const [query, setQuery] = useState('');
  const [visibleLimit, setVisibleLimit] = useState(60);
  const [importOpen, setImportOpen] = useState(false);
  const [jsonInput, setJsonInput] = useState('');
  const [importFeedback, setImportFeedback] = useState<string | null>(null);

  const levelCounts = useMemo(() => {
    const counts: Record<VocabLevel, number> = { 1: 0, 2: 0, 3: 0, 4: 0, 5: 0, 6: 0 };
    for (const w of vocab7000Words) {
      if (w.level) counts[w.level] = (counts[w.level] ?? 0) + 1;
    }
    return counts;
  }, [vocab7000Words]);

  const filteredWords = useMemo(() => {
    const q = query.trim().toLowerCase();
    return vocab7000Words.filter((w) => {
      if (vocab7000LevelFilter !== 'all' && w.level !== vocab7000LevelFilter) return false;
      if (masteryFilter !== 'all' && getMasteryLevel(data.progress[w.id]) !== masteryFilter) {
        return false;
      }
      if (!q) return true;
      return (
        w.word.toLowerCase().includes(q) ||
        w.meaning.toLowerCase().includes(q) ||
        (w.example?.toLowerCase().includes(q) ?? false)
      );
    });
  }, [vocab7000Words, vocab7000LevelFilter, masteryFilter, query, data.progress]);

  const launchCurrentLevel = (mode: StudyMode) => {
    const label =
      vocab7000LevelFilter === 'all'
        ? '7000單（Level 1–6）'
        : `7000單 Level ${vocab7000LevelFilter}`;
    startStudySession(
      mode,
      { type: 'vocab7000', level: vocab7000LevelFilter, label },
      { limit: mode === 'audio-autoplay' ? 50 : 20 }
    );
  };

  const handleImportExtension = () => {
    const existingSet = new Set(vocab7000Words.map((w) => w.word.toLowerCase()));
    const result = parseVocab7000ExtensionJson(jsonInput, existingSet);
    if (result.errors.length > 0 && result.words.length === 0) {
      setImportFeedback(result.errors[0]);
      return;
    }

    const added = importExtraVocab7000(result.words);
    const notes: string[] = [];
    if (result.skippedLowLevel > 0) {
      notes.push(`已略過 ${result.skippedLowLevel} 筆缺少有效 level (1–6) 的單字`);
    }
    if (result.skippedDuplicate > 0) {
      notes.push(`略過 ${result.skippedDuplicate} 筆重複單字`);
    }

    if (added > 0) {
      pushToast(
        `成功擴充 ${added} 個 7000 單字${notes.length ? `（${notes.join('，')}）` : ''}`,
        'success'
      );
      setJsonInput('');
      setImportFeedback(null);
      setImportOpen(false);
    } else {
      setImportFeedback(
        `未匯入任何新單字。${notes.join('；') || '請確認每筆資料皆包含 level: 1–6。'}`
      );
    }
  };

  const handleUploadFile = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    const text = await file.text();
    setJsonInput(text);
    setImportFeedback(null);
    e.target.value = '';
  };

  return (
    <div className="space-y-5">
      {/* Header Row */}
      <div className="flex flex-col justify-between gap-3 sm:flex-row sm:items-end">
        <div>
          <h2 className="text-xl font-extrabold tracking-tight text-slate-900 dark:text-white">
            高中英文 7000 單（Level 1–6）
          </h2>
          <p className="mt-0.5 text-xs text-slate-500 sm:text-sm dark:text-slate-400">
            收錄共 <strong className="text-slate-800 dark:text-slate-200">{vocab7000Words.length}</strong> 字（含官方 L4–L6 全詞庫與 L1–L3 高頻核心字，並支援匯入擴充 JSON）。
          </p>
        </div>

        <button
          type="button"
          onClick={() => setImportOpen(true)}
          className="inline-flex shrink-0 items-center justify-center gap-1.5 rounded-xl border border-sky-200 bg-sky-50 px-3.5 py-2 text-xs font-bold text-sky-700 transition hover:bg-sky-100 dark:border-sky-800 dark:bg-sky-950/60 dark:text-sky-300"
        >
          <FileJson className="h-4 w-4" />
          匯入擴充詞庫 (JSON)
        </button>
      </div>

      {/* Weekly Challenge Section */}
      <WeeklyChallengeCard />

      {/* Vocab Browser */}
      <div className="rounded-2xl border border-slate-200/90 bg-white p-4 shadow-xs sm:p-5 dark:border-slate-800 dark:bg-[#111E33]">
        <div className="flex flex-col justify-between gap-3">
          {/* Level 1-6 Filter Pills */}
          <div className="flex flex-wrap items-center gap-1.5">
            <span className="mr-1 inline-flex items-center gap-1 text-xs font-bold text-slate-600 dark:text-slate-300">
              <GraduationCap className="h-4 w-4 text-sky-500" />
              級數：
            </span>
            {(
              [
                { id: 'all', label: `全部 (${vocab7000Words.length})` },
                { id: 1, label: `L1 (${levelCounts[1]})` },
                { id: 2, label: `L2 (${levelCounts[2]})` },
                { id: 3, label: `L3 (${levelCounts[3]})` },
                { id: 4, label: `L4 (${levelCounts[4]})` },
                { id: 5, label: `L5 (${levelCounts[5]})` },
                { id: 6, label: `L6 (${levelCounts[6]})` },
              ] as const
            ).map((tab) => (
              <button
                key={String(tab.id)}
                type="button"
                onClick={() => {
                  setVocab7000LevelFilter(tab.id);
                  setVisibleLimit(60);
                }}
                className={`rounded-xl px-2.5 py-1.5 text-xs font-bold transition ${
                  vocab7000LevelFilter === tab.id
                    ? 'bg-sky-600 text-white shadow-2xs'
                    : 'bg-slate-100 text-slate-600 hover:bg-slate-200 dark:bg-slate-800 dark:text-slate-300 dark:hover:bg-slate-700'
                }`}
              >
                {tab.label}
              </button>
            ))}
          </div>

          {/* Quick Launch Buttons: 翻卡 / 選擇題 / 克漏字 / 連播 */}
          <div className="flex flex-wrap items-center gap-2">
            <button
              type="button"
              onClick={() => launchCurrentLevel('flashcard')}
              className="inline-flex items-center gap-1.5 rounded-xl bg-sky-600 px-3 py-2 text-xs font-bold text-white transition hover:bg-sky-700"
            >
              <Layers className="h-3.5 w-3.5" />
              翻卡（20題）
            </button>
            <button
              type="button"
              onClick={() => launchCurrentLevel('multiple-choice')}
              className="inline-flex items-center gap-1.5 rounded-xl border border-slate-200 bg-white px-3 py-2 text-xs font-semibold text-slate-700 transition hover:bg-slate-50 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-200"
            >
              <ListChecks className="h-3.5 w-3.5 text-sky-500" />
              選擇題測驗
            </button>
            <button
              type="button"
              onClick={() => launchCurrentLevel('sentence-cloze')}
              className="inline-flex items-center gap-1.5 rounded-xl border border-slate-200 bg-white px-3 py-2 text-xs font-semibold text-slate-700 transition hover:bg-slate-50 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-200"
            >
              <FileText className="h-3.5 w-3.5 text-cyan-500" />
              例句克漏字
            </button>
            <button
              type="button"
              onClick={() => launchCurrentLevel('audio-autoplay')}
              className="inline-flex items-center gap-1.5 rounded-xl border border-teal-200 bg-teal-50 px-3 py-2 text-xs font-bold text-teal-700 transition hover:bg-teal-100 dark:border-teal-800 dark:bg-teal-950/60 dark:text-teal-300"
            >
              <Headphones className="h-3.5 w-3.5" />
              通勤聽力連播
            </button>
          </div>
        </div>

        {/* Search & Mastery Filter */}
        <div className="mt-4 flex flex-col gap-3 sm:flex-row">
          <div className="relative flex-1">
            <Search className="pointer-events-none absolute top-1/2 left-3.5 h-4 w-4 -translate-y-1/2 text-slate-400" />
            <input
              type="text"
              value={query}
              onChange={(e) => {
                setQuery(e.target.value);
                setVisibleLimit(60);
              }}
              placeholder="搜尋英文單字、中文釋義或例句..."
              className="w-full rounded-xl border border-slate-200 bg-slate-50/70 py-2 pr-4 pl-10 text-sm text-slate-900 outline-none transition focus:border-sky-500 focus:bg-white dark:border-slate-700 dark:bg-slate-800/70 dark:text-white dark:focus:border-sky-400 dark:focus:bg-slate-800"
            />
          </div>
          <select
            value={masteryFilter}
            onChange={(e) => setMasteryFilter(e.target.value as 'all' | MasteryLevel)}
            className="rounded-xl border border-slate-200 bg-slate-50/70 px-3.5 py-2 text-sm text-slate-700 outline-none focus:border-sky-500 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-200"
          >
            <option value="all">全部熟練度</option>
            <option value="unlearned">未學習</option>
            <option value="needs-work">需加強</option>
            <option value="familiar">熟悉</option>
            <option value="mastered">已精熟</option>
          </select>
        </div>

        {/* Word Grid */}
        <div className="mt-4 grid gap-3 md:grid-cols-2">
          {filteredWords.slice(0, visibleLimit).map((w) => {
            const prog = data.progress[w.id];
            return (
              <div
                key={w.id}
                className="flex flex-col justify-between rounded-xl border border-slate-200/80 bg-slate-50/50 p-4 transition hover:border-sky-300 dark:border-slate-800 dark:bg-[#0D1829]/60 dark:hover:border-sky-700"
              >
                <div>
                  <div className="flex items-start justify-between gap-2">
                    <div className="flex flex-wrap items-center gap-2">
                      <span className="text-lg font-bold text-slate-900 dark:text-white">
                        {w.word}
                      </span>
                      <span
                        className={`rounded-md px-1.5 py-0.5 text-[11px] font-bold ${
                          (w.level ?? 5) >= 5
                            ? 'bg-sky-100 text-sky-700 dark:bg-sky-950 dark:text-sky-300'
                            : 'bg-teal-100 text-teal-700 dark:bg-teal-950 dark:text-teal-300'
                        }`}
                      >
                        L{w.level}
                      </span>
                      <span className="text-xs font-medium text-slate-500 dark:text-slate-400">
                        {w.pos}
                      </span>
                      {w.phonetic && (
                        <span className="font-mono text-xs text-slate-400">{w.phonetic}</span>
                      )}
                    </div>
                    <SpeakButton text={w.word} />
                  </div>

                  <p className="mt-1.5 text-sm font-medium text-slate-800 dark:text-slate-200">
                    {w.meaning}
                  </p>

                  {w.example && (
                    <div className="mt-2.5 rounded-lg bg-white/80 px-3 py-2 text-xs dark:bg-slate-900/70">
                      <p className="leading-relaxed text-slate-700 dark:text-slate-300">
                        <HighlightedExample word={w.word} example={w.example} />
                      </p>
                      {w.exampleZh && (
                        <p className="mt-0.5 text-slate-500 dark:text-slate-400">{w.exampleZh}</p>
                      )}
                    </div>
                  )}
                </div>

                <div className="mt-3 flex items-center justify-between border-t border-slate-200/60 pt-2.5 dark:border-slate-800/80">
                  <MasteryBadge progress={prog} />
                  <span className="text-[11px] text-slate-400">
                    {prog ? `答對 ${prog.correctCount} · 答錯 ${prog.wrongCount}` : '尚未測驗'}
                  </span>
                </div>
              </div>
            );
          })}
        </div>

        {filteredWords.length > visibleLimit && (
          <div className="mt-5 flex flex-col items-center gap-2">
            <p className="text-xs text-slate-400">
              目前顯示 {Math.min(visibleLimit, filteredWords.length)} / {filteredWords.length} 字
            </p>
            <button
              type="button"
              onClick={() => setVisibleLimit((prev) => prev + 80)}
              className="rounded-xl border border-sky-200 bg-sky-50 px-5 py-2 text-xs font-bold text-sky-700 transition hover:bg-sky-100 dark:border-sky-800 dark:bg-sky-950/60 dark:text-sky-300"
            >
              載入更多單字 (+80)
            </button>
          </div>
        )}

        {filteredWords.length === 0 && (
          <p className="py-10 text-center text-sm text-slate-500 dark:text-slate-400">
            找不到符合篩選條件的單字。
          </p>
        )}
      </div>

      {/* Extension JSON Import Modal */}
      {importOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/60 p-4 backdrop-blur-xs">
          <div className="w-full max-w-xl overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-2xl dark:border-slate-800 dark:bg-[#111E33]">
            <div className="flex items-center justify-between border-b border-slate-200 px-5 py-4 dark:border-slate-800">
              <div>
                <h3 className="text-base font-bold text-slate-900 dark:text-white">
                  匯入擴充 7000 單詞庫 (Level 1–6)
                </h3>
                <p className="text-xs text-slate-500 dark:text-slate-400">
                  系統會保留原有學習進度，自動過濾重複單字。
                </p>
              </div>
              <button
                type="button"
                onClick={() => setImportOpen(false)}
                className="rounded-lg p-1.5 text-slate-400 hover:bg-slate-100 dark:hover:bg-slate-800"
              >
                <X className="h-5 w-5" />
              </button>
            </div>

            <div className="space-y-4 p-5">
              <div className="flex items-center justify-between">
                <span className="text-xs font-medium text-slate-600 dark:text-slate-300">
                  貼上 JSON 陣列（每筆須含 <code className="rounded bg-slate-100 px-1 dark:bg-slate-800">level: 1–6</code>）
                </span>
                <label className="inline-flex cursor-pointer items-center gap-1.5 rounded-lg border border-slate-200 px-2.5 py-1 text-xs font-medium text-slate-600 hover:bg-slate-50 dark:border-slate-700 dark:text-slate-300 dark:hover:bg-slate-800">
                  <Upload className="h-3.5 w-3.5" />
                  上傳 .json 檔
                  <input
                    type="file"
                    accept=".json,application/json"
                    onChange={handleUploadFile}
                    className="hidden"
                  />
                </label>
              </div>

              <textarea
                rows={9}
                value={jsonInput}
                onChange={(e) => {
                  setJsonInput(e.target.value);
                  setImportFeedback(null);
                }}
                placeholder={EXTENSION_SAMPLE_JSON}
                className="w-full rounded-xl border border-slate-200 bg-slate-50 p-3 font-mono text-xs text-slate-800 outline-none focus:border-sky-500 focus:bg-white dark:border-slate-700 dark:bg-[#0B1526] dark:text-slate-200"
              />

              {importFeedback && (
                <p className="rounded-xl bg-amber-50 px-3.5 py-2.5 text-xs text-amber-800 dark:bg-amber-950/60 dark:text-amber-200">
                  {importFeedback}
                </p>
              )}

              <div className="flex justify-end gap-2">
                <button
                  type="button"
                  onClick={() => setImportOpen(false)}
                  className="rounded-xl border border-slate-200 px-4 py-2 text-sm font-medium text-slate-600 hover:bg-slate-50 dark:border-slate-700 dark:text-slate-300 dark:hover:bg-slate-800"
                >
                  取消
                </button>
                <button
                  type="button"
                  onClick={handleImportExtension}
                  disabled={!jsonInput.trim()}
                  className="rounded-xl bg-sky-600 px-4 py-2 text-sm font-semibold text-white transition hover:bg-sky-700 disabled:opacity-50"
                >
                  匯入擴充詞庫
                </button>
              </div>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
