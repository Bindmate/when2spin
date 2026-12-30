import { NextResponse } from 'next/server';
import { createEvent, DatabaseError } from '@/lib/db';
import { generateShortId, getLocalTimezone } from '@/lib/utils';
import { EventData } from '@/lib/types';

export async function POST(request: Request) {
  try {
    const body = await request.json();
    const {
      title,
      description,
      dates,
      timeStart,
      timeEnd,
      timeInterval,
      durationMinutes,
      locationType,
      locationDetail,
      respondBy,
      expectedParticipants,
      timezone,
    } = body;

    if (!title || !dates || !Array.isArray(dates) || dates.length === 0) {
      return NextResponse.json(
        { error: 'Missing required event parameters' },
        { status: 400 }
      );
    }

    let normalizedExpected: number | null = null;
    if (expectedParticipants !== undefined && expectedParticipants !== null && expectedParticipants !== '') {
      const parsed = Number(expectedParticipants);
      if (!Number.isInteger(parsed) || parsed < 2 || parsed > 500) {
        return NextResponse.json(
          { error: 'Expected group size must be a whole number between 2 and 500.' },
          { status: 400 }
        );
      }
      normalizedExpected = parsed;
    }

    const id = generateShortId();
    const createdAt = new Date().toISOString();

    // Calculate auto-expiry date: 14 days after the latest selected date
    const sortedDates = [...dates].sort();
    const lastDateStr = sortedDates[sortedDates.length - 1];
    const maxDate = new Date(`${lastDateStr}T23:59:59Z`);
    maxDate.setDate(maxDate.getDate() + 14);
    const expiresAt = maxDate.toISOString();

    const event: EventData = {
      id,
      title: title.trim(),
      description: description ? description.trim() : '',
      dates: sortedDates,
      timeStart: timeStart || '09:00',
      timeEnd: timeEnd || '17:00',
      timeInterval: timeInterval || 30,
      durationMinutes: Number(durationMinutes) || 30,
      ...(locationType ? { locationType } : {}),
      ...(locationDetail && locationDetail.trim() ? { locationDetail: locationDetail.trim().slice(0, 120) } : {}),
      ...(respondBy ? { respondBy } : {}),
      expectedParticipants: normalizedExpected,
      timezone: timezone || getLocalTimezone(),
      createdAt,
      expiresAt,
    };

    await createEvent(event);

    return NextResponse.json({ success: true, event });
  } catch (err: any) {
    console.error('Error creating event:', err);
    if (err instanceof DatabaseError) {
      return NextResponse.json({ error: err.userMessage }, { status: err.statusCode });
    }
    return NextResponse.json(
      { error: 'Failed to create event' },
      { status: 500 }
    );
  }
}
