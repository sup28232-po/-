import React, { useMemo, useState } from 'react';
import { CalendarDays, Flame } from 'lucide-react';
import type { DailyActivity } from '../../types';
import { calculateStreak, formatLocalDate } from '../../utils/date';

interface ActivityHeatmapProps {
  dailyActivity: Record<string, DailyActivity>;
  weeks?: number;
}

function getLevelClass(count: number): string {
  if (count <= 0) return 'bg-slate-100 dark:bg-slate-800/80';
  if (count < 10) return 'bg-sky-200 dark:bg-sky-900/70';
  if (count < 25) return 'bg-sky-400 dark:bg-sky-700';
  if (count < 50) return 'bg-teal-500 dark:bg-teal-600';
  return 'bg-teal-600 ring-1 ring-teal-300/60 dark:bg-teal-400 dark:ring-teal-200/40';
}

export const ActivityHeatmap: React.FC<ActivityHeatmapProps> = ({
  dailyActivity,
  weeks = 16,
}) => {
  const [selectedDay, setSelectedDay] = useState<{ date: string; count: number } | null>(null);

  const { columns, totalActiveDays, totalReviews, streak } = useMemo(() => {
    const today = new Date();
    const end = new Date(today.getFullYear(), today.getMonth(), today.getDate());
    const dayOfWeek = end.getDay(); // 0=Sun..6=Sat
    const totalDays = weeks * 7;
    const start = new Date(end);
    start.setDate(end.getDate() - (totalDays - 1) - (6 - dayOfWeek));

    const cols: Array<Array<{ date: string; count: number; isFuture: boolean }>> = [];
    let activeDays = 0;
    let reviewsSum = 0;

    const cursor = new Date(start);
    for (let w = 0; w < weeks; w += 1) {
      const col: Array<{ date: string; count: number; isFuture: boolean }> = [];
      for (let d = 0; d < 7; d += 1) {
        const key = formatLocalDate(cursor);
        const isFuture = cursor.getTime() > end.getTime();
        const count = !isFuture ? dailyActivity[key]?.reviewedCount ?? 0 : 0;
        if (count > 0) {
          activeDays += 1;
          reviewsSum += count;
        }
        col.push({ date: key, count, isFuture });
        cursor.setDate(cursor.getDate() + 1);
      }
      cols.push(col);
    }

    return {
      columns: cols,
      totalActiveDays: activeDays,
      totalReviews: reviewsSum,
      streak: calculateStreak(dailyActivity),
    };
  }, [dailyActivity, weeks]);

  return (
    <div className="rounded-2xl border border-slate-200/90 bg-white p-4 shadow-xs sm:p-5 dark:border-slate-800 dark:bg-[#111E33]">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="flex items-center gap-2">
          <CalendarDays className="h-4 w-4 text-sky-500" />
          <h2 className="text-sm font-extrabold text-slate-900 dark:text-white">
            每日學習打卡熱圖（近 {weeks} 週）
          </h2>
        </div>

        <div className="flex flex-wrap items-center gap-3 text-xs">
          <span className="inline-flex items-center gap-1 font-bold text-teal-600 dark:text-teal-400">
            <Flame className="h-3.5 w-3.5" />
            連續 {streak} 天
          </span>
          <span className="text-slate-500 dark:text-slate-400">
            累計打卡 <strong className="text-slate-800 dark:text-slate-100">{totalActiveDays}</strong> 天 ·{' '}
            <strong className="text-slate-800 dark:text-slate-100">{totalReviews}</strong> 題
          </span>
        </div>
      </div>

      {/* Heatmap Grid */}
      <div className="mt-3.5 overflow-x-auto pb-1">
        <div className="inline-flex items-start gap-1.5">
          {/* Weekday labels */}
          <div className="grid grid-rows-7 gap-1 pt-0.5 pr-1 text-[10px] font-medium text-slate-400">
            <span>日</span>
            <span className="opacity-0">一</span>
            <span>二</span>
            <span className="opacity-0">三</span>
            <span>四</span>
            <span className="opacity-0">五</span>
            <span>六</span>
          </div>

          <div className="flex gap-1">
            {columns.map((col, colIdx) => (
              <div key={colIdx} className="grid grid-rows-7 gap-1">
                {col.map((cell) => (
                  <button
                    key={cell.date}
                    type="button"
                    disabled={cell.isFuture}
                    onMouseEnter={() => setSelectedDay({ date: cell.date, count: cell.count })}
                    onClick={() => setSelectedDay({ date: cell.date, count: cell.count })}
                    title={`${cell.date}：複習 ${cell.count} 題`}
                    className={`h-3.5 w-3.5 rounded-[4px] transition sm:h-4 sm:w-4 ${
                      cell.isFuture
                        ? 'cursor-default bg-transparent'
                        : `${getLevelClass(cell.count)} hover:ring-2 hover:ring-sky-400`
                    }`}
                  />
                ))}
              </div>
            ))}
          </div>
        </div>
      </div>

      {/* Legend & Active Tooltip */}
      <div className="mt-2.5 flex flex-wrap items-center justify-between gap-2 text-[11px] text-slate-400">
        <span>
          {selectedDay
            ? `${selectedDay.date}：完成 ${selectedDay.count} 題複習／測驗`
            : '點擊或移至方格可檢視單日學習紀錄'}
        </span>
        <div className="flex items-center gap-1">
          <span>少</span>
          <span className="h-3 w-3 rounded-[3px] bg-slate-100 dark:bg-slate-800" />
          <span className="h-3 w-3 rounded-[3px] bg-sky-200 dark:bg-sky-900/70" />
          <span className="h-3 w-3 rounded-[3px] bg-sky-400 dark:bg-sky-700" />
          <span className="h-3 w-3 rounded-[3px] bg-teal-500 dark:bg-teal-600" />
          <span className="h-3 w-3 rounded-[3px] bg-teal-600 dark:bg-teal-400" />
          <span>多</span>
        </div>
      </div>
    </div>
  );
};
