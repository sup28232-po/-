import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  ArrowLeft,
  ArrowRight,
  CheckCircle2,
  Lightbulb,
  Scissors,
  Volume2,
  XCircle,
} from 'lucide-react';
import { useApp } from '../../context/AppContext';
import type { SessionResult, VocabWord } from '../../types';
import { compareSpelling, createClozeSentence } from '../../utils/quizHelpers';
import { speakText } from '../../utils/speech';

interface TypingClozeModeProps {
  words: VocabWord[];
  scopeLabel: string;
  onComplete: (result: SessionResult) => void;
  onExit: () => void;
}

export const TypingClozeMode: React.FC<TypingClozeModeProps> = ({
  words,
  scopeLabel,
  onComplete,
  onExit,
}) => {
  const { data, recordAnswer, removeFromMistakes, pushToast } = useApp();

  const [subMode, setSubMode] = useState<'meaning' | 'cloze'>('meaning');
  const [index, setIndex] = useState(0);
  const [input, setInput] = useState('');
  const [showHint, setShowHint] = useState(false);
  const [submitted, setSubmitted] = useState<{
    isCorrect: boolean;
    expected: string;
    userDiff: ReturnType<typeof compareSpelling>['userDiff'];
    expectedDiff: ReturnType<typeof compareSpelling>['expectedDiff'];
  } | null>(null);
  const [correctCount, setCorrectCount] = useState(0);
  const [wrongIds, setWrongIds] = useState<string[]>([]);
  const [graduatedPrompt, setGraduatedPrompt] = useState(false);

  const inputRef = useRef<HTMLInputElement | null>(null);
  const startTimeRef = useRef<number>(Date.now());
  const graduatedCandidatesRef = useRef<Set<string>>(new Set());
  const weeklyCompletedRef = useRef<boolean>(false);

  const currentWord = words[index];

  const clozeInfo = useMemo(() => {
    if (!currentWord) return { sentence: '', matchedForm: '', hasCloze: false };
    return createClozeSentence(currentWord.word, currentWord.example);
  }, [currentWord]);

  const expectedAnswer = useMemo(() => {
    if (!currentWord) return '';
    if (subMode === 'cloze' && clozeInfo.hasCloze) {
      return clozeInfo.matchedForm;
    }
    return currentWord.word;
  }, [currentWord, subMode, clozeInfo]);

  useEffect(() => {
    if (!submitted) {
      inputRef.current?.focus();
    }
  }, [index, submitted, subMode]);

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!currentWord || submitted) return;

    // Allow exact form, primary stem before "/", or base/expanded form for entries like "acknowledge(ment)"
    const candidateAnswers = new Set<string>([
      expectedAnswer,
      currentWord.word,
      currentWord.word.replace(/\([^)]*\)/g, '').trim(),
      currentWord.word.replace(/[()]/g, '').trim(),
      ...currentWord.word.split('/').map((part) => part.replace(/\([^)]*\)/g, '').trim()),
    ]);

    let matchedComparison: ReturnType<typeof compareSpelling> | null = null;
    for (const cand of candidateAnswers) {
      if (!cand) continue;
      const cmp = compareSpelling(input, cand);
      if (cmp.isCorrect) {
        matchedComparison = cmp;
        break;
      }
    }
    const fallbackComparison = compareSpelling(
      input,
      expectedAnswer.split('/')[0].replace(/\([^)]*\)/g, '').trim() || expectedAnswer
    );
    const isCorrect = Boolean(matchedComparison);
    const chosenComparison = matchedComparison ?? fallbackComparison;

    const { graduatedCandidate, weeklyJustCompleted } = recordAnswer(currentWord.id, isCorrect);

    setSubmitted({
      isCorrect,
      expected: expectedAnswer,
      userDiff: chosenComparison.userDiff,
      expectedDiff: chosenComparison.expectedDiff,
    });

    if (isCorrect) {
      setCorrectCount((c) => c + 1);
    } else {
      setWrongIds((prev) => (prev.includes(currentWord.id) ? prev : [...prev, currentWord.id]));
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
  };

  const handleNext = useCallback(() => {
    if (index + 1 < words.length) {
      setIndex((i) => i + 1);
      setInput('');
      setShowHint(false);
      setSubmitted(null);
      setGraduatedPrompt(false);
    } else {
      onComplete({
        mode: 'typing',
        scopeLabel,
        total: words.length,
        correct: correctCount,
        wrong: wrongIds.length,
        durationMs: Date.now() - startTimeRef.current,
        wrongWordIds: wrongIds,
        graduatedCandidateIds: Array.from(graduatedCandidatesRef.current),
        weeklyJustCompleted: weeklyCompletedRef.current,
      });
    }
  }, [index, words.length, onComplete, scopeLabel, correctCount, wrongIds]);

  useEffect(() => {
    if (!submitted) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Enter') {
        e.preventDefault();
        handleNext();
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [submitted, handleNext]);

  if (!currentWord) return null;

  const pct = Math.round(((index + 1) / words.length) * 100);
  const firstLetterHint = `${expectedAnswer.slice(0, 1)}${'_'.repeat(Math.max(1, expectedAnswer.length - 1))} (${expectedAnswer.length} 字母)`;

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
          離開測驗
        </button>

        {/* Sub-mode Switcher */}
        <div className="inline-flex rounded-xl border border-slate-200 bg-slate-100/80 p-0.5 text-xs dark:border-slate-700 dark:bg-slate-800">
          <button
            type="button"
            onClick={() => setSubMode('meaning')}
            className={`rounded-lg px-2.5 py-1 font-semibold transition ${
              subMode === 'meaning'
                ? 'bg-white text-sky-700 shadow-xs dark:bg-slate-700 dark:text-sky-300'
                : 'text-slate-500 dark:text-slate-400'
            }`}
          >
            看中文拼寫單字
          </button>
          <button
            type="button"
            onClick={() => setSubMode('cloze')}
            className={`rounded-lg px-2.5 py-1 font-semibold transition ${
              subMode === 'cloze'
                ? 'bg-white text-sky-700 shadow-xs dark:bg-slate-700 dark:text-sky-300'
                : 'text-slate-500 dark:text-slate-400'
            }`}
          >
            例句克漏字填空
          </button>
        </div>
      </div>

      {/* Progress */}
      <div className="space-y-1.5">
        <div className="flex items-center justify-between text-xs font-semibold text-slate-500 dark:text-slate-400">
          <span className="truncate">{scopeLabel}</span>
          <span>
            第 {index + 1} / {words.length} 題
          </span>
        </div>
        <div className="h-2 w-full overflow-hidden rounded-full bg-slate-200 dark:bg-slate-800">
          <div
            className="h-full rounded-full bg-gradient-to-r from-sky-600 to-teal-500 transition-all duration-300"
            style={{ width: `${pct}%` }}
          />
        </div>
      </div>

      {/* Main Prompt Card */}
      <div className="rounded-3xl border border-slate-200/90 bg-white p-6 shadow-sm sm:p-8 dark:border-slate-800 dark:bg-[#111E33]">
        <div className="space-y-3 text-center">
          <span className="inline-block rounded-full bg-sky-50 px-3 py-1 text-xs font-semibold text-sky-700 dark:bg-sky-950/70 dark:text-sky-300">
            {currentWord.pos}
            {currentWord.level ? ` · 7000單 L${currentWord.level}` : ''}
          </span>

          {subMode === 'cloze' && clozeInfo.hasCloze ? (
            <div className="space-y-2 pt-1">
              <p className="text-lg font-semibold leading-relaxed text-slate-900 sm:text-xl dark:text-white">
                {clozeInfo.sentence}
              </p>
              {currentWord.exampleZh && (
                <p className="text-sm text-slate-500 dark:text-slate-400">
                  {currentWord.exampleZh}
                </p>
              )}
              <p className="text-xs font-medium text-sky-600 dark:text-sky-400">
                釋義提示：{currentWord.meaning}
              </p>
            </div>
          ) : (
            <div className="space-y-1.5 pt-1">
              <h2 className="text-2xl font-extrabold text-slate-900 sm:text-3xl dark:text-white">
                {currentWord.meaning}
              </h2>
              {subMode === 'cloze' && !clozeInfo.hasCloze && (
                <p className="text-xs text-slate-400">
                  （此單字無可挖空例句，自動切換為中文釋義拼寫題）
                </p>
              )}
            </div>
          )}

          {/* Hint Buttons */}
          {!submitted && (
            <div className="flex flex-wrap items-center justify-center gap-2 pt-2">
              <button
                type="button"
                onClick={() => setShowHint(true)}
                className="inline-flex items-center gap-1.5 rounded-xl border border-cyan-200 bg-cyan-50 px-3 py-1.5 text-xs font-semibold text-cyan-800 transition hover:bg-cyan-100 dark:border-cyan-800/70 dark:bg-cyan-950/40 dark:text-cyan-200"
              >
                <Lightbulb className="h-3.5 w-3.5" />
                {showHint ? `首字母提示：${firstLetterHint}` : '顯示首字母提示'}
              </button>
              <button
                type="button"
                onClick={() => speakText(currentWord.word, data.settings.accent)}
                className="inline-flex items-center gap-1.5 rounded-xl border border-slate-200 bg-slate-50 px-3 py-1.5 text-xs font-semibold text-slate-700 transition hover:bg-slate-100 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-200"
              >
                <Volume2 className="h-3.5 w-3.5 text-sky-500" />
                語音朗讀提示
              </button>
            </div>
          )}
        </div>

        {/* Input Form */}
        <form onSubmit={handleSubmit} className="mt-6 space-y-4">
          <div className="flex flex-col gap-2.5 sm:flex-row">
            <input
              ref={inputRef}
              type="text"
              value={input}
              disabled={Boolean(submitted)}
              onChange={(e) => setInput(e.target.value)}
              autoComplete="off"
              autoCapitalize="none"
              spellCheck={false}
              placeholder="請輸入英文單字拼法..."
              className="flex-1 rounded-2xl border border-slate-300 bg-slate-50 px-4 py-3.5 text-center font-mono text-lg font-bold tracking-wide text-slate-900 outline-none transition focus:border-sky-500 focus:bg-white disabled:opacity-70 dark:border-slate-700 dark:bg-[#0B1526] dark:text-white dark:focus:border-sky-400"
            />
            {!submitted && (
              <button
                type="submit"
                disabled={!input.trim()}
                className="rounded-2xl bg-sky-600 px-6 py-3.5 text-sm font-bold text-white shadow-xs transition hover:bg-sky-700 disabled:cursor-not-allowed disabled:opacity-50"
              >
                送出比對
              </button>
            )}
          </div>
        </form>

        {/* Character Diff Feedback */}
        {submitted && (
          <div className="mt-6 space-y-4 border-t border-slate-200 pt-5 dark:border-slate-800">
            {submitted.isCorrect ? (
              <div className="flex items-center justify-between rounded-2xl border border-emerald-200 bg-emerald-50 px-4 py-3 text-emerald-800 dark:border-emerald-800/70 dark:bg-emerald-950/40 dark:text-emerald-200">
                <span className="flex items-center gap-2 text-sm font-bold">
                  <CheckCircle2 className="h-5 w-5 text-emerald-600 dark:text-emerald-400" />
                  拼寫完全正確！{currentWord.word}
                </span>
                <button
                  type="button"
                  onClick={() => speakText(currentWord.word, data.settings.accent)}
                  className="rounded-lg bg-white/80 px-2.5 py-1 text-xs font-semibold text-emerald-700 dark:bg-slate-900 dark:text-emerald-300"
                >
                  發音
                </button>
              </div>
            ) : (
              <div className="space-y-3 rounded-2xl border border-rose-200 bg-rose-50/70 p-4 dark:border-rose-900/60 dark:bg-rose-950/30">
                <div className="flex items-center justify-between">
                  <span className="flex items-center gap-1.5 text-sm font-bold text-rose-700 dark:text-rose-300">
                    <XCircle className="h-4 w-4" />
                    拼字有誤，已自動收錄至錯題本
                  </span>
                  <button
                    type="button"
                    onClick={() => speakText(currentWord.word, data.settings.accent)}
                    className="rounded-lg bg-white px-2.5 py-1 text-xs font-semibold text-slate-700 dark:bg-slate-900 dark:text-slate-200"
                  >
                    聽正確發音
                  </button>
                </div>

                {/* Red/Green Character Diff */}
                <div className="space-y-2 rounded-xl bg-white p-3.5 font-mono text-base dark:bg-slate-900">
                  <div className="flex items-center gap-3">
                    <span className="w-16 shrink-0 font-sans text-xs font-medium text-slate-400">
                      你的輸入
                    </span>
                    <div className="flex flex-wrap gap-0.5 font-bold">
                      {submitted.userDiff.length > 0 ? (
                        submitted.userDiff.map((seg, i) => (
                          <span
                            key={i}
                            className={
                              seg.status === 'correct'
                                ? 'rounded bg-emerald-100 px-1 text-emerald-700 dark:bg-emerald-950 dark:text-emerald-300'
                                : 'rounded bg-rose-100 px-1 text-rose-700 line-through dark:bg-rose-950 dark:text-rose-300'
                            }
                          >
                            {seg.char}
                          </span>
                        ))
                      ) : (
                        <span className="text-xs text-slate-400">（空白）</span>
                      )}
                    </div>
                  </div>

                  <div className="flex items-center gap-3">
                    <span className="w-16 shrink-0 font-sans text-xs font-medium text-slate-400">
                      正確拼法
                    </span>
                    <div className="flex flex-wrap gap-0.5 font-bold">
                      {submitted.expectedDiff.map((seg, i) => (
                        <span
                          key={i}
                          className={
                            seg.status === 'correct'
                              ? 'rounded bg-emerald-100 px-1 text-emerald-700 dark:bg-emerald-950 dark:text-emerald-300'
                              : 'rounded bg-amber-100 px-1 text-amber-800 underline decoration-2 dark:bg-amber-950 dark:text-amber-300'
                          }
                        >
                          {seg.char}
                        </span>
                      ))}
                    </div>
                  </div>
                </div>
              </div>
            )}

            {/* Full Word Info */}
            {currentWord.example && (
              <div className="rounded-xl bg-slate-50 px-4 py-3 text-xs dark:bg-slate-950/60">
                <p className="font-medium text-slate-700 dark:text-slate-300">
                  {currentWord.example}
                </p>
                {currentWord.exampleZh && (
                  <p className="mt-0.5 text-slate-500 dark:text-slate-400">
                    {currentWord.exampleZh}
                  </p>
                )}
              </div>
            )}

            {graduatedPrompt && data.mistakes[currentWord.id] && (
              <div className="flex items-center justify-between gap-2 rounded-xl border border-emerald-200 bg-emerald-50 px-3.5 py-2 text-xs text-emerald-900 dark:border-emerald-800 dark:bg-emerald-950/40 dark:text-emerald-200">
                <span className="flex items-center gap-1.5 font-medium">
                  <Scissors className="h-3.5 w-3.5" />
                  此字在錯題複習中已連續答對 2 次，可移出錯題本！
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

            <button
              type="button"
              onClick={handleNext}
              className="inline-flex w-full items-center justify-center gap-2 rounded-2xl bg-sky-600 py-3 text-sm font-bold text-white transition hover:bg-sky-700"
            >
              {index + 1 === words.length ? '查看測驗結算' : '下一題 (Enter)'}
              <ArrowRight className="h-4 w-4" />
            </button>
          </div>
        )}
      </div>
    </div>
  );
};
