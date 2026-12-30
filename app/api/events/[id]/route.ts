import { NextResponse } from 'next/server';
import { DatabaseError, getEvent, getEventResponses, saveUserResponse } from '@/lib/db';

export async function GET(
  request: Request,
  { params }: { params: Promise<{ id: string }> }
) {
  try {
    const { id } = await params;
    const event = await getEvent(id);
    if (!event) {
      return NextResponse.json({ error: 'Event not found or expired' }, { status: 404 });
    }

    const responses = await getEventResponses(id);
    return NextResponse.json({ event, responses });
  } catch (err) {
    console.error('Error getting event:', err);
    if (err instanceof DatabaseError) {
      return NextResponse.json({ error: err.userMessage }, { status: err.statusCode });
    }
    return NextResponse.json({ error: 'Internal server error' }, { status: 500 });
  }
}

export async function POST(
  request: Request,
  { params }: { params: Promise<{ id: string }> }
) {
  try {
    const { id } = await params;
    const event = await getEvent(id);
    if (!event) {
      return NextResponse.json({ error: 'Event not found or expired' }, { status: 404 });
    }

    const body = await request.json();
    const { userName, availability, formatVote } = body;

    if (event.respondBy && new Date(event.respondBy).getTime() < Date.now()) {
      return NextResponse.json(
        { error: 'The response deadline for this event has passed.' },
        { status: 403 }
      );
    }

    if (!userName || typeof userName !== 'string' || !userName.trim()) {
      return NextResponse.json({ error: 'User name is required' }, { status: 400 });
    }

    if (!availability || typeof availability !== 'object') {
      return NextResponse.json({ error: 'Invalid availability format' }, { status: 400 });
    }

    const validVote =
      formatVote === 'online' || formatVote === 'in-person' ? formatVote : undefined;

    const saved = await saveUserResponse(id, userName.trim(), availability, validVote);
    const updatedResponses = await getEventResponses(id);

    return NextResponse.json({ success: true, userResponse: saved, responses: updatedResponses });
  } catch (err) {
    console.error('Error saving response:', err);
    if (err instanceof DatabaseError) {
      return NextResponse.json({ error: err.userMessage }, { status: err.statusCode });
    }
    return NextResponse.json({ error: 'Failed to save response' }, { status: 500 });
  }
}
