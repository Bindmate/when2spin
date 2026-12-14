import fs from 'fs';
import path from 'path';
import { createClient, SupabaseClient } from '@supabase/supabase-js';
import { EventData, UserResponse } from '../types';

const supabaseUrl = process.env.NEXT_PUBLIC_SUPABASE_URL;
const supabaseKey =
  process.env.SUPABASE_SERVICE_ROLE_KEY || process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY;

let supabaseClient: SupabaseClient | null = null;
function getSupabase(): SupabaseClient | null {
  if (!supabaseUrl || !supabaseKey) return null;
  if (!supabaseClient) {
    supabaseClient = createClient(supabaseUrl, supabaseKey, {
      auth: { persistSession: false },
    });
  }
  return supabaseClient;
}

// ============================================================================
// Local JSON Fallback (Used automatically when Supabase env vars are not set)
// ============================================================================
const dataDir = path.join(process.cwd(), '.data');
const dbFilePath = path.join(dataDir, 'when2spin_data.json');

interface DatabaseSchema {
  events: EventData[];
  responses: UserResponse[];
}

function ensureDbFile(): DatabaseSchema {
  if (!fs.existsSync(dataDir)) {
    fs.mkdirSync(dataDir, { recursive: true });
  }

  if (!fs.existsSync(dbFilePath)) {
    const initial: DatabaseSchema = { events: [], responses: [] };
    fs.writeFileSync(dbFilePath, JSON.stringify(initial, null, 2), 'utf-8');
    return initial;
  }

  try {
    const content = fs.readFileSync(dbFilePath, 'utf-8');
    return JSON.parse(content);
  } catch (err) {
    console.error('Error reading database file, resetting:', err);
    const initial: DatabaseSchema = { events: [], responses: [] };
    fs.writeFileSync(dbFilePath, JSON.stringify(initial, null, 2), 'utf-8');
    return initial;
  }
}

function saveDb(data: DatabaseSchema) {
  try {
    const tmpPath = `${dbFilePath}.tmp`;
    fs.writeFileSync(tmpPath, JSON.stringify(data, null, 2), 'utf-8');
    fs.renameSync(tmpPath, dbFilePath);
  } catch (err) {
    console.error('Error writing database file:', err);
  }
}

function compactAvailabilityMap(availability: Record<string, number>): Record<string, number> {
  const compact: Record<string, number> = {};
  for (const [key, weight] of Object.entries(availability)) {
    if (weight > 0) {
      compact[key] = weight;
    }
  }
  return compact;
}

function mapRowToEvent(row: any): EventData {
  return {
    id: row.id,
    title: row.title,
    description: row.description || '',
    dates: Array.isArray(row.dates) ? row.dates : JSON.parse(row.dates),
    timeStart: row.time_start,
    timeEnd: row.time_end,
    timeInterval: row.time_interval,
    durationMinutes: row.duration_minutes || 30,
    ...(row.location_type ? { locationType: row.location_type } : {}),
    ...(row.location_detail ? { locationDetail: row.location_detail } : {}),
    ...(row.respond_by ? { respondBy: row.respond_by } : {}),
    timezone: row.timezone,
    createdAt: row.created_at,
    expiresAt: row.expires_at,
  };
}

function mapRowToResponse(row: any): UserResponse {
  return {
    id: row.id,
    eventId: row.event_id,
    userName: row.user_name,
    availability:
      typeof row.availability === 'string' ? JSON.parse(row.availability) : row.availability,
    ...(row.format_vote ? { formatVote: row.format_vote } : {}),
    updatedAt: row.updated_at,
  };
}

// ============================================================================
// Unified Async Database Operations (Supabase in Prod, Local JSON in Dev)
// ============================================================================

export async function purgeExpiredEvents(): Promise<void> {
  const nowIso = new Date().toISOString();
  const sb = getSupabase();

  if (sb) {
    const { error } = await sb.from('events').delete().lt('expires_at', nowIso);
    if (error) console.error('Supabase purge error:', error.message);
    return;
  }

  const dbData = ensureDbFile();
  const activeEvents = dbData.events.filter((e) => e.expiresAt >= nowIso);
  const activeEventIds = new Set(activeEvents.map((e) => e.id));
  const activeResponses = dbData.responses.filter((r) => activeEventIds.has(r.eventId));

  if (
    activeEvents.length !== dbData.events.length ||
    activeResponses.length !== dbData.responses.length
  ) {
    saveDb({ events: activeEvents, responses: activeResponses });
  }
}

export async function createEvent(event: EventData): Promise<EventData> {
  await purgeExpiredEvents();
  const sb = getSupabase();

  if (sb) {
    const { error } = await sb.from('events').insert({
      id: event.id,
      title: event.title,
      description: event.description || '',
      dates: event.dates,
      time_start: event.timeStart,
      time_end: event.timeEnd,
      time_interval: event.timeInterval,
      duration_minutes: event.durationMinutes || 30,
      location_type: event.locationType || null,
      location_detail: event.locationDetail || null,
      respond_by: event.respondBy || null,
      timezone: event.timezone,
      created_at: event.createdAt,
      expires_at: event.expiresAt,
    });
    if (error) throw new Error(`Supabase createEvent failed: ${error.message}`);
    return event;
  }

  const dbData = ensureDbFile();
  dbData.events.push(event);
  saveDb(dbData);
  return event;
}

export async function getEvent(id: string): Promise<EventData | null> {
  await purgeExpiredEvents();
  const sb = getSupabase();

  if (sb) {
    const { data, error } = await sb.from('events').select('*').eq('id', id).maybeSingle();
    if (error) {
      console.error('Supabase getEvent error:', error.message);
      return null;
    }
    return data ? mapRowToEvent(data) : null;
  }

  const dbData = ensureDbFile();
  return dbData.events.find((e) => e.id === id) || null;
}

export async function getEventResponses(eventId: string): Promise<UserResponse[]> {
  const sb = getSupabase();

  if (sb) {
    const { data, error } = await sb
      .from('responses')
      .select('*')
      .eq('event_id', eventId);
    if (error) {
      console.error('Supabase getEventResponses error:', error.message);
      return [];
    }
    return (data || []).map(mapRowToResponse);
  }

  const dbData = ensureDbFile();
  return dbData.responses.filter((r) => r.eventId === eventId);
}

export async function saveUserResponse(
  eventId: string,
  userName: string,
  availability: Record<string, number>,
  formatVote?: 'online' | 'in-person'
): Promise<UserResponse> {
  const compactAvailability = compactAvailabilityMap(availability);
  const updatedAt = new Date().toISOString();
  const sb = getSupabase();

  if (sb) {
    const { data: existing } = await sb
      .from('responses')
      .select('id')
      .eq('event_id', eventId)
      .ilike('user_name', userName)
      .maybeSingle();

    const id = existing ? existing.id : Math.random().toString(36).substring(2, 10);

    if (existing) {
      const { error } = await sb
        .from('responses')
        .update({
          availability: compactAvailability,
          format_vote: formatVote || null,
          updated_at: updatedAt,
        })
        .eq('id', id);
      if (error) throw new Error(`Supabase update response failed: ${error.message}`);
    } else {
      const { error } = await sb.from('responses').insert({
        id,
        event_id: eventId,
        user_name: userName,
        availability: compactAvailability,
        format_vote: formatVote || null,
        updated_at: updatedAt,
      });
      if (error) throw new Error(`Supabase insert response failed: ${error.message}`);
    }

    return {
      id,
      eventId,
      userName,
      availability: compactAvailability as any,
      ...(formatVote ? { formatVote } : {}),
      updatedAt,
    };
  }

  const dbData = ensureDbFile();
  const existingIdx = dbData.responses.findIndex(
    (r) => r.eventId === eventId && r.userName.toLowerCase() === userName.toLowerCase()
  );

  const id =
    existingIdx >= 0
      ? dbData.responses[existingIdx].id
      : Math.random().toString(36).substring(2, 10);

  const updatedResp: UserResponse = {
    id,
    eventId,
    userName,
    availability: compactAvailability as any,
    ...(formatVote ? { formatVote } : {}),
    updatedAt,
  };

  if (existingIdx >= 0) {
    dbData.responses[existingIdx] = updatedResp;
  } else {
    dbData.responses.push(updatedResp);
  }

  saveDb(dbData);
  return updatedResp;
}
