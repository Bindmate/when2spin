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
          <div className="text-4xl mb-3">⏳</div>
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
        <div className="max-w-6xl mx-auto px-4 py-3 flex items-center justify-between gap-4">
          <button
            onClick={() => router.push('/')}
            className="flex items-center gap-1.5 text-xs font-bold text-slate-600 hover:text-slate-900 transition-colors"
          >
            <ArrowLeft className="w-4 h-4" /> Home
          </button>

          <div className="flex items-center gap-3">
            <TimezoneSelector
              selectedTimezone={displayTimezone}
              onChange={(tz) => setDisplayTimezone(tz)}
            />
            <button
              onClick={handleCopyLink}
              className="bg-sky-600 hover:bg-sky-700 text-white text-xs font-bold px-3.5 py-2 rounded-xl flex items-center gap-1.5 shadow-sm transition-all tap-target-large cursor-pointer"
            >
              {copied ? <Check className="w-4 h-4" /> : <Copy className="w-4 h-4" />}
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
              <Calendar className="w-3.5 h-3.5" /> Event Scheduling
            </div>
            <h1 className="text-3xl font-black text-slate-900 tracking-tight">{event.title}</h1>
            {event.description && (
              <p className="text-sm text-slate-500 mt-1">{event.description}</p>
            )}

            {/* Metadata Badges: Duration, Location/Format, Response Deadline */}
            <div className="flex flex-wrap items-center gap-2 mt-3">
              {/* Duration Badge */}
              <span className="inline-flex items-center gap-1.5 text-xs font-bold bg-indigo-50 text-indigo-800 border border-indigo-200 px-3 py-1 rounded-full">
                <Timer className="w-3.5 h-3.5 text-indigo-600" />
                {formatDurationLabel(selectedDuration)} meeting
              </span>

              {/* Location / Format Badge */}
              {event.locationType === 'online' && (
                <span className="inline-flex items-center gap-1.5 text-xs font-bold bg-emerald-50 text-emerald-800 border border-emerald-200 px-3 py-1 rounded-full">
                  💻 Online{event.locationDetail ? ` • ${event.locationDetail}` : ''}
                </span>
              )}
              {event.locationType === 'in-person' && (
                <span className="inline-flex items-center gap-1.5 text-xs font-bold bg-amber-50 text-amber-900 border border-amber-200 px-3 py-1 rounded-full">
                  <MapPin className="w-3.5 h-3.5 text-amber-600" />
                  In-Person{event.locationDetail ? ` • ${event.locationDetail}` : ''}
                </span>
              )}
              {event.locationType === 'vote' && (
                <span className="inline-flex items-center gap-1.5 text-xs font-bold bg-purple-50 text-purple-900 border border-purple-200 px-3 py-1 rounded-full">
                  🗳️ Format Vote: 💻 {onlineVotes} Online vs 📍 {inPersonVotes} In-Person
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
                    <Lock className="w-3.5 h-3.5 text-rose-600" />
                  ) : (
                    <Hourglass className="w-3.5 h-3.5 text-amber-600" />
                  )}
                  {deadlineInfo.isExpired
                    ? `Responses closed (${deadlineInfo.deadlineText})`
                    : `Respond by ${deadlineInfo.deadlineText} (${deadlineInfo.countdownText})`}
                </span>
              )}
            </div>

            <div className="flex flex-wrap items-center gap-4 text-xs text-slate-500 mt-3 font-medium">
              <span>📅 {event.dates.length} Days Selected</span>
              <span>⏰ {formatTime12h(event.timeStart)} - {formatTime12h(event.timeEnd)}</span>
              <span>👥 {responses.length} Participant{responses.length === 1 ? '' : 's'}</span>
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
                <label className="block text-xs font-bold text-slate-700 uppercase mb-1">
                  Your Name (No password required)
                </label>
                <input
                  type="text"
                  required
                  value={userName}
                  onChange={(e) => setUserName(e.target.value)}
                  placeholder="Enter your name"
                  className="w-full px-4 py-2.5 rounded-xl border border-slate-300 focus:border-sky-500 focus:ring-2 focus:ring-sky-500/20 text-sm font-semibold tap-target-large"
                />
              </div>

              <div className="flex items-center gap-2">
                {deadlineInfo?.isExpired ? (
                  <div className="bg-rose-50 border border-rose-200 text-rose-800 font-bold px-4 py-2.5 rounded-xl text-xs flex items-center gap-1.5">
                    <Lock className="w-4 h-4" /> Cutoff Passed (View Only)
                  </div>
                ) : isEditing ? (
                  <button
                    type="submit"
                    disabled={isSaving}
                    className="bg-emerald-600 hover:bg-emerald-700 text-white font-bold px-6 py-3 rounded-xl text-sm shadow-md transition-all tap-target-large cursor-pointer"
                  >
                    {isSaving ? 'Saving...' : '✓ Save My Availability'}
                  </button>
                ) : (
                  <button
                    type="button"
                    onClick={() => setIsEditing(true)}
                    className="bg-slate-100 hover:bg-slate-200 text-slate-800 font-bold px-5 py-3 rounded-xl text-sm transition-all tap-target-large cursor-pointer"
                  >
                    ✏️ Edit My Availability
                  </button>
                )}
              </div>
            </div>

            {/* Optional Format Vote Selector when event allows voting */}
            {isEditing && !deadlineInfo?.isExpired && event.locationType === 'vote' && (
              <div className="flex flex-wrap items-center justify-between gap-3 pt-1 pb-2 border-b border-slate-100">
                <div className="text-xs font-extrabold text-slate-700 uppercase">
                  Preferred Format Vote:
                </div>
                <div className="flex items-center gap-2">
                  <button
                    type="button"
                    onClick={() => setFormatVote('online')}
                    className={`px-4 py-2 rounded-xl text-xs font-extrabold border transition-all tap-target-large ${
                      formatVote === 'online'
                        ? 'bg-emerald-500 border-emerald-600 text-white shadow-xs'
                        : 'bg-white border-slate-200 text-slate-700 hover:bg-slate-50'
                    }`}
                  >
                    💻 Prefer Online
                  </button>
                  <button
                    type="button"
                    onClick={() => setFormatVote('in-person')}
                    className={`px-4 py-2 rounded-xl text-xs font-extrabold border transition-all tap-target-large ${
                      formatVote === 'in-person'
                        ? 'bg-amber-400 border-amber-500 text-slate-900 shadow-xs'
                        : 'bg-white border-slate-200 text-slate-700 hover:bg-slate-50'
                    }`}
                  >
                    📍 Prefer In-Person
                  </button>
                </div>
              </div>
            )}

            {/* Weight Painter Selector */}
            {isEditing && !deadlineInfo?.isExpired && (
              <div className="flex flex-wrap items-center justify-between gap-3 pt-2">
                <div className="text-xs font-extrabold text-slate-700 uppercase">
                  Select Tool & Tap Grid/List:
                </div>
                <div className="flex items-center gap-2">
                  <button
                    type="button"
                    onClick={() => setActiveWeight(2)}
                    className={`px-4 py-2 rounded-xl text-xs font-extrabold transition-all border tap-target-large flex items-center gap-1.5 ${
                      activeWeight === 2
                        ? 'bg-emerald-500 border-emerald-600 text-white ring-2 ring-emerald-500/30 shadow-xs'
                        : 'bg-white border-slate-200 text-slate-700 hover:bg-slate-50'
                    }`}
                  >
                    🟢 Preferred (2 pts)
                  </button>

                  <button
                    type="button"
                    onClick={() => setActiveWeight(1)}
                    className={`px-4 py-2 rounded-xl text-xs font-extrabold transition-all border tap-target-large flex items-center gap-1.5 ${
                      activeWeight === 1
                        ? 'bg-amber-400 border-amber-500 text-slate-900 ring-2 ring-amber-500/30 shadow-xs'
                        : 'bg-white border-slate-200 text-slate-700 hover:bg-slate-50'
                    }`}
                  >
                    🟡 Flexible (1 pt)
                  </button>

                  <button
                    type="button"
                    onClick={() => setActiveWeight(0)}
                    className={`px-4 py-2 rounded-xl text-xs font-extrabold transition-all border tap-target-large flex items-center gap-1.5 ${
                      activeWeight === 0
                        ? 'bg-slate-700 border-slate-800 text-white shadow-xs'
                        : 'bg-white border-slate-200 text-slate-700 hover:bg-slate-50'
                    }`}
                  >
                    ⚪ Unavailable (0 pts)
                  </button>
                </div>
              </div>
            )}
          </form>
        </div>

        {/* Duration Filter Bar for Group Results */}
        <div className="bg-white rounded-2xl px-4 py-3 shadow-xs border border-slate-200 flex flex-wrap items-center justify-between gap-3">
          <div className="flex items-center gap-2 text-xs font-extrabold text-slate-700">
            <Timer className="w-4 h-4 text-indigo-600" />
            <span>Highlight Contiguous Blocks For:</span>
          </div>
          <div className="flex items-center gap-1.5">
            {[
              { mins: 30, label: '30m' },
              { mins: 60, label: '1h' },
              { mins: 90, label: '1.5h' },
              { mins: 120, label: '2h' },
            ].map((opt) => (
              <button
                key={opt.mins}
                type="button"
                onClick={() => setSelectedDuration(opt.mins)}
                className={`px-3 py-1.5 rounded-xl text-xs font-bold border transition-all ${
                  selectedDuration === opt.mins
                    ? 'bg-indigo-600 border-indigo-600 text-white shadow-xs'
                    : 'bg-slate-50 border-slate-200 text-slate-700 hover:bg-slate-100'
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
              <Trophy className="w-5 h-5 text-amber-500" /> Best Recommended {formatDurationLabel(selectedDuration)} Window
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
