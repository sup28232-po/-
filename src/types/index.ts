export type WordSource = 'custom' | 'vocab7000';
export type VocabLevel = 1 | 2 | 3 | 4 | 5 | 6;
export type MasteryLevel = 'unlearned' | 'needs-work' | 'familiar' | 'mastered';
export type WeeklyPreference = 'mixed' | 'level5' | 'level6';
export type SrsRating = 'forgot' | 'fuzzy' | 'easy';
export type StudyMode =
  | 'flashcard'
  | 'multiple-choice'
  | 'sentence-cloze'
  | 'collocation'
  | 'typing'
  | 'audio-autoplay';
export type AppTab = 'dashboard' | 'notes' | 'mistakes' | 'arena';
export type NotesSubTab = 'custom' | 'vocab7000';

export type BattleModeType = 'solo-hp' | 'duel-1v1' | 'multiplayer-brawl' | 'endless-ranked';
export type BattleRuleType = 'hp-ko' | 'endless';
export type BattleDirection = 'mixed' | 'en-to-zh' | 'zh-to-en';
export type BattleDifficulty = 'easy' | 'medium' | 'boss';
export type BattleVocabScope = 'battle-4000-5000' | 'vocab7000' | 'custom' | 'mistakes';

export interface BattleWord {
  id: string;
  word: string;
  level: VocabLevel;
  phonetic: string;
  pos: string;
  meaning: string;
  example?: string;
  exampleZh?: string;
  note?: string;
  sourceWordId?: string;
}

export interface BattleMatchSummary {
  id: string;
  mode: BattleModeType;
  result: 'win' | 'loss' | 'completed';
  rpDelta: number;
  totalDamage: number;
  correctCount: number;
  wrongCount: number;
  maxCombo: number;
  opponentName?: string;
  playedAt: number;
}

export interface RankProfile {
  rp: number;
  wins: number;
  losses: number;
  matchesPlayed: number;
  bestCombo: number;
  highestMatchDamage: number;
  totalBattleCorrect: number;
  displayName?: string;
  avatarId?: string;
  history: BattleMatchSummary[];
}

export interface LeaderboardEntry {
  uid: string;
  displayName: string;
  photoURL?: string;
  rp: number;
  tierId: string;
  wins: number;
  matchesPlayed: number;
  bestCombo: number;
  highestMatchDamage: number;
  updatedAt: number;
}

export interface BattlePlayerState {
  uid: string;
  displayName: string;
  photoURL?: string;
  avatarId?: string;
  rp: number;
  hp: number;
  maxHp: number;
  totalDamage: number;
  correctCount: number;
  wrongCount: number;
  combo: number;
  maxCombo: number;
  lastDamage: number;
  lastHitAt: number;
  isEliminated?: boolean;
  joinedAt: number;
}

export interface BattleRoomEvent {
  uid: string;
  playerName: string;
  damage: number;
  combo: number;
  speedTag: string;
  isCrit: boolean;
  isSelfHit?: boolean;
  ts: number;
}

export interface BattleRoom {
  roomCode: string;
  mode: 'duel-1v1' | 'multiplayer-brawl';
  rule: BattleRuleType;
  direction: BattleDirection;
  hostUid: string;
  status: 'waiting' | 'playing' | 'finished';
  seed: number;
  maxPlayers: number;
  initialHp: number;
  createdAt: number;
  startedAt?: number;
  finishedAt?: number;
  winnerUid?: string;
  players: Record<string, BattlePlayerState>;
  lastEvent?: BattleRoomEvent;
}

export interface VocabWord {
  id: string;
  word: string;
  phonetic?: string;
  pos: string;
  meaning: string;
  example?: string;
  exampleZh?: string;
  note?: string;
  source: WordSource;
  deckId?: string;
  level?: VocabLevel;
  createdAt: number;
}

export interface RawVocabItem {
  word: string;
  level: VocabLevel;
  phonetic?: string;
  pos: string;
  meaning: string;
  example?: string;
  exampleZh?: string;
  note?: string;
}

export type RawVocabL5L6 = RawVocabItem;

export interface Deck {
  id: string;
  name: string;
  description?: string;
  color: string;
  createdAt: number;
  updatedAt: number;
}

export interface WordProgress {
  wordId: string;
  correctCount: number;
  wrongCount: number;
  streak: number;
  lastReviewedAt: number;
  lastResult?: 'correct' | 'wrong';
  // v2.0 SRS Spaced Repetition Fields (optional for full backwards compatibility)
  nextReviewAt?: number;
  interval?: number; // in days
  easeFactor?: number;
  repetitions?: number;
  lastRating?: SrsRating;
}

export interface MistakeEntry {
  wordId: string;
  wrongCount: number;
  lastWrongAt: number;
  consecutiveCorrectInReview: number;
  source: WordSource;
}

export interface WeeklyChallengeRecord {
  weekKey: string;
  startDate: string;
  endDate: string;
  preference: WeeklyPreference;
  wordIds: string[];
  completedWordIds: string[];
  completedAt?: number;
}

export interface DailyActivity {
  date: string; // YYYY-MM-DD
  reviewedCount: number;
  correctCount: number;
  wrongCount: number;
}

export interface UserSettings {
  theme: 'light' | 'dark';
  accent: 'en-US' | 'en-GB';
  autoSpeak: boolean;
  weeklyPreference: WeeklyPreference;
  // v2.0 New Settings (defaults safely backfilled in normalizeAppData)
  swipeEnabled: boolean;
  shuffleOrder: boolean;
  autoPlayDelaySec: number;
  autoPlayRate: number;
}

export interface AppData {
  version: number;
  updatedAt: number;
  decks: Deck[];
  customWords: VocabWord[];
  extraVocab7000: VocabWord[];
  progress: Record<string, WordProgress>;
  mistakes: Record<string, MistakeEntry>;
  weeklyChallenges: Record<string, WeeklyChallengeRecord>;
  dailyActivity: Record<string, DailyActivity>;
  settings: UserSettings;
  rankProfile: RankProfile;
}

export type StudyScope =
  | { type: 'deck'; deckId: string; label: string }
  | { type: 'all-custom'; label: string }
  | { type: 'weekly'; label: string }
  | { type: 'mistakes'; label: string }
  | { type: 'srs-due'; label: string }
  | { type: 'vocab7000'; level: 'all' | VocabLevel; label: string }
  | { type: 'custom-list'; wordIds: string[]; label: string; isMistakeReview?: boolean };

export interface SessionResult {
  mode: StudyMode;
  scopeLabel: string;
  total: number;
  correct: number;
  wrong: number;
  fuzzy?: number;
  durationMs: number;
  wrongWordIds: string[];
  graduatedCandidateIds: string[];
  weeklyJustCompleted?: boolean;
  isRetryRound?: boolean;
}

export interface ToastMessage {
  id: string;
  type: 'success' | 'error' | 'info' | 'warning';
  message: string;
}
