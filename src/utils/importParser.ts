import type { VocabLevel, VocabWord } from '../types';

export interface ParsedImportWord {
  word: string;
  phonetic?: string;
  pos: string;
  meaning: string;
  example?: string;
  exampleZh?: string;
  note?: string;
  level?: VocabLevel;
}

export const AI_OCR_EXTRACTION_PROMPT = `請幫我辨識我上傳的手寫筆記／考卷照片中的英文單字與重點，並嚴格只輸出一個合法的 JSON 陣列（不要加上任何額外說明文字），讓我可以直接貼進單字翻卡 App 匯入。

每個單字物件請包含以下欄位（若照片中沒有音標或例句，請幫我補齊正確的 KK/IPA 音標與貼近台灣高中學測程度的英文例句和繁體中文翻譯）：
[
  {
    "word": "英文單字（小寫原形為主）",
    "phonetic": "/音標/",
    "pos": "詞性（例如 v. / n. / adj. / adv. / phr.）",
    "meaning": "繁體中文釋義（簡潔精準）",
    "example": "自然實用的英文例句",
    "exampleZh": "例句的繁體中文翻譯",
    "note": "考點筆記、同反義詞、常見搭配詞或片語（沒有可留空字串）"
  }
]`;

/**
 * Strips markdown code fences (e.g. ```json ... ```) and extracts the JSON payload safely.
 */
function extractJsonPayload(raw: string): string {
  let text = raw.trim();
  // Remove leading/trailing markdown fenced code blocks
  const fenceMatch = text.match(/```(?:json|JSON)?\s*([\s\S]*?)```/);
  if (fenceMatch && fenceMatch[1]) {
    text = fenceMatch[1].trim();
  } else {
    text = text.replace(/^```(?:json|JSON)?\s*/i, '').replace(/\s*```$/, '').trim();
  }

  // If surrounded by prose, extract first [...] or {...}
  const firstBracket = text.indexOf('[');
  const lastBracket = text.lastIndexOf(']');
  if (firstBracket !== -1 && lastBracket > firstBracket) {
    return text.slice(firstBracket, lastBracket + 1);
  }
  const firstBrace = text.indexOf('{');
  const lastBrace = text.lastIndexOf('}');
  if (firstBrace !== -1 && lastBrace > firstBrace) {
    return text.slice(firstBrace, lastBrace + 1);
  }
  return text;
}

export function parseJsonWords(rawInput: string): {
  words: ParsedImportWord[];
  errors: string[];
} {
  const errors: string[] = [];
  if (!rawInput.trim()) {
    return { words: [], errors: ['請先貼上 JSON 內容'] };
  }

  let parsed: unknown;
  try {
    const payload = extractJsonPayload(rawInput);
    parsed = JSON.parse(payload);
  } catch (err) {
    return {
      words: [],
      errors: [
        `JSON 格式解析失敗：${err instanceof Error ? err.message : '請檢查括號、逗號或引號是否完整'}`,
      ],
    };
  }

  const list = Array.isArray(parsed)
    ? parsed
    : parsed && typeof parsed === 'object' && Array.isArray((parsed as { words?: unknown[] }).words)
      ? (parsed as { words: unknown[] }).words
      : parsed && typeof parsed === 'object'
        ? [parsed]
        : [];

  if (list.length === 0) {
    return { words: [], errors: ['找不到任何單字物件，請確認輸入為 JSON 陣列。'] };
  }

  const words: ParsedImportWord[] = [];
  list.forEach((item, idx) => {
    if (!item || typeof item !== 'object') {
      errors.push(`第 ${idx + 1} 筆資料格式錯誤（非物件），已略過。`);
      return;
    }
    const obj = item as Record<string, unknown>;
    const word = String(obj.word ?? obj.term ?? '').trim();
    const meaning = String(obj.meaning ?? obj.definition ?? obj.zh ?? '').trim();
    if (!word || !meaning) {
      errors.push(`第 ${idx + 1} 筆缺少必填欄位 word 或 meaning，已略過。`);
      return;
    }

    const rawLevel = Number(obj.level);
    const level: VocabLevel | undefined =
      rawLevel >= 1 && rawLevel <= 6 && Number.isInteger(rawLevel)
        ? (rawLevel as VocabLevel)
        : undefined;

    words.push({
      word,
      phonetic: obj.phonetic ? String(obj.phonetic).trim() : '',
      pos: String(obj.pos ?? obj.partOfSpeech ?? 'n.').trim() || 'n.',
      meaning,
      example: obj.example ? String(obj.example).trim() : '',
      exampleZh: obj.exampleZh ? String(obj.exampleZh).trim() : '',
      note: obj.note ? String(obj.note).trim() : '',
      level,
    });
  });

  return { words, errors };
}

/**
 * Parses plain text lines formatted as:
 * word | pos | meaning | example | exampleZh | note
 * (minimum: word | meaning OR word | pos | meaning)
 */
export function parsePlainTextWords(rawInput: string): {
  words: ParsedImportWord[];
  errors: string[];
} {
  const lines = rawInput
    .split(/\r?\n/)
    .map((l) => l.trim())
    .filter((l) => l.length > 0 && !l.startsWith('#') && !l.startsWith('//'));

  if (lines.length === 0) {
    return { words: [], errors: ['請先輸入至少一行單字資料'] };
  }

  const words: ParsedImportWord[] = [];
  const errors: string[] = [];

  lines.forEach((line, idx) => {
    const delimiter = line.includes('|') ? '|' : line.includes('\t') ? '\t' : '|';
    const parts = line.split(delimiter).map((p) => p.trim());

    if (parts.length < 2) {
      errors.push(`第 ${idx + 1} 行「${line.slice(0, 28)}」缺少分隔符號「|」，已略過。`);
      return;
    }

    if (parts.length === 2) {
      const [word, meaning] = parts;
      if (!word || !meaning) {
        errors.push(`第 ${idx + 1} 行單字或中文釋義為空，已略過。`);
        return;
      }
      words.push({ word, pos: 'n.', meaning });
      return;
    }

    const [word, pos, meaning, example, exampleZh, note] = parts;
    if (!word || !meaning) {
      errors.push(`第 ${idx + 1} 行單字或中文釋義為空，已略過。`);
      return;
    }
    words.push({
      word,
      pos: pos || 'n.',
      meaning,
      example: example || '',
      exampleZh: exampleZh || '',
      note: note || '',
    });
  });

  return { words, errors };
}

export function parseVocab7000ExtensionJson(
  rawInput: string,
  existingWordSet: Set<string>
): {
  words: VocabWord[];
  skippedLowLevel: number;
  skippedDuplicate: number;
  errors: string[];
} {
  const { words: parsed, errors } = parseJsonWords(rawInput);
  const validWords: VocabWord[] = [];
  let skippedLowLevel = 0;
  let skippedDuplicate = 0;
  const seen = new Set(existingWordSet);
  const now = Date.now();

  parsed.forEach((item, idx) => {
    const key = item.word.toLowerCase();
    if (seen.has(key)) {
      skippedDuplicate += 1;
      return;
    }
    if (!item.level || item.level < 1 || item.level > 6) {
      skippedLowLevel += 1;
      return;
    }
    seen.add(key);
    validWords.push({
      id: `v7000-ext-${key.replace(/[^a-z0-9]/g, '')}-${now}-${idx}`,
      word: item.word,
      phonetic: item.phonetic || '',
      pos: item.pos || 'n.',
      meaning: item.meaning,
      example: item.example || '',
      exampleZh: item.exampleZh || '',
      note: item.note || '',
      source: 'vocab7000',
      level: item.level,
      createdAt: now + idx,
    });
  });

  return { words: validWords, skippedLowLevel, skippedDuplicate, errors };
}
