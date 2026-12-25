import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  ArrowLeft,
  Check,
  Clock,
  Copy,
  Crown,
  Flame,
  Flag,
  Link2,
  Play,
  ShieldAlert,
  Swords,
  Users,
  Zap,
} from 'lucide-react';
import { useApp } from '../../context/AppContext';
import {
  finishOnlineBattleRoom,
  recordOnlineBattleHit,
  startOnlineBattleRoom,
  subscribeBattleRoom,
} from '../../services/battleService';
import type { BattleRoom } from '../../types';
import {
  calculateBattleDamage,
  calculateHpBattleDamage,
  generateBattleQuestion,
  getRankTier,
  type BattleQuestion,
  type DamageCalculation,
} from '../../utils/battleEngine';
import { SpeakButton } from '../common/SpeakButton';
import { BattleStageVisual } from './BattleStageVisual';

interface OnlineBattleRoomViewProps {
  roomCode: string;
  myUid: string;
  onExit: () => void;
}

const HP_TURN_LIMIT_MS = 10_000;

export const OnlineBattleRoomView: React.FC<OnlineBattleRoomViewProps> = ({
  roomCode,
  myUid,
  onExit,
}) => {
  const { recordBattleResult, recordBattleMistakeByWord, setIsImmersiveMode, pushToast } = useApp();

  const [room, setRoom] = useState<BattleRoom | null>(null);
  const [roomError, setRoomError] = useState<string | null>(null);
  const [copiedCode, setCopiedCode] = useState(false);
  const [copiedLink, setCopiedLink] = useState(false);

  const [question, setQuestion] = useState<BattleQuestion | null>(null);
  const [recentIds, setRecentIds] = useState<string[]>([]);
  const [questionStartMs, setQuestionStartMs] = useState<number>(Date.now());
  const [elapsedMs, setElapsedMs] = useState<number>(0);
  const [lockedOptionId, setLockedOptionId] = useState<string | null>(null);
  const [localHitNote, setLocalHitNote] = useState<{
    isCorrect: boolean;
    dmg?: DamageCalculation;
    answerText: string;
  } | null>(null);

  const [claimedResult, setClaimedResult] = useState<{
    rpDelta: number;
    newRp: number;
    promotedTierName?: string;
    placement: number;
  } | null>(null);

  const hasClaimedRef = useRef(false);

  // Full-screen immersive mode while in online battle room
  useEffect(() => {
    setIsImmersiveMode(true);
    const prev = document.body.style.overflow;
    document.body.style.overflow = 'hidden';
    return () => {
      setIsImmersiveMode(false);
      document.body.style.overflow = prev;
    };
  }, [setIsImmersiveMode]);

  useEffect(() => {
    const unsub = subscribeBattleRoom(
      roomCode,
      (nextRoom) => {
        if (!nextRoom) {
          setRoomError('此房間已關閉或不存在。');
          return;
        }
        setRoom(nextRoom);
        setRoomError(null);
      },
      (err) => {
        setRoomError(err.message || '連線房間失敗，請確認 Firestore 安全規則。');
      }
    );
    return () => unsub();
  }, [roomCode]);

  const isHpMode = room?.rule === 'hp-ko';

  useEffect(() => {
    if (room?.status === 'playing' && !question) {
      const firstQ = generateBattleQuestion(room.direction, [], undefined, true);
      setQuestion(firstQ);
      setRecentIds([firstQ.target.id]);
      setQuestionStartMs(Date.now());
      setElapsedMs(0);
    }
  }, [room?.status, room?.direction, question]);

  const sortedPlayers = useMemo(() => {
    if (!room) return [];
    return Object.values(room.players).sort((a, b) => {
      if (room.rule === 'hp-ko' && room.mode === 'duel-1v1') {
        return b.hp - a.hp || b.totalDamage - a.totalDamage;
      }
      return b.totalDamage - a.totalDamage || b.maxCombo - a.maxCombo;
    });
  }, [room]);

  const myPlayer = room?.players[myUid];
  const isHost = room?.hostUid === myUid;

  useEffect(() => {
    if (!room || room.status !== 'finished' || !myPlayer || hasClaimedRef.current) return;
    hasClaimedRef.current = true;

    const placement = Math.max(
      1,
      sortedPlayers.findIndex((p) => p.uid === myUid) + 1
    );
    const isWin =
      room.winnerUid === myUid ||
      (!room.winnerUid && placement === 1 && sortedPlayers.length > 1);
    const opponent = sortedPlayers.find((p) => p.uid !== myUid);

    const summary = recordBattleResult({
      mode: room.mode,
      result: sortedPlayers.length <= 1 ? 'completed' : isWin ? 'win' : 'loss',
      totalDamage: myPlayer.totalDamage,
      correctCount: myPlayer.correctCount,
      wrongCount: myPlayer.wrongCount,
      maxCombo: myPlayer.maxCombo,
      opponentName:
        room.mode === 'duel-1v1'
          ? opponent?.displayName || '好友對手'
          : `${sortedPlayers.length} 人混戰第 ${placement} 名`,
      placement,
      playerCount: sortedPlayers.length,
    });

    setClaimedResult({ ...summary, placement });
    if (summary.promotedTierName) {
      pushToast(`恭喜晉升段位：${summary.promotedTierName}！`, 'success');
    }
  }, [room, myPlayer, sortedPlayers, myUid, recordBattleResult, pushToast]);

  const handleCopyCode = async () => {
    try {
      await navigator.clipboard.writeText(roomCode);
      setCopiedCode(true);
      pushToast(`已複製房間代碼 ${roomCode}！`, 'success');
      window.setTimeout(() => setCopiedCode(false), 2400);
    } catch {
      pushToast(`房間代碼：${roomCode}`, 'info');
    }
  };

  const handleCopyInviteLink = async () => {
    const inviteUrl = `${window.location.origin}${window.location.pathname}?room=${roomCode}`;
    try {
      await navigator.clipboard.writeText(inviteUrl);
      setCopiedLink(true);
      pushToast('已複製好友邀請連結！對方點開即可自動填入房號加入。', 'success');
      window.setTimeout(() => setCopiedLink(false), 2400);
    } catch {
      pushToast(inviteUrl, 'info');
    }
  };

  const handleStartMatch = async () => {
    if (!room) return;
    try {
      await startOnlineBattleRoom(room.roomCode);
    } catch (err) {
      pushToast(err instanceof Error ? err.message : '無法開始對戰', 'error');
    }
  };

  const handleEndMatch = async () => {
    if (!room) return;
    const leader = sortedPlayers[0];
    try {
      await finishOnlineBattleRoom(room.roomCode, leader?.uid);
    } catch (err) {
      pushToast(err instanceof Error ? err.message : '無法結算房間', 'error');
    }
  };

  const handlePickOption = useCallback(
    async (optionId: string) => {
      if (!room || !myPlayer || !question || room.status !== 'playing' || lockedOptionId !== null) {
        return;
      }
      setLockedOptionId(optionId);
      const responseMs = Math.max(100, Date.now() - questionStartMs);
      const isCorrect = optionId === question.target.id;

      let nextState = { ...myPlayer };
      let damageDealt = 0;
      let selfDamage = 0;
      let eventPayload: BattleRoom['lastEvent'] = undefined;

      if (isCorrect) {
        const nextCorrect = myPlayer.correctCount + 1;
        const nextCombo = myPlayer.combo + 1;
        const nextMaxCombo = Math.max(myPlayer.maxCombo, nextCombo);
        const dmg =
          room.rule === 'hp-ko'
            ? calculateHpBattleDamage(responseMs, nextCombo)
            : calculateBattleDamage(responseMs, nextCorrect, nextCombo);
        damageDealt = dmg.damage;

        nextState = {
          ...myPlayer,
          correctCount: nextCorrect,
          combo: nextCombo,
          maxCombo: nextMaxCombo,
          totalDamage: myPlayer.totalDamage + dmg.damage,
          lastDamage: dmg.damage,
          lastHitAt: Date.now(),
        };

        eventPayload = {
          uid: myUid,
          playerName: myPlayer.displayName,
          damage: dmg.damage,
          combo: nextCombo,
          speedTag: dmg.speedTag,
          isCrit: dmg.isCrit,
          ts: Date.now(),
        };

        setLocalHitNote({
          isCorrect: true,
          dmg,
          answerText: `${question.target.word}（${question.target.meaning}）`,
        });
      } else {
        selfDamage = room.rule === 'hp-ko' ? 12 : 0;
        nextState = {
          ...myPlayer,
          wrongCount: myPlayer.wrongCount + 1,
          combo: 0,
          lastDamage: 0,
          lastHitAt: Date.now(),
        };
        recordBattleMistakeByWord(question.target.word);
        setLocalHitNote({
          isCorrect: false,
          answerText: `${question.target.word}（${question.target.meaning}）`,
        });
      }

      try {
        await recordOnlineBattleHit({
          room,
          attackerUid: myUid,
          attackerState: nextState,
          damageDealt,
          selfDamage,
          event: eventPayload,
        });
      } catch (err) {
        console.warn('[Battle] 同步出招失敗:', err);
      }

      const delay = isCorrect ? 380 : 950;
      window.setTimeout(() => {
        const nextQ = generateBattleQuestion(room.direction, recentIds, undefined, true);
        setQuestion(nextQ);
        setRecentIds((prev) => [...prev.slice(-24), nextQ.target.id]);
        setLockedOptionId(null);
        setQuestionStartMs(Date.now());
        setElapsedMs(0);
      }, delay);
    },
    [
      room,
      myPlayer,
      question,
      lockedOptionId,
      questionStartMs,
      myUid,
      recentIds,
      recordBattleMistakeByWord,
    ]
  );

  // Live speed / 10s HP countdown timer
  useEffect(() => {
    if (room?.status !== 'playing' || lockedOptionId !== null) return;
    const id = window.setInterval(() => {
      const nextElapsed = Date.now() - questionStartMs;
      setElapsedMs(nextElapsed);
      if (room.rule === 'hp-ko' && nextElapsed >= HP_TURN_LIMIT_MS) {
        void handlePickOption('__TIMEOUT__');
      }
    }, 80);
    return () => window.clearInterval(id);
  }, [room?.status, room?.rule, lockedOptionId, questionStartMs, handlePickOption]);

  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if (room?.status !== 'playing' || !question || lockedOptionId !== null) return;
      const num = Number(e.key);
      if (num >= 1 && num <= question.options.length) {
        e.preventDefault();
        void handlePickOption(question.options[num - 1].id);
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [room?.status, question, lockedOptionId, handlePickOption]);

  if (roomError) {
    return (
      <div className="mx-auto flex h-[100dvh] max-w-lg items-center justify-center p-4">
        <div className="w-full rounded-2xl border border-rose-200 bg-white p-6 text-center dark:border-rose-900/60 dark:bg-[#111E33]">
          <p className="text-sm font-bold text-rose-600 dark:text-rose-400">{roomError}</p>
          <button
            type="button"
            onClick={onExit}
            className="mt-4 rounded-xl bg-sky-600 px-4 py-2 text-sm font-semibold text-white"
          >
            返回對戰大廳
          </button>
        </div>
      </div>
    );
  }

  if (!room) {
    return (
      <div className="mx-auto flex h-[100dvh] max-w-lg items-center justify-center p-4">
        <div className="w-full rounded-2xl border border-slate-200 bg-white p-8 text-center text-sm text-slate-500 dark:border-slate-800 dark:bg-[#111E33] dark:text-slate-400">
          正在連線至房間 {roomCode}...
        </div>
      </div>
    );
  }

  // WAITING LOBBY
  if (room.status === 'waiting') {
    const canStart = sortedPlayers.length >= 2;
    return (
      <div className="mx-auto flex h-[100dvh] max-w-xl flex-col overflow-y-auto px-4 pt-[max(1rem,env(safe-area-inset-top))] pb-[max(1.25rem,env(safe-area-inset-bottom))]">
        <div className="mb-3 shrink-0">
          <button
            type="button"
            onClick={onExit}
            className="inline-flex items-center gap-1.5 rounded-xl border border-slate-200 bg-white px-3 py-1.5 text-xs font-semibold text-slate-600 hover:bg-slate-50 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-300"
          >
            <ArrowLeft className="h-3.5 w-3.5" />
            離開房間
          </button>
        </div>

        <div className="rounded-3xl border border-slate-200/90 bg-white p-6 text-center shadow-sm dark:border-slate-800 dark:bg-[#111E33]">
          <span className="inline-flex items-center gap-1.5 rounded-full bg-sky-50 px-3 py-1 text-xs font-bold text-sky-700 dark:bg-sky-950 dark:text-sky-300">
            <Swords className="h-3.5 w-3.5" />
            {room.mode === 'duel-1v1' ? '1v1 好友即時 PK' : `多人大亂鬥（最多 ${room.maxPlayers} 人）`} ·{' '}
            {room.rule === 'hp-ko' ? `${room.initialHp} HP 死鬥制` : '無限激鬥制'}
          </span>

          <p className="mt-4 text-xs font-medium text-slate-500 dark:text-slate-400">
            把房號或專屬邀請連結傳給同學，對方點開就能直接加入！
          </p>
          <div className="mt-2 flex items-center justify-center gap-2">
            <span className="rounded-2xl border border-sky-200 bg-sky-50/70 px-6 py-3 font-mono text-3xl font-extrabold tracking-[0.22em] text-sky-700 dark:border-sky-800 dark:bg-sky-950/60 dark:text-sky-300">
              {room.roomCode}
            </span>
            <button
              type="button"
              onClick={handleCopyCode}
              className="flex h-13 w-13 items-center justify-center rounded-2xl bg-sky-600 text-white shadow-xs transition hover:bg-sky-700"
              title="複製房號"
            >
              {copiedCode ? <Check className="h-5 w-5" /> : <Copy className="h-5 w-5" />}
            </button>
          </div>

          <button
            type="button"
            onClick={handleCopyInviteLink}
            className="mt-3 inline-flex items-center gap-1.5 rounded-xl border border-teal-200 bg-teal-50 px-4 py-2 text-xs font-bold text-teal-700 transition hover:bg-teal-100 dark:border-teal-800 dark:bg-teal-950/50 dark:text-teal-300"
          >
            {copiedLink ? <Check className="h-3.5 w-3.5" /> : <Link2 className="h-3.5 w-3.5" />}
            {copiedLink ? '已複製邀請連結！' : '一鍵複製好友邀請連結'}
          </button>

          {/* Joined Players */}
          <div className="mt-6 text-left">
            <h3 className="mb-2.5 flex items-center justify-between text-xs font-bold text-slate-500 uppercase dark:text-slate-400">
              <span className="flex items-center gap-1.5">
                <Users className="h-4 w-4 text-sky-500" />
                已加入玩家 ({sortedPlayers.length} / {room.maxPlayers})
              </span>
              <span>即時 HP 同步</span>
            </h3>

            <div className="space-y-2">
              {sortedPlayers.map((p) => {
                const tier = getRankTier(p.rp).current;
                return (
                  <div
                    key={p.uid}
                    className="flex items-center justify-between rounded-xl border border-slate-200/80 bg-slate-50/70 px-3.5 py-2.5 dark:border-slate-800 dark:bg-slate-800/50"
                  >
                    <div className="flex items-center gap-2.5">
                      {p.photoURL ? (
                        <img
                          src={p.photoURL}
                          alt={p.displayName}
                          className="h-8 w-8 rounded-full object-cover"
                          referrerPolicy="no-referrer"
                        />
                      ) : (
                        <div className="flex h-8 w-8 items-center justify-center rounded-full bg-gradient-to-br from-sky-600 to-teal-500 text-xs font-bold text-white">
                          {p.displayName.slice(0, 1).toUpperCase()}
                        </div>
                      )}
                      <div>
                        <p className="text-sm font-bold text-slate-900 dark:text-white">
                          {p.displayName}{' '}
                          {p.uid === room.hostUid && (
                            <span className="ml-1 rounded bg-sky-100 px-1.5 py-0.5 text-[10px] font-bold text-sky-700 dark:bg-sky-950 dark:text-sky-300">
                              房主
                            </span>
                          )}
                        </p>
                        <p className="text-[11px] text-slate-500 dark:text-slate-400">
                          {tier.badgeEmoji} {tier.name} · {p.rp} RP
                        </p>
                      </div>
                    </div>
                    <span className="text-xs font-semibold text-teal-600 dark:text-teal-400">
                      準備就緒
                    </span>
                  </div>
                );
              })}
            </div>
          </div>

          <div className="mt-6">
            {isHost ? (
              <button
                type="button"
                onClick={handleStartMatch}
                className="inline-flex w-full items-center justify-center gap-2 rounded-2xl bg-gradient-to-r from-sky-600 to-teal-600 py-3.5 text-sm font-bold text-white shadow-sm transition hover:from-sky-700 hover:to-teal-700"
              >
                <Play className="h-4 w-4 fill-current" />
                {canStart ? '立即開始對戰！' : '立即開始（亦可等同學加入）'}
              </button>
            ) : (
              <div className="rounded-xl bg-slate-100 py-3 text-xs font-semibold text-slate-500 dark:bg-slate-800 dark:text-slate-300">
                等待房主按下「開始對戰」...
              </div>
            )}
          </div>
        </div>
      </div>
    );
  }

  // FINISHED SCOREBOARD
  if (room.status === 'finished') {
    const winner = sortedPlayers[0];
    return (
      <div className="mx-auto flex h-[100dvh] max-w-2xl flex-col overflow-y-auto px-4 pt-[max(1rem,env(safe-area-inset-top))] pb-[max(1.25rem,env(safe-area-inset-bottom))]">
        <div className="my-auto rounded-3xl border border-slate-200/90 bg-white p-6 text-center shadow-sm dark:border-slate-800 dark:bg-[#111E33]">
          <div className="mx-auto mb-3 flex h-14 w-14 items-center justify-center rounded-2xl bg-gradient-to-br from-sky-600 to-teal-500 text-white shadow-md">
            <Crown className="h-7 w-7" />
          </div>
          <p className="text-xs font-bold tracking-wide text-sky-600 uppercase dark:text-sky-400">
            對戰結束 · 即時戰報
          </p>
          <h2 className="mt-1 text-2xl font-extrabold text-slate-900 dark:text-white">
            {winner ? `🏆 ${winner.displayName} 奪得本場冠軍！` : '本場對戰已結算'}
          </h2>

          {claimedResult && (
            <div className="mt-4 inline-flex flex-wrap items-center justify-center gap-2 rounded-2xl border border-sky-200 bg-sky-50 px-4 py-2 text-sm font-bold text-sky-700 dark:border-sky-800 dark:bg-sky-950/60 dark:text-sky-300">
              <span>第 {claimedResult.placement} 名</span>
              <span>·</span>
              <span>
                排位積分{' '}
                {claimedResult.rpDelta >= 0 ? `+${claimedResult.rpDelta}` : claimedResult.rpDelta} RP
              </span>
              <span>（總分 {claimedResult.newRp} RP）</span>
            </div>
          )}

          <div className="mt-6 space-y-2.5 text-left">
            {sortedPlayers.map((p, idx) => (
              <div
                key={p.uid}
                className={`flex items-center justify-between gap-3 rounded-2xl border p-3.5 ${
                  idx === 0
                    ? 'border-teal-300 bg-teal-50/50 dark:border-teal-800 dark:bg-teal-950/30'
                    : 'border-slate-200/80 bg-slate-50/50 dark:border-slate-800 dark:bg-slate-800/40'
                }`}
              >
                <div className="flex items-center gap-3">
                  <span className="flex h-7 w-7 items-center justify-center rounded-lg bg-slate-200/80 text-xs font-extrabold text-slate-700 dark:bg-slate-700 dark:text-slate-200">
                    #{idx + 1}
                  </span>
                  <div>
                    <p className="text-sm font-bold text-slate-900 dark:text-white">
                      {p.displayName} {p.uid === myUid && '(你)'}
                    </p>
                    <p className="text-xs text-slate-500 dark:text-slate-400">
                      答對 {p.correctCount} 題 · 最高連擊 {p.maxCombo}
                    </p>
                  </div>
                </div>
                <div className="text-right">
                  <p className="text-base font-extrabold text-sky-600 dark:text-sky-400">
                    {p.totalDamage.toLocaleString()} DMG
                  </p>
                  {room.rule === 'hp-ko' && (
                    <p className="text-[11px] text-slate-400">
                      剩餘 {p.hp} / {p.maxHp} HP
                    </p>
                  )}
                </div>
              </div>
            ))}
          </div>

          <button
            type="button"
            onClick={onExit}
            className="mt-6 inline-flex w-full items-center justify-center rounded-2xl bg-sky-600 py-3 text-sm font-bold text-white transition hover:bg-sky-700"
          >
            返回對戰大廳
          </button>
        </div>
      </div>
    );
  }

  // PLAYING STATE (Full-Screen Immersive)
  const remainingMs = Math.max(0, HP_TURN_LIMIT_MS - elapsedMs);
  const timerPct = Math.round((remainingMs / HP_TURN_LIMIT_MS) * 100);
  const sec = elapsedMs / 1000;
  const speedTag =
    sec <= 2.2 ? '⚡ 極速暴擊' : sec <= 4.0 ? '💨 迅捷連擊' : '🎯 精準命中';

  return (
    <div className="mx-auto flex h-[100dvh] w-full max-w-3xl flex-col gap-3 overflow-hidden px-3.5 pt-[max(0.625rem,env(safe-area-inset-top))] pb-[max(0.875rem,env(safe-area-inset-bottom))] sm:px-6 sm:pt-4 sm:pb-5">
      {/* Header Bar */}
      <div className="flex shrink-0 flex-wrap items-center justify-between gap-2">
        <div className="flex items-center gap-2">
          <span className="rounded-xl bg-sky-100 px-2.5 py-1 font-mono text-xs font-bold text-sky-800 dark:bg-sky-950 dark:text-sky-300">
            房號 {room.roomCode}
          </span>
          <span className="text-xs font-semibold text-slate-500 dark:text-slate-400">
            {isHpMode ? `${room.initialHp} HP 制對決` : '無限激鬥制'}
          </span>
        </div>

        <div className="flex items-center gap-2">
          {isHost && (
            <button
              type="button"
              onClick={handleEndMatch}
              className="inline-flex items-center gap-1 rounded-xl bg-teal-600 px-3 py-1.5 text-xs font-bold text-white transition hover:bg-teal-700"
            >
              <Flag className="h-3.5 w-3.5" />
              結算
            </button>
          )}
          <button
            type="button"
            onClick={onExit}
            className="rounded-xl border border-slate-200 bg-white px-3 py-1.5 text-xs font-semibold text-slate-600 hover:bg-slate-50 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-300"
          >
            離開
          </button>
        </div>
      </div>

      {/* 2.5D Animated Battle Stage */}
      <div className="shrink-0">
        {room.mode === 'duel-1v1' && myPlayer ? (
          <BattleStageVisual
            variant="duel-1v1"
            leftPlayer={myPlayer}
            rightPlayer={sortedPlayers.find((p) => p.uid !== myUid)}
            showHp={isHpMode}
            lastEvent={room.lastEvent}
          />
        ) : (
          <BattleStageVisual
            variant="brawl"
            players={sortedPlayers}
            myUid={myUid}
            lastEvent={room.lastEvent}
          />
        )}
      </div>

      {/* Question Card */}
      {question && (
        <div className="flex min-h-0 flex-1 flex-col overflow-y-auto overscroll-contain rounded-3xl border border-slate-200/90 bg-white p-5 shadow-sm dark:border-slate-800 dark:bg-[#111E33]">
          <div className="mb-3 shrink-0">
            <div className="mb-1 flex items-center justify-between text-xs font-bold">
              <span className="flex items-center gap-1.5 text-slate-600 dark:text-slate-300">
                <Zap className="h-3.5 w-3.5 text-sky-500" />
                連擊{' '}
                <strong className="inline-flex items-center gap-0.5 text-teal-600 dark:text-teal-400">
                  <Flame className="h-3.5 w-3.5" />
                  {myPlayer?.combo ?? 0}
                </strong>
              </span>
              {isHpMode ? (
                <span
                  className={`inline-flex items-center gap-1 font-mono ${
                    remainingMs <= 3000 ? 'animate-pulse text-rose-600' : 'text-sky-600 dark:text-sky-400'
                  }`}
                >
                  <Clock className="h-3.5 w-3.5" />
                  {(remainingMs / 1000).toFixed(1)}s
                </span>
              ) : (
                <span className="font-mono text-sky-600 dark:text-sky-400">
                  {sec.toFixed(1)}s · {speedTag}
                </span>
              )}
            </div>
            {isHpMode && (
              <div className="h-1.5 w-full overflow-hidden rounded-full bg-slate-100 dark:bg-slate-800">
                <div
                  className={`h-full rounded-full transition-all duration-100 ${
                    remainingMs <= 3000 ? 'bg-rose-500' : 'bg-gradient-to-r from-sky-500 to-teal-400'
                  }`}
                  style={{ width: `${timerPct}%` }}
                />
              </div>
            )}
          </div>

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
                <h2 className="text-3xl font-extrabold text-slate-900 sm:text-4xl dark:text-white">
                  {question.target.word}
                </h2>
                <div className="mt-1.5 flex items-center gap-2">
                  <span className="font-mono text-xs text-slate-400">
                    {question.target.phonetic}
                  </span>
                  <SpeakButton text={question.target.word} />
                </div>
              </div>
            ) : (
              <h2 className="mt-3 text-2xl font-extrabold text-slate-900 sm:text-3xl dark:text-white">
                {question.target.meaning}
              </h2>
            )}
          </div>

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
                  onClick={() => void handlePickOption(opt.id)}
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

          {localHitNote && !localHitNote.isCorrect && (
            <p className="mt-2.5 flex shrink-0 items-center justify-center gap-1.5 text-xs font-semibold text-rose-600 dark:text-rose-400">
              <ShieldAlert className="h-3.5 w-3.5" />
              {isHpMode ? '受到 -12 HP 反擊！' : '連擊歸零！'}正解：{localHitNote.answerText}
              （已收錄錯題本）
            </p>
          )}
        </div>
      )}
    </div>
  );
};
