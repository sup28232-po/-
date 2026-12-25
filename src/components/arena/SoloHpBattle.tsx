import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  AlertCircle,
  Clock,
  Crown,
  Flame,
  Heart,
  RotateCcw,
  ShieldAlert,
  Sparkles,
  X,
  Zap,
} from 'lucide-react';
import { useApp } from '../../context/AppContext';
import { BOSS_AVATAR_IMAGE, getBattleAvatar } from '../../data/battleAvatars';
import type { BattleDifficulty, BattleDirection, BattleWord } from '../../types';
import {
  AI_DIFFICULTY_CONFIGS,
  calculateHpBattleDamage,
  generateBattleQuestion,
  getRankTier,
  type BattleQuestion,
} from '../../utils/battleEngine';
import { speakText } from '../../utils/speech';
import { SpeakButton } from '../common/SpeakButton';

interface SoloHpBattleProps {
  difficulty: BattleDifficulty;
  initialHp: number;
  direction: BattleDirection;
  pool: BattleWord[];
  poolLabel: string;
  onExit: () => void;
}

const QUESTION_TIME_LIMIT_MS = 10_000;

export const SoloHpBattle: React.FC<SoloHpBattleProps> = ({
  difficulty,
  initialHp,
  direction,
  pool,
  poolLabel,
  onExit,
}) => {
  const {
    data,
    user,
    recordAnswer,
    recordBattleMistakeByWord,
    recordBattleResult,
    setIsImmersiveMode,
    pushToast,
  } = useApp();

  const aiCfg = AI_DIFFICULTY_CONFIGS[difficulty];
  const playerMaxHp = initialHp;
  const enemyMaxHp = Math.round(initialHp * aiCfg.enemyHpMultiplier);

  const [playerHp, setPlayerHp] = useState(playerMaxHp);
  const [enemyHp, setEnemyHp] = useState(enemyMaxHp);
  const [combo, setCombo] = useState(0);
  const [maxCombo, setMaxCombo] = useState(0);
  const [totalDamage, setTotalDamage] = useState(0);
  const [correctCount, setCorrectCount] = useState(0);
  const [wrongCount, setWrongCount] = useState(0);
  const [missedWords, setMissedWords] = useState<BattleWord[]>([]);

  const [question, setQuestion] = useState<BattleQuestion>(() =>
    generateBattleQuestion(direction, [], pool, true)
  );
  const [recentIds, setRecentIds] = useState<string[]>(() => [question.target.id]);
  const [questionStartMs, setQuestionStartMs] = useState<number>(() => Date.now());
  const [remainingMs, setRemainingMs] = useState<number>(QUESTION_TIME_LIMIT_MS);
  const [lockedOptionId, setLockedOptionId] = useState<string | null>(null);

  const [combatLog, setCombatLog] = useState<{
    key: number;
    actor: 'player' | 'enemy';
    damage: number;
    tag: string;
    isCrit?: boolean;
  } | null>(null);

  const [battleEnd, setBattleEnd] = useState<{
    outcome: 'win' | 'loss';
    rpDelta: number;
    newRp: number;
    promotedTierName?: string;
  } | null>(null);

  const hasFinishedRef = useRef(false);
  const playerHpRef = useRef(playerHp);
  playerHpRef.current = playerHp;
  const enemyHpRef = useRef(enemyHp);
  enemyHpRef.current = enemyHp;

  const statsRef = useRef({ totalDamage: 0, correctCount: 0, wrongCount: 0, maxCombo: 0 });
  statsRef.current = { totalDamage, correctCount, wrongCount, maxCombo };

  const playerHero = getBattleAvatar(data.rankProfile.avatarId);
  const playerName =
    data.rankProfile.displayName?.trim() ||
    user?.displayName?.trim() ||
    user?.email?.split('@')[0] ||
    '挑戰者';

  // Full-screen immersive mode
  useEffect(() => {
    setIsImmersiveMode(true);
    const prev = document.body.style.overflow;
    document.body.style.overflow = 'hidden';
    return () => {
      setIsImmersiveMode(false);
      document.body.style.overflow = prev;
    };
  }, [setIsImmersiveMode]);

  const finishBattle = useCallback(
    (outcome: 'win' | 'loss') => {
      if (hasFinishedRef.current) return;
      hasFinishedRef.current = true;
      const summary = recordBattleResult({
        mode: 'solo-hp',
        result: outcome,
        totalDamage: statsRef.current.totalDamage,
        correctCount: statsRef.current.correctCount,
        wrongCount: statsRef.current.wrongCount,
        maxCombo: statsRef.current.maxCombo,
        opponentName: aiCfg.enemyName,
      });
      setBattleEnd({ outcome, ...summary });
      if (summary.promotedTierName) {
        pushToast(`恭喜晉升段位：${summary.promotedTierName}！`, 'success');
      }
    },
    [recordBattleResult, aiCfg.enemyName, pushToast]
  );

  const recordMissedWord = useCallback(
    (word: BattleWord) => {
      setMissedWords((prev) =>
        prev.some((w) => w.word.toLowerCase() === word.word.toLowerCase())
          ? prev
          : [...prev, word]
      );
      if (word.sourceWordId) {
        recordAnswer(word.sourceWordId, false, 'forgot');
      } else {
        recordBattleMistakeByWord(word.word);
      }
    },
    [recordAnswer, recordBattleMistakeByWord]
  );

  const advanceNextQuestion = useCallback(
    (nextRecent: string[]) => {
      if (hasFinishedRef.current) return;
      const nextQ = generateBattleQuestion(direction, nextRecent, pool, true);
      setQuestion(nextQ);
      setRecentIds([...nextRecent.slice(-24), nextQ.target.id]);
      setLockedOptionId(null);
      setQuestionStartMs(Date.now());
      setRemainingMs(QUESTION_TIME_LIMIT_MS);
      if (data.settings.autoSpeak && nextQ.direction === 'en-to-zh') {
        speakText(nextQ.target.word, data.settings.accent);
      }
    },
    [direction, pool, data.settings.autoSpeak, data.settings.accent]
  );

  const handleSelectOption = useCallback(
    (optionId: string | '__TIMEOUT__') => {
      if (lockedOptionId !== null || hasFinishedRef.current) return;
      setLockedOptionId(optionId);

      const responseMs = Math.max(100, Date.now() - questionStartMs);
      const isCorrect = optionId === question.target.id;

      if (isCorrect) {
        const nextCombo = combo + 1;
        const nextMaxCombo = Math.max(maxCombo, nextCombo);
        const dmg = calculateHpBattleDamage(responseMs, nextCombo);

        const nextEnemyHp = Math.max(0, enemyHpRef.current - dmg.damage);
        setCombo(nextCombo);
        setMaxCombo(nextMaxCombo);
        setCorrectCount((c) => c + 1);
        setTotalDamage((d) => d + dmg.damage);
        setEnemyHp(nextEnemyHp);
        setCombatLog({
          key: Date.now(),
          actor: 'player',
          damage: dmg.damage,
          tag: dmg.speedTag,
          isCrit: dmg.isCrit,
        });

        statsRef.current = {
          totalDamage: statsRef.current.totalDamage + dmg.damage,
          correctCount: statsRef.current.correctCount + 1,
          wrongCount: statsRef.current.wrongCount,
          maxCombo: nextMaxCombo,
        };

        if (nextEnemyHp <= 0) {
          window.setTimeout(() => finishBattle('win'), 420);
          return;
        }

        window.setTimeout(() => advanceNextQuestion(recentIds), 420);
      } else {
        const selfDmg = aiCfg.counterDamage;
        const nextPlayerHp = Math.max(0, playerHpRef.current - selfDmg);
        setCombo(0);
        setWrongCount((w) => w + 1);
        setPlayerHp(nextPlayerHp);
        setCombatLog({
          key: Date.now(),
          actor: 'enemy',
          damage: selfDmg,
          tag: optionId === '__TIMEOUT__' ? '超時反擊' : '答錯反擊',
        });

        recordMissedWord(question.target);
        statsRef.current = {
          ...statsRef.current,
          wrongCount: statsRef.current.wrongCount + 1,
        };

        if (nextPlayerHp <= 0) {
          window.setTimeout(() => finishBattle('loss'), 520);
          return;
        }

        window.setTimeout(() => advanceNextQuestion(recentIds), 1050);
      }
    },
    [
      lockedOptionId,
      questionStartMs,
      question,
      combo,
      maxCombo,
      aiCfg.counterDamage,
      finishBattle,
      advanceNextQuestion,
      recentIds,
      recordMissedWord,
    ]
  );

  // Per-question 10s countdown timer
  useEffect(() => {
    if (battleEnd || lockedOptionId !== null) return;
    const id = window.setInterval(() => {
      const elapsed = Date.now() - questionStartMs;
      const left = Math.max(0, QUESTION_TIME_LIMIT_MS - elapsed);
      setRemainingMs(left);
      if (left <= 0) {
        handleSelectOption('__TIMEOUT__');
      }
    }, 80);
    return () => window.clearInterval(id);
  }, [battleEnd, lockedOptionId, questionStartMs, handleSelectOption]);

  // Periodic AI enemy attack loop
  useEffect(() => {
    if (battleEnd) return;
    const id = window.setInterval(() => {
      if (hasFinishedRef.current) return;
      if (Math.random() <= aiCfg.aiAccuracy) {
        const dmg = aiCfg.aiDamage;
        const nextHp = Math.max(0, playerHpRef.current - dmg);
        setPlayerHp(nextHp);
        setCombatLog({
          key: Date.now(),
          actor: 'enemy',
          damage: dmg,
          tag: `${aiCfg.enemyName} 突襲`,
        });
        if (nextHp <= 0) {
          finishBattle('loss');
        }
      }
    }, aiCfg.aiIntervalMs);
    return () => window.clearInterval(id);
  }, [battleEnd, aiCfg, finishBattle]);

  // Keyboard 1-4 shortcuts
  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if (battleEnd || lockedOptionId !== null) return;
      const num = Number(e.key);
      if (num >= 1 && num <= question.options.length) {
        e.preventDefault();
        handleSelectOption(question.options[num - 1].id);
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [battleEnd, lockedOptionId, question.options, handleSelectOption]);

  const handleRestart = () => {
    hasFinishedRef.current = false;
    const firstQ = generateBattleQuestion(direction, [], pool, true);
    setPlayerHp(playerMaxHp);
    setEnemyHp(enemyMaxHp);
    setCombo(0);
    setMaxCombo(0);
    setTotalDamage(0);
    setCorrectCount(0);
    setWrongCount(0);
    setMissedWords([]);
    setQuestion(firstQ);
    setRecentIds([firstQ.target.id]);
    setQuestionStartMs(Date.now());
    setRemainingMs(QUESTION_TIME_LIMIT_MS);
    setLockedOptionId(null);
    setCombatLog(null);
    setBattleEnd(null);
  };

  const playerHpPct = Math.max(0, Math.round((playerHp / playerMaxHp) * 100));
  const enemyHpPct = Math.max(0, Math.round((enemyHp / enemyMaxHp) * 100));
  const timerPct = Math.max(0, Math.round((remainingMs / QUESTION_TIME_LIMIT_MS) * 100));

  const accuracy = useMemo(() => {
    const total = correctCount + wrongCount;
    return total > 0 ? Math.round((correctCount / total) * 100) : 0;
  }, [correctCount, wrongCount]);

  // Victory / Defeat Summary View
  if (battleEnd) {
    const tierInfo = getRankTier(battleEnd.newRp);
    const isWin = battleEnd.outcome === 'win';
    return (
      <div className="mx-auto flex h-[100dvh] w-full max-w-2xl flex-col overflow-y-auto px-4 pt-[max(1rem,env(safe-area-inset-top))] pb-[max(1.25rem,env(safe-area-inset-bottom))]">
        <div className="my-auto rounded-3xl border border-slate-200/90 bg-white p-6 text-center shadow-lg dark:border-slate-800 dark:bg-[#111E33]">
          <div
            className={`mx-auto mb-3 flex h-16 w-16 items-center justify-center rounded-2xl text-white shadow-md ${
              isWin
                ? 'bg-gradient-to-br from-sky-600 to-teal-500'
                : 'bg-gradient-to-br from-rose-600 to-slate-700'
            }`}
          >
            <Crown className="h-8 w-8" />
          </div>

          <p className="text-xs font-bold tracking-wide text-sky-600 uppercase dark:text-sky-400">
            HP 制單字戰爭 · {aiCfg.name}
          </p>
          <h2 className="mt-1 text-2xl font-extrabold text-slate-900 dark:text-white">
            {isWin ? '🏆 勝利！成功擊倒對手！' : '💀 血量歸零，下次一定贏回來！'}
          </h2>

          {battleEnd.promotedTierName && (
            <div className="mt-2 inline-flex items-center gap-1.5 rounded-full bg-gradient-to-r from-sky-600 to-teal-500 px-3.5 py-1 text-xs font-bold text-white">
              <Sparkles className="h-3.5 w-3.5" />
              段位晉升：{battleEnd.promotedTierName}
            </div>
          )}

          <div className="mt-4 inline-flex items-center gap-2 rounded-2xl border border-sky-200 bg-sky-50 px-4 py-2 text-sm font-bold text-sky-700 dark:border-sky-800 dark:bg-sky-950/60 dark:text-sky-300">
            <span>
              排位積分 {battleEnd.rpDelta >= 0 ? `+${battleEnd.rpDelta}` : battleEnd.rpDelta} RP
            </span>
            <span>·</span>
            <span>
              {tierInfo.current.badgeEmoji} {tierInfo.current.name} ({battleEnd.newRp} RP)
            </span>
          </div>

          <div className="mt-5 grid grid-cols-2 gap-2.5 sm:grid-cols-4">
            <div className="rounded-xl bg-slate-50 p-3 dark:bg-slate-800/60">
              <p className="text-[11px] text-slate-400">總傷害輸出</p>
              <p className="mt-0.5 text-lg font-extrabold text-sky-600 dark:text-sky-400">
                {totalDamage} HP
              </p>
            </div>
            <div className="rounded-xl bg-slate-50 p-3 dark:bg-slate-800/60">
              <p className="text-[11px] text-slate-400">最高連擊</p>
              <p className="mt-0.5 text-lg font-extrabold text-teal-600 dark:text-teal-400">
                {maxCombo}
              </p>
            </div>
            <div className="rounded-xl bg-slate-50 p-3 dark:bg-slate-800/60">
              <p className="text-[11px] text-slate-400">答對題數</p>
              <p className="mt-0.5 text-lg font-extrabold text-slate-900 dark:text-white">
                {correctCount} 題
              </p>
            </div>
            <div className="rounded-xl bg-slate-50 p-3 dark:bg-slate-800/60">
              <p className="text-[11px] text-slate-400">正確率</p>
              <p className="mt-0.5 text-lg font-extrabold text-slate-900 dark:text-white">
                {accuracy}%
              </p>
            </div>
          </div>

          {/* Missed words review */}
          {missedWords.length > 0 && (
            <div className="mt-5 text-left">
              <h3 className="mb-2 flex items-center gap-1.5 text-xs font-bold text-rose-600 dark:text-rose-400">
                <AlertCircle className="h-4 w-4" />
                本場失誤單字（{missedWords.length} 字，已自動收入錯題本）
              </h3>
              <div className="max-h-40 space-y-1.5 overflow-y-auto pr-1">
                {missedWords.map((w) => (
                  <div
                    key={w.id}
                    className="flex items-center justify-between gap-2 rounded-xl border border-rose-200/70 bg-rose-50/40 px-3 py-2 text-xs dark:border-rose-900/50 dark:bg-rose-950/20"
                  >
                    <div className="truncate">
                      <span className="font-bold text-slate-900 dark:text-white">{w.word}</span>
                      <span className="ml-1.5 text-slate-400">{w.pos}</span>
                      <span className="ml-2 text-slate-600 dark:text-slate-300">{w.meaning}</span>
                    </div>
                    <SpeakButton text={w.word} />
                  </div>
                ))}
              </div>
            </div>
          )}

          <div className="mt-6 flex gap-3">
            <button
              type="button"
              onClick={handleRestart}
              className="inline-flex flex-1 items-center justify-center gap-2 rounded-2xl bg-gradient-to-r from-sky-600 to-teal-600 py-3 text-sm font-bold text-white shadow-sm transition hover:from-sky-700 hover:to-teal-700"
            >
              <RotateCcw className="h-4 w-4" />
              再戰一局
            </button>
            <button
              type="button"
              onClick={onExit}
              className="rounded-2xl border border-slate-200 px-5 py-3 text-sm font-semibold text-slate-700 hover:bg-slate-50 dark:border-slate-700 dark:text-slate-200 dark:hover:bg-slate-800"
            >
              返回大廳
            </button>
          </div>
        </div>
      </div>
    );
  }

  return (
    <div className="mx-auto flex h-[100dvh] w-full max-w-2xl flex-col gap-3 overflow-hidden px-3.5 pt-[max(0.625rem,env(safe-area-inset-top))] pb-[max(0.875rem,env(safe-area-inset-bottom))] sm:px-6 sm:pt-4 sm:pb-5">
      {/* Compact Top Header */}
      <div className="flex shrink-0 items-center justify-between gap-2">
        <button
          type="button"
          onClick={onExit}
          className="inline-flex h-8 items-center gap-1 rounded-lg border border-slate-200 bg-white px-2.5 text-xs font-semibold text-slate-600 hover:bg-slate-50 dark:border-slate-700 dark:bg-[#111E33] dark:text-slate-300"
        >
          <X className="h-4 w-4" />
          撤退
        </button>

        <span className="truncate rounded-full bg-sky-100 px-3 py-1 text-xs font-bold text-sky-800 dark:bg-sky-950 dark:text-sky-300">
          {aiCfg.name} · {poolLabel}
        </span>

        <span className="inline-flex items-center gap-1 rounded-lg bg-teal-50 px-2.5 py-1 text-xs font-extrabold text-teal-700 dark:bg-teal-950/60 dark:text-teal-300">
          <Flame className="h-3.5 w-3.5" />
          {combo} 連擊
        </span>
      </div>

      {/* HP Battle Stage (Avatars + Dynamic HP Bars + Damage Popups) */}
      <div className="relative shrink-0 overflow-hidden rounded-3xl border border-sky-500/30 bg-gradient-to-br from-[#081222] via-[#0E2038] to-[#081A24] p-4 text-white shadow-lg">
        <div className="grid grid-cols-11 items-center gap-2">
          {/* Player Side */}
          <div className="col-span-4 flex flex-col items-center">
            <div
              key={`p-${combatLog?.key ?? 0}`}
              className={`relative h-16 w-16 overflow-hidden rounded-2xl ring-2 sm:h-20 sm:w-20 ${
                combo >= 3
                  ? 'ring-teal-400 shadow-[0_0_20px_rgba(45,212,191,0.55)]'
                  : 'ring-sky-400/50'
              } ${
                combatLog?.actor === 'player'
                  ? 'animate-lunge-right'
                  : combatLog?.actor === 'enemy'
                    ? 'animate-hit-shake'
                    : ''
              }`}
            >
              <img src={playerHero.image} alt={playerName} className="h-full w-full object-cover" />
            </div>
            <p className="mt-1.5 max-w-full truncate text-xs font-extrabold text-sky-100">
              {playerName}
            </p>
            <div className="mt-1 w-full">
              <div className="h-2.5 w-full overflow-hidden rounded-full bg-slate-800">
                <div
                  className={`h-full rounded-full transition-all duration-300 ${
                    playerHpPct > 35 ? 'bg-gradient-to-r from-teal-400 to-emerald-400' : 'bg-rose-500'
                  }`}
                  style={{ width: `${playerHpPct}%` }}
                />
              </div>
              <p className="mt-0.5 flex items-center justify-center gap-1 font-mono text-[11px] font-bold text-teal-300">
                <Heart className="h-3 w-3 fill-current" />
                {playerHp} / {playerMaxHp}
              </p>
            </div>
          </div>

          {/* Center Clash & Damage Popup */}
          <div className="relative col-span-3 flex h-20 flex-col items-center justify-center">
            {combatLog ? (
              <div
                key={`log-${combatLog.key}`}
                className="animate-dmg-pop flex flex-col items-center whitespace-nowrap"
              >
                <span
                  className={`font-mono text-2xl font-black ${
                    combatLog.actor === 'player'
                      ? combatLog.isCrit
                        ? 'text-teal-300 drop-shadow-[0_0_12px_rgba(45,212,191,0.9)]'
                        : 'text-sky-200'
                      : 'text-rose-400 drop-shadow-[0_0_10px_rgba(244,63,94,0.85)]'
                  }`}
                >
                  -{combatLog.damage} HP
                </span>
                <span className="rounded bg-slate-950/85 px-1.5 py-0.5 text-[10px] font-bold text-slate-100">
                  {combatLog.actor === 'player' ? '⚡ ' : '💥 '}
                  {combatLog.tag}
                </span>
              </div>
            ) : (
              <span className="rounded-full border border-sky-400/40 bg-sky-950/70 px-3 py-1 text-xs font-black tracking-widest text-sky-200">
                VS
              </span>
            )}
          </div>

          {/* Enemy AI Side */}
          <div className="col-span-4 flex flex-col items-center">
            <div
              key={`e-${combatLog?.key ?? 0}`}
              className={`relative h-16 w-16 overflow-hidden rounded-2xl ring-2 ring-rose-400/50 sm:h-20 sm:w-20 ${
                combatLog?.actor === 'enemy'
                  ? 'animate-lunge-left'
                  : combatLog?.actor === 'player'
                    ? 'animate-hit-shake'
                    : ''
              }`}
            >
              <img
                src={BOSS_AVATAR_IMAGE}
                alt={aiCfg.enemyName}
                className="h-full w-full object-cover"
              />
            </div>
            <p className="mt-1.5 max-w-full truncate text-xs font-extrabold text-rose-100">
              {aiCfg.enemyName}
            </p>
            <div className="mt-1 w-full">
              <div className="h-2.5 w-full overflow-hidden rounded-full bg-slate-800">
                <div
                  className="h-full rounded-full bg-gradient-to-r from-rose-500 to-orange-400 transition-all duration-300"
                  style={{ width: `${enemyHpPct}%` }}
                />
              </div>
              <p className="mt-0.5 flex items-center justify-center gap-1 font-mono text-[11px] font-bold text-rose-300">
                <Heart className="h-3 w-3 fill-current" />
                {enemyHp} / {enemyMaxHp}
              </p>
            </div>
          </div>
        </div>
      </div>

      {/* Countdown Timer Bar + Question Card */}
      <div className="flex min-h-0 flex-1 flex-col overflow-y-auto overscroll-contain rounded-3xl border border-slate-200/90 bg-white p-5 shadow-sm dark:border-slate-800 dark:bg-[#111E33]">
        {/* 10s Countdown Bar */}
        <div className="mb-4 shrink-0">
          <div className="mb-1 flex items-center justify-between text-[11px] font-bold">
            <span className="inline-flex items-center gap-1 text-slate-500 dark:text-slate-400">
              <Zap className="h-3.5 w-3.5 text-sky-500" />
              {question.direction === 'cloze'
                ? '例句克漏字出招'
                : question.direction === 'en-to-zh'
                  ? '英選中出招'
                  : '中選英出招'}
            </span>
            <span
              className={`inline-flex items-center gap-1 font-mono ${
                remainingMs <= 3000
                  ? 'animate-pulse text-rose-600 dark:text-rose-400'
                  : 'text-sky-600 dark:text-sky-400'
              }`}
            >
              <Clock className="h-3.5 w-3.5" />
              {(remainingMs / 1000).toFixed(1)}s
            </span>
          </div>
          <div className="h-1.5 w-full overflow-hidden rounded-full bg-slate-100 dark:bg-slate-800">
            <div
              className={`h-full rounded-full transition-all duration-100 ${
                remainingMs <= 3000 ? 'bg-rose-500' : 'bg-gradient-to-r from-sky-500 to-teal-400'
              }`}
              style={{ width: `${timerPct}%` }}
            />
          </div>
        </div>

        {/* Question Prompt */}
        <div className="my-auto text-center">
          <div className="flex items-center justify-center gap-2">
            <span className="rounded-md bg-sky-100 px-2 py-0.5 text-[11px] font-bold text-sky-700 dark:bg-sky-950 dark:text-sky-300">
              L{question.target.level}
            </span>
            <span className="rounded-md bg-slate-100 px-2 py-0.5 text-[11px] font-medium text-slate-600 dark:bg-slate-800 dark:text-slate-300">
              {question.target.pos}
            </span>
          </div>

          {question.direction === 'cloze' && question.clozeSentence ? (
            <p className="mt-3 text-base leading-relaxed font-extrabold text-slate-900 sm:text-xl dark:text-white">
              {question.clozeSentence}
            </p>
          ) : question.direction === 'en-to-zh' ? (
            <div className="mt-3 flex flex-col items-center">
              <h2 className="break-words text-3xl font-extrabold text-slate-900 sm:text-4xl dark:text-white">
                {question.target.word}
              </h2>
              <div className="mt-1.5 flex items-center gap-2">
                {question.target.phonetic && (
                  <span className="font-mono text-xs text-slate-400">
                    {question.target.phonetic}
                  </span>
                )}
                <SpeakButton text={question.target.word} />
              </div>
            </div>
          ) : (
            <h2 className="mt-3 text-2xl font-extrabold text-slate-900 sm:text-3xl dark:text-white">
              {question.target.meaning}
            </h2>
          )}
        </div>

        {/* 4 Battle Options */}
        <div className="mt-5 grid shrink-0 gap-2.5 sm:grid-cols-2">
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

        {lockedOptionId !== null && lockedOptionId !== question.target.id && (
          <p className="mt-2.5 flex shrink-0 items-center justify-center gap-1.5 text-xs font-bold text-rose-600 dark:text-rose-400">
            <ShieldAlert className="h-3.5 w-3.5" />
            受到反擊！正解：{question.target.word}（{question.target.meaning}）— 已收入錯題本
          </p>
        )}
      </div>
    </div>
  );
};
