import React, { useMemo, useState } from 'react';
import {
  FileText,
  Folder,
  FolderPlus,
  GraduationCap,
  Headphones,
  Keyboard,
  Layers,
  Link2,
  ListChecks,
  NotebookPen,
  Pencil,
  Plus,
  Search,
  Trash2,
  Wand2,
} from 'lucide-react';
import { useApp } from '../../context/AppContext';
import type { MasteryLevel, StudyMode, VocabWord } from '../../types';
import { getMasteryLevel } from '../../utils/mastery';
import { EmptyState } from '../common/EmptyState';
import { HighlightedExample } from '../common/HighlightedExample';
import { MasteryBadge } from '../common/MasteryBadge';
import { SpeakButton } from '../common/SpeakButton';
import { Vocab7000Page } from '../vocab7000/Vocab7000Page';
import { ImportModal } from './ImportModal';
import { WordFormModal } from './WordFormModal';

export const NotesPage: React.FC = () => {
  const {
    data,
    notesSubTab,
    setNotesSubTab,
    vocab7000Words,
    createDeck,
    updateDeck,
    deleteDeck,
    deleteCustomWord,
    startStudySession,
    pushToast,
  } = useApp();

  const [selectedDeckId, setSelectedDeckId] = useState<string>('all');
  const [search, setSearch] = useState('');
  const [masteryFilter, setMasteryFilter] = useState<'all' | MasteryLevel>('all');
  const [importOpen, setImportOpen] = useState(false);
  const [wordFormOpen, setWordFormOpen] = useState(false);
  const [editingWord, setEditingWord] = useState<VocabWord | null>(null);
  const [newDeckModalOpen, setNewDeckModalOpen] = useState(false);
  const [deckNameInput, setDeckNameInput] = useState('');
  const [deckDescInput, setDeckDescInput] = useState('');
  const [editingDeckId, setEditingDeckId] = useState<string | null>(null);

  const deckCounts = useMemo(() => {
    const map: Record<string, number> = {};
    for (const w of data.customWords) {
      if (w.deckId) {
        map[w.deckId] = (map[w.deckId] ?? 0) + 1;
      }
    }
    return map;
  }, [data.customWords]);

  const activeDeck = useMemo(
    () => data.decks.find((d) => d.id === selectedDeckId) ?? null,
    [data.decks, selectedDeckId]
  );

  const filteredWords = useMemo(() => {
    const q = search.trim().toLowerCase();
    return data.customWords.filter((w) => {
      if (selectedDeckId !== 'all' && w.deckId !== selectedDeckId) return false;
      if (masteryFilter !== 'all' && getMasteryLevel(data.progress[w.id]) !== masteryFilter) {
        return false;
      }
      if (!q) return true;
      return (
        w.word.toLowerCase().includes(q) ||
        w.meaning.toLowerCase().includes(q) ||
        (w.note?.toLowerCase().includes(q) ?? false) ||
        (w.example?.toLowerCase().includes(q) ?? false)
      );
    });
  }, [data.customWords, selectedDeckId, masteryFilter, search, data.progress]);

  const handleOpenCreateDeck = () => {
    setEditingDeckId(null);
    setDeckNameInput('');
    setDeckDescInput('');
    setNewDeckModalOpen(true);
  };

  const handleOpenRenameDeck = (deckId: string) => {
    const d = data.decks.find((item) => item.id === deckId);
    if (!d) return;
    setEditingDeckId(d.id);
    setDeckNameInput(d.name);
    setDeckDescInput(d.description || '');
    setNewDeckModalOpen(true);
  };

  const handleSaveDeck = (e: React.FormEvent) => {
    e.preventDefault();
    if (!deckNameInput.trim()) return;
    if (editingDeckId) {
      updateDeck(editingDeckId, {
        name: deckNameInput.trim(),
        description: deckDescInput.trim(),
      });
      pushToast('已更新卡組名稱', 'success');
    } else {
      const created = createDeck(deckNameInput.trim(), deckDescInput.trim());
      setSelectedDeckId(created.id);
      pushToast(`已建立新卡組「${created.name}」`, 'success');
    }
    setNewDeckModalOpen(false);
  };

  const handleDeleteDeck = (deckId: string, deckName: string) => {
    const count = deckCounts[deckId] ?? 0;
    const confirmed = window.confirm(
      `確定要刪除卡組「${deckName}」嗎？${count > 0 ? `裡面的 ${count} 個單字也會一併刪除。` : ''}`
    );
    if (!confirmed) return;
    deleteDeck(deckId);
    if (selectedDeckId === deckId) setSelectedDeckId('all');
    pushToast(`已刪除卡組「${deckName}」`, 'info');
  };

  const handleLaunchStudy = (mode: StudyMode, specificDeckId?: string) => {
    const targetDeckId = specificDeckId ?? selectedDeckId;
    if (targetDeckId === 'all') {
      if (data.customWords.length === 0) {
        pushToast('請先新增或匯入至少一個單字', 'warning');
        return;
      }
      startStudySession(mode, { type: 'all-custom', label: '全部我的筆記單字' });
    } else {
      const deck = data.decks.find((d) => d.id === targetDeckId);
      const count = deckCounts[targetDeckId] ?? 0;
      if (!deck || count === 0) {
        pushToast('此卡組目前沒有單字，請先新增或匯入', 'warning');
        return;
      }
      startStudySession(mode, { type: 'deck', deckId: deck.id, label: deck.name });
    }
  };

  return (
    <div className="space-y-5">
      {/* Top Segmented Control: 我的筆記 | 7000單（Level 1–6） */}
      <div className="flex flex-col justify-between gap-3 sm:flex-row sm:items-center">
        <div className="inline-flex w-full rounded-2xl border border-slate-200/90 bg-white p-1 shadow-xs sm:w-auto dark:border-slate-800 dark:bg-[#111E33]">
          <button
            type="button"
            onClick={() => setNotesSubTab('custom')}
            className={`inline-flex flex-1 items-center justify-center gap-2 rounded-xl px-4 py-2.5 text-xs font-extrabold transition sm:flex-none sm:text-sm ${
              notesSubTab === 'custom'
                ? 'bg-sky-600 text-white shadow-xs'
                : 'text-slate-600 hover:text-slate-900 dark:text-slate-300 dark:hover:text-white'
            }`}
          >
            <NotebookPen className="h-4 w-4" />
            我的筆記
            <span
              className={`rounded-full px-1.5 py-0.2 text-[11px] ${
                notesSubTab === 'custom'
                  ? 'bg-white/20 text-white'
                  : 'bg-slate-100 text-slate-500 dark:bg-slate-800 dark:text-slate-400'
              }`}
            >
              {data.customWords.length}
            </span>
          </button>

          <button
            type="button"
            onClick={() => setNotesSubTab('vocab7000')}
            className={`inline-flex flex-1 items-center justify-center gap-2 rounded-xl px-4 py-2.5 text-xs font-extrabold transition sm:flex-none sm:text-sm ${
              notesSubTab === 'vocab7000'
                ? 'bg-sky-600 text-white shadow-xs'
                : 'text-slate-600 hover:text-slate-900 dark:text-slate-300 dark:hover:text-white'
            }`}
          >
            <GraduationCap className="h-4 w-4" />
            7000單（Level 1–6）
            <span
              className={`rounded-full px-1.5 py-0.2 text-[11px] ${
                notesSubTab === 'vocab7000'
                  ? 'bg-white/20 text-white'
                  : 'bg-slate-100 text-slate-500 dark:bg-slate-800 dark:text-slate-400'
              }`}
            >
              {vocab7000Words.length}
            </span>
          </button>
        </div>

        {notesSubTab === 'custom' && (
          <div className="flex flex-wrap items-center gap-2">
            <button
              type="button"
              onClick={() => setImportOpen(true)}
              className="inline-flex items-center gap-1.5 rounded-xl bg-gradient-to-r from-sky-600 to-teal-600 px-4 py-2 text-xs font-bold text-white shadow-xs transition hover:from-sky-700 hover:to-teal-700 sm:text-sm"
            >
              <Wand2 className="h-4 w-4" />
              快速匯入 / AI 建卡
            </button>
            <button
              type="button"
              onClick={() => {
                if (data.decks.length === 0) {
                  const created = createDeck('我的第一組單字');
                  setSelectedDeckId(created.id);
                }
                setEditingWord(null);
                setWordFormOpen(true);
              }}
              className="inline-flex items-center gap-1.5 rounded-xl border border-slate-200 bg-white px-3.5 py-2 text-xs font-semibold text-slate-700 transition hover:bg-slate-50 sm:text-sm dark:border-slate-700 dark:bg-slate-800 dark:text-slate-200 dark:hover:bg-slate-700"
            >
              <Plus className="h-4 w-4" />
              手動新增
            </button>
          </div>
        )}
      </div>

      {/* Sub-Tab 2: 7000單 Integrated View */}
      {notesSubTab === 'vocab7000' ? (
        <Vocab7000Page />
      ) : (
        /* Sub-Tab 1: Custom Decks & Words */
        <div className="grid gap-6 lg:grid-cols-12">
          {/* Left Deck Sidebar */}
          <aside className="space-y-3 lg:col-span-4 xl:col-span-3">
            <div className="flex items-center justify-between">
              <h2 className="text-xs font-semibold tracking-wide text-slate-500 uppercase dark:text-slate-400">
                卡組分類 ({data.decks.length})
              </h2>
              <button
                type="button"
                onClick={handleOpenCreateDeck}
                className="inline-flex items-center gap-1 rounded-lg px-2 py-1 text-xs font-semibold text-sky-600 transition hover:bg-sky-50 dark:text-sky-400 dark:hover:bg-sky-950/60"
              >
                <FolderPlus className="h-3.5 w-3.5" />
                新增卡組
              </button>
            </div>

            <div className="space-y-2">
              <button
                type="button"
                onClick={() => setSelectedDeckId('all')}
                className={`flex w-full items-center justify-between rounded-xl border px-3.5 py-2.5 text-left text-sm font-medium transition ${
                  selectedDeckId === 'all'
                    ? 'border-sky-300 bg-sky-50 text-sky-700 dark:border-sky-700 dark:bg-sky-950/60 dark:text-sky-300'
                    : 'border-slate-200 bg-white text-slate-700 hover:bg-slate-50 dark:border-slate-800 dark:bg-[#111E33] dark:text-slate-300 dark:hover:bg-slate-800'
                }`}
              >
                <span className="flex items-center gap-2">
                  <NotebookPen className="h-4 w-4" />
                  全部自建單字
                </span>
                <span className="rounded-full bg-slate-200/80 px-2 py-0.5 text-xs font-semibold text-slate-700 dark:bg-slate-800 dark:text-slate-300">
                  {data.customWords.length}
                </span>
              </button>

              {data.decks.map((deck) => {
                const isSelected = selectedDeckId === deck.id;
                const count = deckCounts[deck.id] ?? 0;
                return (
                  <div
                    key={deck.id}
                    className={`group rounded-xl border p-3 transition ${
                      isSelected
                        ? 'border-sky-300 bg-sky-50 dark:border-sky-700 dark:bg-sky-950/60'
                        : 'border-slate-200 bg-white hover:bg-slate-50 dark:border-slate-800 dark:bg-[#111E33] dark:hover:bg-slate-800'
                    }`}
                  >
                    <div className="flex items-center justify-between">
                      <button
                        type="button"
                        onClick={() => setSelectedDeckId(deck.id)}
                        className="flex min-w-0 flex-1 items-center gap-2 text-left"
                      >
                        <Folder
                          className={`h-4 w-4 shrink-0 ${
                            isSelected ? 'text-sky-600 dark:text-sky-400' : 'text-slate-400'
                          }`}
                        />
                        <span
                          className={`truncate text-sm font-semibold ${
                            isSelected
                              ? 'text-sky-700 dark:text-sky-300'
                              : 'text-slate-700 dark:text-slate-200'
                          }`}
                        >
                          {deck.name}
                        </span>
                      </button>

                      <div className="flex items-center gap-1 pl-2">
                        <span className="rounded-full bg-slate-100 px-2 py-0.5 text-xs font-semibold text-slate-600 dark:bg-slate-800 dark:text-slate-300">
                          {count}
                        </span>
                        <button
                          type="button"
                          onClick={() => handleOpenRenameDeck(deck.id)}
                          title="編輯卡組"
                          className="rounded-md p-1 text-slate-400 transition hover:bg-white hover:text-slate-700 dark:hover:bg-slate-700 dark:hover:text-slate-200"
                        >
                          <Pencil className="h-3.5 w-3.5" />
                        </button>
                        <button
                          type="button"
                          onClick={() => handleDeleteDeck(deck.id, deck.name)}
                          title="刪除卡組"
                          className="rounded-md p-1 text-slate-400 transition hover:bg-rose-50 hover:text-rose-600 dark:hover:bg-rose-950 dark:hover:text-rose-400"
                        >
                          <Trash2 className="h-3.5 w-3.5" />
                        </button>
                      </div>
                    </div>

                    {/* Direct Per-Deck Quick Launch Buttons: 翻卡 / 測驗 / 連播 */}
                    {count > 0 && (
                      <div className="mt-2.5 flex items-center gap-1.5 border-t border-slate-200/60 pt-2 dark:border-slate-700/60">
                        <button
                          type="button"
                          onClick={() => handleLaunchStudy('flashcard', deck.id)}
                          className="flex-1 rounded-lg bg-sky-600 py-1 text-[11px] font-bold text-white transition hover:bg-sky-700"
                        >
                          翻卡
                        </button>
                        <button
                          type="button"
                          onClick={() => handleLaunchStudy('sentence-cloze', deck.id)}
                          className="flex-1 rounded-lg border border-slate-200 bg-white py-1 text-[11px] font-bold text-slate-700 transition hover:bg-slate-50 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-200"
                        >
                          測驗
                        </button>
                        <button
                          type="button"
                          onClick={() => handleLaunchStudy('audio-autoplay', deck.id)}
                          className="flex-1 rounded-lg border border-teal-200 bg-teal-50 py-1 text-[11px] font-bold text-teal-700 transition hover:bg-teal-100 dark:border-teal-800 dark:bg-teal-950/50 dark:text-teal-300"
                        >
                          連播
                        </button>
                      </div>
                    )}
                  </div>
                );
              })}
            </div>
          </aside>

          {/* Right Word List Panel */}
          <section className="space-y-4 lg:col-span-8 xl:col-span-9">
            {/* Active Deck Action Bar */}
            <div className="rounded-2xl border border-slate-200/90 bg-white p-4 shadow-xs dark:border-slate-800 dark:bg-[#111E33]">
              <div className="flex flex-col justify-between gap-3">
                <div>
                  <h2 className="text-base font-bold text-slate-900 dark:text-white">
                    {activeDeck ? activeDeck.name : '全部自建單字'}
                  </h2>
                  {activeDeck?.description && (
                    <p className="mt-0.5 text-xs text-slate-500 dark:text-slate-400">
                      {activeDeck.description}
                    </p>
                  )}
                </div>

                {/* All 6 Quick Launch Buttons */}
                <div className="flex flex-wrap items-center gap-1.5">
                  <button
                    type="button"
                    onClick={() => handleLaunchStudy('flashcard')}
                    className="inline-flex items-center gap-1.5 rounded-xl bg-sky-600 px-3 py-1.5 text-xs font-bold text-white transition hover:bg-sky-700"
                  >
                    <Layers className="h-3.5 w-3.5" />
                    SRS 翻卡
                  </button>
                  <button
                    type="button"
                    onClick={() => handleLaunchStudy('multiple-choice')}
                    className="inline-flex items-center gap-1.5 rounded-xl border border-slate-200 bg-white px-2.5 py-1.5 text-xs font-semibold text-slate-700 transition hover:bg-slate-50 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-200"
                  >
                    <ListChecks className="h-3.5 w-3.5 text-sky-500" />
                    選擇題
                  </button>
                  <button
                    type="button"
                    onClick={() => handleLaunchStudy('sentence-cloze')}
                    className="inline-flex items-center gap-1.5 rounded-xl border border-slate-200 bg-white px-2.5 py-1.5 text-xs font-semibold text-slate-700 transition hover:bg-slate-50 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-200"
                  >
                    <FileText className="h-3.5 w-3.5 text-cyan-500" />
                    例句克漏字
                  </button>
                  <button
                    type="button"
                    onClick={() => handleLaunchStudy('collocation')}
                    className="inline-flex items-center gap-1.5 rounded-xl border border-slate-200 bg-white px-2.5 py-1.5 text-xs font-semibold text-slate-700 transition hover:bg-slate-50 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-200"
                  >
                    <Link2 className="h-3.5 w-3.5 text-teal-500" />
                    搭配詞填空
                  </button>
                  <button
                    type="button"
                    onClick={() => handleLaunchStudy('typing')}
                    className="inline-flex items-center gap-1.5 rounded-xl border border-slate-200 bg-white px-2.5 py-1.5 text-xs font-semibold text-slate-700 transition hover:bg-slate-50 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-200"
                  >
                    <Keyboard className="h-3.5 w-3.5 text-slate-500" />
                    打字拼寫
                  </button>
                  <button
                    type="button"
                    onClick={() => handleLaunchStudy('audio-autoplay')}
                    className="inline-flex items-center gap-1.5 rounded-xl border border-teal-200 bg-teal-50 px-2.5 py-1.5 text-xs font-bold text-teal-700 transition hover:bg-teal-100 dark:border-teal-800 dark:bg-teal-950/60 dark:text-teal-300"
                  >
                    <Headphones className="h-3.5 w-3.5" />
                    聽力連播
                  </button>
                </div>
              </div>

              {/* Search & Mastery Filter */}
              <div className="mt-4 flex flex-col gap-2.5 sm:flex-row">
                <div className="relative flex-1">
                  <Search className="pointer-events-none absolute top-1/2 left-3 h-4 w-4 -translate-y-1/2 text-slate-400" />
                  <input
                    type="text"
                    value={search}
                    onChange={(e) => setSearch(e.target.value)}
                    placeholder="搜尋單字、中文解釋或筆記關鍵字..."
                    className="w-full rounded-xl border border-slate-200 bg-slate-50/70 py-2 pr-3 pl-9 text-sm text-slate-900 outline-none focus:border-sky-500 focus:bg-white dark:border-slate-700 dark:bg-slate-800/70 dark:text-white"
                  />
                </div>
                <select
                  value={masteryFilter}
                  onChange={(e) => setMasteryFilter(e.target.value as 'all' | MasteryLevel)}
                  className="rounded-xl border border-slate-200 bg-slate-50/70 px-3 py-2 text-sm text-slate-700 outline-none focus:border-sky-500 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-200"
                >
                  <option value="all">全部熟練度</option>
                  <option value="unlearned">未學習</option>
                  <option value="needs-work">需加強</option>
                  <option value="familiar">熟悉</option>
                  <option value="mastered">已精熟</option>
                </select>
              </div>
            </div>

            {/* Words List */}
            {filteredWords.length === 0 ? (
              <EmptyState
                icon={<NotebookPen className="h-6 w-6" />}
                title={data.customWords.length === 0 ? '還沒有任何自建單字' : '找不到符合條件的單字'}
                description={
                  data.customWords.length === 0
                    ? '點「快速匯入 / AI 建卡」，直接貼上單字或考卷錯題就能批次生成單字卡！'
                    : '試著調整搜尋關鍵字或切換其他卡組。'
                }
                action={
                  <button
                    type="button"
                    onClick={() => setImportOpen(true)}
                    className="inline-flex items-center gap-2 rounded-xl bg-sky-600 px-4 py-2 text-sm font-semibold text-white hover:bg-sky-700"
                  >
                    <Wand2 className="h-4 w-4" />
                    快速匯入 / AI 建卡
                  </button>
                }
              />
            ) : (
              <div className="space-y-3">
                {filteredWords.map((w) => {
                  const deckName = data.decks.find((d) => d.id === w.deckId)?.name;
                  const prog = data.progress[w.id];
                  return (
                    <div
                      key={w.id}
                      className="rounded-2xl border border-slate-200/90 bg-white p-4 shadow-xs transition hover:border-sky-300/80 dark:border-slate-800 dark:bg-[#111E33] dark:hover:border-sky-700/70"
                    >
                      <div className="flex items-start justify-between gap-3">
                        <div className="min-w-0 flex-1">
                          <div className="flex flex-wrap items-center gap-2">
                            <h3 className="text-lg font-bold text-slate-900 dark:text-white">
                              {w.word}
                            </h3>
                            {w.phonetic && (
                              <span className="font-mono text-xs text-slate-400">{w.phonetic}</span>
                            )}
                            <span className="rounded-md bg-slate-100 px-1.5 py-0.5 text-xs font-medium text-slate-600 dark:bg-slate-800 dark:text-slate-300">
                              {w.pos}
                            </span>
                            <MasteryBadge progress={prog} />
                            {selectedDeckId === 'all' && deckName && (
                              <span className="rounded-md bg-sky-50 px-2 py-0.5 text-[11px] font-medium text-sky-700 dark:bg-sky-950/60 dark:text-sky-300">
                                {deckName}
                              </span>
                            )}
                          </div>
                          <p className="mt-1.5 text-sm font-medium text-slate-800 dark:text-slate-200">
                            {w.meaning}
                          </p>
                          {w.example && (
                            <div className="mt-2 rounded-xl bg-slate-50 px-3 py-2 text-xs dark:bg-slate-950/60">
                              <p className="leading-relaxed text-slate-700 dark:text-slate-300">
                                <HighlightedExample word={w.word} example={w.example} />
                              </p>
                              {w.exampleZh && (
                                <p className="mt-0.5 text-slate-500 dark:text-slate-400">
                                  {w.exampleZh}
                                </p>
                              )}
                            </div>
                          )}
                          {w.note && (
                            <p className="mt-2 text-xs text-cyan-700 dark:text-cyan-300/90">
                              考點筆記：{w.note}
                            </p>
                          )}
                        </div>

                        <div className="flex shrink-0 items-center gap-1">
                          <SpeakButton text={w.word} />
                          <button
                            type="button"
                            onClick={() => {
                              setEditingWord(w);
                              setWordFormOpen(true);
                            }}
                            title="編輯單字"
                            className="rounded-lg p-1.5 text-slate-400 transition hover:bg-slate-100 hover:text-slate-700 dark:hover:bg-slate-800 dark:hover:text-slate-200"
                          >
                            <Pencil className="h-4 w-4" />
                          </button>
                          <button
                            type="button"
                            onClick={() => {
                              if (window.confirm(`確定要刪除單字「${w.word}」嗎？`)) {
                                deleteCustomWord(w.id);
                                pushToast(`已刪除「${w.word}」`, 'info');
                              }
                            }}
                            title="刪除單字"
                            className="rounded-lg p-1.5 text-slate-400 transition hover:bg-rose-50 hover:text-rose-600 dark:hover:bg-rose-950 dark:hover:text-rose-400"
                          >
                            <Trash2 className="h-4 w-4" />
                          </button>
                        </div>
                      </div>
                    </div>
                  );
                })}
              </div>
            )}
          </section>
        </div>
      )}

      {/* Modals */}
      <ImportModal
        open={importOpen}
        defaultDeckId={selectedDeckId === 'all' ? data.decks[0]?.id : selectedDeckId}
        onClose={() => setImportOpen(false)}
        onImported={(deckId) => {
          setNotesSubTab('custom');
          setSelectedDeckId(deckId);
        }}
      />

      <WordFormModal
        open={wordFormOpen}
        deckId={selectedDeckId === 'all' ? data.decks[0]?.id || '' : selectedDeckId}
        editingWord={editingWord}
        onClose={() => {
          setWordFormOpen(false);
          setEditingWord(null);
        }}
      />

      {newDeckModalOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/60 p-4 backdrop-blur-xs">
          <form
            onSubmit={handleSaveDeck}
            className="w-full max-w-md rounded-2xl border border-slate-200 bg-white p-5 shadow-2xl dark:border-slate-800 dark:bg-[#111E33]"
          >
            <h3 className="text-base font-bold text-slate-900 dark:text-white">
              {editingDeckId ? '編輯卡組' : '建立新單字卡組'}
            </h3>
            <div className="mt-4 space-y-3">
              <div>
                <label className="mb-1 block text-xs font-semibold text-slate-600 dark:text-slate-300">
                  卡組名稱 *
                </label>
                <input
                  type="text"
                  required
                  autoFocus
                  value={deckNameInput}
                  onChange={(e) => setDeckNameInput(e.target.value)}
                  placeholder="例如：期中考錯題筆記、北模閱測高頻字"
                  className="w-full rounded-xl border border-slate-200 bg-white px-3.5 py-2 text-sm text-slate-900 outline-none focus:border-sky-500 dark:border-slate-700 dark:bg-slate-800 dark:text-white"
                />
              </div>
              <div>
                <label className="mb-1 block text-xs font-semibold text-slate-600 dark:text-slate-300">
                  備註說明（選填）
                </label>
                <input
                  type="text"
                  value={deckDescInput}
                  onChange={(e) => setDeckDescInput(e.target.value)}
                  placeholder="例如：高三上第二次段考範圍"
                  className="w-full rounded-xl border border-slate-200 bg-white px-3.5 py-2 text-sm text-slate-900 outline-none focus:border-sky-500 dark:border-slate-700 dark:bg-slate-800 dark:text-white"
                />
              </div>
            </div>
            <div className="mt-5 flex justify-end gap-2">
              <button
                type="button"
                onClick={() => setNewDeckModalOpen(false)}
                className="rounded-xl border border-slate-200 px-4 py-2 text-sm font-medium text-slate-600 dark:border-slate-700 dark:text-slate-300"
              >
                取消
              </button>
              <button
                type="submit"
                className="rounded-xl bg-sky-600 px-4 py-2 text-sm font-semibold text-white hover:bg-sky-700"
              >
                {editingDeckId ? '儲存' : '建立卡組'}
              </button>
            </div>
          </form>
        </div>
      )}
    </div>
  );
};
