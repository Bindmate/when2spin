import { TimeSlotScore, UserResponse, AvailabilityWeight, TieOption, ContiguousWindow } from './types';

// Generate short random slug for event URL (e.g. "x9k2p7")
export function generateShortId(length = 7): string {
  const chars = 'abcdefghijklmnopqrstuvwxyz0123456789';
  let result = '';
  for (let i = 0; i < length; i++) {
    result += chars.charAt(Math.floor(Math.random() * chars.length));
  }
  return result;
}

// Generate time slots (HH:mm) between start and end
export function generateTimeSlots(timeStart: string, timeEnd: string, intervalMinutes: number): string[] {
  const slots: string[] = [];
  const [startH, startM] = timeStart.split(':').map(Number);
  const [endH, endM] = timeEnd.split(':').map(Number);

  let currentMinutes = startH * 60 + startM;
  const endMinutes = endH * 60 + endM;

  while (currentMinutes < endMinutes) {
    const h = Math.floor(currentMinutes / 60);
    const m = currentMinutes % 60;
    const timeStr = `${String(h).padStart(2, '0')}:${String(m).padStart(2, '0')}`;
    slots.push(timeStr);
    currentMinutes += intervalMinutes;
  }

  return slots;
}

// Format 24h time string (e.g. "14:30") to 12h format ("2:30 PM")
export function formatTime12h(timeStr: string): string {
  if (!timeStr) return '';
  const [rawH, m] = timeStr.split(':').map(Number);
  const h = rawH % 24;
  const period = h >= 12 ? 'PM' : 'AM';
  const displayH = h % 12 === 0 ? 12 : h % 12;
  return `${displayH}:${String(m).padStart(2, '0')} ${period}`;
}

// Format date string "YYYY-MM-DD" to Grandma-friendly "Fri, Sep 18"
export function formatDateFriendly(dateStr: string): string {
  if (!dateStr) return '';
  const date = new Date(dateStr + 'T00:00:00');
  return date.toLocaleDateString('en-US', {
    weekday: 'short',
    month: 'short',
    day: 'numeric',
  });
}

// Auto-detect browser timezone
export function getLocalTimezone(): string {
  try {
    return Intl.DateTimeFormat().resolvedOptions().timeZone || 'UTC';
  } catch {
    return 'UTC';
  }
}

// Shift time slot representation if timezone changes
export function convertSlotToTimezone(
  dateStr: string,
  timeStr: string,
  fromTimezone: string,
  toTimezone: string
): { dateStr: string; timeStr: string; displayTime: string } {
  if (fromTimezone === toTimezone) {
    return {
      dateStr,
      timeStr,
      displayTime: formatTime12h(timeStr),
    };
  }

  try {
    // Construct UTC timestamp representation
    const isoString = `${dateStr}T${timeStr}:00`;
    const dateObj = new Date(isoString);

    const formatter = new Intl.DateTimeFormat('en-US', {
      timeZone: toTimezone,
      year: 'numeric',
      month: '2-digit',
      day: '2-digit',
      hour: '2-digit',
      minute: '2-digit',
      hour12: false,
    });

    const parts = formatter.formatToParts(dateObj);
    let year = '', month = '', day = '', hour = '', minute = '';
    for (const part of parts) {
      if (part.type === 'year') year = part.value;
      if (part.type === 'month') month = part.value;
      if (part.type === 'day') day = part.value;
      if (part.type === 'hour') hour = part.value;
      if (part.type === 'minute') minute = part.value;
    }

    const newDateStr = `${year}-${month}-${day}`;
    const newTimeStr = `${hour}:${minute}`;

    return {
      dateStr: newDateStr,
      timeStr: newTimeStr,
      displayTime: formatTime12h(newTimeStr),
    };
  } catch {
    return {
      dateStr,
      timeStr,
      displayTime: formatTime12h(timeStr),
    };
  }
}

// Compute Heatmap scores across all dates & time slots
export function calculateTimeSlotScores(
  dates: string[],
  timeSlots: string[],
  responses: UserResponse[],
  targetTimezone: string,
  eventTimezone: string
): TimeSlotScore[] {
  const scores: TimeSlotScore[] = [];

  for (const dateStr of dates) {
    for (const timeStr of timeSlots) {
      const slotKey = `${dateStr}T${timeStr}`;

      let preferredCount = 0;
      let flexibleCount = 0;
      const participants: { userName: string; weight: AvailabilityWeight }[] = [];

      for (const res of responses) {
        const weight = res.availability[slotKey] || 0;
        if (weight === 2) {
          preferredCount++;
          participants.push({ userName: res.userName, weight: 2 });
        } else if (weight === 1) {
          flexibleCount++;
          participants.push({ userName: res.userName, weight: 1 });
        }
      }

      const totalScore = preferredCount * 2 + flexibleCount * 1;
      const availableCount = preferredCount + flexibleCount;

      const converted = convertSlotToTimezone(dateStr, timeStr, eventTimezone, targetTimezone);

      scores.push({
        slotKey,
        dateStr: converted.dateStr,
        timeStr: converted.timeStr,
        displayTime: converted.displayTime,
        preferredCount,
        flexibleCount,
        totalScore,
        availableCount,
        totalUsers: responses.length,
        participants,
      });
    }
  }

  return scores;
}

// Find top optimal slots and tied contenders for Wheel of Names feature
export function getTieBreakerOptions(scores: TimeSlotScore[]): TieOption[] {
  if (scores.length === 0) return [];

  // Filter slots where at least 1 person is available
  const activeScores = scores.filter((s) => s.availableCount > 0);
  if (activeScores.length === 0) return [];

  // Sort by totalScore desc, then availableCount desc
  activeScores.sort((a, b) => {
    if (b.totalScore !== a.totalScore) return b.totalScore - a.totalScore;
    return b.availableCount - a.availableCount;
  });

  const topScore = activeScores[0].totalScore;
  const topAvailable = activeScores[0].availableCount;

  // Find all slots matching or close to top score (within top tier)
  const topContenders = activeScores.filter(
    (s) => s.totalScore === topScore && s.availableCount === topAvailable
  );

  // If we have fewer than 2 absolute ties, take top 4 contenders to make spinning fun
  const contenders = topContenders.length >= 2 ? topContenders : activeScores.slice(0, Math.min(4, activeScores.length));

  return contenders.map((c) => ({
    slotKey: c.slotKey,
    label: `${formatDateFriendly(c.dateStr)} @ ${c.displayTime}`,
    score: c.totalScore,
    availableCount: c.availableCount,
  }));
}

export function formatTurnoutLabel(
  availableCount: number,
  totalResponded: number,
  expectedParticipants?: number | null
): string {
  if (typeof expectedParticipants === 'number' && expectedParticipants > 0) {
    const denominator = Math.max(expectedParticipants, totalResponded);
    return `${availableCount}/${denominator}`;
  }
  if (totalResponded <= 1) {
    return `${availableCount} available`;
  }
  return `${availableCount}/${totalResponded}`;
}

export function formatTurnoutSentence(
  availableCount: number,
  totalResponded: number,
  expectedParticipants?: number | null
): string {
  if (typeof expectedParticipants === 'number' && expectedParticipants > 0) {
    if (totalResponded > expectedParticipants) {
      return `${availableCount} of ${totalResponded} responded available (${expectedParticipants} expected)`;
    }
    return `${availableCount} of ${expectedParticipants} expected available`;
  }
  if (totalResponded <= 1) {
    return `${availableCount} available`;
  }
  return `${availableCount} of ${totalResponded} responded available`;
}

export function formatDurationLabel(minutes = 30): string {
  if (minutes < 60) return `${minutes} min`;
  const hrs = minutes / 60;
  if (minutes % 60 === 0) return hrs === 1 ? '1 hr' : `${hrs} hrs`;
  if (minutes % 30 === 0) return `${hrs} hrs`;
  const wholeHrs = Math.floor(minutes / 60);
  const remMins = minutes % 60;
  return `${wholeHrs}h ${remMins}m`;
}

// Compute contiguous windows of `durationMinutes` across each date
export function calculateContiguousWindows(
  dates: string[],
  timeSlots: string[],
  responses: UserResponse[],
  durationMinutes: number,
  timeInterval: number,
  targetTimezone: string,
  eventTimezone: string
): ContiguousWindow[] {
  const slotsNeeded = Math.max(1, Math.ceil(durationMinutes / timeInterval));
  const windows: ContiguousWindow[] = [];

  if (timeSlots.length < slotsNeeded) return windows;

  for (const dateStr of dates) {
    for (let i = 0; i <= timeSlots.length - slotsNeeded; i++) {
      const windowTimeSlots = timeSlots.slice(i, i + slotsNeeded);
      const slotKeys = windowTimeSlots.map((t) => `${dateStr}T${t}`);

      let preferredCount = 0;
      let availableCount = 0;
      let totalScore = 0;

      for (const res of responses) {
        let minWeight: AvailabilityWeight = 2;
        for (const key of slotKeys) {
          const w = res.availability[key] || 0;
          if (w < minWeight) minWeight = w;
          if (minWeight === 0) break;
        }

        if (minWeight > 0) {
          availableCount++;
          totalScore += minWeight;
          if (minWeight === 2) preferredCount++;
        }
      }

      const startTimeStr = windowTimeSlots[0];
      const [startH, startM] = startTimeStr.split(':').map(Number);
      const endTotalMinutes = startH * 60 + startM + slotsNeeded * timeInterval;
      const endH = Math.floor(endTotalMinutes / 60) % 24;
      const endM = endTotalMinutes % 60;
      const endTimeStr = `${String(endH).padStart(2, '0')}:${String(endM).padStart(2, '0')}`;

      const startConv = convertSlotToTimezone(dateStr, startTimeStr, eventTimezone, targetTimezone);
      const endConv = convertSlotToTimezone(dateStr, endTimeStr, eventTimezone, targetTimezone);

      windows.push({
        startSlotKey: slotKeys[0],
        slotKeys,
        dateStr: startConv.dateStr,
        startTimeDisplay: startConv.displayTime,
        endTimeDisplay: endConv.displayTime,
        preferredCount,
        availableCount,
        totalScore,
        totalUsers: responses.length,
      });
    }
  }

  return windows;
}

// Find top optimal contiguous windows and tied contenders for Wheel of Names feature
export function getContiguousTieBreakerOptions(
  windows: ContiguousWindow[],
  durationMinutes: number,
  timeInterval: number
): TieOption[] {
  const active = windows.filter((w) => w.availableCount > 0);
  if (active.length === 0) return [];

  active.sort((a, b) => {
    if (b.totalScore !== a.totalScore) return b.totalScore - a.totalScore;
    return b.availableCount - a.availableCount;
  });

  const topScore = active[0].totalScore;
  const topAvailable = active[0].availableCount;

  const topContenders = active.filter(
    (w) => w.totalScore === topScore && w.availableCount === topAvailable
  );

  const contenders =
    topContenders.length >= 2 ? topContenders : active.slice(0, Math.min(4, active.length));

  const showRange = durationMinutes > timeInterval;

  return contenders.map((c) => ({
    slotKey: c.startSlotKey,
    label: showRange
      ? `${formatDateFriendly(c.dateStr)} @ ${c.startTimeDisplay}–${c.endTimeDisplay}`
      : `${formatDateFriendly(c.dateStr)} @ ${c.startTimeDisplay}`,
    score: c.totalScore,
    availableCount: c.availableCount,
  }));
}

export function formatDeadlineCountdown(respondBy?: string): {
  deadlineText: string;
  countdownText: string;
  isExpired: boolean;
  isUrgent: boolean;
} | null {
  if (!respondBy) return null;
  const target = new Date(respondBy);
  if (isNaN(target.getTime())) return null;

  const diffMs = target.getTime() - Date.now();
  const deadlineText = target.toLocaleString('en-US', {
    month: 'short',
    day: 'numeric',
    hour: 'numeric',
    minute: '2-digit',
  });

  if (diffMs <= 0) {
    return {
      deadlineText,
      countdownText: 'Cutoff passed',
      isExpired: true,
      isUrgent: true,
    };
  }

  const totalMins = Math.floor(diffMs / 60000);
  const days = Math.floor(totalMins / (60 * 24));
  const hours = Math.floor((totalMins % (60 * 24)) / 60);
  const mins = totalMins % 60;

  let countdownText = '';
  if (days > 0) {
    countdownText = `${days}d ${hours}h left`;
  } else if (hours > 0) {
    countdownText = `${hours}h ${mins}m left`;
  } else {
    countdownText = `${mins}m left`;
  }

  return {
    deadlineText,
    countdownText,
    isExpired: false,
    isUrgent: diffMs < 24 * 60 * 60 * 1000,
  };
}
