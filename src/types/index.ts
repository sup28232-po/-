export type WordSource = 'custom' | 'vocab7000';
export type VocabLevel = 5 | 6;
export type MasteryLevel = 'unlearned' | 'needs-work' | 'familiar' | 'mastered';
export type WeeklyPreference = 'mixed' | 'level5' | 'level6';
export type StudyMode = 'flashcard' | 'multiple-choice' | 'typing';
export type AppTab = 'dashboard' | 'notes' | 'study' | 'mistakes' | 'vocab7000';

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

export interface RawVocabL5L6 {
  word: string;
  level: VocabLevel;
  phonetic: string;
  pos: string;
  meaning: string;
  example: string;
  exampleZh: string;
  note?: string;
}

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
}

export type StudyScope =
  | { type: 'deck'; deckId: string; label: string }
  | { type: 'all-custom'; label: string }
  | { type: 'weekly'; label: string }
  | { type: 'mistakes'; label: string }
  | { type: 'vocab7000'; level: 'all' | 5 | 6; label: string }
  | { type: 'custom-list'; wordIds: string[]; label: string; isMistakeReview?: boolean };

export interface SessionResult {
  mode: StudyMode;
  scopeLabel: string;
  total: number;
  correct: number;
  wrong: number;
  durationMs: number;
  wrongWordIds: string[];
  graduatedCandidateIds: string[];
  weeklyJustCompleted?: boolean;
}

export interface ToastMessage {
  id: string;
  type: 'success' | 'error' | 'info' | 'warning';
  message: string;
}
