import type { DailyActivity } from '../types';

export function formatLocalDate(date: Date = new Date()): string {
  const y = date.getFullYear();
  const m = String(date.getMonth() + 1).padStart(2, '0');
  const d = String(date.getDate()).padStart(2, '0');
  return `${y}-${m}-${d}`;
}

/**
 * Returns Monday-based ISO week info in the user's local timezone.
 * Week resets every Monday at 00:00 local time.
 */
export function getWeekInfo(date: Date = new Date()): {
  weekKey: string;
  startDate: string;
  endDate: string;
  displayRange: string;
} {
  const d = new Date(date.getFullYear(), date.getMonth(), date.getDate());
  const day = d.getDay(); // 0 = Sun, 1 = Mon, ...
  const diffToMonday = day === 0 ? -6 : 1 - day;

  const monday = new Date(d);
  monday.setDate(d.getDate() + diffToMonday);

  const sunday = new Date(monday);
  sunday.setDate(monday.getDate() + 6);

  // ISO week number calculation
  const thursday = new Date(monday);
  thursday.setDate(monday.getDate() + 3);
  const yearStart = new Date(thursday.getFullYear(), 0, 1);
  const weekNum = Math.ceil(((thursday.getTime() - yearStart.getTime()) / 86400000 + 1) / 7);

  const weekKey = `${thursday.getFullYear()}-W${String(weekNum).padStart(2, '0')}`;
  const startDate = formatLocalDate(monday);
  const endDate = formatLocalDate(sunday);
  const displayRange = `${monday.getMonth() + 1}/${monday.getDate()} – ${sunday.getMonth() + 1}/${sunday.getDate()}`;

  return { weekKey, startDate, endDate, displayRange };
}

export function calculateStreak(dailyActivity: Record<string, DailyActivity>): number {
  const today = new Date();
  let streak = 0;
  const cursor = new Date(today.getFullYear(), today.getMonth(), today.getDate());

  // Check if today has activity; if not, check from yesterday so active streak doesn't drop mid-day
  const todayKey = formatLocalDate(cursor);
  if (!dailyActivity[todayKey] || dailyActivity[todayKey].reviewedCount <= 0) {
    cursor.setDate(cursor.getDate() - 1);
  }

  while (true) {
    const key = formatLocalDate(cursor);
    const entry = dailyActivity[key];
    if (entry && entry.reviewedCount > 0) {
      streak += 1;
      cursor.setDate(cursor.getDate() - 1);
    } else {
      break;
    }
  }
  return streak;
}

export function getThisWeekReviewedCount(dailyActivity: Record<string, DailyActivity>): number {
  const { startDate, endDate } = getWeekInfo(new Date());
  let total = 0;
  for (const [dateKey, entry] of Object.entries(dailyActivity)) {
    if (dateKey >= startDate && dateKey <= endDate) {
      total += entry.reviewedCount;
    }
  }
  return total;
}

export function formatDuration(ms: number): string {
  const totalSeconds = Math.max(1, Math.round(ms / 1000));
  const mins = Math.floor(totalSeconds / 60);
  const secs = totalSeconds % 60;
  if (mins === 0) return `${secs} 秒`;
  return `${mins} 分 ${secs} 秒`;
}

export function formatRelativeTime(timestamp: number): string {
  const diff = Date.now() - timestamp;
  const mins = Math.floor(diff / 60000);
  if (mins < 1) return '剛剛';
  if (mins < 60) return `${mins} 分鐘前`;
  const hours = Math.floor(mins / 60);
  if (hours < 24) return `${hours} 小時前`;
  const days = Math.floor(hours / 24);
  if (days < 7) return `${days} 天前`;
  const d = new Date(timestamp);
  return `${d.getMonth() + 1}/${d.getDate()}`;
}
