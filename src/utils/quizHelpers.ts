import type { VocabWord } from '../types';

export function shuffleArray<T>(items: T[]): T[] {
  const copy = [...items];
  for (let i = copy.length - 1; i > 0; i -= 1) {
    const j = Math.floor(Math.random() * (i + 1));
    [copy[i], copy[j]] = [copy[j], copy[i]];
  }
  return copy;
}

/**
 * Picks 3 plausible distractors for multiple-choice mode, preferring same POS
 * from all available vocabulary (user's custom words + L5/L6 pool).
 */
export function buildMultipleChoiceOptions(
  target: VocabWord,
  allPool: VocabWord[]
): VocabWord[] {
  const candidates = allPool.filter(
    (w) =>
      w.id !== target.id &&
      w.word.toLowerCase() !== target.word.toLowerCase() &&
      w.meaning.trim() !== target.meaning.trim()
  );

  const targetPosMain = target.pos.split('/')[0].trim().toLowerCase();
  const samePos = shuffleArray(
    candidates.filter((w) => w.pos.toLowerCase().includes(targetPosMain))
  );
  const others = shuffleArray(
    candidates.filter((w) => !w.pos.toLowerCase().includes(targetPosMain))
  );

  const chosen: VocabWord[] = [];
  const usedMeanings = new Set<string>([target.meaning.trim()]);

  for (const cand of [...samePos, ...others]) {
    if (chosen.length >= 3) break;
    if (!usedMeanings.has(cand.meaning.trim())) {
      usedMeanings.add(cand.meaning.trim());
      chosen.push(cand);
    }
  }

  return shuffleArray([target, ...chosen]);
}

function escapeRegExp(str: string): string {
  return str.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
}

/**
 * Replaces the target word (including common inflections like -s, -ed, -ing, -d, -es)
 * inside the example sentence with a blank placeholder.
 */
export function createClozeSentence(word: string, example?: string): {
  sentence: string;
  matchedForm: string;
  hasCloze: boolean;
} {
  if (!example || !example.trim()) {
    return { sentence: '', matchedForm: word, hasCloze: false };
  }

  const base = word.trim();
  const stem = base.length > 4 && base.endsWith('e') ? base.slice(0, -1) : base;
  const stemY = base.length > 3 && base.endsWith('y') ? base.slice(0, -1) : base;

  const patterns = [
    new RegExp(`\\b(${escapeRegExp(base)}(?:s|es|ed|d|ing|er|est|ly)?)\\b`, 'i'),
    new RegExp(`\\b(${escapeRegExp(stem)}(?:ing|ed|es|er|ation)?)\\b`, 'i'),
    new RegExp(`\\b(${escapeRegExp(stemY)}(?:ies|ied|ily)?)\\b`, 'i'),
  ];

  for (const regex of patterns) {
    const match = example.match(regex);
    if (match && match[1]) {
      const blank = '________';
      return {
        sentence: example.replace(regex, blank),
        matchedForm: match[1],
        hasCloze: true,
      };
    }
  }

  return { sentence: example, matchedForm: base, hasCloze: false };
}

export interface CharDiffSegment {
  char: string;
  status: 'correct' | 'wrong' | 'missing';
}

/**
 * Compares user input against expected word character-by-character for visual red/green feedback.
 */
export function compareSpelling(
  userInput: string,
  expected: string
): {
  isCorrect: boolean;
  userDiff: CharDiffSegment[];
  expectedDiff: CharDiffSegment[];
} {
  const cleanUser = userInput.trim();
  const cleanExpected = expected.trim();
  const normUser = cleanUser.toLowerCase();
  const normExpected = cleanExpected.toLowerCase();

  if (normUser === normExpected) {
    return {
      isCorrect: true,
      userDiff: [...cleanExpected].map((char) => ({ char, status: 'correct' })),
      expectedDiff: [...cleanExpected].map((char) => ({ char, status: 'correct' })),
    };
  }

  // Dynamic programming LCS alignment for clean character diff
  const m = normUser.length;
  const n = normExpected.length;
  const dp: number[][] = Array.from({ length: m + 1 }, () => Array(n + 1).fill(0));

  for (let i = m - 1; i >= 0; i -= 1) {
    for (let j = n - 1; j >= 0; j -= 1) {
      if (normUser[i] === normExpected[j]) {
        dp[i][j] = 1 + dp[i + 1][j + 1];
      } else {
        dp[i][j] = Math.max(dp[i + 1][j], dp[i][j + 1]);
      }
    }
  }

  const userDiff: CharDiffSegment[] = [];
  const expectedDiff: CharDiffSegment[] = [];
  let i = 0;
  let j = 0;

  while (i < m && j < n) {
    if (normUser[i] === normExpected[j]) {
      userDiff.push({ char: cleanUser[i], status: 'correct' });
      expectedDiff.push({ char: cleanExpected[j], status: 'correct' });
      i += 1;
      j += 1;
    } else if (dp[i + 1][j] >= dp[i][j + 1]) {
      userDiff.push({ char: cleanUser[i], status: 'wrong' });
      i += 1;
    } else {
      expectedDiff.push({ char: cleanExpected[j], status: 'missing' });
      j += 1;
    }
  }

  while (i < m) {
    userDiff.push({ char: cleanUser[i], status: 'wrong' });
    i += 1;
  }
  while (j < n) {
    expectedDiff.push({ char: cleanExpected[j], status: 'missing' });
    j += 1;
  }

  return { isCorrect: false, userDiff, expectedDiff };
}
