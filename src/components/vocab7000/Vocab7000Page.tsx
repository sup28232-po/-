import React, { useMemo, useState } from 'react';
import {
  FileJson,
  GraduationCap,
  Layers,
  ListChecks,
  Search,
  ShieldCheck,
  Upload,
  X,
} from 'lucide-react';
import { useApp } from '../../context/AppContext';
import type { MasteryLevel } from '../../types';
import { parseVocab7000ExtensionJson } from '../../utils/importParser';
import { getMasteryLevel } from '../../utils/mastery';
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
  const { data, vocab7000Words, importExtraVocab7000, startStudySession, pushToast } = useApp();

  const [levelFilter, setLevelFilter] = useState<'all' | 5 | 6>('all');
  const [masteryFilter, setMasteryFilter] = useState<'all' | MasteryLevel>('all');
  const [query, setQuery] = useState('');
  const [visibleLimit, setVisibleLimit] = useState(60);
  const [importOpen, setImportOpen] = useState(false);
  const [jsonInput, setJsonInput] = useState('');
  const [importFeedback, setImportFeedback] = useState<string | null>(null);

  const l5Count = useMemo(
    () => vocab7000Words.filter((w) => w.level === 5).length,
    [vocab7000Words]
  );
  const l6Count = useMemo(
    () => vocab7000Words.filter((w) => w.level === 6).length,
    [vocab7000Words]
  );

  const filteredWords = useMemo(() => {
    const q = query.trim().toLowerCase();
    return vocab7000Words.filter((w) => {
      if (levelFilter !== 'all' && w.level !== levelFilter) return false;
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
  }, [vocab7000Words, levelFilter, masteryFilter, query, data.progress]);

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
      notes.push(`已自動過濾 ${result.skippedLowLevel} 筆非 Level 5/6 單字`);
    }
    if (result.skippedDuplicate > 0) {
      notes.push(`略過 ${result.skippedDuplicate} 筆重複單字`);
    }

    if (added > 0) {
      pushToast(
        `成功擴充 ${added} 個 L5/L6 單字${notes.length ? `（${notes.join('，')}）` : ''}`,
        'success'
      );
      setJsonInput('');
      setImportFeedback(null);
      setImportOpen(false);
    } else {
      setImportFeedback(
        `未匯入任何新單字。${notes.join('；') || '請確認每筆資料皆包含 level: 5 或 level: 6。'}`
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
    <div className="space-y-6">
      {/* Page Title */}
      <div className="flex flex-col justify-between gap-4 sm:flex-row sm:items-end">
        <div>
          <div className="inline-flex items-center gap-1.5 rounded-full border border-sky-200 bg-sky-50 px-3 py-1 text-xs font-semibold text-sky-700 dark:border-sky-800/70 dark:bg-sky-950/60 dark:text-sky-300">
            <ShieldCheck className="h-3.5 w-3.5" />
            嚴格僅收錄 Level 5 與 Level 6（排除基礎 L1–L4）
          </div>
          <h1 className="mt-2 text-2xl font-extrabold tracking-tight text-slate-900 dark:text-white">
            高中英文 7000 單進階專區
          </h1>
          <p className="mt-1 text-sm text-slate-500 dark:text-slate-400">
            已完整收錄大考中心 111 學年度起適用詞表共 <strong className="text-slate-800 dark:text-slate-200">{vocab7000Words.length}</strong> 字（Level 5：{l5Count} 字 · Level 6：{l6Count} 字），並支援匯入補充詞庫且保留既有進度。
          </p>
        </div>

        <button
          type="button"
          onClick={() => setImportOpen(true)}
          className="inline-flex items-center justify-center gap-2 rounded-xl border border-sky-200 bg-sky-50 px-4 py-2.5 text-sm font-semibold text-sky-700 transition hover:bg-sky-100 dark:border-sky-800 dark:bg-sky-950/60 dark:text-sky-300 dark:hover:bg-sky-900/60"
        >
          <FileJson className="h-4 w-4" />
          匯入擴充詞庫 (JSON)
        </button>
      </div>

      {/* Weekly Challenge Section */}
      <WeeklyChallengeCard />

      {/* Vocab Browser */}
      <div className="rounded-2xl border border-slate-200/90 bg-white p-5 shadow-xs dark:border-slate-800 dark:bg-[#111E33]">
        <div className="flex flex-col justify-between gap-3 lg:flex-row lg:items-center">
          <div className="flex flex-wrap items-center gap-2">
            <h2 className="flex items-center gap-2 text-base font-bold text-slate-900 dark:text-white">
              <GraduationCap className="h-5 w-5 text-sky-500" />
              L5 / L6 詞庫總覽
            </h2>
            <div className="inline-flex rounded-xl border border-slate-200 bg-slate-100/70 p-0.5 dark:border-slate-700 dark:bg-slate-800">
              {(
                [
                  { id: 'all', label: `全部 (${vocab7000Words.length})` },
                  { id: 5, label: `Level 5 (${l5Count})` },
                  { id: 6, label: `Level 6 (${l6Count})` },
                ] as const
              ).map((tab) => (
                <button
                  key={String(tab.id)}
                  type="button"
                  onClick={() => {
                    setLevelFilter(tab.id);
                    setVisibleLimit(60);
                  }}
                  className={`rounded-lg px-2.5 py-1 text-xs font-semibold transition ${
                    levelFilter === tab.id
                      ? 'bg-white text-sky-700 shadow-xs dark:bg-slate-700 dark:text-sky-300'
                      : 'text-slate-600 hover:text-slate-900 dark:text-slate-400 dark:hover:text-slate-200'
                  }`}
                >
                  {tab.label}
                </button>
              ))}
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <button
              type="button"
              onClick={() =>
                startStudySession('flashcard', {
                  type: 'vocab7000',
                  level: levelFilter,
                  label:
                    levelFilter === 'all'
                      ? '7000 單 L5/L6 全部'
                      : `7000 單 Level ${levelFilter}`,
                })
              }
              className="inline-flex items-center gap-1.5 rounded-xl bg-sky-600 px-3 py-2 text-xs font-semibold text-white transition hover:bg-sky-700"
            >
              <Layers className="h-3.5 w-3.5" />
              翻卡練習此範圍
            </button>
            <button
              type="button"
              onClick={() =>
                startStudySession('multiple-choice', {
                  type: 'vocab7000',
                  level: levelFilter,
                  label:
                    levelFilter === 'all'
                      ? '7000 單 L5/L6 全部'
                      : `7000 單 Level ${levelFilter}`,
                })
              }
              className="inline-flex items-center gap-1.5 rounded-xl border border-slate-200 bg-white px-3 py-2 text-xs font-semibold text-slate-700 transition hover:bg-slate-50 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-200 dark:hover:bg-slate-700"
            >
              <ListChecks className="h-3.5 w-3.5 text-sky-500" />
              選擇題測驗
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

        {/* Word Grid (Paginated for smooth 2000+ word browsing) */}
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
                          w.level === 6
                            ? 'bg-cyan-100 text-cyan-800 dark:bg-cyan-950 dark:text-cyan-300'
                            : 'bg-sky-100 text-sky-700 dark:bg-sky-950 dark:text-sky-300'
                        }`}
                      >
                        Level {w.level}
                      </span>
                      <span className="text-xs font-medium text-slate-500 dark:text-slate-400">
                        {w.pos}
                      </span>
                      {w.phonetic && (
                        <span className="text-xs font-mono text-slate-400">{w.phonetic}</span>
                      )}
                    </div>
                    <SpeakButton text={w.word} />
                  </div>

                  <p className="mt-1.5 text-sm font-medium text-slate-800 dark:text-slate-200">
                    {w.meaning}
                  </p>

                  {w.example && (
                    <div className="mt-2.5 rounded-lg bg-white/80 px-3 py-2 text-xs dark:bg-slate-900/70">
                      <p className="text-slate-700 dark:text-slate-300">{w.example}</p>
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
            找不到符合篩選條件的 L5/L6 單字。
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
                  匯入擴充 7000 單詞庫 (僅限 L5 / L6)
                </h3>
                <p className="text-xs text-slate-500 dark:text-slate-400">
                  系統會自動保留原有學習進度，並過濾重複字與非 Level 5/6 單字。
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
                  貼上 JSON 陣列（每筆須含 <code className="rounded bg-slate-100 px-1 dark:bg-slate-800">level: 5</code> 或 <code className="rounded bg-slate-100 px-1 dark:bg-slate-800">6</code>）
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
