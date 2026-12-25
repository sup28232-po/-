import React, { useCallback, useEffect, useRef, useState } from 'react';
import {
  Check,
  ChevronLeft,
  ChevronRight,
  RotateCw,
  Scissors,
  Volume2,
  X,
} from 'lucide-react';
import { useApp } from '../../context/AppContext';
import type { SessionResult, VocabWord } from '../../types';
import { formatRelativeTime } from '../../utils/date';
import { speakText } from '../../utils/speech';
import { MasteryBadge } from '../common/MasteryBadge';
import { SpeakButton } from '../common/SpeakButton';

interface FlashcardModeProps {
  words: VocabWord[];
  scopeLabel: string;
  onComplete: (result: SessionResult) => void;
  onExit: () => void;
}

export const FlashcardMode: React.FC<FlashcardModeProps> = ({
  words,
  scopeLabel,
  onComplete,
  onExit,
}) => {
  const { data, recordAnswer, removeFromMistakes, updateSettings, pushToast, setIsImmersiveMode } =
    useApp();

  const [index, setIndex] = useState(0);
  const [isFlipped, setIsFlipped] = useState(false);
  const [answers, setAnswers] = useState<Record<string, 'correct' | 'wrong'>>({});
  const [graduatedPromptWord, setGraduatedPromptWord] = useState<VocabWord | null>(null);

  const startTimeRef = useRef<number>(Date.now());
  const graduatedCandidatesRef = useRef<Set<string>>(new Set());
  const weeklyCompletedRef = useRef<boolean>(false);

  const currentWord = words[index];
  const progress = currentWord ? data.progress[currentWord.id] : undefined;

  // Enter full-screen immersive mode on mount; always restore chrome on unmount
  useEffect(() => {
    setIsImmersiveMode(true);
    const prevOverflow = document.body.style.overflow;
    document.body.style.overflow = 'hidden';
    return () => {
      setIsImmersiveMode(false);
      document.body.style.overflow = prevOverflow;
    };
  }, [setIsImmersiveMode]);

  // Auto speak when moving to a new card if autoSpeak is enabled
  useEffect(() => {
    if (currentWord && data.settings.autoSpeak) {
      speakText(currentWord.word, data.settings.accent);
    }
  }, [currentWord, data.settings.autoSpeak, data.settings.accent]);

  const handleCardFlip = useCallback(() => {
    const selection = window.getSelection?.()?.toString().trim();
    if (selection) return;
    setIsFlipped((prev) => !prev);
  }, []);

  const finishSession = useCallback(
    (finalAnswers: Record<string, 'correct' | 'wrong'>) => {
      const wrongWordIds = words
        .filter((w) => finalAnswers[w.id] === 'wrong')
        .map((w) => w.id);
      const correctCount = words.filter((w) => finalAnswers[w.id] === 'correct').length;

      onComplete({
        mode: 'flashcard',
        scopeLabel,
        total: words.length,
        correct: correctCount,
        wrong: wrongWordIds.length,
        durationMs: Date.now() - startTimeRef.current,
        wrongWordIds,
        graduatedCandidateIds: Array.from(graduatedCandidatesRef.current),
        weeklyJustCompleted: weeklyCompletedRef.current,
      });
    },
    [words, scopeLabel, onComplete]
  );

  const handleMark = useCallback(
    (known: boolean) => {
      if (!currentWord) return;
      const { graduatedCandidate, weeklyJustCompleted } = recordAnswer(currentWord.id, known);
      if (graduatedCandidate) {
        graduatedCandidatesRef.current.add(currentWord.id);
        setGraduatedPromptWord(currentWord);
      } else {
        setGraduatedPromptWord(null);
      }
      if (weeklyJustCompleted) {
        weeklyCompletedRef.current = true;
      }

      const nextAnswers: Record<string, 'correct' | 'wrong'> = {
        ...answers,
        [currentWord.id]: known ? 'correct' : 'wrong',
      };
      setAnswers(nextAnswers);

      if (index + 1 < words.length) {
        setIsFlipped(false);
        setIndex((prev) => prev + 1);
      } else {
        finishSession(nextAnswers);
      }
    },
    [currentWord, recordAnswer, answers, index, words.length, finishSession]
  );

  const handlePrev = useCallback(() => {
    if (index > 0) {
      setIsFlipped(false);
      setGraduatedPromptWord(null);
      setIndex((prev) => prev - 1);
    }
  }, [index]);

  const handleNext = useCallback(() => {
    if (index + 1 < words.length) {
      setIsFlipped(false);
      setGraduatedPromptWord(null);
      setIndex((prev) => prev + 1);
    } else {
      finishSession(answers);
    }
  }, [index, words.length, finishSession, answers]);

  // Keyboard shortcuts: Space (flip), Left/Right (prev/next), 1 (known), 2 (unknown)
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
        handleMark(true);
      } else if (e.key === '2') {
        e.preventDefault();
        handleMark(false);
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [handlePrev, handleNext, handleMark]);

  if (!currentWord) return null;

  const pct = Math.round(((index + 1) / words.length) * 100);
  const currentAnswer = answers[currentWord.id];

  return (
    <div className="mx-auto flex h-[100dvh] w-full max-w-2xl flex-col gap-3 overflow-hidden px-3.5 pt-[max(0.625rem,env(safe-area-inset-top))] pb-[max(0.875rem,env(safe-area-inset-bottom))] sm:gap-4 sm:px-6 sm:pt-4 sm:pb-5">
      {/* Tier 1: Ultra-Compact Top Toolbar */}
      <div className="shrink-0">
        <div className="flex items-center justify-between gap-2">
          {/* Left: Exit + Scope Title */}
          <div className="flex min-w-0 items-center gap-2">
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

          {/* Right: Progress + Compact Accent & Auto-Speak Controls */}
          <div className="flex shrink-0 items-center gap-1.5 sm:gap-2">
            <span className="rounded-lg bg-slate-200/75 px-2 py-1 font-mono text-xs font-bold tabular-nums text-slate-700 dark:bg-slate-800 dark:text-slate-200">
              {index + 1} / {words.length}
            </span>

            <div className="inline-flex h-8 items-center rounded-lg border border-slate-200 bg-white p-0.5 text-[11px] dark:border-slate-700 dark:bg-[#111E33]">
              <button
                type="button"
                onClick={() => updateSettings({ accent: 'en-US' })}
                className={`rounded-md px-2 py-1 font-bold leading-none transition ${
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
                className={`rounded-md px-2 py-1 font-bold leading-none transition ${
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
              <span>自動</span>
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
        className="perspective-1000 min-h-0 w-full flex-1 cursor-pointer select-none"
        onClick={handleCardFlip}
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
                    7000 單 L{currentWord.level}
                  </span>
                )}
              </div>
              {currentAnswer && (
                <span
                  className={`rounded-full px-2.5 py-0.5 text-xs font-semibold ${
                    currentAnswer === 'correct'
                      ? 'bg-emerald-100 text-emerald-700 dark:bg-emerald-950 dark:text-emerald-300'
                      : 'bg-rose-100 text-rose-700 dark:bg-rose-950 dark:text-rose-300'
                  }`}
                >
                  {currentAnswer === 'correct' ? '已標記認識' : '已標記不認識'}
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
                        {currentWord.example}
                      </p>
                      <SpeakButton text={currentWord.example} />
                    </div>
                    {currentWord.exampleZh && (
                      <p className="mt-1.5 text-xs leading-relaxed text-slate-500 dark:text-slate-400">
                        {currentWord.exampleZh}
                      </p>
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
              <span className="hidden md:inline">快捷鍵：1 認識 · 2 不認識</span>
            </div>
          </div>
        </div>
      </div>

      {/* Tier 3: Thumb-Friendly Bottom Controls */}
      <div className="shrink-0">
        <div className="grid grid-cols-[auto_1fr_1fr_auto] gap-2 sm:grid-cols-4 sm:gap-3">
          <button
            type="button"
            onClick={handlePrev}
            disabled={index === 0}
            className="inline-flex items-center justify-center gap-1 rounded-2xl border border-slate-200 bg-white px-2.5 py-3.5 text-xs font-semibold whitespace-nowrap text-slate-700 transition hover:bg-slate-50 disabled:cursor-not-allowed disabled:opacity-40 sm:gap-1.5 sm:px-4 sm:text-sm dark:border-slate-700 dark:bg-slate-800 dark:text-slate-200 dark:hover:bg-slate-700"
          >
            <ChevronLeft className="h-4 w-4" />
            上一題
          </button>

          <button
            type="button"
            onClick={() => handleMark(false)}
            className="inline-flex items-center justify-center gap-1.5 rounded-2xl border border-rose-200 bg-rose-50 py-3.5 text-sm font-bold whitespace-nowrap text-rose-700 transition hover:bg-rose-100 dark:border-rose-900/60 dark:bg-rose-950/50 dark:text-rose-300 dark:hover:bg-rose-900/60"
          >
            <X className="h-4 w-4" />
            <span>
              不認識<span className="hidden md:inline"> (2)</span>
            </span>
          </button>

          <button
            type="button"
            onClick={() => handleMark(true)}
            className="inline-flex items-center justify-center gap-1.5 rounded-2xl bg-teal-600 py-3.5 text-sm font-bold whitespace-nowrap text-white shadow-sm shadow-teal-600/20 transition hover:bg-teal-700"
          >
            <Check className="h-4 w-4" />
            <span>
              認識<span className="hidden md:inline"> (1)</span>
            </span>
          </button>

          <button
            type="button"
            onClick={handleNext}
            className="inline-flex items-center justify-center gap-1 rounded-2xl border border-slate-200 bg-white px-2.5 py-3.5 text-xs font-semibold whitespace-nowrap text-slate-700 transition hover:bg-slate-50 sm:gap-1.5 sm:px-4 sm:text-sm dark:border-slate-700 dark:bg-slate-800 dark:text-slate-200 dark:hover:bg-slate-700"
          >
            <span>
              {index + 1 === words.length ? (
                <>
                  結算<span className="hidden sm:inline">成績</span>
                </>
              ) : (
                '下一題'
              )}
            </span>
            <ChevronRight className="h-4 w-4" />
          </button>
        </div>

        {/* Desktop-only Keyboard Shortcut Hint */}
        <p className="mt-2.5 hidden text-center text-xs text-slate-400 md:block">
          鍵盤快捷鍵：<kbd className="rounded border border-slate-300 px-1.5 py-0.5 font-mono text-[11px] dark:border-slate-700">Space</kbd> 翻面 ·{' '}
          <kbd className="rounded border border-slate-300 px-1.5 py-0.5 font-mono text-[11px] dark:border-slate-700">←</kbd>{' '}
          <kbd className="rounded border border-slate-300 px-1.5 py-0.5 font-mono text-[11px] dark:border-slate-700">→</kbd> 切換題目 ·{' '}
          <kbd className="rounded border border-slate-300 px-1.5 py-0.5 font-mono text-[11px] dark:border-slate-700">1</kbd> 認識 ·{' '}
          <kbd className="rounded border border-slate-300 px-1.5 py-0.5 font-mono text-[11px] dark:border-slate-700">2</kbd> 不認識
        </p>
      </div>
    </div>
  );
};
