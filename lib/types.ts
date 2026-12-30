export type AvailabilityWeight = 0 | 1 | 2; // 0: Unavailable, 1: Flexible/If Needed, 2: Preferred

export type LocationType = 'online' | 'in-person' | 'vote';

export interface EventData {
  id: string;
  title: string;
  description?: string;
  dates: string[]; // YYYY-MM-DD
  timeStart: string; // HH:mm, e.g., "09:00"
  timeEnd: string; // HH:mm, e.g., "17:00"
  timeInterval: number; // minutes, e.g. 30
  durationMinutes?: number; // required contiguous meeting length, e.g. 30, 60, 90, 120
  locationType?: LocationType;
  locationDetail?: string;
  respondBy?: string; // ISO deadline timestamp
  expectedParticipants?: number | null; // Optional target headcount (2-500, or null = Open)
  timezone: string;
  createdAt: string;
  expiresAt: string; // Auto-TTL expiration timestamp
}

export interface UserResponse {
  id: string;
  eventId: string;
  userName: string;
  // Compact map of "YYYY-MM-DDTHH:mm" -> AvailabilityWeight (1 or 2). Weight 0 omitted for space saving.
  availability: Record<string, AvailabilityWeight>;
  formatVote?: 'online' | 'in-person';
  updatedAt: string;
}

export interface ContiguousWindow {
  startSlotKey: string;
  slotKeys: string[];
  dateStr: string;
  startTimeDisplay: string;
  endTimeDisplay: string;
  preferredCount: number;
  availableCount: number;
  totalScore: number;
  totalUsers: number;
}

export interface TimeSlotScore {
  slotKey: string; // ISO format or "YYYY-MM-DDTHH:mm"
  dateStr: string;
  timeStr: string;
  displayTime: string;
  preferredCount: number;
  flexibleCount: number;
  totalScore: number; // Preferred * 2 + Flexible * 1
  availableCount: number; // Preferred + Flexible count
  totalUsers: number;
  participants: {
    userName: string;
    weight: AvailabilityWeight;
  }[];
}

export interface TieOption {
  slotKey: string;
  label: string;
  score: number;
  availableCount: number;
}
