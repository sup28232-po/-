import React, { useEffect, useRef, useState } from 'react';
import {
  Eye,
  Headphones,
  Pause,
  Play,
  Repeat,
  Shuffle,
  SkipBack,
  SkipForward,
  Volume2,
  X,
} from 'lucide-react';
import { useApp } from '../../context/AppContext';
import type { VocabWord } from '../../types';
import { shuffleArray } from '../../utils/quizHelpers';
import { isSpeechSupported, speakTextAsync, stopSpeaking } from '../../utils/speech';
import { HighlightedExample } from '../common/HighlightedExample';

interface AudioAutoPlayModeProps {
  words: VocabWord[];
  scopeLabel: string;
  onExit: () => void;
}

type PlaybackPhase = 'idle' | 'word' | 'pause' | 'meaning' | 'example' | 'next';

const PHASE_LABEL: Record<PlaybackPhase, string> = {
  idle: '已暫停 — 點擊下方播放開始通勤連播',
  word: '🔊 步驟 1/4：朗讀英文單字',
  pause: '⏳ 步驟 2/4：停頓思考中文意思',
  meaning: '🇹🇼 步驟 3/4：朗讀中文釋義',
  example: '📖 步驟 4/4：朗讀英文例句',
  next: '➡️ 即將切換下一題...',
};

function sleepAbortable(ms: number, signal: AbortSignal): Promise<void> {
  return new Promise((resolve) => {
    if (signal.aborted) {
      resolve();
      return;
    }
    const timer = window.setTimeout(() => {
      signal.removeEventListener('abort', onAbort);
      resolve();
    }, ms);
    const onAbort = () => {
      window.clearTimeout(timer);
      resolve();
    };
    signal.addEventListener('abort', onAbort, { once: true });
  });
}

export const AudioAutoPlayMode: React.FC<AudioAutoPlayModeProps> = ({
  words,
  scopeLabel,
  onExit,
}) => {
  const { data, updateSettings, setIsImmersiveMode, pushToast } = useApp();

  const [playlist, setPlaylist] = useState<VocabWord[]>(() => words);
  const [index, setIndex] = useState(0);
  const [isPlaying, setIsPlaying] = useState(false);
  const [phase, setPhase] = useState<PlaybackPhase>('idle');
  const [loopDeck, setLoopDeck] = useState(true);
  const [readExample, setReadExample] = useState(true);
  const [showExampleZh, setShowExampleZh] = useState(false);

  const abortRef = useRef<AbortController | null>(null);
  const currentWord = playlist[index];
  const speechOk = isSpeechSupported();

  // Immersive full-screen lifecycle
  useEffect(() => {
    setIsImmersiveMode(true);
    const prevOverflow = document.body.style.overflow;
    document.body.style.overflow = 'hidden';
    return () => {
      abortRef.current?.abort();
      stopSpeaking();
      setIsImmersiveMode(false);
      document.body.style.overflow = prevOverflow;
    };
  }, [setIsImmersiveMode]);

  useEffect(() => {
    setShowExampleZh(false);
  }, [index, currentWord?.id]);

  // Core audio loop engine
  useEffect(() => {
    if (!isPlaying || !currentWord) {
      abortRef.current?.abort();
      stopSpeaking();
      setPhase('idle');
      return;
    }

    const controller = new AbortController();
    abortRef.current = controller;
    const { signal } = controller;

    const runCycle = async () => {
      try {
        // Step 1: Speak English word
        setPhase('word');
        await speakTextAsync(
          currentWord.word,
          data.settings.accent,
          data.settings.autoPlayRate,
          signal
        );
        if (signal.aborted) return;

        // Step 2: Thinking pause (user adjustable)
        setPhase('pause');
        await sleepAbortable(data.settings.autoPlayDelaySec * 1000, signal);
        if (signal.aborted) return;

        // Step 3: Speak Traditional Chinese meaning
        setPhase('meaning');
        await speakTextAsync(
          currentWord.meaning,
          'zh-TW',
          Math.min(1.15, data.settings.autoPlayRate + 0.06),
          signal
        );
        if (signal.aborted) return;

        // Step 4: Speak English example (if available & enabled)
        if (readExample && currentWord.example?.trim()) {
          await sleepAbortable(550, signal);
          if (signal.aborted) return;
          setPhase('example');
          await speakTextAsync(
            currentWord.example,
            data.settings.accent,
            data.settings.autoPlayRate,
            signal
          );
          if (signal.aborted) return;
        }

        // Step 5: Auto-advance
        setPhase('next');
        await sleepAbortable(850, signal);
        if (signal.aborted) return;

        setIndex((prev) => {
          if (prev + 1 < playlist.length) return prev + 1;
          if (loopDeck) return 0;
          setIsPlaying(false);
          return prev;
        });
      } catch {
        // ignore abort errors
      }
    };

    void runCycle();

    return () => {
      controller.abort();
      stopSpeaking();
    };
  }, [
    isPlaying,
    index,
    currentWord,
    playlist.length,
    loopDeck,
    readExample,
    data.settings.accent,
    data.settings.autoPlayDelaySec,
    data.settings.autoPlayRate,
  ]);

  const handleTogglePlay = () => {
    if (!speechOk) {
      pushToast('目前瀏覽器不支援 Web Speech API 語音朗讀功能。', 'warning');
      return;
    }
    setIsPlaying((p) => !p);
  };

  const handlePrev = () => {
    abortRef.current?.abort();
    stopSpeaking();
    setIndex((prev) => (prev > 0 ? prev - 1 : playlist.length - 1));
  };

  const handleNext = () => {
    abortRef.current?.abort();
    stopSpeaking();
    setIndex((prev) => (prev + 1 < playlist.length ? prev + 1 : 0));
  };

  const handleShuffle = () => {
    const next = !data.settings.shuffleOrder;
    updateSettings({ shuffleOrder: next });
    if (next) {
      setPlaylist(shuffleArray(words));
      setIndex(0);
      pushToast('已重新隨機洗牌連播清單', 'info');
    } else {
      setPlaylist(words);
      setIndex(0);
      pushToast('已切回原始順序播放', 'info');
    }
  };

  if (!currentWord) return null;
  const pct = Math.round(((index + 1) / playlist.length) * 100);

  return (
    <div className="mx-auto flex h-[100dvh] w-full max-w-2xl flex-col gap-3 overflow-hidden px-3.5 pt-[max(0.625rem,env(safe-area-inset-top))] pb-[max(0.875rem,env(safe-area-inset-bottom))] sm:gap-4 sm:px-6 sm:pt-4 sm:pb-5">
      {/* Top Bar */}
      <div className="shrink-0">
        <div className="flex items-center justify-between gap-2">
          <div className="flex min-w-0 items-center gap-2">
            <button
              type="button"
              onClick={onExit}
              className="inline-flex h-8 shrink-0 items-center gap-1 rounded-lg border border-slate-200 bg-white px-2.5 text-xs font-semibold text-slate-600 transition hover:bg-slate-50 dark:border-slate-700 dark:bg-[#111E33] dark:text-slate-300"
            >
              <X className="h-4 w-4" />
              <span className="hidden sm:inline">退出連播</span>
            </button>
            <span className="inline-flex min-w-0 items-center gap-1.5 truncate text-xs font-bold text-sky-700 dark:text-sky-300">
              <Headphones className="h-4 w-4 shrink-0" />
              <span className="truncate">{scopeLabel}</span>
            </span>
          </div>

          <div className="flex shrink-0 items-center gap-1.5">
            <span className="rounded-lg bg-slate-200/75 px-2 py-1 font-mono text-xs font-bold tabular-nums text-slate-700 dark:bg-slate-800 dark:text-slate-200">
              {index + 1} / {playlist.length}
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
          </div>
        </div>

        <div className="mt-2 h-1 w-full overflow-hidden rounded-full bg-slate-200/90 dark:bg-slate-800">
          <div
            className="h-full rounded-full bg-gradient-to-r from-sky-600 to-teal-500 transition-all duration-300"
            style={{ width: `${pct}%` }}
          />
        </div>
      </div>

      {/* Main Listening Card */}
      <div className="flex min-h-0 flex-1 flex-col overflow-hidden rounded-3xl border border-sky-200/80 bg-white p-5 shadow-md sm:p-8 dark:border-slate-800 dark:bg-[#111E33]">
        {/* Active Phase Pill */}
        <div className="flex shrink-0 items-center justify-center">
          <span
            className={`inline-flex items-center gap-1.5 rounded-full px-3.5 py-1 text-xs font-bold transition ${
              isPlaying
                ? 'bg-sky-100 text-sky-800 dark:bg-sky-950 dark:text-sky-300'
                : 'bg-slate-100 text-slate-500 dark:bg-slate-800 dark:text-slate-400'
            }`}
          >
            <Volume2 className={`h-3.5 w-3.5 ${isPlaying ? 'animate-pulse' : ''}`} />
            {PHASE_LABEL[phase]}
          </span>
        </div>

        {/* Scrollable Content */}
        <div className="flex min-h-0 flex-1 flex-col overflow-y-auto overscroll-contain py-3">
          <div className="my-auto space-y-4 text-center">
            <div>
              <h2 className="break-words text-3xl font-extrabold tracking-tight text-slate-900 sm:text-5xl dark:text-white">
                {currentWord.word}
              </h2>
              <div className="mt-2 flex flex-wrap items-center justify-center gap-2">
                {currentWord.phonetic && (
                  <span className="font-mono text-sm text-slate-400">{currentWord.phonetic}</span>
                )}
                <span className="rounded-md bg-sky-100 px-2 py-0.5 text-xs font-bold text-sky-700 dark:bg-sky-950 dark:text-sky-300">
                  {currentWord.pos}
                </span>
              </div>
            </div>

            <p className="text-xl font-bold text-teal-700 sm:text-2xl dark:text-teal-300">
              {currentWord.meaning}
            </p>

            {currentWord.example && (
              <div className="mx-auto max-w-lg rounded-2xl border border-slate-200/80 bg-slate-50/80 p-4 text-left dark:border-slate-800 dark:bg-[#0B1526]/70">
                <p className="text-sm leading-relaxed font-medium text-slate-800 dark:text-slate-200">
                  <HighlightedExample word={currentWord.word} example={currentWord.example} />
                </p>
                {currentWord.exampleZh && (
                  <div className="mt-2">
                    {showExampleZh ? (
                      <p className="text-xs text-slate-500 dark:text-slate-400">
                        {currentWord.exampleZh}
                      </p>
                    ) : (
                      <button
                        type="button"
                        onClick={() => setShowExampleZh(true)}
                        className="inline-flex items-center gap-1 rounded-lg bg-white px-2.5 py-1 text-[11px] font-semibold text-slate-500 hover:text-sky-600 dark:bg-slate-800 dark:text-slate-400"
                      >
                        <Eye className="h-3 w-3" />
                        點擊顯示中文翻譯
                      </button>
                    )}
                  </div>
                )}
              </div>
            )}
          </div>
        </div>

        {/* Compact Tuning Row: Speed + Pause + Toggles */}
        <div className="flex shrink-0 flex-wrap items-center justify-center gap-2 border-t border-slate-100 pt-3 text-xs dark:border-slate-800">
          <label className="inline-flex items-center gap-1.5 rounded-xl border border-slate-200 bg-slate-50 px-2.5 py-1.5 font-semibold text-slate-600 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-300">
            <span>停頓</span>
            <select
              value={data.settings.autoPlayDelaySec}
              onChange={(e) => updateSettings({ autoPlayDelaySec: Number(e.target.value) })}
              className="bg-transparent font-bold text-sky-700 outline-none dark:text-sky-300"
            >
              <option value={1}>1 秒</option>
              <option value={1.5}>1.5 秒</option>
              <option value={2}>2 秒</option>
              <option value={3}>3 秒</option>
              <option value={4}>4 秒</option>
            </select>
          </label>

          <label className="inline-flex items-center gap-1.5 rounded-xl border border-slate-200 bg-slate-50 px-2.5 py-1.5 font-semibold text-slate-600 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-300">
            <span>語速</span>
            <select
              value={data.settings.autoPlayRate}
              onChange={(e) => updateSettings({ autoPlayRate: Number(e.target.value) })}
              className="bg-transparent font-bold text-sky-700 outline-none dark:text-sky-300"
            >
              <option value={0.75}>0.75x 慢速</option>
              <option value={0.94}>1.0x 標準</option>
              <option value={1.1}>1.1x 偏快</option>
              <option value={1.25}>1.25x 極速</option>
            </select>
          </label>

          <button
            type="button"
            onClick={() => setReadExample((v) => !v)}
            className={`rounded-xl border px-2.5 py-1.5 font-semibold transition ${
              readExample
                ? 'border-sky-300 bg-sky-50 text-sky-700 dark:border-sky-700 dark:bg-sky-950/60 dark:text-sky-300'
                : 'border-slate-200 text-slate-500 dark:border-slate-700 dark:text-slate-400'
            }`}
          >
            朗讀例句：{readExample ? '開' : '關'}
          </button>
        </div>
      </div>

      {/* Bottom Big Commuter Transport Controls */}
      <div className="flex shrink-0 items-center justify-center gap-3 sm:gap-5">
        <button
          type="button"
          onClick={handleShuffle}
          title="隨機洗牌"
          className={`flex h-12 w-12 items-center justify-center rounded-2xl border transition ${
            data.settings.shuffleOrder
              ? 'border-teal-300 bg-teal-50 text-teal-700 dark:border-teal-700 dark:bg-teal-950/60 dark:text-teal-300'
              : 'border-slate-200 bg-white text-slate-500 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-400'
          }`}
        >
          <Shuffle className="h-5 w-5" />
        </button>

        <button
          type="button"
          onClick={handlePrev}
          aria-label="上一題"
          className="flex h-14 w-14 items-center justify-center rounded-2xl border border-slate-200 bg-white text-slate-700 shadow-xs transition hover:bg-slate-50 active:scale-95 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-200"
        >
          <SkipBack className="h-6 w-6" />
        </button>

        <button
          type="button"
          onClick={handleTogglePlay}
          aria-label={isPlaying ? '暫停連播' : '開始連播'}
          className="flex h-16 w-28 items-center justify-center gap-2 rounded-3xl bg-gradient-to-r from-sky-600 to-teal-600 text-white shadow-lg shadow-sky-600/25 transition hover:from-sky-700 hover:to-teal-700 active:scale-95"
        >
          {isPlaying ? (
            <>
              <Pause className="h-7 w-7 fill-current" />
            </>
          ) : (
            <>
              <Play className="h-7 w-7 fill-current" />
            </>
          )}
        </button>

        <button
          type="button"
          onClick={handleNext}
          aria-label="下一題"
          className="flex h-14 w-14 items-center justify-center rounded-2xl border border-slate-200 bg-white text-slate-700 shadow-xs transition hover:bg-slate-50 active:scale-95 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-200"
        >
          <SkipForward className="h-6 w-6" />
        </button>

        <button
          type="button"
          onClick={() => setLoopDeck((v) => !v)}
          title={loopDeck ? '循環播放：開' : '單輪播放'}
          className={`flex h-12 w-12 items-center justify-center rounded-2xl border transition ${
            loopDeck
              ? 'border-sky-300 bg-sky-50 text-sky-700 dark:border-sky-700 dark:bg-sky-950/60 dark:text-sky-300'
              : 'border-slate-200 bg-white text-slate-500 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-400'
          }`}
        >
          <Repeat className="h-5 w-5" />
        </button>
      </div>
    </div>
  );
};
