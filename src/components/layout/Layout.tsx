import React, { useEffect, useState } from 'react';
import {
  AlertCircle,
  BookMarked,
  Cloud,
  CloudOff,
  History,
  LayoutDashboard,
  LogIn,
  LogOut,
  Moon,
  NotebookPen,
  RefreshCw,
  Settings,
  Sun,
  Swords,
} from 'lucide-react';
import { useApp } from '../../context/AppContext';
import { CHANGELOG_STORAGE_KEY, LATEST_APP_VERSION } from '../../data/changelog';
import type { AppTab } from '../../types';
import { SettingsModal } from '../settings/SettingsModal';
import { ChangelogModal } from './ChangelogModal';
import { ToastContainer } from './Toast';

interface LayoutProps {
  children: React.ReactNode;
}

const NAV_ITEMS: {
  id: AppTab;
  label: string;
  shortLabel: string;
  icon: React.ComponentType<{ className?: string }>;
}[] = [
  { id: 'dashboard', label: '總覽', shortLabel: '總覽', icon: LayoutDashboard },
  { id: 'notes', label: '筆記庫', shortLabel: '筆記庫', icon: NotebookPen },
  { id: 'mistakes', label: '錯題本', shortLabel: '錯題本', icon: AlertCircle },
  { id: 'arena', label: '對戰大廳', shortLabel: '對戰', icon: Swords },
];

export const Layout: React.FC<LayoutProps> = ({ children }) => {
  const {
    data,
    user,
    authLoading,
    signingIn,
    loginStuck,
    inAppBrowserName,
    isFirebaseReady,
    syncStatus,
    activeTab,
    setActiveTab,
    exitStudySession,
    isImmersiveMode,
    loginWithGoogle,
    loginWithGoogleRedirect,
    cancelLoginState,
    logout,
    toggleTheme,
  } = useApp();

  const [settingsOpen, setSettingsOpen] = useState(false);
  const [changelogOpen, setChangelogOpen] = useState(false);

  // Auto-open changelog modal on entry whenever user hasn't dismissed latest version
  useEffect(() => {
    try {
      const dismissedVersion = localStorage.getItem(CHANGELOG_STORAGE_KEY);
      if (dismissedVersion !== LATEST_APP_VERSION) {
        setChangelogOpen(true);
      }
    } catch {
      setChangelogOpen(true);
    }
  }, []);

  const mistakeCount = Object.keys(data.mistakes).length;

  const handleNavClick = (tab: AppTab) => {
    exitStudySession();
    setActiveTab(tab);
  };

  return (
    <div
      className={`bg-cool-canvas text-slate-900 transition-colors dark:text-slate-100 ${
        isImmersiveMode ? 'h-[100dvh] overflow-hidden' : 'min-h-screen'
      }`}
    >
      {/* In-app browser warning */}
      {!isImmersiveMode && inAppBrowserName && !user && isFirebaseReady && (
        <div className="border-b border-amber-300/80 bg-amber-50 px-4 py-2 text-center text-xs text-amber-900 dark:border-amber-800/70 dark:bg-amber-950/60 dark:text-amber-200">
          偵測到你正在 <strong>{inAppBrowserName} 內建瀏覽器</strong> 開啟：Google 登入容易在按下「繼續」後卡住，請點右上角選單改用 <strong>Chrome / Safari</strong> 開啟網址！
        </div>
      )}

      {/* Stuck popup rescue bar */}
      {!isImmersiveMode && loginStuck && !user && (
        <div className="border-b border-sky-300/80 bg-sky-50 px-4 py-2 text-center text-xs text-sky-900 dark:border-sky-800/70 dark:bg-sky-950/80 dark:text-sky-100">
          <div className="mx-auto flex max-w-4xl flex-wrap items-center justify-center gap-2">
            <span>Google 登入彈窗卡住了嗎？可改用免彈窗跳轉登入：</span>
            <button
              type="button"
              onClick={() => void loginWithGoogleRedirect()}
              className="rounded-lg bg-sky-600 px-3 py-1 font-bold text-white transition hover:bg-sky-700"
            >
              改用整頁跳轉登入
            </button>
            <button
              type="button"
              onClick={cancelLoginState}
              className="rounded-lg border border-sky-300 bg-white px-2.5 py-1 font-semibold text-sky-700 dark:border-sky-700 dark:bg-slate-800 dark:text-sky-300"
            >
              取消
            </button>
          </div>
        </div>
      )}

      {/* Local Preview Banner */}
      {!isImmersiveMode && !isFirebaseReady && (
        <div className="border-b border-sky-200/80 bg-sky-50/90 px-4 py-1.5 text-center text-xs text-sky-900 dark:border-sky-900/60 dark:bg-sky-950/50 dark:text-sky-200">
          <span className="font-medium">本機體驗模式：</span>
          尚未設定 Firebase 金鑰，資料自動儲存在本機（localStorage），不影響任何功能測試。
        </div>
      )}

      {/* Top Sticky Header */}
      {!isImmersiveMode && (
        <header className="sticky top-0 z-30 border-b border-slate-200/80 bg-white/85 backdrop-blur-md dark:border-slate-800/80 dark:bg-[#0F1C30]/85">
          <div className="mx-auto flex h-15 max-w-7xl items-center justify-between gap-2 px-4 sm:gap-3 sm:px-6">
            {/* Brand */}
            <button
              type="button"
              onClick={() => handleNavClick('dashboard')}
              className="flex items-center gap-2.5 text-left"
            >
              <div className="flex h-9 w-9 items-center justify-center rounded-xl bg-gradient-to-br from-sky-600 to-teal-500 text-white shadow-sm shadow-sky-600/25">
                <BookMarked className="h-5 w-5" />
              </div>
              <div>
                <p className="text-sm font-bold tracking-tight text-slate-900 sm:text-base dark:text-white">
                  字匯研習所
                </p>
                <p className="hidden text-[11px] text-slate-500 sm:block dark:text-slate-400">
                  高中 7000 單 · SRS 翻卡 · HP 單字戰爭
                </p>
              </div>
            </button>

            {/* Desktop 4-Tab Navigation */}
            <nav className="hidden items-center gap-1 lg:flex">
              {NAV_ITEMS.map((item) => {
                const Icon = item.icon;
                const isActive = activeTab === item.id;
                return (
                  <button
                    key={item.id}
                    type="button"
                    onClick={() => handleNavClick(item.id)}
                    className={`relative flex items-center gap-2 rounded-xl px-4 py-2 text-sm font-semibold transition ${
                      isActive
                        ? 'bg-sky-50 text-sky-700 ring-1 ring-sky-200/70 dark:bg-sky-950/70 dark:text-sky-300 dark:ring-sky-800/60'
                        : 'text-slate-600 hover:bg-slate-100/80 hover:text-slate-900 dark:text-slate-300 dark:hover:bg-slate-800/70 dark:hover:text-white'
                    }`}
                  >
                    <Icon className="h-4 w-4" />
                    <span>{item.label}</span>
                    {item.id === 'mistakes' && mistakeCount > 0 && (
                      <span className="ml-0.5 rounded-full bg-rose-500 px-1.5 py-0.2 text-[11px] font-semibold text-white">
                        {mistakeCount}
                      </span>
                    )}
                  </button>
                );
              })}
            </nav>

            {/* Right Utility Controls */}
            <div className="flex items-center gap-1.5 sm:gap-2">
              {/* Sync Status Pill */}
              <div
                className="hidden items-center gap-1.5 rounded-lg border border-slate-200 bg-slate-50 px-2.5 py-1 text-xs text-slate-600 md:flex dark:border-slate-700 dark:bg-slate-800/70 dark:text-slate-300"
                title={
                  syncStatus === 'synced'
                    ? '已與雲端同步'
                    : syncStatus === 'syncing'
                      ? '同步中...'
                      : syncStatus === 'error'
                        ? '雲端同步異常，資料已保存於本機'
                        : '本機儲存模式'
                }
              >
                {syncStatus === 'syncing' ? (
                  <>
                    <RefreshCw className="h-3.5 w-3.5 animate-spin text-sky-500" />
                    <span>同步中</span>
                  </>
                ) : syncStatus === 'synced' ? (
                  <>
                    <Cloud className="h-3.5 w-3.5 text-teal-500" />
                    <span>已同步</span>
                  </>
                ) : syncStatus === 'error' ? (
                  <>
                    <CloudOff className="h-3.5 w-3.5 text-amber-500" />
                    <span>本機暫存</span>
                  </>
                ) : (
                  <>
                    <CloudOff className="h-3.5 w-3.5 text-slate-400" />
                    <span>本機儲存</span>
                  </>
                )}
              </div>

              {/* Changelog Entry Button */}
              <button
                type="button"
                onClick={() => setChangelogOpen(true)}
                title={`更新日誌 (${LATEST_APP_VERSION})`}
                className="inline-flex h-9 items-center gap-1 rounded-xl border border-slate-200 bg-white px-2.5 text-xs font-bold text-sky-700 transition hover:bg-sky-50 dark:border-slate-700 dark:bg-slate-800 dark:text-sky-300 dark:hover:bg-slate-700"
              >
                <History className="h-4 w-4" />
                <span className="hidden sm:inline">{LATEST_APP_VERSION}</span>
              </button>

              {/* Theme Toggle */}
              <button
                type="button"
                onClick={toggleTheme}
                title={data.settings.theme === 'dark' ? '切換淺色模式' : '切換深色模式'}
                className="flex h-9 w-9 items-center justify-center rounded-xl border border-slate-200 bg-white text-slate-600 transition hover:bg-slate-100 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-300 dark:hover:bg-slate-700"
              >
                {data.settings.theme === 'dark' ? (
                  <Sun className="h-4 w-4 text-amber-400" />
                ) : (
                  <Moon className="h-4 w-4" />
                )}
              </button>

              {/* Settings */}
              <button
                type="button"
                onClick={() => setSettingsOpen(true)}
                title="偏好設定與備份"
                className="flex h-9 w-9 items-center justify-center rounded-xl border border-slate-200 bg-white text-slate-600 transition hover:bg-slate-100 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-300 dark:hover:bg-slate-700"
              >
                <Settings className="h-4 w-4" />
              </button>

              {/* Google Auth Button */}
              {isFirebaseReady &&
                !authLoading &&
                (user ? (
                  <div className="flex items-center gap-1.5 rounded-xl border border-slate-200 bg-white py-1 pr-1.5 pl-2 dark:border-slate-700 dark:bg-slate-800">
                    {user.photoURL ? (
                      <img
                        src={user.photoURL}
                        alt={user.displayName ?? '使用者'}
                        className="h-6 w-6 rounded-full object-cover"
                        referrerPolicy="no-referrer"
                      />
                    ) : (
                      <div className="flex h-6 w-6 items-center justify-center rounded-full bg-gradient-to-br from-sky-600 to-teal-500 text-xs font-bold text-white">
                        {(user.displayName ?? user.email ?? 'U').slice(0, 1).toUpperCase()}
                      </div>
                    )}
                    <span className="hidden max-w-24 truncate text-xs font-medium text-slate-700 md:inline dark:text-slate-200">
                      {user.displayName ?? '已登入'}
                    </span>
                    <button
                      type="button"
                      onClick={logout}
                      title="登出 Google 帳號"
                      className="rounded-lg p-1 text-slate-400 transition hover:bg-slate-100 hover:text-slate-700 dark:hover:bg-slate-700 dark:hover:text-slate-200"
                    >
                      <LogOut className="h-3.5 w-3.5" />
                    </button>
                  </div>
                ) : (
                  <button
                    type="button"
                    disabled={signingIn}
                    onClick={loginWithGoogle}
                    className="inline-flex h-9 items-center gap-1.5 rounded-xl bg-sky-600 px-3 text-xs font-semibold text-white shadow-sm shadow-sky-600/20 transition hover:bg-sky-700 disabled:opacity-70 sm:text-sm"
                  >
                    {signingIn ? (
                      <RefreshCw className="h-4 w-4 animate-spin" />
                    ) : (
                      <LogIn className="h-4 w-4" />
                    )}
                    <span className="hidden sm:inline">{signingIn ? '登入中...' : 'Google 登入'}</span>
                    <span className="sm:hidden">{signingIn ? '登入中' : '登入'}</span>
                  </button>
                ))}
            </div>
          </div>
        </header>
      )}

      {/* Main Content */}
      <main
        className={
          isImmersiveMode
            ? 'h-[100dvh] w-full overflow-hidden'
            : 'mx-auto max-w-7xl px-4 pt-5 pb-24 sm:px-6 lg:pb-12'
        }
      >
        {children}
      </main>

      {/* Mobile / Tablet 4-Tab Bottom Navigation */}
      {!isImmersiveMode && (
        <nav className="fixed right-0 bottom-0 left-0 z-30 border-t border-slate-200/80 bg-white/95 px-2 pt-1.5 pb-[max(0.5rem,env(safe-area-inset-bottom))] backdrop-blur-md lg:hidden dark:border-slate-800 dark:bg-[#0F1C30]/95">
          <div className="mx-auto grid max-w-md grid-cols-4 gap-1.5">
            {NAV_ITEMS.map((item) => {
              const Icon = item.icon;
              const isActive = activeTab === item.id;
              return (
                <button
                  key={item.id}
                  type="button"
                  onClick={() => handleNavClick(item.id)}
                  className={`relative flex flex-col items-center justify-center gap-0.5 rounded-xl py-1.5 text-[11px] font-semibold transition ${
                    isActive
                      ? 'bg-sky-50 text-sky-600 dark:bg-sky-950/70 dark:text-sky-300'
                      : 'text-slate-500 hover:text-slate-900 dark:text-slate-400 dark:hover:text-slate-100'
                  }`}
                >
                  <div className="relative">
                    <Icon className="h-5 w-5" />
                    {item.id === 'mistakes' && mistakeCount > 0 && (
                      <span className="absolute -top-1.5 -right-2.5 flex h-4 min-w-4 items-center justify-center rounded-full bg-rose-500 px-1 text-[10px] font-bold text-white">
                        {mistakeCount > 99 ? '99+' : mistakeCount}
                      </span>
                    )}
                  </div>
                  <span>{item.shortLabel}</span>
                </button>
              );
            })}
          </div>
        </nav>
      )}

      <SettingsModal
        open={settingsOpen}
        onClose={() => setSettingsOpen(false)}
        onOpenChangelog={() => {
          setSettingsOpen(false);
          setChangelogOpen(true);
        }}
      />
      <ChangelogModal open={changelogOpen} onClose={() => setChangelogOpen(false)} />
      <ToastContainer />
    </div>
  );
};
