import React, { useMemo, useState } from 'react';
import {
  Check,
  Code2,
  Copy,
  FileText,
  FolderPlus,
  Sparkles,
  Wand2,
  X,
  AlertTriangle,
} from 'lucide-react';
import { useApp } from '../../context/AppContext';
import {
  AI_OCR_EXTRACTION_PROMPT,
  parseJsonWords,
  parsePlainTextWords,
} from '../../utils/importParser';

interface ImportModalProps {
  open: boolean;
  defaultDeckId?: string;
  onClose: () => void;
  onImported?: (deckId: string) => void;
}

const JSON_PLACEHOLDER = `[
  {
    "word": "perseverance",
    "phonetic": "/ˌpɜːr.səˈvɪr.əns/",
    "pos": "n.",
    "meaning": "毅力、堅持不懈",
    "example": "Success in the college entrance exam requires steady perseverance.",
    "exampleZh": "在大學入學考試取得成功需要穩定的毅力。",
    "note": "動詞 persevere (v.) 堅持"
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

  const [mode, setMode] = useState<'json' | 'text'>('json');
  const [rawInput, setRawInput] = useState('');
  const [targetType, setTargetType] = useState<'existing' | 'new'>(
    data.decks.length > 0 ? 'existing' : 'new'
  );
  const [selectedDeckId, setSelectedDeckId] = useState(
    defaultDeckId || data.decks[0]?.id || ''
  );
  const [newDeckName, setNewDeckName] = useState('');
  const [copiedPrompt, setCopiedPrompt] = useState(false);

  const parsedResult = useMemo(() => {
    if (!rawInput.trim()) return { words: [], errors: [] };
    return mode === 'json' ? parseJsonWords(rawInput) : parsePlainTextWords(rawInput);
  }, [rawInput, mode]);

  if (!open) return null;

  const handleCopyPrompt = async () => {
    try {
      await navigator.clipboard.writeText(AI_OCR_EXTRACTION_PROMPT);
      setCopiedPrompt(true);
      pushToast('已複製「AI 讀圖提取指令」！貼給 AI 並附上筆記照片即可產生 JSON。', 'success');
      window.setTimeout(() => setCopiedPrompt(false), 2600);
    } catch {
      pushToast('無法自動存取剪貼簿，請手動複製。', 'warning');
    }
  };

  const handleSubmit = () => {
    if (parsedResult.words.length === 0) {
      pushToast('尚未偵測到可匯入的有效單字，請檢查格式。', 'warning');
      return;
    }

    let deckId = selectedDeckId;
    if (targetType === 'new' || !deckId) {
      const name = newDeckName.trim() || `筆記匯入 (${new Date().toLocaleDateString('zh-TW')})`;
      const created = createDeck(name, '透過智慧筆記匯入中心建立');
      deckId = created.id;
    }

    const { added, skippedDuplicates } = importCustomWords(deckId, parsedResult.words);
    if (added > 0) {
      pushToast(
        `成功匯入 ${added} 個單字${skippedDuplicates > 0 ? `（略過 ${skippedDuplicates} 個重複字）` : ''}！`,
        'success'
      );
      setRawInput('');
      setNewDeckName('');
      onImported?.(deckId);
      onClose();
    } else {
      pushToast('這些單字都已經存在於該卡組中了。', 'info');
    }
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/60 p-4 backdrop-blur-xs">
      <div className="flex max-h-[90vh] w-full max-w-2xl flex-col overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-2xl dark:border-slate-800 dark:bg-slate-900">
        {/* Header */}
        <div className="flex items-center justify-between border-b border-slate-200 px-5 py-4 dark:border-slate-800">
          <div className="flex items-center gap-2.5">
            <div className="flex h-9 w-9 items-center justify-center rounded-xl bg-indigo-100 text-indigo-600 dark:bg-indigo-950 dark:text-indigo-400">
              <Wand2 className="h-5 w-5" />
            </div>
            <div>
              <h2 className="text-base font-bold text-slate-900 dark:text-white">
                智慧筆記匯入中心
              </h2>
              <p className="text-xs text-slate-500 dark:text-slate-400">
                考前拍照給 AI 辨識，一鍵貼上立即生成可測驗單字卡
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
          {/* AI Prompt Helper Banner */}
          <div className="flex flex-col justify-between gap-3 rounded-xl border border-indigo-200 bg-indigo-50/70 p-4 sm:flex-row sm:items-center dark:border-indigo-900/60 dark:bg-indigo-950/40">
            <div className="space-y-1">
              <p className="flex items-center gap-1.5 text-sm font-semibold text-indigo-900 dark:text-indigo-200">
                <Sparkles className="h-4 w-4 text-indigo-600 dark:text-indigo-400" />
                手寫筆記／考卷拍照轉單字卡流程
              </p>
              <p className="text-xs text-indigo-800/80 dark:text-indigo-300/80">
                點擊右側按鈕複製專用指令 → 貼給 ChatGPT / Gemini 並上傳筆記照片 → 複製 AI 回覆貼回下方即可！
              </p>
            </div>
            <button
              type="button"
              onClick={handleCopyPrompt}
              className="inline-flex shrink-0 items-center justify-center gap-1.5 rounded-xl bg-indigo-600 px-3.5 py-2 text-xs font-semibold text-white shadow-xs transition hover:bg-indigo-700"
            >
              {copiedPrompt ? (
                <>
                  <Check className="h-3.5 w-3.5" />
                  已複製指令
                </>
              ) : (
                <>
                  <Copy className="h-3.5 w-3.5" />
                  複製 AI 讀圖提取指令
                </>
              )}
            </button>
          </div>

          {/* Target Deck Selection */}
          <div className="space-y-2.5">
            <label className="block text-xs font-semibold tracking-wide text-slate-500 uppercase dark:text-slate-400">
              1. 選擇匯入目標卡組
            </label>
            <div className="flex flex-wrap gap-2">
              {data.decks.length > 0 && (
                <button
                  type="button"
                  onClick={() => setTargetType('existing')}
                  className={`rounded-xl border px-3 py-1.5 text-xs font-semibold transition ${
                    targetType === 'existing'
                      ? 'border-indigo-500 bg-indigo-50 text-indigo-700 dark:bg-indigo-950/60 dark:text-indigo-300'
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
                    ? 'border-indigo-500 bg-indigo-50 text-indigo-700 dark:bg-indigo-950/60 dark:text-indigo-300'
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
                className="w-full rounded-xl border border-slate-200 bg-white px-3.5 py-2.5 text-sm text-slate-800 outline-none focus:border-indigo-500 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-100"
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
                placeholder="例如：第一次段考英文錯題、模考閱測整理..."
                className="w-full rounded-xl border border-slate-200 bg-white px-3.5 py-2.5 text-sm text-slate-900 outline-none focus:border-indigo-500 dark:border-slate-700 dark:bg-slate-800 dark:text-white"
              />
            )}
          </div>

          {/* Mode Tabs */}
          <div className="space-y-2.5">
            <div className="flex items-center justify-between">
              <label className="text-xs font-semibold tracking-wide text-slate-500 uppercase dark:text-slate-400">
                2. 貼上單字內容
              </label>
              <div className="inline-flex rounded-xl border border-slate-200 bg-slate-100/80 p-0.5 dark:border-slate-700 dark:bg-slate-800">
                <button
                  type="button"
                  onClick={() => setMode('json')}
                  className={`inline-flex items-center gap-1.5 rounded-lg px-3 py-1 text-xs font-semibold transition ${
                    mode === 'json'
                      ? 'bg-white text-indigo-700 shadow-xs dark:bg-slate-700 dark:text-indigo-300'
                      : 'text-slate-600 dark:text-slate-400'
                  }`}
                >
                  <Code2 className="h-3.5 w-3.5" />
                  JSON 一鍵匯入
                </button>
                <button
                  type="button"
                  onClick={() => setMode('text')}
                  className={`inline-flex items-center gap-1.5 rounded-lg px-3 py-1 text-xs font-semibold transition ${
                    mode === 'text'
                      ? 'bg-white text-indigo-700 shadow-xs dark:bg-slate-700 dark:text-indigo-300'
                      : 'text-slate-600 dark:text-slate-400'
                  }`}
                >
                  <FileText className="h-3.5 w-3.5" />
                  簡易純文字
                </button>
              </div>
            </div>

            <p className="text-xs text-slate-500 dark:text-slate-400">
              {mode === 'json'
                ? '直接貼上 AI 回覆內容即可，系統會自動過濾 ```json 標記與前後說明文字。'
                : '每行一筆，格式為「單字 | 詞性 | 中文釋義 | 英文例句（選填）| 例句翻譯（選填）| 筆記（選填）」。'}
            </p>

            <textarea
              rows={8}
              value={rawInput}
              onChange={(e) => setRawInput(e.target.value)}
              placeholder={mode === 'json' ? JSON_PLACEHOLDER : TEXT_PLACEHOLDER}
              className="w-full rounded-xl border border-slate-200 bg-slate-50 p-3.5 font-mono text-xs leading-relaxed text-slate-800 outline-none focus:border-indigo-500 focus:bg-white dark:border-slate-700 dark:bg-slate-950 dark:text-slate-200"
            />
          </div>

          {/* Live Preview */}
          {rawInput.trim() && (
            <div className="space-y-2 rounded-xl border border-slate-200 bg-slate-50/80 p-3.5 dark:border-slate-800 dark:bg-slate-950/50">
              <div className="flex items-center justify-between text-xs font-semibold">
                <span className="text-slate-700 dark:text-slate-200">
                  即時解析預覽：偵測到{' '}
                  <span className="text-indigo-600 dark:text-indigo-400">
                    {parsedResult.words.length}
                  </span>{' '}
                  個單字
                </span>
                {parsedResult.errors.length > 0 && (
                  <span className="inline-flex items-center gap-1 text-amber-600 dark:text-amber-400">
                    <AlertTriangle className="h-3.5 w-3.5" />
                    {parsedResult.errors.length} 項提醒
                  </span>
                )}
              </div>

              {parsedResult.errors.length > 0 && (
                <ul className="space-y-1 text-xs text-amber-700 dark:text-amber-300">
                  {parsedResult.errors.slice(0, 3).map((err, i) => (
                    <li key={i}>• {err}</li>
                  ))}
                </ul>
              )}

              {parsedResult.words.length > 0 && (
                <div className="max-h-36 space-y-1.5 overflow-y-auto pt-1">
                  {parsedResult.words.slice(0, 6).map((w, idx) => (
                    <div
                      key={`${w.word}-${idx}`}
                      className="flex items-center justify-between gap-2 rounded-lg bg-white px-3 py-1.5 text-xs dark:bg-slate-900"
                    >
                      <div className="truncate">
                        <span className="font-bold text-slate-900 dark:text-white">{w.word}</span>
                        <span className="ml-1.5 text-slate-400">{w.pos}</span>
                        <span className="ml-2 text-slate-600 dark:text-slate-300">{w.meaning}</span>
                      </div>
                      {w.example && (
                        <span className="shrink-0 rounded bg-emerald-50 px-1.5 py-0.5 text-[10px] text-emerald-700 dark:bg-emerald-950 dark:text-emerald-300">
                          含例句
                        </span>
                      )}
                    </div>
                  ))}
                  {parsedResult.words.length > 6 && (
                    <p className="text-center text-[11px] text-slate-400">
                      還有 {parsedResult.words.length - 6} 個單字...
                    </p>
                  )}
                </div>
              )}
            </div>
          )}
        </div>

        {/* Footer */}
        <div className="flex items-center justify-end gap-2.5 border-t border-slate-200 px-5 py-3.5 dark:border-slate-800">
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
            disabled={parsedResult.words.length === 0}
            className="rounded-xl bg-indigo-600 px-5 py-2 text-sm font-semibold text-white shadow-xs transition hover:bg-indigo-700 disabled:cursor-not-allowed disabled:opacity-50"
          >
            確認匯入 ({parsedResult.words.length})
          </button>
        </div>
      </div>
    </div>
  );
};
