import React, { useEffect, useMemo, useState } from 'react';
import {
  Bot,
  Crown,
  Flame,
  Heart,
  Infinity as InfinityIcon,
  LogIn,
  Play,
  Swords,
  Trophy,
  Users,
  Zap,
} from 'lucide-react';
import { useApp } from '../../context/AppContext';
import { BATTLE_AVATARS } from '../../data/battleAvatars';
import { createOnlineBattleRoom, joinOnlineBattleRoom } from '../../services/battleService';
import type {
  BattleDifficulty,
  BattleDirection,
  BattleVocabScope,
} from '../../types';
import {
  AI_DIFFICULTY_CONFIGS,
  BATTLE_VOCAB_4000_5000,
  getRankTier,
  vocabWordsToBattleWords,
} from '../../utils/battleEngine';
import { EndlessRankedBattle } from './EndlessRankedBattle';
import { OnlineBattleRoomView } from './OnlineBattleRoomView';
import { RankLeaderboardTab } from './RankLeaderboardTab';
import { SoloHpBattle } from './SoloHpBattle';

type ArenaSubTab = 'lobby' | 'leaderboard' | 'profile';

export const ArenaPage: React.FC = () => {
  const {
    data,
    user,
    vocab7000Words,
    wordMap,
    isFirebaseReady,
    pendingRoomCode,
    clearPendingRoomCode,
    loginWithGoogle,
    updateBattleAvatar,
    pushToast,
  } = useApp();

  const [subTab, setSubTab] = useState<ArenaSubTab>('lobby');
  const [direction, setDirection] = useState<BattleDirection>('mixed');
  const [initialHp, setInitialHp] = useState<number>(100);
  const [vocabScope, setVocabScope] = useState<BattleVocabScope>('battle-4000-5000');
  const [aiDifficulty, setAiDifficulty] = useState<BattleDifficulty>('medium');

  const [joinCode, setJoinCode] = useState('');
  const [busyAction, setBusyAction] = useState<string | null>(null);

  const [activeSoloHp, setActiveSoloHp] = useState(false);
  const [activeSoloEndless, setActiveSoloEndless] = useState(false);
  const [activeRoomCode, setActiveRoomCode] = useState<string | null>(null);

  // Auto-populate invite room code from URL (?room=XXXXXX)
  useEffect(() => {
    if (pendingRoomCode) {
      setJoinCode(pendingRoomCode);
      setSubTab('lobby');
      pushToast(`已偵測到好友邀請房號 ${pendingRoomCode}，點擊「加入房間」即可開打！`, 'info');
      clearPendingRoomCode();
    }
  }, [pendingRoomCode, clearPendingRoomCode, pushToast]);

  const myDisplayName =
    data.rankProfile.displayName?.trim() ||
    user?.displayName?.trim() ||
    user?.email?.split('@')[0] ||
    '匿名挑戰者';

  const tierInfo = getRankTier(data.rankProfile.rp);

  const resolvedBattlePool = useMemo(() => {
    if (vocabScope === 'vocab7000') {
      return {
        label: '7000單 L1–L6',
        words: vocabWordsToBattleWords(vocab7000Words),
      };
    }
    if (vocabScope === 'custom') {
      return {
        label: '我的筆記',
        words: vocabWordsToBattleWords(data.customWords),
      };
    }
    if (vocabScope === 'mistakes') {
      const mWords = Object.keys(data.mistakes)
        .map((id) => wordMap.get(id))
        .filter((w): w is NonNullable<typeof w> => Boolean(w));
      return {
        label: '錯題本',
        words: vocabWordsToBattleWords(mWords),
      };
    }
    return {
      label: '4000–5000單',
      words: BATTLE_VOCAB_4000_5000,
    };
  }, [vocabScope, vocab7000Words, data.customWords, data.mistakes, wordMap]);

  const handleStartSoloHp = () => {
    if (resolvedBattlePool.words.length < 4) {
      pushToast(`「${resolvedBattlePool.label}」至少需要 4 個單字才能開戰，已自動改用 4000–5000單。`, 'warning');
      setVocabScope('battle-4000-5000');
      return;
    }
    setActiveSoloHp(true);
  };

  const handleCreateRoom = async (mode: 'duel-1v1' | 'multiplayer-brawl') => {
    if (!isFirebaseReady || !user) {
      pushToast('請先登入 Google 帳號才能建立線上即時對戰房間！（未登入可先打單人 AI 實戰）', 'warning');
      return;
    }
    setBusyAction(mode);
    try {
      const room = await createOnlineBattleRoom({
        mode,
        rule: mode === 'duel-1v1' ? 'hp-ko' : 'endless',
        initialHp,
        direction,
        host: {
          uid: user.uid,
          displayName: myDisplayName,
          photoURL: user.photoURL || undefined,
          avatarId: data.rankProfile.avatarId || 'blade',
          rp: data.rankProfile.rp,
        },
      });
      setActiveRoomCode(room.roomCode);
      pushToast(`已建立 ${initialHp} HP 房間 ${room.roomCode}，快複製連結邀請同學！`, 'success');
    } catch (err) {
      const msg = err instanceof Error ? err.message : '建立房間失敗';
      if (msg.toLowerCase().includes('permission')) {
        pushToast('建立失敗：請先到「全站排行榜」分頁確認 Firestore 安全規則！', 'error');
        setSubTab('leaderboard');
      } else {
        pushToast(msg, 'error');
      }
    } finally {
      setBusyAction(null);
    }
  };

  const handleJoinRoom = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!joinCode.trim()) return;
    if (!isFirebaseReady || !user) {
      pushToast('請先登入 Google 帳號再加入線上房間！', 'warning');
      return;
    }
    setBusyAction('join');
    try {
      const room = await joinOnlineBattleRoom(joinCode, {
        uid: user.uid,
        displayName: myDisplayName,
        photoURL: user.photoURL || undefined,
        avatarId: data.rankProfile.avatarId || 'blade',
        rp: data.rankProfile.rp,
      });
      setActiveRoomCode(room.roomCode);
      setJoinCode('');
    } catch (err) {
      const msg = err instanceof Error ? err.message : '無法加入房間';
      if (msg.toLowerCase().includes('permission')) {
        pushToast('連線失敗：請先更新 Firestore 安全規則！', 'error');
        setSubTab('leaderboard');
      } else {
        pushToast(msg, 'error');
      }
    } finally {
      setBusyAction(null);
    }
  };

  // Active Immersive Battles
  if (activeSoloHp) {
    return (
      <SoloHpBattle
        difficulty={aiDifficulty}
        initialHp={initialHp}
        direction={direction}
        pool={resolvedBattlePool.words}
        poolLabel={resolvedBattlePool.label}
        onExit={() => setActiveSoloHp(false)}
      />
    );
  }

  if (activeSoloEndless) {
    return (
      <EndlessRankedBattle
        direction={direction}
        onExit={() => setActiveSoloEndless(false)}
      />
    );
  }

  if (activeRoomCode && user) {
    return (
      <OnlineBattleRoomView
        roomCode={activeRoomCode}
        myUid={user.uid}
        onExit={() => setActiveRoomCode(null)}
      />
    );
  }

  return (
    <div className="mx-auto max-w-5xl space-y-5">
      {/* Header + Rank Summary Pill */}
      <div className="flex flex-col justify-between gap-4 sm:flex-row sm:items-end">
        <div>
          <span className="inline-flex items-center gap-1.5 rounded-full bg-rose-100 px-3 py-1 text-xs font-bold text-rose-700 dark:bg-rose-950/70 dark:text-rose-300">
            <Heart className="h-3.5 w-3.5 fill-current" />
            預設規則：生命值上限（{initialHp} HP 制）單字戰爭
          </span>
          <h1 className="mt-2 text-2xl font-extrabold tracking-tight text-slate-900 dark:text-white">
            單字對戰大廳
          </h1>
          <p className="mt-1 text-sm text-slate-500 dark:text-slate-400">
            答對快狠準轟出暴擊扣敵方血量，答錯或超時遭反擊扣血並自動收錄錯題本，先歸零者落敗！
          </p>
        </div>

        <button
          type="button"
          onClick={() => setSubTab('profile')}
          className="flex items-center gap-3 self-start rounded-2xl border border-slate-200/90 bg-white px-4 py-2.5 text-left shadow-xs transition hover:border-sky-300 sm:self-auto dark:border-slate-800 dark:bg-[#111E33] dark:hover:border-sky-700"
        >
          <span className="text-2xl">{tierInfo.current.badgeEmoji}</span>
          <div>
            <p className="text-xs font-bold text-slate-900 dark:text-white">
              {tierInfo.current.name}
            </p>
            <p className="text-xs font-extrabold text-sky-600 dark:text-sky-400">
              {data.rankProfile.rp} RP
            </p>
          </div>
        </button>
      </div>

      {/* Sub-tabs */}
      <div className="inline-flex rounded-2xl border border-slate-200/90 bg-white p-1 shadow-xs dark:border-slate-800 dark:bg-[#111E33]">
        {[
          { id: 'lobby' as const, label: 'HP 對戰大廳', icon: Swords },
          { id: 'leaderboard' as const, label: '全站排行榜', icon: Crown },
          { id: 'profile' as const, label: '段位與戰績', icon: Trophy },
        ].map((tab) => {
          const Icon = tab.icon;
          const active = subTab === tab.id;
          return (
            <button
              key={tab.id}
              type="button"
              onClick={() => setSubTab(tab.id)}
              className={`inline-flex items-center gap-1.5 rounded-xl px-4 py-2 text-xs font-bold transition sm:text-sm ${
                active
                  ? 'bg-sky-600 text-white shadow-xs'
                  : 'text-slate-600 hover:text-slate-900 dark:text-slate-300 dark:hover:text-white'
              }`}
            >
              <Icon className="h-4 w-4" />
              {tab.label}
            </button>
          );
        })}
      </div>

      {subTab === 'lobby' && (
        <div className="space-y-5">
          {/* Pre-Match Configuration Bar: HP Limit + Vocab Scope + Direction */}
          <div className="rounded-2xl border border-slate-200/90 bg-white p-4 shadow-xs dark:border-slate-800 dark:bg-[#111E33]">
            <div className="grid gap-3 md:grid-cols-3">
              {/* HP Limit */}
              <div>
                <p className="mb-1.5 text-[11px] font-bold text-slate-500 uppercase dark:text-slate-400">
                  初始生命值上限
                </p>
                <div className="inline-flex w-full rounded-xl border border-slate-200 bg-slate-100/70 p-0.5 text-xs dark:border-slate-700 dark:bg-slate-800">
                  {[100, 150, 200].map((hp) => (
                    <button
                      key={hp}
                      type="button"
                      onClick={() => setInitialHp(hp)}
                      className={`flex-1 rounded-lg py-1.5 font-bold transition ${
                        initialHp === hp
                          ? 'bg-white text-rose-600 shadow-xs dark:bg-slate-700 dark:text-rose-300'
                          : 'text-slate-500 dark:text-slate-400'
                      }`}
                    >
                      {hp} HP
                    </button>
                  ))}
                </div>
              </div>

              {/* Vocab Scope */}
              <div>
                <p className="mb-1.5 text-[11px] font-bold text-slate-500 uppercase dark:text-slate-400">
                  對戰詞庫範圍
                </p>
                <select
                  value={vocabScope}
                  onChange={(e) => setVocabScope(e.target.value as BattleVocabScope)}
                  className="w-full rounded-xl border border-slate-200 bg-slate-50 px-3 py-1.5 text-xs font-bold text-slate-800 outline-none focus:border-sky-500 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-100"
                >
                  <option value="battle-4000-5000">
                    4000–5000單（{BATTLE_VOCAB_4000_5000.length} 字）
                  </option>
                  <option value="vocab7000">
                    7000單 L1–L6（{vocab7000Words.length} 字）
                  </option>
                  <option value="custom">
                    我的筆記（{data.customWords.length} 字）
                  </option>
                  <option value="mistakes">
                    錯題本實戰（{Object.keys(data.mistakes).length} 字）
                  </option>
                </select>
              </div>

              {/* Direction */}
              <div>
                <p className="mb-1.5 text-[11px] font-bold text-slate-500 uppercase dark:text-slate-400">
                  出題方向（含克漏字混出）
                </p>
                <div className="inline-flex w-full rounded-xl border border-slate-200 bg-slate-100/70 p-0.5 text-xs dark:border-slate-700 dark:bg-slate-800">
                  {(
                    [
                      { id: 'mixed', label: '混合' },
                      { id: 'en-to-zh', label: '英選中' },
                      { id: 'zh-to-en', label: '中選英' },
                    ] as const
                  ).map((d) => (
                    <button
                      key={d.id}
                      type="button"
                      onClick={() => setDirection(d.id)}
                      className={`flex-1 rounded-lg py-1.5 font-bold transition ${
                        direction === d.id
                          ? 'bg-white text-sky-700 shadow-xs dark:bg-slate-700 dark:text-sky-300'
                          : 'text-slate-500 dark:text-slate-400'
                      }`}
                    >
                      {d.label}
                    </button>
                  ))}
                </div>
              </div>
            </div>
          </div>

          {/* Primary 2 Modes: Solo AI / Boss HP War & Friend Online HP PK Room */}
          <div className="grid gap-4 lg:grid-cols-2">
            {/* Primary 1: Solo AI / Boss HP Battle */}
            <div className="flex flex-col justify-between rounded-3xl border border-sky-200/90 bg-gradient-to-b from-white to-sky-50/40 p-5 shadow-sm dark:border-sky-900/60 dark:from-[#111E33] dark:to-sky-950/20">
              <div>
                <div className="flex items-center justify-between">
                  <div className="flex h-11 w-11 items-center justify-center rounded-2xl bg-sky-100 text-sky-600 dark:bg-sky-950 dark:text-sky-400">
                    <Bot className="h-6 w-6" />
                  </div>
                  <span className="rounded-full bg-teal-100 px-2.5 py-0.5 text-[11px] font-bold text-teal-800 dark:bg-teal-950 dark:text-teal-300">
                    免等人・立即開打
                  </span>
                </div>

                <h2 className="mt-3 text-lg font-extrabold text-slate-900 dark:text-white">
                  單人實戰（AI 對戰／魔王戰）
                </h2>
                <p className="mt-1 text-xs leading-relaxed text-slate-500 dark:text-slate-400">
                  限時 10 秒字義＋例句克漏字混合出招！選擇 AI 難度挑戰不同攻速與血量上限。
                </p>

                {/* 3 AI Difficulties */}
                <div className="mt-4 grid grid-cols-3 gap-2">
                  {(['easy', 'medium', 'boss'] as const).map((diff) => {
                    const cfg = AI_DIFFICULTY_CONFIGS[diff];
                    const active = aiDifficulty === diff;
                    return (
                      <button
                        key={diff}
                        type="button"
                        onClick={() => setAiDifficulty(diff)}
                        className={`rounded-xl border p-2.5 text-left transition ${
                          active
                            ? 'border-sky-500 bg-sky-50 ring-1 ring-sky-500 dark:bg-sky-950/70'
                            : 'border-slate-200 bg-white hover:border-sky-300 dark:border-slate-800 dark:bg-[#0B1526]/70'
                        }`}
                      >
                        <p className="text-xs font-extrabold text-slate-900 dark:text-white">
                          {cfg.name}
                        </p>
                        <p className="mt-0.5 text-[10px] text-slate-500 dark:text-slate-400">
                          敵 {Math.round(initialHp * cfg.enemyHpMultiplier)} HP
                        </p>
                      </button>
                    );
                  })}
                </div>
              </div>

              <button
                type="button"
                onClick={handleStartSoloHp}
                className="mt-5 inline-flex w-full items-center justify-center gap-2 rounded-2xl bg-gradient-to-r from-sky-600 to-teal-600 py-3 text-sm font-extrabold text-white shadow-sm transition hover:from-sky-700 hover:to-teal-700"
              >
                <Play className="h-4 w-4 fill-current" />
                開始 {initialHp} HP 單人實戰
              </button>
            </div>

            {/* Primary 2: Online Friend HP PK Room */}
            <div className="flex flex-col justify-between rounded-3xl border border-slate-200/90 bg-white p-5 shadow-sm dark:border-slate-800 dark:bg-[#111E33]">
              <div>
                <div className="flex items-center justify-between">
                  <div className="flex h-11 w-11 items-center justify-center rounded-2xl bg-rose-100 text-rose-600 dark:bg-rose-950 dark:text-rose-400">
                    <Swords className="h-6 w-6" />
                  </div>
                  <span className="rounded-full bg-sky-100 px-2.5 py-0.5 text-[11px] font-bold text-sky-700 dark:bg-sky-950 dark:text-sky-300">
                    Firebase 即時血量同步
                  </span>
                </div>

                <h2 className="mt-3 text-lg font-extrabold text-slate-900 dark:text-white">
                  好友連線 PK 房（{initialHp} HP 制）
                </h2>
                <p className="mt-1 text-xs leading-relaxed text-slate-500 dark:text-slate-400">
                  建立 6 碼房號與分享連結傳給同學，雙方即時同步血條、連擊與扣血暴擊，歸零分勝負！
                </p>

                {/* Join Room Form */}
                <form onSubmit={handleJoinRoom} className="mt-4 flex items-center gap-2">
                  <input
                    type="text"
                    maxLength={6}
                    value={joinCode}
                    onChange={(e) => setJoinCode(e.target.value.toUpperCase())}
                    placeholder="輸入 6 碼房號..."
                    className="min-w-0 flex-1 rounded-xl border border-slate-200 bg-slate-50 px-3.5 py-2.5 font-mono text-sm font-bold tracking-widest text-slate-900 uppercase outline-none focus:border-sky-500 focus:bg-white dark:border-slate-700 dark:bg-[#0B1526] dark:text-white"
                  />
                  <button
                    type="submit"
                    disabled={!joinCode.trim() || busyAction === 'join'}
                    className="shrink-0 rounded-xl border border-sky-200 bg-sky-50 px-4 py-2.5 text-xs font-extrabold text-sky-700 transition hover:bg-sky-100 disabled:opacity-50 dark:border-sky-800 dark:bg-sky-950/60 dark:text-sky-300"
                  >
                    {busyAction === 'join' ? '連線中' : '加入房間'}
                  </button>
                </form>

                {!user && isFirebaseReady && (
                  <button
                    type="button"
                    onClick={loginWithGoogle}
                    className="mt-2.5 inline-flex items-center gap-1.5 text-xs font-bold text-sky-600 hover:underline dark:text-sky-400"
                  >
                    <LogIn className="h-3.5 w-3.5" />
                    需先登入 Google 帳號才能建立或加入線上房間
                  </button>
                )}
              </div>

              <button
                type="button"
                disabled={busyAction === 'duel-1v1'}
                onClick={() => void handleCreateRoom('duel-1v1')}
                className="mt-5 inline-flex w-full items-center justify-center gap-2 rounded-2xl bg-sky-600 py-3 text-sm font-extrabold text-white shadow-xs transition hover:bg-sky-700 disabled:opacity-50"
              >
                <Swords className="h-4 w-4" />
                {busyAction === 'duel-1v1' ? '建立中...' : `建立 1v1 好友房（${initialHp} HP）`}
              </button>
            </div>
          </div>

          {/* Fighter Model Picker */}
          <div className="rounded-2xl border border-slate-200/90 bg-white p-4 shadow-xs dark:border-slate-800 dark:bg-[#111E33]">
            <div className="mb-3 flex items-center justify-between">
              <span className="text-xs font-bold tracking-wide text-slate-500 uppercase dark:text-slate-400">
                出戰角色模型
              </span>
              <span className="inline-flex items-center gap-1 text-[11px] font-medium text-teal-600 dark:text-teal-400">
                <Flame className="h-3.5 w-3.5" />3 連擊起觸發極光覺醒
              </span>
            </div>
            <div className="grid grid-cols-2 gap-2.5 sm:grid-cols-4">
              {BATTLE_AVATARS.map((av) => {
                const selected = (data.rankProfile.avatarId || 'blade') === av.id;
                return (
                  <button
                    key={av.id}
                    type="button"
                    onClick={() => updateBattleAvatar(av.id)}
                    className={`flex items-center gap-2.5 rounded-xl border p-2 text-left transition ${
                      selected
                        ? 'border-sky-500 bg-sky-50/80 ring-1 ring-sky-500 dark:bg-sky-950/50'
                        : 'border-slate-200 bg-slate-50/50 hover:border-sky-300 dark:border-slate-800 dark:bg-[#0B1526]/60'
                    }`}
                  >
                    <img
                      src={av.image}
                      alt={av.name}
                      className="h-11 w-11 shrink-0 rounded-xl object-cover ring-1 ring-sky-400/40"
                    />
                    <div className="min-w-0">
                      <p className="truncate text-xs font-extrabold text-slate-900 dark:text-white">
                        {av.name}
                      </p>
                      <p className="truncate text-[10px] text-slate-500 dark:text-slate-400">
                        {av.title}
                      </p>
                    </div>
                  </button>
                );
              })}
            </div>
          </div>

          {/* Secondary Fun Party Modes: Multiplayer Brawl & Endless Wave */}
          <div className="grid gap-3 sm:grid-cols-2">
            <div className="flex items-center justify-between gap-3 rounded-2xl border border-slate-200/90 bg-white p-4 shadow-xs dark:border-slate-800 dark:bg-[#111E33]">
              <div className="flex items-center gap-3">
                <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-cyan-100 text-cyan-700 dark:bg-cyan-950 dark:text-cyan-400">
                  <Users className="h-5 w-5" />
                </div>
                <div>
                  <h3 className="text-sm font-extrabold text-slate-900 dark:text-white">
                    多人無限大亂鬥（2–8 人）
                  </h3>
                  <p className="text-xs text-slate-500 dark:text-slate-400">
                    全班開房狂衝傷害總排行
                  </p>
                </div>
              </div>
              <button
                type="button"
                disabled={busyAction === 'multiplayer-brawl'}
                onClick={() => void handleCreateRoom('multiplayer-brawl')}
                className="shrink-0 rounded-xl bg-cyan-600 px-3.5 py-2 text-xs font-bold text-white transition hover:bg-cyan-700 disabled:opacity-50"
              >
                開混戰房
              </button>
            </div>

            <div className="flex items-center justify-between gap-3 rounded-2xl border border-slate-200/90 bg-white p-4 shadow-xs dark:border-slate-800 dark:bg-[#111E33]">
              <div className="flex items-center gap-3">
                <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-teal-100 text-teal-700 dark:bg-teal-950 dark:text-teal-400">
                  <InfinityIcon className="h-5 w-5" />
                </div>
                <div>
                  <h3 className="text-sm font-extrabold text-slate-900 dark:text-white">
                    無盡波次排位試煉
                  </h3>
                  <p className="text-xs text-slate-500 dark:text-slate-400">
                    無限疊傷破紀錄，隨時結算領 RP
                  </p>
                </div>
              </div>
              <button
                type="button"
                onClick={() => setActiveSoloEndless(true)}
                className="inline-flex shrink-0 items-center gap-1 rounded-xl bg-teal-600 px-3.5 py-2 text-xs font-bold text-white transition hover:bg-teal-700"
              >
                <Zap className="h-3.5 w-3.5" />
                開打
              </button>
            </div>
          </div>
        </div>
      )}

      {subTab === 'leaderboard' && <RankLeaderboardTab view="leaderboard" />}
      {subTab === 'profile' && <RankLeaderboardTab view="profile" />}
    </div>
  );
};
