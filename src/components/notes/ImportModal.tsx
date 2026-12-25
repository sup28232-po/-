import React, { useEffect, useState } from 'react';
import {
  AlertTriangle,
  Check,
  Code2,
  Copy,
  FileText,
  FolderPlus,
  KeyRound,
  Loader2,
  Sparkles,
  Trash2,
  Wand2,
  X,
} from 'lucide-react';
import { useApp } from '../../context/AppContext';
import { generateVocabCardsWithGemini } from '../../services/geminiAi';
import { getSavedGeminiApiKey, saveGeminiApiKey } from '../../services/storage';
import {
  AI_OCR_EXTRACTION_PROMPT,
  parseJsonWords,
  parsePlainTextWords,
  type ParsedImportWord,
} from '../../utils/importParser';

interface ImportModalProps {
  open: boolean;
  defaultDeckId?: string;
  onClose: () => void;
  onImported?: (deckId: string) => void;
}

const AI_PLACEHOLDER = `範例 1（直接貼多個英文單字）：
conscience, conscious, mitigate, resilient, ubiquitous

範例 2（直接貼考卷錯題句子）：
Planting more trees helps mitigate the urban heat island effect.
After apologizing honestly, he finally had a clear conscience.`;

const JSON_PLACEHOLDER = `[
  {
    "word": "perseverance",
    "phonetic": "/ˌpɜːr.səˈvɪr.əns/",
    "pos": "n.",
    "meaning": "毅力、堅持不懈",
    "example": "Success requires steady perseverance.",
    "exampleZh": "成功需要穩定的毅力。",
    "note": "搭配詞：show perseverance；動詞 persevere"
  }
]`;

const TEXT_PLACEHOLDER = `perseverance | n. | 毅力、堅持不懈 | Success requires steady perseverance.
fluctuate | v. | 波動、起伏 | Oil prices tend to fluctuate sharply.
inevitable | adj. | 不可避免的 | Change is an inevitable part of growing up.`;

export const ImportModal: React.FC<ImportModalProps> = ({
  open,
  defaultDeckId,
  onClose,
  onImported,
}) => {
  const { data, createDeck, importCustomWords, pushToast } = useApp();

  const [mode, setMode] = useState<'ai' | 'json' | 'text'>('ai');
  const [rawInput, setRawInput] = useState('');
  const [targetType, setTargetType] = useState<'existing' | 'new'>(
    data.decks.length > 0 ? 'existing' : 'new'
  );
  const [selectedDeckId, setSelectedDeckId] = useState(
    defaultDeckId || data.decks[0]?.id || ''
  );
  const [newDeckName, setNewDeckName] = useState('');
  const [copiedPrompt, setCopiedPrompt] = useState(false);

  // Editable draft cards list (shared by AI generation & JSON/Text parsing)
  const [draftCards, setDraftCards] = useState<ParsedImportWord[]>([]);
  const [parseWarnings, setParseWarnings] = useState<string[]>([]);
  const [aiGenerating, setAiGenerating] = useState(false);
  const [aiError, setAiError] = useState<string | null>(null);
  const [inlineKeyInput, setInlineKeyInput] = useState('');
  const [savedKeyPresent, setSavedKeyPresent] = useState(false);

  useEffect(() => {
    if (open) {
      const k = getSavedGeminiApiKey();
      setSavedKeyPresent(Boolean(k));
      setInlineKeyInput('');
      setAiError(null);
      if (defaultDeckId) setSelectedDeckId(defaultDeckId);
    }
  }, [open, defaultDeckId]);

  // Live parse when in json or text mode
  useEffect(() => {
    if (mode === 'ai') return;
    if (!rawInput.trim()) {
      setDraftCards([]);
      setParseWarnings([]);
      return;
    }
    const res = mode === 'json' ? parseJsonWords(rawInput) : parsePlainTextWords(rawInput);
    setDraftCards(res.words);
    setParseWarnings(res.errors);
  }, [rawInput, mode]);

  if (!open) return null;

  const handleCopyPrompt = async () => {
    try {
      await navigator.clipboard.writeText(AI_OCR_EXTRACTION_PROMPT);
      setCopiedPrompt(true);
      pushToast('已複製「AI 讀圖提取指令」！貼給外部 AI 後把 JSON 貼回匯入即可。', 'success');
      window.setTimeout(() => setCopiedPrompt(false), 2600);
    } catch {
      pushToast('無法自動存取剪貼簿，請手動複製。', 'warning');
    }
  };

  const handleSaveInlineKey = () => {
    if (!inlineKeyInput.trim()) return;
    saveGeminiApiKey(inlineKeyInput.trim());
    setSavedKeyPresent(true);
    setInlineKeyInput('');
    setAiError(null);
    pushToast('已於本機儲存 Gemini API Key！現在可直接使用 AI 一鍵建卡。', 'success');
  };

  const handleAiGenerate = async () => {
    const apiKey = getSavedGeminiApiKey();
    if (!apiKey) {
      setAiError('請先填入本機 Gemini API Key（或切到「JSON / 純文字」分頁直接批次匯入）。');
      return;
    }
    setAiGenerating(true);
    setAiError(null);
    try {
      const generated = await generateVocabCardsWithGemini(apiKey, rawInput);
      setDraftCards(generated);
      setParseWarnings([]);
      pushToast(`AI 成功生成 ${generated.length} 張單字卡！可於下方預覽微調後存入。`, 'success');
    } catch (err) {
      setAiError(err instanceof Error ? err.message : 'AI 建卡失敗，請稍後再試。');
    } finally {
      setAiGenerating(false);
    }
  };

  const handleUpdateDraft = (idx: number, patch: Partial<ParsedImportWord>) => {
    setDraftCards((prev) => prev.map((item, i) => (i === idx ? { ...item, ...patch } : item)));
  };

  const handleRemoveDraft = (idx: number) => {
    setDraftCards((prev) => prev.filter((_, i) => i !== idx));
  };

  const handleSubmit = () => {
    const valid = draftCards.filter((w) => w.word.trim() && w.meaning.trim());
    if (valid.length === 0) {
      pushToast('尚未偵測到可匯入的有效單字，請先生成或貼上內容。', 'warning');
      return;
    }

    let deckId = selectedDeckId;
    if (targetType === 'new' || !deckId) {
      const name = newDeckName.trim() || `筆記匯入 (${new Date().toLocaleDateString('zh-TW')})`;
      const created = createDeck(name, '透過快速匯入 / AI 建卡建立');
      deckId = created.id;
    }

    const { added, skippedDuplicates } = importCustomWords(deckId, valid);
    if (added > 0) {
      pushToast(
        `成功存入 ${added} 個單字${skippedDuplicates > 0 ? `（略過 ${skippedDuplicates} 個重複字）` : ''}！`,
        'success'
      );
      setRawInput('');
      setNewDeckName('');
      setDraftCards([]);
      onImported?.(deckId);
      onClose();
    } else {
      pushToast('這些單字都已經存在於該卡組中了。', 'info');
    }
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/60 p-3.5 backdrop-blur-xs sm:p-4">
      <div className="flex max-h-[90dvh] w-full max-w-2xl flex-col overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-2xl dark:border-slate-800 dark:bg-[#111E33]">
        {/* Header */}
        <div className="flex shrink-0 items-center justify-between border-b border-slate-200 px-5 py-4 dark:border-slate-800">
          <div className="flex items-center gap-2.5">
            <div className="flex h-9 w-9 items-center justify-center rounded-xl bg-sky-100 text-sky-600 dark:bg-sky-950 dark:text-sky-400">
              <Wand2 className="h-5 w-5" />
            </div>
            <div>
              <h2 className="text-base font-bold text-slate-900 dark:text-white">
                快速匯入 / AI 一鍵建卡
              </h2>
              <p className="text-xs text-slate-500 dark:text-slate-400">
                支援 AI 自動生成卡片、JSON 貼上、純文字批次匯入與預覽編輯
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="rounded-lg p-1.5 text-slate-400 hover:bg-slate-100 dark:hover:bg-slate-800"
          >
            <X className="h-5 w-5" />
          </button>
        </div>

        {/* Body */}
        <div className="flex-1 space-y-5 overflow-y-auto p-5">
          {/* Target Deck Selection */}
          <div className="space-y-2.5">
            <label className="block text-xs font-semibold tracking-wide text-slate-500 uppercase dark:text-slate-400">
              1. 選擇存入卡組
            </label>
            <div className="flex flex-wrap gap-2">
              {data.decks.length > 0 && (
                <button
                  type="button"
                  onClick={() => setTargetType('existing')}
                  className={`rounded-xl border px-3 py-1.5 text-xs font-semibold transition ${
                    targetType === 'existing'
                      ? 'border-sky-500 bg-sky-50 text-sky-700 dark:bg-sky-950/60 dark:text-sky-300'
                      : 'border-slate-200 text-slate-600 dark:border-slate-700 dark:text-slate-300'
                  }`}
                >
                  加入現有卡組
                </button>
              )}
              <button
                type="button"
                onClick={() => setTargetType('new')}
                className={`inline-flex items-center gap-1 rounded-xl border px-3 py-1.5 text-xs font-semibold transition ${
                  targetType === 'new'
                    ? 'border-sky-500 bg-sky-50 text-sky-700 dark:bg-sky-950/60 dark:text-sky-300'
                    : 'border-slate-200 text-slate-600 dark:border-slate-700 dark:text-slate-300'
                }`}
              >
                <FolderPlus className="h-3.5 w-3.5" />
                建立新卡組
              </button>
            </div>

            {targetType === 'existing' && data.decks.length > 0 ? (
              <select
                value={selectedDeckId}
                onChange={(e) => setSelectedDeckId(e.target.value)}
                className="w-full rounded-xl border border-slate-200 bg-white px-3.5 py-2.5 text-sm text-slate-800 outline-none focus:border-sky-500 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-100"
              >
                {data.decks.map((d) => (
                  <option key={d.id} value={d.id}>
                    {d.name}
                  </option>
                ))}
              </select>
            ) : (
              <input
                type="text"
                value={newDeckName}
                onChange={(e) => setNewDeckName(e.target.value)}
                placeholder="例如：第二次段考錯題、模考閱測生字..."
                className="w-full rounded-xl border border-slate-200 bg-white px-3.5 py-2.5 text-sm text-slate-900 outline-none focus:border-sky-500 dark:border-slate-700 dark:bg-slate-800 dark:text-white"
              />
            )}
          </div>

          {/* 3-Mode Switcher */}
          <div className="space-y-3">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <label className="text-xs font-semibold tracking-wide text-slate-500 uppercase dark:text-slate-400">
                2. 選擇建卡方式
              </label>
              <div className="inline-flex rounded-xl border border-slate-200 bg-slate-100/80 p-0.5 dark:border-slate-700 dark:bg-slate-800">
                <button
                  type="button"
                  onClick={() => {
                    setMode('ai');
                    setAiError(null);
                  }}
                  className={`inline-flex items-center gap-1 rounded-lg px-2.5 py-1 text-xs font-semibold transition ${
                    mode === 'ai'
                      ? 'bg-white text-sky-700 shadow-xs dark:bg-slate-700 dark:text-sky-300'
                      : 'text-slate-600 dark:text-slate-400'
                  }`}
                >
                  <Sparkles className="h-3.5 w-3.5" />
                  AI 一鍵建卡
                </button>
                <button
                  type="button"
                  onClick={() => setMode('json')}
                  className={`inline-flex items-center gap-1 rounded-lg px-2.5 py-1 text-xs font-semibold transition ${
                    mode === 'json'
                      ? 'bg-white text-sky-700 shadow-xs dark:bg-slate-700 dark:text-sky-300'
                      : 'text-slate-600 dark:text-slate-400'
                  }`}
                >
                  <Code2 className="h-3.5 w-3.5" />
                  JSON 貼上
                </button>
                <button
                  type="button"
                  onClick={() => setMode('text')}
                  className={`inline-flex items-center gap-1 rounded-lg px-2.5 py-1 text-xs font-semibold transition ${
                    mode === 'text'
                      ? 'bg-white text-sky-700 shadow-xs dark:bg-slate-700 dark:text-sky-300'
                      : 'text-slate-600 dark:text-slate-400'
                  }`}
                >
                  <FileText className="h-3.5 w-3.5" />
                  純文字批次
                </button>
              </div>
            </div>

            {mode === 'ai' && (
              <div className="space-y-3">
                {!savedKeyPresent ? (
                  <div className="rounded-xl border border-amber-200 bg-amber-50/70 p-3.5 text-xs dark:border-amber-900/60 dark:bg-amber-950/35">
                    <p className="flex items-center gap-1.5 font-bold text-amber-900 dark:text-amber-200">
                      <KeyRound className="h-4 w-4" />
                      尚未設定本機 Gemini API Key（選填）
                    </p>
                    <p className="mt-1 text-amber-800/90 dark:text-amber-200/80">
                      可直接在下方填入你的 Gemini API Key（僅存於本機瀏覽器），或點右側複製 Prompt 給外部 AI 再切到「JSON 貼上」匯入。
                    </p>
                    <div className="mt-2.5 flex flex-wrap gap-2">
                      <input
                        type="password"
                        value={inlineKeyInput}
                        onChange={(e) => setInlineKeyInput(e.target.value)}
                        placeholder="貼上 Gemini API Key (AIzaSy...)"
                        className="min-w-44 flex-1 rounded-lg border border-amber-300 bg-white px-3 py-1.5 font-mono text-xs text-slate-900 outline-none dark:border-amber-800 dark:bg-[#0B1526] dark:text-white"
                      />
                      <button
                        type="button"
                        onClick={handleSaveInlineKey}
                        disabled={!inlineKeyInput.trim()}
                        className="rounded-lg bg-sky-600 px-3 py-1.5 font-bold text-white hover:bg-sky-700 disabled:opacity-50"
                      >
                        儲存金鑰
                      </button>
                      <button
                        type="button"
                        onClick={handleCopyPrompt}
                        className="inline-flex items-center gap-1 rounded-lg border border-sky-300 bg-white px-3 py-1.5 font-bold text-sky-700 dark:border-sky-800 dark:bg-slate-800 dark:text-sky-300"
                      >
                        {copiedPrompt ? <Check className="h-3.5 w-3.5" /> : <Copy className="h-3.5 w-3.5" />}
                        {copiedPrompt ? '已複製指令' : '複製外部 AI 指令'}
                      </button>
                    </div>
                  </div>
                ) : (
                  <div className="flex items-center justify-between rounded-xl border border-sky-200 bg-sky-50/70 px-3.5 py-2.5 text-xs text-sky-900 dark:border-sky-900/60 dark:bg-sky-950/40 dark:text-sky-200">
                    <span className="flex items-center gap-1.5 font-semibold">
                      <Sparkles className="h-4 w-4 text-sky-600 dark:text-sky-400" />
                      已偵測到本機 Gemini API Key，貼上單字或考卷錯題句子即可一鍵生成完整卡片！
                    </span>
                    <button
                      type="button"
                      onClick={handleCopyPrompt}
                      className="shrink-0 font-bold text-sky-700 underline dark:text-sky-300"
                    >
                      複製讀圖指令
                    </button>
                  </div>
                )}

                <textarea
                  rows={6}
                  value={rawInput}
                  onChange={(e) => setRawInput(e.target.value)}
                  placeholder={AI_PLACEHOLDER}
                  className="w-full rounded-xl border border-slate-200 bg-slate-50 p-3.5 text-xs leading-relaxed text-slate-800 outline-none focus:border-sky-500 focus:bg-white dark:border-slate-700 dark:bg-[#0B1526] dark:text-slate-200"
                />

                <div className="flex items-center justify-between gap-2">
                  <span className="text-[11px] text-slate-400">
                    將自動補齊音標、詞性、中文釋義、中英例句、搭配詞與易混淆字
                  </span>
                  <button
                    type="button"
                    onClick={() => void handleAiGenerate()}
                    disabled={!rawInput.trim() || aiGenerating || !savedKeyPresent}
                    className="inline-flex items-center gap-1.5 rounded-xl bg-gradient-to-r from-sky-600 to-teal-600 px-4 py-2 text-xs font-bold text-white shadow-xs transition hover:from-sky-700 hover:to-teal-700 disabled:cursor-not-allowed disabled:opacity-50"
                  >
                    {aiGenerating ? (
                      <>
                        <Loader2 className="h-3.5 w-3.5 animate-spin" />
                        AI 生成中...
                      </>
                    ) : (
                      <>
                        <Sparkles className="h-3.5 w-3.5" />
                        AI 自動生成單字卡
                      </>
                    )}
                  </button>
                </div>

                {aiError && (
                  <p className="rounded-xl bg-rose-50 px-3.5 py-2.5 text-xs text-rose-700 dark:bg-rose-950/50 dark:text-rose-300">
                    {aiError}
                  </p>
                )}
              </div>
            )}

            {mode !== 'ai' && (
              <>
                <div className="flex items-center justify-between gap-2 text-xs text-slate-500 dark:text-slate-400">
                  <span>
                    {mode === 'json'
                      ? '貼上 AI 回覆的 JSON 即可，系統自動去除 ```json 標記。'
                      : '每行一筆：「單字 | 詞性 | 中文釋義 | 英文例句 | 例句翻譯 | 筆記」'}
                  </span>
                  {mode === 'json' && (
                    <button
                      type="button"
                      onClick={handleCopyPrompt}
                      className="inline-flex shrink-0 items-center gap-1 rounded-lg bg-sky-50 px-2.5 py-1 font-bold text-sky-700 hover:bg-sky-100 dark:bg-sky-950/60 dark:text-sky-300"
                    >
                      {copiedPrompt ? <Check className="h-3 w-3" /> : <Copy className="h-3 w-3" />}
                      複製 AI 指令
                    </button>
                  )}
                </div>

                <textarea
                  rows={7}
                  value={rawInput}
                  onChange={(e) => setRawInput(e.target.value)}
                  placeholder={mode === 'json' ? JSON_PLACEHOLDER : TEXT_PLACEHOLDER}
                  className="w-full rounded-xl border border-slate-200 bg-slate-50 p-3.5 font-mono text-xs leading-relaxed text-slate-800 outline-none focus:border-sky-500 focus:bg-white dark:border-slate-700 dark:bg-[#0B1526] dark:text-slate-200"
                />
              </>
            )}
          </div>

          {/* Editable Preview List */}
          {(draftCards.length > 0 || parseWarnings.length > 0) && (
            <div className="space-y-2.5 rounded-2xl border border-slate-200 bg-slate-50/80 p-3.5 dark:border-slate-800 dark:bg-slate-950/50">
              <div className="flex items-center justify-between text-xs font-bold">
                <span className="text-slate-700 dark:text-slate-200">
                  3. 預覽與微調（共{' '}
                  <span className="text-sky-600 dark:text-sky-400">{draftCards.length}</span> 張卡片）
                </span>
                {parseWarnings.length > 0 && (
                  <span className="inline-flex items-center gap-1 text-amber-600 dark:text-amber-400">
                    <AlertTriangle className="h-3.5 w-3.5" />
                    {parseWarnings.length} 項提醒
                  </span>
                )}
              </div>

              {parseWarnings.length > 0 && (
                <ul className="space-y-1 text-xs text-amber-700 dark:text-amber-300">
                  {parseWarnings.slice(0, 3).map((err, i) => (
                    <li key={i}>• {err}</li>
                  ))}
                </ul>
              )}

              {draftCards.length > 0 && (
                <div className="max-h-56 space-y-2 overflow-y-auto pr-1">
                  {draftCards.map((card, idx) => (
                    <div
                      key={`${card.word}-${idx}`}
                      className="space-y-1.5 rounded-xl border border-slate-200/80 bg-white p-3 text-xs dark:border-slate-800 dark:bg-[#111E33]"
                    >
                      <div className="flex items-center gap-2">
                        <input
                          type="text"
                          value={card.word}
                          onChange={(e) => handleUpdateDraft(idx, { word: e.target.value })}
                          className="w-32 rounded-lg border border-slate-200 bg-slate-50 px-2 py-1 font-bold text-slate-900 outline-none focus:border-sky-500 dark:border-slate-700 dark:bg-slate-800 dark:text-white"
                        />
                        <input
                          type="text"
                          value={card.pos}
                          onChange={(e) => handleUpdateDraft(idx, { pos: e.target.value })}
                          className="w-16 rounded-lg border border-slate-200 bg-slate-50 px-2 py-1 text-center text-slate-600 outline-none focus:border-sky-500 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-300"
                        />
                        <input
                          type="text"
                          value={card.meaning}
                          onChange={(e) => handleUpdateDraft(idx, { meaning: e.target.value })}
                          className="min-w-0 flex-1 rounded-lg border border-slate-200 bg-slate-50 px-2 py-1 text-slate-800 outline-none focus:border-sky-500 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-100"
                        />
                        <button
                          type="button"
                          onClick={() => handleRemoveDraft(idx)}
                          title="移除此筆"
                          className="rounded-lg p-1 text-slate-400 hover:bg-rose-50 hover:text-rose-600 dark:hover:bg-rose-950"
                        >
                          <Trash2 className="h-3.5 w-3.5" />
                        </button>
                      </div>
                      <input
                        type="text"
                        value={card.example || ''}
                        onChange={(e) => handleUpdateDraft(idx, { example: e.target.value })}
                        placeholder="英文例句（選填）"
                        className="w-full rounded-lg border border-slate-100 bg-slate-50/70 px-2 py-1 text-[11px] text-slate-600 outline-none focus:border-sky-400 dark:border-slate-800 dark:bg-[#0B1526] dark:text-slate-300"
                      />
                      <input
                        type="text"
                        value={card.note || ''}
                        onChange={(e) => handleUpdateDraft(idx, { note: e.target.value })}
                        placeholder="考點筆記／搭配詞／易混淆字（選填）"
                        className="w-full rounded-lg border border-slate-100 bg-cyan-50/40 px-2 py-1 text-[11px] text-cyan-800 outline-none focus:border-sky-400 dark:border-slate-800 dark:bg-cyan-950/20 dark:text-cyan-200"
                      />
                    </div>
                  ))}
                </div>
              )}
            </div>
          )}
        </div>

        {/* Footer */}
        <div className="flex shrink-0 items-center justify-end gap-2.5 border-t border-slate-200 px-5 py-3.5 dark:border-slate-800">
          <button
            type="button"
            onClick={onClose}
            className="rounded-xl border border-slate-200 px-4 py-2 text-sm font-medium text-slate-600 hover:bg-slate-50 dark:border-slate-700 dark:text-slate-300 dark:hover:bg-slate-800"
          >
            取消
          </button>
          <button
            type="button"
            onClick={handleSubmit}
            disabled={draftCards.length === 0}
            className="rounded-xl bg-sky-600 px-5 py-2 text-sm font-bold text-white shadow-xs transition hover:bg-sky-700 disabled:cursor-not-allowed disabled:opacity-50"
          >
            一鍵存入詞庫 ({draftCards.length})
          </button>
        </div>
      </div>
    </div>
  );
};
