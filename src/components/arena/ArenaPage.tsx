import React, { useState } from 'react';
import {
  Crown,
  Flame,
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
import type { BattleDirection, BattleRuleType } from '../../types';
import { BATTLE_VOCAB_4000_5000, getRankTier } from '../../utils/battleEngine';
import { EndlessRankedBattle } from './EndlessRankedBattle';
import { OnlineBattleRoomView } from './OnlineBattleRoomView';
import { RankLeaderboardTab } from './RankLeaderboardTab';

type ArenaSubTab = 'lobby' | 'leaderboard' | 'profile';

export const ArenaPage: React.FC = () => {
  const { data, user, isFirebaseReady, loginWithGoogle, updateBattleAvatar, pushToast } = useApp();

  const [subTab, setSubTab] = useState<ArenaSubTab>('lobby');
  const [direction, setDirection] = useState<BattleDirection>('mixed');
  const [duelRule, setDuelRule] = useState<BattleRuleType>('endless');
  const [joinCode, setJoinCode] = useState('');
  const [busyAction, setBusyAction] = useState<string | null>(null);

  const [activeSoloEndless, setActiveSoloEndless] = useState(false);
  const [activeRoomCode, setActiveRoomCode] = useState<string | null>(null);

  const myDisplayName =
    data.rankProfile.displayName?.trim() ||
    user?.displayName?.trim() ||
    user?.email?.split('@')[0] ||
    '匿名挑戰者';

  const tierInfo = getRankTier(data.rankProfile.rp);

  const handleCreateRoom = async (mode: 'duel-1v1' | 'multiplayer-brawl') => {
    if (!isFirebaseReady || !user) {
      pushToast('請先登入 Google 帳號才能建立線上連線對戰房間！', 'warning');
      return;
    }
    setBusyAction(mode);
    try {
      const room = await createOnlineBattleRoom({
        mode,
        rule: mode === 'duel-1v1' ? duelRule : 'endless',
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
      pushToast(`已建立房間 ${room.roomCode}，快邀請同學加入！`, 'success');
    } catch (err) {
      const msg = err instanceof Error ? err.message : '建立房間失敗';
      if (msg.toLowerCase().includes('permission')) {
        pushToast('建立失敗：請先到「全站排行榜」分頁複製新版 Firestore 規則並發佈！', 'error');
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

  // Active Battle Views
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
    <div className="mx-auto max-w-5xl space-y-6">
      {/* Clean Header + Compact Rank Pill */}
      <div className="flex flex-col justify-between gap-4 sm:flex-row sm:items-end">
        <div>
          <span className="inline-flex items-center gap-1.5 rounded-full bg-sky-100 px-3 py-1 text-xs font-bold text-sky-800 dark:bg-sky-950 dark:text-sky-300">
            <Swords className="h-3.5 w-3.5" />
            題庫範圍：高中 4000–5000 單（L4 + L5 共 {BATTLE_VOCAB_4000_5000.length} 字）
          </span>
          <h1 className="mt-2 text-2xl font-extrabold tracking-tight text-slate-900 dark:text-white">
            單字對戰競技場與排位賽
          </h1>
          <p className="mt-1 text-sm text-slate-500 dark:text-slate-400">
            回答越快、累計對越多、連對越多，單下傷害無限疊加飆升！
          </p>
        </div>

        {/* Compact Rank Summary Pill */}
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

      {/* Sub-navigation Tabs */}
      <div className="inline-flex rounded-2xl border border-slate-200/90 bg-white p-1 shadow-xs dark:border-slate-800 dark:bg-[#111E33]">
        {[
          { id: 'lobby' as const, label: '對戰大廳', icon: Swords },
          { id: 'leaderboard' as const, label: '全站排行榜', icon: Crown },
          { id: 'profile' as const, label: '我的段位與戰績', icon: Trophy },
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
          {/* Fighter Model Picker */}
          <div className="rounded-2xl border border-slate-200/90 bg-white p-4 shadow-xs dark:border-slate-800 dark:bg-[#111E33]">
            <div className="mb-3 flex items-center justify-between">
              <span className="text-xs font-bold tracking-wide text-slate-500 uppercase dark:text-slate-400">
                選擇你的出戰角色模型（對戰舞台即時顯示）
              </span>
              <span className="text-[11px] font-medium text-sky-600 dark:text-sky-400">
                5 連擊起觸發極光覺醒光環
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
                    className={`flex items-center gap-3 rounded-xl border p-2.5 text-left transition ${
                      selected
                        ? 'border-sky-500 bg-sky-50/80 ring-1 ring-sky-500 dark:bg-sky-950/50'
                        : 'border-slate-200 bg-slate-50/50 hover:border-sky-300 dark:border-slate-800 dark:bg-[#0B1526]/60'
                    }`}
                  >
                    <img
                      src={av.image}
                      alt={av.name}
                      className="h-12 w-12 shrink-0 rounded-xl object-cover ring-1 ring-sky-400/40"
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

          {/* Quick Join Room Bar + Battle Direction */}
          <div className="flex flex-col justify-between gap-4 rounded-2xl border border-slate-200/90 bg-white p-4 shadow-xs lg:flex-row lg:items-center dark:border-slate-800 dark:bg-[#111E33]">
            <form onSubmit={handleJoinRoom} className="flex flex-1 flex-wrap items-center gap-2">
              <input
                type="text"
                maxLength={6}
                value={joinCode}
                onChange={(e) => setJoinCode(e.target.value.toUpperCase())}
                placeholder="輸入同學的 6 碼房號加入..."
                className="min-w-48 flex-1 rounded-xl border border-slate-200 bg-slate-50 px-3.5 py-2 font-mono text-sm font-bold tracking-widest text-slate-900 uppercase outline-none focus:border-sky-500 focus:bg-white dark:border-slate-700 dark:bg-[#0B1526] dark:text-white"
              />
              <button
                type="submit"
                disabled={!joinCode.trim() || busyAction === 'join'}
                className="rounded-xl bg-sky-600 px-4 py-2 text-sm font-bold text-white transition hover:bg-sky-700 disabled:opacity-50"
              >
                {busyAction === 'join' ? '連線中...' : '加入房間'}
              </button>
            </form>

            <div className="flex flex-wrap items-center gap-2">
              <span className="text-xs font-semibold text-slate-500 dark:text-slate-400">出題：</span>
              <div className="inline-flex rounded-xl border border-slate-200 bg-slate-100/80 p-0.5 text-xs dark:border-slate-700 dark:bg-slate-800">
                {(
                  [
                    { id: 'mixed', label: '中英混合' },
                    { id: 'en-to-zh', label: '英選中' },
                    { id: 'zh-to-en', label: '中選英' },
                  ] as const
                ).map((d) => (
                  <button
                    key={d.id}
                    type="button"
                    onClick={() => setDirection(d.id)}
                    className={`rounded-lg px-2.5 py-1 font-semibold transition ${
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

          {/* Login Notice if guest */}
          {!user && isFirebaseReady && (
            <div className="flex flex-col justify-between gap-3 rounded-2xl border border-sky-200 bg-sky-50/70 px-4 py-3 sm:flex-row sm:items-center dark:border-sky-900/60 dark:bg-sky-950/40">
              <p className="text-xs font-medium text-sky-900 dark:text-sky-200">
                登入 Google 帳號即可開啟「好友 1v1 PK」與「多人大亂鬥」房間並同步排位榜；未登入也可先玩「單人無盡排位試煉」！
              </p>
              <button
                type="button"
                onClick={loginWithGoogle}
                className="inline-flex shrink-0 items-center gap-1.5 rounded-xl bg-sky-600 px-3.5 py-1.5 text-xs font-bold text-white hover:bg-sky-700"
              >
                <LogIn className="h-3.5 w-3.5" />
                Google 登入
              </button>
            </div>
          )}

          {/* 3 Clean Battle Mode Cards */}
          <div className="grid gap-4 lg:grid-cols-3">
            {/* Mode 1: 1v1 Friend PK */}
            <div className="flex flex-col justify-between rounded-2xl border border-slate-200/90 bg-white p-5 shadow-xs dark:border-slate-800 dark:bg-[#111E33]">
              <div>
                <div className="flex h-11 w-11 items-center justify-center rounded-2xl bg-sky-100 text-sky-600 dark:bg-sky-950 dark:text-sky-400">
                  <Swords className="h-6 w-6" />
                </div>
                <h2 className="mt-4 text-lg font-extrabold text-slate-900 dark:text-white">
                  1v1 好友即時 PK
                </h2>
                <p className="mt-1.5 text-xs leading-relaxed text-slate-500 dark:text-slate-400">
                  建立 6 碼專屬房間邀請同學即時對轟，越快答題、連對越多傷害越高！
                </p>

                <div className="mt-4 inline-flex w-full rounded-xl border border-slate-200 bg-slate-100/70 p-0.5 text-xs dark:border-slate-700 dark:bg-slate-800">
                  <button
                    type="button"
                    onClick={() => setDuelRule('endless')}
                    className={`flex-1 rounded-lg py-1.5 font-bold transition ${
                      duelRule === 'endless'
                        ? 'bg-white text-sky-700 shadow-xs dark:bg-slate-700 dark:text-sky-300'
                        : 'text-slate-500 dark:text-slate-400'
                    }`}
                  >
                    無限激鬥制
                  </button>
                  <button
                    type="button"
                    onClick={() => setDuelRule('hp-ko')}
                    className={`flex-1 rounded-lg py-1.5 font-bold transition ${
                      duelRule === 'hp-ko'
                        ? 'bg-white text-sky-700 shadow-xs dark:bg-slate-700 dark:text-sky-300'
                        : 'text-slate-500 dark:text-slate-400'
                    }`}
                  >
                    3000 HP 死鬥
                  </button>
                </div>
              </div>

              <button
                type="button"
                disabled={busyAction === 'duel-1v1'}
                onClick={() => void handleCreateRoom('duel-1v1')}
                className="mt-5 inline-flex w-full items-center justify-center gap-2 rounded-xl bg-sky-600 py-2.5 text-sm font-bold text-white transition hover:bg-sky-700 disabled:opacity-50"
              >
                <Play className="h-4 w-4 fill-current" />
                {busyAction === 'duel-1v1' ? '建立中...' : '建立 1v1 房間'}
              </button>
            </div>

            {/* Mode 2: Multiplayer Brawl (2-8 Players) */}
            <div className="flex flex-col justify-between rounded-2xl border border-slate-200/90 bg-white p-5 shadow-xs dark:border-slate-800 dark:bg-[#111E33]">
              <div>
                <div className="flex h-11 w-11 items-center justify-center rounded-2xl bg-cyan-100 text-cyan-700 dark:bg-cyan-950 dark:text-cyan-400">
                  <Users className="h-6 w-6" />
                </div>
                <h2 className="mt-4 text-lg font-extrabold text-slate-900 dark:text-white">
                  多人無限大亂鬥（2–8 人）
                </h2>
                <p className="mt-1.5 text-xs leading-relaxed text-slate-500 dark:text-slate-400">
                  全班或社團同學一起進房同步開打！無上限狂衝總傷害與連擊數，即時顯示全場傷害排行與暴擊播報。
                </p>

                <div className="mt-4 flex flex-wrap gap-1.5 text-[11px] font-semibold text-cyan-700 dark:text-cyan-300">
                  <span className="rounded-lg bg-cyan-50 px-2 py-1 dark:bg-cyan-950/60">
                    最多 8 人同房
                  </span>
                  <span className="rounded-lg bg-cyan-50 px-2 py-1 dark:bg-cyan-950/60">
                    無限題數對轟
                  </span>
                  <span className="rounded-lg bg-cyan-50 px-2 py-1 dark:bg-cyan-950/60">
                    依名次給 RP
                  </span>
                </div>
              </div>

              <button
                type="button"
                disabled={busyAction === 'multiplayer-brawl'}
                onClick={() => void handleCreateRoom('multiplayer-brawl')}
                className="mt-5 inline-flex w-full items-center justify-center gap-2 rounded-xl bg-cyan-600 py-2.5 text-sm font-bold text-white transition hover:bg-cyan-700 disabled:opacity-50"
              >
                <Users className="h-4 w-4" />
                {busyAction === 'multiplayer-brawl' ? '建立中...' : '建立多人混戰房'}
              </button>
            </div>

            {/* Mode 3: Solo Endless Ranked */}
            <div className="flex flex-col justify-between rounded-2xl border border-teal-200/90 bg-gradient-to-b from-white to-teal-50/40 p-5 shadow-xs dark:border-teal-900/50 dark:from-[#111E33] dark:to-teal-950/20">
              <div>
                <div className="flex h-11 w-11 items-center justify-center rounded-2xl bg-teal-100 text-teal-700 dark:bg-teal-950 dark:text-teal-400">
                  <InfinityIcon className="h-6 w-6" />
                </div>
                <h2 className="mt-4 text-lg font-extrabold text-slate-900 dark:text-white">
                  無盡排位試煉（單人隨時衝榜）
                </h2>
                <p className="mt-1.5 text-xs leading-relaxed text-slate-500 dark:text-slate-400">
                  不用等同學上線也能立刻開打！無限波次詞彙守衛，靠手速與超高連擊無限突破傷害紀錄並賺取排位積分。
                </p>

                <div className="mt-4 flex flex-wrap gap-1.5 text-[11px] font-semibold text-teal-700 dark:text-teal-300">
                  <span className="rounded-lg bg-teal-50 px-2 py-1 dark:bg-teal-950/60">
                    無限波次
                  </span>
                  <span className="rounded-lg bg-teal-50 px-2 py-1 dark:bg-teal-950/60">
                    隨時結算領 RP
                  </span>
                </div>
              </div>

              <button
                type="button"
                onClick={() => setActiveSoloEndless(true)}
                className="mt-5 inline-flex w-full items-center justify-center gap-2 rounded-xl bg-gradient-to-r from-sky-600 to-teal-600 py-2.5 text-sm font-bold text-white shadow-xs transition hover:from-sky-700 hover:to-teal-700"
              >
                <Zap className="h-4 w-4" />
                立即開打無盡排位
              </button>
            </div>
          </div>

          {/* Concise Damage Formula Card */}
          <div className="rounded-2xl border border-slate-200/80 bg-white/80 px-5 py-4 text-xs text-slate-600 dark:border-slate-800 dark:bg-[#111E33]/80 dark:text-slate-300">
            <div className="flex flex-wrap items-center gap-x-6 gap-y-2">
              <span className="inline-flex items-center gap-1.5 font-bold text-slate-900 dark:text-white">
                <Flame className="h-4 w-4 text-teal-500" />
                傷害疊加規則：
              </span>
              <span>
                ⚡ <strong>越快越痛</strong>：1.6 秒內 2.0× 極速暴擊
              </span>
              <span>
                📈 <strong>對越多越痛</strong>：每累計答對 1 題永久 +12%
              </span>
              <span>
                🔥 <strong>連對越痛</strong>：每連擊 1 題 +25%（最高 5.0×）
              </span>
            </div>
          </div>
        </div>
      )}

      {subTab === 'leaderboard' && <RankLeaderboardTab view="leaderboard" />}
      {subTab === 'profile' && <RankLeaderboardTab view="profile" />}
    </div>
  );
};
