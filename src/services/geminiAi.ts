import { parseJsonWords, type ParsedImportWord } from '../utils/importParser';

const GEMINI_ENDPOINT =
  'https://generativelanguage.googleapis.com/v1beta/models/gemini-2.5-flash:generateContent';

export async function generateVocabCardsWithGemini(
  apiKey: string,
  userInput: string
): Promise<ParsedImportWord[]> {
  const cleanedKey = apiKey.trim();
  const cleanedInput = userInput.trim();
  if (!cleanedKey) {
    throw new Error('尚未填入 Gemini API Key，請先至「設定」填入本機金鑰。');
  }
  if (!cleanedInput) {
    throw new Error('請先輸入要整理的英文單字或考卷錯題句子。');
  }

  const prompt = `你是台灣高中英文學測／分科測驗單字助教。
請根據使用者貼上的「英文單字清單」或「考卷錯題句子」，萃取出值得背誦的核心高中英文單字（最多 25 個，不重複），並嚴格只輸出合法的 JSON 陣列（不要輸出多餘解釋文字）。

每個物件必須包含以下欄位：
- "word": 英文單字（小寫原形）
- "phonetic": KK 或 IPA 音標（如 "/ˈmɪt.ɪ.ɡeɪt/"）
- "pos": 詞性（如 "v.", "n.", "adj.", "adv.", "phr."）
- "meaning": 精準的繁體中文釋義
- "example": 自然且貼近台灣高中學測程度的英文例句（務必包含該單字）
- "exampleZh": 該例句的繁體中文翻譯
- "note": 考點筆記，請盡量包含「常見搭配詞（英文片語）」與「易混淆字（如 A vs. B）」，方便後續用於克漏字與搭配詞測驗

使用者輸入內容如下：
"""
${cleanedInput}
"""`;

  const response = await fetch(`${GEMINI_ENDPOINT}?key=${encodeURIComponent(cleanedKey)}`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({
      contents: [{ role: 'user', parts: [{ text: prompt }] }],
      generationConfig: {
        temperature: 0.3,
        responseMimeType: 'application/json',
      },
    }),
  });

  if (!response.ok) {
    let errDetail = `HTTP ${response.status}`;
    try {
      const errJson = (await response.json()) as { error?: { message?: string } };
      if (errJson?.error?.message) errDetail = errJson.error.message;
    } catch {
      // ignore json parse failure
    }
    throw new Error(`Gemini API 呼叫失敗（${errDetail}），請確認 API Key 是否有效或額度是否足夠。`);
  }

  const payload = (await response.json()) as {
    candidates?: Array<{
      content?: { parts?: Array<{ text?: string }> };
    }>;
  };
  const rawText = payload.candidates?.[0]?.content?.parts?.map((p) => p.text || '').join('\n') || '';
  if (!rawText.trim()) {
    throw new Error('Gemini 回傳內容為空，請稍後再試或簡化輸入內容。');
  }

  const { words, errors } = parseJsonWords(rawText);
  if (words.length === 0) {
    throw new Error(errors[0] || '無法解析 AI 產生的單字格式，請再試一次。');
  }
  return words;
}
