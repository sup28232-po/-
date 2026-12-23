import React, { useRef, useState } from 'react';
import {
  Cloud,
  Download,
  Moon,
  RefreshCw,
  Sun,
  Upload,
  Volume2,
  X,
  Check,
  AlertTriangle,
} from 'lucide-react';
import { useApp } from '../../context/AppContext';

interface SettingsModalProps {
  open: boolean;
  onClose: () => void;
}

export const SettingsModal: React.FC<SettingsModalProps> = ({ open, onClose }) => {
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

  if (!open) return null;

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
      <div className="w-full max-w-lg overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-2xl dark:border-slate-800 dark:bg-slate-900">
        <div className="flex items-center justify-between border-b border-slate-200 px-5 py-4 dark:border-slate-800">
          <h2 className="text-base font-bold text-slate-900 dark:text-slate-100">學習偏好與資料備份</h2>
          <button
            type="button"
            onClick={onClose}
            className="rounded-lg p-1.5 text-slate-400 transition hover:bg-slate-100 hover:text-slate-600 dark:hover:bg-slate-800 dark:hover:text-slate-200"
          >
            <X className="h-5 w-5" />
          </button>
        </div>

        <div className="max-h-[75vh] space-y-6 overflow-y-auto p-5">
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
                    ? 'border-indigo-500 bg-indigo-50 text-indigo-700 dark:bg-indigo-950/50 dark:text-indigo-300'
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
                    ? 'border-indigo-500 bg-indigo-50 text-indigo-700 dark:bg-indigo-950/50 dark:text-indigo-300'
                    : 'border-slate-200 text-slate-600 hover:bg-slate-50 dark:border-slate-700 dark:text-slate-300 dark:hover:bg-slate-800'
                }`}
              >
                <Moon className="h-4 w-4" />
                深色模式
              </button>
            </div>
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
                    ? 'border-indigo-500 bg-indigo-50 text-indigo-700 dark:bg-indigo-950/50 dark:text-indigo-300'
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
                    ? 'border-indigo-500 bg-indigo-50 text-indigo-700 dark:bg-indigo-950/50 dark:text-indigo-300'
                    : 'border-slate-200 text-slate-600 hover:bg-slate-50 dark:border-slate-700 dark:text-slate-300 dark:hover:bg-slate-800'
                }`}
              >
                <Volume2 className="h-4 w-4" />
                英式發音 (UK)
              </button>
            </div>

            <label className="flex cursor-pointer items-center justify-between rounded-xl border border-slate-200 px-4 py-3 dark:border-slate-800">
              <div>
                <p className="text-sm font-medium text-slate-800 dark:text-slate-100">切換單字時自動朗讀</p>
                <p className="text-xs text-slate-500 dark:text-slate-400">翻卡切換至新題目時自動播放英文發音</p>
              </div>
              <input
                type="checkbox"
                checked={data.settings.autoSpeak}
                onChange={(e) => updateSettings({ autoSpeak: e.target.checked })}
                className="h-4 w-4 rounded accent-indigo-600"
              />
            </label>
          </div>

          {/* Cloud Sync status */}
          <div className="rounded-xl border border-slate-200 bg-slate-50/70 p-4 dark:border-slate-800 dark:bg-slate-800/40">
            <div className="flex items-center justify-between gap-3">
              <div className="flex items-center gap-2.5">
                <Cloud className="h-5 w-5 text-indigo-500" />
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
                  className="inline-flex items-center gap-1.5 rounded-lg bg-indigo-600 px-3 py-1.5 text-xs font-medium text-white transition hover:bg-indigo-700"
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
            <p className="text-xs leading-relaxed text-slate-500 dark:text-slate-400">
              可將所有自建筆記卡組、擴充詞庫、熟練度、錯題本與每週挑戰紀錄匯出成 JSON 備份，或從既有備份檔還原。
            </p>
            <div className="grid grid-cols-2 gap-2.5">
              <button
                type="button"
                onClick={handleExport}
                className="flex items-center justify-center gap-2 rounded-xl border border-slate-200 bg-white px-3 py-2.5 text-sm font-medium text-slate-700 transition hover:bg-slate-50 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-200 dark:hover:bg-slate-700"
              >
                <Download className="h-4 w-4 text-indigo-500" />
                匯出備份檔
              </button>
              <button
                type="button"
                onClick={() => fileInputRef.current?.click()}
                className="flex items-center justify-center gap-2 rounded-xl border border-slate-200 bg-white px-3 py-2.5 text-sm font-medium text-slate-700 transition hover:bg-slate-50 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-200 dark:hover:bg-slate-700"
              >
                <Upload className="h-4 w-4 text-emerald-500" />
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
        </div>
      </div>
    </div>
  );
};
