import React, { useCallback, useEffect, useRef, useState } from 'react';
import {
  ArrowLeft,
  Award,
  Flame,
  Flag,
  RotateCcw,
  ShieldAlert,
  Sparkles,
  Swords,
  Zap,
} from 'lucide-react';
import { useApp } from '../../context/AppContext';
import type { BattleDirection } from '../../types';
import {
  calculateBattleDamage,
  generateBattleQuestion,
  getRankTier,
  type BattleQuestion,
  type DamageCalculation,
} from '../../utils/battleEngine';
import { speakText } from '../../utils/speech';
import { SpeakButton } from '../common/SpeakButton';
import { BattleStageVisual } from './BattleStageVisual';

interface EndlessRankedBattleProps {
  direction: BattleDirection;
  onExit: () => void;
}

interface HitFeedback {
  id: number;
  isCorrect: boolean;
  damageInfo?: DamageCalculation;
  correctWord: string;
  correctMeaning: string;
}

export const EndlessRankedBattle: React.FC<EndlessRankedBattleProps> = ({
  direction,
  onExit,
}) => {
  const { data, user, recordBattleResult, recordBattleMistakeByWord, setIsImmersiveMode, pushToast } = useApp();

  useEffect(() => {
    setIsImmersiveMode(true);
    const prev = document.body.style.overflow;
    document.body.style.overflow = 'hidden';
    return () => {
      setIsImmersiveMode(false);
      document.body.style.overflow = prev;
    };
  }, [setIsImmersiveMode]);

  const [question, setQuestion] = useState<BattleQuestion>(() =>
    generateBattleQuestion(direction, [])
  );
  const [recentIds, setRecentIds] = useState<string[]>(() => [question.target.id]);
  const [questionStartMs, setQuestionStartMs] = useState<number>(() => Date.now());
  const [elapsedMs, setElapsedMs] = useState<number>(0);

  const [totalDamage, setTotalDamage] = useState(0);
  const [correctCount, setCorrectCount] = useState(0);
  const [wrongCount, setWrongCount] = useState(0);
  const [combo, setCombo] = useState(0);
  const [maxCombo, setMaxCombo] = useState(0);
  const [wave, setWave] = useState(1);
  const [waveMaxHp, setWaveMaxHp] = useState(1200);
  const [waveHp, setWaveHp] = useState(1200);

  const [lockedOptionId, setLockedOptionId] = useState<string | null>(null);
  const [lastHit, setLastHit] = useState<HitFeedback | null>(null);
  const [finishedSummary, setFinishedSummary] = useState<{
    rpDelta: number;
    newRp: number;
    promotedTierName?: string;
  } | null>(null);

  const timerRef = useRef<number | null>(null);

  // Live speed timer
  useEffect(() => {
    if (finishedSummary || lockedOptionId !== null) return;
    timerRef.current = window.setInterval(() => {
      setElapsedMs(Date.now() - questionStartMs);
    }, 80);
    return () => {
      if (timerRef.current) window.clearInterval(timerRef.current);
    };
  }, [questionStartMs, finishedSummary, lockedOptionId]);

  const advanceNextQuestion = useCallback(
    (nextRecent: string[]) => {
      const nextQ = generateBattleQuestion(direction, nextRecent);
      setQuestion(nextQ);
      setRecentIds([...nextRecent.slice(-24), nextQ.target.id]);
      setLockedOptionId(null);
      setQuestionStartMs(Date.now());
      setElapsedMs(0);
      if (data.settings.autoSpeak && nextQ.direction === 'en-to-zh') {
        speakText(nextQ.target.word, data.settings.accent);
      }
    },
    [direction, data.settings.autoSpeak, data.settings.accent]
  );

  const handleSelectOption = useCallback(
    (optionId: string) => {
      if (lockedOptionId !== null || finishedSummary) return;
      setLockedOptionId(optionId);

      const responseMs = Math.max(100, Date.now() - questionStartMs);
      const isCorrect = optionId === question.target.id;

      if (isCorrect) {
        const nextCorrect = correctCount + 1;
        const nextCombo = combo + 1;
        const nextMaxCombo = Math.max(maxCombo, nextCombo);
        const dmgInfo = calculateBattleDamage(responseMs, nextCorrect, nextCombo);

        setCorrectCount(nextCorrect);
        setCombo(nextCombo);
        setMaxCombo(nextMaxCombo);
        setTotalDamage((prev) => prev + dmgInfo.damage);

        // Deduct wave boss HP (infinite waves!)
        let remainingHp = waveHp - dmgInfo.damage;
        let nextWave = wave;
        let nextMaxHp = waveMaxHp;
        while (remainingHp <= 0) {
          nextWave += 1;
          nextMaxHp = Math.round(1200 + (nextWave - 1) * 900);
          remainingHp += nextMaxHp;
        }
        setWave(nextWave);
        setWaveMaxHp(nextMaxHp);
        setWaveHp(remainingHp);

        setLastHit({
          id: Date.now(),
          isCorrect: true,
          damageInfo: dmgInfo,
          correctWord: question.target.word,
          correctMeaning: question.target.meaning,
        });

        window.setTimeout(() => {
          advanceNextQuestion(recentIds);
        }, 380);
      } else {
        setWrongCount((w) => w + 1);
        setCombo(0);
        recordBattleMistakeByWord(question.target.word);
        setLastHit({
          id: Date.now(),
          isCorrect: false,
          correctWord: question.target.word,
          correctMeaning: question.target.meaning,
        });

        window.setTimeout(() => {
          advanceNextQuestion(recentIds);
        }, 1050);
      }
    },
    [
      lockedOptionId,
      finishedSummary,
      questionStartMs,
      question,
      correctCount,
      combo,
      maxCombo,
      waveHp,
      wave,
      waveMaxHp,
      advanceNextQuestion,
      recentIds,
      recordBattleMistakeByWord,
    ]
  );

  // Keyboard shortcuts 1-4 for ultra-fast combat
  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if (finishedSummary || lockedOptionId !== null) return;
      const num = Number(e.key);
      if (num >= 1 && num <= question.options.length) {
        e.preventDefault();
        handleSelectOption(question.options[num - 1].id);
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [finishedSummary, lockedOptionId, question.options, handleSelectOption]);

  const handleFinishAndClaim = () => {
    const summary = recordBattleResult({
      mode: 'endless-ranked',
      result: 'completed',
      totalDamage,
      correctCount,
      wrongCount,
      maxCombo,
      opponentName: `無盡試煉 Wave ${wave}`,
    });
    setFinishedSummary(summary);
    if (summary.promotedTierName) {
      pushToast(`恭喜晉升段位：${summary.promotedTierName}！`, 'success');
    }
  };

  const handleRestart = () => {
    const firstQ = generateBattleQuestion(direction, []);
    setQuestion(firstQ);
    setRecentIds([firstQ.target.id]);
    setQuestionStartMs(Date.now());
    setElapsedMs(0);
    setTotalDamage(0);
    setCorrectCount(0);
    setWrongCount(0);
    setCombo(0);
    setMaxCombo(0);
    setWave(1);
    setWaveMaxHp(1200);
    setWaveHp(1200);
    setLockedOptionId(null);
    setLastHit(null);
    setFinishedSummary(null);
  };

  // Summary Screen
  if (finishedSummary) {
    const tierInfo = getRankTier(finishedSummary.newRp);
    const totalQ = correctCount + wrongCount;
    const acc = totalQ > 0 ? Math.round((correctCount / totalQ) * 100) : 0;

    return (
      <div className="mx-auto flex h-[100dvh] max-w-xl flex-col overflow-y-auto px-4 pt-[max(1rem,env(safe-area-inset-top))] pb-[max(1.25rem,env(safe-area-inset-bottom))]">
        <div className="my-auto rounded-3xl border border-slate-200/90 bg-white p-6 text-center shadow-sm dark:border-slate-800 dark:bg-[#111E33]">
          <div className="mx-auto mb-3 flex h-14 w-14 items-center justify-center rounded-2xl bg-gradient-to-br from-sky-600 to-teal-500 text-white shadow-md">
            <Award className="h-7 w-7" />
          </div>
          <p className="text-xs font-bold tracking-wide text-sky-600 uppercase dark:text-sky-400">
            4000–5000 單無盡排位結算
          </p>
          <h2 className="mt-1 text-2xl font-extrabold text-slate-900 dark:text-white">
            推進至 Wave {wave}！
          </h2>

          {finishedSummary.promotedTierName && (
            <div className="mt-3 inline-flex items-center gap-1.5 rounded-full bg-gradient-to-r from-sky-600 to-teal-500 px-4 py-1 text-xs font-bold text-white shadow-xs">
              <Sparkles className="h-3.5 w-3.5" />
              段位晉升：{finishedSummary.promotedTierName}
            </div>
          )}

          <div className="mt-5 rounded-2xl border border-sky-200/80 bg-sky-50/70 p-4 dark:border-sky-900/60 dark:bg-sky-950/40">
            <p className="text-xs text-slate-500 dark:text-slate-400">本場獲得排位積分</p>
            <p className="mt-1 text-3xl font-extrabold text-sky-600 dark:text-sky-400">
              +{finishedSummary.rpDelta} RP
            </p>
            <p className="mt-1 text-xs font-semibold text-slate-600 dark:text-slate-300">
              目前段位：{tierInfo.current.badgeEmoji} {tierInfo.current.name}（{finishedSummary.newRp} RP）
            </p>
          </div>

          <div className="mt-4 grid grid-cols-2 gap-3 sm:grid-cols-4">
            <div className="rounded-xl bg-slate-50 p-3 dark:bg-slate-800/60">
              <p className="text-[11px] text-slate-500 dark:text-slate-400">累計總傷害</p>
              <p className="mt-0.5 text-lg font-extrabold text-slate-900 dark:text-white">
                {totalDamage.toLocaleString()}
              </p>
            </div>
            <div className="rounded-xl bg-slate-50 p-3 dark:bg-slate-800/60">
              <p className="text-[11px] text-slate-500 dark:text-slate-400">最高連擊</p>
              <p className="mt-0.5 text-lg font-extrabold text-teal-600 dark:text-teal-400">
                {maxCombo}
              </p>
            </div>
            <div className="rounded-xl bg-slate-50 p-3 dark:bg-slate-800/60">
              <p className="text-[11px] text-slate-500 dark:text-slate-400">累計答對</p>
              <p className="mt-0.5 text-lg font-extrabold text-slate-900 dark:text-white">
                {correctCount} 題
              </p>
            </div>
            <div className="rounded-xl bg-slate-50 p-3 dark:bg-slate-800/60">
              <p className="text-[11px] text-slate-500 dark:text-slate-400">答對率</p>
              <p className="mt-0.5 text-lg font-extrabold text-slate-900 dark:text-white">
                {acc}%
              </p>
            </div>
          </div>

          <div className="mt-6 flex gap-3">
            <button
              type="button"
              onClick={handleRestart}
              className="inline-flex flex-1 items-center justify-center gap-2 rounded-xl bg-sky-600 py-2.5 text-sm font-bold text-white transition hover:bg-sky-700"
            >
              <RotateCcw className="h-4 w-4" />
              再打一場
            </button>
            <button
              type="button"
              onClick={onExit}
              className="rounded-xl border border-slate-200 px-5 py-2.5 text-sm font-semibold text-slate-700 hover:bg-slate-50 dark:border-slate-700 dark:text-slate-200 dark:hover:bg-slate-800"
            >
              返回大廳
            </button>
          </div>
        </div>
      </div>
    );
  }

  // Live speed tier indicator
  const sec = elapsedMs / 1000;
  const speedPreview =
    sec <= 1.6
      ? { label: '⚡ 極速暴擊 2.0x', color: 'text-teal-600 dark:text-teal-300', bar: 'bg-teal-500', pct: 100 }
      : sec <= 2.8
        ? { label: '💨 迅捷連斬 1.65x', color: 'text-sky-600 dark:text-sky-300', bar: 'bg-sky-500', pct: 75 }
        : sec <= 4.5
          ? { label: '🎯 精準打擊 1.3x', color: 'text-cyan-600 dark:text-cyan-300', bar: 'bg-cyan-500', pct: 50 }
          : { label: '穩定輸出 1.0x', color: 'text-slate-500 dark:text-slate-400', bar: 'bg-slate-400', pct: 25 };

  const currentTotalMult = (1 + correctCount * 0.12).toFixed(2);
  const currentComboMult = (1 + Math.min(combo * 0.25, 4.0)).toFixed(2);

  return (
    <div className="mx-auto flex h-[100dvh] w-full max-w-2xl flex-col gap-3 overflow-y-auto px-3.5 pt-[max(0.625rem,env(safe-area-inset-top))] pb-[max(0.875rem,env(safe-area-inset-bottom))] sm:px-6 sm:pt-4 sm:pb-5">
      {/* Top Bar */}
      <div className="flex items-center justify-between gap-2">
        <button
          type="button"
          onClick={onExit}
          className="inline-flex items-center gap-1.5 rounded-xl border border-slate-200 bg-white px-3 py-1.5 text-xs font-semibold text-slate-600 hover:bg-slate-50 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-300"
        >
          <ArrowLeft className="h-3.5 w-3.5" />
          放棄離開
        </button>

        <span className="rounded-full bg-sky-100 px-3 py-1 text-xs font-bold text-sky-800 dark:bg-sky-950 dark:text-sky-300">
          4000–5000 單 · 無盡排位試煉
        </span>

        <button
          type="button"
          onClick={handleFinishAndClaim}
          className="inline-flex items-center gap-1.5 rounded-xl bg-teal-600 px-3.5 py-1.5 text-xs font-bold text-white shadow-xs transition hover:bg-teal-700"
        >
          <Flag className="h-3.5 w-3.5" />
          結算領積分
        </button>
      </div>

      {/* 2.5D Animated Battle Stage */}
      <BattleStageVisual
        variant="solo-boss"
        playerName={
          data.rankProfile.displayName ||
          user?.displayName ||
          user?.email?.split('@')[0] ||
          '挑戰者'
        }
        avatarId={data.rankProfile.avatarId}
        combo={combo}
        wave={wave}
        waveHp={waveHp}
        waveMaxHp={waveMaxHp}
        hitKey={lastHit?.id ?? 0}
        lastDamage={lastHit?.damageInfo?.damage}
        lastSpeedTag={lastHit?.damageInfo?.speedTag}
        isCrit={lastHit?.damageInfo?.isCrit}
        wasWrong={lastHit ? !lastHit.isCorrect : false}
      />

      {/* Combat HUD */}
      <div className="rounded-2xl border border-slate-200/90 bg-white p-3.5 shadow-xs dark:border-slate-800 dark:bg-[#111E33]">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div className="flex items-center gap-2">
            <span className="inline-flex items-center gap-1 rounded-lg bg-gradient-to-r from-sky-600 to-teal-500 px-2.5 py-1 text-xs font-extrabold text-white">
              <Swords className="h-3.5 w-3.5" />
              WAVE {wave}
            </span>
            <span className="text-xs font-semibold text-slate-600 dark:text-slate-300">
              累計傷害 <strong className="text-sky-600 dark:text-sky-400">{totalDamage.toLocaleString()}</strong>
            </span>
          </div>

          <div className="flex items-center gap-3 text-xs font-bold">
            <span className="inline-flex items-center gap-1 text-teal-600 dark:text-teal-400">
              <Flame className="h-3.5 w-3.5" />
              {combo} 連擊 (×{currentComboMult})
            </span>
            <span className="text-slate-500 dark:text-slate-400">
              累計對 {correctCount} 題 (×{currentTotalMult})
            </span>
          </div>
        </div>

        {/* Floating Damage / Feedback Strip */}
        <div className="mt-2.5 flex min-h-8 items-center justify-between rounded-xl bg-slate-50 px-3 py-1.5 text-xs dark:bg-[#0B1526]/70">
          {lastHit ? (
            lastHit.isCorrect && lastHit.damageInfo ? (
              <div className="flex flex-wrap items-center gap-2 font-bold text-teal-700 dark:text-teal-300">
                <Zap className="h-4 w-4 text-sky-500" />
                <span>+{lastHit.damageInfo.damage.toLocaleString()} DMG</span>
                <span className="rounded bg-sky-100 px-1.5 py-0.5 text-[11px] text-sky-800 dark:bg-sky-950 dark:text-sky-300">
                  {lastHit.damageInfo.speedTag} ×{lastHit.damageInfo.speedMultiplier}
                </span>
                {combo >= 3 && (
                  <span className="rounded bg-teal-100 px-1.5 py-0.5 text-[11px] text-teal-800 dark:bg-teal-950 dark:text-teal-300">
                    {combo} COMBO!
                  </span>
                )}
              </div>
            ) : (
              <div className="flex items-center gap-1.5 font-semibold text-rose-600 dark:text-rose-400">
                <ShieldAlert className="h-4 w-4" />
                <span>
                  連擊中斷！正解：{lastHit.correctWord}（{lastHit.correctMeaning}）
                </span>
              </div>
            )
          ) : (
            <span className="text-slate-400">回答越快、累計對越多、連對越多，單下傷害無限飆升！</span>
          )}
          <span className={`shrink-0 font-mono text-[11px] font-bold ${speedPreview.color}`}>
            {sec.toFixed(1)}s · {speedPreview.label}
          </span>
        </div>
      </div>

      {/* Question Card */}
      <div className="rounded-3xl border border-slate-200/90 bg-white p-6 shadow-sm sm:p-7 dark:border-slate-800 dark:bg-[#111E33]">
        {/* Speed Multiplier Bar */}
        <div className="mb-5 h-1.5 w-full overflow-hidden rounded-full bg-slate-100 dark:bg-slate-800">
          <div
            className={`h-full rounded-full transition-all duration-150 ${speedPreview.bar}`}
            style={{ width: `${speedPreview.pct}%` }}
          />
        </div>

        <div className="text-center">
          <div className="flex items-center justify-center gap-2">
            <span className="rounded-md bg-sky-100 px-2 py-0.5 text-[11px] font-bold text-sky-700 dark:bg-sky-950 dark:text-sky-300">
              Level {question.target.level}
            </span>
            <span className="rounded-md bg-slate-100 px-2 py-0.5 text-[11px] font-medium text-slate-600 dark:bg-slate-800 dark:text-slate-300">
              {question.target.pos}
            </span>
          </div>

          {question.direction === 'en-to-zh' ? (
            <div className="mt-3 flex flex-col items-center">
              <h2 className="text-3xl font-extrabold tracking-tight text-slate-900 sm:text-4xl dark:text-white">
                {question.target.word}
              </h2>
              <div className="mt-2 flex items-center gap-2">
                <span className="font-mono text-xs text-slate-400">{question.target.phonetic}</span>
                <SpeakButton text={question.target.word} />
              </div>
            </div>
          ) : (
            <h2 className="mt-3 text-2xl font-extrabold text-slate-900 sm:text-3xl dark:text-white">
              {question.target.meaning}
            </h2>
          )}
        </div>

        {/* 4 Fast Options */}
        <div className="mt-6 grid gap-2.5 sm:grid-cols-2">
          {question.options.map((opt, idx) => {
            const isTarget = opt.id === question.target.id;
            const isPicked = lockedOptionId === opt.id;

            let cls =
              'border-slate-200 bg-white text-slate-800 hover:border-sky-400 hover:bg-sky-50/50 dark:border-slate-700 dark:bg-slate-800/70 dark:text-slate-100 dark:hover:border-sky-500';
            if (lockedOptionId !== null) {
              if (isTarget) {
                cls =
                  'border-teal-500 bg-teal-50 text-teal-900 dark:border-teal-500 dark:bg-teal-950/60 dark:text-teal-100';
              } else if (isPicked) {
                cls =
                  'border-rose-500 bg-rose-50 text-rose-900 dark:border-rose-500 dark:bg-rose-950/60 dark:text-rose-100';
              } else {
                cls = 'border-slate-200/60 opacity-50 dark:border-slate-800';
              }
            }

            return (
              <button
                key={opt.id}
                type="button"
                disabled={lockedOptionId !== null}
                onClick={() => handleSelectOption(opt.id)}
                className={`flex items-center gap-3 rounded-2xl border px-4 py-3.5 text-left transition active:scale-[0.98] ${cls}`}
              >
                <span className="flex h-7 w-7 shrink-0 items-center justify-center rounded-lg bg-slate-100 text-xs font-bold text-slate-600 dark:bg-slate-800 dark:text-slate-300">
                  {idx + 1}
                </span>
                <span className="text-sm font-bold sm:text-base">
                  {question.direction === 'en-to-zh' ? opt.meaning : opt.word}
                </span>
              </button>
            );
          })}
        </div>

        <p className="mt-4 text-center text-[11px] text-slate-400">
          支援鍵盤數字鍵 1–4 急速出招 · 想結束隨時按右上角「結算領積分」
        </p>
      </div>
    </div>
  );
};
