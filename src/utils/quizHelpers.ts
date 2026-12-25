import type { VocabWord } from '../types';

export function shuffleArray<T>(items: T[]): T[] {
  const copy = [...items];
  for (let i = copy.length - 1; i > 0; i -= 1) {
    const j = Math.floor(Math.random() * (i + 1));
    [copy[i], copy[j]] = [copy[j], copy[i]];
  }
  return copy;
}

export function escapeRegExp(str: string): string {
  return str.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
}

function getBaseWordForms(rawWord: string): string[] {
  const primary = rawWord.split('/')[0].replace(/\([^)]*\)/g, '').trim();
  const base = primary || rawWord.trim();
  const forms = new Set<string>([base]);
  if (base.length > 4 && base.endsWith('e')) {
    forms.add(base.slice(0, -1));
  }
  if (base.length > 3 && base.endsWith('y')) {
    forms.add(base.slice(0, -1));
  }
  return Array.from(forms).filter(Boolean);
}

/**
 * Builds a regex that matches the target word and common inflections in a sentence.
 */
export function buildWordMatchRegex(word: string, flags = 'gi'): RegExp | null {
  const primary = word.split('/')[0].replace(/\([^)]*\)/g, '').trim();
  if (!primary) return null;

  // Handle multi-word phrases directly
  if (primary.includes(' ')) {
    return new RegExp(`(${escapeRegExp(primary)})`, flags);
  }

  const parts: string[] = [];
  parts.push(`${escapeRegExp(primary)}(?:s|es|ed|d|ing|er|est|ly|al|ic)?`);
  if (primary.length > 4 && primary.endsWith('e')) {
    parts.push(`${escapeRegExp(primary.slice(0, -1))}(?:ing|ed|es|er|ation|ion|al)?`);
  }
  if (primary.length > 3 && primary.endsWith('y')) {
    parts.push(`${escapeRegExp(primary.slice(0, -1))}(?:ies|ied|ily|ier|iest)?`);
  }
  return new RegExp(`\\b(${parts.join('|')})\\b`, flags);
}

/**
 * Splits an example sentence into segments for highlighting target word occurrences.
 */
export function splitExampleForHighlight(
  word: string,
  example: string
): Array<{ text: string; isTarget: boolean }> {
  if (!example) return [];
  const regex = buildWordMatchRegex(word, 'gi');
  if (!regex) return [{ text: example, isTarget: false }];

  const segments: Array<{ text: string; isTarget: boolean }> = [];
  let lastIndex = 0;
  let match: RegExpExecArray | null;
  while ((match = regex.exec(example)) !== null) {
    if (match.index > lastIndex) {
      segments.push({ text: example.slice(lastIndex, match.index), isTarget: false });
    }
    segments.push({ text: match[0], isTarget: true });
    lastIndex = match.index + match[0].length;
    if (match[0].length === 0) break;
  }
  if (lastIndex < example.length) {
    segments.push({ text: example.slice(lastIndex), isTarget: false });
  }
  return segments.length > 0 ? segments : [{ text: example, isTarget: false }];
}

/**
 * Picks 3 plausible distractors for multiple-choice mode, preferring same POS
 * from all available vocabulary.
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

const STOP_WORDS = new Set([
  'v', 'n', 'adj', 'adv', 'phr', 'prep', 'conj', 'pron', 'vs', 'sb', 'sth',
  'to', 'of', 'in', 'on', 'at', 'by', 'for', 'with', 'from', 'into', 'out',
  'up', 'down', 'off', 'over', 'the', 'a', 'an', 'and', 'or', 'be', 'is',
  'are', 'do', 'does', 'did', 'have', 'has', 'one', 'ones', 'make', 'take',
  'get', 'put', 'set', 'go', 'as', 'it', 'its', 'not', 'no', 'more', 'most',
  'very', 'also', 'can', 'may', 'will', 'that', 'this', 'level', 'l1', 'l2',
  'l3', 'l4', 'l5', 'l6', 'eg', 'ex', 'etc', 'ing', 'ed',
]);

/**
 * Extracts confusable / related English words from a word's exam note
 * (e.g. "易混淆：conscience vs. conscious / consensus").
 */
export function extractConfusableWordsFromNote(targetWord: string, note?: string): string[] {
  if (!note || !note.trim()) return [];

  const targetForms = new Set(getBaseWordForms(targetWord).map((f) => f.toLowerCase()));
  targetForms.add(targetWord.trim().toLowerCase());

  // Prioritize segments after confusable/comparison markers if present
  const markerMatch = note.match(/(?:易混淆|混淆|辨析|比較|同義|反義|vs\.?)[:：]?\s*([^；。\n]+)/i);
  const prioritizedText = markerMatch ? `${markerMatch[1]} ${note}` : note;

  const tokens = prioritizedText.match(/[a-zA-Z]{3,}(?:-[a-zA-Z]{2,})?/g) || [];
  const found: string[] = [];
  const seen = new Set<string>();

  for (const rawTok of tokens) {
    const lower = rawTok.toLowerCase();
    if (STOP_WORDS.has(lower)) continue;
    if (targetForms.has(lower)) continue;
    if (seen.has(lower)) continue;
    seen.add(lower);
    found.push(rawTok);
  }

  return found;
}

export interface ClozeOption {
  id: string;
  label: string;
  meaning?: string;
  pos?: string;
  isTarget: boolean;
  fromNoteConfusable?: boolean;
}

/**
 * Builds 4 choices for Sentence Cloze / Collocation Cloze:
 * 1) Priority distractors extracted from the target's `note` (confusable words).
 * 2) Remaining slots filled from same-POS / same-pool words.
 */
export function buildClozeOptions(
  target: VocabWord,
  allPool: VocabWord[],
  displayForm?: string
): ClozeOption[] {
  const answerLabel = displayForm?.trim() || target.word;
  const wordByLower = new Map<string, VocabWord>();
  for (const w of allPool) {
    wordByLower.set(w.word.toLowerCase(), w);
  }

  const distractors: ClozeOption[] = [];
  const usedLabels = new Set<string>([answerLabel.toLowerCase(), target.word.toLowerCase()]);

  // Step 1: Confusables from note
  const confusables = extractConfusableWordsFromNote(target.word, target.note);
  for (const conf of confusables) {
    if (distractors.length >= 3) break;
    const lower = conf.toLowerCase();
    if (usedLabels.has(lower)) continue;
    usedLabels.add(lower);
    const matched = wordByLower.get(lower);
    distractors.push({
      id: matched ? matched.id : `conf-${lower}`,
      label: matched ? matched.word : conf,
      meaning: matched?.meaning,
      pos: matched?.pos,
      isTarget: false,
      fromNoteConfusable: true,
    });
  }

  // Step 2: Same-POS then other pool words
  if (distractors.length < 3) {
    const targetPosMain = target.pos.split('/')[0].trim().toLowerCase();
    const candidates = allPool.filter(
      (w) => w.id !== target.id && !usedLabels.has(w.word.toLowerCase())
    );
    const samePos = shuffleArray(
      candidates.filter((w) => w.pos.toLowerCase().includes(targetPosMain))
    );
    const others = shuffleArray(
      candidates.filter((w) => !w.pos.toLowerCase().includes(targetPosMain))
    );

    for (const cand of [...samePos, ...others]) {
      if (distractors.length >= 3) break;
      const lower = cand.word.toLowerCase();
      if (usedLabels.has(lower)) continue;
      usedLabels.add(lower);
      distractors.push({
        id: cand.id,
        label: cand.word,
        meaning: cand.meaning,
        pos: cand.pos,
        isTarget: false,
      });
    }
  }

  const targetOption: ClozeOption = {
    id: target.id,
    label: answerLabel,
    meaning: target.meaning,
    pos: target.pos,
    isTarget: true,
  };

  return shuffleArray([targetOption, ...distractors]);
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

  const regex = buildWordMatchRegex(word, 'i');
  if (regex) {
    const match = example.match(regex);
    if (match && match[1]) {
      return {
        sentence: example.replace(regex, '______'),
        matchedForm: match[1],
        hasCloze: true,
      };
    }
  }

  return { sentence: example, matchedForm: word, hasCloze: false };
}

export interface CollocationClozeInfo {
  phraseWithBlank: string;
  fullPhrase: string;
  matchedForm: string;
  sourceLabel: '考點筆記搭配詞' | '例句搭配片段' | '語意搭配提示';
  hasNativeCollocation: boolean;
}

/**
 * Extracts a collocation / phrase containing the target word from `note` (preferred)
 * or a tight 4–6 word phrase window from `example`, blanking out the target word.
 */
export function extractCollocationCloze(wordObj: VocabWord): CollocationClozeInfo {
  const regex = buildWordMatchRegex(wordObj.word, 'i');

  // 1. Try explicit collocation phrase from note
  if (wordObj.note && regex) {
    // Split note into segments by Chinese punctuation or semicolons
    const chunks = wordObj.note
      .split(/[；;。\n]+/)
      .map((s) => s.trim())
      .filter(Boolean);

    // Prefer chunks mentioning 搭配 / 片語 / collocation
    const orderedChunks = [
      ...chunks.filter((c) => /搭配|片語|用法|collocation/i.test(c)),
      ...chunks.filter((c) => !/搭配|片語|用法|collocation/i.test(c)),
    ];

    for (const chunk of orderedChunks) {
      // Extract English-dominant phrases (allowing slashes like "a clear/guilty conscience")
      const cleaned = chunk
        .replace(/^(?:常見搭配|搭配詞|搭配|片語|用法|collocations?)[:：]\s*/i, '')
        .trim();
      const englishCandidates = cleaned.match(/[a-zA-Z][a-zA-Z\s/'+-]{3,}/g) || [];
      for (const phrase of englishCandidates) {
        const trimmed = phrase.trim().replace(/[/+-]+$/, '').trim();
        // Must have at least 2 words (so blanking leaves real collocation context)
        if (trimmed.split(/\s+/).length < 2) continue;
        const m = trimmed.match(regex);
        if (m && m[1]) {
          return {
            phraseWithBlank: trimmed.replace(regex, '______'),
            fullPhrase: trimmed,
            matchedForm: m[1],
            sourceLabel: '考點筆記搭配詞',
            hasNativeCollocation: true,
          };
        }
      }
    }
  }

  // 2. Extract focused collocation window from example sentence (2 words before + 2 words after)
  if (wordObj.example && regex) {
    const match = wordObj.example.match(regex);
    if (match && match[1]) {
      const tokens = wordObj.example.split(/\s+/);
      const targetIdx = tokens.findIndex((t) => regex.test(t));
      if (targetIdx !== -1) {
        const start = Math.max(0, targetIdx - 2);
        const end = Math.min(tokens.length, targetIdx + 3);
        const snippet = tokens
          .slice(start, end)
          .join(' ')
          .replace(/^[,.;:!?]+|[,.;:!?]+$/g, '');
        const blanked = snippet.replace(regex, '______');
        return {
          phraseWithBlank: `${start > 0 ? '... ' : ''}${blanked}${end < tokens.length ? ' ...' : ''}`,
          fullPhrase: snippet,
          matchedForm: match[1],
          sourceLabel: '例句搭配片段',
          hasNativeCollocation: true,
        };
      }
    }
  }

  // 3. Fallback prompt when neither note nor example contains a multi-word phrase
  return {
    phraseWithBlank: `[${wordObj.pos}] ______`,
    fullPhrase: wordObj.word,
    matchedForm: wordObj.word,
    sourceLabel: '語意搭配提示',
    hasNativeCollocation: false,
  };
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
