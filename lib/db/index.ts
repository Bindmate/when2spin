import fs from 'fs';
import os from 'os';
import path from 'path';
import { createClient, SupabaseClient } from '@supabase/supabase-js';
import { EventData, UserResponse } from '../types';

export class DatabaseError extends Error {
  userMessage: string;
  statusCode: number;

  constructor(userMessage: string, statusCode = 500, internalMessage?: string) {
    super(internalMessage || userMessage);
    this.name = 'DatabaseError';
    this.userMessage = userMessage;
    this.statusCode = statusCode;
  }
}

function cleanEnv(value?: string): string {
  if (!value) return '';
  let cleaned = value.trim().replace(/^['"]+|['"]+$/g, '').trim();
  // Handle accidental copy-paste of "KEY=value" into Vercel's value field
  cleaned = cleaned.replace(/^(?:NEXT_PUBLIC_)?SUPABASE_[A-Z0-9_]*\s*=\s*/i, '');
  return cleaned.trim().replace(/^['"]+|['"]+$/g, '').trim();
}

function normalizeSupabaseUrl(raw?: string): string {
  const cleaned = cleanEnv(raw);
  if (!cleaned) return '';

  // Handle "db.<project-ref>.supabase.co" -> "https://<project-ref>.supabase.co"
  const dbHostMatch = cleaned.match(/^(?:https?:\/\/)?db\.([a-z0-9-]+)\.supabase\.co\/?$/i);
  if (dbHostMatch) {
    return `https://${dbHostMatch[1]}.supabase.co`;
  }

  // Handle "<project-ref>.supabase.co" missing "https://"
  if (/^[a-z0-9-]+\.supabase\.(?:co|in)(?:\/.*)?$/i.test(cleaned)) {
    return `https://${cleaned.replace(/\/+$/, '')}`;
  }

  // Handle bare 20-char lowercase Supabase Project Reference ID
  if (/^[a-z]{20}$/.test(cleaned)) {
    return `https://${cleaned}.supabase.co`;
  }

  // Strip accidental paths like "/rest/v1" or dashboard URLs so createClient gets the pure origin
  if (/^https?:\/\//i.test(cleaned)) {
    try {
      const parsed = new URL(cleaned);
      if (/\.supabase\.(?:co|in)$/i.test(parsed.hostname)) {
        return parsed.origin;
      }
      if (/^(?:www\.)?supabase\.com$/i.test(parsed.hostname)) {
        const dashMatch = parsed.pathname.match(/\/project\/([a-z0-9]+)/i);
        if (dashMatch) {
          return `https://${dashMatch[1]}.supabase.co`;
        }
      }
    } catch {
      // Fall through to validation error
    }
  }

  return cleaned.replace(/\/+$/, '');
}

function isServerlessRuntime(): boolean {
  return Boolean(process.env.VERCEL || process.env.AWS_LAMBDA_FUNCTION_NAME);
}

let supabaseClient: SupabaseClient | null = null;
let cachedClientKey = '';

function getSupabase(): SupabaseClient | null {
  const supabaseUrl = normalizeSupabaseUrl(
    process.env.NEXT_PUBLIC_SUPABASE_URL || process.env.SUPABASE_URL
  );
  const supabaseKey = cleanEnv(
    process.env.SUPABASE_SERVICE_ROLE_KEY ||
      process.env.SUPABASE_SECRET_KEY ||
      process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY ||
      process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY ||
      process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_DEFAULT_KEY ||
      process.env.SUPABASE_ANON_KEY ||
      process.env.SUPABASE_PUBLISHABLE_KEY
  );

  if (!supabaseUrl || !supabaseKey) {
    if (isServerlessRuntime()) {
      throw new DatabaseError(
        'Database is not connected on Vercel. Add NEXT_PUBLIC_SUPABASE_URL and SUPABASE_SERVICE_ROLE_KEY in Vercel → Settings → Environment Variables, then Redeploy.',
        503
      );
    }
    return null;
  }

  if (!/^https?:\/\//i.test(supabaseUrl)) {
    if (/^postgres(?:ql)?:\/\//i.test(supabaseUrl)) {
      throw new DatabaseError(
        'NEXT_PUBLIC_SUPABASE_URL in Vercel is set to a PostgreSQL connection string (postgresql://...). Replace it with your HTTPS Project URL (https://<project-id>.supabase.co) from Supabase → Project Settings → Data API, then Redeploy.',
        503
      );
    }
    if (/^(?:eyJ|sb_(?:publishable|secret)_)/i.test(supabaseUrl)) {
      throw new DatabaseError(
        'NEXT_PUBLIC_SUPABASE_URL in Vercel contains an API key instead of the Project URL. Set NEXT_PUBLIC_SUPABASE_URL to https://<project-id>.supabase.co, then Redeploy.',
        503
      );
    }
    throw new DatabaseError(
      'Invalid NEXT_PUBLIC_SUPABASE_URL in Vercel Environment Variables. Set it to https://<project-id>.supabase.co (from Supabase → Project Settings → Data API), then Redeploy.',
      503
    );
  }

  if (/your-project-id\.supabase\.co/i.test(supabaseUrl)) {
    throw new DatabaseError(
      'NEXT_PUBLIC_SUPABASE_URL in Vercel is still set to the placeholder URL. Replace it with your real https://<project-id>.supabase.co URL and Redeploy.',
      503
    );
  }

  const nextCacheKey = `${supabaseUrl}::${supabaseKey}`;
  if (!supabaseClient || cachedClientKey !== nextCacheKey) {
    supabaseClient = createClient(supabaseUrl, supabaseKey, {
      auth: { persistSession: false },
    });
    cachedClientKey = nextCacheKey;
  }
  return supabaseClient;
}

function throwForSupabaseError(
  action: string,
  error: { code?: string; message?: string }
): never {
  const code = error.code || '';
  const msg = error.message || 'Unknown Supabase error';
  const lower = msg.toLowerCase();

  if (
    code === '42P01' ||
    code === '42703' ||
    code === 'PGRST204' ||
    code === 'PGRST205' ||
    lower.includes('does not exist') ||
    lower.includes('schema cache') ||
    lower.includes('could not find')
  ) {
    throw new DatabaseError(
      'Supabase database tables are not set up yet. Open Supabase → SQL Editor, paste lib/db/schema.sql, and click Run.',
      503,
      `Supabase ${action} schema error (${code}): ${msg}`
    );
  }

  if (
    code === '42501' ||
    lower.includes('row-level security') ||
    lower.includes('permission denied')
  ) {
    throw new DatabaseError(
      'Supabase Row Level Security blocked this action. Re-run lib/db/schema.sql in Supabase SQL Editor (or use SUPABASE_SERVICE_ROLE_KEY in Vercel).',
      503,
      `Supabase ${action} RLS error (${code}): ${msg}`
    );
  }

  if (
    lower.includes('invalid api key') ||
    lower.includes('jwt') ||
    lower.includes('apikey') ||
    lower.includes('unauthorized')
  ) {
    throw new DatabaseError(
      'Invalid Supabase API key in Vercel Environment Variables. Check your Supabase key and Redeploy.',
      503,
      `Supabase ${action} auth error (${code}): ${msg}`
    );
  }

  if (lower.includes('fetch failed') || lower.includes('enotfound')) {
    throw new DatabaseError(
      'Could not reach Supabase. Verify NEXT_PUBLIC_SUPABASE_URL in Vercel Environment Variables and check that your Supabase project is active.',
      503,
      `Supabase ${action} network error: ${msg}`
    );
  }

  const detail = [code, msg].filter(Boolean).join(': ');
  throw new DatabaseError(
    `Database error while trying to ${action} (${detail}).`,
    500,
    `Supabase ${action} failed (${code}): ${msg}`
  );
}

// ============================================================================
// Local JSON Fallback (Used automatically in local dev when Supabase isn't set)
// ============================================================================
let resolvedDataDir: string | null = null;

function getDbFilePath(): string {
  if (!resolvedDataDir) {
    const preferredDir = path.join(process.cwd(), '.data');
    try {
      if (!fs.existsSync(preferredDir)) {
        fs.mkdirSync(preferredDir, { recursive: true });
      }
      resolvedDataDir = preferredDir;
    } catch {
      const fallbackDir = path.join(os.tmpdir(), 'when2spin-data');
      if (!fs.existsSync(fallbackDir)) {
        fs.mkdirSync(fallbackDir, { recursive: true });
      }
      resolvedDataDir = fallbackDir;
    }
  }
  return path.join(resolvedDataDir, 'when2spin_data.json');
}

interface DatabaseSchema {
  events: EventData[];
  responses: UserResponse[];
}

function ensureDbFile(): DatabaseSchema {
  const dbFilePath = getDbFilePath();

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
    const dbFilePath = getDbFilePath();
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
    expectedParticipants:
      typeof row.expected_participants === 'number' ? row.expected_participants : null,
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
      ...(typeof event.expectedParticipants === 'number'
        ? { expected_participants: event.expectedParticipants }
        : {}),
      timezone: event.timezone,
      created_at: event.createdAt,
      expires_at: event.expiresAt,
    });
    if (error) throwForSupabaseError('create event', error);
    return event;
  }

  const dbData = ensureDbFile();
  dbData.events.push({
    ...event,
    expectedParticipants:
      typeof event.expectedParticipants === 'number' ? event.expectedParticipants : null,
  });
  saveDb(dbData);
  return event;
}

export async function updateEventExpectedParticipants(
  id: string,
  expectedParticipants: number | null
): Promise<EventData | null> {
  const sb = getSupabase();

  if (sb) {
    const { data, error } = await sb
      .from('events')
      .update({ expected_participants: expectedParticipants })
      .eq('id', id)
      .select('*')
      .maybeSingle();
    if (error) throwForSupabaseError('update group size', error);
    return data ? mapRowToEvent(data) : null;
  }

  const dbData = ensureDbFile();
  const idx = dbData.events.findIndex((e) => e.id === id);
  if (idx < 0) return null;
  dbData.events[idx] = {
    ...dbData.events[idx],
    expectedParticipants,
  };
  saveDb(dbData);
  return dbData.events[idx];
}

export async function getEvent(id: string): Promise<EventData | null> {
  await purgeExpiredEvents();
  const sb = getSupabase();

  if (sb) {
    const { data, error } = await sb.from('events').select('*').eq('id', id).maybeSingle();
    if (error) throwForSupabaseError('load event', error);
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
    if (error) throwForSupabaseError('load responses', error);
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
    const { data: existing, error: lookupError } = await sb
      .from('responses')
      .select('id')
      .eq('event_id', eventId)
      .ilike('user_name', userName)
      .maybeSingle();

    if (lookupError) throwForSupabaseError('save response', lookupError);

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
      if (error) throwForSupabaseError('update response', error);
    } else {
      const { error } = await sb.from('responses').insert({
        id,
        event_id: eventId,
        user_name: userName,
        availability: compactAvailability,
        format_vote: formatVote || null,
        updated_at: updatedAt,
      });
      if (error) throwForSupabaseError('save response', error);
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
