import React, { useEffect, useState } from 'react';
import {
  Check,
  Copy,
  Crown,
  Flame,
  History,
  LogIn,
  Pencil,
  ShieldCheck,
  Trophy,
} from 'lucide-react';
import { useApp } from '../../context/AppContext';
import { subscribeTopLeaderboard } from '../../services/battleService';
import type { LeaderboardEntry } from '../../types';
import { getRankTier, RANK_TIERS } from '../../utils/battleEngine';
import { formatRelativeTime } from '../../utils/date';

export const RECOMMENDED_FIRESTORE_RULES = `rules_version = '2';
service cloud.firestore {
  match /databases/{database}/documents {
    match /users/{userId}/{document=**} {
      allow read, write: if request.auth != null && request.auth.uid == userId;
    }
    match /leaderboard/{userId} {
      allow read: if true;
      allow write: if request.auth != null && request.auth.uid == userId;
    }
    match /battleRooms/{roomId} {
      allow read, write: if request.auth != null;
    }
  }
}`;

interface RankLeaderboardTabProps {
  view: 'leaderboard' | 'profile';
}

export const RankLeaderboardTab: React.FC<RankLeaderboardTabProps> = ({ view }) => {
  const {
    data,
    user,
    isFirebaseReady,
    loginWithGoogle,
    updateBattleDisplayName,
    pushToast,
  } = useApp();

  const [entries, setEntries] = useState<LeaderboardEntry[]>([]);
  const [loadingBoard, setLoadingBoard] = useState(true);
  const [boardError, setBoardError] = useState<string | null>(null);
  const [copiedRules, setCopiedRules] = useState(false);

  const [editingName, setEditingName] = useState(false);
  const [nameInput, setNameInput] = useState(
    data.rankProfile.displayName || user?.displayName || ''
  );

  useEffect(() => {
    if (view !== 'leaderboard') return;
    if (!isFirebaseReady) {
      setLoadingBoard(false);
      setEntries([]);
      return;
    }
    setLoadingBoard(true);
    const unsub = subscribeTopLeaderboard(
      (rows) => {
        setEntries(rows);
        setLoadingBoard(false);
        setBoardError(null);
      },
      (err) => {
        setLoadingBoard(false);
        setBoardError(err.message || '尚無權限讀取全站排行榜');
      }
    );
    return () => unsub();
  }, [view, isFirebaseReady]);

  const handleCopyRules = async () => {
    try {
      await navigator.clipboard.writeText(RECOMMENDED_FIRESTORE_RULES);
      setCopiedRules(true);
      pushToast('已複製最新版 Firestore 規則！請貼至 Firebase Console → Firestore → 規則並發佈。', 'success');
      window.setTimeout(() => setCopiedRules(false), 2600);
    } catch {
      pushToast('複製失敗，請手動選取規則複製。', 'warning');
    }
  };

  const handleSaveName = (e: React.FormEvent) => {
    e.preventDefault();
    updateBattleDisplayName(nameInput);
    setEditingName(false);
    pushToast('已更新你的排位顯示暱稱！', 'success');
  };

  const rank = data.rankProfile;
  const tierInfo = getRankTier(rank.rp);

  if (view === 'leaderboard') {
    return (
      <div className="space-y-4">
        {!user && isFirebaseReady && (
          <div className="flex flex-col justify-between gap-3 rounded-2xl border border-sky-200 bg-sky-50/70 p-4 sm:flex-row sm:items-center dark:border-sky-900/60 dark:bg-sky-950/40">
            <p className="text-xs font-medium text-sky-900 sm:text-sm dark:text-sky-200">
              登入 Google 帳號後，你的排位段位與戰績將自動登上全站排行榜，與同學一較高下！
            </p>
            <button
              type="button"
              onClick={loginWithGoogle}
              className="inline-flex shrink-0 items-center justify-center gap-1.5 rounded-xl bg-sky-600 px-4 py-2 text-xs font-bold text-white hover:bg-sky-700"
            >
              <LogIn className="h-3.5 w-3.5" />
              Google 登入上榜
            </button>
          </div>
        )}

        {boardError && (
          <div className="space-y-3 rounded-2xl border border-cyan-200 bg-white p-5 dark:border-cyan-900/60 dark:bg-[#111E33]">
            <div className="flex flex-col justify-between gap-3 sm:flex-row sm:items-center">
              <div>
                <h3 className="flex items-center gap-1.5 text-sm font-bold text-slate-900 dark:text-white">
                  <ShieldCheck className="h-4 w-4 text-sky-500" />
                  需更新 Firebase Firestore 規則以啟用全站排行榜與多人對戰
                </h3>
                <p className="mt-1 text-xs text-slate-500 dark:text-slate-400">
                  到 Firebase Console → Firestore Database → 規則（Rules），貼上下方規則並按「發佈」即可立刻啟用！
                </p>
              </div>
              <button
                type="button"
                onClick={handleCopyRules}
                className="inline-flex shrink-0 items-center gap-1.5 rounded-xl bg-sky-600 px-3.5 py-2 text-xs font-bold text-white hover:bg-sky-700"
              >
                {copiedRules ? <Check className="h-3.5 w-3.5" /> : <Copy className="h-3.5 w-3.5" />}
                {copiedRules ? '已複製規則' : '一鍵複製規則'}
              </button>
            </div>
            <pre className="overflow-x-auto rounded-xl bg-slate-900 p-3.5 font-mono text-[11px] leading-relaxed text-sky-200">
              {RECOMMENDED_FIRESTORE_RULES}
            </pre>
          </div>
        )}

        <div className="overflow-hidden rounded-2xl border border-slate-200/90 bg-white shadow-xs dark:border-slate-800 dark:bg-[#111E33]">
          <div className="flex items-center justify-between border-b border-slate-100 px-5 py-4 dark:border-slate-800">
            <h2 className="flex items-center gap-2 text-base font-bold text-slate-900 dark:text-white">
              <Crown className="h-5 w-5 text-sky-500" />
              全站排位排行榜 Top 50
            </h2>
            <span className="text-xs font-semibold text-slate-400">
              目前你的積分：{rank.rp} RP（{tierInfo.current.name}）
            </span>
          </div>

          {loadingBoard ? (
            <div className="p-10 text-center text-sm text-slate-400">載入排行榜中...</div>
          ) : entries.length === 0 ? (
            <div className="p-10 text-center text-sm text-slate-500 dark:text-slate-400">
              目前排行榜還沒有上榜紀錄，快去打一場 4000–5000 單對戰搶下全站第 1 名！
            </div>
          ) : (
            <div className="divide-y divide-slate-100 dark:divide-slate-800/80">
              {entries.map((entry, idx) => {
                const entryTier = getRankTier(entry.rp).current;
                const isMe = user?.uid === entry.uid;
                return (
                  <div
                    key={entry.uid}
                    className={`flex items-center justify-between gap-3 px-5 py-3.5 transition ${
                      isMe ? 'bg-sky-50/70 dark:bg-sky-950/35' : 'hover:bg-slate-50/70 dark:hover:bg-slate-800/30'
                    }`}
                  >
                    <div className="flex min-w-0 items-center gap-3">
                      <span
                        className={`flex h-7 w-7 shrink-0 items-center justify-center rounded-lg text-xs font-extrabold ${
                          idx === 0
                            ? 'bg-gradient-to-br from-sky-500 to-teal-400 text-white'
                            : idx === 1
                              ? 'bg-sky-100 text-sky-700 dark:bg-sky-950 dark:text-sky-300'
                              : idx === 2
                                ? 'bg-cyan-100 text-cyan-800 dark:bg-cyan-950 dark:text-cyan-300'
                                : 'bg-slate-100 text-slate-500 dark:bg-slate-800 dark:text-slate-400'
                        }`}
                      >
                        {idx + 1}
                      </span>

                      {entry.photoURL ? (
                        <img
                          src={entry.photoURL}
                          alt={entry.displayName}
                          className="h-9 w-9 shrink-0 rounded-full object-cover"
                          referrerPolicy="no-referrer"
                        />
                      ) : (
                        <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full bg-gradient-to-br from-sky-600 to-teal-500 text-xs font-bold text-white">
                          {entry.displayName.slice(0, 1).toUpperCase()}
                        </div>
                      )}

                      <div className="min-w-0">
                        <div className="flex flex-wrap items-center gap-1.5">
                          <p className="truncate text-sm font-bold text-slate-900 dark:text-white">
                            {entry.displayName}
                            {isMe && (
                              <span className="ml-1 text-xs font-semibold text-sky-600 dark:text-sky-400">
                                (你)
                              </span>
                            )}
                          </p>
                          <span
                            className={`inline-flex items-center gap-1 rounded-full border px-2 py-0.5 text-[10px] font-bold ${entryTier.badgeClass}`}
                          >
                            {entryTier.badgeEmoji} {entryTier.name}
                          </span>
                        </div>
                        <p className="text-xs text-slate-500 dark:text-slate-400">
                          勝場 {entry.wins} · 最高連擊 {entry.bestCombo} · 單場最高{' '}
                          {entry.highestMatchDamage.toLocaleString()} DMG
                        </p>
                      </div>
                    </div>

                    <div className="shrink-0 text-right">
                      <p className="text-base font-extrabold text-sky-600 dark:text-sky-400">
                        {entry.rp}
                      </p>
                      <p className="text-[10px] font-semibold text-slate-400 uppercase">RP</p>
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </div>
      </div>
    );
  }

  // PROFILE VIEW
  const displayName =
    rank.displayName || user?.displayName || user?.email?.split('@')[0] || '本機挑戰者';

  return (
    <div className="space-y-5">
      {/* Current Rank Card */}
      <div className="rounded-2xl border border-slate-200/90 bg-white p-6 shadow-xs dark:border-slate-800 dark:bg-[#111E33]">
        <div className="flex flex-col justify-between gap-4 sm:flex-row sm:items-center">
          <div className="flex items-center gap-4">
            <div className="flex h-16 w-16 items-center justify-center rounded-2xl bg-gradient-to-br from-sky-600 to-teal-500 text-3xl shadow-md">
              {tierInfo.current.badgeEmoji}
            </div>
            <div>
              <div className="flex items-center gap-2">
                {editingName ? (
                  <form onSubmit={handleSaveName} className="flex items-center gap-1.5">
                    <input
                      type="text"
                      autoFocus
                      maxLength={20}
                      value={nameInput}
                      onChange={(e) => setNameInput(e.target.value)}
                      className="rounded-lg border border-sky-400 bg-white px-2.5 py-1 text-sm font-bold text-slate-900 outline-none dark:bg-slate-800 dark:text-white"
                    />
                    <button
                      type="submit"
                      className="rounded-lg bg-sky-600 px-2.5 py-1 text-xs font-bold text-white"
                    >
                      儲存
                    </button>
                  </form>
                ) : (
                  <>
                    <h2 className="text-xl font-extrabold text-slate-900 dark:text-white">
                      {displayName}
                    </h2>
                    <button
                      type="button"
                      onClick={() => {
                        setNameInput(displayName);
                        setEditingName(true);
                      }}
                      title="修改對戰暱稱"
                      className="rounded-lg p-1 text-slate-400 hover:bg-slate-100 hover:text-slate-700 dark:hover:bg-slate-800"
                    >
                      <Pencil className="h-3.5 w-3.5" />
                    </button>
                  </>
                )}
              </div>
              <div className="mt-1 flex flex-wrap items-center gap-2">
                <span
                  className={`inline-flex items-center gap-1 rounded-full border px-2.5 py-0.5 text-xs font-bold ${tierInfo.current.badgeClass}`}
                >
                  {tierInfo.current.badgeEmoji} {tierInfo.current.name}
                </span>
                <span className="text-sm font-extrabold text-sky-600 dark:text-sky-400">
                  {rank.rp} RP
                </span>
              </div>
            </div>
          </div>

          <div className="grid grid-cols-3 gap-2.5 text-center">
            <div className="rounded-xl bg-slate-50 px-3.5 py-2 dark:bg-slate-800/60">
              <p className="text-[11px] text-slate-400">總場次 / 勝</p>
              <p className="text-sm font-extrabold text-slate-900 dark:text-white">
                {rank.matchesPlayed} / {rank.wins}
              </p>
            </div>
            <div className="rounded-xl bg-slate-50 px-3.5 py-2 dark:bg-slate-800/60">
              <p className="text-[11px] text-slate-400">最高連擊</p>
              <p className="text-sm font-extrabold text-teal-600 dark:text-teal-400">
                {rank.bestCombo}
              </p>
            </div>
            <div className="rounded-xl bg-slate-50 px-3.5 py-2 dark:bg-slate-800/60">
              <p className="text-[11px] text-slate-400">最高傷害</p>
              <p className="text-sm font-extrabold text-sky-600 dark:text-sky-400">
                {rank.highestMatchDamage.toLocaleString()}
              </p>
            </div>
          </div>
        </div>

        {/* Next Tier Progress */}
        <div className="mt-5">
          <div className="mb-1.5 flex items-center justify-between text-xs font-semibold">
            <span className="text-slate-600 dark:text-slate-300">
              {tierInfo.next
                ? `距離下個段位「${tierInfo.next.badgeEmoji} ${tierInfo.next.name}」還差 ${tierInfo.rpToNext} RP`
                : '已達成最高榮耀段位：⚡ 冰川傳說！'}
            </span>
            <span className="text-sky-600 dark:text-sky-400">{tierInfo.progressPct}%</span>
          </div>
          <div className="h-2.5 w-full overflow-hidden rounded-full bg-slate-200 dark:bg-slate-800">
            <div
              className={`h-full rounded-full bg-gradient-to-r transition-all duration-500 ${tierInfo.current.barClass}`}
              style={{ width: `${tierInfo.progressPct}%` }}
            />
          </div>
        </div>
      </div>

      {/* All 7 Tiers Overview */}
      <div className="rounded-2xl border border-slate-200/90 bg-white p-5 shadow-xs dark:border-slate-800 dark:bg-[#111E33]">
        <h3 className="mb-3 flex items-center gap-2 text-sm font-bold text-slate-900 dark:text-white">
          <Trophy className="h-4 w-4 text-sky-500" />
          七大排位段位表
        </h3>
        <div className="grid grid-cols-2 gap-2 sm:grid-cols-4 lg:grid-cols-7">
          {RANK_TIERS.map((t) => {
            const isCurrent = t.id === tierInfo.current.id;
            return (
              <div
                key={t.id}
                className={`rounded-xl border p-3 text-center transition ${
                  isCurrent
                    ? 'border-sky-500 bg-sky-50/70 ring-1 ring-sky-500 dark:bg-sky-950/50'
                    : 'border-slate-200/80 bg-slate-50/50 dark:border-slate-800 dark:bg-slate-800/40'
                }`}
              >
                <div className="text-xl">{t.badgeEmoji}</div>
                <p className="mt-1 text-xs font-bold text-slate-900 dark:text-white">{t.name}</p>
                <p className="text-[10px] text-slate-400">
                  {t.maxRp !== null ? `${t.minRp}–${t.maxRp}` : `${t.minRp}+`} RP
                </p>
              </div>
            );
          })}
        </div>
      </div>

      {/* Recent Battle History */}
      <div className="rounded-2xl border border-slate-200/90 bg-white p-5 shadow-xs dark:border-slate-800 dark:bg-[#111E33]">
        <h3 className="mb-3 flex items-center gap-2 text-sm font-bold text-slate-900 dark:text-white">
          <History className="h-4 w-4 text-teal-500" />
          最近對戰紀錄
        </h3>
        {rank.history.length === 0 ? (
          <p className="py-6 text-center text-xs text-slate-400">
            還沒有對戰紀錄，快去打一場無盡試煉或跟同學 PK 吧！
          </p>
        ) : (
          <div className="space-y-2">
            {rank.history.slice(0, 10).map((m) => (
              <div
                key={m.id}
                className="flex items-center justify-between gap-3 rounded-xl border border-slate-100 bg-slate-50/70 px-3.5 py-2.5 text-xs dark:border-slate-800 dark:bg-slate-800/40"
              >
                <div>
                  <div className="flex items-center gap-2">
                    <span className="font-bold text-slate-900 dark:text-white">
                      {m.mode === 'solo-hp'
                        ? 'HP 單人實戰'
                        : m.mode === 'duel-1v1'
                          ? '1v1 好友 PK'
                          : m.mode === 'multiplayer-brawl'
                            ? '多人混戰'
                            : '無盡排位試煉'}
                    </span>
                    {m.opponentName && (
                      <span className="text-slate-500 dark:text-slate-400">
                        · {m.opponentName}
                      </span>
                    )}
                    <span className="text-slate-400">{formatRelativeTime(m.playedAt)}</span>
                  </div>
                  <p className="mt-0.5 text-slate-500 dark:text-slate-400">
                    傷害 {m.totalDamage.toLocaleString()} · 答對 {m.correctCount} 題 ·{' '}
                    <span className="inline-flex items-center gap-0.5 text-teal-600 dark:text-teal-400">
                      <Flame className="h-3 w-3" /> 最高 {m.maxCombo} 連擊
                    </span>
                  </p>
                </div>

                <span
                  className={`shrink-0 rounded-lg px-2.5 py-1 font-extrabold ${
                    m.rpDelta >= 0
                      ? 'bg-teal-50 text-teal-700 dark:bg-teal-950/60 dark:text-teal-300'
                      : 'bg-rose-50 text-rose-700 dark:bg-rose-950/60 dark:text-rose-300'
                  }`}
                >
                  {m.rpDelta >= 0 ? `+${m.rpDelta}` : m.rpDelta} RP
                </span>
              </div>
            ))}
          </div>
        )}
      </div>
    </div>
  );
};
