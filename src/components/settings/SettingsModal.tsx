import React, { useEffect, useRef, useState } from 'react';
import {
  AlertTriangle,
  Check,
  Cloud,
  Download,
  Eye,
  EyeOff,
  Hand,
  History,
  KeyRound,
  Moon,
  RefreshCw,
  Shuffle,
  Sun,
  Upload,
  Volume2,
  X,
} from 'lucide-react';
import { useApp } from '../../context/AppContext';
import { LATEST_APP_VERSION } from '../../data/changelog';
import { getSavedGeminiApiKey, saveGeminiApiKey } from '../../services/storage';

interface SettingsModalProps {
  open: boolean;
  onClose: () => void;
  onOpenChangelog?: () => void;
}

export const SettingsModal: React.FC<SettingsModalProps> = ({
  open,
  onClose,
  onOpenChangelog,
}) => {
  const {
    data,
    user,
    isFirebaseReady,
    syncStatus,
    syncError,
    updateSettings,
    exportBackup,
    restoreBackup,
    forceSyncNow,
    pushToast,
  } = useApp();

  const fileInputRef = useRef<HTMLInputElement | null>(null);
  const [restoreError, setRestoreError] = useState<string | null>(null);
  const [geminiKeyInput, setGeminiKeyInput] = useState('');
  const [showKey, setShowKey] = useState(false);

  useEffect(() => {
    if (open) {
      setGeminiKeyInput(getSavedGeminiApiKey());
    }
  }, [open]);

  if (!open) return null;

  const handleSaveGeminiKey = () => {
    saveGeminiApiKey(geminiKeyInput);
    pushToast(
      geminiKeyInput.trim()
        ? '已儲存 Gemini API Key 至本機瀏覽器！'
        : '已清除本機 Gemini API Key。',
      'success'
    );
  };

  const handleExport = () => {
    const json = exportBackup();
    const blob = new Blob([json], { type: 'application/json;charset=utf-8' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    const dateStr = new Date().toISOString().slice(0, 10);
    a.href = url;
    a.download = `vocab-backup-${dateStr}.json`;
    a.click();
    URL.revokeObjectURL(url);
    pushToast('已匯出完整學習備份檔 (.json)', 'success');
  };

  const handleImportFile = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    setRestoreError(null);
    try {
      const text = await file.text();
      restoreBackup(text);
      onClose();
    } catch (err) {
      setRestoreError(err instanceof Error ? err.message : '無法解析備份檔案');
    } finally {
      e.target.value = '';
    }
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/60 p-4 backdrop-blur-xs">
      <div className="w-full max-w-lg overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-2xl dark:border-slate-800 dark:bg-[#111E33]">
        <div className="flex items-center justify-between border-b border-slate-200 px-5 py-4 dark:border-slate-800">
          <h2 className="text-base font-bold text-slate-900 dark:text-slate-100">
            學習偏好、AI 金鑰與資料備份
          </h2>
          <button
            type="button"
            onClick={onClose}
            className="rounded-lg p-1.5 text-slate-400 transition hover:bg-slate-100 hover:text-slate-600 dark:hover:bg-slate-800 dark:hover:text-slate-200"
          >
            <X className="h-5 w-5" />
          </button>
        </div>

        <div className="max-h-[78dvh] space-y-6 overflow-y-auto p-5">
          {/* Theme */}
          <div>
            <label className="mb-2 block text-xs font-semibold tracking-wide text-slate-500 uppercase dark:text-slate-400">
              介面外觀
            </label>
            <div className="grid grid-cols-2 gap-2.5">
              <button
                type="button"
                onClick={() => updateSettings({ theme: 'light' })}
                className={`flex items-center justify-center gap-2 rounded-xl border px-3 py-2.5 text-sm font-medium transition ${
                  data.settings.theme === 'light'
                    ? 'border-sky-500 bg-sky-50 text-sky-700 dark:bg-sky-950/50 dark:text-sky-300'
                    : 'border-slate-200 text-slate-600 hover:bg-slate-50 dark:border-slate-700 dark:text-slate-300 dark:hover:bg-slate-800'
                }`}
              >
                <Sun className="h-4 w-4" />
                淺色模式
              </button>
              <button
                type="button"
                onClick={() => updateSettings({ theme: 'dark' })}
                className={`flex items-center justify-center gap-2 rounded-xl border px-3 py-2.5 text-sm font-medium transition ${
                  data.settings.theme === 'dark'
                    ? 'border-sky-500 bg-sky-50 text-sky-700 dark:bg-sky-950/50 dark:text-sky-300'
                    : 'border-slate-200 text-slate-600 hover:bg-slate-50 dark:border-slate-700 dark:text-slate-300 dark:hover:bg-slate-800'
                }`}
              >
                <Moon className="h-4 w-4" />
                深色模式
              </button>
            </div>
          </div>

          {/* Study Interaction & Gesture Toggles */}
          <div className="space-y-2.5">
            <label className="block text-xs font-semibold tracking-wide text-slate-500 uppercase dark:text-slate-400">
              翻卡手勢與出題偏好
            </label>

            <label className="flex cursor-pointer items-center justify-between gap-3 rounded-xl border border-slate-200 px-4 py-3 dark:border-slate-800">
              <div className="flex items-start gap-2.5">
                <Hand className="mt-0.5 h-4 w-4 shrink-0 text-sky-500" />
                <div>
                  <p className="text-sm font-semibold text-slate-800 dark:text-slate-100">
                    啟用翻卡左右滑動手勢
                  </p>
                  <p className="text-xs text-slate-500 dark:text-slate-400">
                    開啟後可右滑＝秒答、左滑＝忘記；關閉時僅用底部按鈕操作，避免手機誤觸。
                  </p>
                </div>
              </div>
              <input
                type="checkbox"
                checked={data.settings.swipeEnabled}
                onChange={(e) => updateSettings({ swipeEnabled: e.target.checked })}
                className="h-4 w-4 shrink-0 rounded accent-sky-600"
              />
            </label>

            <label className="flex cursor-pointer items-center justify-between gap-3 rounded-xl border border-slate-200 px-4 py-3 dark:border-slate-800">
              <div className="flex items-start gap-2.5">
                <Shuffle className="mt-0.5 h-4 w-4 shrink-0 text-teal-500" />
                <div>
                  <p className="text-sm font-semibold text-slate-800 dark:text-slate-100">
                    預設隨機洗牌出題
                  </p>
                  <p className="text-xs text-slate-500 dark:text-slate-400">
                    開啟時每次練習自動打亂順序，關閉時依原始順序出題。
                  </p>
                </div>
              </div>
              <input
                type="checkbox"
                checked={data.settings.shuffleOrder}
                onChange={(e) => updateSettings({ shuffleOrder: e.target.checked })}
                className="h-4 w-4 shrink-0 rounded accent-sky-600"
              />
            </label>
          </div>

          {/* Speech settings */}
          <div className="space-y-3">
            <label className="block text-xs font-semibold tracking-wide text-slate-500 uppercase dark:text-slate-400">
              發音朗讀設定
            </label>
            <div className="grid grid-cols-2 gap-2.5">
              <button
                type="button"
                onClick={() => updateSettings({ accent: 'en-US' })}
                className={`flex items-center justify-center gap-2 rounded-xl border px-3 py-2.5 text-sm font-medium transition ${
                  data.settings.accent === 'en-US'
                    ? 'border-sky-500 bg-sky-50 text-sky-700 dark:bg-sky-950/50 dark:text-sky-300'
                    : 'border-slate-200 text-slate-600 hover:bg-slate-50 dark:border-slate-700 dark:text-slate-300 dark:hover:bg-slate-800'
                }`}
              >
                <Volume2 className="h-4 w-4" />
                美式發音 (US)
              </button>
              <button
                type="button"
                onClick={() => updateSettings({ accent: 'en-GB' })}
                className={`flex items-center justify-center gap-2 rounded-xl border px-3 py-2.5 text-sm font-medium transition ${
                  data.settings.accent === 'en-GB'
                    ? 'border-sky-500 bg-sky-50 text-sky-700 dark:bg-sky-950/50 dark:text-sky-300'
                    : 'border-slate-200 text-slate-600 hover:bg-slate-50 dark:border-slate-700 dark:text-slate-300 dark:hover:bg-slate-800'
                }`}
              >
                <Volume2 className="h-4 w-4" />
                英式發音 (UK)
              </button>
            </div>

            <label className="flex cursor-pointer items-center justify-between rounded-xl border border-slate-200 px-4 py-3 dark:border-slate-800">
              <div>
                <p className="text-sm font-medium text-slate-800 dark:text-slate-100">
                  切換單字時自動朗讀
                </p>
                <p className="text-xs text-slate-500 dark:text-slate-400">
                  翻卡切換至新題目時自動播放英文發音
                </p>
              </div>
              <input
                type="checkbox"
                checked={data.settings.autoSpeak}
                onChange={(e) => updateSettings({ autoSpeak: e.target.checked })}
                className="h-4 w-4 rounded accent-sky-600"
              />
            </label>
          </div>

          {/* Optional Local Gemini API Key */}
          <div className="space-y-2.5 rounded-xl border border-sky-200/80 bg-sky-50/40 p-4 dark:border-sky-900/50 dark:bg-sky-950/25">
            <div className="flex items-center gap-2">
              <KeyRound className="h-4 w-4 text-sky-600 dark:text-sky-400" />
              <label className="text-xs font-bold tracking-wide text-slate-800 uppercase dark:text-slate-100">
                Gemini API Key（選填，AI 一鍵建卡專用）
              </label>
            </div>
            <p className="text-xs leading-relaxed text-slate-500 dark:text-slate-400">
              僅儲存在這台裝置的瀏覽器本機（localStorage），不會上傳至雲端資料庫。填入後可在筆記庫直接貼上英文單字或考卷錯題句子，一鍵生成完整單字卡。
            </p>
            <div className="flex gap-2">
              <div className="relative flex-1">
                <input
                  type={showKey ? 'text' : 'password'}
                  value={geminiKeyInput}
                  onChange={(e) => setGeminiKeyInput(e.target.value)}
                  placeholder="AIzaSy..."
                  className="w-full rounded-xl border border-slate-200 bg-white py-2 pr-9 pl-3 font-mono text-xs text-slate-900 outline-none focus:border-sky-500 dark:border-slate-700 dark:bg-[#0B1526] dark:text-white"
                />
                <button
                  type="button"
                  onClick={() => setShowKey((s) => !s)}
                  className="absolute top-1/2 right-2.5 -translate-y-1/2 text-slate-400 hover:text-slate-600 dark:hover:text-slate-200"
                >
                  {showKey ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
                </button>
              </div>
              <button
                type="button"
                onClick={handleSaveGeminiKey}
                className="shrink-0 rounded-xl bg-sky-600 px-3.5 py-2 text-xs font-bold text-white transition hover:bg-sky-700"
              >
                儲存
              </button>
            </div>
          </div>

          {/* Cloud Sync status */}
          <div className="rounded-xl border border-slate-200 bg-slate-50/70 p-4 dark:border-slate-800 dark:bg-slate-800/40">
            <div className="flex items-center justify-between gap-3">
              <div className="flex items-center gap-2.5">
                <Cloud className="h-5 w-5 text-sky-500" />
                <div>
                  <p className="text-sm font-semibold text-slate-900 dark:text-slate-100">
                    雲端同步狀態
                  </p>
                  <p className="text-xs text-slate-500 dark:text-slate-400">
                    {!isFirebaseReady
                      ? '未偵測到 Firebase 金鑰，目前為本機體驗模式'
                      : user
                        ? `已登入 ${user.email}`
                        : '已就緒，登入 Google 即可啟用跨裝置同步'}
                  </p>
                </div>
              </div>
              {user && isFirebaseReady && (
                <button
                  type="button"
                  onClick={forceSyncNow}
                  className="inline-flex items-center gap-1.5 rounded-lg bg-sky-600 px-3 py-1.5 text-xs font-medium text-white transition hover:bg-sky-700"
                >
                  <RefreshCw className={`h-3.5 w-3.5 ${syncStatus === 'syncing' ? 'animate-spin' : ''}`} />
                  立即同步
                </button>
              )}
            </div>
            {syncStatus === 'synced' && user && (
              <p className="mt-2 flex items-center gap-1 text-xs text-emerald-600 dark:text-emerald-400">
                <Check className="h-3.5 w-3.5" /> 資料已與 Cloud Firestore 同步
              </p>
            )}
            {syncError && (
              <p className="mt-2 flex items-start gap-1.5 text-xs text-amber-700 dark:text-amber-300">
                <AlertTriangle className="mt-0.5 h-3.5 w-3.5 shrink-0" />
                <span>{syncError}</span>
              </p>
            )}
          </div>

          {/* JSON Backup & Restore */}
          <div className="space-y-3">
            <label className="block text-xs font-semibold tracking-wide text-slate-500 uppercase dark:text-slate-400">
              資料備份與還原 (JSON)
            </label>
            <div className="grid grid-cols-2 gap-2.5">
              <button
                type="button"
                onClick={handleExport}
                className="flex items-center justify-center gap-2 rounded-xl border border-slate-200 bg-white px-3 py-2.5 text-sm font-medium text-slate-700 transition hover:bg-slate-50 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-200 dark:hover:bg-slate-700"
              >
                <Download className="h-4 w-4 text-sky-500" />
                匯出備份檔
              </button>
              <button
                type="button"
                onClick={() => fileInputRef.current?.click()}
                className="flex items-center justify-center gap-2 rounded-xl border border-slate-200 bg-white px-3 py-2.5 text-sm font-medium text-slate-700 transition hover:bg-slate-50 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-200 dark:hover:bg-slate-700"
              >
                <Upload className="h-4 w-4 text-teal-500" />
                匯入還原
              </button>
              <input
                ref={fileInputRef}
                type="file"
                accept=".json,application/json"
                onChange={handleImportFile}
                className="hidden"
              />
            </div>
            {restoreError && (
              <p className="rounded-lg bg-rose-50 px-3 py-2 text-xs text-rose-700 dark:bg-rose-950/50 dark:text-rose-300">
                {restoreError}
              </p>
            )}
          </div>

          {/* Changelog Reopen Entry */}
          {onOpenChangelog && (
            <div className="border-t border-slate-200 pt-4 dark:border-slate-800">
              <button
                type="button"
                onClick={onOpenChangelog}
                className="flex w-full items-center justify-between rounded-xl border border-slate-200 bg-slate-50/70 px-4 py-3 text-left text-sm font-semibold text-slate-700 transition hover:border-sky-300 hover:bg-sky-50/50 dark:border-slate-800 dark:bg-slate-800/50 dark:text-slate-200 dark:hover:border-sky-700"
              >
                <span className="inline-flex items-center gap-2">
                  <History className="h-4 w-4 text-sky-500" />
                  查看更新日誌
                </span>
                <span className="rounded-full bg-sky-100 px-2.5 py-0.5 font-mono text-xs font-bold text-sky-700 dark:bg-sky-950 dark:text-sky-300">
                  {LATEST_APP_VERSION}
                </span>
              </button>
            </div>
          )}
        </div>
      </div>
    </div>
  );
};
