import React, { useCallback, useEffect, useRef, useState } from 'react';
import {
  Check,
  ChevronLeft,
  ChevronRight,
  Eye,
  HelpCircle,
  RotateCw,
  Scissors,
  Shuffle,
  Undo2,
  Volume2,
  X,
} from 'lucide-react';
import { useApp } from '../../context/AppContext';
import type { MistakeEntry, SessionResult, SrsRating, VocabWord, WordProgress } from '../../types';
import { formatRelativeTime } from '../../utils/date';
import { shuffleArray } from '../../utils/quizHelpers';
import { speakText } from '../../utils/speech';
import { previewSrsIntervalLabel } from '../../utils/srs';
import { HighlightedExample } from '../common/HighlightedExample';
import { MasteryBadge } from '../common/MasteryBadge';
import { SpeakButton } from '../common/SpeakButton';

interface FlashcardModeProps {
  words: VocabWord[];
  scopeLabel: string;
  isRetryRound?: boolean;
  onComplete: (result: SessionResult) => void;
  onExit: () => void;
}

interface UndoEntry {
  prevIndex: number;
  wordId: string;
  prevProgress: WordProgress | undefined;
  prevMistake: MistakeEntry | undefined;
  prevAnswers: Record<string, SrsRating>;
}

export const FlashcardMode: React.FC<FlashcardModeProps> = ({
  words,
  scopeLabel,
  isRetryRound,
  onComplete,
  onExit,
}) => {
  const {
    data,
    recordAnswer,
    restoreWordSnapshot,
    removeFromMistakes,
    updateSettings,
    pushToast,
    setIsImmersiveMode,
  } = useApp();

  const [deckWords, setDeckWords] = useState<VocabWord[]>(() => words);
  const [index, setIndex] = useState(0);
  const [isFlipped, setIsFlipped] = useState(false);
  const [showExampleZh, setShowExampleZh] = useState(false);
  const [answers, setAnswers] = useState<Record<string, SrsRating>>({});
  const [undoStack, setUndoStack] = useState<UndoEntry[]>([]);
  const [graduatedPromptWord, setGraduatedPromptWord] = useState<VocabWord | null>(null);

  // Touch swipe gesture state (active only when settings.swipeEnabled is true)
  const [dragX, setDragX] = useState(0);
  const [isDragging, setIsDragging] = useState(false);
  const touchStartRef = useRef<{ x: number; y: number; lockedAxis: 'x' | 'y' | null } | null>(null);
  const suppressNextClickRef = useRef(false);

  const startTimeRef = useRef<number>(Date.now());
  const graduatedCandidatesRef = useRef<Set<string>>(new Set());
  const weeklyCompletedRef = useRef<boolean>(false);

  const currentWord = deckWords[index];
  const progress = currentWord ? data.progress[currentWord.id] : undefined;

  useEffect(() => {
    setIsImmersiveMode(true);
    const prevOverflow = document.body.style.overflow;
    document.body.style.overflow = 'hidden';
    return () => {
      setIsImmersiveMode(false);
      document.body.style.overflow = prevOverflow;
    };
  }, [setIsImmersiveMode]);

  useEffect(() => {
    setShowExampleZh(false);
  }, [index, currentWord?.id]);

  useEffect(() => {
    if (currentWord && data.settings.autoSpeak) {
      speakText(currentWord.word, data.settings.accent);
    }
  }, [currentWord, data.settings.autoSpeak, data.settings.accent]);

  const handleToggleShuffle = () => {
    const nextShuffle = !data.settings.shuffleOrder;
    updateSettings({ shuffleOrder: nextShuffle });
    if (nextShuffle && index + 1 < deckWords.length) {
      const done = deckWords.slice(0, index + 1);
      const rest = shuffleArray(deckWords.slice(index + 1));
      setDeckWords([...done, ...rest]);
      pushToast('已切換為隨機洗牌，剩餘卡片已重新洗牌！', 'info');
    } else {
      pushToast(nextShuffle ? '已開啟隨機洗牌模式' : '已切換為順序出題模式', 'info');
    }
  };

  const handleCardFlip = useCallback(() => {
    if (suppressNextClickRef.current) {
      suppressNextClickRef.current = false;
      return;
    }
    const selection = window.getSelection?.()?.toString().trim();
    if (selection) return;
    setIsFlipped((prev) => !prev);
  }, []);

  const finishSession = useCallback(
    (finalAnswers: Record<string, SrsRating>) => {
      const wrongWordIds = deckWords
        .filter((w) => finalAnswers[w.id] === 'forgot')
        .map((w) => w.id);
      const fuzzyCount = deckWords.filter((w) => finalAnswers[w.id] === 'fuzzy').length;
      const correctCount = deckWords.filter(
        (w) => finalAnswers[w.id] === 'easy' || finalAnswers[w.id] === 'fuzzy'
      ).length;

      onComplete({
        mode: 'flashcard',
        scopeLabel,
        total: deckWords.length,
        correct: correctCount,
        wrong: wrongWordIds.length,
        fuzzy: fuzzyCount,
        durationMs: Date.now() - startTimeRef.current,
        wrongWordIds,
        graduatedCandidateIds: Array.from(graduatedCandidatesRef.current),
        weeklyJustCompleted: weeklyCompletedRef.current,
        isRetryRound,
      });
    },
    [deckWords, scopeLabel, onComplete, isRetryRound]
  );

  const handleRate = useCallback(
    (rating: SrsRating) => {
      if (!currentWord) return;

      // Save undo snapshot before mutating state
      const snapshot: UndoEntry = {
        prevIndex: index,
        wordId: currentWord.id,
        prevProgress: data.progress[currentWord.id],
        prevMistake: data.mistakes[currentWord.id],
        prevAnswers: { ...answers },
      };
      setUndoStack((prev) => [...prev.slice(-15), snapshot]);

      const { graduatedCandidate, weeklyJustCompleted } = recordAnswer(
        currentWord.id,
        rating !== 'forgot',
        rating
      );
      if (graduatedCandidate) {
        graduatedCandidatesRef.current.add(currentWord.id);
        setGraduatedPromptWord(currentWord);
      } else {
        setGraduatedPromptWord(null);
      }
      if (weeklyJustCompleted) {
        weeklyCompletedRef.current = true;
      }

      const nextAnswers: Record<string, SrsRating> = {
        ...answers,
        [currentWord.id]: rating,
      };
      setAnswers(nextAnswers);
      setDragX(0);
      setIsDragging(false);

      if (index + 1 < deckWords.length) {
        setIsFlipped(false);
        setIndex((prev) => prev + 1);
      } else {
        finishSession(nextAnswers);
      }
    },
    [
      currentWord,
      index,
      data.progress,
      data.mistakes,
      answers,
      recordAnswer,
      deckWords.length,
      finishSession,
    ]
  );

  const handleUndo = useCallback(() => {
    if (undoStack.length === 0) return;
    const last = undoStack[undoStack.length - 1];
    setUndoStack((prev) => prev.slice(0, -1));
    restoreWordSnapshot(last.wordId, last.prevProgress, last.prevMistake);
    setAnswers(last.prevAnswers);
    setIndex(last.prevIndex);
    setIsFlipped(false);
    setGraduatedPromptWord(null);
    pushToast('已撤銷上一步操作', 'info');
  }, [undoStack, restoreWordSnapshot, pushToast]);

  const handlePrev = useCallback(() => {
    if (index > 0) {
      setIsFlipped(false);
      setGraduatedPromptWord(null);
      setIndex((prev) => prev - 1);
    }
  }, [index]);

  const handleNext = useCallback(() => {
    if (index + 1 < deckWords.length) {
      setIsFlipped(false);
      setGraduatedPromptWord(null);
      setIndex((prev) => prev + 1);
    } else {
      finishSession(answers);
    }
  }, [index, deckWords.length, finishSession, answers]);

  // Touch handlers (active ONLY when settings.swipeEnabled is true)
  const handleTouchStart = (e: React.TouchEvent) => {
    if (!data.settings.swipeEnabled || e.touches.length !== 1) return;
    const t = e.touches[0];
    touchStartRef.current = { x: t.clientX, y: t.clientY, lockedAxis: null };
  };

  const handleTouchMove = (e: React.TouchEvent) => {
    if (!data.settings.swipeEnabled || !touchStartRef.current || e.touches.length !== 1) return;
    const t = e.touches[0];
    const dx = t.clientX - touchStartRef.current.x;
    const dy = t.clientY - touchStartRef.current.y;

    if (!touchStartRef.current.lockedAxis) {
      if (Math.abs(dx) > 12 || Math.abs(dy) > 12) {
        touchStartRef.current.lockedAxis = Math.abs(dx) > Math.abs(dy) ? 'x' : 'y';
      }
    }

    if (touchStartRef.current.lockedAxis === 'x') {
      setIsDragging(true);
      setDragX(Math.max(-180, Math.min(180, dx)));
    }
  };

  const handleTouchEnd = () => {
    if (!data.settings.swipeEnabled || !touchStartRef.current) return;
    const finalX = dragX;
    const wasHorizontal = touchStartRef.current.lockedAxis === 'x';
    touchStartRef.current = null;
    setIsDragging(false);

    if (wasHorizontal && Math.abs(finalX) > 15) {
      suppressNextClickRef.current = true;
    }

    if (finalX >= 88) {
      handleRate('easy');
    } else if (finalX <= -88) {
      handleRate('forgot');
    } else {
      setDragX(0);
    }
  };

  // Keyboard shortcuts: Space (flip), Left/Right (prev/next), 1 (忘記), 2 (模糊), 3 (秒答), Z (undo)
  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.target instanceof HTMLInputElement || e.target instanceof HTMLTextAreaElement) {
        return;
      }
      if (e.code === 'Space') {
        e.preventDefault();
        setIsFlipped((prev) => !prev);
      } else if (e.key === 'ArrowLeft') {
        e.preventDefault();
        handlePrev();
      } else if (e.key === 'ArrowRight') {
        e.preventDefault();
        handleNext();
      } else if (e.key === '1') {
        e.preventDefault();
        handleRate('forgot');
      } else if (e.key === '2') {
        e.preventDefault();
        handleRate('fuzzy');
      } else if (e.key === '3') {
        e.preventDefault();
        handleRate('easy');
      } else if ((e.key === 'z' || e.key === 'Z') && (e.ctrlKey || e.metaKey)) {
        e.preventDefault();
        handleUndo();
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [handlePrev, handleNext, handleRate, handleUndo]);

  if (!currentWord) return null;

  const pct = Math.round(((index + 1) / deckWords.length) * 100);
  const currentRating = answers[currentWord.id];
  const forgotLabel = previewSrsIntervalLabel(progress, 'forgot');
  const fuzzyLabel = previewSrsIntervalLabel(progress, 'fuzzy');
  const easyLabel = previewSrsIntervalLabel(progress, 'easy');

  const swipeRightOpacity = Math.min(1, Math.max(0, (dragX - 24) / 70));
  const swipeLeftOpacity = Math.min(1, Math.max(0, (-dragX - 24) / 70));

  return (
    <div className="mx-auto flex h-[100dvh] w-full max-w-2xl flex-col gap-3 overflow-hidden px-3.5 pt-[max(0.625rem,env(safe-area-inset-top))] pb-[max(0.875rem,env(safe-area-inset-bottom))] sm:gap-4 sm:px-6 sm:pt-4 sm:pb-5">
      {/* Tier 1: Ultra-Compact Top Toolbar */}
      <div className="shrink-0">
        <div className="flex items-center justify-between gap-2">
          {/* Left: Exit + Scope Title */}
          <div className="flex min-w-0 items-center gap-1.5 sm:gap-2">
            <button
              type="button"
              onClick={onExit}
              aria-label="退出翻卡"
              title="退出翻卡"
              className="inline-flex h-8 shrink-0 items-center gap-1 rounded-lg border border-slate-200 bg-white px-2 text-xs font-semibold text-slate-600 transition hover:bg-slate-50 sm:px-2.5 dark:border-slate-700 dark:bg-[#111E33] dark:text-slate-300 dark:hover:bg-slate-800"
            >
              <X className="h-4 w-4" />
              <span className="hidden sm:inline">結束</span>
            </button>
            <span
              className="min-w-0 truncate text-xs font-semibold text-slate-600 dark:text-slate-300"
              title={scopeLabel}
            >
              {scopeLabel}
            </span>
          </div>

          {/* Right: Undo + Progress + Shuffle + Accent + Auto-Speak */}
          <div className="flex shrink-0 items-center gap-1 sm:gap-1.5">
            {undoStack.length > 0 && (
              <button
                type="button"
                onClick={handleUndo}
                title="撤銷上一步 (Undo)"
                className="inline-flex h-8 items-center gap-1 rounded-lg border border-amber-300 bg-amber-50 px-2 text-[11px] font-bold text-amber-800 transition hover:bg-amber-100 dark:border-amber-800 dark:bg-amber-950/60 dark:text-amber-300"
              >
                <Undo2 className="h-3.5 w-3.5" />
                <span className="hidden sm:inline">撤銷</span>
              </button>
            )}

            <span className="rounded-lg bg-slate-200/75 px-2 py-1 font-mono text-xs font-bold tabular-nums text-slate-700 dark:bg-slate-800 dark:text-slate-200">
              {index + 1}/{deckWords.length}
            </span>

            <button
              type="button"
              onClick={handleToggleShuffle}
              title={data.settings.shuffleOrder ? '隨機洗牌：開' : '順序出題'}
              className={`inline-flex h-8 w-8 items-center justify-center rounded-lg border text-xs transition ${
                data.settings.shuffleOrder
                  ? 'border-teal-300 bg-teal-50 text-teal-700 dark:border-teal-700 dark:bg-teal-950/60 dark:text-teal-300'
                  : 'border-slate-200 bg-white text-slate-500 dark:border-slate-700 dark:bg-[#111E33] dark:text-slate-400'
              }`}
            >
              <Shuffle className="h-3.5 w-3.5" />
            </button>

            <div className="inline-flex h-8 items-center rounded-lg border border-slate-200 bg-white p-0.5 text-[11px] dark:border-slate-700 dark:bg-[#111E33]">
              <button
                type="button"
                onClick={() => updateSettings({ accent: 'en-US' })}
                className={`rounded-md px-1.5 py-1 font-bold leading-none transition sm:px-2 ${
                  data.settings.accent === 'en-US'
                    ? 'bg-sky-600 text-white'
                    : 'text-slate-500 dark:text-slate-400'
                }`}
              >
                美
              </button>
              <button
                type="button"
                onClick={() => updateSettings({ accent: 'en-GB' })}
                className={`rounded-md px-1.5 py-1 font-bold leading-none transition sm:px-2 ${
                  data.settings.accent === 'en-GB'
                    ? 'bg-sky-600 text-white'
                    : 'text-slate-500 dark:text-slate-400'
                }`}
              >
                英
              </button>
            </div>

            <button
              type="button"
              onClick={() => updateSettings({ autoSpeak: !data.settings.autoSpeak })}
              title={data.settings.autoSpeak ? '自動發音：開' : '自動發音：關'}
              className={`inline-flex h-8 items-center gap-1 rounded-lg border px-2 text-[11px] font-semibold transition ${
                data.settings.autoSpeak
                  ? 'border-sky-300 bg-sky-50 text-sky-700 dark:border-sky-700 dark:bg-sky-950/60 dark:text-sky-300'
                  : 'border-slate-200 bg-white text-slate-500 dark:border-slate-700 dark:bg-[#111E33] dark:text-slate-400'
              }`}
            >
              <Volume2 className="h-3.5 w-3.5" />
              <span className="hidden sm:inline">自動</span>
            </button>
          </div>
        </div>

        {/* Thin Progress Bar */}
        <div className="mt-2 h-1 w-full overflow-hidden rounded-full bg-slate-200/90 dark:bg-slate-800">
          <div
            className="h-full rounded-full bg-gradient-to-r from-sky-600 to-teal-500 transition-all duration-300"
            style={{ width: `${pct}%` }}
          />
        </div>
      </div>

      {/* Optional Instant Graduation Strip */}
      {graduatedPromptWord && data.mistakes[graduatedPromptWord.id] && (
        <div className="flex shrink-0 items-center justify-between gap-2 rounded-xl border border-emerald-200 bg-emerald-50 px-3 py-2 text-xs text-emerald-900 dark:border-emerald-800 dark:bg-emerald-950/50 dark:text-emerald-200">
          <span className="flex min-w-0 items-center gap-1.5 font-medium">
            <Scissors className="h-3.5 w-3.5 shrink-0 text-emerald-600 dark:text-emerald-400" />
            <span className="truncate">
              「<strong>{graduatedPromptWord.word}</strong>」已連續答對 2 次！
            </span>
          </span>
          <button
            type="button"
            onClick={() => {
              removeFromMistakes(graduatedPromptWord.id);
              pushToast(`已將「${graduatedPromptWord.word}」移出錯題本！`, 'success');
              setGraduatedPromptWord(null);
            }}
            className="shrink-0 rounded-lg bg-emerald-600 px-2.5 py-1 font-semibold text-white hover:bg-emerald-700"
          >
            移出錯題本
          </button>
        </div>
      )}

      {/* Tier 2: Flexible 3D Flip Card Area */}
      <div
        className="perspective-1000 relative min-h-0 w-full flex-1 cursor-pointer select-none"
        onClick={handleCardFlip}
        onTouchStart={handleTouchStart}
        onTouchMove={handleTouchMove}
        onTouchEnd={handleTouchEnd}
      >
        {/* Swipe Visual Feedback Badges */}
        {data.settings.swipeEnabled && swipeRightOpacity > 0.05 && (
          <div
            style={{ opacity: swipeRightOpacity }}
            className="pointer-events-none absolute top-6 left-6 z-20 rounded-xl border-2 border-teal-500 bg-teal-500/90 px-3 py-1 text-sm font-black text-white shadow-lg"
          >
            秒答 ✓
          </div>
        )}
        {data.settings.swipeEnabled && swipeLeftOpacity > 0.05 && (
          <div
            style={{ opacity: swipeLeftOpacity }}
            className="pointer-events-none absolute top-6 right-6 z-20 rounded-xl border-2 border-rose-500 bg-rose-500/90 px-3 py-1 text-sm font-black text-white shadow-lg"
          >
            忘記 ✕
          </div>
        )}

        <div
          className="h-full w-full"
          style={{
            transform: dragX !== 0 ? `translateX(${dragX}px) rotate(${dragX * 0.04}deg)` : undefined,
            transition: isDragging ? 'none' : 'transform 220ms cubic-bezier(0.22, 1, 0.36, 1)',
          }}
        >
          <div
            className={`transform-style-3d relative h-full w-full transition-transform duration-500 ${
              isFlipped ? 'rotate-y-180' : ''
            }`}
          >
            {/* FRONT */}
            <div
              className={`backface-hidden rotate-y-0 absolute inset-0 flex h-full w-full flex-col overflow-hidden rounded-3xl border border-slate-200/90 bg-white p-5 shadow-md sm:p-8 dark:border-slate-800 dark:bg-[#111E33] ${
                isFlipped ? 'pointer-events-none' : 'pointer-events-auto'
              }`}
            >
              <div className="flex shrink-0 items-center justify-between gap-2 pb-2">
                <div className="flex items-center gap-2">
                  <MasteryBadge progress={progress} />
                  {currentWord.level && (
                    <span
                      className={`rounded-full px-2 py-0.5 text-xs font-bold ${
                        currentWord.level === 6
                          ? 'bg-cyan-100 text-cyan-800 dark:bg-cyan-950 dark:text-cyan-300'
                          : 'bg-sky-100 text-sky-700 dark:bg-sky-950 dark:text-sky-300'
                      }`}
                    >
                      7000單 L{currentWord.level}
                    </span>
                  )}
                </div>
                {currentRating && (
                  <span
                    className={`rounded-full px-2.5 py-0.5 text-xs font-semibold ${
                      currentRating === 'easy'
                        ? 'bg-teal-100 text-teal-700 dark:bg-teal-950 dark:text-teal-300'
                        : currentRating === 'fuzzy'
                          ? 'bg-amber-100 text-amber-700 dark:bg-amber-950 dark:text-amber-300'
                          : 'bg-rose-100 text-rose-700 dark:bg-rose-950 dark:text-rose-300'
                    }`}
                  >
                    {currentRating === 'easy'
                      ? '已標記秒答'
                      : currentRating === 'fuzzy'
                        ? '已標記模糊'
                        : '已標記忘記'}
                  </span>
                )}
              </div>

              <div className="flex min-h-0 flex-1 touch-pan-y flex-col overflow-y-auto overscroll-contain py-2">
                <div className="my-auto flex flex-col items-center justify-center px-2 text-center">
                  <h2 className="max-w-full break-words text-3xl font-extrabold tracking-tight text-slate-900 sm:text-5xl dark:text-white">
                    {currentWord.word}
                  </h2>
                  {currentWord.phonetic && (
                    <p className="mt-2.5 font-mono text-base text-slate-500 sm:mt-3 dark:text-slate-400">
                      {currentWord.phonetic}
                    </p>
                  )}
                  <div className="mt-4 sm:mt-5">
                    <SpeakButton text={currentWord.word} label="聆聽發音" size="md" />
                  </div>
                  {data.settings.swipeEnabled && (
                    <p className="mt-4 text-[11px] font-medium text-slate-400">
                      ← 左滑忘記 · 右滑秒答 →
                    </p>
                  )}
                </div>
              </div>

              <div className="flex shrink-0 items-center justify-between gap-2 border-t border-slate-100 pt-3 text-xs text-slate-400 dark:border-slate-800/80">
                <span className="min-w-0 truncate">
                  {progress
                    ? `對 ${progress.correctCount} · 錯 ${progress.wrongCount} · ${formatRelativeTime(progress.lastReviewedAt)}`
                    : '首次複習此單字'}
                </span>
                <span className="inline-flex shrink-0 items-center gap-1 font-medium text-sky-600 dark:text-sky-400">
                  <RotateCw className="h-3.5 w-3.5" />
                  <span className="md:hidden">點擊翻面</span>
                  <span className="hidden md:inline">點擊或按空白鍵翻面</span>
                </span>
              </div>
            </div>

            {/* BACK */}
            <div
              className={`backface-hidden rotate-y-180 absolute inset-0 flex h-full w-full flex-col overflow-hidden rounded-3xl border border-sky-200 bg-gradient-to-b from-white to-sky-50/50 p-5 shadow-md sm:p-8 dark:border-sky-900/60 dark:from-[#111E33] dark:to-sky-950/30 ${
                isFlipped ? 'pointer-events-auto' : 'pointer-events-none'
              }`}
            >
              <div className="flex shrink-0 items-center justify-between gap-2 border-b border-sky-200/50 pb-3 dark:border-slate-800/80">
                <div className="flex min-w-0 items-center gap-2">
                  <span className="truncate text-lg font-bold text-slate-900 dark:text-white">
                    {currentWord.word}
                  </span>
                  <span className="shrink-0 rounded-md bg-sky-100 px-2 py-0.5 text-xs font-bold text-sky-700 dark:bg-sky-950 dark:text-sky-300">
                    {currentWord.pos}
                  </span>
                </div>
                <SpeakButton text={currentWord.word} />
              </div>

              <div className="flex min-h-0 flex-1 touch-pan-y flex-col overflow-y-auto overscroll-contain py-3 pr-1">
                <div className="my-auto space-y-3.5 pb-1">
                  <div>
                    <p className="text-xs font-semibold tracking-wide text-slate-400 uppercase">
                      中文釋義
                    </p>
                    <p className="mt-1 text-xl leading-snug font-bold text-slate-900 sm:text-2xl dark:text-white">
                      {currentWord.meaning}
                    </p>
                  </div>

                  {currentWord.example && (
                    <div className="rounded-2xl border border-slate-200/80 bg-white/90 p-3.5 sm:p-4 dark:border-slate-800 dark:bg-[#0B1526]/70">
                      <div className="flex items-start justify-between gap-2">
                        <p className="text-sm leading-relaxed font-medium text-slate-800 dark:text-slate-200">
                          <HighlightedExample
                            word={currentWord.word}
                            example={currentWord.example}
                          />
                        </p>
                        <SpeakButton text={currentWord.example} />
                      </div>

                      {currentWord.exampleZh && (
                        <div className="mt-2 border-t border-slate-100 pt-2 dark:border-slate-800/80">
                          {showExampleZh ? (
                            <p className="text-xs leading-relaxed text-slate-600 dark:text-slate-300">
                              {currentWord.exampleZh}
                            </p>
                          ) : (
                            <button
                              type="button"
                              onClick={(e) => {
                                e.stopPropagation();
                                setShowExampleZh(true);
                              }}
                              className="inline-flex items-center gap-1.5 rounded-lg bg-slate-100/90 px-2.5 py-1 text-[11px] font-semibold text-slate-500 transition hover:bg-sky-50 hover:text-sky-700 dark:bg-slate-800/90 dark:text-slate-400 dark:hover:bg-sky-950/60 dark:hover:text-sky-300"
                            >
                              <Eye className="h-3 w-3" />
                              點擊顯示例句中文翻譯
                            </button>
                          )}
                        </div>
                      )}
                    </div>
                  )}

                  {currentWord.note && (
                    <div className="rounded-xl border border-cyan-200/80 bg-cyan-50/80 px-3.5 py-2.5 text-xs leading-relaxed whitespace-pre-line text-cyan-900 dark:border-cyan-900/50 dark:bg-cyan-950/40 dark:text-cyan-200">
                      <span className="font-semibold">考點筆記：</span>
                      {currentWord.note}
                    </div>
                  )}
                </div>
              </div>

              <div className="flex shrink-0 items-center justify-between gap-2 border-t border-sky-200/50 pt-3 text-xs text-slate-400 dark:border-slate-800/80">
                <span>點擊卡片可翻回正面</span>
                <span className="hidden md:inline">快捷鍵：1 忘記 · 2 模糊 · 3 秒答</span>
              </div>
            </div>
          </div>
        </div>
      </div>

      {/* Tier 3: 3-Level SRS Thumb Bar + Prev/Next */}
      <div className="shrink-0">
        <div className="grid grid-cols-[auto_1fr_1fr_1fr_auto] gap-1.5 sm:gap-2.5">
          <button
            type="button"
            onClick={handlePrev}
            disabled={index === 0}
            aria-label="上一題"
            title="上一題"
            className="inline-flex items-center justify-center rounded-2xl border border-slate-200 bg-white px-2.5 py-3 text-slate-600 transition hover:bg-slate-50 disabled:cursor-not-allowed disabled:opacity-35 sm:px-3.5 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-200 dark:hover:bg-slate-700"
          >
            <ChevronLeft className="h-5 w-5" />
          </button>

          <button
            type="button"
            onClick={() => handleRate('forgot')}
            className="flex flex-col items-center justify-center rounded-2xl border border-rose-200 bg-rose-50 px-2 py-2.5 text-rose-700 transition hover:bg-rose-100 active:scale-[0.98] dark:border-rose-900/60 dark:bg-rose-950/50 dark:text-rose-300 dark:hover:bg-rose-900/60"
          >
            <span className="inline-flex items-center gap-1 text-sm font-extrabold whitespace-nowrap">
              <X className="h-4 w-4" />
              忘記<span className="hidden md:inline"> (1)</span>
            </span>
            <span className="mt-0.5 text-[10px] font-medium opacity-80">{forgotLabel}</span>
          </button>

          <button
            type="button"
            onClick={() => handleRate('fuzzy')}
            className="flex flex-col items-center justify-center rounded-2xl border border-amber-200 bg-amber-50 px-2 py-2.5 text-amber-800 transition hover:bg-amber-100 active:scale-[0.98] dark:border-amber-900/60 dark:bg-amber-950/45 dark:text-amber-300 dark:hover:bg-amber-900/50"
          >
            <span className="inline-flex items-center gap-1 text-sm font-extrabold whitespace-nowrap">
              <HelpCircle className="h-4 w-4" />
              模糊<span className="hidden md:inline"> (2)</span>
            </span>
            <span className="mt-0.5 text-[10px] font-medium opacity-80">{fuzzyLabel}</span>
          </button>

          <button
            type="button"
            onClick={() => handleRate('easy')}
            className="flex flex-col items-center justify-center rounded-2xl bg-teal-600 px-2 py-2.5 text-white shadow-sm shadow-teal-600/20 transition hover:bg-teal-700 active:scale-[0.98]"
          >
            <span className="inline-flex items-center gap-1 text-sm font-extrabold whitespace-nowrap">
              <Check className="h-4 w-4" />
              秒答<span className="hidden md:inline"> (3)</span>
            </span>
            <span className="mt-0.5 text-[10px] font-medium text-teal-100">{easyLabel}</span>
          </button>

          <button
            type="button"
            onClick={handleNext}
            aria-label={index + 1 === deckWords.length ? '結算成績' : '下一題'}
            title={index + 1 === deckWords.length ? '結算成績' : '下一題'}
            className="inline-flex items-center justify-center rounded-2xl border border-slate-200 bg-white px-2.5 py-3 text-slate-600 transition hover:bg-slate-50 sm:px-3.5 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-200 dark:hover:bg-slate-700"
          >
            <ChevronRight className="h-5 w-5" />
          </button>
        </div>

        {/* Desktop-only Keyboard Shortcut Hint */}
        <p className="mt-2 hidden text-center text-xs text-slate-400 md:block">
          鍵盤快捷鍵：
          <kbd className="rounded border border-slate-300 px-1.5 py-0.5 font-mono text-[11px] dark:border-slate-700">
            Space
          </kbd>{' '}
          翻面 ·{' '}
          <kbd className="rounded border border-slate-300 px-1.5 py-0.5 font-mono text-[11px] dark:border-slate-700">
            1
          </kbd>{' '}
          忘記 ·{' '}
          <kbd className="rounded border border-slate-300 px-1.5 py-0.5 font-mono text-[11px] dark:border-slate-700">
            2
          </kbd>{' '}
          模糊 ·{' '}
          <kbd className="rounded border border-slate-300 px-1.5 py-0.5 font-mono text-[11px] dark:border-slate-700">
            3
          </kbd>{' '}
          秒答 ·{' '}
          <kbd className="rounded border border-slate-300 px-1.5 py-0.5 font-mono text-[11px] dark:border-slate-700">
            ← / →
          </kbd>{' '}
          換題
        </p>
      </div>
    </div>
  );
};
