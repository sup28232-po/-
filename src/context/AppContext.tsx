import React, { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState } from 'react';
import rawVocabL1L3 from '../data/vocabL1L3.json';
import rawVocabL4 from '../data/vocabBattleL4.json';
import rawVocabL5L6 from '../data/vocabL5L6.json';
import {
  consumeRedirectLoginResult,
  detectInAppBrowser,
  formatFirebaseAuthError,
  isFirebaseReady,
  signInWithGoogle,
  signInWithGoogleRedirect,
  signOutUser,
  subscribeAuthState,
  type FirebaseUser,
} from '../services/firebase';
import {
  createDefaultAppData,
  exportAppDataToJson,
  loadCloudAppData,
  loadLocalAppData,
  parseBackupJson,
  saveCloudAppData,
  saveLocalAppData,
} from '../services/storage';
import { upsertLeaderboardEntry } from '../services/battleService';
import type {
  AppData,
  AppTab,
  BattleModeType,
  Deck,
  MistakeEntry,
  NotesSubTab,
  RawVocabItem,
  SrsRating,
  StudyMode,
  StudyScope,
  ToastMessage,
  UserSettings,
  VocabLevel,
  VocabWord,
  WeeklyChallengeRecord,
  WeeklyPreference,
  WordProgress,
} from '../types';
import { calculateRankRpDelta, getRankTier } from '../utils/battleEngine';
import { formatLocalDate, getWeekInfo } from '../utils/date';
import { getMasteryLevel } from '../utils/mastery';
import type { ParsedImportWord } from '../utils/importParser';
import { shuffleArray } from '../utils/quizHelpers';
import { calculateNextSrs, getDueSrsWords } from '../utils/srs';

// Preserve EXACT legacy IDs for L5/L6 so existing users' progress, mistakes & weekly challenges never break
const BUILTIN_L5_L6: VocabWord[] = (rawVocabL5L6 as RawVocabItem[]).map((item, idx) => ({
  id: `v7000-l${item.level}-${item.word.toLowerCase().replace(/[^a-z0-9]/g, '')}-${idx}`,
  word: item.word,
  phonetic: item.phonetic ?? '',
  pos: item.pos,
  meaning: item.meaning,
  example: item.example ?? '',
  exampleZh: item.exampleZh ?? '',
  note: item.note ?? '',
  source: 'vocab7000',
  level: item.level,
  createdAt: idx + 1,
}));

const BUILTIN_L4: VocabWord[] = (rawVocabL4 as RawVocabItem[]).map((item, idx) => ({
  id: `v7000-l4-${item.word.toLowerCase().replace(/[^a-z0-9]/g, '')}-${idx}`,
  word: item.word,
  phonetic: item.phonetic ?? '',
  pos: item.pos,
  meaning: item.meaning,
  example: item.example ?? '',
  exampleZh: item.exampleZh ?? '',
  note: item.note ?? '',
  source: 'vocab7000',
  level: 4,
  createdAt: 10000 + idx,
}));

const BUILTIN_L1_L3: VocabWord[] = (rawVocabL1L3 as RawVocabItem[]).map((item, idx) => ({
  id: `v7000-l${item.level}-${item.word.toLowerCase().replace(/[^a-z0-9]/g, '')}-${idx}`,
  word: item.word,
  phonetic: item.phonetic ?? '',
  pos: item.pos,
  meaning: item.meaning,
  example: item.example ?? '',
  exampleZh: item.exampleZh ?? '',
  note: item.note ?? '',
  source: 'vocab7000',
  level: item.level,
  createdAt: 20000 + idx,
}));

const BUILTIN_VOCAB_7000: VocabWord[] = [...BUILTIN_L1_L3, ...BUILTIN_L4, ...BUILTIN_L5_L6];

export type SyncStatus = 'local' | 'syncing' | 'synced' | 'error';

export interface ActiveStudySession {
  mode: StudyMode;
  scope: StudyScope;
  sessionKey: number;
  limit?: number;
  isRetryRound?: boolean;
}

interface AppContextValue {
  data: AppData;
  user: FirebaseUser | null;
  authLoading: boolean;
  signingIn: boolean;
  loginStuck: boolean;
  inAppBrowserName: string | null;
  isFirebaseReady: boolean;
  syncStatus: SyncStatus;
  syncError: string | null;
  activeTab: AppTab;
  setActiveTab: (tab: AppTab) => void;
  notesSubTab: NotesSubTab;
  setNotesSubTab: (sub: NotesSubTab) => void;
  vocab7000LevelFilter: 'all' | VocabLevel;
  setVocab7000LevelFilter: (level: 'all' | VocabLevel) => void;
  openVocab7000Level: (level: 'all' | VocabLevel) => void;
  activeStudySession: ActiveStudySession | null;
  startStudySession: (
    mode: StudyMode,
    scope: StudyScope,
    options?: { limit?: number; isRetryRound?: boolean }
  ) => void;
  exitStudySession: () => void;
  isImmersiveMode: boolean;
  setIsImmersiveMode: (active: boolean) => void;
  pendingRoomCode: string | null;
  clearPendingRoomCode: () => void;
  // Vocabulary pools
  builtinVocab7000: VocabWord[];
  vocab7000Words: VocabWord[];
  allWords: VocabWord[];
  wordMap: Map<string, VocabWord>;
  wordByLowerMap: Map<string, VocabWord>;
  dueSrsWords: VocabWord[];
  getWordsForScope: (scope: StudyScope) => VocabWord[];
  // Auth & Sync
  loginWithGoogle: () => Promise<void>;
  loginWithGoogleRedirect: () => Promise<void>;
  cancelLoginState: () => void;
  logout: () => Promise<void>;
  forceSyncNow: () => Promise<void>;
  // Decks & Custom Words
  createDeck: (name: string, description?: string, color?: string) => Deck;
  updateDeck: (deckId: string, patch: Partial<Pick<Deck, 'name' | 'description' | 'color'>>) => void;
  deleteDeck: (deckId: string) => void;
  addCustomWord: (deckId: string, input: ParsedImportWord) => VocabWord;
  updateCustomWord: (wordId: string, patch: Partial<ParsedImportWord> & { deckId?: string }) => void;
  deleteCustomWord: (wordId: string) => void;
  importCustomWords: (
    deckId: string,
    words: ParsedImportWord[]
  ) => { added: number; skippedDuplicates: number };
  importExtraVocab7000: (words: VocabWord[]) => number;
  // Learning, SRS & Mistakes
  recordAnswer: (
    wordId: string,
    isCorrect: boolean,
    srsRating?: SrsRating
  ) => { graduatedCandidate: boolean; weeklyJustCompleted: boolean };
  restoreWordSnapshot: (
    wordId: string,
    prevProgress: WordProgress | undefined,
    prevMistake: MistakeEntry | undefined
  ) => void;
  recordBattleMistakeByWord: (wordText: string) => void;
  removeFromMistakes: (wordId: string) => void;
  // Weekly Challenge
  currentWeek: WeeklyChallengeRecord;
  swapWeeklyWord: (wordId: string) => boolean;
  updateWeeklyPreference: (pref: WeeklyPreference, regenerate?: boolean) => void;
  // Battle & Ranked
  recordBattleResult: (params: {
    mode: BattleModeType;
    result: 'win' | 'loss' | 'completed';
    totalDamage: number;
    correctCount: number;
    wrongCount: number;
    maxCombo: number;
    opponentName?: string;
    placement?: number;
    playerCount?: number;
  }) => { rpDelta: number; newRp: number; promotedTierName?: string };
  updateBattleDisplayName: (name: string) => void;
  updateBattleAvatar: (avatarId: string) => void;
  // Settings & Backup
  updateSettings: (patch: Partial<UserSettings>) => void;
  toggleTheme: () => void;
  exportBackup: () => string;
  restoreBackup: (jsonText: string) => void;
  // Toasts
  toasts: ToastMessage[];
  pushToast: (message: string, type?: ToastMessage['type']) => void;
  dismissToast: (id: string) => void;
}

const AppContext = createContext<AppContextValue | null>(null);

function pickWeeklyWords(
  pool: VocabWord[],
  progress: Record<string, WordProgress>,
  preference: WeeklyPreference,
  excludeIds: Set<string> = new Set(),
  count = 10
): string[] {
  // Weekly Challenge strictly focuses on L5 & L6 advanced vocabulary
  const filtered = pool.filter((w) => {
    if (excludeIds.has(w.id)) return false;
    if (preference === 'level5') return w.level === 5;
    if (preference === 'level6') return w.level === 6;
    return w.level === 5 || w.level === 6;
  });

  const unmastered = filtered.filter((w) => getMasteryLevel(progress[w.id]) !== 'mastered');
  const mastered = filtered.filter((w) => getMasteryLevel(progress[w.id]) === 'mastered');

  if (preference === 'mixed') {
    const l5Unmastered = shuffleArray(unmastered.filter((w) => w.level === 5));
    const l6Unmastered = shuffleArray(unmastered.filter((w) => w.level === 6));
    const picked: VocabWord[] = [];
    const half = Math.ceil(count / 2);
    picked.push(...l5Unmastered.slice(0, half));
    picked.push(...l6Unmastered.slice(0, count - picked.length));

    const pickedSet = new Set(picked.map((w) => w.id));
    const remainder = shuffleArray([...unmastered, ...mastered]).filter((w) => !pickedSet.has(w.id));
    for (const w of remainder) {
      if (picked.length >= count) break;
      picked.push(w);
    }
    return picked.map((w) => w.id);
  }

  const ordered = [...shuffleArray(unmastered), ...shuffleArray(mastered)];
  return ordered.slice(0, count).map((w) => w.id);
}

function ensureCurrentWeek(data: AppData, vocab7000Pool: VocabWord[]): AppData {
  const { weekKey, startDate, endDate } = getWeekInfo(new Date());
  if (data.weeklyChallenges[weekKey]) {
    return data;
  }
  const wordIds = pickWeeklyWords(
    vocab7000Pool,
    data.progress,
    data.settings.weeklyPreference,
    new Set(),
    10
  );
  const newRecord: WeeklyChallengeRecord = {
    weekKey,
    startDate,
    endDate,
    preference: data.settings.weeklyPreference,
    wordIds,
    completedWordIds: [],
  };
  return {
    ...data,
    weeklyChallenges: {
      ...data.weeklyChallenges,
      [weekKey]: newRecord,
    },
  };
}

function readInitialRoomCodeFromUrl(): string | null {
  try {
    const params = new URLSearchParams(window.location.search);
    const code = params.get('room')?.trim().toUpperCase();
    return code && code.length >= 4 && code.length <= 6 ? code : null;
  } catch {
    return null;
  }
}

export const AppProvider: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const [data, setData] = useState<AppData>(() => {
    const loaded = loadLocalAppData();
    const initialPool = [...BUILTIN_VOCAB_7000, ...loaded.extraVocab7000];
    return ensureCurrentWeek(loaded, initialPool);
  });

  const [pendingRoomCode, setPendingRoomCode] = useState<string | null>(() =>
    readInitialRoomCodeFromUrl()
  );

  const [user, setUser] = useState<FirebaseUser | null>(null);
  const [authLoading, setAuthLoading] = useState<boolean>(isFirebaseReady);
  const [signingIn, setSigningIn] = useState<boolean>(false);
  const [loginStuck, setLoginStuck] = useState<boolean>(false);
  const inAppBrowserName = useMemo(() => detectInAppBrowser(), []);
  const stuckTimerRef = useRef<number | null>(null);
  const [syncStatus, setSyncStatus] = useState<SyncStatus>('local');
  const [syncError, setSyncError] = useState<string | null>(null);
  const [activeTab, setActiveTab] = useState<AppTab>(() =>
    readInitialRoomCodeFromUrl() ? 'arena' : 'dashboard'
  );
  const [notesSubTab, setNotesSubTab] = useState<NotesSubTab>('custom');
  const [vocab7000LevelFilter, setVocab7000LevelFilter] = useState<'all' | VocabLevel>('all');
  const [activeStudySession, setActiveStudySession] = useState<ActiveStudySession | null>(null);
  const [isImmersiveMode, setIsImmersiveMode] = useState<boolean>(false);
  const [toasts, setToasts] = useState<ToastMessage[]>([]);

  const isHydratingCloudRef = useRef(false);
  const saveTimerRef = useRef<number | null>(null);
  const dataRef = useRef(data);
  dataRef.current = data;

  const clearPendingRoomCode = useCallback(() => {
    setPendingRoomCode(null);
    try {
      const url = new URL(window.location.href);
      if (url.searchParams.has('room')) {
        url.searchParams.delete('room');
        window.history.replaceState({}, '', url.pathname + url.search);
      }
    } catch {
      // ignore
    }
  }, []);

  const pushToast = useCallback((message: string, type: ToastMessage['type'] = 'info') => {
    const id = `${Date.now()}-${Math.random().toString(36).slice(2, 7)}`;
    setToasts((prev) => [...prev.slice(-3), { id, type, message }]);
    window.setTimeout(() => {
      setToasts((prev) => prev.filter((t) => t.id !== id));
    }, 3600);
  }, []);

  const dismissToast = useCallback((id: string) => {
    setToasts((prev) => prev.filter((t) => t.id !== id));
  }, []);

  useEffect(() => {
    const root = document.documentElement;
    if (data.settings.theme === 'dark') {
      root.classList.add('dark');
    } else {
      root.classList.remove('dark');
    }
  }, [data.settings.theme]);

  useEffect(() => {
    saveLocalAppData(data);

    if (!isFirebaseReady || !user || isHydratingCloudRef.current) {
      return;
    }

    setSyncStatus('syncing');
    if (saveTimerRef.current) {
      window.clearTimeout(saveTimerRef.current);
    }

    saveTimerRef.current = window.setTimeout(async () => {
      try {
        await saveCloudAppData(user.uid, dataRef.current);
        setSyncStatus('synced');
        setSyncError(null);
      } catch (err) {
        console.warn('[Firestore] 雲端同步失敗:', err);
        setSyncStatus('error');
        setSyncError(
          err instanceof Error
            ? err.message
            : '雲端同步失敗，請確認 Firestore 安全規則已開啟。'
        );
      }
    }, 900);

    return () => {
      if (saveTimerRef.current) {
        window.clearTimeout(saveTimerRef.current);
      }
    };
  }, [data, user]);

  useEffect(() => {
    if (!isFirebaseReady) return;
    void consumeRedirectLoginResult().catch((err) => {
      const code = (err as { code?: string })?.code || '';
      if (code && code !== 'auth/popup-closed-by-user') {
        pushToast(`Google 登入失敗：${formatFirebaseAuthError(err)}`, 'error');
      }
    });
  }, [pushToast]);

  useEffect(() => {
    if (!isFirebaseReady) {
      setAuthLoading(false);
      setSyncStatus('local');
      return;
    }

    const unsubscribe = subscribeAuthState(async (nextUser) => {
      setUser(nextUser);
      setAuthLoading(false);
      if (nextUser) {
        setSigningIn(false);
        setLoginStuck(false);
        if (stuckTimerRef.current) {
          window.clearTimeout(stuckTimerRef.current);
          stuckTimerRef.current = null;
        }
      }

      if (!nextUser) {
        setSyncStatus('local');
        setSyncError(null);
        return;
      }

      setSyncStatus('syncing');
      isHydratingCloudRef.current = true;
      try {
        const cloudData = await loadCloudAppData(nextUser.uid);
        if (cloudData) {
          const pool = [...BUILTIN_VOCAB_7000, ...cloudData.extraVocab7000];
          const readyData = ensureCurrentWeek(cloudData, pool);
          setData(readyData);
          saveLocalAppData(readyData);
          setSyncStatus('synced');
          setSyncError(null);
          pushToast(`歡迎回來，${nextUser.displayName || '同學'}！已同步雲端學習紀錄。`, 'success');
        } else {
          await saveCloudAppData(nextUser.uid, dataRef.current);
          setSyncStatus('synced');
          setSyncError(null);
          pushToast('Google 登入成功！已將目前進度同步至雲端。', 'success');
        }
      } catch (err) {
        console.warn('[Firestore] 載入雲端資料失敗:', err);
        setSyncStatus('error');
        setSyncError('無法讀寫 Firestore（請確認已在 Firebase Console 建立資料庫並設定規則）。');
        pushToast('已登入 Google，但無法連線至 Firestore，資料暫存於本機。', 'warning');
      } finally {
        window.setTimeout(() => {
          isHydratingCloudRef.current = false;
        }, 100);
      }
    });

    return () => unsubscribe();
  }, [pushToast]);

  const vocab7000Words = useMemo(() => {
    return [...BUILTIN_VOCAB_7000, ...data.extraVocab7000];
  }, [data.extraVocab7000]);

  const allWords = useMemo(() => {
    return [...data.customWords, ...vocab7000Words];
  }, [data.customWords, vocab7000Words]);

  const wordMap = useMemo(() => {
    const map = new Map<string, VocabWord>();
    for (const w of allWords) {
      map.set(w.id, w);
    }
    return map;
  }, [allWords]);

  const wordByLowerMap = useMemo(() => {
    const map = new Map<string, VocabWord>();
    // Prefer custom words first, then vocab7000
    for (const w of vocab7000Words) {
      map.set(w.word.trim().toLowerCase(), w);
    }
    for (const w of data.customWords) {
      map.set(w.word.trim().toLowerCase(), w);
    }
    return map;
  }, [data.customWords, vocab7000Words]);

  const dueSrsWords = useMemo(
    () => getDueSrsWords(allWords, data.progress),
    [allWords, data.progress]
  );

  const currentWeek = useMemo(() => {
    const { weekKey, startDate, endDate } = getWeekInfo(new Date());
    const existing = data.weeklyChallenges[weekKey];
    if (existing) return existing;
    return {
      weekKey,
      startDate,
      endDate,
      preference: data.settings.weeklyPreference,
      wordIds: pickWeeklyWords(
        vocab7000Words,
        data.progress,
        data.settings.weeklyPreference,
        new Set(),
        10
      ),
      completedWordIds: [],
    };
  }, [data.weeklyChallenges, data.progress, data.settings.weeklyPreference, vocab7000Words]);

  const getWordsForScope = useCallback(
    (scope: StudyScope): VocabWord[] => {
      switch (scope.type) {
        case 'deck':
          return data.customWords.filter((w) => w.deckId === scope.deckId);
        case 'all-custom':
          return [...data.customWords];
        case 'weekly':
          return currentWeek.wordIds
            .map((id) => wordMap.get(id))
            .filter((w): w is VocabWord => Boolean(w));
        case 'mistakes':
          return Object.values(data.mistakes)
            .sort((a, b) => b.wrongCount - a.wrongCount || b.lastWrongAt - a.lastWrongAt)
            .map((m) => wordMap.get(m.wordId))
            .filter((w): w is VocabWord => Boolean(w));
        case 'srs-due':
          return getDueSrsWords(allWords, data.progress);
        case 'vocab7000':
          if (scope.level === 'all') return [...vocab7000Words];
          return vocab7000Words.filter((w) => w.level === scope.level);
        case 'custom-list':
          return scope.wordIds
            .map((id) => wordMap.get(id))
            .filter((w): w is VocabWord => Boolean(w));
      }
    },
    [data.customWords, data.mistakes, data.progress, currentWeek.wordIds, vocab7000Words, allWords, wordMap]
  );

  const openVocab7000Level = useCallback((level: 'all' | VocabLevel) => {
    setVocab7000LevelFilter(level);
    setNotesSubTab('vocab7000');
    setActiveTab('notes');
  }, []);

  const cancelLoginState = useCallback(() => {
    setSigningIn(false);
    setLoginStuck(false);
    if (stuckTimerRef.current) {
      window.clearTimeout(stuckTimerRef.current);
      stuckTimerRef.current = null;
    }
  }, []);

  const loginWithGoogleRedirect = useCallback(async () => {
    if (!isFirebaseReady) {
      pushToast('目前為本機體驗模式，尚未設定 Firebase 金鑰。', 'info');
      return;
    }
    setSigningIn(true);
    setLoginStuck(false);
    try {
      await signInWithGoogleRedirect();
    } catch (err) {
      cancelLoginState();
      pushToast(`跳轉登入失敗：${formatFirebaseAuthError(err)}`, 'error');
    }
  }, [pushToast, cancelLoginState]);

  const loginWithGoogle = useCallback(async () => {
    if (!isFirebaseReady) {
      pushToast('目前為本機體驗模式，尚未設定 Firebase 金鑰。', 'info');
      return;
    }
    if (inAppBrowserName) {
      pushToast(
        `偵測到 ${inAppBrowserName} 內建瀏覽器，Google 登入容易卡住，建議點右上角改用 Chrome / Safari 開啟！`,
        'warning'
      );
    }

    setSigningIn(true);
    setLoginStuck(false);
    if (stuckTimerRef.current) {
      window.clearTimeout(stuckTimerRef.current);
    }
    stuckTimerRef.current = window.setTimeout(() => {
      setLoginStuck(true);
    }, 8000);

    try {
      await signInWithGoogle();
    } catch (err) {
      const code = (err as { code?: string })?.code || '';
      if (code !== 'auth/popup-closed-by-user') {
        pushToast(`Google 登入失敗：${formatFirebaseAuthError(err)}`, 'error');
      }
    } finally {
      cancelLoginState();
    }
  }, [pushToast, inAppBrowserName, cancelLoginState]);

  const logout = useCallback(async () => {
    try {
      await signOutUser();
      setSyncStatus('local');
      pushToast('已登出帳號，目前資料仍保留於本機。', 'info');
    } catch {
      pushToast('登出時發生錯誤，請稍後再試。', 'error');
    }
  }, [pushToast]);

  const forceSyncNow = useCallback(async () => {
    if (!user || !isFirebaseReady) {
      pushToast('請先登入 Google 帳號才能同步雲端。', 'info');
      return;
    }
    setSyncStatus('syncing');
    try {
      await saveCloudAppData(user.uid, dataRef.current);
      setSyncStatus('synced');
      setSyncError(null);
      pushToast('已成功同步最新進度至雲端！', 'success');
    } catch {
      setSyncStatus('error');
      pushToast('雲端同步失敗，請檢查網路或 Firestore 權限設定。', 'error');
    }
  }, [user, pushToast]);

  const startStudySession = useCallback(
    (
      mode: StudyMode,
      scope: StudyScope,
      options?: { limit?: number; isRetryRound?: boolean }
    ) => {
      setActiveStudySession({
        mode,
        scope,
        sessionKey: Date.now(),
        limit: options?.limit,
        isRetryRound: options?.isRetryRound,
      });
    },
    []
  );

  const exitStudySession = useCallback(() => {
    setActiveStudySession(null);
  }, []);

  const createDeck = useCallback((name: string, description = '', color = 'sky'): Deck => {
    const now = Date.now();
    const deck: Deck = {
      id: `deck-${now}-${Math.random().toString(36).slice(2, 6)}`,
      name: name.trim(),
      description: description.trim(),
      color,
      createdAt: now,
      updatedAt: now,
    };
    setData((prev) => ({
      ...prev,
      updatedAt: now,
      decks: [deck, ...prev.decks],
    }));
    return deck;
  }, []);

  const updateDeck = useCallback(
    (deckId: string, patch: Partial<Pick<Deck, 'name' | 'description' | 'color'>>) => {
      const now = Date.now();
      setData((prev) => ({
        ...prev,
        updatedAt: now,
        decks: prev.decks.map((d) =>
          d.id === deckId ? { ...d, ...patch, updatedAt: now } : d
        ),
      }));
    },
    []
  );

  const deleteDeck = useCallback((deckId: string) => {
    const now = Date.now();
    setData((prev) => {
      const removedWordIds = new Set(
        prev.customWords.filter((w) => w.deckId === deckId).map((w) => w.id)
      );
      const nextMistakes = { ...prev.mistakes };
      for (const id of removedWordIds) {
        delete nextMistakes[id];
      }
      return {
        ...prev,
        updatedAt: now,
        decks: prev.decks.filter((d) => d.id !== deckId),
        customWords: prev.customWords.filter((w) => w.deckId !== deckId),
        mistakes: nextMistakes,
      };
    });
  }, []);

  const addCustomWord = useCallback((deckId: string, input: ParsedImportWord): VocabWord => {
    const now = Date.now();
    const word: VocabWord = {
      id: `custom-${now}-${Math.random().toString(36).slice(2, 7)}`,
      word: input.word.trim(),
      phonetic: input.phonetic?.trim() || '',
      pos: input.pos.trim() || 'n.',
      meaning: input.meaning.trim(),
      example: input.example?.trim() || '',
      exampleZh: input.exampleZh?.trim() || '',
      note: input.note?.trim() || '',
      source: 'custom',
      deckId,
      createdAt: now,
    };
    setData((prev) => ({
      ...prev,
      updatedAt: now,
      customWords: [word, ...prev.customWords],
      decks: prev.decks.map((d) => (d.id === deckId ? { ...d, updatedAt: now } : d)),
    }));
    return word;
  }, []);

  const updateCustomWord = useCallback(
    (wordId: string, patch: Partial<ParsedImportWord> & { deckId?: string }) => {
      const now = Date.now();
      setData((prev) => ({
        ...prev,
        updatedAt: now,
        customWords: prev.customWords.map((w) =>
          w.id === wordId
            ? {
                ...w,
                word: patch.word !== undefined ? patch.word.trim() : w.word,
                phonetic: patch.phonetic !== undefined ? patch.phonetic.trim() : w.phonetic,
                pos: patch.pos !== undefined ? patch.pos.trim() : w.pos,
                meaning: patch.meaning !== undefined ? patch.meaning.trim() : w.meaning,
                example: patch.example !== undefined ? patch.example.trim() : w.example,
                exampleZh: patch.exampleZh !== undefined ? patch.exampleZh.trim() : w.exampleZh,
                note: patch.note !== undefined ? patch.note.trim() : w.note,
                deckId: patch.deckId ?? w.deckId,
              }
            : w
        ),
      }));
    },
    []
  );

  const deleteCustomWord = useCallback((wordId: string) => {
    const now = Date.now();
    setData((prev) => {
      const nextMistakes = { ...prev.mistakes };
      delete nextMistakes[wordId];
      return {
        ...prev,
        updatedAt: now,
        customWords: prev.customWords.filter((w) => w.id !== wordId),
        mistakes: nextMistakes,
      };
    });
  }, []);

  const importCustomWords = useCallback(
    (deckId: string, words: ParsedImportWord[]) => {
      const now = Date.now();
      const existingInDeck = new Set(
        dataRef.current.customWords
          .filter((w) => w.deckId === deckId)
          .map((w) => w.word.toLowerCase())
      );

      const toAdd: VocabWord[] = [];
      let skippedDuplicates = 0;

      words.forEach((item, idx) => {
        const key = item.word.trim().toLowerCase();
        if (!key || existingInDeck.has(key)) {
          skippedDuplicates += 1;
          return;
        }
        existingInDeck.add(key);
        toAdd.push({
          id: `custom-${now}-${idx}-${Math.random().toString(36).slice(2, 6)}`,
          word: item.word.trim(),
          phonetic: item.phonetic?.trim() || '',
          pos: item.pos.trim() || 'n.',
          meaning: item.meaning.trim(),
          example: item.example?.trim() || '',
          exampleZh: item.exampleZh?.trim() || '',
          note: item.note?.trim() || '',
          source: 'custom',
          deckId,
          createdAt: now + idx,
        });
      });

      if (toAdd.length > 0) {
        setData((prev) => ({
          ...prev,
          updatedAt: now,
          customWords: [...toAdd, ...prev.customWords],
          decks: prev.decks.map((d) => (d.id === deckId ? { ...d, updatedAt: now } : d)),
        }));
      }

      return { added: toAdd.length, skippedDuplicates };
    },
    []
  );

  const importExtraVocab7000 = useCallback((words: VocabWord[]): number => {
    if (words.length === 0) return 0;
    const now = Date.now();
    setData((prev) => ({
      ...prev,
      updatedAt: now,
      extraVocab7000: [...prev.extraVocab7000, ...words],
    }));
    return words.length;
  }, []);

  const recordAnswer = useCallback(
    (wordId: string, isCorrect: boolean, srsRating?: SrsRating) => {
      const now = Date.now();
      const todayKey = formatLocalDate(new Date());
      const { weekKey, startDate, endDate } = getWeekInfo(new Date());
      const wordObj = wordMap.get(wordId);
      const effectiveRating: SrsRating = srsRating ?? (isCorrect ? 'easy' : 'forgot');
      const effectiveCorrect = effectiveRating !== 'forgot';

      const existingMistake = dataRef.current.mistakes[wordId];
      const graduatedCandidate = Boolean(
        effectiveRating === 'easy' &&
          existingMistake &&
          existingMistake.consecutiveCorrectInReview + 1 >= 2
      );

      const prevWeek = dataRef.current.weeklyChallenges[weekKey];
      let weeklyJustCompleted = false;
      if (
        effectiveCorrect &&
        prevWeek &&
        prevWeek.wordIds.includes(wordId) &&
        !prevWeek.completedWordIds.includes(wordId) &&
        !prevWeek.completedAt &&
        prevWeek.completedWordIds.length + 1 >= prevWeek.wordIds.length
      ) {
        weeklyJustCompleted = true;
      }

      setData((prev) => {
        const curProg = prev.progress[wordId] ?? {
          wordId,
          correctCount: 0,
          wrongCount: 0,
          streak: 0,
          lastReviewedAt: now,
        };
        const srsNext = calculateNextSrs(curProg, effectiveRating, now);

        const nextProg: WordProgress = {
          wordId,
          correctCount: curProg.correctCount + (effectiveCorrect ? 1 : 0),
          wrongCount: curProg.wrongCount + (effectiveCorrect ? 0 : 1),
          streak:
            effectiveRating === 'easy'
              ? curProg.streak + 1
              : effectiveRating === 'fuzzy'
                ? Math.max(1, curProg.streak)
                : 0,
          lastReviewedAt: now,
          lastResult: effectiveCorrect ? 'correct' : 'wrong',
          ...srsNext,
        };

        const nextMistakes = { ...prev.mistakes };
        const curMistake = nextMistakes[wordId];
        if (effectiveRating === 'forgot') {
          nextMistakes[wordId] = {
            wordId,
            wrongCount: (curMistake?.wrongCount ?? 0) + 1,
            lastWrongAt: now,
            consecutiveCorrectInReview: 0,
            source: wordObj?.source ?? curMistake?.source ?? 'custom',
          };
        } else if (effectiveRating === 'easy' && curMistake) {
          nextMistakes[wordId] = {
            ...curMistake,
            consecutiveCorrectInReview: curMistake.consecutiveCorrectInReview + 1,
          };
        }

        const curDay = prev.dailyActivity[todayKey] ?? {
          date: todayKey,
          reviewedCount: 0,
          correctCount: 0,
          wrongCount: 0,
        };
        const nextDailyActivity = {
          ...prev.dailyActivity,
          [todayKey]: {
            date: todayKey,
            reviewedCount: curDay.reviewedCount + 1,
            correctCount: curDay.correctCount + (effectiveCorrect ? 1 : 0),
            wrongCount: curDay.wrongCount + (effectiveCorrect ? 0 : 1),
          },
        };

        const nextWeeklyChallenges = { ...prev.weeklyChallenges };
        const curWeekRec = nextWeeklyChallenges[weekKey] ?? {
          weekKey,
          startDate,
          endDate,
          preference: prev.settings.weeklyPreference,
          wordIds: currentWeek.wordIds,
          completedWordIds: [],
        };

        if (effectiveCorrect && curWeekRec.wordIds.includes(wordId)) {
          const alreadyDone = curWeekRec.completedWordIds.includes(wordId);
          const nextCompleted = alreadyDone
            ? curWeekRec.completedWordIds
            : [...curWeekRec.completedWordIds, wordId];
          const allDone = nextCompleted.length >= curWeekRec.wordIds.length;
          nextWeeklyChallenges[weekKey] = {
            ...curWeekRec,
            completedWordIds: nextCompleted,
            completedAt: allDone ? curWeekRec.completedAt ?? now : curWeekRec.completedAt,
          };
        }

        return {
          ...prev,
          updatedAt: now,
          progress: { ...prev.progress, [wordId]: nextProg },
          mistakes: nextMistakes,
          dailyActivity: nextDailyActivity,
          weeklyChallenges: nextWeeklyChallenges,
        };
      });

      return { graduatedCandidate, weeklyJustCompleted };
    },
    [wordMap, currentWeek.wordIds]
  );

  const restoreWordSnapshot = useCallback(
    (
      wordId: string,
      prevProgress: WordProgress | undefined,
      prevMistake: MistakeEntry | undefined
    ) => {
      setData((prev) => {
        const nextProgress = { ...prev.progress };
        if (prevProgress) {
          nextProgress[wordId] = prevProgress;
        } else {
          delete nextProgress[wordId];
        }
        const nextMistakes = { ...prev.mistakes };
        if (prevMistake) {
          nextMistakes[wordId] = prevMistake;
        } else {
          delete nextMistakes[wordId];
        }
        return {
          ...prev,
          updatedAt: Date.now(),
          progress: nextProgress,
          mistakes: nextMistakes,
        };
      });
    },
    []
  );

  const recordBattleMistakeByWord = useCallback(
    (wordText: string) => {
      const matched = wordByLowerMap.get(wordText.trim().toLowerCase());
      if (matched) {
        recordAnswer(matched.id, false, 'forgot');
      }
    },
    [wordByLowerMap, recordAnswer]
  );

  const removeFromMistakes = useCallback((wordId: string) => {
    const now = Date.now();
    setData((prev) => {
      if (!prev.mistakes[wordId]) return prev;
      const nextMistakes = { ...prev.mistakes };
      delete nextMistakes[wordId];
      return {
        ...prev,
        updatedAt: now,
        mistakes: nextMistakes,
      };
    });
  }, []);

  const swapWeeklyWord = useCallback(
    (wordId: string): boolean => {
      const { weekKey } = getWeekInfo(new Date());
      const curRec = dataRef.current.weeklyChallenges[weekKey] ?? currentWeek;
      const exclude = new Set(curRec.wordIds);
      const candidates = pickWeeklyWords(
        vocab7000Words,
        dataRef.current.progress,
        curRec.preference,
        exclude,
        1
      );
      if (candidates.length === 0) {
        return false;
      }
      const replacementId = candidates[0];
      const now = Date.now();
      setData((prev) => {
        const weekRec = prev.weeklyChallenges[weekKey] ?? curRec;
        const nextWordIds = weekRec.wordIds.map((id) => (id === wordId ? replacementId : id));
        const nextCompleted = weekRec.completedWordIds.filter((id) => id !== wordId);
        return {
          ...prev,
          updatedAt: now,
          weeklyChallenges: {
            ...prev.weeklyChallenges,
            [weekKey]: {
              ...weekRec,
              wordIds: nextWordIds,
              completedWordIds: nextCompleted,
              completedAt:
                nextCompleted.length >= nextWordIds.length ? weekRec.completedAt : undefined,
            },
          },
        };
      });
      return true;
    },
    [currentWeek, vocab7000Words]
  );

  const updateWeeklyPreference = useCallback(
    (pref: WeeklyPreference, regenerate = false) => {
      const now = Date.now();
      const { weekKey, startDate, endDate } = getWeekInfo(new Date());
      setData((prev) => {
        const nextSettings: UserSettings = { ...prev.settings, weeklyPreference: pref };
        const nextWeekly = { ...prev.weeklyChallenges };

        if (regenerate) {
          const curRec = prev.weeklyChallenges[weekKey];
          const keptCompleted = curRec
            ? curRec.completedWordIds.filter((id) => {
                const w = wordMap.get(id);
                if (!w) return false;
                if (pref === 'level5') return w.level === 5;
                if (pref === 'level6') return w.level === 6;
                return w.level === 5 || w.level === 6;
              })
            : [];
          const needed = Math.max(0, 10 - keptCompleted.length);
          const freshIds = pickWeeklyWords(
            vocab7000Words,
            prev.progress,
            pref,
            new Set(keptCompleted),
            needed
          );
          const mergedIds = [...keptCompleted, ...freshIds];
          nextWeekly[weekKey] = {
            weekKey,
            startDate,
            endDate,
            preference: pref,
            wordIds: mergedIds,
            completedWordIds: keptCompleted,
            completedAt: keptCompleted.length >= mergedIds.length ? now : undefined,
          };
        } else if (nextWeekly[weekKey]) {
          nextWeekly[weekKey] = { ...nextWeekly[weekKey], preference: pref };
        }

        return {
          ...prev,
          updatedAt: now,
          settings: nextSettings,
          weeklyChallenges: nextWeekly,
        };
      });
    },
    [vocab7000Words, wordMap]
  );

  const updateSettings = useCallback((patch: Partial<UserSettings>) => {
    const now = Date.now();
    setData((prev) => ({
      ...prev,
      updatedAt: now,
      settings: { ...prev.settings, ...patch },
    }));
  }, []);

  const toggleTheme = useCallback(() => {
    setData((prev) => ({
      ...prev,
      updatedAt: Date.now(),
      settings: {
        ...prev.settings,
        theme: prev.settings.theme === 'dark' ? 'light' : 'dark',
      },
    }));
  }, []);

  const syncUserLeaderboard = useCallback(
    (nextRank: AppData['rankProfile']) => {
      if (!isFirebaseReady || !user) return;
      const tier = getRankTier(nextRank.rp).current;
      const displayName =
        nextRank.displayName?.trim() ||
        user.displayName?.trim() ||
        user.email?.split('@')[0] ||
        '匿名挑戰者';
      void upsertLeaderboardEntry({
        uid: user.uid,
        displayName,
        photoURL: user.photoURL || undefined,
        rp: nextRank.rp,
        tierId: tier.id,
        wins: nextRank.wins,
        matchesPlayed: nextRank.matchesPlayed,
        bestCombo: nextRank.bestCombo,
        highestMatchDamage: nextRank.highestMatchDamage,
        updatedAt: Date.now(),
      }).catch((err) => {
        console.warn('[Leaderboard] 同步排行榜失敗:', err);
      });
    },
    [user]
  );

  useEffect(() => {
    if (user && isFirebaseReady && data.rankProfile.matchesPlayed > 0) {
      syncUserLeaderboard(data.rankProfile);
    }
  }, [user, syncUserLeaderboard, data.rankProfile]);

  const recordBattleResult = useCallback(
    (params: {
      mode: BattleModeType;
      result: 'win' | 'loss' | 'completed';
      totalDamage: number;
      correctCount: number;
      wrongCount: number;
      maxCombo: number;
      opponentName?: string;
      placement?: number;
      playerCount?: number;
    }) => {
      const now = Date.now();
      const todayKey = formatLocalDate(new Date());
      const prevRank = dataRef.current.rankProfile;
      const prevTier = getRankTier(prevRank.rp).current;

      const rpDelta = calculateRankRpDelta({
        mode: params.mode,
        result: params.result,
        currentRp: prevRank.rp,
        correctCount: params.correctCount,
        maxCombo: params.maxCombo,
        totalDamage: params.totalDamage,
        placement: params.placement,
        playerCount: params.playerCount,
      });

      const newRp = Math.max(0, prevRank.rp + rpDelta);
      const nextTier = getRankTier(newRp).current;
      const promotedTierName =
        nextTier.minRp > prevTier.minRp ? nextTier.name : undefined;

      const matchRecord = {
        id: `match-${now}-${Math.random().toString(36).slice(2, 6)}`,
        mode: params.mode,
        result: params.result,
        rpDelta,
        totalDamage: params.totalDamage,
        correctCount: params.correctCount,
        wrongCount: params.wrongCount,
        maxCombo: params.maxCombo,
        opponentName: params.opponentName,
        playedAt: now,
      };

      const nextRank: AppData['rankProfile'] = {
        ...prevRank,
        rp: newRp,
        wins: prevRank.wins + (params.result === 'win' ? 1 : 0),
        losses: prevRank.losses + (params.result === 'loss' ? 1 : 0),
        matchesPlayed: prevRank.matchesPlayed + 1,
        bestCombo: Math.max(prevRank.bestCombo, params.maxCombo),
        highestMatchDamage: Math.max(prevRank.highestMatchDamage, params.totalDamage),
        totalBattleCorrect: prevRank.totalBattleCorrect + params.correctCount,
        history: [matchRecord, ...prevRank.history].slice(0, 25),
      };

      setData((prev) => {
        const curDay = prev.dailyActivity[todayKey] ?? {
          date: todayKey,
          reviewedCount: 0,
          correctCount: 0,
          wrongCount: 0,
        };
        return {
          ...prev,
          updatedAt: now,
          rankProfile: nextRank,
          dailyActivity: {
            ...prev.dailyActivity,
            [todayKey]: {
              date: todayKey,
              reviewedCount: curDay.reviewedCount + params.correctCount + params.wrongCount,
              correctCount: curDay.correctCount + params.correctCount,
              wrongCount: curDay.wrongCount + params.wrongCount,
            },
          },
        };
      });

      syncUserLeaderboard(nextRank);
      return { rpDelta, newRp, promotedTierName };
    },
    [syncUserLeaderboard]
  );

  const updateBattleDisplayName = useCallback(
    (name: string) => {
      const cleaned = name.trim().slice(0, 20);
      const nextRank = {
        ...dataRef.current.rankProfile,
        displayName: cleaned || undefined,
      };
      setData((prev) => ({
        ...prev,
        updatedAt: Date.now(),
        rankProfile: nextRank,
      }));
      syncUserLeaderboard(nextRank);
    },
    [syncUserLeaderboard]
  );

  const updateBattleAvatar = useCallback((avatarId: string) => {
    setData((prev) => ({
      ...prev,
      updatedAt: Date.now(),
      rankProfile: {
        ...prev.rankProfile,
        avatarId,
      },
    }));
  }, []);

  const exportBackup = useCallback(() => {
    return exportAppDataToJson(dataRef.current);
  }, []);

  const restoreBackup = useCallback(
    (jsonText: string) => {
      const restored = parseBackupJson(jsonText);
      const pool = [...BUILTIN_VOCAB_7000, ...restored.extraVocab7000];
      const finalData = ensureCurrentWeek(restored, pool);
      setData(finalData);
      saveLocalAppData(finalData);
      pushToast('已成功還原學習備份資料！', 'success');
    },
    [pushToast]
  );

  const value: AppContextValue = {
    data,
    user,
    authLoading,
    signingIn,
    loginStuck,
    inAppBrowserName,
    isFirebaseReady,
    syncStatus,
    syncError,
    activeTab,
    setActiveTab,
    notesSubTab,
    setNotesSubTab,
    vocab7000LevelFilter,
    setVocab7000LevelFilter,
    openVocab7000Level,
    activeStudySession,
    startStudySession,
    exitStudySession,
    isImmersiveMode,
    setIsImmersiveMode,
    pendingRoomCode,
    clearPendingRoomCode,
    builtinVocab7000: BUILTIN_VOCAB_7000,
    vocab7000Words,
    allWords,
    wordMap,
    wordByLowerMap,
    dueSrsWords,
    getWordsForScope,
    loginWithGoogle,
    loginWithGoogleRedirect,
    cancelLoginState,
    logout,
    forceSyncNow,
    createDeck,
    updateDeck,
    deleteDeck,
    addCustomWord,
    updateCustomWord,
    deleteCustomWord,
    importCustomWords,
    importExtraVocab7000,
    recordAnswer,
    restoreWordSnapshot,
    recordBattleMistakeByWord,
    removeFromMistakes,
    currentWeek,
    swapWeeklyWord,
    updateWeeklyPreference,
    recordBattleResult,
    updateBattleDisplayName,
    updateBattleAvatar,
    updateSettings,
    toggleTheme,
    exportBackup,
    restoreBackup,
    toasts,
    pushToast,
    dismissToast,
  };

  return <AppContext.Provider value={value}>{children}</AppContext.Provider>;
};

export function useApp(): AppContextValue {
  const ctx = useContext(AppContext);
  if (!ctx) {
    throw new Error('useApp 必須在 AppProvider 內使用');
  }
  return ctx;
}

export { createDefaultAppData };
