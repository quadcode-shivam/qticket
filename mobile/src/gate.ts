// All server calls of the gate app. The database decides if a ticket is valid; the phone never does.
import { supabase } from './supabase';

export type Assignment = { gate: string; events: { id: string; title: string; venue: string; starts_at: string; status: string } };
export type ScanResult = { result: 'valid' | 'already_used' | 'invalid'; seat?: string; holder?: string; used_at?: string; used_gate?: string };
export type Outcome = ScanResult | { result: 'offline' } | { result: 'unauthorized' } | { result: 'expired' } | { result: 'error'; message: string };
export type LogRow = { id: number; result: ScanResult['result']; scanned_at: string };

export const isNetworkError = (message = '') => /network|fetch|abort|timeout/i.test(message);

/** One scan. Any doubt (no internet, timeout, server error) is never reported as valid. */
export async function scanTicket(eventId: string, code: string): Promise<Outcome> {
  const abort = new AbortController();
  const timer = setTimeout(() => abort.abort(), 8000);
  try {
    const { data, error } = await supabase.rpc('scan_ticket', { p_event: eventId, p_code: code }).abortSignal(abort.signal);
    if (!error) return data as ScanResult;
    if (error.message.includes('NOT_ASSIGNED')) return { result: 'unauthorized' };
    if (error.code === 'PGRST301' || /jwt/i.test(error.message)) return { result: 'expired' };
    return isNetworkError(error.message) ? { result: 'offline' } : { result: 'error', message: error.message };
  } catch {
    return { result: 'offline' };
  } finally {
    clearTimeout(timer);
  }
}

export async function myAssignments() {
  const { data: { session } } = await supabase.auth.getSession();
  const { data, error } = await supabase.from('staff_events').select('gate, events(id, title, venue, starts_at, status)').eq('staff_id', session!.user.id);
  if (error) throw error;
  return data as unknown as Assignment[];
}

export async function gateStats(eventId: string) {
  const { data, error } = await supabase.rpc('gate_stats', { p_event: eventId });
  if (error) throw error;
  return data as { sold: number; checked_in: number };
}

export async function scanHistory(eventId: string) {
  const { data: { session } } = await supabase.auth.getSession();
  const { data, error } = await supabase.from('scan_logs').select('id, result, scanned_at')
    .eq('event_id', eventId).eq('staff_id', session!.user.id).order('scanned_at', { ascending: false }).limit(100);
  if (error) throw error;
  return data as LogRow[];
}
