import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  ArrowRight,
  CheckCircle2,
  Eye,
  Scissors,
  X,
  XCircle,
} from 'lucide-react';
import { useApp } from '../../context/AppContext';
import type { SessionResult, VocabWord } from '../../types';
import { buildMultipleChoiceOptions } from '../../utils/quizHelpers';
import { speakText } from '../../utils/speech';
import { HighlightedExample } from '../common/HighlightedExample';
import { SpeakButton } from '../common/SpeakButton';

interface MultipleChoiceModeProps {
  words: VocabWord[];
  scopeLabel: string;
  isRetryRound?: boolean;
  onComplete: (result: SessionResult) => void;
  onExit: () => void;
}

export const MultipleChoiceMode: React.FC<MultipleChoiceModeProps> = ({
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

  const [direction, setDirection] = useState<'en-to-zh' | 'zh-to-en'>('en-to-zh');
  const [index, setIndex] = useState(0);
  const [selectedId, setSelectedId] = useState<string | null>(null);
  const [showExampleZh, setShowExampleZh] = useState(false);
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

  const options = useMemo(() => {
    if (!currentWord) return [];
    return buildMultipleChoiceOptions(currentWord, allWords);
  }, [currentWord, allWords]);

  useEffect(() => {
    setShowExampleZh(false);
  }, [index, currentWord?.id]);

  useEffect(() => {
    if (currentWord && direction === 'en-to-zh' && data.settings.autoSpeak) {
      speakText(currentWord.word, data.settings.accent);
    }
  }, [currentWord, direction, data.settings.autoSpeak, data.settings.accent]);

  const handleSelect = useCallback(
    (optionWord: VocabWord) => {
      if (!currentWord || selectedId !== null) return;
      setSelectedId(optionWord.id);

      const isCorrect = optionWord.id === currentWord.id;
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
        mode: 'multiple-choice',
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
  const isCorrectSelected = selectedId === currentWord.id;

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
              {scopeLabel}
            </span>
          </div>

          <div className="flex shrink-0 items-center gap-1.5">
            <div className="inline-flex h-8 items-center rounded-lg border border-slate-200 bg-white p-0.5 text-[11px] dark:border-slate-700 dark:bg-[#111E33]">
              <button
                type="button"
                onClick={() => setDirection('en-to-zh')}
                className={`rounded-md px-2 py-1 font-bold leading-none transition ${
                  direction === 'en-to-zh'
                    ? 'bg-sky-600 text-white'
                    : 'text-slate-500 dark:text-slate-400'
                }`}
              >
                英→中
              </button>
              <button
                type="button"
                onClick={() => setDirection('zh-to-en')}
                className={`rounded-md px-2 py-1 font-bold leading-none transition ${
                  direction === 'zh-to-en'
                    ? 'bg-sky-600 text-white'
                    : 'text-slate-500 dark:text-slate-400'
                }`}
              >
                中→英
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

      {/* Scrollable Quiz Card */}
      <div className="min-h-0 flex-1 overflow-y-auto overscroll-contain pr-0.5">
        <div className="rounded-3xl border border-slate-200/90 bg-white p-5 shadow-sm sm:p-7 dark:border-slate-800 dark:bg-[#111E33]">
          <div className="text-center">
            <p className="text-xs font-semibold tracking-wide text-slate-400 uppercase">
              {direction === 'en-to-zh' ? '請選出最符合的中文釋義' : '請選出對應的英文單字'}
            </p>

            {direction === 'en-to-zh' ? (
              <div className="mt-3 flex flex-col items-center">
                <h2 className="break-words text-3xl font-extrabold tracking-tight text-slate-900 sm:text-4xl dark:text-white">
                  {currentWord.word}
                </h2>
                <div className="mt-2 flex items-center gap-2">
                  {currentWord.phonetic && (
                    <span className="font-mono text-sm text-slate-400">{currentWord.phonetic}</span>
                  )}
                  <span className="rounded-md bg-slate-100 px-2 py-0.5 text-xs font-medium text-slate-600 dark:bg-slate-800 dark:text-slate-300">
                    {currentWord.pos}
                  </span>
                  <SpeakButton text={currentWord.word} />
                </div>
              </div>
            ) : (
              <div className="mt-3">
                <span className="rounded-md bg-sky-50 px-2 py-0.5 text-xs font-semibold text-sky-700 dark:bg-sky-950 dark:text-sky-300">
                  {currentWord.pos}
                </span>
                <h2 className="mt-2 text-2xl font-extrabold text-slate-900 sm:text-3xl dark:text-white">
                  {currentWord.meaning}
                </h2>
              </div>
            )}
          </div>

          <div className="mt-6 grid gap-2.5">
            {options.map((opt, idx) => {
              const isTarget = opt.id === currentWord.id;
              const isPicked = selectedId === opt.id;

              let btnStyle =
                'border-slate-200 bg-white text-slate-800 hover:border-sky-400 hover:bg-sky-50/40 dark:border-slate-700 dark:bg-slate-800/60 dark:text-slate-100 dark:hover:border-sky-500';

              if (isAnswered) {
                if (isTarget) {
                  btnStyle =
                    'border-emerald-500 bg-emerald-50 text-emerald-900 dark:border-emerald-600 dark:bg-emerald-950/60 dark:text-emerald-100';
                } else if (isPicked && !isTarget) {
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
                  className={`flex items-center justify-between gap-3 rounded-2xl border px-4 py-3.5 text-left transition ${btnStyle}`}
                >
                  <div className="flex items-center gap-3">
                    <span className="flex h-7 w-7 shrink-0 items-center justify-center rounded-lg bg-slate-100 text-xs font-bold text-slate-600 dark:bg-slate-800 dark:text-slate-300">
                      {idx + 1}
                    </span>
                    <span className="text-sm font-semibold sm:text-base">
                      {direction === 'en-to-zh' ? opt.meaning : opt.word}
                    </span>
                  </div>
                  {isAnswered && isTarget && (
                    <CheckCircle2 className="h-5 w-5 shrink-0 text-emerald-600 dark:text-emerald-400" />
                  )}
                  {isAnswered && isPicked && !isTarget && (
                    <XCircle className="h-5 w-5 shrink-0 text-rose-600 dark:text-rose-400" />
                  )}
                </button>
              );
            })}
          </div>

          {isAnswered && (
            <div className="mt-5 space-y-3 border-t border-slate-200 pt-4 dark:border-slate-800">
              <div className="flex flex-wrap items-center justify-between gap-2">
                {isCorrectSelected ? (
                  <span className="inline-flex items-center gap-1.5 text-sm font-bold text-emerald-600 dark:text-emerald-400">
                    <CheckCircle2 className="h-4 w-4" /> 答對了！
                  </span>
                ) : (
                  <span className="inline-flex items-center gap-1.5 text-sm font-bold text-rose-600 dark:text-rose-400">
                    <XCircle className="h-4 w-4" /> 答錯了，已自動加入錯題本
                  </span>
                )}
                <SpeakButton text={currentWord.word} label="發音" />
              </div>

              <div className="rounded-2xl bg-slate-50 p-3.5 text-sm dark:bg-slate-950/60">
                <p className="font-bold text-slate-900 dark:text-white">
                  {currentWord.word}{' '}
                  <span className="font-mono text-xs font-normal text-slate-400">
                    {currentWord.phonetic}
                  </span>{' '}
                  <span className="text-xs font-medium text-sky-600 dark:text-sky-400">
                    {currentWord.pos}
                  </span>
                </p>
                <p className="mt-1 text-slate-700 dark:text-slate-300">{currentWord.meaning}</p>
                {currentWord.example && (
                  <div className="mt-2.5 border-t border-slate-200/80 pt-2.5 text-xs dark:border-slate-800">
                    <p className="leading-relaxed text-slate-700 dark:text-slate-300">
                      <HighlightedExample word={currentWord.word} example={currentWord.example} />
                    </p>
                    {currentWord.exampleZh && (
                      <div className="mt-1.5">
                        {showExampleZh ? (
                          <p className="text-slate-500 dark:text-slate-400">
                            {currentWord.exampleZh}
                          </p>
                        ) : (
                          <button
                            type="button"
                            onClick={() => setShowExampleZh(true)}
                            className="inline-flex items-center gap-1 rounded-lg bg-white px-2 py-0.5 text-[11px] font-semibold text-slate-500 hover:text-sky-600 dark:bg-slate-800 dark:text-slate-400"
                          >
                            <Eye className="h-3 w-3" />
                            點擊顯示中文翻譯
                          </button>
                        )}
                      </div>
                    )}
                  </div>
                )}
                {currentWord.note && (
                  <p className="mt-2 text-xs text-cyan-700 dark:text-cyan-300">
                    筆記：{currentWord.note}
                  </p>
                )}
              </div>

              {graduatedPrompt && data.mistakes[currentWord.id] && (
                <div className="flex items-center justify-between gap-2 rounded-xl border border-emerald-200 bg-emerald-50 px-3.5 py-2 text-xs text-emerald-900 dark:border-emerald-800 dark:bg-emerald-950/40 dark:text-emerald-200">
                  <span className="flex items-center gap-1.5 font-medium">
                    <Scissors className="h-3.5 w-3.5" />
                    此字已連續答對 2 次，可移出錯題本！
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
            {index + 1 === words.length ? '查看測驗結算' : '下一題'}
            <ArrowRight className="h-4 w-4" />
          </button>
        </div>
      )}
    </div>
  );
};
