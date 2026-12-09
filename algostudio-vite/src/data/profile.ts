import { supabase } from '@/lib/supabase';
import type { Tables } from '@/lib/database.types';
import { fail } from './errors';

export type Profile = Pick<Tables<'profiles'>, 'id' | 'full_name' | 'timezone' | 'tax_set_aside_pct' | 'gst_registered' | 'region' | 'region_confirmed'> & { gst_rate?: number };

/**
 * The signed-in user's profile. RLS returns only their own row.
 * Until migration 17 is live the region columns don't exist: the profile then
 * reads as India, already answered, exactly like before.
 */
export async function getMyProfile(): Promise<Profile | null> {
  const { data, error } = await supabase().from('profiles').select('id, full_name, timezone, tax_set_aside_pct, gst_registered, region, region_confirmed, gst_rate').maybeSingle();
  if (!error) return data;
  // Missing column (42703 / PGRST204): migration 17 isn't live yet.
  if (!['42703', 'PGRST204'].includes(error.code)) fail(error);
  const old = await supabase().from('profiles').select('id, full_name, timezone, tax_set_aside_pct, gst_registered').maybeSingle();
  if (old.error) fail(old.error);
  return old.data ? { ...old.data, region: 'IN', region_confirmed: true } : null;
}

/** Saves the GST rate in % (migration 21: above 0, at most 40; the database rejects anything else). */
export async function updateGstRate(id: string, rate: number): Promise<void> {
  const { error } = await supabase().from('profiles').update({ gst_rate: rate }).eq('id', id);
  if (error) fail(error);
}

/** Saves the display name. `id` is the profile row read above; RLS still checks it. */
export async function updateFullName(id: string, fullName: string): Promise<void> {
  const { error } = await supabase().from('profiles').update({ full_name: fullName.trim() || null }).eq('id', id);
  if (error) fail(error);
}

/** Saves the "Set aside for tax" percentage (0–100; the database rejects anything else). */
export async function updateTaxPct(id: string, pct: number): Promise<void> {
  const { error } = await supabase().from('profiles').update({ tax_set_aside_pct: pct }).eq('id', id);
  if (error) fail(error);
}

/**
 * Saves region ('IN' / 'US'; the database rejects anything else) and time zone
 * (an IANA name; the database rejects unknown ones), and marks "Where are you
 * based?" as answered. Only the profile changes: saved deals keep their currency.
 */
export async function updateRegion(id: string, region: string, timezone: string): Promise<void> {
  const { error } = await supabase().from('profiles').update({ region, timezone, region_confirmed: true }).eq('id', id);
  if (error) fail(error);
}

/** Saves the time zone alone (Settings picker). */
export async function updateTimezone(id: string, timezone: string): Promise<void> {
  const { error } = await supabase().from('profiles').update({ timezone }).eq('id', id);
  if (error) fail(error);
}
