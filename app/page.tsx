'use client';

import React, { useState } from 'react';
import { useRouter } from 'next/navigation';
import { Sparkles, Calendar, Clock, ArrowRight, Zap, ShieldCheck, Timer, MapPin, Hourglass, Briefcase, Moon, Sun, Monitor, Vote, SlidersHorizontal, X } from 'lucide-react';
import { formatDateFriendly, formatTime12h, getLocalTimezone } from '@/lib/utils';
import { LocationType } from '@/lib/types';

const TIME_OPTIONS: string[] = Array.from({ length: 48 }, (_, i) => {
  const mins = i * 30;
  const h = Math.floor(mins / 60);
  const m = mins % 60;
  return `${String(h).padStart(2, '0')}:${String(m).padStart(2, '0')}`;
});

const END_TIME_OPTIONS: string[] = [...TIME_OPTIONS.slice(1), '24:00'];

export default function HomePage() {
  const router = useRouter();
  const [title, setTitle] = useState('');
  const [datePreset, setDatePreset] = useState<'weekend' | 'week' | 'custom'>('weekend');
  const [customDates, setCustomDates] = useState<string[]>([]);
  const [datePickerValue, setDatePickerValue] = useState('');
  const [timePreset, setTimePreset] = useState<'work' | 'evening' | 'day' | 'custom'>('work');
  const [customTimeStart, setCustomTimeStart] = useState('09:00');
  const [customTimeEnd, setCustomTimeEnd] = useState('17:00');
  const [durationPreset, setDurationPreset] = useState<'preset' | 'custom'>('preset');
  const [durationMinutes, setDurationMinutes] = useState<number>(60);
  const [customDurationValue, setCustomDurationValue] = useState<string>('2.5');
  const [customDurationUnit, setCustomDurationUnit] = useState<'hours' | 'minutes'>('hours');
  const [locationType, setLocationType] = useState<LocationType>('online');
  const [locationDetail, setLocationDetail] = useState('');
  const [deadlinePreset, setDeadlinePreset] = useState<'none' | '24h' | '48h' | 'custom'>('none');
  const [customDeadline, setCustomDeadline] = useState('');
  const [isSubmitting, setIsSubmitting] = useState(false);

  const todayIso = new Date().toISOString().split('T')[0];

  const handleAddCustomDate = (dateStr: string) => {
    if (!dateStr) return;
    setCustomDates((prev) => {
      if (prev.includes(dateStr) || prev.length >= 14) return prev;
      return [...prev, dateStr].sort();
    });
    setDatePickerValue('');
  };

  const handleRemoveCustomDate = (dateStr: string) => {
    setCustomDates((prev) => prev.filter((d) => d !== dateStr));
  };

  // Helper to compute date arrays based on preset
  const getSelectedDates = (): string[] => {
    const dates: string[] = [];
    const today = new Date();

    if (datePreset === 'weekend') {
      // Next Friday, Saturday, Sunday
      const dayOfWeek = today.getDay();
      const daysUntilFri = (5 - dayOfWeek + 7) % 7;
      const fri = new Date(today);
      fri.setDate(today.getDate() + (daysUntilFri === 0 ? 7 : daysUntilFri));

      for (let i = 0; i < 3; i++) {
        const d = new Date(fri);
        d.setDate(fri.getDate() + i);
        dates.push(d.toISOString().split('T')[0]);
      }
    } else if (datePreset === 'week') {
      // Next 7 days
      for (let i = 1; i <= 7; i++) {
        const d = new Date(today);
        d.setDate(today.getDate() + i);
        dates.push(d.toISOString().split('T')[0]);
      }
    } else {
      if (customDates.length > 0) return customDates;
      // Fallback 3 days
      for (let i = 1; i <= 3; i++) {
        const d = new Date(today);
        d.setDate(today.getDate() + i);
        dates.push(d.toISOString().split('T')[0]);
      }
    }
    return dates;
  };

  const getTimeWindow = () => {
    if (timePreset === 'evening') return { start: '17:00', end: '22:00' };
    if (timePreset === 'day') return { start: '08:00', end: '20:00' };
    if (timePreset === 'custom') return { start: customTimeStart, end: customTimeEnd };
    return { start: '09:00', end: '17:00' }; // work default
  };

  const getEffectiveDurationMinutes = (): number => {
    if (durationPreset !== 'custom') return durationMinutes;
    const numeric = parseFloat(customDurationValue);
    if (isNaN(numeric) || numeric <= 0) return 0;
    const mins = customDurationUnit === 'hours' ? Math.round(numeric * 60) : Math.round(numeric);
    return mins;
  };

  const getRespondByIso = (): string | undefined => {
    if (deadlinePreset === '24h') {
      return new Date(Date.now() + 24 * 60 * 60 * 1000).toISOString();
    }
    if (deadlinePreset === '48h') {
      return new Date(Date.now() + 48 * 60 * 60 * 1000).toISOString();
    }
    if (deadlinePreset === 'custom' && customDeadline) {
      const parsed = new Date(customDeadline);
      if (!isNaN(parsed.getTime())) return parsed.toISOString();
    }
    return undefined;
  };

  const handleCreate = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!title.trim() || isSubmitting) return;

    if (datePreset === 'custom' && customDates.length === 0) {
      alert('Please pick at least one date for your custom schedule.');
      return;
    }

    const timeWindow = getTimeWindow();
    if (timePreset === 'custom' && timeWindow.end <= timeWindow.start) {
      alert('End time must be after start time.');
      return;
    }

    const effectiveDuration = getEffectiveDurationMinutes();
    if (effectiveDuration < 15 || effectiveDuration > 720) {
      alert('Please enter a custom duration between 15 minutes and 12 hours.');
      return;
    }

    setIsSubmitting(true);
    try {
      const dates = getSelectedDates();
      const timezone = getLocalTimezone();
      const respondBy = getRespondByIso();

      const res = await fetch('/api/events', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          title: title.trim(),
          dates,
          timeStart: timeWindow.start,
          timeEnd: timeWindow.end,
          timeInterval: 30,
          durationMinutes: effectiveDuration,
          locationType,
          locationDetail: locationDetail.trim() || undefined,
          respondBy,
          timezone,
        }),
      });

      const data = await res.json();
      if (data.success && data.event) {
        router.push(`/event/${data.event.id}`);
      } else {
        setIsSubmitting(false);
        alert(data.error || 'Failed to create event');
      }
    } catch (err) {
      console.error(err);
      setIsSubmitting(false);
      alert('An error occurred');
    }
  };

  return (
    <div className="min-h-screen flex flex-col justify-between bg-gradient-to-b from-sky-50 via-slate-50 to-white">
      {/* Top Header */}
      <header className="px-4 sm:px-6 py-4 sm:py-5 max-w-6xl mx-auto w-full flex flex-wrap items-center justify-between gap-3">
        <div className="flex items-center gap-2 flex-shrink-0">
          <div className="w-10 h-10 rounded-2xl bg-sky-600 text-white font-black text-xl flex items-center justify-center shadow-lg shadow-sky-600/30 flex-shrink-0">
            🎡
          </div>
          <span className="text-2xl font-black tracking-tight text-slate-900 whitespace-nowrap">
            When2<span className="text-sky-600">Spin</span>
          </span>
        </div>

        <div className="inline-flex items-center gap-1.5 bg-sky-100/80 text-sky-800 text-xs font-bold px-3 py-1.5 rounded-full whitespace-nowrap flex-shrink-0">
          <Zap className="w-3.5 h-3.5 text-sky-600 flex-shrink-0" aria-hidden="true" /> Zero Friction • No Login
        </div>
      </header>

      {/* Main Content Card */}
      <main className="max-w-xl mx-auto px-4 py-8 w-full">
        <div className="bg-white rounded-3xl shadow-xl border border-slate-100 p-6 sm:p-8 relative overflow-hidden">
          <div className="absolute -top-24 -right-24 w-48 h-48 bg-sky-200/50 rounded-full blur-2xl pointer-events-none" />

          {/* Tagline */}
          <div className="text-center mb-8">
            <span className="inline-block text-xs font-black uppercase tracking-wider text-sky-600 bg-sky-50 px-3 py-1 rounded-full mb-3">
              Hyper-Accessible Group Scheduler
            </span>
            <h1 className="text-3xl sm:text-4xl font-black text-slate-900 tracking-tight leading-tight">
              Find the perfect time. <br />
              <span className="text-sky-600">Spin to break ties!</span>
            </h1>
            <p className="text-sm text-slate-500 mt-2 max-w-md mx-auto">
              No sign-up, no password, no hassle. Type an event title and get a shareable link in seconds.
            </p>
          </div>

          {/* Instant Creation Form */}
          <form onSubmit={handleCreate} className="space-y-6">
            {/* Title Input */}
            <div>
              <label htmlFor="event-title" className="block text-sm font-extrabold text-slate-800 mb-2">
                1. What are you planning?
              </label>
              <input
                id="event-title"
                type="text"
                required
                value={title}
                onChange={(e) => setTitle(e.target.value)}
                placeholder="e.g. Team Sync, Game Night"
                className="w-full px-3.5 sm:px-4 py-3.5 rounded-2xl border-2 border-slate-200 focus:outline-none focus:border-sky-500 focus:ring-4 focus:ring-sky-500/10 focus-visible:ring-2 focus-visible:ring-sky-600 text-base font-medium transition-all tap-target-large"
              />
            </div>

            {/* Date Preset Selector */}
            <div>
              <div id="date-preset-label" className="block text-sm font-extrabold text-slate-800 mb-2 flex items-center gap-1.5">
                <Calendar className="w-4 h-4 text-sky-600" aria-hidden="true" /> 2. Choose Dates
              </div>
              <div role="group" aria-labelledby="date-preset-label" className="grid grid-cols-1 sm:grid-cols-3 gap-2">
                <button
                  type="button"
                  aria-pressed={datePreset === 'weekend'}
                  onClick={() => setDatePreset('weekend')}
                  className={`p-3.5 rounded-2xl border-2 text-left transition-all tap-target-large ${
                    datePreset === 'weekend'
                      ? 'border-sky-500 bg-sky-50/50 text-sky-900 font-bold shadow-xs'
                      : 'border-slate-200 hover:border-slate-300 text-slate-700 font-medium'
                  }`}
                >
                  <div className="text-xs text-sky-600 font-bold uppercase">Popular</div>
                  <div className="text-sm">This Weekend</div>
                </button>

                <button
                  type="button"
                  aria-pressed={datePreset === 'week'}
                  onClick={() => setDatePreset('week')}
                  className={`p-3.5 rounded-2xl border-2 text-left transition-all tap-target-large ${
                    datePreset === 'week'
                      ? 'border-sky-500 bg-sky-50/50 text-sky-900 font-bold shadow-xs'
                      : 'border-slate-200 hover:border-slate-300 text-slate-700 font-medium'
                  }`}
                >
                  <div className="text-xs text-slate-600 font-bold uppercase">Next 7 Days</div>
                  <div className="text-sm">Upcoming Week</div>
                </button>

                <button
                  type="button"
                  aria-pressed={datePreset === 'custom'}
                  onClick={() => setDatePreset('custom')}
                  className={`p-3.5 rounded-2xl border-2 text-left transition-all tap-target-large ${
                    datePreset === 'custom'
                      ? 'border-sky-500 bg-sky-50/50 text-sky-900 font-bold shadow-xs'
                      : 'border-slate-200 hover:border-slate-300 text-slate-700 font-medium'
                  }`}
                >
                  <div className="text-xs text-slate-600 font-bold uppercase">Pick Days</div>
                  <div className="text-sm">Custom</div>
                </button>
              </div>

              {datePreset === 'custom' && (
                <div className="mt-2.5 p-3.5 rounded-2xl bg-slate-50 border border-slate-200 space-y-2.5">
                  <div className="flex flex-col sm:flex-row sm:items-center gap-2">
                    <label htmlFor="custom-date-picker" className="text-xs font-bold text-slate-700 flex-shrink-0">
                      Add a date:
                    </label>
                    <input
                      id="custom-date-picker"
                      type="date"
                      min={todayIso}
                      value={datePickerValue}
                      onChange={(e) => {
                        setDatePickerValue(e.target.value);
                        handleAddCustomDate(e.target.value);
                      }}
                      className="flex-1 px-3 py-2 rounded-xl border-2 border-slate-200 bg-white focus:border-sky-500 focus:outline-none focus-visible:ring-2 focus-visible:ring-sky-600 text-sm font-medium tap-target-large"
                    />
                  </div>
                  {customDates.length > 0 ? (
                    <div className="flex flex-wrap gap-1.5">
                      {customDates.map((d) => (
                        <span
                          key={d}
                          className="inline-flex items-center gap-1.5 bg-white border border-sky-200 text-sky-900 text-xs font-bold px-2.5 py-1.5 rounded-full"
                        >
                          {formatDateFriendly(d)}
                          <button
                            type="button"
                            onClick={() => handleRemoveCustomDate(d)}
                            aria-label={`Remove ${formatDateFriendly(d)}`}
                            className="text-slate-500 hover:text-rose-600 rounded-full p-0.5 cursor-pointer"
                          >
                            <X className="w-3.5 h-3.5" aria-hidden="true" />
                          </button>
                        </span>
                      ))}
                    </div>
                  ) : (
                    <p className="text-xs text-slate-600">
                      Tap the date picker above to add one or more dates (up to 14).
                    </p>
                  )}
                </div>
              )}
            </div>

            {/* Time Window Selector */}
            <div>
              <div id="time-window-label" className="block text-sm font-extrabold text-slate-800 mb-2 flex items-center gap-1.5">
                <Clock className="w-4 h-4 text-sky-600" aria-hidden="true" /> 3. Time Window
              </div>
              <div role="group" aria-labelledby="time-window-label" className="grid grid-cols-2 sm:grid-cols-4 gap-2">
                <button
                  type="button"
                  aria-pressed={timePreset === 'work'}
                  onClick={() => setTimePreset('work')}
                  className={`p-3 rounded-xl border-2 text-center text-xs transition-all tap-target-large ${
                    timePreset === 'work'
                      ? 'border-sky-500 bg-sky-50/50 text-sky-900 font-bold'
                      : 'border-slate-200 hover:border-slate-300 text-slate-700 font-medium'
                  }`}
                >
                  <div className="inline-flex items-center justify-center gap-1.5">
                    <Briefcase className="w-3.5 h-3.5 flex-shrink-0" aria-hidden="true" />
                    <span>Work</span>
                  </div>
                  <div className="text-xs text-slate-600 mt-0.5">9 AM - 5 PM</div>
                </button>

                <button
                  type="button"
                  aria-pressed={timePreset === 'evening'}
                  onClick={() => setTimePreset('evening')}
                  className={`p-3 rounded-xl border-2 text-center text-xs transition-all tap-target-large ${
                    timePreset === 'evening'
                      ? 'border-sky-500 bg-sky-50/50 text-sky-900 font-bold'
                      : 'border-slate-200 hover:border-slate-300 text-slate-700 font-medium'
                  }`}
                >
                  <div className="inline-flex items-center justify-center gap-1.5">
                    <Moon className="w-3.5 h-3.5 flex-shrink-0" aria-hidden="true" />
                    <span>Evening</span>
                  </div>
                  <div className="text-xs text-slate-600 mt-0.5">5 PM - 10 PM</div>
                </button>

                <button
                  type="button"
                  aria-pressed={timePreset === 'day'}
                  onClick={() => setTimePreset('day')}
                  className={`p-3 rounded-xl border-2 text-center text-xs transition-all tap-target-large ${
                    timePreset === 'day'
                      ? 'border-sky-500 bg-sky-50/50 text-sky-900 font-bold'
                      : 'border-slate-200 hover:border-slate-300 text-slate-700 font-medium'
                  }`}
                >
                  <div className="inline-flex items-center justify-center gap-1.5">
                    <Sun className="w-3.5 h-3.5 flex-shrink-0" aria-hidden="true" />
                    <span>All Day</span>
                  </div>
                  <div className="text-xs text-slate-600 mt-0.5">8 AM - 8 PM</div>
                </button>

                <button
                  type="button"
                  aria-pressed={timePreset === 'custom'}
                  onClick={() => setTimePreset('custom')}
                  className={`p-3 rounded-xl border-2 text-center text-xs transition-all tap-target-large ${
                    timePreset === 'custom'
                      ? 'border-sky-500 bg-sky-50/50 text-sky-900 font-bold'
                      : 'border-slate-200 hover:border-slate-300 text-slate-700 font-medium'
                  }`}
                >
                  <div className="inline-flex items-center justify-center gap-1.5">
                    <SlidersHorizontal className="w-3.5 h-3.5 flex-shrink-0" aria-hidden="true" />
                    <span>Custom</span>
                  </div>
                  <div className="text-xs text-slate-600 mt-0.5">Pick hours</div>
                </button>
              </div>

              {timePreset === 'custom' && (
                <div className="mt-2.5 p-3.5 rounded-2xl bg-slate-50 border border-slate-200 space-y-2">
                  <div className="grid grid-cols-2 gap-2.5">
                    <div>
                      <label htmlFor="custom-time-start" className="block text-xs font-bold text-slate-700 mb-1">
                        Start Time
                      </label>
                      <select
                        id="custom-time-start"
                        value={customTimeStart}
                        onChange={(e) => setCustomTimeStart(e.target.value)}
                        className="w-full px-3 py-2 rounded-xl border-2 border-slate-200 bg-white focus:border-sky-500 focus:outline-none focus-visible:ring-2 focus-visible:ring-sky-600 text-sm font-medium tap-target-large"
                      >
                        {TIME_OPTIONS.map((t) => (
                          <option key={t} value={t}>
                            {formatTime12h(t)}
                          </option>
                        ))}
                      </select>
                    </div>

                    <div>
                      <label htmlFor="custom-time-end" className="block text-xs font-bold text-slate-700 mb-1">
                        End Time
                      </label>
                      <select
                        id="custom-time-end"
                        value={customTimeEnd}
                        onChange={(e) => setCustomTimeEnd(e.target.value)}
                        className="w-full px-3 py-2 rounded-xl border-2 border-slate-200 bg-white focus:border-sky-500 focus:outline-none focus-visible:ring-2 focus-visible:ring-sky-600 text-sm font-medium tap-target-large"
                      >
                        {END_TIME_OPTIONS.map((t) => (
                          <option key={t} value={t}>
                            {t === '24:00' ? '12:00 AM (End)' : formatTime12h(t)}
                          </option>
                        ))}
                      </select>
                    </div>
                  </div>
                  {customTimeEnd <= customTimeStart && (
                    <p className="text-xs font-semibold text-rose-600">
                      End time must be later than start time.
                    </p>
                  )}
                </div>
              )}
            </div>

            {/* Meeting Duration Selector */}
            <div>
              <div id="meeting-duration-label" className="block text-sm font-extrabold text-slate-800 mb-2 flex items-center gap-1.5">
                <Timer className="w-4 h-4 text-sky-600" aria-hidden="true" /> 4. Meeting Duration
              </div>
              <div role="group" aria-labelledby="meeting-duration-label" className="grid grid-cols-3 sm:grid-cols-5 gap-2">
                {[
                  { mins: 30, label: '30 min' },
                  { mins: 60, label: '1 hour' },
                  { mins: 90, label: '1.5 hrs' },
                  { mins: 120, label: '2 hours' },
                ].map((opt) => (
                  <button
                    key={opt.mins}
                    type="button"
                    aria-pressed={durationPreset === 'preset' && durationMinutes === opt.mins}
                    onClick={() => {
                      setDurationPreset('preset');
                      setDurationMinutes(opt.mins);
                    }}
                    className={`py-2.5 px-2 rounded-xl border-2 text-center text-xs transition-all tap-target-large ${
                      durationPreset === 'preset' && durationMinutes === opt.mins
                        ? 'border-sky-500 bg-sky-50/50 text-sky-900 font-bold'
                        : 'border-slate-200 text-slate-700 font-medium hover:border-slate-300'
                    }`}
                  >
                    {opt.label}
                  </button>
                ))}
                <button
                  type="button"
                  aria-pressed={durationPreset === 'custom'}
                  onClick={() => setDurationPreset('custom')}
                  className={`py-2.5 px-2 rounded-xl border-2 text-center text-xs transition-all tap-target-large ${
                    durationPreset === 'custom'
                      ? 'border-sky-500 bg-sky-50/50 text-sky-900 font-bold'
                      : 'border-slate-200 text-slate-700 font-medium hover:border-slate-300'
                  }`}
                >
                  Custom
                </button>
              </div>

              {durationPreset === 'custom' && (
                <div className="mt-2.5 p-3.5 rounded-2xl bg-slate-50 border border-slate-200 flex flex-wrap items-center gap-2.5">
                  <label htmlFor="custom-duration-input" className="text-xs font-bold text-slate-700">
                    Duration:
                  </label>
                  <input
                    id="custom-duration-input"
                    type="number"
                    min={customDurationUnit === 'hours' ? 0.5 : 15}
                    max={customDurationUnit === 'hours' ? 12 : 720}
                    step={customDurationUnit === 'hours' ? 0.5 : 15}
                    value={customDurationValue}
                    onChange={(e) => setCustomDurationValue(e.target.value)}
                    className="w-24 px-3 py-2 rounded-xl border-2 border-slate-200 bg-white focus:border-sky-500 focus:outline-none focus-visible:ring-2 focus-visible:ring-sky-600 text-sm font-semibold tap-target-large"
                  />
                  <div role="group" aria-label="Duration unit" className="flex items-center bg-slate-200 p-1 rounded-xl text-xs font-bold">
                    <button
                      type="button"
                      aria-pressed={customDurationUnit === 'minutes'}
                      onClick={() => {
                        setCustomDurationUnit('minutes');
                        setCustomDurationValue('45');
                      }}
                      className={`px-3 py-1.5 rounded-lg transition-all ${
                        customDurationUnit === 'minutes'
                          ? 'bg-white text-sky-700 shadow-sm'
                          : 'text-slate-600 hover:text-slate-900'
                      }`}
                    >
                      min
                    </button>
                    <button
                      type="button"
                      aria-pressed={customDurationUnit === 'hours'}
                      onClick={() => {
                        setCustomDurationUnit('hours');
                        setCustomDurationValue('2.5');
                      }}
                      className={`px-3 py-1.5 rounded-lg transition-all ${
                        customDurationUnit === 'hours'
                          ? 'bg-white text-sky-700 shadow-sm'
                          : 'text-slate-600 hover:text-slate-900'
                      }`}
                    >
                      hrs
                    </button>
                  </div>
                </div>
              )}
            </div>

            {/* Format / Location */}
            <div>
              <div id="format-location-label" className="block text-sm font-extrabold text-slate-800 mb-2 flex items-center gap-1.5">
                <MapPin className="w-4 h-4 text-sky-600" aria-hidden="true" /> 5. Format / Location
              </div>
              <div role="group" aria-labelledby="format-location-label" className="grid grid-cols-3 gap-2">
                {[
                  { id: 'online', label: 'Online', Icon: Monitor },
                  { id: 'in-person', label: 'In-Person', Icon: MapPin },
                  { id: 'vote', label: 'Vote', Icon: Vote },
                ].map((f) => (
                  <button
                    key={f.id}
                    type="button"
                    aria-pressed={locationType === f.id}
                    onClick={() => setLocationType(f.id as LocationType)}
                    className={`py-2.5 px-3 rounded-xl border-2 text-xs sm:text-sm transition-all tap-target-large inline-flex items-center justify-center gap-1.5 ${
                      locationType === f.id
                        ? 'border-sky-500 bg-sky-50/50 text-sky-900 font-bold'
                        : 'border-slate-200 text-slate-700 font-medium hover:border-slate-300'
                    }`}
                  >
                    <f.Icon className="w-4 h-4 flex-shrink-0" aria-hidden="true" />
                    <span>{f.label}</span>
                  </button>
                ))}
              </div>
              {locationType !== 'vote' && (
                <input
                  id="location-detail"
                  aria-label={
                    locationType === 'online'
                      ? 'Online meeting platform or link (optional)'
                      : 'In-person room or location details (optional)'
                  }
                  type="text"
                  value={locationDetail}
                  onChange={(e) => setLocationDetail(e.target.value)}
                  placeholder={
                    locationType === 'online'
                      ? 'e.g. Google Meet / Zoom (optional)'
                      : 'e.g. Room 302 / Campus Café (optional)'
                  }
                  className="mt-2.5 w-full px-3.5 py-2.5 rounded-xl border-2 border-slate-200 focus:border-sky-500 focus:outline-none focus-visible:ring-2 focus-visible:ring-sky-600 text-sm font-medium tap-target-large"
                />
              )}
            </div>

            {/* Response Cutoff */}
            <div>
              <div id="response-cutoff-label" className="block text-sm font-extrabold text-slate-800 mb-2 flex items-center gap-1.5">
                <Hourglass className="w-4 h-4 text-sky-600" aria-hidden="true" /> 6. Response Cutoff
              </div>
              <div role="group" aria-labelledby="response-cutoff-label" className="grid grid-cols-4 gap-2">
                {[
                  { id: 'none', label: 'None' },
                  { id: '24h', label: '24h' },
                  { id: '48h', label: '48h' },
                  { id: 'custom', label: 'Custom' },
                ].map((d) => (
                  <button
                    key={d.id}
                    type="button"
                    aria-pressed={deadlinePreset === d.id}
                    onClick={() => setDeadlinePreset(d.id as any)}
                    className={`py-2.5 px-2 rounded-xl border-2 text-center text-xs sm:text-sm transition-all tap-target-large ${
                      deadlinePreset === d.id
                        ? 'border-sky-500 bg-sky-50/50 text-sky-900 font-bold'
                        : 'border-slate-200 text-slate-700 font-medium hover:border-slate-300'
                    }`}
                  >
                    {d.label}
                  </button>
                ))}
              </div>
              {deadlinePreset === 'custom' && (
                <input
                  id="custom-deadline"
                  aria-label="Custom response cutoff date and time"
                  type="datetime-local"
                  value={customDeadline}
                  onChange={(e) => setCustomDeadline(e.target.value)}
                  className="mt-2.5 w-full px-3.5 py-2.5 rounded-xl border-2 border-slate-200 focus:border-sky-500 focus:outline-none focus-visible:ring-2 focus-visible:ring-sky-600 text-sm font-medium tap-target-large"
                />
              )}
            </div>

            {/* Instant Submit Button */}
            <button
              type="submit"
              disabled={isSubmitting}
              className="w-full bg-gradient-to-r from-sky-500 to-blue-600 hover:from-sky-600 hover:to-blue-700 text-white font-black py-4 px-6 rounded-2xl shadow-lg shadow-sky-500/25 transition-all text-lg flex items-center justify-center gap-2 disabled:opacity-50 tap-target-large cursor-pointer"
            >
              {isSubmitting ? (
                'Creating Event...'
              ) : (
                <>
                  Create Event & Share <ArrowRight className="w-5 h-5" aria-hidden="true" />
                </>
              )}
            </button>
          </form>
        </div>

        {/* Feature Highlights */}
        <div className="grid grid-cols-3 gap-4 mt-8 text-center">
          <div className="p-3">
            <div className="w-8 h-8 rounded-full bg-emerald-100 text-emerald-600 flex items-center justify-center mx-auto mb-2">
              <Zap className="w-4 h-4" aria-hidden="true" />
            </div>
            <div className="text-xs font-bold text-slate-800">Zero Signup</div>
            <div className="text-xs text-slate-600">Instant start</div>
          </div>

          <div className="p-3">
            <div className="w-8 h-8 rounded-full bg-sky-100 text-sky-600 flex items-center justify-center mx-auto mb-2">
              <Sparkles className="w-4 h-4" aria-hidden="true" />
            </div>
            <div className="text-xs font-bold text-slate-800">Spin Tie-Breaker</div>
            <div className="text-xs text-slate-600">Instant decisions</div>
          </div>

          <div className="p-3">
            <div className="w-8 h-8 rounded-full bg-purple-100 text-purple-600 flex items-center justify-center mx-auto mb-2">
              <ShieldCheck className="w-4 h-4" aria-hidden="true" />
            </div>
            <div className="text-xs font-bold text-slate-800">Ephemeral Storage</div>
            <div className="text-xs text-slate-600">Auto-cleans in 14d</div>
          </div>
        </div>
      </main>

      {/* Footer */}
      <footer className="text-center py-6 px-4 text-xs text-slate-600">
        When2Spin • Ultra-lightweight & Grandma-Friendly Scheduling App
      </footer>
    </div>
  );
}
