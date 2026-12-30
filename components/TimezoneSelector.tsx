'use client';

import React from 'react';
import { Globe } from 'lucide-react';

interface Props {
  selectedTimezone: string;
  onChange: (tz: string) => void;
}

const COMMON_TIMEZONES = [
  'UTC',
  'America/New_York',
  'America/Chicago',
  'America/Denver',
  'America/Los_Angeles',
  'America/Sao_Paulo',
  'Europe/London',
  'Europe/Paris',
  'Europe/Berlin',
  'Asia/Dubai',
  'Asia/Kolkata',
  'Asia/Singapore',
  'Asia/Tokyo',
  'Asia/Shanghai',
  'Australia/Sydney',
];

export function TimezoneSelector({ selectedTimezone, onChange }: Props) {
  return (
    <div className="inline-flex items-center gap-1.5 sm:gap-2 bg-white/80 backdrop-blur border border-slate-200 shadow-sm rounded-xl px-2.5 sm:px-3 py-1.5 text-xs text-slate-700 min-w-0 max-w-full">
      <Globe className="w-4 h-4 text-sky-600 flex-shrink-0" aria-hidden="true" />
      <label htmlFor="timezone-select" className="font-medium text-slate-500 hidden sm:inline">
        Timezone:
      </label>
      <select
        id="timezone-select"
        aria-label="Select timezone"
        value={selectedTimezone}
        onChange={(e) => onChange(e.target.value)}
        className="bg-transparent text-slate-900 font-semibold cursor-pointer focus:outline-none focus-visible:ring-2 focus-visible:ring-sky-600 focus-visible:ring-offset-1 rounded pr-1 min-w-0 max-w-[130px] sm:max-w-none truncate"
      >
        {!COMMON_TIMEZONES.includes(selectedTimezone) && (
          <option value={selectedTimezone}>{selectedTimezone}</option>
        )}
        {COMMON_TIMEZONES.map((tz) => (
          <option key={tz} value={tz}>
            {tz.replace('_', ' ')}
          </option>
        ))}
      </select>
    </div>
  );
}
