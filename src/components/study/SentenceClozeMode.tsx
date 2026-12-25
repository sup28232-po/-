import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  ArrowRight,
  CheckCircle2,
  Eye,
  Scissors,
  Sparkles,
  X,
  XCircle,
} from 'lucide-react';
import { useApp } from '../../context/AppContext';
import type { SessionResult, VocabWord } from '../../types';
import {
  buildClozeOptions,
  createClozeSentence,
  type ClozeOption,
} from '../../utils/quizHelpers';
import { speakText } from '../../utils/speech';
import { HighlightedExample } from '../common/HighlightedExample';
import { SpeakButton } from '../common/SpeakButton';

interface SentenceClozeModeProps {
  words: VocabWord[];
  scopeLabel: string;
  isRetryRound?: boolean;
  onComplete: (result: SessionResult) => void;
  onExit: () => void;
}

export const SentenceClozeMode: React.FC<SentenceClozeModeProps> = ({
  words,
  scopeLabel,
  isRetryRound,
  onComplete,
  onExit,
}) => {
  const {
    data,
    allWords,
    recordAnswer,
    removeFromMistakes,
    pushToast,
    setIsImmersiveMode,
  } = useApp();

  const [index, setIndex] = useState(0);
  const [selectedId, setSelectedId] = useState<string | null>(null);
  const [showZhHint, setShowZhHint] = useState(false);
  const [correctCount, setCorrectCount] = useState(0);
  const [wrongIds, setWrongIds] = useState<string[]>([]);
  const [graduatedPrompt, setGraduatedPrompt] = useState(false);

  const startTimeRef = useRef<number>(Date.now());
  const graduatedCandidatesRef = useRef<Set<string>>(new Set());
  const weeklyCompletedRef = useRef<boolean>(false);

  useEffect(() => {
    setIsImmersiveMode(true);
    const prev = document.body.style.overflow;
    document.body.style.overflow = 'hidden';
    return () => {
      setIsImmersiveMode(false);
      document.body.style.overflow = prev;
    };
  }, [setIsImmersiveMode]);

  const currentWord = words[index];

  const clozeInfo = useMemo(() => {
    if (!currentWord) return { sentence: '', matchedForm: '', hasCloze: false };
    return createClozeSentence(currentWord.word, currentWord.example);
  }, [currentWord]);

  const options = useMemo<ClozeOption[]>(() => {
    if (!currentWord) return [];
    return buildClozeOptions(
      currentWord,
      allWords,
      clozeInfo.hasCloze ? clozeInfo.matchedForm : currentWord.word
    );
  }, [currentWord, allWords, clozeInfo]);

  const hasConfusableFromNote = useMemo(
    () => options.some((o) => o.fromNoteConfusable),
    [options]
  );

  useEffect(() => {
    setShowZhHint(false);
  }, [index, currentWord?.id]);

  const handleSelect = useCallback(
    (opt: ClozeOption) => {
      if (!currentWord || selectedId !== null) return;
      setSelectedId(opt.id);

      const isCorrect = opt.isTarget;
      const { graduatedCandidate, weeklyJustCompleted } = recordAnswer(
        currentWord.id,
        isCorrect,
        isCorrect ? 'easy' : 'forgot'
      );

      if (isCorrect) {
        setCorrectCount((c) => c + 1);
      } else {
        setWrongIds((prev) =>
          prev.includes(currentWord.id) ? prev : [...prev, currentWord.id]
        );
      }

      if (graduatedCandidate) {
        graduatedCandidatesRef.current.add(currentWord.id);
        setGraduatedPrompt(true);
      } else {
        setGraduatedPrompt(false);
      }
      if (weeklyJustCompleted) {
        weeklyCompletedRef.current = true;
      }

      if (data.settings.autoSpeak) {
        speakText(currentWord.word, data.settings.accent);
      }
    },
    [currentWord, selectedId, recordAnswer, data.settings.autoSpeak, data.settings.accent]
  );

  const handleNext = useCallback(() => {
    if (index + 1 < words.length) {
      setIndex((i) => i + 1);
      setSelectedId(null);
      setGraduatedPrompt(false);
    } else {
      onComplete({
        mode: 'sentence-cloze',
        scopeLabel,
        total: words.length,
        correct: correctCount,
        wrong: wrongIds.length,
        durationMs: Date.now() - startTimeRef.current,
        wrongWordIds: wrongIds,
        graduatedCandidateIds: Array.from(graduatedCandidatesRef.current),
        weeklyJustCompleted: weeklyCompletedRef.current,
        isRetryRound,
      });
    }
  }, [index, words.length, onComplete, scopeLabel, correctCount, wrongIds, isRetryRound]);

  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if (selectedId === null) {
        const num = Number(e.key);
        if (num >= 1 && num <= options.length) {
          e.preventDefault();
          handleSelect(options[num - 1]);
        }
      } else if (e.key === 'Enter' || e.key === 'ArrowRight' || e.code === 'Space') {
        e.preventDefault();
        handleNext();
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [selectedId, options, handleSelect, handleNext]);

  if (!currentWord) return null;

  const pct = Math.round(((index + 1) / words.length) * 100);
  const isAnswered = selectedId !== null;
  const isCorrectSelected = options.find((o) => o.id === selectedId)?.isTarget ?? false;

  return (
    <div className="mx-auto flex h-[100dvh] w-full max-w-2xl flex-col gap-3 overflow-hidden px-3.5 pt-[max(0.625rem,env(safe-area-inset-top))] pb-[max(0.875rem,env(safe-area-inset-bottom))] sm:gap-4 sm:px-6 sm:pt-4 sm:pb-5">
      {/* Compact Top Bar */}
      <div className="shrink-0">
        <div className="flex items-center justify-between gap-2">
          <div className="flex min-w-0 items-center gap-2">
            <button
              type="button"
              onClick={onExit}
              className="inline-flex h-8 shrink-0 items-center gap-1 rounded-lg border border-slate-200 bg-white px-2.5 text-xs font-semibold text-slate-600 transition hover:bg-slate-50 dark:border-slate-700 dark:bg-[#111E33] dark:text-slate-300"
            >
              <X className="h-4 w-4" />
              <span className="hidden sm:inline">離開</span>
            </button>
            <span className="truncate text-xs font-semibold text-slate-600 dark:text-slate-300">
              例句克漏字 · {scopeLabel}
            </span>
          </div>

          <span className="shrink-0 rounded-lg bg-slate-200/75 px-2.5 py-1 font-mono text-xs font-bold tabular-nums text-slate-700 dark:bg-slate-800 dark:text-slate-200">
            {index + 1} / {words.length}
          </span>
        </div>

        <div className="mt-2 h-1 w-full overflow-hidden rounded-full bg-slate-200/90 dark:bg-slate-800">
          <div
            className="h-full rounded-full bg-gradient-to-r from-sky-600 to-teal-500 transition-all duration-300"
            style={{ width: `${pct}%` }}
          />
        </div>
      </div>

      {/* Scrollable Quiz Body */}
      <div className="min-h-0 flex-1 overflow-y-auto overscroll-contain pr-0.5">
        <div className="rounded-3xl border border-slate-200/90 bg-white p-5 shadow-sm sm:p-7 dark:border-slate-800 dark:bg-[#111E33]">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <span className="rounded-full bg-sky-50 px-3 py-1 text-xs font-bold text-sky-700 dark:bg-sky-950/70 dark:text-sky-300">
              {currentWord.pos}
              {currentWord.level ? ` · 7000單 L${currentWord.level}` : ''}
            </span>
            {hasConfusableFromNote && (
              <span className="inline-flex items-center gap-1 rounded-full bg-amber-50 px-2.5 py-0.5 text-[11px] font-bold text-amber-700 dark:bg-amber-950/60 dark:text-amber-300">
                <Sparkles className="h-3 w-3" />
                含筆記易混淆字陷阱
              </span>
            )}
          </div>

          {/* Prompt */}
          <div className="mt-4 space-y-3">
            {clozeInfo.hasCloze ? (
              <>
                <p className="text-lg leading-relaxed font-bold text-slate-900 sm:text-xl dark:text-white">
                  {clozeInfo.sentence}
                </p>
                {currentWord.exampleZh && (
                  <div>
                    {showZhHint || isAnswered ? (
                      <p className="text-xs leading-relaxed text-slate-500 dark:text-slate-400">
                        {currentWord.exampleZh}
                      </p>
                    ) : (
                      <button
                        type="button"
                        onClick={() => setShowZhHint(true)}
                        className="inline-flex items-center gap-1.5 rounded-lg bg-slate-100 px-2.5 py-1 text-[11px] font-semibold text-slate-500 hover:text-sky-600 dark:bg-slate-800 dark:text-slate-400"
                      >
                        <Eye className="h-3 w-3" />
                        點擊顯示中文翻譯提示
                      </button>
                    )}
                  </div>
                )}
              </>
            ) : (
              <div className="rounded-2xl border border-slate-200/80 bg-slate-50/70 p-4 dark:border-slate-800 dark:bg-[#0B1526]/60">
                <p className="text-xs font-semibold text-slate-400">
                  此單字無例句，請依中文語意選出正確單字填入：
                </p>
                <p className="mt-1.5 text-lg font-extrabold text-slate-900 dark:text-white">
                  ______ （{currentWord.pos} {currentWord.meaning}）
                </p>
              </div>
            )}
          </div>

          {/* 4 Options */}
          <div className="mt-5 grid gap-2.5 sm:grid-cols-2">
            {options.map((opt, idx) => {
              const isPicked = selectedId === opt.id;
              let btnStyle =
                'border-slate-200 bg-white text-slate-800 hover:border-sky-400 hover:bg-sky-50/40 dark:border-slate-700 dark:bg-slate-800/60 dark:text-slate-100 dark:hover:border-sky-500';
              if (isAnswered) {
                if (opt.isTarget) {
                  btnStyle =
                    'border-emerald-500 bg-emerald-50 text-emerald-900 dark:border-emerald-600 dark:bg-emerald-950/60 dark:text-emerald-100';
                } else if (isPicked) {
                  btnStyle =
                    'border-rose-500 bg-rose-50 text-rose-900 dark:border-rose-600 dark:bg-rose-950/60 dark:text-rose-100';
                } else {
                  btnStyle =
                    'border-slate-200/70 bg-slate-50/60 text-slate-400 opacity-70 dark:border-slate-800 dark:bg-slate-900 dark:text-slate-500';
                }
              }

              return (
                <button
                  key={opt.id}
                  type="button"
                  disabled={isAnswered}
                  onClick={() => handleSelect(opt)}
                  className={`flex items-center justify-between gap-2.5 rounded-2xl border px-4 py-3.5 text-left transition ${btnStyle}`}
                >
                  <div className="flex min-w-0 items-center gap-3">
                    <span className="flex h-7 w-7 shrink-0 items-center justify-center rounded-lg bg-slate-100 text-xs font-bold text-slate-600 dark:bg-slate-800 dark:text-slate-300">
                      {idx + 1}
                    </span>
                    <div className="min-w-0">
                      <p className="truncate text-sm font-bold sm:text-base">{opt.label}</p>
                      {isAnswered && opt.meaning && (
                        <p className="truncate text-[11px] opacity-80">{opt.meaning}</p>
                      )}
                    </div>
                  </div>
                  {isAnswered && opt.isTarget && (
                    <CheckCircle2 className="h-5 w-5 shrink-0 text-emerald-600 dark:text-emerald-400" />
                  )}
                  {isAnswered && isPicked && !opt.isTarget && (
                    <XCircle className="h-5 w-5 shrink-0 text-rose-600 dark:text-rose-400" />
                  )}
                </button>
              );
            })}
          </div>

          {/* Feedback */}
          {isAnswered && (
            <div className="mt-5 space-y-3 border-t border-slate-200 pt-4 dark:border-slate-800">
              <div className="flex flex-wrap items-center justify-between gap-2">
                {isCorrectSelected ? (
                  <span className="inline-flex items-center gap-1.5 text-sm font-bold text-emerald-600 dark:text-emerald-400">
                    <CheckCircle2 className="h-4 w-4" /> 答對了！
                  </span>
                ) : (
                  <span className="inline-flex items-center gap-1.5 text-sm font-bold text-rose-600 dark:text-rose-400">
                    <XCircle className="h-4 w-4" /> 答錯了，已自動收錄進錯題本
                  </span>
                )}
                <SpeakButton text={currentWord.word} label="聽發音" />
              </div>

              <div className="rounded-2xl bg-slate-50 p-3.5 text-xs dark:bg-slate-950/60">
                <p className="text-sm font-bold text-slate-900 dark:text-white">
                  {currentWord.word}{' '}
                  <span className="font-normal text-sky-600 dark:text-sky-400">
                    {currentWord.pos}
                  </span>{' '}
                  — {currentWord.meaning}
                </p>
                {currentWord.example && (
                  <p className="mt-2 leading-relaxed text-slate-700 dark:text-slate-300">
                    <HighlightedExample word={currentWord.word} example={currentWord.example} />
                  </p>
                )}
                {currentWord.note && (
                  <p className="mt-2 text-cyan-700 dark:text-cyan-300">
                    考點筆記：{currentWord.note}
                  </p>
                )}
              </div>

              {graduatedPrompt && data.mistakes[currentWord.id] && (
                <div className="flex items-center justify-between gap-2 rounded-xl border border-emerald-200 bg-emerald-50 px-3 py-2 text-xs text-emerald-900 dark:border-emerald-800 dark:bg-emerald-950/40 dark:text-emerald-200">
                  <span className="flex items-center gap-1.5 font-medium">
                    <Scissors className="h-3.5 w-3.5" />
                    連續答對 2 次，可移出錯題本！
                  </span>
                  <button
                    type="button"
                    onClick={() => {
                      removeFromMistakes(currentWord.id);
                      pushToast(`已將「${currentWord.word}」移出錯題本！`, 'success');
                      setGraduatedPrompt(false);
                    }}
                    className="rounded-lg bg-emerald-600 px-2.5 py-1 font-semibold text-white hover:bg-emerald-700"
                  >
                    移出錯題本
                  </button>
                </div>
              )}
            </div>
          )}
        </div>
      </div>

      {/* Bottom Next Button when answered */}
      {isAnswered && (
        <div className="shrink-0">
          <button
            type="button"
            onClick={handleNext}
            className="inline-flex w-full items-center justify-center gap-2 rounded-2xl bg-sky-600 py-3.5 text-sm font-bold text-white shadow-sm transition hover:bg-sky-700"
          >
            {index + 1 === words.length ? '查看本輪結算' : '下一題'}
            <ArrowRight className="h-4 w-4" />
          </button>
        </div>
      )}
    </div>
  );
};
