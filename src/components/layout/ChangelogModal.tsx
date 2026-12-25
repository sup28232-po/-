import React, { useState } from 'react';
import {
  Bug,
  ChevronDown,
  ChevronUp,
  History,
  Sparkles,
  Wrench,
  X,
} from 'lucide-react';
import {
  CHANGELOG_ENTRIES,
  CHANGELOG_STORAGE_KEY,
  LATEST_APP_VERSION,
} from '../../data/changelog';

interface ChangelogModalProps {
  open: boolean;
  onClose: () => void;
}

export const ChangelogModal: React.FC<ChangelogModalProps> = ({ open, onClose }) => {
  const [dontShowAgain, setDontShowAgain] = useState(true);
  const [showHistory, setShowHistory] = useState(false);

  if (!open) return null;

  const latest = CHANGELOG_ENTRIES[0];
  const history = CHANGELOG_ENTRIES.slice(1);

  const handleConfirm = () => {
    try {
      if (dontShowAgain) {
        localStorage.setItem(CHANGELOG_STORAGE_KEY, LATEST_APP_VERSION);
      } else {
        localStorage.removeItem(CHANGELOG_STORAGE_KEY);
      }
    } catch {
      // ignore localStorage errors
    }
    onClose();
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/65 p-3.5 backdrop-blur-xs sm:p-5">
      <div className="flex max-h-[88dvh] w-full max-w-2xl flex-col overflow-hidden rounded-3xl border border-sky-200/80 bg-white shadow-2xl dark:border-slate-800 dark:bg-[#111E33]">
        {/* Header */}
        <div className="flex shrink-0 items-center justify-between gap-3 border-b border-slate-200 bg-gradient-to-r from-sky-50/90 via-white to-teal-50/80 px-5 py-4 dark:border-slate-800 dark:from-sky-950/60 dark:via-[#111E33] dark:to-teal-950/40">
          <div className="flex items-center gap-3">
            <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-2xl bg-gradient-to-br from-sky-600 to-teal-500 text-white shadow-sm">
              <Sparkles className="h-5 w-5" />
            </div>
            <div>
              <div className="flex flex-wrap items-center gap-2">
                <h2 className="text-base font-extrabold text-slate-900 sm:text-lg dark:text-white">
                  字匯研習所 更新日誌
                </h2>
                <span className="rounded-full bg-sky-600 px-2.5 py-0.5 font-mono text-[11px] font-bold text-white">
                  {latest.version}
                </span>
                <span className="text-xs text-slate-400">{latest.date}</span>
              </div>
              <p className="mt-0.5 text-xs text-slate-600 dark:text-slate-300">
                {latest.title}
              </p>
            </div>
          </div>

          <button
            type="button"
            onClick={handleConfirm}
            aria-label="關閉更新日誌"
            className="rounded-xl p-1.5 text-slate-400 transition hover:bg-slate-100 hover:text-slate-700 dark:hover:bg-slate-800 dark:hover:text-slate-200"
          >
            <X className="h-5 w-5" />
          </button>
        </div>

        {/* Scrollable Content */}
        <div className="flex-1 space-y-5 overflow-y-auto px-5 py-4 sm:px-6">
          <p className="rounded-2xl border border-sky-200/70 bg-sky-50/60 px-4 py-3 text-xs leading-relaxed text-sky-900 dark:border-sky-900/50 dark:bg-sky-950/40 dark:text-sky-200">
            {latest.summary}
          </p>

          {/* Features */}
          {latest.features.length > 0 && (
            <section className="space-y-2">
              <h3 className="flex items-center gap-1.5 text-xs font-extrabold tracking-wide text-sky-700 uppercase dark:text-sky-400">
                <Sparkles className="h-3.5 w-3.5" />
                新增功能
              </h3>
              <ul className="space-y-1.5 text-xs leading-relaxed text-slate-700 sm:text-sm dark:text-slate-200">
                {latest.features.map((item, idx) => (
                  <li key={idx} className="flex items-start gap-2">
                    <span className="mt-1.5 h-1.5 w-1.5 shrink-0 rounded-full bg-sky-500" />
                    <span>{item}</span>
                  </li>
                ))}
              </ul>
            </section>
          )}

          {/* Improvements */}
          {latest.improvements.length > 0 && (
            <section className="space-y-2">
              <h3 className="flex items-center gap-1.5 text-xs font-extrabold tracking-wide text-teal-700 uppercase dark:text-teal-400">
                <Wrench className="h-3.5 w-3.5" />
                介面與體驗優化
              </h3>
              <ul className="space-y-1.5 text-xs leading-relaxed text-slate-700 sm:text-sm dark:text-slate-200">
                {latest.improvements.map((item, idx) => (
                  <li key={idx} className="flex items-start gap-2">
                    <span className="mt-1.5 h-1.5 w-1.5 shrink-0 rounded-full bg-teal-500" />
                    <span>{item}</span>
                  </li>
                ))}
              </ul>
            </section>
          )}

          {/* Fixes */}
          {latest.fixes.length > 0 && (
            <section className="space-y-2">
              <h3 className="flex items-center gap-1.5 text-xs font-extrabold tracking-wide text-slate-600 uppercase dark:text-slate-400">
                <Bug className="h-3.5 w-3.5" />
                Bug 修復與相容性
              </h3>
              <ul className="space-y-1.5 text-xs leading-relaxed text-slate-600 sm:text-sm dark:text-slate-300">
                {latest.fixes.map((item, idx) => (
                  <li key={idx} className="flex items-start gap-2">
                    <span className="mt-1.5 h-1.5 w-1.5 shrink-0 rounded-full bg-slate-400" />
                    <span>{item}</span>
                  </li>
                ))}
              </ul>
            </section>
          )}

          {/* Historical Versions Accordion */}
          {history.length > 0 && (
            <div className="border-t border-slate-200 pt-3 dark:border-slate-800">
              <button
                type="button"
                onClick={() => setShowHistory((prev) => !prev)}
                className="flex w-full items-center justify-between rounded-xl px-2 py-2 text-xs font-bold text-slate-500 transition hover:bg-slate-50 hover:text-slate-800 dark:text-slate-400 dark:hover:bg-slate-800/70 dark:hover:text-slate-200"
              >
                <span className="inline-flex items-center gap-1.5">
                  <History className="h-4 w-4" />
                  查看歷史版本紀錄（{history.length} 個舊版本）
                </span>
                {showHistory ? (
                  <ChevronUp className="h-4 w-4" />
                ) : (
                  <ChevronDown className="h-4 w-4" />
                )}
              </button>

              {showHistory && (
                <div className="mt-2 space-y-3">
                  {history.map((entry) => (
                    <div
                      key={entry.version}
                      className="rounded-2xl border border-slate-200/80 bg-slate-50/70 p-3.5 text-xs dark:border-slate-800 dark:bg-[#0B1526]/60"
                    >
                      <div className="flex items-center gap-2">
                        <span className="rounded-md bg-slate-200 px-2 py-0.5 font-mono font-bold text-slate-700 dark:bg-slate-800 dark:text-slate-200">
                          {entry.version}
                        </span>
                        <span className="font-bold text-slate-800 dark:text-slate-100">
                          {entry.title}
                        </span>
                        <span className="ml-auto text-[11px] text-slate-400">{entry.date}</span>
                      </div>
                      <ul className="mt-2 space-y-1 text-slate-600 dark:text-slate-300">
                        {[...entry.features, ...entry.improvements, ...entry.fixes].map(
                          (line, i) => (
                            <li key={i}>• {line}</li>
                          )
                        )}
                      </ul>
                    </div>
                  ))}
                </div>
              )}
            </div>
          )}
        </div>

        {/* Footer */}
        <div className="flex shrink-0 flex-col justify-between gap-3 border-t border-slate-200 bg-slate-50/80 px-5 py-3.5 sm:flex-row sm:items-center dark:border-slate-800 dark:bg-[#0D192B]">
          <label className="inline-flex cursor-pointer items-center gap-2 text-xs font-medium text-slate-600 dark:text-slate-300">
            <input
              type="checkbox"
              checked={dontShowAgain}
              onChange={(e) => setDontShowAgain(e.target.checked)}
              className="h-4 w-4 rounded accent-sky-600"
            />
            此版本（{latest.version}）不再自動顯示
          </label>

          <button
            type="button"
            onClick={handleConfirm}
            className="inline-flex items-center justify-center rounded-xl bg-gradient-to-r from-sky-600 to-teal-600 px-5 py-2.5 text-sm font-bold text-white shadow-xs transition hover:from-sky-700 hover:to-teal-700"
          >
            我知道了 / 開始使用
          </button>
        </div>
      </div>
    </div>
  );
};
