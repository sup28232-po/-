import React, { useEffect, useState } from 'react';
import { X } from 'lucide-react';
import { useApp } from '../../context/AppContext';
import type { VocabWord } from '../../types';

interface WordFormModalProps {
  open: boolean;
  deckId: string;
  editingWord?: VocabWord | null;
  onClose: () => void;
}

export const WordFormModal: React.FC<WordFormModalProps> = ({
  open,
  deckId,
  editingWord,
  onClose,
}) => {
  const { data, addCustomWord, updateCustomWord, pushToast } = useApp();

  const [word, setWord] = useState('');
  const [phonetic, setPhonetic] = useState('');
  const [pos, setPos] = useState('v.');
  const [meaning, setMeaning] = useState('');
  const [example, setExample] = useState('');
  const [exampleZh, setExampleZh] = useState('');
  const [note, setNote] = useState('');
  const [targetDeckId, setTargetDeckId] = useState(deckId);

  useEffect(() => {
    if (!open) return;
    if (editingWord) {
      setWord(editingWord.word);
      setPhonetic(editingWord.phonetic || '');
      setPos(editingWord.pos || 'n.');
      setMeaning(editingWord.meaning);
      setExample(editingWord.example || '');
      setExampleZh(editingWord.exampleZh || '');
      setNote(editingWord.note || '');
      setTargetDeckId(editingWord.deckId || deckId);
    } else {
      setWord('');
      setPhonetic('');
      setPos('v.');
      setMeaning('');
      setExample('');
      setExampleZh('');
      setNote('');
      setTargetDeckId(deckId || data.decks[0]?.id || '');
    }
  }, [open, editingWord, deckId, data.decks]);

  if (!open) return null;

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!word.trim() || !meaning.trim()) {
      pushToast('請填寫英文單字與中文釋義', 'warning');
      return;
    }

    const payload = {
      word: word.trim(),
      phonetic: phonetic.trim(),
      pos: pos.trim() || 'n.',
      meaning: meaning.trim(),
      example: example.trim(),
      exampleZh: exampleZh.trim(),
      note: note.trim(),
    };

    if (editingWord) {
      updateCustomWord(editingWord.id, { ...payload, deckId: targetDeckId });
      pushToast(`已更新單字「${payload.word}」`, 'success');
    } else {
      addCustomWord(targetDeckId, payload);
      pushToast(`已新增單字「${payload.word}」`, 'success');
    }
    onClose();
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/60 p-4 backdrop-blur-xs">
      <div className="w-full max-w-lg overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-2xl dark:border-slate-800 dark:bg-slate-900">
        <div className="flex items-center justify-between border-b border-slate-200 px-5 py-4 dark:border-slate-800">
          <h2 className="text-base font-bold text-slate-900 dark:text-white">
            {editingWord ? '編輯單字卡' : '手動新增單字'}
          </h2>
          <button
            type="button"
            onClick={onClose}
            className="rounded-lg p-1.5 text-slate-400 hover:bg-slate-100 dark:hover:bg-slate-800"
          >
            <X className="h-5 w-5" />
          </button>
        </div>

        <form onSubmit={handleSubmit} className="max-h-[78vh] space-y-4 overflow-y-auto p-5">
          {data.decks.length > 0 && (
            <div>
              <label className="mb-1 block text-xs font-semibold text-slate-600 dark:text-slate-300">
                所屬卡組
              </label>
              <select
                value={targetDeckId}
                onChange={(e) => setTargetDeckId(e.target.value)}
                className="w-full rounded-xl border border-slate-200 bg-white px-3 py-2 text-sm text-slate-800 outline-none focus:border-indigo-500 dark:border-slate-700 dark:bg-slate-800 dark:text-white"
              >
                {data.decks.map((d) => (
                  <option key={d.id} value={d.id}>
                    {d.name}
                  </option>
                ))}
              </select>
            </div>
          )}

          <div className="grid grid-cols-3 gap-3">
            <div className="col-span-2">
              <label className="mb-1 block text-xs font-semibold text-slate-600 dark:text-slate-300">
                英文單字 *
              </label>
              <input
                type="text"
                required
                value={word}
                onChange={(e) => setWord(e.target.value)}
                placeholder="例如：mitigate"
                className="w-full rounded-xl border border-slate-200 bg-white px-3 py-2 text-sm text-slate-900 outline-none focus:border-indigo-500 dark:border-slate-700 dark:bg-slate-800 dark:text-white"
              />
            </div>
            <div>
              <label className="mb-1 block text-xs font-semibold text-slate-600 dark:text-slate-300">
                詞性
              </label>
              <input
                type="text"
                value={pos}
                onChange={(e) => setPos(e.target.value)}
                placeholder="v. / n. / adj."
                className="w-full rounded-xl border border-slate-200 bg-white px-3 py-2 text-sm text-slate-900 outline-none focus:border-indigo-500 dark:border-slate-700 dark:bg-slate-800 dark:text-white"
              />
            </div>
          </div>

          <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
            <div>
              <label className="mb-1 block text-xs font-semibold text-slate-600 dark:text-slate-300">
                中文釋義 *
              </label>
              <input
                type="text"
                required
                value={meaning}
                onChange={(e) => setMeaning(e.target.value)}
                placeholder="例如：減輕、緩和"
                className="w-full rounded-xl border border-slate-200 bg-white px-3 py-2 text-sm text-slate-900 outline-none focus:border-indigo-500 dark:border-slate-700 dark:bg-slate-800 dark:text-white"
              />
            </div>
            <div>
              <label className="mb-1 block text-xs font-semibold text-slate-600 dark:text-slate-300">
                音標（選填）
              </label>
              <input
                type="text"
                value={phonetic}
                onChange={(e) => setPhonetic(e.target.value)}
                placeholder="例如：/ˈmɪt.ɪ.ɡeɪt/"
                className="w-full rounded-xl border border-slate-200 bg-white px-3 py-2 font-mono text-sm text-slate-900 outline-none focus:border-indigo-500 dark:border-slate-700 dark:bg-slate-800 dark:text-white"
              />
            </div>
          </div>

          <div>
            <label className="mb-1 block text-xs font-semibold text-slate-600 dark:text-slate-300">
              英文例句（選填，提供後可用於克漏字測驗）
            </label>
            <textarea
              rows={2}
              value={example}
              onChange={(e) => setExample(e.target.value)}
              placeholder="Planting trees helps mitigate the urban heat island effect."
              className="w-full rounded-xl border border-slate-200 bg-white px-3 py-2 text-sm text-slate-900 outline-none focus:border-indigo-500 dark:border-slate-700 dark:bg-slate-800 dark:text-white"
            />
          </div>

          <div>
            <label className="mb-1 block text-xs font-semibold text-slate-600 dark:text-slate-300">
              例句中文翻譯（選填）
            </label>
            <input
              type="text"
              value={exampleZh}
              onChange={(e) => setExampleZh(e.target.value)}
              placeholder="種樹有助於減緩都市熱島效應。"
              className="w-full rounded-xl border border-slate-200 bg-white px-3 py-2 text-sm text-slate-900 outline-none focus:border-indigo-500 dark:border-slate-700 dark:bg-slate-800 dark:text-white"
            />
          </div>

          <div>
            <label className="mb-1 block text-xs font-semibold text-slate-600 dark:text-slate-300">
              考點筆記／搭配詞（選填）
            </label>
            <input
              type="text"
              value={note}
              onChange={(e) => setNote(e.target.value)}
              placeholder="例如：常見搭配 mitigate risks / 同義詞 alleviate"
              className="w-full rounded-xl border border-slate-200 bg-white px-3 py-2 text-sm text-slate-900 outline-none focus:border-indigo-500 dark:border-slate-700 dark:bg-slate-800 dark:text-white"
            />
          </div>

          <div className="flex justify-end gap-2 pt-2">
            <button
              type="button"
              onClick={onClose}
              className="rounded-xl border border-slate-200 px-4 py-2 text-sm font-medium text-slate-600 hover:bg-slate-50 dark:border-slate-700 dark:text-slate-300 dark:hover:bg-slate-800"
            >
              取消
            </button>
            <button
              type="submit"
              className="rounded-xl bg-indigo-600 px-5 py-2 text-sm font-semibold text-white transition hover:bg-indigo-700"
            >
              {editingWord ? '儲存變更' : '新增單字'}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
};
