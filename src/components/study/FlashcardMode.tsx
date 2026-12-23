import React, { useCallback, useEffect, useRef, useState } from 'react';
import {
  ArrowLeft,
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
  const { data, recordAnswer, removeFromMistakes, updateSettings, pushToast } = useApp();

  const [index, setIndex] = useState(0);
  const [isFlipped, setIsFlipped] = useState(false);
  const [answers, setAnswers] = useState<Record<string, 'correct' | 'wrong'>>({});
  const [graduatedPromptWord, setGraduatedPromptWord] = useState<VocabWord | null>(null);

  const startTimeRef = useRef<number>(Date.now());
  const graduatedCandidatesRef = useRef<Set<string>>(new Set());
  const weeklyCompletedRef = useRef<boolean>(false);

  const currentWord = words[index];
  const progress = currentWord ? data.progress[currentWord.id] : undefined;

  // Auto speak when moving to a new card if autoSpeak is enabled
  useEffect(() => {
    if (currentWord && data.settings.autoSpeak) {
      speakText(currentWord.word, data.settings.accent);
    }
  }, [currentWord, data.settings.autoSpeak, data.settings.accent]);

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
    <div className="mx-auto max-w-2xl space-y-5">
      {/* Top Bar */}
      <div className="flex flex-wrap items-center justify-between gap-3">
        <button
          type="button"
          onClick={onExit}
          className="inline-flex items-center gap-1.5 rounded-xl border border-slate-200 bg-white px-3 py-1.5 text-xs font-semibold text-slate-600 transition hover:bg-slate-50 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-300"
        >
          <ArrowLeft className="h-3.5 w-3.5" />
          結束翻卡
        </button>

        <div className="flex flex-wrap items-center gap-2">
          {/* Accent Quick Toggle */}
          <div className="inline-flex rounded-lg border border-slate-200 bg-white p-0.5 text-xs dark:border-slate-700 dark:bg-slate-800">
            <button
              type="button"
              onClick={() => updateSettings({ accent: 'en-US' })}
              className={`rounded-md px-2 py-0.5 font-semibold transition ${
                data.settings.accent === 'en-US'
                  ? 'bg-indigo-600 text-white'
                  : 'text-slate-500 dark:text-slate-400'
              }`}
            >
              美音
            </button>
            <button
              type="button"
              onClick={() => updateSettings({ accent: 'en-GB' })}
              className={`rounded-md px-2 py-0.5 font-semibold transition ${
                data.settings.accent === 'en-GB'
                  ? 'bg-indigo-600 text-white'
                  : 'text-slate-500 dark:text-slate-400'
              }`}
            >
              英音
            </button>
          </div>

          <button
            type="button"
            onClick={() => updateSettings({ autoSpeak: !data.settings.autoSpeak })}
            className={`inline-flex items-center gap-1 rounded-lg border px-2.5 py-1 text-xs font-medium transition ${
              data.settings.autoSpeak
                ? 'border-indigo-300 bg-indigo-50 text-indigo-700 dark:border-indigo-700 dark:bg-indigo-950/60 dark:text-indigo-300'
                : 'border-slate-200 bg-white text-slate-500 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-400'
            }`}
          >
            <Volume2 className="h-3.5 w-3.5" />
            自動發音：{data.settings.autoSpeak ? '開' : '關'}
          </button>
        </div>
      </div>

      {/* Scope & Progress */}
      <div className="space-y-1.5">
        <div className="flex items-center justify-between text-xs font-semibold text-slate-500 dark:text-slate-400">
          <span className="truncate">{scopeLabel}</span>
          <span>
            {index + 1} / {words.length}
          </span>
        </div>
        <div className="h-2 w-full overflow-hidden rounded-full bg-slate-200 dark:bg-slate-800">
          <div
            className="h-full rounded-full bg-indigo-600 transition-all duration-300"
            style={{ width: `${pct}%` }}
          />
        </div>
      </div>

      {/* Instant Graduation Banner if previous mistake-book word reached 2 consecutive correct */}
      {graduatedPromptWord && data.mistakes[graduatedPromptWord.id] && (
        <div className="flex items-center justify-between gap-3 rounded-xl border border-emerald-200 bg-emerald-50 px-4 py-2.5 text-xs text-emerald-900 dark:border-emerald-800 dark:bg-emerald-950/50 dark:text-emerald-200">
          <span className="flex items-center gap-1.5 font-medium">
            <Scissors className="h-4 w-4 text-emerald-600 dark:text-emerald-400" />
            「<strong>{graduatedPromptWord.word}</strong>」已在錯題複習中連續答對 2 次！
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

      {/* 3D Flip Card */}
      <div
        className="perspective-1000 cursor-pointer select-none"
        onClick={() => setIsFlipped((prev) => !prev)}
      >
        <div
          className={`transform-style-3d relative min-h-[340px] w-full transition-transform duration-500 sm:min-h-[370px] ${
            isFlipped ? 'rotate-y-180' : ''
          }`}
        >
          {/* FRONT */}
          <div className="backface-hidden absolute inset-0 flex flex-col justify-between rounded-3xl border border-slate-200 bg-white p-6 shadow-md sm:p-8 dark:border-slate-800 dark:bg-slate-900">
            <div className="flex items-center justify-between gap-2">
              <div className="flex items-center gap-2">
                <MasteryBadge progress={progress} />
                {currentWord.level && (
                  <span
                    className={`rounded-full px-2 py-0.5 text-xs font-bold ${
                      currentWord.level === 6
                        ? 'bg-violet-100 text-violet-700 dark:bg-violet-950 dark:text-violet-300'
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

            <div className="my-auto flex flex-col items-center justify-center py-6 text-center">
              <h2 className="text-4xl font-extrabold tracking-tight text-slate-900 sm:text-5xl dark:text-white">
                {currentWord.word}
              </h2>
              {currentWord.phonetic && (
                <p className="mt-3 font-mono text-base text-slate-500 dark:text-slate-400">
                  {currentWord.phonetic}
                </p>
              )}
              <div className="mt-5">
                <SpeakButton text={currentWord.word} label="聆聽發音" size="md" />
              </div>
            </div>

            <div className="flex items-center justify-between text-xs text-slate-400">
              <span>
                {progress
                  ? `歷史紀錄：對 ${progress.correctCount} · 錯 ${progress.wrongCount} · 上次 ${formatRelativeTime(progress.lastReviewedAt)}`
                  : '首次複習此單字'}
              </span>
              <span className="inline-flex items-center gap-1 font-medium text-indigo-500">
                <RotateCw className="h-3.5 w-3.5" />
                點擊或按空白鍵翻面
              </span>
            </div>
          </div>

          {/* BACK */}
          <div className="backface-hidden rotate-y-180 absolute inset-0 flex flex-col justify-between rounded-3xl border border-indigo-200 bg-gradient-to-b from-white to-indigo-50/40 p-6 shadow-md sm:p-8 dark:border-indigo-900/60 dark:from-slate-900 dark:to-indigo-950/20">
            <div className="flex items-center justify-between gap-2">
              <div className="flex items-center gap-2">
                <span className="text-lg font-bold text-slate-900 dark:text-white">
                  {currentWord.word}
                </span>
                <span className="rounded-md bg-indigo-100 px-2 py-0.5 text-xs font-bold text-indigo-700 dark:bg-indigo-950 dark:text-indigo-300">
                  {currentWord.pos}
                </span>
              </div>
              <SpeakButton text={currentWord.word} />
            </div>

            <div className="my-auto space-y-4 py-3">
              <div>
                <p className="text-xs font-semibold tracking-wide text-slate-400 uppercase">
                  中文釋義
                </p>
                <p className="mt-1 text-2xl font-bold text-slate-900 dark:text-white">
                  {currentWord.meaning}
                </p>
              </div>

              {currentWord.example && (
                <div className="rounded-2xl border border-slate-200/80 bg-white/90 p-4 dark:border-slate-800 dark:bg-slate-950/60">
                  <div className="flex items-start justify-between gap-2">
                    <p className="text-sm font-medium leading-relaxed text-slate-800 dark:text-slate-200">
                      {currentWord.example}
                    </p>
                    <SpeakButton text={currentWord.example} />
                  </div>
                  {currentWord.exampleZh && (
                    <p className="mt-1.5 text-xs text-slate-500 dark:text-slate-400">
                      {currentWord.exampleZh}
                    </p>
                  )}
                </div>
              )}

              {currentWord.note && (
                <div className="rounded-xl border border-amber-200/80 bg-amber-50/80 px-3.5 py-2.5 text-xs text-amber-900 dark:border-amber-900/50 dark:bg-amber-950/40 dark:text-amber-200">
                  <span className="font-semibold">考點筆記：</span>
                  {currentWord.note}
                </div>
              )}
            </div>

            <div className="flex items-center justify-between text-xs text-slate-400">
              <span>點擊卡片可翻回正面</span>
              <span>快捷鍵：1 認識 · 2 不認識</span>
            </div>
          </div>
        </div>
      </div>

      {/* Primary Four Controls: 上一題 / 不認識 / 認識 / 下一題 */}
      <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
        <button
          type="button"
          onClick={handlePrev}
          disabled={index === 0}
          className="inline-flex items-center justify-center gap-1.5 rounded-2xl border border-slate-200 bg-white py-3.5 text-sm font-semibold text-slate-700 transition hover:bg-slate-50 disabled:cursor-not-allowed disabled:opacity-40 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-200 dark:hover:bg-slate-700"
        >
          <ChevronLeft className="h-4 w-4" />
          上一題
        </button>

        <button
          type="button"
          onClick={() => handleMark(false)}
          className="inline-flex items-center justify-center gap-1.5 rounded-2xl border border-rose-200 bg-rose-50 py-3.5 text-sm font-bold text-rose-700 transition hover:bg-rose-100 dark:border-rose-900/60 dark:bg-rose-950/50 dark:text-rose-300 dark:hover:bg-rose-900/60"
        >
          <X className="h-4 w-4" />
          不認識 (2)
        </button>

        <button
          type="button"
          onClick={() => handleMark(true)}
          className="inline-flex items-center justify-center gap-1.5 rounded-2xl bg-emerald-600 py-3.5 text-sm font-bold text-white shadow-sm shadow-emerald-600/20 transition hover:bg-emerald-700"
        >
          <Check className="h-4 w-4" />
          認識 (1)
        </button>

        <button
          type="button"
          onClick={handleNext}
          className="inline-flex items-center justify-center gap-1.5 rounded-2xl border border-slate-200 bg-white py-3.5 text-sm font-semibold text-slate-700 transition hover:bg-slate-50 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-200 dark:hover:bg-slate-700"
        >
          {index + 1 === words.length ? '結算成績' : '下一題'}
          <ChevronRight className="h-4 w-4" />
        </button>
      </div>

      {/* Shortcut Hint */}
      <p className="text-center text-xs text-slate-400">
        鍵盤快捷鍵：<kbd className="rounded border border-slate-300 px-1.5 py-0.5 font-mono text-[11px] dark:border-slate-700">Space</kbd> 翻面 ·{' '}
        <kbd className="rounded border border-slate-300 px-1.5 py-0.5 font-mono text-[11px] dark:border-slate-700">←</kbd>{' '}
        <kbd className="rounded border border-slate-300 px-1.5 py-0.5 font-mono text-[11px] dark:border-slate-700">→</kbd> 切換題目 ·{' '}
        <kbd className="rounded border border-slate-300 px-1.5 py-0.5 font-mono text-[11px] dark:border-slate-700">1</kbd> 認識 ·{' '}
        <kbd className="rounded border border-slate-300 px-1.5 py-0.5 font-mono text-[11px] dark:border-slate-700">2</kbd> 不認識
      </p>
    </div>
  );
};
