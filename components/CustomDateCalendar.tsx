'use client';

import React, { useMemo, useState } from 'react';
import { ChevronLeft, ChevronRight, Pencil } from 'lucide-react';

interface CustomDateCalendarProps {
  selectedDates: string[];
  onChange: (dates: string[]) => void;
  isOpen: boolean;
  onOpenChange: (open: boolean) => void;
}

const WEEKDAYS = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'];
const DAY_MS = 24 * 60 * 60 * 1000;

function toLocalDateStr(date: Date): string {
  const y = date.getFullYear();
  const m = String(date.getMonth() + 1).padStart(2, '0');
  const d = String(date.getDate()).padStart(2, '0');
  return `${y}-${m}-${d}`;
}

function parseLocalDate(dateStr: string): Date {
  const [y, m, d] = dateStr.split('-').map(Number);
  return new Date(y, m - 1, d);
}

function getStartOfCurrentWeek(): Date {
  const now = new Date();
  const today = new Date(now.getFullYear(), now.getMonth(), now.getDate());
  today.setDate(today.getDate() - today.getDay()); // Sunday
  return today;
}

function addDaysLocal(base: Date, days: number): Date {
  return new Date(base.getFullYear(), base.getMonth(), base.getDate() + days);
}

function formatShortMonthDay(dateStr: string): string {
  return parseLocalDate(dateStr).toLocaleDateString('en-US', {
    month: 'short',
    day: 'numeric',
  });
}

function formatFullAccessibleDate(date: Date): string {
  return date.toLocaleDateString('en-US', {
    weekday: 'long',
    month: 'long',
    day: 'numeric',
    year: 'numeric',
  });
}

function formatRangeSummary(sortedDates: string[]): string {
  if (sortedDates.length === 0) return '';

  const ranges: { start: string; end: string }[] = [];
  let start = sortedDates[0];
  let prev = sortedDates[0];

  for (let i = 1; i < sortedDates.length; i++) {
    const curr = sortedDates[i];
    const prevDate = parseLocalDate(prev);
    const currDate = parseLocalDate(curr);
    const diffDays = Math.round((currDate.getTime() - prevDate.getTime()) / DAY_MS);

    if (diffDays === 1) {
      prev = curr;
    } else {
      ranges.push({ start, end: prev });
      start = curr;
      prev = curr;
    }
  }
  ranges.push({ start, end: prev });

  return ranges
    .map(({ start: s, end: e }) =>
      s === e
        ? formatShortMonthDay(s)
        : `${formatShortMonthDay(s)} – ${formatShortMonthDay(e)}`
    )
    .join(', ');
}

function getMonthYearLabel(days: Date[]): string {
  if (days.length === 0) return '';
  const first = days[0];
  const last = days[days.length - 1];

  const sameYear = first.getFullYear() === last.getFullYear();
  const sameMonth = sameYear && first.getMonth() === last.getMonth();

  if (sameMonth) {
    return first.toLocaleDateString('en-US', { month: 'long', year: 'numeric' });
  }
  if (sameYear) {
    const startMonth = first.toLocaleDateString('en-US', { month: 'short' });
    const endMonthYear = last.toLocaleDateString('en-US', { month: 'short', year: 'numeric' });
    return `${startMonth} – ${endMonthYear}`;
  }
  const startLabel = first.toLocaleDateString('en-US', { month: 'short', year: 'numeric' });
  const endLabel = last.toLocaleDateString('en-US', { month: 'short', year: 'numeric' });
  return `${startLabel} – ${endLabel}`;
}

export function CustomDateCalendar({
  selectedDates,
  onChange,
  isOpen,
  onOpenChange,
}: CustomDateCalendarProps) {
  const [weekOffset, setWeekOffset] = useState(0);

  const today = useMemo(() => {
    const now = new Date();
    return new Date(now.getFullYear(), now.getMonth(), now.getDate());
  }, []);

  const todayStr = useMemo(() => toLocalDateStr(today), [today]);

  const currentWeekStart = useMemo(() => getStartOfCurrentWeek(), []);

  const visibleDays = useMemo(() => {
    const start = addDaysLocal(currentWeekStart, weekOffset * 7);
    return Array.from({ length: 21 }, (_, idx) => addDaysLocal(start, idx));
  }, [currentWeekStart, weekOffset]);

  const selectedSet = useMemo(() => new Set(selectedDates), [selectedDates]);
  const sortedSelected = useMemo(() => [...selectedDates].sort(), [selectedDates]);
  const monthYearLabel = useMemo(() => getMonthYearLabel(visibleDays), [visibleDays]);

  const toggleDate = (dateStr: string) => {
    if (selectedSet.has(dateStr)) {
      onChange(selectedDates.filter((d) => d !== dateStr));
    } else {
      onChange([...selectedDates, dateStr].sort());
    }
  };

  if (!isOpen && sortedSelected.length > 0) {
    return (
      <div className="mt-2.5 px-3.5 py-2.5 rounded-2xl bg-slate-50 border border-slate-200 flex items-center justify-between gap-3">
        <span className="text-sm font-bold text-slate-800 truncate">
          {formatRangeSummary(sortedSelected)}
        </span>
        <button
          type="button"
          onClick={() => onOpenChange(true)}
          className="inline-flex items-center gap-1.5 text-xs font-bold text-sky-700 hover:text-sky-800 bg-white border border-slate-200 hover:border-sky-300 px-3 py-1.5 rounded-xl flex-shrink-0 transition-all cursor-pointer"
        >
          <Pencil className="w-3.5 h-3.5" aria-hidden="true" />
          Edit
        </button>
      </div>
    );
  }

  return (
    <div
      className="mt-2.5 p-3.5 sm:p-4 rounded-2xl bg-slate-50 border border-slate-200 space-y-3"
      role="region"
      aria-label="Custom date calendar"
    >
      {/* Navigation Header */}
      <div className="flex items-center justify-between gap-2">
        <button
          type="button"
          onClick={() => setWeekOffset((w) => Math.max(0, w - 1))}
          disabled={weekOffset === 0}
          aria-label="Previous week"
          className="w-9 h-9 rounded-xl border border-slate-200 bg-white hover:bg-slate-100 text-slate-700 flex items-center justify-center transition-all disabled:opacity-40 disabled:cursor-not-allowed cursor-pointer"
        >
          <ChevronLeft className="w-4 h-4" aria-hidden="true" />
        </button>

        <div className="text-sm font-extrabold text-slate-900 text-center" aria-live="polite">
          {monthYearLabel}
        </div>

        <button
          type="button"
          onClick={() => setWeekOffset((w) => w + 1)}
          aria-label="Next week"
          className="w-9 h-9 rounded-xl border border-slate-200 bg-white hover:bg-slate-100 text-slate-700 flex items-center justify-center transition-all cursor-pointer"
        >
          <ChevronRight className="w-4 h-4" aria-hidden="true" />
        </button>
      </div>

      {/* Weekday Labels */}
      <div className="grid grid-cols-7 gap-1 text-center" aria-hidden="true">
        {WEEKDAYS.map((day) => (
          <div key={day} className="text-xs font-bold text-slate-500 py-1">
            {day}
          </div>
        ))}
      </div>

      {/* 3-Week Grid */}
      <div className="grid grid-cols-7 gap-1" role="grid" aria-label={monthYearLabel}>
        {visibleDays.map((day) => {
          const dateStr = toLocalDateStr(day);
          const isPast = dateStr < todayStr;
          const isToday = dateStr === todayStr;
          const isSelected = selectedSet.has(dateStr);

          return (
            <button
              key={dateStr}
              type="button"
              disabled={isPast}
              aria-pressed={isSelected}
              aria-label={`${formatFullAccessibleDate(day)}${isToday ? ' (Today)' : ''}`}
              onClick={() => toggleDate(dateStr)}
              className={`min-h-[44px] w-full rounded-xl text-sm font-bold flex items-center justify-center transition-all focus:outline-none focus-visible:ring-2 focus-visible:ring-sky-600 focus-visible:ring-offset-1 ${
                isPast
                  ? 'text-slate-300 bg-transparent cursor-not-allowed'
                  : isSelected
                  ? 'bg-sky-600 text-white hover:bg-sky-700 shadow-xs cursor-pointer'
                  : isToday
                  ? 'bg-white border-2 border-sky-400 text-sky-900 hover:bg-sky-50 cursor-pointer'
                  : 'bg-white border border-slate-200 text-slate-800 hover:border-sky-300 hover:bg-sky-50/50 cursor-pointer'
              }`}
            >
              {day.getDate()}
            </button>
          );
        })}
      </div>

      {/* Action Buttons */}
      <div className="flex items-center justify-between gap-2 pt-2 border-t border-slate-200">
        <button
          type="button"
          onClick={() => onChange([])}
          disabled={selectedDates.length === 0}
          className="px-4 py-2 rounded-xl border border-slate-200 bg-white hover:bg-slate-100 text-slate-700 text-xs sm:text-sm font-bold transition-all disabled:opacity-40 disabled:cursor-not-allowed cursor-pointer"
        >
          Clear
        </button>

        <button
          type="button"
          onClick={() => onOpenChange(false)}
          disabled={selectedDates.length === 0}
          className="px-5 py-2 rounded-xl bg-sky-600 hover:bg-sky-700 text-white text-xs sm:text-sm font-bold shadow-xs transition-all disabled:opacity-40 disabled:cursor-not-allowed cursor-pointer"
        >
          Done ({selectedDates.length})
        </button>
      </div>
    </div>
  );
}
