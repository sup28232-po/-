import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  ArrowRight,
  CheckCircle2,
  Lightbulb,
  Scissors,
  X,
  XCircle,
} from 'lucide-react';
import { useApp } from '../../context/AppContext';
import type { SessionResult, VocabWord } from '../../types';
import {
  buildClozeOptions,
  compareSpelling,
  extractCollocationCloze,
  type ClozeOption,
} from '../../utils/quizHelpers';
import { speakText } from '../../utils/speech';
import { HighlightedExample } from '../common/HighlightedExample';
import { SpeakButton } from '../common/SpeakButton';

interface CollocationModeProps {
  words: VocabWord[];
  scopeLabel: string;
  isRetryRound?: boolean;
  onComplete: (result: SessionResult) => void;
  onExit: () => void;
}

export const CollocationMode: React.FC<CollocationModeProps> = ({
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

  const [answerStyle, setAnswerStyle] = useState<'choice' | 'typing'>('choice');
  const [index, setIndex] = useState(0);
  const [selectedId, setSelectedId] = useState<string | null>(null);
  const [typedInput, setTypedInput] = useState('');
  const [showHint, setShowHint] = useState(false);
  const [typedResult, setTypedResult] = useState<boolean | null>(null);
  const [correctCount, setCorrectCount] = useState(0);
  const [wrongIds, setWrongIds] = useState<string[]>([]);
  const [graduatedPrompt, setGraduatedPrompt] = useState(false);

  const inputRef = useRef<HTMLInputElement | null>(null);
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

  const collocation = useMemo(() => {
    if (!currentWord) return null;
    return extractCollocationCloze(currentWord);
  }, [currentWord]);

  const options = useMemo<ClozeOption[]>(() => {
    if (!currentWord || !collocation) return [];
    return buildClozeOptions(currentWord, allWords, collocation.matchedForm);
  }, [currentWord, allWords, collocation]);

  const isAnswered = answerStyle === 'choice' ? selectedId !== null : typedResult !== null;

  useEffect(() => {
    if (answerStyle === 'typing' && !isAnswered) {
      inputRef.current?.focus();
    }
  }, [index, answerStyle, isAnswered]);

  const commitOutcome = useCallback(
    (isCorrect: boolean) => {
      if (!currentWord) return;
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
    [currentWord, recordAnswer, data.settings.autoSpeak, data.settings.accent]
  );

  const handleSelectOption = useCallback(
    (opt: ClozeOption) => {
      if (!currentWord || selectedId !== null) return;
      setSelectedId(opt.id);
      commitOutcome(opt.isTarget);
    },
    [currentWord, selectedId, commitOutcome]
  );

  const handleTypingSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!currentWord || !collocation || typedResult !== null) return;
    const candidates = [
      collocation.matchedForm,
      currentWord.word,
      currentWord.word.split('/')[0].replace(/\([^)]*\)/g, '').trim(),
    ];
    const ok = candidates.some((cand) => cand && compareSpelling(typedInput, cand).isCorrect);
    setTypedResult(ok);
    commitOutcome(ok);
  };

  const handleNext = useCallback(() => {
    if (index + 1 < words.length) {
      setIndex((i) => i + 1);
      setSelectedId(null);
      setTypedInput('');
      setTypedResult(null);
      setShowHint(false);
      setGraduatedPrompt(false);
    } else {
      onComplete({
        mode: 'collocation',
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
      if (answerStyle === 'choice' && !isAnswered) {
        const num = Number(e.key);
        if (num >= 1 && num <= options.length) {
          e.preventDefault();
          handleSelectOption(options[num - 1]);
        }
      } else if (isAnswered && (e.key === 'Enter' || e.key === 'ArrowRight')) {
        e.preventDefault();
        handleNext();
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [answerStyle, isAnswered, options, handleSelectOption, handleNext]);

  if (!currentWord || !collocation) return null;

  const pct = Math.round(((index + 1) / words.length) * 100);
  const isCorrectFinal =
    answerStyle === 'choice'
      ? options.find((o) => o.id === selectedId)?.isTarget ?? false
      : Boolean(typedResult);

  const hintText = `${collocation.matchedForm.slice(0, 1)}${'_'.repeat(
    Math.max(1, collocation.matchedForm.length - 1)
  )} (${collocation.matchedForm.length} 字)`;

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
              搭配詞填空 · {scopeLabel}
            </span>
          </div>

          <div className="flex shrink-0 items-center gap-1.5">
            <div className="inline-flex h-8 items-center rounded-lg border border-slate-200 bg-white p-0.5 text-[11px] dark:border-slate-700 dark:bg-[#111E33]">
              <button
                type="button"
                onClick={() => {
                  if (!isAnswered) setAnswerStyle('choice');
                }}
                className={`rounded-md px-2 py-1 font-bold leading-none transition ${
                  answerStyle === 'choice'
                    ? 'bg-sky-600 text-white'
                    : 'text-slate-500 dark:text-slate-400'
                }`}
              >
                4選1
              </button>
              <button
                type="button"
                onClick={() => {
                  if (!isAnswered) setAnswerStyle('typing');
                }}
                className={`rounded-md px-2 py-1 font-bold leading-none transition ${
                  answerStyle === 'typing'
                    ? 'bg-sky-600 text-white'
                    : 'text-slate-500 dark:text-slate-400'
                }`}
              >
                打字
              </button>
            </div>
            <span className="rounded-lg bg-slate-200/75 px-2 py-1 font-mono text-xs font-bold tabular-nums text-slate-700 dark:bg-slate-800 dark:text-slate-200">
              {index + 1}/{words.length}
            </span>
          </div>
        </div>

        <div className="mt-2 h-1 w-full overflow-hidden rounded-full bg-slate-200/90 dark:bg-slate-800">
          <div
            className="h-full rounded-full bg-gradient-to-r from-sky-600 to-teal-500 transition-all duration-300"
            style={{ width: `${pct}%` }}
          />
        </div>
      </div>

      {/* Main Card */}
      <div className="min-h-0 flex-1 overflow-y-auto overscroll-contain pr-0.5">
        <div className="rounded-3xl border border-slate-200/90 bg-white p-5 shadow-sm sm:p-7 dark:border-slate-800 dark:bg-[#111E33]">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <span className="rounded-full bg-teal-50 px-3 py-1 text-xs font-bold text-teal-700 dark:bg-teal-950/70 dark:text-teal-300">
              {collocation.sourceLabel}
            </span>
            <span className="rounded-md bg-slate-100 px-2 py-0.5 text-xs font-semibold text-slate-600 dark:bg-slate-800 dark:text-slate-300">
              {currentWord.pos}
            </span>
          </div>

          <div className="mt-5 text-center">
            <p className="text-2xl font-extrabold tracking-tight text-slate-900 sm:text-3xl dark:text-white">
              {collocation.phraseWithBlank}
            </p>
            <p className="mt-2 text-sm font-semibold text-sky-700 dark:text-sky-300">
              中文語意：{currentWord.meaning}
            </p>
          </div>

          {answerStyle === 'choice' ? (
            <div className="mt-6 grid gap-2.5 sm:grid-cols-2">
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
                    onClick={() => handleSelectOption(opt)}
                    className={`flex items-center justify-between gap-2.5 rounded-2xl border px-4 py-3.5 text-left transition ${btnStyle}`}
                  >
                    <div className="flex min-w-0 items-center gap-3">
                      <span className="flex h-7 w-7 shrink-0 items-center justify-center rounded-lg bg-slate-100 text-xs font-bold text-slate-600 dark:bg-slate-800 dark:text-slate-300">
                        {idx + 1}
                      </span>
                      <span className="truncate text-sm font-bold sm:text-base">{opt.label}</span>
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
          ) : (
            <form onSubmit={handleTypingSubmit} className="mt-6 space-y-3">
              {!isAnswered && (
                <div className="flex justify-center">
                  <button
                    type="button"
                    onClick={() => setShowHint(true)}
                    className="inline-flex items-center gap-1.5 rounded-xl border border-cyan-200 bg-cyan-50 px-3 py-1.5 text-xs font-semibold text-cyan-800 dark:border-cyan-800/70 dark:bg-cyan-950/40 dark:text-cyan-200"
                  >
                    <Lightbulb className="h-3.5 w-3.5" />
                    {showHint ? `首字母提示：${hintText}` : '顯示首字母提示'}
                  </button>
                </div>
              )}
              <div className="flex flex-col gap-2.5 sm:flex-row">
                <input
                  ref={inputRef}
                  type="text"
                  value={typedInput}
                  disabled={isAnswered}
                  onChange={(e) => setTypedInput(e.target.value)}
                  autoComplete="off"
                  autoCapitalize="none"
                  spellCheck={false}
                  placeholder="輸入搭配空格的單字..."
                  className="flex-1 rounded-2xl border border-slate-300 bg-slate-50 px-4 py-3 text-center font-mono text-base font-bold text-slate-900 outline-none focus:border-sky-500 focus:bg-white dark:border-slate-700 dark:bg-[#0B1526] dark:text-white"
                />
                {!isAnswered && (
                  <button
                    type="submit"
                    disabled={!typedInput.trim()}
                    className="rounded-2xl bg-sky-600 px-6 py-3 text-sm font-bold text-white transition hover:bg-sky-700 disabled:opacity-50"
                  >
                    確認送出
                  </button>
                )}
              </div>
            </form>
          )}

          {/* Feedback */}
          {isAnswered && (
            <div className="mt-5 space-y-3 border-t border-slate-200 pt-4 dark:border-slate-800">
              <div className="flex flex-wrap items-center justify-between gap-2">
                {isCorrectFinal ? (
                  <span className="inline-flex items-center gap-1.5 text-sm font-bold text-emerald-600 dark:text-emerald-400">
                    <CheckCircle2 className="h-4 w-4" /> 正確！完整搭配：{collocation.fullPhrase}
                  </span>
                ) : (
                  <span className="inline-flex items-center gap-1.5 text-sm font-bold text-rose-600 dark:text-rose-400">
                    <XCircle className="h-4 w-4" /> 正解：{collocation.matchedForm}（已收入錯題本）
                  </span>
                )}
                <SpeakButton text={collocation.fullPhrase} label="朗讀片語" />
              </div>

              <div className="rounded-2xl bg-slate-50 p-3.5 text-xs dark:bg-slate-950/60">
                {currentWord.example && (
                  <p className="leading-relaxed text-slate-700 dark:text-slate-300">
                    <HighlightedExample word={currentWord.word} example={currentWord.example} />
                  </p>
                )}
                {currentWord.exampleZh && (
                  <p className="mt-1 text-slate-500 dark:text-slate-400">{currentWord.exampleZh}</p>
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
