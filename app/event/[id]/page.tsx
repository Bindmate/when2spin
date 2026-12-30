'use client';

import React, { useEffect, useState, use } from 'react';
import { useRouter } from 'next/navigation';
import {
  Copy,
  Check,
  Sparkles,
  Users,
  Clock,
  ArrowLeft,
  Share2,
  Calendar,
  CheckCircle,
  HelpCircle,
  Trophy,
  Timer,
  MapPin,
  Hourglass,
  Lock,
  Monitor,
  Vote,
  Pencil,
} from 'lucide-react';
import { EventData, UserResponse, AvailabilityWeight, TimeSlotScore, TieOption } from '@/lib/types';
import {
  generateTimeSlots,
  getLocalTimezone,
  calculateTimeSlotScores,
  calculateContiguousWindows,
  getContiguousTieBreakerOptions,
  formatDateFriendly,
  formatTime12h,
  formatDurationLabel,
  formatDeadlineCountdown,
} from '@/lib/utils';
import { TimezoneSelector } from '@/components/TimezoneSelector';
import { HeatmapGrid } from '@/components/HeatmapGrid';
import { SpinWheelModal } from '@/components/SpinWheelModal';

export default function EventPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = use(params);
  const router = useRouter();

  const [event, setEvent] = useState<EventData | null>(null);
  const [responses, setResponses] = useState<UserResponse[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  // User input states
  const [userName, setUserName] = useState('');
  const [userAvailability, setUserAvailability] = useState<Record<string, AvailabilityWeight>>({});
  const [formatVote, setFormatVote] = useState<'online' | 'in-person' | undefined>(undefined);
  const [activeWeight, setActiveWeight] = useState<AvailabilityWeight>(2); // Default to Preferred (2)
  const [selectedDuration, setSelectedDuration] = useState<number>(30);
  const [displayTimezone, setDisplayTimezone] = useState(getLocalTimezone());
  const [copied, setCopied] = useState(false);
  const [isSaving, setIsSaving] = useState(false);
  const [isEditing, setIsEditing] = useState(true);

  // Spin Wheel state
  const [isWheelOpen, setIsWheelOpen] = useState(false);
  const [tieOptions, setTieOptions] = useState<TieOption[]>([]);

  // Load event data and stored name from localStorage
  useEffect(() => {
    const storedName = localStorage.getItem('when2spin_user_name') || '';
    if (storedName) setUserName(storedName);

    fetchEventData();
    // Poll every 5 seconds for live updates
    const interval = setInterval(fetchEventData, 5000);
    return () => clearInterval(interval);
  }, [id]);

  const fetchEventData = async () => {
    try {
      const res = await fetch(`/api/events/${id}`);
      if (res.status === 404) {
        setError('Event not found or has expired.');
        setLoading(false);
        return;
      }
      const data = await res.json();
      if (data.event) {
        setEvent(data.event);
        setResponses(data.responses || []);
        setSelectedDuration((prev) =>
          event ? prev : data.event.durationMinutes || 30
        );

        // If stored user already responded, populate userAvailability
        const storedName = localStorage.getItem('when2spin_user_name') || '';
        if (storedName && data.responses) {
          const userResp = data.responses.find(
            (r: UserResponse) => r.userName.toLowerCase() === storedName.toLowerCase()
          );
          if (userResp) {
            setUserAvailability(userResp.availability || {});
            if (userResp.formatVote) setFormatVote(userResp.formatVote);
          }
        }
      }
    } catch (err) {
      console.error(err);
      setError('Failed to load event');
    } finally {
      setLoading(false);
    }
  };

  const handleCopyLink = () => {
    navigator.clipboard.writeText(window.location.href);
    setCopied(true);
    setTimeout(() => setCopied(false), 2500);
  };

  const handleSlotChange = (slotKey: string, weight: AvailabilityWeight) => {
    setUserAvailability((prev) => ({
      ...prev,
      [slotKey]: weight,
    }));
  };

  const handleApplyPreset = (type: 'all' | 'evenings' | 'lunch' | 'clear') => {
    if (!event) return;
    const timeSlots = generateTimeSlots(event.timeStart, event.timeEnd, event.timeInterval);
    const newAvail = { ...userAvailability };

    for (const dateStr of event.dates) {
      for (const timeStr of timeSlots) {
        const slotKey = `${dateStr}T${timeStr}`;
        const [h] = timeStr.split(':').map(Number);

        if (type === 'clear') {
          delete newAvail[slotKey];
        } else if (type === 'all') {
          newAvail[slotKey] = activeWeight;
        } else if (type === 'evenings' && h >= 17) {
          newAvail[slotKey] = activeWeight;
        } else if (type === 'lunch' && h >= 12 && h < 14) {
          newAvail[slotKey] = activeWeight;
        }
      }
    }
    setUserAvailability(newAvail);
  };

  const handleSaveResponse = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!userName.trim()) {
      alert('Please enter your name first');
      return;
    }

    setIsSaving(true);
    localStorage.setItem('when2spin_user_name', userName.trim());

    try {
      const res = await fetch(`/api/events/${id}`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          userName: userName.trim(),
          availability: userAvailability,
          ...(event?.locationType === 'vote' && formatVote ? { formatVote } : {}),
        }),
      });

      const data = await res.json();
      if (data.success) {
        setResponses(data.responses || []);
        setIsEditing(false);
      } else {
        alert(data.error || 'Failed to save');
      }
    } catch (err) {
      console.error(err);
      alert('Error saving response');
    } finally {
      setIsSaving(false);
    }
  };

  if (loading) {
    return (
      <div className="min-h-screen flex items-center justify-center bg-slate-50">
        <div className="text-center">
          <div className="w-12 h-12 border-4 border-sky-600 border-t-transparent rounded-full animate-spin mx-auto mb-3" />
          <p className="text-sm font-bold text-slate-600">Loading Event...</p>
        </div>
      </div>
    );
  }

  if (error || !event) {
    return (
      <div className="min-h-screen flex items-center justify-center p-4 bg-slate-50">
        <div className="bg-white rounded-3xl shadow-xl p-8 max-w-md w-full text-center">
          <Hourglass className="w-10 h-10 text-sky-600 mx-auto mb-3" aria-hidden="true" />
          <h2 className="text-2xl font-black text-slate-800">Event Not Found</h2>
          <p className="text-sm text-slate-500 mt-2">{error || 'This event does not exist.'}</p>
          <button
            onClick={() => router.push('/')}
            className="mt-6 bg-sky-600 text-white font-bold py-3 px-6 rounded-2xl w-full"
          >
            Create New Event
          </button>
        </div>
      </div>
    );
  }

  const timeSlots = generateTimeSlots(event.timeStart, event.timeEnd, event.timeInterval);
  const scores = calculateTimeSlotScores(
    event.dates,
    timeSlots,
    responses,
    displayTimezone,
    event.timezone
  );

  const windows = calculateContiguousWindows(
    event.dates,
    timeSlots,
    responses,
    selectedDuration,
    event.timeInterval,
    displayTimezone,
    event.timezone
  );

  const validContiguousSlotKeys = new Set<string>();
  const bestContiguousSlotKeys = new Set<string>();
  const activeWindows = windows.filter((w) => w.availableCount > 0);

  if (activeWindows.length > 0) {
    activeWindows.forEach((w) => w.slotKeys.forEach((k) => validContiguousSlotKeys.add(k)));
    const sortedWindows = [...activeWindows].sort((a, b) => {
      if (b.totalScore !== a.totalScore) return b.totalScore - a.totalScore;
      return b.availableCount - a.availableCount;
    });
    const bestScore = sortedWindows[0].totalScore;
    const bestAvail = sortedWindows[0].availableCount;
    sortedWindows
      .filter((w) => w.totalScore === bestScore && w.availableCount === bestAvail)
      .forEach((w) => w.slotKeys.forEach((k) => bestContiguousSlotKeys.add(k)));
  }

  const ties = getContiguousTieBreakerOptions(windows, selectedDuration, event.timeInterval);

  // Top overall contiguous window
  const topWindow =
    activeWindows.length > 0
      ? [...activeWindows].sort((a, b) => {
          if (b.totalScore !== a.totalScore) return b.totalScore - a.totalScore;
          return b.availableCount - a.availableCount;
        })[0]
      : null;

  const deadlineInfo = formatDeadlineCountdown(event.respondBy);
  const onlineVotes = responses.filter((r) => r.formatVote === 'online').length;
  const inPersonVotes = responses.filter((r) => r.formatVote === 'in-person').length;

  return (
    <div className="min-h-screen flex flex-col bg-slate-50 pb-12">
      {/* Top Header */}
      <header className="bg-white border-b border-slate-200 sticky top-0 z-40 shadow-xs">
        <div className="max-w-6xl mx-auto px-4 py-3 flex flex-wrap items-center justify-between gap-2 sm:gap-4">
          <button
            type="button"
            onClick={() => router.push('/')}
            className="flex items-center gap-1.5 text-xs font-bold text-slate-600 hover:text-slate-900 transition-colors rounded-lg px-2 py-1 whitespace-nowrap flex-shrink-0"
          >
            <ArrowLeft className="w-4 h-4 flex-shrink-0" aria-hidden="true" /> Home
          </button>

          <div className="flex items-center gap-2 sm:gap-3 min-w-0">
            <TimezoneSelector
              selectedTimezone={displayTimezone}
              onChange={(tz) => setDisplayTimezone(tz)}
            />
            <button
              onClick={handleCopyLink}
              className="bg-sky-600 hover:bg-sky-700 text-white text-xs font-bold px-3.5 py-2 rounded-xl flex items-center gap-1.5 shadow-sm transition-all tap-target-large cursor-pointer whitespace-nowrap flex-shrink-0"
            >
              {copied ? <Check className="w-4 h-4 flex-shrink-0" aria-hidden="true" /> : <Copy className="w-4 h-4 flex-shrink-0" aria-hidden="true" />}
              {copied ? 'Copied!' : 'Share Link'}
            </button>
          </div>
        </div>
      </header>

      {/* Main Container */}
      <main className="max-w-6xl mx-auto px-4 py-6 w-full space-y-6">
        {/* Event Info Card */}
        <div className="bg-white rounded-3xl p-6 shadow-sm border border-slate-200 flex flex-col md:flex-row md:items-center justify-between gap-4">
          <div>
            <div className="inline-flex items-center gap-1.5 text-xs font-bold text-sky-600 bg-sky-50 px-3 py-1 rounded-full mb-2">
              <Calendar className="w-3.5 h-3.5" aria-hidden="true" /> Event Scheduling
            </div>
            <h1 className="text-3xl font-black text-slate-900 tracking-tight">{event.title}</h1>
            {event.description && (
              <p className="text-sm text-slate-500 mt-1">{event.description}</p>
            )}

            {/* Metadata Badges: Duration, Location/Format, Response Deadline */}
            <div className="flex flex-wrap items-center gap-2 mt-3">
              {/* Duration Badge */}
              <span className="inline-flex items-center gap-1.5 text-xs font-bold bg-slate-100 text-slate-700 border border-slate-200 px-3 py-1 rounded-full">
                <Timer className="w-3.5 h-3.5 text-slate-500" aria-hidden="true" />
                {formatDurationLabel(selectedDuration)} meeting
              </span>

              {/* Location / Format Badge */}
              {event.locationType === 'online' && (
                <span className="inline-flex items-center gap-1.5 text-xs font-bold bg-slate-100 text-slate-700 border border-slate-200 px-3 py-1 rounded-full">
                  <Monitor className="w-3.5 h-3.5 text-slate-500" aria-hidden="true" />
                  Online{event.locationDetail ? ` • ${event.locationDetail}` : ''}
                </span>
              )}
              {event.locationType === 'in-person' && (
                <span className="inline-flex items-center gap-1.5 text-xs font-bold bg-slate-100 text-slate-700 border border-slate-200 px-3 py-1 rounded-full">
                  <MapPin className="w-3.5 h-3.5 text-slate-500" aria-hidden="true" />
                  In-Person{event.locationDetail ? ` • ${event.locationDetail}` : ''}
                </span>
              )}
              {event.locationType === 'vote' && (
                <span className="inline-flex items-center gap-1.5 text-xs font-bold bg-slate-100 text-slate-700 border border-slate-200 px-3 py-1 rounded-full">
                  <Vote className="w-3.5 h-3.5 text-slate-500" aria-hidden="true" />
                  <span>Format Vote:</span>
                  <Monitor className="w-3.5 h-3.5 text-slate-500" aria-hidden="true" />
                  <span>{onlineVotes} Online vs</span>
                  <MapPin className="w-3.5 h-3.5 text-slate-500" aria-hidden="true" />
                  <span>{inPersonVotes} In-Person</span>
                </span>
              )}

              {/* Response Deadline Badge */}
              {deadlineInfo && (
                <span
                  className={`inline-flex items-center gap-1.5 text-xs font-bold px-3 py-1 rounded-full border ${
                    deadlineInfo.isExpired
                      ? 'bg-rose-50 text-rose-800 border-rose-200'
                      : deadlineInfo.isUrgent
                      ? 'bg-amber-50 text-amber-900 border-amber-300'
                      : 'bg-slate-100 text-slate-700 border-slate-200'
                  }`}
                >
                  {deadlineInfo.isExpired ? (
                    <Lock className="w-3.5 h-3.5 text-rose-600" aria-hidden="true" />
                  ) : (
                    <Hourglass className="w-3.5 h-3.5 text-amber-600" aria-hidden="true" />
                  )}
                  {deadlineInfo.isExpired
                    ? `Responses closed (${deadlineInfo.deadlineText})`
                    : `Respond by ${deadlineInfo.deadlineText} (${deadlineInfo.countdownText})`}
                </span>
              )}
            </div>

            <div className="flex flex-wrap items-center gap-4 text-xs text-slate-600 mt-3 font-medium">
              <span className="inline-flex items-center gap-1.5">
                <Calendar className="w-3.5 h-3.5 text-slate-500" aria-hidden="true" />
                {event.dates.length} Days Selected
              </span>
              <span className="inline-flex items-center gap-1.5">
                <Clock className="w-3.5 h-3.5 text-slate-500" aria-hidden="true" />
                {formatTime12h(event.timeStart)} - {formatTime12h(event.timeEnd)}
              </span>
              <span className="inline-flex items-center gap-1.5">
                <Users className="w-3.5 h-3.5 text-slate-500" aria-hidden="true" />
                {responses.length} Participant{responses.length === 1 ? '' : 's'}
              </span>
            </div>
          </div>

          {/* Tie-Breaker Wheel CTA */}
          {ties.length > 0 && (
            <div className="bg-gradient-to-r from-sky-50 to-blue-50 border-2 border-sky-200 rounded-2xl p-4 flex flex-col items-center justify-center text-center">
              <div className="text-xs font-extrabold text-sky-800 uppercase tracking-wider mb-1">
                Found {ties.length} Top Slot{ties.length === 1 ? '' : 's'}!
              </div>
              <button
                onClick={() => {
                  setTieOptions(ties);
                  setIsWheelOpen(true);
                }}
                className="bg-gradient-to-r from-sky-500 to-blue-600 hover:from-sky-600 hover:to-blue-700 text-white font-black px-5 py-2.5 rounded-xl shadow-md text-sm flex items-center gap-2 transition-all tap-target-large cursor-pointer"
              >
                🎡 SPIN THE WHEEL PICKER
              </button>
            </div>
          )}
        </div>

        {/* Guest Input Form & Painter Tools */}
        <div className="bg-white rounded-3xl p-6 shadow-sm border border-slate-200 space-y-4">
          <form onSubmit={handleSaveResponse} className="space-y-4">
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 border-b border-slate-100 pb-4">
              <div className="flex-1 max-w-sm">
                <label htmlFor="participant-name" className="block text-xs font-bold text-slate-700 uppercase mb-1">
                  Your Name (No password required)
                </label>
                <input
                  id="participant-name"
                  type="text"
                  required
                  value={userName}
                  onChange={(e) => setUserName(e.target.value)}
                  placeholder="Enter your name"
                  className="w-full px-4 py-2.5 rounded-xl border border-slate-300 focus:outline-none focus:border-sky-500 focus:ring-2 focus:ring-sky-500/20 focus-visible:ring-2 focus-visible:ring-sky-600 text-sm font-semibold tap-target-large"
                />
              </div>

              <div className="flex items-center gap-2">
                {deadlineInfo?.isExpired ? (
                  <div className="bg-rose-50 border border-rose-200 text-rose-800 font-bold px-4 py-2.5 rounded-xl text-xs flex items-center gap-1.5">
                    <Lock className="w-4 h-4" aria-hidden="true" /> Cutoff Passed (View Only)
                  </div>
                ) : isEditing ? (
                  <button
                    type="submit"
                    disabled={isSaving}
                    className="bg-emerald-600 hover:bg-emerald-700 text-white font-bold px-6 py-3 rounded-xl text-sm shadow-md transition-all tap-target-large cursor-pointer inline-flex items-center justify-center gap-1.5"
                  >
                    {isSaving ? (
                      'Saving...'
                    ) : (
                      <>
                        <Check className="w-4 h-4 flex-shrink-0" aria-hidden="true" />
                        <span>Save My Availability</span>
                      </>
                    )}
                  </button>
                ) : (
                  <button
                    type="button"
                    onClick={() => setIsEditing(true)}
                    className="bg-slate-100 hover:bg-slate-200 text-slate-800 font-bold px-5 py-3 rounded-xl text-sm transition-all tap-target-large cursor-pointer inline-flex items-center justify-center gap-1.5"
                  >
                    <Pencil className="w-4 h-4 flex-shrink-0" aria-hidden="true" />
                    <span>Edit My Availability</span>
                  </button>
                )}
              </div>
            </div>

            {/* Optional Format Vote Selector when event allows voting */}
            {isEditing && !deadlineInfo?.isExpired && event.locationType === 'vote' && (
              <div className="flex flex-wrap items-center justify-between gap-3 pt-1 pb-2 border-b border-slate-100">
                <div id="format-vote-label" className="text-xs font-extrabold text-slate-700 uppercase">
                  Preferred Format Vote:
                </div>
                <div role="group" aria-labelledby="format-vote-label" className="flex items-center gap-2">
                  <button
                    type="button"
                    aria-pressed={formatVote === 'online'}
                    onClick={() => setFormatVote('online')}
                    className={`px-4 py-2 rounded-xl text-xs font-extrabold border transition-all tap-target-large inline-flex items-center gap-1.5 ${
                      formatVote === 'online'
                        ? 'bg-emerald-500 border-emerald-600 text-white shadow-xs'
                        : 'bg-white border-slate-200 text-slate-700 hover:bg-slate-50'
                    }`}
                  >
                    <Monitor className="w-3.5 h-3.5 flex-shrink-0" aria-hidden="true" />
                    <span>Prefer Online</span>
                  </button>
                  <button
                    type="button"
                    aria-pressed={formatVote === 'in-person'}
                    onClick={() => setFormatVote('in-person')}
                    className={`px-4 py-2 rounded-xl text-xs font-extrabold border transition-all tap-target-large inline-flex items-center gap-1.5 ${
                      formatVote === 'in-person'
                        ? 'bg-amber-400 border-amber-500 text-slate-900 shadow-xs'
                        : 'bg-white border-slate-200 text-slate-700 hover:bg-slate-50'
                    }`}
                  >
                    <MapPin className="w-3.5 h-3.5 flex-shrink-0" aria-hidden="true" />
                    <span>Prefer In-Person</span>
                  </button>
                </div>
              </div>
            )}

            {/* Weight Painter Selector */}
            {isEditing && !deadlineInfo?.isExpired && (
              <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3 pt-2">
                <div id="weight-painter-label" className="text-xs font-extrabold text-slate-700 uppercase">
                  Select Tool & Tap Grid/List:
                </div>
                <div role="group" aria-labelledby="weight-painter-label" className="grid grid-cols-1 sm:grid-cols-3 gap-2 w-full sm:w-auto">
                  <button
                    type="button"
                    aria-pressed={activeWeight === 2}
                    onClick={() => setActiveWeight(2)}
                    className={`px-4 py-2 rounded-xl text-xs font-extrabold transition-all border tap-target-large flex items-center justify-center sm:justify-start gap-1.5 whitespace-nowrap ${
                      activeWeight === 2
                        ? 'bg-emerald-500 border-emerald-600 text-white ring-2 ring-emerald-500/30 shadow-xs'
                        : 'bg-white border-slate-200 text-slate-700 hover:bg-slate-50'
                    }`}
                  >
                    <span
                      className={`w-2.5 h-2.5 rounded-full flex-shrink-0 ${
                        activeWeight === 2 ? 'bg-white ring-2 ring-emerald-700/30' : 'bg-emerald-500'
                      }`}
                      aria-hidden="true"
                    />
                    <span>Preferred (2 pts)</span>
                  </button>

                  <button
                    type="button"
                    aria-pressed={activeWeight === 1}
                    onClick={() => setActiveWeight(1)}
                    className={`px-4 py-2 rounded-xl text-xs font-extrabold transition-all border tap-target-large flex items-center justify-center sm:justify-start gap-1.5 whitespace-nowrap ${
                      activeWeight === 1
                        ? 'bg-amber-400 border-amber-500 text-slate-900 ring-2 ring-amber-500/30 shadow-xs'
                        : 'bg-white border-slate-200 text-slate-700 hover:bg-slate-50'
                    }`}
                  >
                    <span
                      className={`w-2.5 h-2.5 rounded-full flex-shrink-0 ${
                        activeWeight === 1 ? 'bg-amber-950/80' : 'bg-amber-400 ring-1 ring-amber-500/40'
                      }`}
                      aria-hidden="true"
                    />
                    <span>Flexible (1 pt)</span>
                  </button>

                  <button
                    type="button"
                    aria-pressed={activeWeight === 0}
                    onClick={() => setActiveWeight(0)}
                    className={`px-4 py-2 rounded-xl text-xs font-extrabold transition-all border tap-target-large flex items-center justify-center sm:justify-start gap-1.5 whitespace-nowrap ${
                      activeWeight === 0
                        ? 'bg-slate-700 border-slate-800 text-white shadow-xs'
                        : 'bg-white border-slate-200 text-slate-700 hover:bg-slate-50'
                    }`}
                  >
                    <span
                      className={`w-2.5 h-2.5 rounded-full flex-shrink-0 border ${
                        activeWeight === 0 ? 'bg-slate-300 border-white/60' : 'bg-slate-200 border-slate-400'
                      }`}
                      aria-hidden="true"
                    />
                    <span>Unavailable (0 pts)</span>
                  </button>
                </div>
              </div>
            )}
          </form>
        </div>

        {/* Duration Filter Bar for Group Results */}
        <div className="bg-white rounded-2xl px-4 py-3 shadow-xs border border-slate-200 flex flex-wrap items-center justify-between gap-3">
          <div id="duration-filter-label" className="flex items-center gap-2 text-xs font-extrabold text-slate-700">
            <Timer className="w-4 h-4 text-sky-600" aria-hidden="true" />
            <span>Highlight Contiguous Blocks For:</span>
          </div>
          <div role="group" aria-labelledby="duration-filter-label" className="flex flex-wrap items-center bg-slate-200 p-1 rounded-xl text-xs font-bold">
            {Array.from(
              new Set([30, 60, 90, 120, ...(event.durationMinutes ? [event.durationMinutes] : [])])
            )
              .sort((a, b) => a - b)
              .map((mins) => ({
                mins,
                label:
                  mins === 30
                    ? '30m'
                    : mins === 60
                    ? '1h'
                    : mins === 90
                    ? '1.5h'
                    : mins === 120
                    ? '2h'
                    : formatDurationLabel(mins),
              }))
              .map((opt) => (
                <button
                  key={opt.mins}
                  type="button"
                  aria-pressed={selectedDuration === opt.mins}
                  onClick={() => setSelectedDuration(opt.mins)}
                  className={`px-3 py-1.5 rounded-lg transition-all ${
                    selectedDuration === opt.mins
                      ? 'bg-white text-sky-700 shadow-sm'
                      : 'text-slate-600 hover:text-slate-900'
                  }`}
                >
                  {opt.label}
                </button>
              ))}
          </div>
        </div>

        {/* Heatmap & Availability Grid Component */}
        <HeatmapGrid
          dates={event.dates}
          timeSlots={timeSlots}
          scores={scores}
          userAvailability={userAvailability}
          activeWeight={activeWeight}
          isEditing={isEditing && !deadlineInfo?.isExpired}
          onSlotChange={handleSlotChange}
          onApplyPreset={handleApplyPreset}
          responses={responses}
          durationMinutes={selectedDuration}
          validContiguousSlotKeys={validContiguousSlotKeys}
          bestContiguousSlotKeys={bestContiguousSlotKeys}
        />

        {/* Summary Card for Top Optimal Contiguous Window */}
        {topWindow && topWindow.availableCount > 0 && (
          <div className="bg-white rounded-3xl p-6 shadow-sm border border-slate-200">
            <h3 className="text-base font-extrabold text-slate-900 mb-3 flex items-center gap-2">
              <Trophy className="w-5 h-5 text-amber-500" aria-hidden="true" /> Best Recommended {formatDurationLabel(selectedDuration)} Window
            </h3>
            <div className="bg-emerald-50 border border-emerald-200 rounded-2xl p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
              <div>
                <div className="text-lg font-black text-emerald-950">
                  {formatDateFriendly(topWindow.dateStr)} @{' '}
                  {selectedDuration > event.timeInterval
                    ? `${topWindow.startTimeDisplay} – ${topWindow.endTimeDisplay}`
                    : topWindow.startTimeDisplay}
                </div>
                <div className="text-xs text-emerald-700 mt-0.5">
                  {topWindow.availableCount} of {responses.length} people available for the full {formatDurationLabel(selectedDuration)} block ({topWindow.preferredCount} preferred)
                </div>
              </div>
              <div className="text-xs font-bold bg-emerald-600 text-white px-3 py-1.5 rounded-xl self-start sm:self-auto">
                Total Score: {topWindow.totalScore} pts
              </div>
            </div>
          </div>
        )}
      </main>

      {/* Interactive Canvas Spin Wheel Modal */}
      <SpinWheelModal
        isOpen={isWheelOpen}
        onClose={() => setIsWheelOpen(false)}
        options={tieOptions}
        eventTitle={event.title}
      />
    </div>
  );
}
