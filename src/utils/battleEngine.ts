import rawL4 from '../data/vocabBattleL4.json';
import rawL5L6 from '../data/vocabL5L6.json';
import type { BattleDirection, BattleModeType, BattleWord, RawVocabL5L6 } from '../types';
import { shuffleArray } from './quizHelpers';

interface RawL4Item {
  word: string;
  level: 4;
  phonetic: string;
  pos: string;
  meaning: string;
}

/**
 * Combined 4000–5000 vocabulary pool (Taiwan CEEC Level 4 + Level 5)
 * Deduplicated by lowercase word.
 */
export const BATTLE_VOCAB_4000_5000: BattleWord[] = (() => {
  const seen = new Set<string>();
  const result: BattleWord[] = [];

  for (const item of rawL4 as RawL4Item[]) {
    const key = item.word.trim().toLowerCase();
    if (seen.has(key)) continue;
    seen.add(key);
    result.push({
      id: `battle-l4-${key.replace(/[^a-z0-9]/g, '')}`,
      word: item.word,
      level: 4,
      phonetic: item.phonetic,
      pos: item.pos,
      meaning: item.meaning,
    });
  }

  for (const item of (rawL5L6 as RawVocabL5L6[]).filter((w) => w.level === 5)) {
    const key = item.word.trim().toLowerCase();
    if (seen.has(key)) continue;
    seen.add(key);
    result.push({
      id: `battle-l5-${key.replace(/[^a-z0-9]/g, '')}`,
      word: item.word,
      level: 5,
      phonetic: item.phonetic ?? '',
      pos: item.pos,
      meaning: item.meaning,
    });
  }

  return result;
})();

export interface RankTier {
  id: string;
  name: string;
  minRp: number;
  maxRp: number | null;
  badgeEmoji: string;
  badgeClass: string;
  barClass: string;
  accentText: string;
}

export const RANK_TIERS: RankTier[] = [
  {
    id: 'bronze',
    name: '青銅詞徒',
    minRp: 0,
    maxRp: 299,
    badgeEmoji: '🥉',
    badgeClass:
      'border-slate-300 bg-slate-100 text-slate-700 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-200',
    barClass: 'from-slate-500 to-slate-400',
    accentText: 'text-slate-600 dark:text-slate-300',
  },
  {
    id: 'silver',
    name: '白銀學士',
    minRp: 300,
    maxRp: 699,
    badgeEmoji: '🥈',
    badgeClass:
      'border-sky-200 bg-sky-50 text-sky-700 dark:border-sky-800 dark:bg-sky-950/60 dark:text-sky-300',
    barClass: 'from-sky-500 to-slate-400',
    accentText: 'text-sky-600 dark:text-sky-400',
  },
  {
    id: 'gold',
    name: '黃金詞師',
    minRp: 700,
    maxRp: 1199,
    badgeEmoji: '🥇',
    badgeClass:
      'border-cyan-300 bg-cyan-50 text-cyan-800 dark:border-cyan-800 dark:bg-cyan-950/60 dark:text-cyan-300',
    barClass: 'from-cyan-500 to-sky-500',
    accentText: 'text-cyan-700 dark:text-cyan-300',
  },
  {
    id: 'platinum',
    name: '白金賢者',
    minRp: 1200,
    maxRp: 1799,
    badgeEmoji: '💎',
    badgeClass:
      'border-teal-300 bg-teal-50 text-teal-800 dark:border-teal-800 dark:bg-teal-950/60 dark:text-teal-300',
    barClass: 'from-teal-500 to-cyan-400',
    accentText: 'text-teal-700 dark:text-teal-300',
  },
  {
    id: 'diamond',
    name: '鑽石詞王',
    minRp: 1800,
    maxRp: 2499,
    badgeEmoji: '💠',
    badgeClass:
      'border-blue-300 bg-blue-50 text-blue-800 dark:border-blue-800 dark:bg-blue-950/60 dark:text-blue-300',
    barClass: 'from-blue-600 to-sky-400',
    accentText: 'text-blue-700 dark:text-blue-300',
  },
  {
    id: 'master',
    name: '極光大師',
    minRp: 2500,
    maxRp: 3499,
    badgeEmoji: '👑',
    badgeClass:
      'border-sky-400 bg-gradient-to-r from-sky-100 to-teal-100 text-sky-900 dark:border-sky-700 dark:from-sky-950 dark:to-teal-950 dark:text-sky-200',
    barClass: 'from-sky-600 via-cyan-500 to-teal-400',
    accentText: 'text-sky-700 dark:text-sky-300',
  },
  {
    id: 'legend',
    name: '冰川傳說',
    minRp: 3500,
    maxRp: null,
    badgeEmoji: '⚡',
    badgeClass:
      'border-teal-400 bg-gradient-to-r from-sky-600 to-teal-500 text-white shadow-sm',
    barClass: 'from-sky-500 via-teal-400 to-emerald-400',
    accentText: 'text-teal-600 dark:text-teal-300',
  },
];

export function getRankTier(rp: number): {
  current: RankTier;
  next: RankTier | null;
  progressPct: number;
  rpToNext: number;
} {
  const safeRp = Math.max(0, Math.floor(rp));
  let idx = 0;
  for (let i = 0; i < RANK_TIERS.length; i += 1) {
    if (safeRp >= RANK_TIERS[i].minRp) {
      idx = i;
    }
  }
  const current = RANK_TIERS[idx];
  const next = idx + 1 < RANK_TIERS.length ? RANK_TIERS[idx + 1] : null;
  if (!next) {
    return { current, next: null, progressPct: 100, rpToNext: 0 };
  }
  const span = next.minRp - current.minRp;
  const gained = safeRp - current.minRp;
  return {
    current,
    next,
    progressPct: Math.min(100, Math.max(0, Math.round((gained / span) * 100))),
    rpToNext: Math.max(0, next.minRp - safeRp),
  };
}

export interface DamageCalculation {
  damage: number;
  speedMultiplier: number;
  totalCorrectMultiplier: number;
  comboMultiplier: number;
  speedTag: string;
  isCrit: boolean;
}

/**
 * Core battle damage engine:
 * - Faster answer => higher speed multiplier (up to 2.0x CRITICAL)
 * - More total correct answers in match => permanent stacking multiplier (+12% per correct, infinite!)
 * - Higher consecutive combo streak => escalating combo multiplier (+25% per streak, up to 5.0x!)
 */
export function calculateBattleDamage(
  responseMs: number,
  newTotalCorrect: number,
  newCombo: number
): DamageCalculation {
  const sec = Math.max(0.1, responseMs / 1000);
  let speedMultiplier = 1.0;
  let speedTag = '穩定命中';
  let isCrit = false;

  if (sec <= 1.6) {
    speedMultiplier = 2.0;
    speedTag = '極速暴擊';
    isCrit = true;
  } else if (sec <= 2.8) {
    speedMultiplier = 1.65;
    speedTag = '迅捷連斬';
    isCrit = newCombo >= 5;
  } else if (sec <= 4.5) {
    speedMultiplier = 1.3;
    speedTag = '精準打擊';
  } else if (sec <= 7.0) {
    speedMultiplier = 1.1;
    speedTag = '標準攻擊';
  }

  const totalCorrectMultiplier = Number((1 + newTotalCorrect * 0.12).toFixed(2));
  const comboMultiplier = Number((1 + Math.min(newCombo * 0.25, 4.0)).toFixed(2));
  const damage = Math.round(100 * speedMultiplier * totalCorrectMultiplier * comboMultiplier);

  return {
    damage,
    speedMultiplier,
    totalCorrectMultiplier,
    comboMultiplier,
    speedTag,
    isCrit,
  };
}

export function calculateRankRpDelta(params: {
  mode: BattleModeType;
  result: 'win' | 'loss' | 'completed';
  currentRp: number;
  correctCount: number;
  maxCombo: number;
  totalDamage: number;
  placement?: number; // 1-indexed for multiplayer
  playerCount?: number;
}): number {
  const { mode, result, currentRp, correctCount, maxCombo, totalDamage, placement, playerCount } =
    params;

  if (mode === 'endless-ranked') {
    if (correctCount === 0) return 0;
    const base = Math.min(60, Math.floor(correctCount * 1.6));
    const comboBonus = Math.min(25, Math.floor(maxCombo * 1.2));
    const dmgBonus = Math.min(30, Math.floor(totalDamage / 2500));
    return Math.max(5, base + comboBonus + dmgBonus);
  }

  if (mode === 'multiplayer-brawl' && placement && playerCount) {
    if (placement === 1) {
      return 48 + Math.min(22, Math.floor(maxCombo * 1.5));
    }
    if (placement === 2) {
      return 28 + Math.min(12, Math.floor(maxCombo));
    }
    if (placement === 3) {
      return 15 + Math.min(8, Math.floor(correctCount * 0.5));
    }
    return currentRp >= 700 ? -8 : 6;
  }

  // 1v1 duel
  if (result === 'win') {
    const comboBonus = Math.min(20, Math.floor(maxCombo * 1.5));
    const dmgBonus = Math.min(15, Math.floor(totalDamage / 3000));
    return 35 + comboBonus + dmgBonus;
  }

  // Loss protection for lower tiers so students stay motivated
  if (currentRp < 300) return Math.min(12, Math.max(4, Math.floor(correctCount * 0.6)));
  if (currentRp < 700) return -6;
  return -14;
}

export interface BattleQuestion {
  target: BattleWord;
  options: BattleWord[];
  direction: 'en-to-zh' | 'zh-to-en';
}

export function generateBattleQuestion(
  directionPref: BattleDirection,
  recentWordIds: string[] = []
): BattleQuestion {
  const recentSet = new Set(recentWordIds.slice(-24));
  const candidates = BATTLE_VOCAB_4000_5000.filter((w) => !recentSet.has(w.id));
  const pool = candidates.length > 0 ? candidates : BATTLE_VOCAB_4000_5000;
  const target = pool[Math.floor(Math.random() * pool.length)];

  const targetPos = target.pos.split('/')[0].trim().toLowerCase();
  const others = BATTLE_VOCAB_4000_5000.filter(
    (w) => w.id !== target.id && w.meaning !== target.meaning
  );
  const samePos = shuffleArray(others.filter((w) => w.pos.toLowerCase().includes(targetPos)));
  const diffPos = shuffleArray(others.filter((w) => !w.pos.toLowerCase().includes(targetPos)));

  const distractors: BattleWord[] = [];
  const usedMeanings = new Set<string>([target.meaning]);
  for (const item of [...samePos, ...diffPos]) {
    if (distractors.length >= 3) break;
    if (!usedMeanings.has(item.meaning)) {
      usedMeanings.add(item.meaning);
      distractors.push(item);
    }
  }

  const direction: 'en-to-zh' | 'zh-to-en' =
    directionPref === 'mixed'
      ? Math.random() < 0.6
        ? 'en-to-zh'
        : 'zh-to-en'
      : directionPref;

  return {
    target,
    options: shuffleArray([target, ...distractors]),
    direction,
  };
}

export function generateRoomCode(): string {
  const chars = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';
  let code = '';
  for (let i = 0; i < 6; i += 1) {
    code += chars[Math.floor(Math.random() * chars.length)];
  }
  return code;
}
