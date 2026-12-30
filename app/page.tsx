'use client';

import React, { useRef, useState } from 'react';
import { useRouter } from 'next/navigation';
import {
  Sparkles,
  Calendar,
  Clock,
  ArrowRight,
  ArrowLeft,
  Zap,
  ShieldCheck,
  Timer,
  MapPin,
  Hourglass,
  Briefcase,
  Moon,
  Sun,
  Monitor,
  Vote,
  SlidersHorizontal,
  Check,
  PenLine,
  Disc3,
  Users,
} from 'lucide-react';
import { formatTime12h, getLocalTimezone } from '@/lib/utils';
import { LocationType } from '@/lib/types';
import { CustomDateCalendar } from '@/components/CustomDateCalendar';

const TIME_OPTIONS: string[] = Array.from({ length: 48 }, (_, i) => {
  const mins = i * 30;
  const h = Math.floor(mins / 60);
  const m = mins % 60;
  return `${String(h).padStart(2, '0')}:${String(m).padStart(2, '0')}`;
});

const END_TIME_OPTIONS: string[] = [...TIME_OPTIONS.slice(1), '24:00'];

export default function HomePage() {
  const router = useRouter();
  const titleInputRef = useRef<HTMLInputElement>(null);

  const [step, setStep] = useState<1 | 2>(1);
  const [title, setTitle] = useState('');
  const [datePreset, setDatePreset] = useState<'weekend' | 'week' | 'custom'>('weekend');
  const [customDates, setCustomDates] = useState<string[]>([]);
  const [isCustomCalendarOpen, setIsCustomCalendarOpen] = useState(true);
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
  const [expectedPreset, setExpectedPreset] = useState<'open' | '5' | '10' | 'custom'>('open');
  const [customExpected, setCustomExpected] = useState('');
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [inlineError, setInlineError] = useState<string | null>(null);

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

  const validateBasics = (): string | null => {
    if (!title.trim()) {
      titleInputRef.current?.focus();
      return 'Add a quick event title to get started.';
    }
    if (datePreset === 'custom' && customDates.length === 0) {
      return 'Pick at least one date on the calendar.';
    }
    const timeWindow = getTimeWindow();
    if (timePreset === 'custom' && timeWindow.end <= timeWindow.start) {
      return 'End time must be after start time.';
    }
    return null;
  };

  const handleGoToStep2 = () => {
    const error = validateBasics();
    if (error) {
      setInlineError(error);
      return;
    }
    setInlineError(null);
    setStep(2);
  };

  const submitEvent = async () => {
    if (isSubmitting) return;

    const basicsError = validateBasics();
    if (basicsError) {
      setInlineError(basicsError);
      setStep(1);
      return;
    }

    const effectiveDuration = getEffectiveDurationMinutes();
    if (effectiveDuration < 15 || effectiveDuration > 720) {
      setInlineError('Enter a custom duration between 15 minutes and 12 hours.');
      return;
    }

    let expectedParticipants: number | null = null;
    if (expectedPreset === '5') expectedParticipants = 5;
    else if (expectedPreset === '10') expectedParticipants = 10;
    else if (expectedPreset === 'custom') {
      const parsed = Number(customExpected);
      if (!Number.isInteger(parsed) || parsed < 2 || parsed > 500) {
        setInlineError('Expected people must be a whole number between 2 and 500.');
        return;
      }
      expectedParticipants = parsed;
    }

    setInlineError(null);
    setIsSubmitting(true);
    try {
      const dates = getSelectedDates();
      const timeWindow = getTimeWindow();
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
          expectedParticipants,
          timezone,
        }),
      });

      const data = await res.json();
      if (data.success && data.event) {
        router.push(`/event/${data.event.id}`);
      } else {
        setIsSubmitting(false);
        setInlineError(data.error || 'Failed to create event');
      }
    } catch (err) {
      console.error(err);
      setIsSubmitting(false);
      setInlineError('Something went wrong while creating your event. Please try again.');
    }
  };

  const handleFormSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (step === 1) {
      handleGoToStep2();
      return;
    }
    await submitEvent();
  };

  const optionBase =
    'rounded-xl border-2 transition-all tap-target-large focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-sky-600 focus-visible:ring-offset-2';
  const optionActive =
    'border-sky-600 bg-sky-100 text-sky-950 font-semibold shadow-xs';
  const optionInactive =
    'border-slate-200 bg-white hover:border-slate-300 text-slate-700 font-medium';

  return (
    <div className="min-h-screen flex flex-col justify-between bg-gradient-to-b from-sky-50 via-slate-50 to-white">
      {/* Top Header */}
      <header className="px-4 sm:px-6 py-3 sm:py-4 max-w-6xl mx-auto w-full flex items-center justify-between">
        <div className="flex items-center gap-2 flex-shrink-0">
          <div className="w-9 h-9 rounded-2xl bg-sky-600 text-white font-black text-lg flex items-center justify-center shadow-lg shadow-sky-600/30 flex-shrink-0">
            🎡
          </div>
          <span className="text-xl sm:text-2xl font-black tracking-tight text-slate-900 whitespace-nowrap">
            When2<span className="text-sky-600">Spin</span>
          </span>
        </div>
      </header>

      {/* Main Content Card */}
      <main className="max-w-xl mx-auto px-4 py-2 sm:py-4 w-full">
        <div className="bg-white rounded-3xl shadow-xl border border-slate-100 p-5 sm:p-7 relative overflow-hidden">
          <div className="absolute -top-24 -right-24 w-48 h-48 bg-sky-200/40 rounded-full blur-2xl pointer-events-none" />

          {/* Tagline */}
          <div className="text-center mb-5 relative">
            <h1 className="text-2xl sm:text-3xl font-black text-slate-900 tracking-tight leading-tight">
              Find the perfect time. <br />
              <span className="text-sky-600">Spin to break ties!</span>
            </h1>
            <p className="text-sm text-slate-600 mt-1.5 max-w-md mx-auto">
              No sign-up, no password, no hassle. Type an event title and get a shareable link in seconds.
            </p>
          </div>

          {/* Subtle 2-Step Progress Indicator */}
          <nav aria-label="Event creation progress" className="flex items-center justify-center gap-2 sm:gap-3 mb-5 relative">
            <button
              type="button"
              onClick={() => {
                setInlineError(null);
                setStep(1);
              }}
              aria-current={step === 1 ? 'step' : undefined}
              className={`inline-flex items-center gap-2 px-3 py-1.5 rounded-full text-xs sm:text-[13px] transition-all cursor-pointer ${
                step === 1
                  ? 'bg-slate-100 text-slate-900 font-bold border border-slate-300'
                  : 'text-slate-700 font-semibold hover:bg-slate-100'
              }`}
            >
              <span
                className={`w-5 h-5 rounded-full inline-flex items-center justify-center text-xs font-bold ${
                  step === 1
                    ? 'bg-slate-900 text-white'
                    : 'bg-slate-800 text-white'
                }`}
              >
                {step === 2 ? <Check className="w-3.5 h-3.5" aria-hidden="true" /> : '1'}
              </span>
              <span>1. Basics</span>
            </button>

            <span className="w-6 h-px bg-slate-300" aria-hidden="true" />

            <button
              type="button"
              onClick={handleGoToStep2}
              aria-current={step === 2 ? 'step' : undefined}
              className={`inline-flex items-center gap-2 px-3 py-1.5 rounded-full text-xs sm:text-[13px] transition-all cursor-pointer ${
                step === 2
                  ? 'bg-slate-100 text-slate-900 font-bold border border-slate-300'
                  : 'text-slate-500 font-medium hover:text-slate-800 hover:bg-slate-50'
              }`}
            >
              <span
                className={`w-5 h-5 rounded-full inline-flex items-center justify-center text-xs font-bold ${
                  step === 2
                    ? 'bg-slate-900 text-white'
                    : 'border-2 border-slate-400 text-slate-600'
                }`}
              >
                2
              </span>
              <span>2. Customize it</span>
            </button>
          </nav>

          {/* Creation Form */}
          <form onSubmit={handleFormSubmit} noValidate className="relative">
            {step === 1 ? (
              <div key="step-1" className="space-y-4 sm:space-y-5 step-transition">
                {/* Title Input */}
                <div>
                  <label
                    htmlFor="event-title"
                    className="flex items-center gap-1.5 text-sm font-bold text-slate-800 mb-1.5"
                  >
                    <PenLine className="w-4 h-4 text-slate-500 flex-shrink-0" aria-hidden="true" />
                    <span>What are you planning?</span>
                  </label>
                  <input
                    ref={titleInputRef}
                    id="event-title"
                    type="text"
                    required
                    value={title}
                    onChange={(e) => {
                      setTitle(e.target.value);
                      if (inlineError) setInlineError(null);
                    }}
                    placeholder="e.g. Team Sync, Game Night"
                    aria-invalid={inlineError && !title.trim() ? 'true' : undefined}
                    className="w-full px-3.5 sm:px-4 py-3 rounded-2xl border-2 border-slate-200 focus:outline-none focus:border-sky-600 focus:ring-4 focus:ring-sky-500/10 focus-visible:ring-2 focus-visible:ring-sky-600 text-base font-medium text-slate-900 placeholder:text-slate-400 transition-all tap-target-large"
                  />
                </div>

                {/* Date Preset Selector */}
                <div>
                  <div
                    id="date-preset-label"
                    className="flex items-center gap-1.5 text-sm font-bold text-slate-800 mb-1.5"
                  >
                    <Calendar className="w-4 h-4 text-slate-500 flex-shrink-0" aria-hidden="true" />
                    <span>Choose Dates</span>
                  </div>
                  <div role="group" aria-labelledby="date-preset-label" className="grid grid-cols-1 sm:grid-cols-3 gap-2">
                    <button
                      type="button"
                      aria-pressed={datePreset === 'weekend'}
                      onClick={() => {
                        setDatePreset('weekend');
                        if (inlineError) setInlineError(null);
                      }}
                      className={`p-3 rounded-2xl text-left relative ${optionBase} ${
                        datePreset === 'weekend' ? optionActive : optionInactive
                      }`}
                    >
                      <div className="flex items-center justify-between gap-1">
                        <span className="text-xs font-semibold uppercase text-slate-600">Popular</span>
                        {datePreset === 'weekend' && (
                          <Check className="w-4 h-4 text-sky-800 flex-shrink-0" aria-hidden="true" />
                        )}
                      </div>
                      <div className="text-sm mt-0.5">This Weekend</div>
                    </button>

                    <button
                      type="button"
                      aria-pressed={datePreset === 'week'}
                      onClick={() => {
                        setDatePreset('week');
                        if (inlineError) setInlineError(null);
                      }}
                      className={`p-3 rounded-2xl text-left relative ${optionBase} ${
                        datePreset === 'week' ? optionActive : optionInactive
                      }`}
                    >
                      <div className="flex items-center justify-between gap-1">
                        <span className="text-xs font-semibold uppercase text-slate-600">Next 7 Days</span>
                        {datePreset === 'week' && (
                          <Check className="w-4 h-4 text-sky-800 flex-shrink-0" aria-hidden="true" />
                        )}
                      </div>
                      <div className="text-sm mt-0.5">Upcoming Week</div>
                    </button>

                    <button
                      type="button"
                      aria-pressed={datePreset === 'custom'}
                      onClick={() => {
                        setDatePreset('custom');
                        setIsCustomCalendarOpen(true);
                        if (inlineError) setInlineError(null);
                      }}
                      className={`p-3 rounded-2xl text-left relative ${optionBase} ${
                        datePreset === 'custom' ? optionActive : optionInactive
                      }`}
                    >
                      <div className="flex items-center justify-between gap-1">
                        <span className="text-xs font-semibold uppercase text-slate-600">Pick Days</span>
                        {datePreset === 'custom' && (
                          <Check className="w-4 h-4 text-sky-800 flex-shrink-0" aria-hidden="true" />
                        )}
                      </div>
                      <div className="text-sm mt-0.5">Custom</div>
                    </button>
                  </div>

                  {datePreset === 'custom' && (
                    <CustomDateCalendar
                      selectedDates={customDates}
                      onChange={(dates) => {
                        setCustomDates(dates);
                        if (inlineError && dates.length > 0) setInlineError(null);
                      }}
                      isOpen={isCustomCalendarOpen}
                      onOpenChange={setIsCustomCalendarOpen}
                    />
                  )}
                </div>

                {/* Time Window Selector */}
                <div>
                  <div
                    id="time-window-label"
                    className="flex items-center gap-1.5 text-sm font-bold text-slate-800 mb-1.5"
                  >
                    <Clock className="w-4 h-4 text-slate-500 flex-shrink-0" aria-hidden="true" />
                    <span>Time Window</span>
                  </div>
                  <div role="group" aria-labelledby="time-window-label" className="grid grid-cols-2 sm:grid-cols-4 gap-2">
                    {[
                      { id: 'work', label: 'Work', sub: '9 AM - 5 PM', Icon: Briefcase },
                      { id: 'evening', label: 'Evening', sub: '5 PM - 10 PM', Icon: Moon },
                      { id: 'day', label: 'All Day', sub: '8 AM - 8 PM', Icon: Sun },
                      { id: 'custom', label: 'Custom', sub: 'Pick hours', Icon: SlidersHorizontal },
                    ].map(({ id, label, sub, Icon }) => {
                      const isActive = timePreset === id;
                      return (
                        <button
                          key={id}
                          type="button"
                          aria-pressed={isActive}
                          onClick={() => {
                            setTimePreset(id as 'work' | 'evening' | 'day' | 'custom');
                            if (inlineError) setInlineError(null);
                          }}
                          className={`p-2.5 text-center text-[13px] ${optionBase} ${
                            isActive ? optionActive : optionInactive
                          }`}
                        >
                          <div className="inline-flex items-center justify-center gap-1">
                            {isActive ? (
                              <Check className="w-3.5 h-3.5 text-sky-800 flex-shrink-0" aria-hidden="true" />
                            ) : (
                              <Icon className="w-3.5 h-3.5 text-slate-500 flex-shrink-0" aria-hidden="true" />
                            )}
                            <span>{label}</span>
                          </div>
                          <div className={`text-xs mt-0.5 ${isActive ? 'text-sky-900 font-medium' : 'text-slate-600'}`}>
                            {sub}
                          </div>
                        </button>
                      );
                    })}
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
                            className="w-full px-3 py-2 rounded-xl border-2 border-slate-200 bg-white focus:border-sky-600 focus:outline-none focus-visible:ring-2 focus-visible:ring-sky-600 text-sm font-medium tap-target-large"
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
                            className="w-full px-3 py-2 rounded-xl border-2 border-slate-200 bg-white focus:border-sky-600 focus:outline-none focus-visible:ring-2 focus-visible:ring-sky-600 text-sm font-medium tap-target-large"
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

                {/* Gentle Inline Validation Message */}
                {inlineError && (
                  <p role="alert" className="text-[13px] font-semibold text-rose-700 bg-rose-50 border border-rose-200 rounded-xl px-3.5 py-2">
                    {inlineError}
                  </p>
                )}

                {/* Primary Path: Customize it */}
                <div className="pt-1 space-y-2.5">
                  <button
                    type="button"
                    onClick={handleGoToStep2}
                    className="w-full bg-gradient-to-r from-sky-600 to-blue-600 hover:from-sky-700 hover:to-blue-700 text-white font-bold py-3.5 px-6 rounded-2xl shadow-lg shadow-sky-500/25 transition-all text-base sm:text-lg flex items-center justify-center gap-2 tap-target-large cursor-pointer"
                  >
                    Customize it <ArrowRight className="w-5 h-5" aria-hidden="true" />
                  </button>

                  <div className="text-center">
                    <button
                      type="button"
                      onClick={submitEvent}
                      disabled={isSubmitting}
                      className="text-[13px] font-semibold text-slate-700 hover:text-sky-700 underline underline-offset-4 decoration-slate-300 hover:decoration-sky-400 transition-colors disabled:opacity-50 cursor-pointer px-2 py-1 rounded-lg"
                    >
                      {isSubmitting ? 'Creating Event...' : 'Skip & share with defaults'}
                    </button>
                    <p className="text-xs text-slate-600 mt-0.5">
                      1 hr · Online · No cutoff
                    </p>
                  </div>
                </div>
              </div>
            ) : (
              <div key="step-2" className="space-y-5 step-transition">
                {/* Step 2 Friendly Header */}
                <div className="text-center pb-1 border-b border-slate-100">
                  <h2 className="text-lg sm:text-xl font-extrabold text-slate-900">
                    Make it fit your plan
                  </h2>
                  <p className="text-[13px] text-slate-600 mt-0.5">
                    Pre-filled to save time—tweak anything for your group.
                  </p>
                </div>

                {/* Meeting Duration Selector */}
                <div>
                  <div
                    id="meeting-duration-label"
                    className="flex items-center gap-1.5 text-sm font-bold text-slate-800 mb-2"
                  >
                    <Timer className="w-4 h-4 text-slate-500 flex-shrink-0" aria-hidden="true" />
                    <span>Meeting Duration</span>
                  </div>
                  <div role="group" aria-labelledby="meeting-duration-label" className="grid grid-cols-3 sm:grid-cols-5 gap-2">
                    {[
                      { mins: 30, label: '30 min' },
                      { mins: 60, label: '1 hour' },
                      { mins: 90, label: '1.5 hrs' },
                      { mins: 120, label: '2 hours' },
                    ].map((opt) => {
                      const isActive = durationPreset === 'preset' && durationMinutes === opt.mins;
                      return (
                        <button
                          key={opt.mins}
                          type="button"
                          aria-pressed={isActive}
                          onClick={() => {
                            setDurationPreset('preset');
                            setDurationMinutes(opt.mins);
                            if (inlineError) setInlineError(null);
                          }}
                          className={`py-2.5 px-2 text-center text-[13px] inline-flex items-center justify-center gap-1 ${optionBase} ${
                            isActive ? optionActive : optionInactive
                          }`}
                        >
                          {isActive && <Check className="w-3.5 h-3.5 text-sky-800 flex-shrink-0" aria-hidden="true" />}
                          <span>{opt.label}</span>
                        </button>
                      );
                    })}
                    <button
                      type="button"
                      aria-pressed={durationPreset === 'custom'}
                      onClick={() => {
                        setDurationPreset('custom');
                        if (inlineError) setInlineError(null);
                      }}
                      className={`py-2.5 px-2 text-center text-[13px] inline-flex items-center justify-center gap-1 ${optionBase} ${
                        durationPreset === 'custom' ? optionActive : optionInactive
                      }`}
                    >
                      {durationPreset === 'custom' && (
                        <Check className="w-3.5 h-3.5 text-sky-800 flex-shrink-0" aria-hidden="true" />
                      )}
                      <span>Custom</span>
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
                        className="w-24 px-3 py-2 rounded-xl border-2 border-slate-200 bg-white focus:border-sky-600 focus:outline-none focus-visible:ring-2 focus-visible:ring-sky-600 text-sm font-semibold tap-target-large"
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
                              ? 'bg-white text-slate-900 shadow-sm'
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
                              ? 'bg-white text-slate-900 shadow-sm'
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
                  <div
                    id="format-location-label"
                    className="flex items-center gap-1.5 text-sm font-bold text-slate-800 mb-2"
                  >
                    <MapPin className="w-4 h-4 text-slate-500 flex-shrink-0" aria-hidden="true" />
                    <span>Format / Location</span>
                  </div>
                  <div role="group" aria-labelledby="format-location-label" className="grid grid-cols-3 gap-2">
                    {[
                      { id: 'online', label: 'Online', Icon: Monitor },
                      { id: 'in-person', label: 'In-Person', Icon: MapPin },
                      { id: 'vote', label: 'Vote', Icon: Vote },
                    ].map((f) => {
                      const isActive = locationType === f.id;
                      return (
                        <button
                          key={f.id}
                          type="button"
                          aria-pressed={isActive}
                          onClick={() => setLocationType(f.id as LocationType)}
                          className={`py-2.5 px-3 text-[13px] sm:text-sm inline-flex items-center justify-center gap-1.5 ${optionBase} ${
                            isActive ? optionActive : optionInactive
                          }`}
                        >
                          {isActive ? (
                            <Check className="w-4 h-4 text-sky-800 flex-shrink-0" aria-hidden="true" />
                          ) : (
                            <f.Icon className="w-4 h-4 text-slate-500 flex-shrink-0" aria-hidden="true" />
                          )}
                          <span>{f.label}</span>
                        </button>
                      );
                    })}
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
                      className="mt-2.5 w-full px-3.5 py-2.5 rounded-xl border-2 border-slate-200 focus:border-sky-600 focus:outline-none focus-visible:ring-2 focus-visible:ring-sky-600 text-sm font-medium text-slate-900 placeholder:text-slate-400 tap-target-large"
                    />
                  )}
                </div>

                {/* Response Cutoff */}
                <div>
                  <div
                    id="response-cutoff-label"
                    className="flex items-center gap-1.5 text-sm font-bold text-slate-800 mb-2"
                  >
                    <Hourglass className="w-4 h-4 text-slate-500 flex-shrink-0" aria-hidden="true" />
                    <span>Response Cutoff</span>
                  </div>
                  <div role="group" aria-labelledby="response-cutoff-label" className="grid grid-cols-4 gap-2">
                    {[
                      { id: 'none', label: 'None' },
                      { id: '24h', label: '24h' },
                      { id: '48h', label: '48h' },
                      { id: 'custom', label: 'Custom' },
                    ].map((d) => {
                      const isActive = deadlinePreset === d.id;
                      return (
                        <button
                          key={d.id}
                          type="button"
                          aria-pressed={isActive}
                          onClick={() => setDeadlinePreset(d.id as 'none' | '24h' | '48h' | 'custom')}
                          className={`py-2.5 px-2 text-center text-[13px] sm:text-sm inline-flex items-center justify-center gap-1 ${optionBase} ${
                            isActive ? optionActive : optionInactive
                          }`}
                        >
                          {isActive && <Check className="w-3.5 h-3.5 text-sky-800 flex-shrink-0" aria-hidden="true" />}
                          <span>{d.label}</span>
                        </button>
                      );
                    })}
                  </div>
                  {deadlinePreset === 'custom' && (
                    <input
                      id="custom-deadline"
                      aria-label="Custom response cutoff date and time"
                      type="datetime-local"
                      value={customDeadline}
                      onChange={(e) => setCustomDeadline(e.target.value)}
                      className="mt-2.5 w-full px-3.5 py-2.5 rounded-xl border-2 border-slate-200 focus:border-sky-600 focus:outline-none focus-visible:ring-2 focus-visible:ring-sky-600 text-sm font-medium tap-target-large"
                    />
                  )}
                </div>

                {/* Expected People (Optional Headcount) */}
                <div>
                  <div
                    id="expected-people-label"
                    className="flex items-center gap-1.5 text-sm font-bold text-slate-800"
                  >
                    <Users className="w-4 h-4 text-slate-500 flex-shrink-0" aria-hidden="true" />
                    <span>Expected People</span>
                  </div>
                  <p className="text-xs text-slate-600 mb-2 mt-0.5">
                    Optional · helps track who has responded
                  </p>
                  <div role="group" aria-labelledby="expected-people-label" className="grid grid-cols-4 gap-2">
                    {[
                      { id: 'open', label: 'Open' },
                      { id: '5', label: '5' },
                      { id: '10', label: '10' },
                      { id: 'custom', label: 'Custom' },
                    ].map((opt) => {
                      const isActive = expectedPreset === opt.id;
                      return (
                        <button
                          key={opt.id}
                          type="button"
                          aria-pressed={isActive}
                          onClick={() => {
                            setExpectedPreset(opt.id as 'open' | '5' | '10' | 'custom');
                            if (inlineError) setInlineError(null);
                          }}
                          className={`py-2.5 px-2 text-center text-[13px] sm:text-sm inline-flex items-center justify-center gap-1 ${optionBase} ${
                            isActive ? optionActive : optionInactive
                          }`}
                        >
                          {isActive && <Check className="w-3.5 h-3.5 text-sky-800 flex-shrink-0" aria-hidden="true" />}
                          <span>{opt.label}</span>
                        </button>
                      );
                    })}
                  </div>
                  {expectedPreset === 'custom' && (
                    <input
                      id="custom-expected-people"
                      aria-label="Custom expected number of people"
                      type="number"
                      min={2}
                      max={500}
                      value={customExpected}
                      onChange={(e) => {
                        setCustomExpected(e.target.value);
                        if (inlineError) setInlineError(null);
                      }}
                      placeholder="e.g. 12"
                      className="mt-2.5 w-full px-3.5 py-2.5 rounded-xl border-2 border-slate-200 focus:border-sky-600 focus:outline-none focus-visible:ring-2 focus-visible:ring-sky-600 text-sm font-medium text-slate-900 placeholder:text-slate-400 tap-target-large"
                    />
                  )}
                </div>

                {/* Inline Spin Differentiator Preview Strip */}
                <div className="flex items-center gap-3 rounded-2xl bg-slate-50 border border-slate-200 px-3.5 py-2.5">
                  <div className="w-8 h-8 rounded-xl bg-white border border-slate-200 text-slate-700 flex items-center justify-center flex-shrink-0">
                    <Disc3 className="w-4 h-4" aria-hidden="true" />
                  </div>
                  <div className="min-w-0">
                    <div className="text-[13px] font-bold text-slate-900">
                      Spin wheel on ties
                    </div>
                    <div className="text-xs text-slate-600">
                      Auto-breaks tied time slots once responses are in.
                    </div>
                  </div>
                </div>

                {/* Inline Validation Message */}
                {inlineError && (
                  <p role="alert" className="text-[13px] font-semibold text-rose-700 bg-rose-50 border border-rose-200 rounded-xl px-3.5 py-2">
                    {inlineError}
                  </p>
                )}

                {/* Back & Primary Submit */}
                <div className="flex flex-col-reverse sm:flex-row items-stretch sm:items-center gap-2.5 pt-1">
                  <button
                    type="button"
                    onClick={() => {
                      setInlineError(null);
                      setStep(1);
                    }}
                    className="sm:w-auto px-5 py-3.5 rounded-2xl border-2 border-slate-200 bg-white hover:bg-slate-50 text-slate-700 font-bold text-sm sm:text-base inline-flex items-center justify-center gap-1.5 transition-all tap-target-large cursor-pointer"
                  >
                    <ArrowLeft className="w-4 h-4" aria-hidden="true" />
                    Back
                  </button>

                  <button
                    type="submit"
                    disabled={isSubmitting}
                    className="flex-1 bg-gradient-to-r from-sky-600 to-blue-600 hover:from-sky-700 hover:to-blue-700 text-white font-bold py-3.5 px-6 rounded-2xl shadow-lg shadow-sky-500/25 transition-all text-base sm:text-lg flex items-center justify-center gap-2 disabled:opacity-50 tap-target-large cursor-pointer"
                  >
                    {isSubmitting ? (
                      'Creating Event...'
                    ) : (
                      <>
                        Create Event & Share <ArrowRight className="w-5 h-5" aria-hidden="true" />
                      </>
                    )}
                  </button>
                </div>
              </div>
            )}
          </form>
        </div>

        {/* Feature Highlights */}
        <div className="grid grid-cols-3 gap-3 sm:gap-4 mt-5 text-center">
          <div className="p-2">
            <div className="w-8 h-8 rounded-full bg-emerald-100 text-emerald-700 flex items-center justify-center mx-auto mb-1.5">
              <Zap className="w-4 h-4" aria-hidden="true" />
            </div>
            <div className="text-[13px] font-bold text-slate-800">Zero Signup</div>
            <div className="text-xs text-slate-600">Instant start</div>
          </div>

          <div className="p-2">
            <div className="w-8 h-8 rounded-full bg-sky-100 text-sky-700 flex items-center justify-center mx-auto mb-1.5">
              <Sparkles className="w-4 h-4" aria-hidden="true" />
            </div>
            <div className="text-[13px] font-bold text-slate-800">Spin Tie-Breaker</div>
            <div className="text-xs text-slate-600">Instant decisions</div>
          </div>

          <div className="p-2">
            <div className="w-8 h-8 rounded-full bg-slate-200 text-slate-700 flex items-center justify-center mx-auto mb-1.5">
              <ShieldCheck className="w-4 h-4" aria-hidden="true" />
            </div>
            <div className="text-[13px] font-bold text-slate-800">Auto-deletes in 14 days</div>
            <div className="text-xs text-slate-600">Temporary & private</div>
          </div>
        </div>
      </main>

      {/* Footer */}
      <footer className="text-center py-4 px-4 text-xs text-slate-600">
        When2Spin • Simple & accessible group scheduling
      </footer>
    </div>
  );
}
