import { doc, getDoc, setDoc } from 'firebase/firestore';
import { db, isFirebaseReady } from './firebase';
import type { AppData } from '../types';

const LOCAL_STORAGE_KEY = 'tw_hs_vocab_app_data_v1';
const GEMINI_API_KEY_STORAGE = 'tw_hs_vocab_gemini_api_key';

export function getSavedGeminiApiKey(): string {
  try {
    return localStorage.getItem(GEMINI_API_KEY_STORAGE)?.trim() || '';
  } catch {
    return '';
  }
}

export function saveGeminiApiKey(key: string): void {
  try {
    const cleaned = key.trim();
    if (cleaned) {
      localStorage.setItem(GEMINI_API_KEY_STORAGE, cleaned);
    } else {
      localStorage.removeItem(GEMINI_API_KEY_STORAGE);
    }
  } catch {
    // ignore storage errors
  }
}

export function createDefaultAppData(): AppData {
  const prefersDark =
    typeof window !== 'undefined' &&
    window.matchMedia?.('(prefers-color-scheme: dark)').matches;

  const now = Date.now();
  const sampleDeckId = 'deck-sample-exam';

  return {
    version: 2,
    updatedAt: now,
    decks: [
      {
        id: sampleDeckId,
        name: '段考錯題筆記（範例）',
        description: '試著點進來翻卡、克漏字或聽力連播，或使用「AI 快速建卡」匯入你的考卷錯題！',
        color: 'sky',
        createdAt: now,
        updatedAt: now,
      },
    ],
    customWords: [
      {
        id: 'custom-sample-1',
        word: 'ubiquitous',
        phonetic: '/juːˈbɪk.wɪ.təs/',
        pos: 'adj.',
        meaning: '無所不在的、隨處可見的',
        example: 'Smartphones have become ubiquitous in modern high school life.',
        exampleZh: '智慧型手機在現代高中生活中已變得無所不在。',
        note: '學測閱測高頻字；同義詞 omnipresent；易混淆：ambiguous / unanimous',
        source: 'custom',
        deckId: sampleDeckId,
        createdAt: now,
      },
      {
        id: 'custom-sample-2',
        word: 'mitigate',
        phonetic: '/ˈmɪt.ɪ.ɡeɪt/',
        pos: 'v.',
        meaning: '減輕、緩和',
        example: 'Planting more trees helps mitigate the urban heat island effect.',
        exampleZh: '種植更多樹木有助於減緩都市熱島效應。',
        note: '常見搭配：mitigate risks / mitigate climate change；易混淆：aggravate / migrate',
        source: 'custom',
        deckId: sampleDeckId,
        createdAt: now,
      },
      {
        id: 'custom-sample-3',
        word: 'conscience',
        phonetic: '/ˈkɑːn.ʃəns/',
        pos: 'n.',
        meaning: '良心、道德心',
        example: 'After apologizing honestly, he finally had a clear conscience.',
        exampleZh: '誠實道歉後，他終於感到問心無愧。',
        note: '易混淆：conscience vs. conscious / consensus；搭配詞：a clear/guilty conscience',
        source: 'custom',
        deckId: sampleDeckId,
        createdAt: now,
      },
    ],
    extraVocab7000: [],
    progress: {},
    mistakes: {},
    weeklyChallenges: {},
    dailyActivity: {},
    settings: {
      theme: prefersDark ? 'dark' : 'light',
      accent: 'en-US',
      autoSpeak: false,
      weeklyPreference: 'mixed',
      swipeEnabled: false,
      shuffleOrder: true,
      autoPlayDelaySec: 2,
      autoPlayRate: 0.94,
    },
    rankProfile: {
      rp: 0,
      wins: 0,
      losses: 0,
      matchesPlayed: 0,
      bestCombo: 0,
      highestMatchDamage: 0,
      totalBattleCorrect: 0,
      avatarId: 'blade',
      history: [],
    },
  };
}

export function normalizeAppData(raw: Partial<AppData> | null | undefined): AppData {
  const defaults = createDefaultAppData();
  if (!raw || typeof raw !== 'object') {
    return defaults;
  }
  return {
    version: typeof raw.version === 'number' ? Math.max(2, raw.version) : 2,
    updatedAt: typeof raw.updatedAt === 'number' ? raw.updatedAt : Date.now(),
    decks: Array.isArray(raw.decks) ? raw.decks : defaults.decks,
    customWords: Array.isArray(raw.customWords) ? raw.customWords : defaults.customWords,
    extraVocab7000: Array.isArray(raw.extraVocab7000) ? raw.extraVocab7000 : [],
    progress: raw.progress && typeof raw.progress === 'object' ? raw.progress : {},
    mistakes: raw.mistakes && typeof raw.mistakes === 'object' ? raw.mistakes : {},
    weeklyChallenges:
      raw.weeklyChallenges && typeof raw.weeklyChallenges === 'object'
        ? raw.weeklyChallenges
        : {},
    dailyActivity:
      raw.dailyActivity && typeof raw.dailyActivity === 'object' ? raw.dailyActivity : {},
    settings: {
      theme:
        raw.settings?.theme === 'dark' || raw.settings?.theme === 'light'
          ? raw.settings.theme
          : defaults.settings.theme,
      accent: raw.settings?.accent === 'en-GB' ? 'en-GB' : 'en-US',
      autoSpeak: Boolean(raw.settings?.autoSpeak),
      weeklyPreference:
        raw.settings?.weeklyPreference === 'level5' ||
        raw.settings?.weeklyPreference === 'level6' ||
        raw.settings?.weeklyPreference === 'mixed'
          ? raw.settings.weeklyPreference
          : 'mixed',
      swipeEnabled: Boolean(raw.settings?.swipeEnabled),
      shuffleOrder:
        typeof raw.settings?.shuffleOrder === 'boolean' ? raw.settings.shuffleOrder : true,
      autoPlayDelaySec:
        typeof raw.settings?.autoPlayDelaySec === 'number' &&
        raw.settings.autoPlayDelaySec >= 0.5 &&
        raw.settings.autoPlayDelaySec <= 8
          ? raw.settings.autoPlayDelaySec
          : 2,
      autoPlayRate:
        typeof raw.settings?.autoPlayRate === 'number' &&
        raw.settings.autoPlayRate >= 0.6 &&
        raw.settings.autoPlayRate <= 1.5
          ? raw.settings.autoPlayRate
          : 0.94,
    },
    rankProfile: {
      rp: typeof raw.rankProfile?.rp === 'number' ? Math.max(0, raw.rankProfile.rp) : 0,
      wins: typeof raw.rankProfile?.wins === 'number' ? raw.rankProfile.wins : 0,
      losses: typeof raw.rankProfile?.losses === 'number' ? raw.rankProfile.losses : 0,
      matchesPlayed:
        typeof raw.rankProfile?.matchesPlayed === 'number' ? raw.rankProfile.matchesPlayed : 0,
      bestCombo: typeof raw.rankProfile?.bestCombo === 'number' ? raw.rankProfile.bestCombo : 0,
      highestMatchDamage:
        typeof raw.rankProfile?.highestMatchDamage === 'number'
          ? raw.rankProfile.highestMatchDamage
          : 0,
      totalBattleCorrect:
        typeof raw.rankProfile?.totalBattleCorrect === 'number'
          ? raw.rankProfile.totalBattleCorrect
          : 0,
      displayName:
        typeof raw.rankProfile?.displayName === 'string' ? raw.rankProfile.displayName : undefined,
      avatarId:
        typeof raw.rankProfile?.avatarId === 'string' ? raw.rankProfile.avatarId : 'blade',
      history: Array.isArray(raw.rankProfile?.history) ? raw.rankProfile.history.slice(0, 25) : [],
    },
  };
}

export function loadLocalAppData(): AppData {
  try {
    const raw = localStorage.getItem(LOCAL_STORAGE_KEY);
    if (!raw) return createDefaultAppData();
    const parsed = JSON.parse(raw) as Partial<AppData>;
    return normalizeAppData(parsed);
  } catch (err) {
    console.warn('[Storage] 無法讀取本機資料，將重設為預設值:', err);
    return createDefaultAppData();
  }
}

export function saveLocalAppData(data: AppData): void {
  try {
    localStorage.setItem(LOCAL_STORAGE_KEY, JSON.stringify(data));
  } catch (err) {
    console.warn('[Storage] 寫入 localStorage 失敗:', err);
  }
}

function stripUndefined<T>(obj: T): T {
  return JSON.parse(JSON.stringify(obj)) as T;
}

export async function loadCloudAppData(uid: string): Promise<AppData | null> {
  if (!isFirebaseReady || !db) return null;
  const docRef = doc(db, 'users', uid, 'appData', 'main');
  const snap = await getDoc(docRef);
  if (!snap.exists()) return null;
  return normalizeAppData(snap.data() as Partial<AppData>);
}

export async function saveCloudAppData(uid: string, data: AppData): Promise<void> {
  if (!isFirebaseReady || !db) return;
  const docRef = doc(db, 'users', uid, 'appData', 'main');
  await setDoc(docRef, stripUndefined(data), { merge: false });
}

export function exportAppDataToJson(data: AppData): string {
  return JSON.stringify(
    {
      app: 'taiwan-hs-vocab-app',
      exportedAt: new Date().toISOString(),
      data,
    },
    null,
    2
  );
}

export function parseBackupJson(text: string): AppData {
  const cleaned = text.trim();
  const parsed = JSON.parse(cleaned) as { data?: Partial<AppData> } & Partial<AppData>;
  const candidate = parsed.data && typeof parsed.data === 'object' ? parsed.data : parsed;
  if (!candidate || typeof candidate !== 'object') {
    throw new Error('備份檔格式不正確，請確認為本系統匯出的 JSON 檔案。');
  }
  if (!Array.isArray(candidate.decks) && !Array.isArray(candidate.customWords) && !candidate.progress) {
    throw new Error('找不到有效的學習資料欄位，請確認 JSON 檔案內容。');
  }
  return normalizeAppData({
    ...candidate,
    updatedAt: Date.now(),
  });
}
